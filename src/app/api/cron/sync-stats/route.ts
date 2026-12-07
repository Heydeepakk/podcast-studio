import { revalidateTag } from "next/cache";
import { TAGS } from "@/lib/data";
import { syncAllTalentStats } from "@/lib/social-stats";

/**
 * Daily refresh of live follower / subscriber counts.
 * Vercel Cron calls this with `Authorization: Bearer $CRON_SECRET` (see vercel.json).
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const results = await syncAllTalentStats();
  revalidateTag(TAGS.talent, "max");
  return Response.json({ synced: results.filter((r) => r.ok).length, total: results.length, results });
}
