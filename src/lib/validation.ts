import { z } from "zod";
import { TIME_RE, toMinutes } from "./booking-slots";

const optionalText = z
  .string()
  .trim()
  .max(2000)
  .optional()
  .transform((v) => (v ? v : null));

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .optional()
  .refine((v) => !v || v.startsWith("/") || /^https?:\/\//.test(v), "Must be a URL starting with http(s):// or /")
  .transform((v) => (v ? v : null));

const optionalInt = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? Number(v.replace(/[,_\s₹]/g, "")) : null))
  .refine((v) => v === null || (Number.isInteger(v) && v >= 0), "Must be a whole number");

const checkbox = z
  .string()
  .optional()
  .transform((v) => v === "on" || v === "true");

const hex = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #ff5a36")
  .default("#ff5a36");

const slug = z
  .string()
  .trim()
  .max(80)
  .regex(/^[a-z0-9-]*$/, "Lowercase letters, numbers and dashes only")
  .optional();

const order = z
  .string()
  .optional()
  .transform((v) => (v ? Number.parseInt(v, 10) || 0 : 0));

export const talentSchema = z
  .object({
    name: z.string().trim().min(2, "Name is required").max(120),
    slug,
    category: z.string().trim().min(2, "Category is required").max(60),
    headline: z.string().trim().max(160).default(""),
    bio: z.string().trim().max(5000).default(""),
    imageUrl: optionalUrl,
    coverUrl: optionalUrl,
    location: optionalText,
    languages: optionalText,
    reach: optionalInt.transform((v) => v ?? 0),
    offerings: z.string().trim().max(2000).default(""),
    instagram: optionalUrl,
    youtube: optionalUrl,
    x: optionalUrl,
    facebook: optionalUrl,
    website: optionalUrl,
    instagramFollowers: optionalInt,
    youtubeSubscribers: optionalInt,
    facebookFollowers: optionalInt,
    xFollowers: optionalInt,
    engagementRate: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? Number(v.replace(/[%\s]/g, "")) : null))
      .refine((v) => v === null || (Number.isFinite(v) && v >= 0 && v <= 100), "Enter a percentage between 0 and 100"),
    avgViews: optionalInt,
    videoUrl: optionalUrl,
    audience: optionalText,
    startingPrice: optionalInt,
    accent: hex,
    consent: checkbox,
    consentNote: optionalText,
    featured: checkbox,
    published: checkbox,
    order,
  });
// Total reach (sum of platform counts when left empty) and the consent rule are applied in saveItem.

export const serviceSchema = z.object({
  title: z.string().trim().min(2, "Title is required").max(120),
  slug,
  category: z.enum(["talent", "software", "content"]),
  summary: z.string().trim().min(10, "Add a one-line summary").max(240),
  description: z.string().trim().min(20, "Description should be at least 20 characters").max(8000),
  features: z.string().trim().max(4000).default(""),
  tags: z.string().trim().max(2000).default(""),
  icon: z.string().trim().max(40).default("sparkles"),
  startingPrice: optionalInt,
  priceNote: optionalText,
  featured: checkbox,
  published: checkbox,
  order,
});

export const workSchema = z.object({
  title: z.string().trim().min(2, "Title is required").max(140),
  slug,
  client: z.string().trim().min(1, "Client is required").max(120),
  category: z.enum(["talent", "software", "content"]),
  year: z.coerce.number().int().min(2000).max(2100),
  summary: z.string().trim().min(10, "Add a short summary").max(300),
  problem: z.string().trim().max(5000).default(""),
  solution: z.string().trim().max(5000).default(""),
  result: z.string().trim().max(5000).default(""),
  coverUrl: optionalUrl,
  gallery: z.string().trim().max(5000).default(""),
  tags: z.string().trim().max(2000).default(""),
  metrics: z.string().trim().max(2000).default(""),
  liveUrl: optionalUrl,
  accent: hex,
  featured: checkbox,
  published: checkbox,
  order,
});

export const videoSchema = z
  .object({
    title: z.string().trim().min(2, "Title is required").max(140),
    slug,
    client: z.string().trim().max(120).default(""),
    category: z.enum(["reels", "youtube", "ads", "podcast", "motion"]),
    format: z.enum(["vertical", "horizontal", "square"]),
    videoUrl: optionalUrl,
    embedUrl: optionalUrl,
    posterUrl: optionalUrl,
    beforeUrl: optionalUrl,
    description: z.string().trim().max(4000).default(""),
    tools: z.string().trim().max(1000).default(""),
    duration: optionalText,
    views: optionalInt.transform((v) => v ?? 0),
    accent: hex,
    featured: checkbox,
    published: checkbox,
    order,
  })
  .refine((d) => d.videoUrl || d.embedUrl, {
    message: "Upload a video file or paste a YouTube / Vimeo link.",
    path: ["videoUrl"],
  });

export const enquirySchema = z.object({
  type: z.enum(["talent", "service", "general"]),
  name: z.string().trim().min(2, "Please tell us your name").max(120),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Enter your email")
    .max(200)
    .pipe(z.email("Enter a valid email address, e.g. name@company.com")),
  phone: z
    .string()
    .trim()
    .max(30)
    .optional()
    .refine((v) => !v || /^[+\d][\d\s-]{6,}$/.test(v), "Enter a valid phone number")
    .transform((v) => (v ? v : null)),
  company: optionalText,
  message: z.string().trim().min(10, "A few more details please (10+ characters)").max(4000),
  talentId: optionalText,
  serviceId: optionalText,
  /** Honeypot: real users never fill this hidden field. */
  website: z.string().max(0).optional(),
});

export const enquiryStatuses = ["new", "contacted", "won", "lost"] as const;

/** "Request a creator" form (creator isn't on the roster yet). */
export const creatorRequestSchema = z.object({
  creatorName: z.string().trim().min(2, "Who should we reach? Enter their name or handle").max(120),
  links: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .transform((v) => (v ? v : null)),
  purpose: z.enum(["podcast-guest", "podcast-host", "brand", "event", "other"], { message: "Pick what you need them for" }),
  budget: z
    .string()
    .trim()
    .max(60)
    .optional()
    .transform((v) => (v ? v : null)),
  timeline: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => (v ? v : null)),
  details: z
    .string()
    .trim()
    .max(4000)
    .optional()
    .transform((v) => (v ? v : null)),
  name: z.string().trim().min(2, "Please tell us your name").max(120),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Enter your email")
    .max(200)
    .pipe(z.email("Enter a valid email address, e.g. name@company.com")),
  phone: z
    .string()
    .trim()
    .max(30)
    .optional()
    .refine((v) => !v || /^[+\d][\d\s-]{6,}$/.test(v), "Enter a valid phone number")
    .transform((v) => (v ? v : null)),
  company: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => (v ? v : null)),
  /** Honeypot: real users never fill this hidden field. */
  website: z.string().max(0).optional(),
});

export type FieldErrors = Record<string, string[] | undefined>;
// ---------- FAQ (/admin/faqs) ----------
export const faqPages = ["home", "talent", "services", "editing", "blog", "contact"] as const;

export const faqSchema = z.object({
  question: z.string().trim().min(5, "Write the question").max(300),
  answer: z.string().trim().min(5, "Write the answer").max(3000),
  page: z.enum(faqPages).default("home"),
  published: checkbox,
  order,
});

// ---------- Blog (/admin/blog) ----------
export const postSchema = z.object({
  title: z.string().trim().min(5, "Title is required").max(160),
  slug,
  excerpt: z.string().trim().min(20, "Write a 1-2 sentence summary (used on cards and as a fallback meta description)").max(400),
  content: z.string().trim().min(50, "The article needs some content").max(200_000),
  coverUrl: optionalUrl,
  coverAlt: optionalText,
  category: z.string().trim().min(2, "Pick a category").max(60).default("Guides"),
  tags: z
    .string()
    .trim()
    .max(500)
    .default("")
    .transform((v) =>
      Array.from(new Set(v.split(",").map((t) => t.trim()).filter(Boolean)))
        .slice(0, 12)
        .join(", "),
    ),
  author: z.string().trim().max(80).default(""),
  seoTitle: z.string().trim().max(70, "Keep the SEO title under 70 characters").optional().transform((v) => v || null),
  seoDescription: z.string().trim().max(170, "Keep the meta description under 170 characters").optional().transform((v) => v || null),
  focusKeyword: z.string().trim().max(80).optional().transform((v) => v || null),
  canonicalUrl: optionalUrl,
  noindex: checkbox,
  published: checkbox,
  featured: checkbox,
  publishedAt: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? new Date(v) : null))
    .refine((d) => d === null || !Number.isNaN(d.getTime()), "Invalid date"),
});

export type FormState = { ok: boolean; message?: string; errors?: FieldErrors } | null;

/** Turn a Zod error into { field: [messages] } for inline form errors. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  return z.flattenError(error).fieldErrors as FieldErrors;
}

// ---------- Site settings (/admin/settings) ----------
const text = (max: number) => z.string().trim().max(max).optional().default("");
const socialUrl = z
  .string()
  .trim()
  .max(300)
  .optional()
  .default("")
  .refine((v) => !v || /^https:\/\//.test(v), "Paste the full link, starting with https://");

const pageHeadingSchema = z.object({
  eyebrow: z.string().trim().max(80, "Page copy: eyebrow must be 80 characters or less").optional().default(""),
  title: z.string().trim().max(200, "Page copy: title must be 200 characters or less").optional().default(""),
  lede: z.string().trim().max(400, "Page copy: sub-line must be 400 characters or less").optional().default(""),
  outro: z.string().trim().max(200, "Page copy: outro must be 200 characters or less").optional().default(""),
});
const pageHeadingsSchema = z
  .object(Object.fromEntries(["home", "talent", "work", "services", "editing", "development", "contact", "blog"].map((k) => [k, pageHeadingSchema.optional()])))
  .strip();

export const settingsSchema = z.object({
  name: z.string().trim().min(1, "Business name is required").max(60),
  tagline: text(220),
  city: text(60),
  email: z.union([z.literal(""), z.email("Enter a valid email").max(120)]).optional().default(""),
  phone: text(30).refine((v) => !v || /^[+\d][\d\s()-]{6,}$/.test(v), "Enter a valid phone number"),
  whatsapp: text(20)
    .transform((v) => v.replace(/\D/g, ""))
    .refine((v) => !v || (v.length >= 10 && v.length <= 15), "Digits with country code, e.g. 919876543210"),
  address: text(300),
  instagram: socialUrl,
  youtube: socialUrl,
  linkedin: socialUrl,
  x: socialUrl,
  facebook: socialUrl,
  /** Who gets new-enquiry emails: one per line or comma-separated. */
  notifyEmails: z
    .string()
    .max(2000)
    .optional()
    .default("")
    .superRefine((v, ctx) => {
      const list = v.split(/[\s,;]+/).filter(Boolean);
      const bad = list.filter((e) => !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e));
      if (bad.length) ctx.addIssue({ code: "custom", message: `Not a valid email: ${bad.slice(0, 3).join(", ")}` });
      if (list.length > 20) ctx.addIssue({ code: "custom", message: "Up to 20 addresses" });
    })
    .transform((v) =>
      Array.from(new Set(v.split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean))).join("\n"),
    ),
  /** Page headings: submitted as JSON string from the form. Unknown pages/fields are dropped, blanks removed. */
  pageHeadings: z
    .string()
    .max(20_000)
    .optional()
    .default("{}")
    .transform((v, ctx) => {
      let json: unknown;
      try {
        json = JSON.parse(v);
      } catch {
        json = {};
      }
      const parsed = pageHeadingsSchema.safeParse(json);
      if (!parsed.success) {
        ctx.addIssue({ code: "custom", message: parsed.error.issues[0]?.message ?? "Page copy is too long" });
        return z.NEVER;
      }
      const clean: Record<string, Record<string, string>> = {};
      for (const [page, fields] of Object.entries(parsed.data)) {
        const kept = Object.fromEntries(Object.entries(fields ?? {}).filter(([, val]) => val));
        if (Object.keys(kept).length) clean[page] = kept;
      }
      return JSON.stringify(clean);
    }),
});

// ---------- Client accounts & bookings ----------
const clientEmail = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Enter your email")
  .max(200)
  .pipe(z.email("Enter a valid email address, e.g. name@company.com"));

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Please tell us your name").max(120),
  email: clientEmail,
  password: z.string().min(8, "Use at least 8 characters").max(128, "That's too long (max 128)"),
});

export const signInSchema = z.object({
  email: clientEmail,
  password: z.string().min(1, "Enter your password").max(128),
});

export const bookingStatuses = ["pending", "confirmed", "declined", "completed", "cancelled"] as const;
export type BookingStatus = (typeof bookingStatuses)[number];

/** Today's date as YYYY-MM-DD in India time (bookings are local events). */
export const todayIST = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);

export const bookingSchema = z.object({
  talentId: z.string().min(1).max(40),
  service: z.string().trim().min(2, "Pick what you need").max(120),
  eventDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date")
    .refine((d) => d >= todayIST(), "Pick today or a future date")
    .refine((d) => d <= `${Number(todayIST().slice(0, 4)) + 2}${todayIST().slice(4)}`, "Pick a date within the next 2 years")
    .transform((d) => new Date(`${d}T00:00:00.000Z`)),
  city: z.string().trim().min(2, "Where will it happen? (city, or 'Online')").max(80),
  phone: z
    .string()
    .trim()
    .max(30)
    .optional()
    .refine((v) => !v || /^[+\d][\d\s-]{6,}$/.test(v), "Enter a valid phone number")
    .transform((v) => (v ? v : null)),
  details: z.string().trim().min(10, "A few more details please (10+ characters)").max(3000),
  startTime: z.string().regex(TIME_RE, "Pick a start time"),
  endTime: z.string().regex(TIME_RE, "Pick an end time"),
}).superRefine((v, ctx) => {
  if (toMinutes(v.endTime) <= toMinutes(v.startTime)) {
    ctx.addIssue({ code: "custom", path: ["endTime"], message: "End time must be after the start time" });
  }
  if (toMinutes(v.startTime) >= 24 * 60) ctx.addIssue({ code: "custom", path: ["startTime"], message: "Pick a start time" });
});
