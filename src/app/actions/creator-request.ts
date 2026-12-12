"use server";

import { headers } from "next/headers";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { explainMailError, mailConfigured, sendCreatorRequestClientEmail, sendCreatorRequestTeamEmail } from "@/lib/mail";
import { brandForMail, teamInbox } from "@/lib/team-inbox";
import { creatorRequestSchema, fieldErrors, type FormState } from "@/lib/validation";

/** Public "Request a creator" form: save, alert the PR team, confirm to the visitor. */
export async function submitCreatorRequest(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const parsed = creatorRequestSchema.safeParse(raw);
  if (!parsed.success) {
    if (raw.website) return { ok: true, message: "Thanks! We'll be in touch shortly." };
    return { ok: false, message: "Please fix the highlighted fields.", errors: fieldErrors(parsed.error) };
  }

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  if (!rateLimit(`creator-request:${ip}`, 5, 10 * 60 * 1000)) {
    return { ok: false, message: "Too many requests. Please try again in a few minutes or message us on WhatsApp." };
  }

  const { website: _hp, ...data } = parsed.data;
  void _hp;

  // 1. Save first: the request is never lost, even if email fails.
  const request = await db.creatorRequest.create({ data });

  // 2. Alert the PR team (+ admin list) and confirm to the visitor.
  if (mailConfigured()) {
    const [brand, to] = await Promise.all([brandForMail(), teamInbox("talent")]);
    const [toTeam, toClient] = await Promise.allSettled([sendCreatorRequestTeamEmail(request, to, brand), sendCreatorRequestClientEmail(request, brand)]);
    if (toClient.status === "rejected") console.error("Creator request confirmation failed:", toClient.reason);
    await db.creatorRequest
      .update({
        where: { id: request.id },
        data: toTeam.status === "fulfilled" ? { notifiedAt: new Date(), notifyError: null } : { notifyError: explainMailError(toTeam.reason) },
      })
      .catch(() => {});
  }

  return { ok: true, message: `Got it! Our PR team will reach out to ${request.creatorName} for you. Check your inbox for a confirmation.` };
}
