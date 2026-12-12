"use server";

import { headers } from "next/headers";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { explainMailError, mailConfigured, sendEnquiryClientEmail, sendEnquiryEmail } from "@/lib/mail";
import { brandForMail, teamForEnquiry, teamInbox } from "@/lib/team-inbox";
import { enquirySchema, fieldErrors, type FormState } from "@/lib/validation";

/** Public booking / enquiry form handler (talent, service or general). */
export async function submitEnquiry(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const parsed = enquirySchema.safeParse(raw);
  if (!parsed.success) {
    // A filled honeypot means a bot: pretend success, store nothing.
    if (raw.website) return { ok: true, message: "Thanks! We'll be in touch shortly." };
    return { ok: false, message: "Please fix the highlighted fields.", errors: fieldErrors(parsed.error) };
  }

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  if (!rateLimit(`enquiry:${ip}`, 5, 10 * 60 * 1000)) {
    return { ok: false, message: "Too many requests. Please try again in a few minutes or message us on WhatsApp." };
  }

  const { website: _hp, talentId, serviceId, ...data } = parsed.data;
  void _hp;

  // Only link to records that really exist (ids come from hidden inputs).
  const [talent, service] = await Promise.all([
    talentId ? db.talent.findUnique({ where: { id: talentId }, select: { id: true, name: true } }) : null,
    serviceId ? db.service.findUnique({ where: { id: serviceId }, select: { id: true, title: true, category: true } }) : null,
  ]);

  // 1. Save first: the lead is never lost, even if email fails.
  const enquiry = await db.enquiry.create({
    data: { ...data, talentId: talent?.id ?? null, serviceId: service?.id ?? null },
  });

  // 2. Email the right department (+ admin list) and send the visitor a confirmation.
  //    Failures are recorded and shown in admin, never to the visitor.
  if (mailConfigured()) {
    const team = teamForEnquiry(enquiry.type, service?.category);
    const mail = { ...enquiry, about: talent?.name ?? service?.title ?? null };
    const [brand, to] = await Promise.all([brandForMail(), teamInbox(team)]);
    const [toTeam, toClient] = await Promise.allSettled([sendEnquiryEmail(mail, to, brand), sendEnquiryClientEmail(mail, team, brand)]);
    if (toClient.status === "rejected") console.error("Enquiry confirmation email failed:", toClient.reason);
    if (toTeam.status === "fulfilled") {
      await db.enquiry.update({ where: { id: enquiry.id }, data: { notifiedAt: new Date(), notifyError: null } });
    } else {
      console.error("Enquiry email failed:", toTeam.reason);
      await db.enquiry.update({ where: { id: enquiry.id }, data: { notifyError: explainMailError(toTeam.reason) } }).catch(() => {});
    }
  }

  return { ok: true, message: "Thanks! Your request is in. We'll get back to you within 24 hours." };
}
