import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { siteConfig, teamContacts, type TeamKey } from "@/config/site";
import { CREATOR_PURPOSES, CREATOR_STATUS_LABEL, type CreatorPurpose, type CreatorStatus } from "@/config/creator-requests";
import { fmtTimeRange } from "@/lib/booking-slots";
import type { SiteSettings } from "@/lib/site-settings";
import { buttons, chips, contact, details, doc, link, para, quote, steps, strong, text, esc, type MailBrand, type Tone } from "@/lib/email/template";

/*
 * Outgoing email over SMTP (Google Workspace / Gmail by default):
 *   SMTP_USER = assist@webond.in (the mailbox that sends)
 *   SMTP_PASS = its App Password. Other providers: also set SMTP_HOST / SMTP_PORT.
 *
 * Routing (see teamContacts in config/site.ts):
 *   podcasts, creators & bookings → pr@webond.in
 *   development & video editing  → deepak@webond.in
 *   everything else              → assist@webond.in
 * plus the admin's notification list from /admin/settings. Clients' replies go to the
 * person handling their request.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** "a@x.com, b@y.com\nc@z.com" → unique, valid, lower-cased addresses (max 20). */
export function parseEmails(input: string | null | undefined) {
  return Array.from(
    new Set(
      (input ?? "")
        .split(/[\s,;]+/)
        .map((e) => e.trim().toLowerCase())
        .filter((e) => EMAIL_RE.test(e)),
    ),
  ).slice(0, 20);
}

export const mailConfigured = () => !!(process.env.SMTP_USER && process.env.SMTP_PASS);

let transporter: Transporter | null = null;
function transport() {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 465);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER,
        // App passwords are shown with spaces ("abcd efgh ijkl mnop"); strip them.
        pass: (process.env.SMTP_PASS ?? "").replace(/\s+/g, ""),
      },
      // Never let a slow mail server hang the visitor's form submit.
      connectionTimeout: 8_000,
      greetingTimeout: 8_000,
      socketTimeout: 10_000,
    });
  }
  return transporter;
}

/** Brand details for the email header / footer, from the admin's settings. */
export function mailBrand(s: Pick<SiteSettings, "name" | "tagline" | "city" | "email" | "instagram" | "youtube" | "linkedin" | "x" | "facebook">): MailBrand {
  return {
    name: s.name || siteConfig.name,
    url: siteConfig.url,
    domain: siteConfig.domain,
    tagline: s.tagline || undefined,
    city: s.city || undefined,
    supportEmail: teamContacts.support.email,
    socials: (
      [
        ["Instagram", s.instagram],
        ["YouTube", s.youtube],
        ["LinkedIn", s.linkedin],
        ["X", s.x],
        ["Facebook", s.facebook],
      ] as const
    )
      .filter(([, href]) => href)
      .map(([label, href]) => ({ label, href })),
  };
}

const from = (brand: MailBrand, suffix = "") => ({ name: `${brand.name}${suffix}`, address: process.env.SMTP_USER! });
const firstName = (n: string) => n.trim().split(/\s+/)[0] || "there";
const istNow = () => new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(new Date());
const waHref = (phone?: string | null) => {
  const d = phone?.replace(/\D/g, "") ?? "";
  return d.length >= 10 ? `https://wa.me/${d.length === 10 ? `91${d}` : d}` : null;
};

/** Quick actions for team alerts: reply, WhatsApp, admin. */
function teamActions(email: string, name: string, phone: string | null | undefined, adminPath: string) {
  const wa = waHref(phone);
  return buttons([
    { href: `mailto:${email}`, label: `Reply to ${firstName(name)}` },
    ...(wa ? [{ href: wa, label: "WhatsApp", variant: "dark" as const }] : []),
    { href: `${siteConfig.url}${adminPath}`, label: "Open in admin", variant: "ghost" as const },
  ]);
}

/* =====================================================================
 * Enquiries (contact / quote forms)
 * ===================================================================== */

export type EnquiryMail = {
  id: string;
  type: string;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  message: string;
  budget?: string | null;
  eventDate?: string | null;
  about?: string | null; // talent name or service title
};

const enquiryKind = (e: EnquiryMail) => (e.type === "talent" ? "Talent booking" : e.type === "service" ? "Service enquiry" : "General enquiry");

/** New enquiry → the team. Reply-To is the visitor, so "Reply" answers them directly. */
export async function sendEnquiryEmail(e: EnquiryMail, to: string[], brand: MailBrand) {
  const kind = enquiryKind(e);
  const title = e.about ? `${e.name} is asking about ${e.about}` : `New ${kind.toLowerCase()} from ${e.name}`;
  const rows: [string, string | null | undefined, { html?: boolean; highlight?: boolean }?][] = [
    ["About", e.about ? `${kind}: ${e.about}` : kind, { highlight: true }],
    ["Name", e.name],
    ["Email", `<a href="mailto:${esc(e.email)}" style="color:#d63a12;text-decoration:none;font-weight:600">${esc(e.email)}</a>`, { html: true }],
    ["Phone / WhatsApp", e.phone],
    ["Company / brand", e.company],
  ];
  const body = [
    chips([
      ["Budget", e.budget],
      ["When", e.eventDate],
      ["Received", `${istNow()} IST`],
    ]),
    details("Lead details", rows, e.id),
    quote("Their message", e.message),
    teamActions(e.email, e.name, e.phone, "/admin/enquiries"),
    para("Tip: reply within an hour, and leads are far more likely to say yes.", { muted: true, size: 13, top: 8 }),
  ].join("");

  await transport().sendMail({
    from: from(brand, " Website"),
    to,
    replyTo: { name: e.name, address: e.email },
    subject: `🔥 New lead: ${e.name}${e.about ? ` → ${e.about}` : ""}`,
    text: text([title, "", ...rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${k === "Email" ? e.email : v}`), "", e.message, "", `${siteConfig.url}/admin/enquiries`]),
    html: doc(brand, {
      preheader: `${e.name}: ${e.message.slice(0, 90)}`,
      hero: { pill: `New lead · ${kind}`, tone: "accent", title, subtitle: e.company ? `From ${e.company}` : "Straight from your website." },
      body,
      reason: "You get this because you're on the team that handles website enquiries.",
    }),
    headers: { "X-Entity-Ref-ID": e.id }, // stops Gmail threading unrelated enquiries together
  });
}

/** New enquiry → the visitor: "we've got it, here's what happens next". */
export async function sendEnquiryClientEmail(e: EnquiryMail, team: TeamKey, brand: MailBrand) {
  const person = teamContacts[team];
  const kind = enquiryKind(e);
  const next =
    team === "studio"
      ? [
          { title: "We read your brief", text: "Within a few hours, a senior developer / editor goes through what you need." },
          { title: "A quick call", text: "15 minutes to understand your goals. No jargon, no pressure." },
          { title: "Your fixed quote", text: "Scope, timeline and price in writing within 24 hours." },
        ]
      : team === "talent"
        ? [
            { title: "We check availability", text: "We contact the talent's team about your dates and brief." },
            { title: "You get options", text: "Availability, rates and any alternatives that fit your budget." },
            { title: "We lock it in", text: "Once you're happy, we confirm everything in writing." },
          ]
        : [
            { title: "We read your message", text: "The right person on our team picks it up today." },
            { title: "We get back to you", text: "Usually within a few hours, always within 24." },
          ];
  const body = [
    para(`Hi ${esc(firstName(e.name))},`),
    para(`Thanks for reaching out to ${strong(brand.name)}! Your message is with ${strong(person.label.toLowerCase())}, and a real person will get back to you ${strong("within 24 hours")} (usually much sooner).`),
    details("Your request", [
      ["About", e.about ? `${kind}: ${e.about}` : kind, { highlight: true }],
      ["Budget", e.budget],
      ["When", e.eventDate],
      ["Company", e.company],
    ], e.id),
    quote("What you told us", e.message, "slate"),
    steps("What happens next", next, 0),
    buttons([{ href: brand.url, label: `Explore ${brand.name}` }]),
    contact(person),
  ].join("");

  await transport().sendMail({
    from: from(brand),
    to: { name: e.name, address: e.email },
    replyTo: { name: `${brand.name} · ${person.label}`, address: person.email },
    subject: `We've got your message, ${firstName(e.name)} ✨`,
    text: text([
      `Hi ${firstName(e.name)},`,
      "",
      `Thanks for reaching out to ${brand.name}! ${person.label} will get back to you within 24 hours.`,
      "",
      "What you told us:",
      e.message,
      "",
      `Questions? Just reply, or write to ${person.email}.`,
      "",
      `${brand.name} · ${brand.domain}`,
    ]),
    html: doc(brand, {
      preheader: `Thanks, ${firstName(e.name)}! ${person.label} will reply within 24 hours.`,
      hero: { pill: "✓ Message received", tone: "green", title: "We've got it. Talk soon!", subtitle: "Here's a copy of your request and what happens next." },
      body,
      reason: `You're receiving this because you contacted ${brand.name} through ${brand.domain}.`,
    }),
    headers: { "X-Entity-Ref-ID": `${e.id}-ack` },
  });
}

/** Used by the "Send test email" button in admin settings. */
export async function sendTestEmail(to: string[], brand: MailBrand) {
  await transport().sendMail({
    from: from(brand, " Website"),
    to,
    subject: `✅ Test email from ${brand.name}`,
    text: "Email notifications are working. New enquiries, bookings and creator requests from the website will arrive at this address.",
    html: doc(brand, {
      preheader: "Your website can send email. You're all set.",
      hero: { pill: "✓ All set", tone: "green", title: "Email notifications are working", subtitle: "This is what your clients and your team will see." },
      body: [
        para("New enquiries, bookings and creator requests from the website will arrive here, and clients get a matching confirmation."),
        steps("Who gets what", [
          { title: teamContacts.talent.label, text: `${teamContacts.talent.email}: podcast hosts, creator bookings and creator requests.` },
          { title: teamContacts.studio.label, text: `${teamContacts.studio.email}: development and video editing enquiries.` },
          { title: teamContacts.support.label, text: `${teamContacts.support.email}: everything else.` },
        ]),
        buttons([{ href: `${siteConfig.url}/admin/settings`, label: "Open settings" }]),
      ].join(""),
      reason: "Sent from the Send test email button in your admin settings.",
    }),
  });
}

/** Turn an SMTP error into advice an admin can act on. */
export function explainMailError(err: unknown) {
  const msg = err instanceof Error ? err.message : String(err);
  if (/535|Username and Password not accepted|Invalid login|BadCredentials/i.test(msg))
    return "The mail server rejected the login. Use an App Password (not your normal password) and check SMTP_USER.";
  if (/ETIMEDOUT|ECONNECTION|ECONNREFUSED|ENOTFOUND|timeout/i.test(msg)) return "Couldn't reach the mail server (check SMTP_HOST / SMTP_PORT).";
  return msg.slice(0, 300);
}

/* =====================================================================
 * Bookings
 * ===================================================================== */

export type BookingMail = {
  id: string;
  talentName: string;
  service: string;
  eventDate: Date;
  startTime?: string | null;
  endTime?: string | null;
  city: string;
  phone: string | null;
  details: string;
  status: string;
  adminNote: string | null;
};
type ClientMail = { name: string; email: string; company?: string | null };

const fmtDate = (d: Date) => new Intl.DateTimeFormat("en-IN", { dateStyle: "full", timeZone: "UTC" }).format(d);

/** "Add to Google Calendar" link for a confirmed booking (times are IST). */
function calendarLink(b: BookingMail, brand: MailBrand) {
  const ymd = b.eventDate.toISOString().slice(0, 10).replace(/-/g, "");
  let dates: string;
  if (b.startTime && b.endTime) {
    const t = (hm: string) => (hm === "24:00" ? "235900" : `${hm.replace(":", "")}00`);
    dates = `${ymd}T${t(b.startTime)}/${ymd}T${t(b.endTime)}`;
  } else {
    const next = new Date(b.eventDate.getTime() + 86_400_000).toISOString().slice(0, 10).replace(/-/g, "");
    dates = `${ymd}/${next}`;
  }
  const qs = new URLSearchParams({
    action: "TEMPLATE",
    text: `${b.talentName} · ${b.service} (${brand.name})`,
    dates,
    ctz: "Asia/Kolkata",
    location: b.city,
    details: `Booked through ${brand.name}. Questions: ${teamContacts.talent.email}`,
  });
  return `https://calendar.google.com/calendar/render?${qs}`;
}

const bookingRows = (b: BookingMail): [string, string | null | undefined, { highlight?: boolean }?][] => [
  ["Creator", b.talentName, { highlight: true }],
  ["For", b.service],
  ["Date", fmtDate(b.eventDate)],
  ["Time", fmtTimeRange(b.startTime, b.endTime) ?? "Full day / to be fixed"],
  ["City", b.city],
];

/** New / cancelled booking → the team. */
export async function sendBookingTeamEmail(b: BookingMail, c: ClientMail, to: string[], brand: MailBrand, kind: "new" | "cancelled" = "new") {
  const cancelled = kind === "cancelled";
  const rows = [
    ...bookingRows(b),
    ["Client", c.name] as [string, string],
    ["Email", c.email] as [string, string],
    ["Phone", b.phone] as [string, string | null],
    ["Company", c.company] as [string, string | null | undefined],
  ];
  await transport().sendMail({
    from: from(brand, " Website"),
    to,
    replyTo: { name: c.name, address: c.email },
    subject: cancelled ? `❌ Booking cancelled: ${b.talentName} on ${fmtDate(b.eventDate)}` : `📅 New booking: ${b.talentName} on ${fmtDate(b.eventDate)} (${c.name})`,
    text: text([...rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), "", b.details, "", `${siteConfig.url}/admin/bookings`]),
    html: doc(brand, {
      preheader: `${c.name} · ${b.talentName} · ${fmtDate(b.eventDate)}`,
      hero: cancelled
        ? { pill: "Booking cancelled", tone: "slate", title: `${c.name} cancelled ${b.talentName}`, subtitle: "The slot is free again." }
        : { pill: "New booking request", tone: "accent", title: `${c.name} wants ${b.talentName}`, subtitle: "Confirm it in admin and the client is emailed automatically." },
      body: [details("Booking", rows, b.id), quote("Brief from the client", b.details), cancelled ? buttons([{ href: `${siteConfig.url}/admin/bookings`, label: "Open bookings" }]) : teamActions(c.email, c.name, b.phone, "/admin/bookings")].join(""),
      reason: "You get this because you're on the team that handles bookings.",
    }),
    headers: { "X-Entity-Ref-ID": `${b.id}-${kind}` },
  });
}

const BOOKING_COPY: Record<string, { subject: string; pill: string; tone: Tone; title: string; line: string; step: number }> = {
  pending: {
    subject: "We've received your booking request",
    pill: "⏳ Request received",
    tone: "amber",
    title: "Your request is in!",
    line: "Thanks for booking with us. We're checking availability with the creator's team right now and will confirm within 24 hours.",
    step: 1,
  },
  confirmed: {
    subject: "Your booking is confirmed 🎉",
    pill: "✓ Confirmed",
    tone: "green",
    title: "It's official. You're booked!",
    line: "Great news: your booking is confirmed. Add it to your calendar below; our team will share the run-of-show and next steps shortly.",
    step: 2,
  },
  declined: {
    subject: "An update on your booking request",
    pill: "Not available",
    tone: "rose",
    title: "We couldn't confirm this one",
    line: "Unfortunately this booking isn't possible as requested. Reply to this email and we'll suggest great alternatives for your date and budget.",
    step: 1,
  },
  completed: {
    subject: "Thank you for booking with us",
    pill: "★ Completed",
    tone: "violet",
    title: "That's a wrap. Thank you!",
    line: "It was a pleasure working with you. We'd love to help with your next episode or campaign; just reply whenever you're ready.",
    step: 3,
  },
  cancelled: {
    subject: "Your booking was cancelled",
    pill: "Cancelled",
    tone: "slate",
    title: "Booking cancelled",
    line: "This booking has been cancelled. You can make a new request any time; we're happy to help.",
    step: 0,
  },
};

/** Booking received / status changed → the client. Replies go to the PR team. */
export async function sendBookingClientEmail(b: BookingMail, c: ClientMail, brand: MailBrand) {
  const copy = BOOKING_COPY[b.status] ?? BOOKING_COPY.pending;
  const person = teamContacts.talent;
  const confirmed = b.status === "confirmed";
  const journey = [
    { title: "Request sent", text: "You told us who, when and what for." },
    { title: "Availability check", text: "We confirm the date and details with the creator's team." },
    { title: "Confirmed", text: "Everything locked in writing, with the run-of-show." },
    { title: "Show time", text: "The episode or event happens. We're with you throughout." },
  ];
  const body = [
    para(`Hi ${esc(firstName(c.name))},`),
    para(esc(copy.line)),
    details("Booking", [...bookingRows(b), ["Status", copy.pill.replace(/^[^A-Za-z]+/, ""), { highlight: true }]], b.id),
    b.adminNote ? quote(`A note from ${brand.name}`, b.adminNote, confirmed ? "green" : "accent") : "",
    b.status === "declined" || b.status === "cancelled" ? "" : steps("Your booking journey", journey, copy.step),
    buttons(
      confirmed
        ? [
            { href: calendarLink(b, brand), label: "Add to Google Calendar" },
            { href: `${siteConfig.url}/account`, label: "View my bookings", variant: "ghost" },
          ]
        : b.status === "declined" || b.status === "cancelled"
          ? [
              { href: `${siteConfig.url}/talent`, label: "Explore other creators" },
              { href: `${siteConfig.url}/request-creator`, label: "Request someone else", variant: "ghost" },
            ]
          : [{ href: `${siteConfig.url}/account`, label: "View my bookings" }],
    ),
    contact(person),
  ].join("");

  await transport().sendMail({
    from: from(brand),
    to: { name: c.name, address: c.email },
    replyTo: { name: `${brand.name} · ${person.label}`, address: person.email },
    subject: `${copy.subject}: ${b.talentName}`,
    text: text([
      `Hi ${firstName(c.name)},`,
      "",
      copy.line,
      "",
      ...bookingRows(b).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`),
      b.adminNote ? `\nNote from ${brand.name}: ${b.adminNote}` : null,
      "",
      confirmed ? `Add to calendar: ${calendarLink(b, brand)}` : `Your bookings: ${siteConfig.url}/account`,
      `Questions? Reply or write to ${person.email}.`,
    ]),
    html: doc(brand, {
      preheader: `${copy.title} ${b.talentName} · ${fmtDate(b.eventDate)}`,
      hero: { pill: copy.pill, tone: copy.tone, title: copy.title, subtitle: `${b.talentName} · ${fmtDate(b.eventDate)}` },
      body,
      reason: `You're receiving this because you made a booking on ${brand.domain}.`,
    }),
    headers: { "X-Entity-Ref-ID": `${b.id}-${b.status}` },
  });
}

/* =====================================================================
 * Creator requests ("can't find them? tell us who")
 * ===================================================================== */

export type CreatorRequestMail = {
  id: string;
  creatorName: string;
  links: string | null;
  purpose: string;
  budget: string | null;
  timeline: string | null;
  details: string | null;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  status: string;
  adminNote: string | null;
};

const purposeLabel = (p: string) => CREATOR_PURPOSES[p as CreatorPurpose] ?? p;
const linksHtml = (links: string | null) =>
  links
    ? links
        .split(/\s+/)
        .filter((l) => /^https?:\/\//i.test(l))
        .map((l) => link(l, l.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")))
        .join("<br>") || esc(links)
    : null;

/** New creator request → PR team. */
export async function sendCreatorRequestTeamEmail(r: CreatorRequestMail, to: string[], brand: MailBrand) {
  const body = [
    chips([
      ["Wants them for", purposeLabel(r.purpose)],
      ["Budget", r.budget],
      ["When", r.timeline],
    ]),
    details("Creator to reach", [
      ["Creator", r.creatorName, { highlight: true }],
      ["Profiles", linksHtml(r.links), { html: true }],
    ], r.id),
    details("Requested by", [
      ["Name", r.name],
      ["Email", r.email],
      ["Phone / WhatsApp", r.phone],
      ["Company / show", r.company],
    ]),
    r.details ? quote("Their brief", r.details) : "",
    teamActions(r.email, r.name, r.phone, "/admin/requests"),
    para("Next step: find the creator's manager / booking contact and mark the request “Reaching out”. The client is emailed at each step.", { muted: true, size: 13, top: 8 }),
  ].join("");

  await transport().sendMail({
    from: from(brand, " Website"),
    to,
    replyTo: { name: r.name, address: r.email },
    subject: `🎯 Creator request: ${r.creatorName} for ${purposeLabel(r.purpose).toLowerCase()} (${r.name})`,
    text: text([
      `${r.name} wants ${r.creatorName} for: ${purposeLabel(r.purpose)}`,
      r.links ? `Profiles: ${r.links}` : null,
      r.budget ? `Budget: ${r.budget}` : null,
      r.timeline ? `When: ${r.timeline}` : null,
      "",
      `${r.name} · ${r.email}${r.phone ? ` · ${r.phone}` : ""}${r.company ? ` · ${r.company}` : ""}`,
      r.details ? `\n${r.details}` : null,
      "",
      `${siteConfig.url}/admin/requests`,
    ]),
    html: doc(brand, {
      preheader: `${r.name} wants ${r.creatorName} · ${purposeLabel(r.purpose)}`,
      hero: { pill: "New creator request", tone: "violet", title: `Reach ${r.creatorName} for ${r.name}`, subtitle: "They couldn't find this creator on the roster and asked us to get them." },
      body,
      reason: "You get this because you handle creator requests at Webond.",
    }),
    headers: { "X-Entity-Ref-ID": r.id },
  });
}

const REQUEST_COPY: Record<CreatorStatus, { subject: string; pill: string; tone: Tone; title: string; line: (r: CreatorRequestMail) => string; step: number }> = {
  new: {
    subject: "We're on it",
    pill: "✓ Request received",
    tone: "violet",
    title: "We'll reach out for you",
    line: (r) => `Thanks for telling us who you'd love to work with. Our PR team is now finding the right way to reach ${r.creatorName} and pitch your request.`,
    step: 1,
  },
  "reaching-out": {
    subject: "We've contacted them",
    pill: "📨 Reaching out",
    tone: "sky",
    title: "We've reached out",
    line: (r) => `Quick update: we've contacted ${r.creatorName}'s team with your request. These conversations can take a few days; we'll follow up and keep you posted.`,
    step: 2,
  },
  interested: {
    subject: "Good news",
    pill: "★ They're interested",
    tone: "green",
    title: "Great news. They're interested!",
    line: (r) => `${r.creatorName}'s team is interested in your request. We'll share availability, terms and pricing with you next.`,
    step: 3,
  },
  booked: {
    subject: "It's booked 🎉",
    pill: "✓ Booked",
    tone: "green",
    title: "It's happening!",
    line: (r) => `${r.creatorName} is confirmed. Our team will share the final details and next steps with you shortly.`,
    step: 4,
  },
  unavailable: {
    subject: "An update on your request",
    pill: "Not available this time",
    tone: "rose",
    title: "This one didn't work out",
    line: (r) => `We gave it our best, but ${r.creatorName} isn't available for this request. Reply to this email and we'll suggest creators with a similar audience who fit your budget.`,
    step: 0,
  },
};

/** Creator request received / status changed → the visitor. */
export async function sendCreatorRequestClientEmail(r: CreatorRequestMail, brand: MailBrand) {
  const copy = REQUEST_COPY[(r.status as CreatorStatus) in REQUEST_COPY ? (r.status as CreatorStatus) : "new"];
  const person = teamContacts.talent;
  const journey = [
    { title: "You told us who", text: "Your request is saved with our PR team." },
    { title: "We find the right contact", text: "The creator's manager or booking team, usually within 48 hours." },
    { title: "We pitch your request", text: "Your brief, dates and budget, presented professionally." },
    { title: "You get an answer", text: "Availability and terms, or great alternatives." },
    { title: "Booked", text: "Everything confirmed in writing." },
  ];
  const ended = r.status === "unavailable";
  const body = [
    para(`Hi ${esc(firstName(r.name))},`),
    para(esc(copy.line(r))),
    details("Your request", [
      ["Creator", r.creatorName, { highlight: true }],
      ["For", purposeLabel(r.purpose)],
      ["Budget", r.budget],
      ["When", r.timeline],
      ["Status", CREATOR_STATUS_LABEL[(r.status as CreatorStatus)] ?? r.status, { highlight: true }],
    ], r.id),
    r.adminNote ? quote(`A note from ${brand.name}`, r.adminNote, ended ? "rose" : "green") : "",
    ended ? "" : steps("How this works", journey, copy.step),
    buttons(
      ended
        ? [
            { href: `${siteConfig.url}/talent`, label: "Browse our creators" },
            { href: `${siteConfig.url}/request-creator`, label: "Request someone else", variant: "ghost" },
          ]
        : [{ href: `${siteConfig.url}/talent`, label: "Meanwhile, browse our roster" }],
    ),
    contact(person),
  ].join("");

  await transport().sendMail({
    from: from(brand),
    to: { name: r.name, address: r.email },
    replyTo: { name: `${brand.name} · ${person.label}`, address: person.email },
    subject: `${copy.subject}: ${r.creatorName}`,
    text: text([
      `Hi ${firstName(r.name)},`,
      "",
      copy.line(r),
      "",
      `Creator: ${r.creatorName}`,
      `For: ${purposeLabel(r.purpose)}`,
      r.adminNote ? `\nNote from ${brand.name}: ${r.adminNote}` : null,
      "",
      `Questions? Reply or write to ${person.email}.`,
    ]),
    html: doc(brand, {
      preheader: copy.line(r).slice(0, 110),
      hero: { pill: copy.pill, tone: copy.tone, title: copy.title, subtitle: `${r.creatorName} · ${purposeLabel(r.purpose)}` },
      body,
      reason: `You're receiving this because you asked ${brand.name} to reach a creator on ${brand.domain}.`,
    }),
    headers: { "X-Entity-Ref-ID": `${r.id}-${r.status}` },
  });
}
