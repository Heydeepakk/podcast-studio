"use server";

import { updateTag } from "next/cache";
import { findClash } from "@/lib/bookings";
import { fmtTimeRange } from "@/lib/booking-slots";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { TAGS } from "@/lib/data";
import { SETTINGS_TAG, getSettings } from "@/lib/settings";
import { explainMailError, mailBrand, mailConfigured, parseEmails, sendBookingClientEmail, sendCreatorRequestClientEmail, sendTestEmail } from "@/lib/mail";
import { slugify } from "@/lib/list";
import { readingMinutes } from "@/lib/blog";
import { CREATOR_STATUSES } from "@/config/creator-requests";
import { syncAllTalentStats, syncTalentStats } from "@/lib/social-stats";
import {
  bookingStatuses,
  enquiryStatuses,
  faqSchema,
  fieldErrors,
  postSchema,
  serviceSchema,
  talentSchema,
  videoSchema,
  workSchema,
  type FormState,
  settingsSchema,
} from "@/lib/validation";

type Model = "talent" | "service" | "work" | "video" | "post";

const config = {
  talent: { schema: talentSchema, tag: TAGS.talent, list: "/admin/talent", nameField: "name" },
  service: { schema: serviceSchema, tag: TAGS.services, list: "/admin/services", nameField: "title" },
  work: { schema: workSchema, tag: TAGS.work, list: "/admin/work", nameField: "title" },
  video: { schema: videoSchema, tag: TAGS.videos, list: "/admin/videos", nameField: "title" },
  post: { schema: postSchema, tag: TAGS.blog, list: "/admin/blog", nameField: "title" },
} as const;

/** Find a free slug: "riya-kapoor", "riya-kapoor-2", ... */
async function uniqueSlug(model: Model, base: string, excludeId?: string) {
  const root = base || "item";
  for (let i = 1; i < 100; i++) {
    const candidate = i === 1 ? root : `${root}-${i}`;
    const where = { slug: candidate, ...(excludeId ? { NOT: { id: excludeId } } : {}) };
    const exists =
      model === "talent"
        ? await db.talent.findFirst({ where, select: { id: true } })
        : model === "service"
          ? await db.service.findFirst({ where, select: { id: true } })
          : model === "work"
            ? await db.work.findFirst({ where, select: { id: true } })
            : model === "post"
              ? await db.post.findFirst({ where, select: { id: true } })
              : await db.video.findFirst({ where, select: { id: true } });
    if (!exists) return candidate;
  }
  return `${root}-${Date.now().toString(36)}`;
}

async function findSlug(model: Model, id: string): Promise<string | undefined> {
  const args = { where: { id }, select: { slug: true } } as const;
  const row =
    model === "talent"
      ? await db.talent.findUnique(args)
      : model === "service"
        ? await db.service.findUnique(args)
        : model === "work"
          ? await db.work.findUnique(args)
          : model === "post"
            ? await db.post.findUnique(args)
            : await db.video.findUnique(args);
  return row?.slug;
}

const PLATFORM_COUNTS = ["instagramFollowers", "youtubeSubscribers", "facebookFollowers", "xFollowers"] as const;

/**
 * Talent-only rules that need the saved record:
 * - a profile can only be published once the talent agreed to be listed;
 * - total reach defaults to the sum of the platform counts (saved + submitted).
 */
async function prepareTalent(data: Record<string, unknown>, id?: string) {
  const prev = id
    ? await db.talent.findUnique({
        where: { id },
        select: { consent: true, published: true, reach: true, ...Object.fromEntries(PLATFORM_COUNTS.map((k) => [k, true])) },
      })
    : null;
  const merged = { ...prev, ...data } as Record<string, unknown>;

  if (merged.published && !merged.consent) {
    return { consent: ["Tick this before publishing: the site only shows talent who agreed to be listed."] };
  }

  const sum = PLATFORM_COUNTS.reduce((n, k) => n + (Number(merged[k]) || 0), 0);
  if ("reach" in data ? !data.reach : true) data.reach = sum || Number(prev?.reach) || 0;
  return null;
}

/** Shared create/update handler for talent, services and work. */
export async function saveItem(model: Model, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const { schema, tag, list, nameField } = config[model];
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const id = raw.id || undefined;

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, message: "Please fix the highlighted fields.", errors: fieldErrors(parsed.error) };
  }

  let data = parsed.data as Record<string, unknown> & { slug?: string };

  if (id) {
    // Only write fields this form actually sent, so an edit never wipes data the
    // form doesn't show (e.g. a talent's price or a video's "featured" flag).
    const sent = new Set(formData.keys());
    data = Object.fromEntries(Object.entries(data).filter(([k]) => sent.has(k)));
  }

  if (model === "talent") {
    const errors = await prepareTalent(data, id);
    if (errors) return { ok: false, message: "Please fix the highlighted fields.", errors };
  }

  if (id && !data.slug) {
    // Keep the existing URL when the slug box is left empty on edit.
    const current = await findSlug(model, id);
    if (current) data.slug = current;
  }
  data.slug = await uniqueSlug(model, slugify(data.slug || String(data[nameField] ?? "")), id);

  try {
    if (model === "talent") {
      const d = data as Parameters<typeof db.talent.create>[0]["data"];
      if (id) await db.talent.update({ where: { id }, data: d });
      else await db.talent.create({ data: d });
    } else if (model === "service") {
      const d = data as Parameters<typeof db.service.create>[0]["data"];
      if (id) await db.service.update({ where: { id }, data: d });
      else await db.service.create({ data: d });
    } else if (model === "work") {
      const d = data as Parameters<typeof db.work.create>[0]["data"];
      if (id) await db.work.update({ where: { id }, data: d });
      else await db.work.create({ data: d });
    } else if (model === "post") {
      const d = data as Parameters<typeof db.post.create>[0]["data"];
      d.readMinutes = readingMinutes(d.content);
      // First publish stamps the date (unless one was set by hand); it never moves after that.
      if (d.published && !d.publishedAt) {
        const prev = id ? await db.post.findUnique({ where: { id }, select: { publishedAt: true } }) : null;
        d.publishedAt = prev?.publishedAt ?? new Date();
      }
      if (id) await db.post.update({ where: { id }, data: d });
      else await db.post.create({ data: d });
    } else {
      const d = data as Parameters<typeof db.video.create>[0]["data"];
      if (id) await db.video.update({ where: { id }, data: d });
      else await db.video.create({ data: d });
    }
  } catch (e) {
    console.error(e);
    return { ok: false, message: "Couldn't save. Please try again." };
  }

  updateTag(tag);
  if (!id) redirect(`${list}?saved=1`);
  return { ok: true, message: "Saved. Changes are live on the website." };
}

export async function deleteItem(model: Model, id: string) {
  await requireAdmin();
  if (model === "talent") await db.talent.delete({ where: { id } });
  else if (model === "service") await db.service.delete({ where: { id } });
  else if (model === "work") await db.work.delete({ where: { id } });
  else if (model === "post") await db.post.delete({ where: { id } });
  else await db.video.delete({ where: { id } });
  updateTag(config[model].tag);
  redirect(config[model].list);
}

/** Quick publish/unpublish or feature toggle from list pages. */
export async function toggleFlag(model: Model, id: string, flag: "published" | "featured", value: boolean): Promise<{ ok: boolean; message?: string }> {
  await requireAdmin();
  if (model === "talent") {
    await db.talent.update({
      where: { id },
      data: { [flag]: value, ...(flag === "published" && value ? { consent: true } : {}) },
    });
  } else if (model === "service") {
    await db.service.update({ where: { id }, data: { [flag]: value } });
  } else if (model === "work") {
    await db.work.update({ where: { id }, data: { [flag]: value } });
  } else if (model === "post") {
    const p = await db.post.findUnique({ where: { id }, select: { publishedAt: true } });
    await db.post.update({
      where: { id },
      data: { [flag]: value, ...(flag === "published" && value && !p?.publishedAt ? { publishedAt: new Date() } : {}) },
    });
  } else {
    await db.video.update({ where: { id }, data: { [flag]: value } });
  }
  updateTag(config[model].tag);
  return { ok: true };
}

export async function updateEnquiry(id: string, formData: FormData) {
  await requireAdmin();
  const status = String(formData.get("status") ?? "");
  const adminNote = String(formData.get("adminNote") ?? "").slice(0, 4000);
  if (!(enquiryStatuses as readonly string[]).includes(status)) return;
  await db.enquiry.update({ where: { id }, data: { status, adminNote: adminNote || null } });
  updateTag("enquiries");
}

/** Update a client booking; optionally email the client about the change. */
export async function updateBooking(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const status = String(formData.get("status") ?? "");
  const adminNote = String(formData.get("adminNote") ?? "").trim().slice(0, 2000) || null;
  const notify = formData.get("notify") === "on";
  if (!(bookingStatuses as readonly string[]).includes(status)) return { ok: false, message: "Pick a valid status." };

  if (status === "confirmed") {
    const current = await db.booking.findUnique({ where: { id }, select: { talentId: true, eventDate: true, startTime: true, endTime: true } });
    if (!current) return { ok: false, message: "This booking no longer exists." };
    if (current.talentId) {
      const clash = await findClash(current.talentId, current.eventDate, current.startTime, current.endTime, id);
      if (clash) {
        const when = fmtTimeRange(clash.startTime, clash.endTime) ?? "the whole day";
        return { ok: false, message: `Can't confirm: this creator already has a confirmed booking that day (${when}).` };
      }
    }
  }

  const booking = await db.booking.update({ where: { id }, data: { status, adminNote }, include: { client: true } });
  if (!notify) return { ok: true, message: "Saved." };
  if (!mailConfigured()) return { ok: true, message: "Saved, but email isn't set up (SMTP_USER / SMTP_PASS), so the client wasn't emailed." };
  try {
    await sendBookingClientEmail(booking, booking.client, mailBrand(await getSettings()));
    return { ok: true, message: `Saved and emailed ${booking.client.email}.` };
  } catch (e) {
    return { ok: false, message: `Saved, but the email failed: ${explainMailError(e)}` };
  }
}

export async function deleteBooking(id: string) {
  await requireAdmin();
  await db.booking.delete({ where: { id } });
  redirect("/admin/bookings");
}

export async function deleteEnquiry(id: string) {
  await requireAdmin();
  await db.enquiry.delete({ where: { id } });
  redirect("/admin/enquiries");
}

/* ---------- Creator requests ---------- */

/** Update a "request a creator" lead; optionally email the visitor about it. */
export async function updateCreatorRequest(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const status = String(formData.get("status") ?? "");
  const adminNote = String(formData.get("adminNote") ?? "").trim().slice(0, 2000) || null;
  const notify = formData.get("notify") === "on";
  if (!(CREATOR_STATUSES as readonly string[]).includes(status)) return { ok: false, message: "Pick a valid status." };

  const request = await db.creatorRequest.update({ where: { id }, data: { status, adminNote } }).catch(() => null);
  if (!request) return { ok: false, message: "This request no longer exists." };
  if (!notify) return { ok: true, message: "Saved." };
  if (!mailConfigured()) return { ok: true, message: "Saved, but email isn't set up (SMTP_USER / SMTP_PASS), so the client wasn't emailed." };
  try {
    await sendCreatorRequestClientEmail(request, mailBrand(await getSettings()));
    return { ok: true, message: `Saved and emailed ${request.email}.` };
  } catch (e) {
    return { ok: false, message: `Saved, but the email failed: ${explainMailError(e)}` };
  }
}

export async function deleteCreatorRequest(id: string) {
  await requireAdmin();
  await db.creatorRequest.delete({ where: { id } }).catch(() => null);
  redirect("/admin/requests");
}

export async function saveSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = settingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, message: "Please fix the highlighted fields.", errors: fieldErrors(parsed.error) };
  }
  try {
    await db.setting.upsert({ where: { id: 1 }, update: parsed.data, create: { id: 1, ...parsed.data } });
  } catch (e) {
    console.error(e);
    return { ok: false, message: "Couldn't save. Please try again." };
  }
  updateTag(SETTINGS_TAG);
  return { ok: true, message: "Saved. The website now shows these details." };
}

/* ---------- FAQs ---------- */

export async function saveFaq(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const parsed = faqSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, message: "Please fix the highlighted fields.", errors: fieldErrors(parsed.error) };
  }
  try {
    if (raw.id) await db.faq.update({ where: { id: raw.id }, data: parsed.data });
    else await db.faq.create({ data: parsed.data });
  } catch (e) {
    console.error(e);
    return { ok: false, message: "Couldn't save. Please try again." };
  }
  updateTag(TAGS.faqs);
  if (!raw.id) redirect("/admin/faqs?saved=1");
  return { ok: true, message: "Saved. The FAQ is updated on the website." };
}

export async function deleteFaq(id: string) {
  await requireAdmin();
  await db.faq.delete({ where: { id } });
  updateTag(TAGS.faqs);
  redirect("/admin/faqs");
}

export async function toggleFaq(id: string, published: boolean) {
  await requireAdmin();
  await db.faq.update({ where: { id }, data: { published } });
  updateTag(TAGS.faqs);
}

/** Move a FAQ one step up/down within its page. */
export async function moveFaq(id: string, dir: -1 | 1) {
  await requireAdmin();
  const faq = await db.faq.findUnique({ where: { id }, select: { page: true } });
  if (!faq) return;
  const list = await db.faq.findMany({ where: { page: faq.page }, orderBy: [{ order: "asc" }, { createdAt: "asc" }], select: { id: true } });
  const i = list.findIndex((f) => f.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await db.$transaction(list.map((f, n) => db.faq.update({ where: { id: f.id }, data: { order: n } })));
  updateTag(TAGS.faqs);
}

/* ---------- Email ---------- */

/** "Send test email" in settings: uses the addresses currently typed in the box (saved or not). */
export async function sendTestEmailAction(recipients: string): Promise<{ ok: boolean; message: string }> {
  await requireAdmin();
  if (!mailConfigured()) {
    return { ok: false, message: "Email isn't set up on the server yet: add SMTP_USER and SMTP_PASS (Gmail App Password) to the environment variables." };
  }
  const to = parseEmails(recipients);
  if (!to.length) return { ok: false, message: "Add at least one valid email address first." };
  try {
    await sendTestEmail(to, mailBrand(await getSettings()));
    return { ok: true, message: `Test email sent to ${to.join(", ")}. Check the inbox (and spam folder).` };
  } catch (err) {
    console.error("Test email failed:", err);
    return { ok: false, message: explainMailError(err) };
  }
}

/** Pull live YouTube / Instagram numbers for one profile. */
export async function syncTalentStatsAction(id: string) {
  await requireAdmin();
  const res = await syncTalentStats(id);
  updateTag(TAGS.talent);
  return res;
}

/** Pull live numbers for every profile with a YouTube / Instagram link. */
export async function syncAllTalentStatsAction() {
  await requireAdmin();
  const results = await syncAllTalentStats();
  updateTag(TAGS.talent);
  const ok = results.filter((r) => r.ok).length;
  return { ok: ok === results.length, message: `Synced ${ok} of ${results.length} profiles.`, results };
}
