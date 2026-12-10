import "server-only";
import { db } from "./db";

/**
 * Live audience numbers from official APIs.
 *
 * YouTube  — YouTube Data API v3. Needs YOUTUBE_API_KEY (free, Google Cloud console).
 *            Gives subscribers, video count, total views. ~2 quota units per profile.
 * Instagram — Instagram Graph API "Business Discovery". Needs INSTAGRAM_ACCESS_TOKEN and
 *            INSTAGRAM_BUSINESS_ID (your own IG Business/Creator account linked to a FB page).
 *            Works only for public Business/Creator accounts (most influencers are).
 *
 * Platforms without credentials are skipped, so manually entered numbers stay untouched.
 */

type YouTubeStats = { subscribers: number | null; videos: number; views: bigint; avatar: string | null };
type InstagramStats = { followers: number; posts: number; avatar: string | null };

export const statsConfigured = {
  youtube: () => !!process.env.YOUTUBE_API_KEY,
  instagram: () => !!(process.env.INSTAGRAM_ACCESS_TOKEN && process.env.INSTAGRAM_BUSINESS_ID),
};

/** youtube.com/@handle, /channel/UC…, /user/name, /c/name → API lookup params. */
export function youtubeLookup(url: string): Record<string, string> | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (!/(^|\.)youtube\.com$/i.test(u.hostname)) return null;
  const [first, second] = u.pathname.split("/").filter(Boolean).map(decodeURIComponent);
  if (!first) return null;
  if (first.startsWith("@")) return { forHandle: first };
  if (first === "channel" && second) return { id: second };
  if (first === "user" && second) return { forUsername: second };
  if (first === "c" && second) return { forHandle: `@${second}` }; // legacy custom URLs usually match the handle
  return { forHandle: `@${first}` };
}

async function fetchYouTube(url: string): Promise<YouTubeStats> {
  const lookup = youtubeLookup(url);
  if (!lookup) throw new Error("not a YouTube channel link");
  const qs = new URLSearchParams({ part: "statistics,snippet", key: process.env.YOUTUBE_API_KEY!, ...lookup });
  const res = await fetch(`https://www.googleapis.com/youtube/v3/channels?${qs}`, { cache: "no-store" });
  const body = await res.json();
  if (!res.ok) throw new Error(body?.error?.message ?? `HTTP ${res.status}`);
  const ch = body.items?.[0];
  if (!ch) throw new Error("channel not found, check the link");
  const s = ch.statistics;
  return {
    subscribers: s.hiddenSubscriberCount ? null : Number(s.subscriberCount),
    videos: Number(s.videoCount),
    views: BigInt(s.viewCount),
    avatar: ch.snippet?.thumbnails?.high?.url ?? ch.snippet?.thumbnails?.default?.url ?? null,
  };
}

/** instagram.com/handle/ → "handle" */
export function instagramHandle(url: string) {
  try {
    const u = new URL(url);
    if (!/(^|\.)instagram\.com$/i.test(u.hostname)) return null;
    const h = u.pathname.split("/").filter(Boolean)[0];
    return h && /^[A-Za-z0-9._]{1,30}$/.test(h) ? h : null;
  } catch {
    return null;
  }
}

async function fetchInstagram(url: string): Promise<InstagramStats> {
  const handle = instagramHandle(url);
  if (!handle) throw new Error("not an Instagram profile link");
  const fields = `business_discovery.username(${handle}){followers_count,media_count,profile_picture_url}`;
  const qs = new URLSearchParams({ fields, access_token: process.env.INSTAGRAM_ACCESS_TOKEN! });
  const res = await fetch(`https://graph.facebook.com/v21.0/${process.env.INSTAGRAM_BUSINESS_ID}?${qs}`, { cache: "no-store" });
  const body = await res.json();
  if (!res.ok) {
    const msg: string = body?.error?.message ?? `HTTP ${res.status}`;
    throw new Error(/cannot be found|invalid user id/i.test(msg) ? "profile not found or not a Business/Creator account" : msg);
  }
  const d = body.business_discovery;
  return { followers: d.followers_count, posts: d.media_count, avatar: d.profile_picture_url ?? null };
}

export type SyncResult = { id: string; name: string; ok: boolean; message: string };

/** Pull live numbers for one profile and store them. Never throws. */
export async function syncTalentStats(id: string): Promise<SyncResult> {
  const t = await db.talent.findUnique({ where: { id } });
  if (!t) return { id, name: "?", ok: false, message: "Profile not found" };

  const data: Parameters<typeof db.talent.update>[0]["data"] = {};
  const errors: string[] = [];
  const done: string[] = [];
  let avatar: string | null = null;

  if (t.youtube && statsConfigured.youtube()) {
    try {
      const yt = await fetchYouTube(t.youtube);
      if (yt.subscribers != null) data.youtubeSubscribers = yt.subscribers;
      data.youtubeVideos = yt.videos;
      data.youtubeViews = yt.views;
      avatar ??= yt.avatar;
      done.push("YouTube");
    } catch (e) {
      errors.push(`YouTube: ${(e as Error).message}`);
    }
  }

  if (t.instagram && statsConfigured.instagram()) {
    try {
      const ig = await fetchInstagram(t.instagram);
      data.instagramFollowers = ig.followers;
      data.instagramPosts = ig.posts;
      avatar ??= ig.avatar;
      done.push("Instagram");
    } catch (e) {
      errors.push(`Instagram: ${(e as Error).message}`);
    }
  }

  if (!done.length && !errors.length) {
    return { id, name: t.name, ok: false, message: "Nothing to sync: add a YouTube/Instagram link and the API keys in .env" };
  }

  // Keep the combined reach in step with the fresh platform numbers.
  const ig = (data.instagramFollowers as number | undefined) ?? t.instagramFollowers ?? 0;
  const yt = (data.youtubeSubscribers as number | undefined) ?? t.youtubeSubscribers ?? 0;
  const sum = ig + yt + (t.facebookFollowers ?? 0) + (t.xFollowers ?? 0);
  if (sum > 0) data.reach = sum;
  // Use the channel's own picture only when no portrait was uploaded.
  if (!t.imageUrl && avatar) data.imageUrl = avatar;

  data.statsError = errors.length ? errors.join(" · ") : null;
  if (done.length) data.statsSyncedAt = new Date();
  await db.talent.update({ where: { id }, data });

  const message = [done.length && `Updated ${done.join(" & ")}`, ...errors].filter(Boolean).join(" · ");
  return { id, name: t.name, ok: errors.length === 0, message };
}

/** Sync every profile that has a YouTube or Instagram link, a few at a time. */
export async function syncAllTalentStats() {
  const rows = await db.talent.findMany({
    where: { OR: [{ youtube: { not: null } }, { instagram: { not: null } }] },
    select: { id: true },
  });
  const results: SyncResult[] = [];
  for (let i = 0; i < rows.length; i += 4) {
    results.push(...(await Promise.all(rows.slice(i, i + 4).map((r) => syncTalentStats(r.id)))));
  }
  return results;
}
