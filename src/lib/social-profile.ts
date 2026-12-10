import "server-only";
import { instagramHandle, statsConfigured, youtubeLookup } from "./social-stats";
import { saveRemoteImage } from "./uploads";

/**
 * "Fetch details from profiles" for the admin talent form.
 *
 * YouTube   — YouTube Data API v3 (YOUTUBE_API_KEY): name, description, country, language,
 *             avatar, banner, subscribers, latest video, avg views & engagement of recent uploads.
 * Instagram — Graph API Business Discovery (INSTAGRAM_ACCESS_TOKEN + INSTAGRAM_BUSINESS_ID):
 *             name, bio, website, avatar, followers, engagement of recent posts. Works for
 *             public Business/Creator accounts. If that's unavailable we fall back to the
 *             profile's public link preview (name, followers, picture), which Instagram
 *             sometimes withholds; then the admin types the rest.
 *
 * Images are copied into our Cloudinary so they never expire. Nothing is saved here:
 * the values go back to the form, where the admin reviews them and clicks Save.
 */

export type ImportField =
  | "name"
  | "headline"
  | "bio"
  | "imageUrl"
  | "coverUrl"
  | "location"
  | "languages"
  | "website"
  | "slug"
  | "category"
  | "accent"
  | "instagramFollowers"
  | "youtubeSubscribers"
  | "engagementRate"
  | "avgViews"
  | "videoUrl";

export type ProfileImport = {
  fields: Partial<Record<ImportField, string>>;
  source: Partial<Record<ImportField, "YouTube" | "Instagram">>;
  notes: string[];
};

const TIMEOUT = 9000;
const region = new Intl.DisplayNames(["en"], { type: "region" });
const language = new Intl.DisplayNames(["en"], { type: "language" });

const clean = (s: string | null | undefined) => (s ?? "").replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim();
const firstLine = (s: string, max = 160) => {
  const line = clean(s).split("\n").find((l) => l.trim()) ?? "";
  const sentence = line.match(/^(.{20,}?[.!?])(\s|$)/)?.[1] ?? line;
  return sentence.length > max ? `${sentence.slice(0, max - 1).trimEnd()}…` : sentence;
};
const langName = (code?: string | null) => {
  if (!code) return null;
  try {
    return language.of(code.split("-")[0]) ?? null;
  } catch {
    return null;
  }
};

/* ---------------- YouTube ---------------- */

type YT = {
  name: string;
  description: string;
  handle: string | null;
  country: string | null;
  languages: string[];
  avatar: string | null;
  banner: string | null;
  subscribers: number | null;
  latestVideo: string | null;
  avgViews: number | null;
  engagement: number | null;
  topics: string[];
};

async function yt(path: string, params: Record<string, string>) {
  const qs = new URLSearchParams({ key: process.env.YOUTUBE_API_KEY!, ...params });
  const res = await fetch(`https://www.googleapis.com/youtube/v3/${path}?${qs}`, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT) });
  const body = await res.json();
  if (!res.ok) throw new Error(body?.error?.message ?? `HTTP ${res.status}`);
  return body;
}

async function fetchYouTubeProfile(url: string): Promise<YT> {
  const lookup = youtubeLookup(url);
  if (!lookup) throw new Error("that isn't a YouTube channel link");
  const ch = (await yt("channels", { part: "snippet,statistics,brandingSettings,topicDetails,contentDetails", ...lookup })).items?.[0];
  if (!ch) throw new Error("channel not found, check the link");

  const sn = ch.snippet ?? {};
  const st = ch.statistics ?? {};
  const out: YT = {
    name: clean(sn.title),
    description: clean(sn.description),
    handle: sn.customUrl ? String(sn.customUrl).replace(/^@/, "") : null,
    country: sn.country ? (region.of(sn.country) ?? null) : null,
    languages: [langName(sn.defaultLanguage)].filter((l): l is string => !!l),
    avatar: sn.thumbnails?.high?.url ?? sn.thumbnails?.medium?.url ?? sn.thumbnails?.default?.url ?? null,
    banner: ch.brandingSettings?.image?.bannerExternalUrl ? `${ch.brandingSettings.image.bannerExternalUrl}=w2120-fcrop64=1,00005a57ffffa5a8-k-c0xffffffff-no-nd-rj` : null,
    subscribers: st.hiddenSubscriberCount ? null : Number(st.subscriberCount),
    latestVideo: null,
    avgViews: null,
    engagement: null,
    topics: (ch.topicDetails?.topicCategories ?? []).map((t: string) => decodeURIComponent(t.split("/wiki/")[1] ?? "").replace(/_/g, " ")),
  };

  // Recent uploads: latest video, average views, engagement and spoken languages.
  const uploads = ch.contentDetails?.relatedPlaylists?.uploads;
  if (uploads) {
    try {
      const items = (await yt("playlistItems", { part: "contentDetails", playlistId: uploads, maxResults: "12" })).items ?? [];
      const ids: string[] = items.map((i: { contentDetails?: { videoId?: string } }) => i.contentDetails?.videoId).filter(Boolean);
      if (ids.length) {
        out.latestVideo = `https://www.youtube.com/watch?v=${ids[0]}`;
        const vids = (await yt("videos", { part: "statistics,snippet", id: ids.join(",") })).items ?? [];
        const stats = vids
          .map((v: { statistics?: Record<string, string> }) => ({
            views: Number(v.statistics?.viewCount ?? 0),
            likes: Number(v.statistics?.likeCount ?? 0),
            comments: Number(v.statistics?.commentCount ?? 0),
          }))
          .filter((v: { views: number }) => v.views > 0);
        if (stats.length) {
          const views = stats.reduce((n: number, v: { views: number }) => n + v.views, 0);
          const inter = stats.reduce((n: number, v: { likes: number; comments: number }) => n + v.likes + v.comments, 0);
          out.avgViews = Math.round(views / stats.length);
          out.engagement = Math.round((inter / views) * 1000) / 10;
        }
        for (const v of vids) {
          const l = langName(v.snippet?.defaultAudioLanguage ?? v.snippet?.defaultLanguage);
          if (l && !out.languages.includes(l)) out.languages.push(l);
        }
      }
    } catch {
      // Optional extras: the channel basics are still useful without them.
    }
  }
  return out;
}

/* ---------------- Instagram ---------------- */

type IG = {
  name: string | null;
  username: string;
  bio: string | null;
  website: string | null;
  avatar: string | null;
  followers: number | null;
  engagement: number | null;
  via: "api" | "preview";
};

async function fetchInstagramApi(handle: string): Promise<IG> {
  const fields = `business_discovery.username(${handle}){username,name,biography,website,profile_picture_url,followers_count,media_count,media.limit(12){like_count,comments_count}}`;
  const qs = new URLSearchParams({ fields, access_token: process.env.INSTAGRAM_ACCESS_TOKEN! });
  const res = await fetch(`https://graph.facebook.com/v21.0/${process.env.INSTAGRAM_BUSINESS_ID}?${qs}`, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT) });
  const body = await res.json();
  if (!res.ok) {
    const msg: string = body?.error?.message ?? `HTTP ${res.status}`;
    throw new Error(/cannot be found|invalid user id/i.test(msg) ? "not a public Business/Creator account" : msg);
  }
  const d = body.business_discovery;
  const media: { like_count?: number; comments_count?: number }[] = d.media?.data ?? [];
  const followers = typeof d.followers_count === "number" ? d.followers_count : null;
  let engagement: number | null = null;
  if (followers && media.length) {
    const avg = media.reduce((n, m) => n + (m.like_count ?? 0) + (m.comments_count ?? 0), 0) / media.length;
    engagement = Math.round((avg / followers) * 1000) / 10;
  }
  return {
    name: clean(d.name) || null,
    username: d.username ?? handle,
    bio: clean(d.biography) || null,
    website: d.website ?? null,
    avatar: d.profile_picture_url ?? null,
    followers,
    engagement,
    via: "api",
  };
}

const decodeEntities = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

const meta = (html: string, prop: string) => {
  const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']*)["']`, "i")) ?? html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${prop}["']`, "i"));
  return m ? decodeEntities(m[1]) : null;
};

/** "12.5K" / "1,234" / "2M" → number */
const count = (s: string) => {
  const m = s.replace(/,/g, "").match(/([\d.]+)\s*([KMB])?/i);
  if (!m) return null;
  const mult = { K: 1e3, M: 1e6, B: 1e9 }[(m[2] ?? "").toUpperCase() as "K" | "M" | "B"] ?? 1;
  return Math.round(Number(m[1]) * mult);
};

/** The profile's public link preview (same data a chat app shows when you paste the link). */
async function fetchInstagramPreview(handle: string): Promise<IG> {
  const res = await fetch(`https://www.instagram.com/${handle}/`, {
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT),
    headers: { "accept-language": "en-US,en;q=0.9", "user-agent": "Mozilla/5.0 (compatible; ProfilePreview/1.0)" },
  });
  const html = res.ok ? await res.text() : "";
  const title = meta(html, "og:title");
  const desc = meta(html, "og:description") ?? meta(html, "description");
  if (!title && !desc) throw new Error("Instagram didn't share this profile publicly");
  const name = title?.match(/^(.*?)\s*\(@/)?.[1]?.trim() || null;
  const followers = desc?.match(/([\d.,]+\s*[KMB]?)\s+Followers/i)?.[1];
  const bio = desc?.match(/on Instagram:\s*["“](.+)["”]\s*$/i)?.[1] ?? null;
  return {
    name,
    username: handle,
    bio,
    website: null,
    avatar: meta(html, "og:image"),
    followers: followers ? count(followers) : null,
    engagement: null,
    via: "preview",
  };
}

async function fetchInstagramProfile(url: string, notes: string[]): Promise<IG> {
  const handle = instagramHandle(url);
  if (!handle) throw new Error("that isn't an Instagram profile link");
  if (statsConfigured.instagram()) {
    try {
      return await fetchInstagramApi(handle);
    } catch (e) {
      notes.push(`Instagram API: ${(e as Error).message}. Used the public preview instead.`);
    }
  }
  return fetchInstagramPreview(handle);
}

/* ---------------- Merge ---------------- */

const CATEGORY_BY_TOPIC: [RegExp, string][] = [
  [/music|hip hop|pop music|rock|electronic|rhythm/i, "Musician"],
  [/sport|football|cricket|basketball|fitness|boxing|tennis|martial|physical fitness/i, "Athlete"],
  [/humou?r|comedy/i, "Comedian"],
  [/^film$|television program|acting/i, "Actor"],
  [/fashion|physical attractiveness|beauty/i, "Model"],
];

/** A brand colour from the picture: the first predominant colour that isn't grey / near white / near black. */
function pickAccent(colors: [string, number][]) {
  for (const [hex] of colors) {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) / 255;
    const g = ((n >> 8) & 255) / 255;
    const b = (n & 255) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const s = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
    if (s > 0.35 && l > 0.25 && l < 0.7) return hex.toLowerCase();
  }
  return null;
}

async function rehost(url: string | null, notes: string[], what: string) {
  if (!url) return { url: null, colors: [] as [string, number][] };
  try {
    return await saveRemoteImage(url);
  } catch (e) {
    notes.push(`Couldn't copy the ${what} to your media library (${(e as Error).message}). Upload one manually.`);
    return { url: null, colors: [] as [string, number][] };
  }
}

export async function importSocialProfile(links: { youtube?: string; instagram?: string }): Promise<ProfileImport> {
  const notes: string[] = [];
  const out: ProfileImport = { fields: {}, source: {}, notes };
  const set = (k: ImportField, v: string | number | null | undefined, src: "YouTube" | "Instagram") => {
    if (v == null || v === "" || (typeof v === "number" && !Number.isFinite(v))) return;
    if (out.fields[k]) return; // first source wins (call order = priority)
    out.fields[k] = String(v);
    out.source[k] = src;
  };

  const ytUrl = links.youtube?.trim();
  const igUrl = links.instagram?.trim();
  if (ytUrl && !statsConfigured.youtube()) notes.push("YouTube: add YOUTUBE_API_KEY to .env to fetch channel details.");

  const [ytRes, igRes] = await Promise.allSettled([
    ytUrl && statsConfigured.youtube() ? fetchYouTubeProfile(ytUrl) : Promise.resolve(null),
    igUrl ? fetchInstagramProfile(igUrl, notes) : Promise.resolve(null),
  ]);
  const y = ytRes.status === "fulfilled" ? ytRes.value : null;
  const i = igRes.status === "fulfilled" ? igRes.value : null;
  if (ytRes.status === "rejected") notes.push(`YouTube: ${(ytRes.reason as Error).message}`);
  if (igRes.status === "rejected") notes.push(`Instagram: ${(igRes.reason as Error).message}`);

  // Name: Instagram usually carries the person's name; YouTube the channel name.
  set("name", i?.name, "Instagram");
  set("name", y?.name, "YouTube");
  // One-liner from the short Instagram bio, long bio from the channel description.
  if (i?.bio) set("headline", firstLine(i.bio), "Instagram");
  if (y?.description) set("headline", firstLine(y.description), "YouTube");
  set("bio", y?.description?.slice(0, 5000), "YouTube");
  set("bio", i?.bio, "Instagram");
  set("location", y?.country, "YouTube");
  set("languages", y?.languages.join(", "), "YouTube");
  set("website", i?.website, "Instagram");
  set("slug", i?.username?.toLowerCase(), "Instagram");
  set("slug", y?.handle?.toLowerCase(), "YouTube");
  set("instagramFollowers", i?.followers, "Instagram");
  set("youtubeSubscribers", y?.subscribers, "YouTube");
  set("engagementRate", i?.engagement, "Instagram");
  set("engagementRate", y?.engagement, "YouTube");
  set("avgViews", y?.avgViews, "YouTube");
  set("videoUrl", y?.latestVideo, "YouTube");

  const topicCat = y?.topics.map((t) => CATEGORY_BY_TOPIC.find(([re]) => re.test(t))?.[1]).find(Boolean);
  if (topicCat) set("category", topicCat, "YouTube");
  else if (i) set("category", "Influencer", "Instagram");
  else if (y) set("category", "Creator", "YouTube");

  // Pictures: YouTube's avatar is the sharpest (800px); Instagram's as backup.
  const avatarSrc = y?.avatar ? { url: y.avatar, src: "YouTube" as const } : i?.avatar ? { url: i.avatar, src: "Instagram" as const } : null;
  const [avatar, banner] = await Promise.all([rehost(avatarSrc?.url ?? null, notes, "profile photo"), rehost(y?.banner ?? null, notes, "channel banner")]);
  if (avatar.url && avatarSrc) {
    set("imageUrl", avatar.url, avatarSrc.src);
    const accent = pickAccent(avatar.colors);
    if (accent) set("accent", accent, avatarSrc.src);
  }
  if (banner.url) set("coverUrl", banner.url, "YouTube");

  if (i?.via === "preview" && i.followers != null) notes.push("Instagram follower count is rounded (from the public preview).");
  return out;
}
