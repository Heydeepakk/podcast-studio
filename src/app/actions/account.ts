"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import {
  createClientSession,
  destroyClientSession,
  getDummyHash,
  hashPassword,
  requireClient,
  safeNext,
  verifyPassword,
} from "@/lib/client-auth";
import { mailConfigured, sendBookingClientEmail, sendBookingTeamEmail } from "@/lib/mail";
import { brandForMail, teamInbox } from "@/lib/team-inbox";
import { bookingSchema, fieldErrors, registerSchema, signInSchema, todayIST, type FormState } from "@/lib/validation";
import { findClash } from "@/lib/bookings";
import { fmtTimeRange, nowMinutesIST, toMinutes } from "@/lib/booking-slots";

async function ipKey(prefix: string) {
  const h = await headers();
  return `${prefix}:${h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local"}`;
}

/* ---------- Sign up / sign in ---------- */

export async function register(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!rateLimit(await ipKey("register"), 6, 60 * 60 * 1000)) {
    return { ok: false, message: "Too many sign-ups from this network. Please try again later." };
  }
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Please fix the highlighted fields.", errors: fieldErrors(parsed.error) };
  const { name, email, password } = parsed.data;

  const exists = await db.client.findUnique({ where: { email }, select: { id: true } });
  if (exists) {
    return { ok: false, message: "An account with this email already exists.", errors: { email: ["Already registered. Sign in instead."] } };
  }
  const client = await db.client.create({ data: { name, email, passwordHash: await hashPassword(password) } });
  await createClientSession(client.id);
  redirect(safeNext(String(formData.get("next") ?? "")));
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!rateLimit(await ipKey("client-login"), 10, 15 * 60 * 1000)) {
    return { ok: false, message: "Too many attempts. Wait 15 minutes and try again." };
  }
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Please fix the highlighted fields.", errors: fieldErrors(parsed.error) };
  const { email, password } = parsed.data;

  const client = await db.client.findUnique({ where: { email }, select: { id: true, passwordHash: true } });
  // Always run a hash comparison so response time doesn't reveal whether the email exists.
  const ok = await verifyPassword(password, client?.passwordHash ?? (await getDummyHash()));
  if (!client || !ok) return { ok: false, message: "Wrong email or password." };

  await createClientSession(client.id);
  redirect(safeNext(String(formData.get("next") ?? "")));
}

export async function signOut() {
  await destroyClientSession();
  redirect("/");
}

/* ---------- Bookings ---------- */

export async function createBooking(_prev: FormState, formData: FormData): Promise<FormState> {
  const talentSlug = String(formData.get("talentSlug") ?? "");
  const client = await requireClient(`/talent/${talentSlug}/book`);
  if (!rateLimit(`booking:${client.id}`, 10, 60 * 60 * 1000)) {
    return { ok: false, message: "You've sent a lot of requests. Please wait a bit, or contact us directly." };
  }

  const parsed = bookingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Please fix the highlighted fields.", errors: fieldErrors(parsed.error) };
  const { talentId, ...data } = parsed.data;

  const talent = await db.talent.findFirst({
    where: { id: talentId, published: true, consent: true },
    select: { id: true, name: true },
  });
  if (!talent) return { ok: false, message: "This profile isn't available for booking right now." };

  if (data.eventDate.toISOString().slice(0, 10) === todayIST() && toMinutes(data.startTime) <= nowMinutesIST()) {
    return { ok: false, message: "That time has already passed.", errors: { startTime: ["Pick a time later today"] } };
  }
  const clash = await findClash(talent.id, data.eventDate, data.startTime, data.endTime);
  if (clash) {
    const when = fmtTimeRange(clash.startTime, clash.endTime) ?? "the whole day";
    return {
      ok: false,
      message: `${talent.name} is already booked on this date (${when}). Please pick another time.`,
      errors: { startTime: ["This time is already booked"] },
    };
  }

  const booking = await db.booking.create({
    data: { ...data, clientId: client.id, talentId: talent.id, talentName: talent.name },
  });

  // Remember the phone for next time.
  if (data.phone && !client.phone) await db.client.update({ where: { id: client.id }, data: { phone: data.phone } }).catch(() => {});

  // Emails: the team (admin list) + a confirmation to the client. Failures never block the booking.
  if (mailConfigured()) {
    const [brand, to] = await Promise.all([brandForMail(), teamInbox("talent")]);
    const results = await Promise.allSettled([sendBookingTeamEmail(booking, client, to, brand), sendBookingClientEmail(booking, client, brand)]);
    results.forEach((r) => r.status === "rejected" && console.error("Booking email failed:", r.reason));
    if (results[0].status === "fulfilled") {
      await db.booking.update({ where: { id: booking.id }, data: { notifiedAt: new Date() } }).catch(() => {});
    }
  }

  redirect(`/account?booked=${booking.id}`);
}

/** Clients can cancel their own booking while it's still pending. */
export async function cancelBooking(id: string) {
  const client = await requireClient();
  const booking = await db.booking.findFirst({ where: { id, clientId: client.id } });
  if (!booking || booking.status !== "pending") return { ok: false, message: "Only pending bookings can be cancelled." };
  const updated = await db.booking.update({ where: { id }, data: { status: "cancelled" } });

  if (mailConfigured()) {
    const [brand, to] = await Promise.all([brandForMail(), teamInbox("talent")]);
    await sendBookingTeamEmail(updated, client, to, brand, "cancelled").catch((e) => console.error("Cancel email failed:", e));
  }
  redirect("/account");
}
