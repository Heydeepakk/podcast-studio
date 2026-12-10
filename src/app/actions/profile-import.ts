"use server";

import { requireAdmin } from "@/lib/auth";
import { importSocialProfile, type ProfileImport } from "@/lib/social-profile";

/** Admin: pull public details from a talent's YouTube / Instagram links (nothing is saved). */
export async function importTalentProfile(youtube: string, instagram: string): Promise<ProfileImport> {
  await requireAdmin();
  const clip = (s: unknown) => (typeof s === "string" ? s.trim().slice(0, 300) : "");
  const yt = clip(youtube);
  const ig = clip(instagram);
  if (!yt && !ig) return { fields: {}, source: {}, notes: ["Paste a YouTube or Instagram link first."] };
  return importSocialProfile({ youtube: yt, instagram: ig });
}
