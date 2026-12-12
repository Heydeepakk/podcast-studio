# Webond: talent, video editing & software website

Website + admin panel for a business that (1) connects brands with celebrities, athletes and creators for
promotions, events and collaborations, (2) edits videos (reels, YouTube, ads, podcast clips, motion graphics) and
(3) builds web and mobile software.

**Stack:** Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS v4 · GSAP (ScrollTrigger, SplitText,
Flip) · Motion · React Three Fiber · Lenis · Prisma 7 · Zod

> **Business details live in the admin:** *Admin → Settings* holds the name (Webond), city, phone, WhatsApp,
> email, address and social links. Empty fields are hidden on the site; the WhatsApp button appears once a
> number is set. No prices are shown anywhere unless you enter one on a service or talent profile.

## Quick start

```bash
npm install                 # also generates the Prisma client
cp .env.example .env        # then set AUTH_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npx prisma migrate dev      # creates dev.db
npm run db:seed             # optional: demo talent, services, work and demo videos
npm run dev                 # http://localhost:3000   ·   admin: http://localhost:3000/admin
```

## Admin panel: `/admin`

Log in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`.

| Section | What you can do |
|---|---|
| **Dashboard** | New-enquiry count, live content counts, latest leads |
| **Enquiries** | Every booking/contact form submission. Filter by status (new → contacted → won/lost), add private notes, reply by email or WhatsApp in one click, delete |
| **Talent** | Add/edit celebrities and creators: photo upload, bio, category, reach, “available for” list, starting price, socials, accent colour. **A profile can only be published after you tick consent** (the person agreed to be listed). Toggle *Published* / *Featured* straight from the list |
| **Services** | Talent, software and content services with features, tech stack, price, icon. Each one gets its own page and enquiry form |
| **Videos** | Your editing portfolio. Upload the final edit (MP4/WebM/MOV, up to 300 MB, with a progress bar) **or** paste a YouTube/Vimeo link. Format (9:16 / 16:9 / 1:1) and duration fill in automatically; **“Use current frame as thumbnail”** grabs the poster from the video. Optionally upload the **raw footage** too and visitors get a drag before/after slider. *Featured* horizontal edits play in the `/editing` hero, *featured* vertical ones lead the reels rails |
| **Settings** | Business name, short description, city, phone, WhatsApp, email, address, Instagram/YouTube/LinkedIn/X/Facebook. Saved changes appear site-wide immediately |
| **Work** | Portfolio case studies: cover + gallery uploads, challenge/solution/result, key numbers (`3×|Conversion rate`), tags, live link. *Featured* projects appear in the stacked showcase |

Changes go live on the website instantly. Public pages are cached and the admin refreshes exactly the affected
pages on save.

## Public pages

| Route | Highlights |
|---|---|
| `/` | GSAP hero + 3D signal wave (R3F), stats, talent/editing/software pillars, autoplaying editing reels, draggable talent carousel, stacked featured work, pinned horizontal process, testimonials marquee, FAQ (+ FAQPage schema), scroll-scrubbed CTA |
| `/talent` | Search + category filters with Motion layout animations, 3D-tilt cards |
| `/talent/[slug]` | Clip-path portrait reveal + parallax, stats, “available for”, booking form, Person schema |
| `/services`, `/services/[slug]` | Sticky category headers, tech-stack marquee, features, related work, enquiry form, Service schema |
| `/work` | Stacked scroll showcase (GSAP) + all-projects index with **list ↔ grid morph (GSAP Flip)**, filter, cursor-following preview |
| `/work/[slug]` | Cover that expands to full-bleed on scroll, metrics, story sections, parallax gallery, next-project link |
| `/editing` | **3D video ring (React Three Fiber)**: your edits play on curved panels; drag to spin, click to watch, scroll to dive in while the headline scatters (GSAP SplitText). Then your showreel playing *inside* giant “EDITS THAT HIT” letters that zoom away on scroll, **pinned sideways-scrolling reels** with 3D hinge and scroll-speed skew (GSAP ScrollTrigger), raw-vs-edit drag slider, filterable edit gallery (hover to preview, click for a full-screen player with prev/next, keyboard control and a before/after toggle), tools marquee, editing services |
| `/contact` | Contact channels + general enquiry form |

All animation respects `prefers-reduced-motion`. The 3D scene only loads on capable desktops and pauses off-screen.

## Forms & security

- Validation with Zod (server-side), inline errors, input preserved on error.
- Spam: honeypot field + per-IP rate limiting (5 enquiries / 10 min; 8 login attempts / 15 min).
- Admin: signed HttpOnly JWT cookie (7 days), checked in `proxy.ts` **and** in every admin page and server action.
- Uploads: images only (type + magic-byte check), max 8 MB, random filenames, served from `/media/*`.

## Content files

| File | What |
|---|---|
| `src/config/site.ts` | Business details, navigation |
| `src/content/home.ts` | Home stats, process, testimonials, FAQ. **Stats & testimonials are demo copy; replace them.** |
| `prisma/seed.ts` | Demo talent/services/work. **All talent and clients are fictional.** Delete them in /admin before launch |

## Deploying

The local setup uses SQLite and stores uploads on disk. For hosting:

- **VPS / Docker / Render / Railway** (persistent disk): works as-is. Run `npx prisma migrate deploy`, then
  `npm run build && npm start`. Keep `dev.db` and `storage/` on the persistent volume.
- **Vercel / serverless** (no persistent disk):
  1. Database: in `prisma/schema.prisma` set `provider = "postgresql"`; `npm i @prisma/adapter-pg pg`; in
     `src/lib/db.ts` use `new PrismaPg({ connectionString: process.env.DATABASE_URL })`. Point `DATABASE_URL` at
     Neon or Supabase, delete `prisma/migrations`, run `npx prisma migrate dev --name init`.
  2. Uploads: replace `saveUpload` in `src/lib/uploads.ts` with Vercel Blob / Cloudinary / S3 (it just needs to
     return a public URL).
  3. Rate limiting: swap `src/lib/rate-limit.ts` for Upstash Redis (in-memory limits don't persist across instances).

## Known notes

- **Demo videos** in `public/samples/` are sample edits rendered with Three.js (watermarked DEMO). Delete them in *Admin → Videos*
  once your own edits are in. Uploads are stored in `storage/uploads/` and served from `/media/…` with range
  support (seeking works). On serverless hosting, move uploads to S3/R2/Cloudinary; a VPS works as is.
- Editing service prices are placeholders: change them in *Admin → Services*.

- `npm audit` reports a ReDoS advisory in `effect`, a dependency of the Prisma **CLI's** config loader. It isn't
  reachable from visitor input. The suggested “fix” downgrades Prisma to v6, so don't run `npm audit fix --force`.
- With Cache Components, an unknown `/talent/xyz` streams the 404 page with `noindex` (status 200). This is expected
  behaviour for streamed routes.
- Built on Next.js 16.5. Bundled docs: `node_modules/next/dist/docs/`.

## Roadmap

- Email notification on new enquiries (Resend)
- Online payments for fixed-price services (Razorpay)
- SEO: sitemap.xml, robots.txt, dynamic OG images, blog
- Analytics (GA4, Meta Pixel, Google Ads) with consent banner
- Reviews with admin approval
