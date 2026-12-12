/**
 * Static site config. Business details (name, contacts, socials) live in the
 * database and are edited in /admin/settings; see lib/settings.ts.
 */
/**
 * The public address Google sees (canonical links, sitemap, robots, emails).
 * A localhost value is ignored in production builds: shipping it made every page
 * tell Google its "real" URL was http://localhost:3000, which blocks indexing.
 */
function siteUrl() {
  const env = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  const isLocal = !!env && /localhost|127\.0\.0\.1|0\.0\.0\.0/.test(env);
  if (env && !(isLocal && process.env.NODE_ENV === "production")) return env;
  return "https://www.webond.in";
}

/** Google Tag Manager container (public id). Set up GA4 and other tags inside GTM. */
export const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID?.trim() || "GTM-MB4W8ZXC";

/** Google AdSense publisher id (public, shown in every page's source anyway). */
export const ADSENSE_CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim() || "ca-pub-1161978357644631";

export const siteConfig = {
  // Name, tagline, city, phone, WhatsApp, email, address and socials are edited in /admin/settings.
  name: "Webond",
  domain: "webond.in",
  description:
    "We provide podcast hosts (celebrities, creators and experts) for your show. We also build web and mobile software, and edit your episodes, reels and videos.",
  url: siteUrl(),
  locale: "en_IN",
} as const;

/**
 * Who handles what. Emails are routed here automatically (plus the admin's
 * notification list), and clients' replies go to the right person.
 */
export const teamContacts = {
  support: { email: "assist@webond.in", label: "Support & general", blurb: "Questions, help with your account or anything else" },
  talent: { email: "pr@webond.in", label: "Podcasts, creators & PR", blurb: "Booking hosts, guests, influencers and creators" },
  studio: { email: "deepak@webond.in", label: "Development & video editing", blurb: "Websites, apps, AI tools and video edits" },
} as const;

export type TeamKey = keyof typeof teamContacts;

export type NavItem = { label: string; href: string; description?: string };

export const mainNav: NavItem[] = [
  { label: "Home", href: "/" },
  { label: "Talent", href: "/talent" },
  { label: "Development", href: "/development" },
  { label: "Editing", href: "/editing" },
  { label: "Blog", href: "/blog" },
  { label: "Contact", href: "/contact" },
];

export const footerNav: { title: string; items: NavItem[] }[] = [
  {
    title: "Talent & brand",
    items: [
      { label: "Talent roster", href: "/talent" },
      { label: "Request a creator", href: "/request-creator" },
      { label: "My bookings", href: "/account" },
      { label: "Get a quote", href: "/contact" },
    ],
  },
  {
    title: "Software",
    items: [
      { label: "Software development", href: "/development" },
      { label: "Projects we've built", href: "/development#builds" },
      { label: "How we work", href: "/development#process" },
      { label: "Get a free estimate", href: "/contact" },
    ],
  },
  {
    title: "Video editing",
    items: [
      { label: "Showreel", href: "/editing" },
      { label: "All edits", href: "/editing#edits" },
      { label: "Send your footage", href: "/contact" },
    ],
  },
  {
    title: "Company",
    items: [
      { label: "About us", href: "/about" },
      { label: "Blog", href: "/blog" },
      { label: "Contact", href: "/contact" },
      { label: "Privacy policy", href: "/privacy" },
      { label: "Terms of use", href: "/terms" },
    ],
  },
];
