/** Per-page hero copy editable in /admin/settings. */
export type PageHeading = {
  eyebrow?: string;
  title?: string;
  lede?: string;
  outro?: string;
};

export type PageHeadings = {
  home?: PageHeading;
  talent?: PageHeading;
  work?: PageHeading;
  services?: PageHeading;
  editing?: PageHeading;
  development?: PageHeading;
  contact?: PageHeading;
  blog?: PageHeading;
};

/** Business details editable in /admin/settings. Safe to import on the client. */
export type SiteSettings = {
  name: string;
  tagline: string;
  city: string;
  email: string;
  phone: string;
  whatsapp: string;
  address: string;
  instagram: string;
  youtube: string;
  linkedin: string;
  x: string;
  facebook: string;
  pageHeadings: PageHeadings;
};

export const DEFAULT_SETTINGS: SiteSettings = {
  name: "Webond",
  tagline: "",
  city: "",
  email: "assist@webond.in",
  phone: "",
  whatsapp: "",
  address: "",
  instagram: "",
  youtube: "",
  linkedin: "",
  x: "",
  facebook: "",
  pageHeadings: {},
};

/** wa.me link, or null when no WhatsApp number is set. */
export function waLink(s: Pick<SiteSettings, "whatsapp">, message = "Hi! I'd like to know more about your services.") {
  const digits = s.whatsapp.replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : null;
}

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

export function socialLinks(s: SiteSettings) {
  return (
    [
      ["instagram", "Instagram", s.instagram],
      ["youtube", "YouTube", s.youtube],
      ["linkedin", "LinkedIn", s.linkedin],
      ["x", "X", s.x],
      ["facebook", "Facebook", s.facebook],
    ] as const
  ).filter(([, , href]) => href);
}
