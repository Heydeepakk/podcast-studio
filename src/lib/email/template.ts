import "server-only";

/*
 * Webond email design kit. Table-based, inline-styled HTML that renders the same in
 * Gmail, Outlook, Apple Mail and phone apps. Every template is built from these pieces:
 *
 *   doc()       → page: preheader, brand bar, dark hero with a status pill, white card, footer
 *   para()      → paragraph            details() → "ticket" of label / value rows
 *   steps()     → "What happens next"  buttons() → bulletproof CTA buttons
 *   quote()     → a message block      contact() → "your contact at Webond" card
 */

export const C = {
  accent: "#ff5a36",
  accentDeep: "#d63a12",
  ink: "#16151a",
  muted: "#6b6873",
  line: "#ece8e3",
  page: "#f4f1ec",
  paper: "#ffffff",
  ticket: "#faf8f5",
  night: "#0b0b10",
};

export const TONES = {
  accent: { bg: "#ff5a36", soft: "#fff1ec", text: "#ffffff" },
  amber: { bg: "#f59e0b", soft: "#fff7e6", text: "#1c1408" },
  green: { bg: "#10b981", soft: "#e9faf3", text: "#ffffff" },
  rose: { bg: "#e11d48", soft: "#fdecef", text: "#ffffff" },
  violet: { bg: "#7c3aed", soft: "#f3edff", text: "#ffffff" },
  slate: { bg: "#64748b", soft: "#f1f5f9", text: "#ffffff" },
  sky: { bg: "#0ea5e9", soft: "#e8f7fe", text: "#ffffff" },
} as const;
export type Tone = keyof typeof TONES;

export type MailBrand = {
  name: string;
  url: string;
  domain: string;
  tagline?: string;
  city?: string;
  supportEmail: string;
  socials: { label: string; href: string }[];
};

const FONT = `-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Helvetica,Arial,sans-serif`;

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const nl2br = (s: string) => esc(s).replace(/\n/g, "<br>");

/* ---------------- Pieces ---------------- */

export const para = (html: string, opts: { muted?: boolean; size?: number; top?: number } = {}) =>
  `<p style="margin:${opts.top ?? 0}px 0 16px;font-size:${opts.size ?? 16}px;line-height:1.65;color:${opts.muted ? C.muted : C.ink}">${html}</p>`;

export const strong = (s: string) => `<strong style="color:${C.ink}">${esc(s)}</strong>`;

export const link = (href: string, label: string) => `<a href="${esc(href)}" style="color:${C.accentDeep};text-decoration:none;font-weight:600">${esc(label)}</a>`;

/** A ticket-style card of label / value rows. Values are plain text unless `html: true`. */
export function details(title: string, rows: [string, string | null | undefined, { html?: boolean; highlight?: boolean }?][], ref?: string) {
  const body = rows
    .filter(([, v]) => v)
    .map(([k, v, o], i, all) => {
      const border = i < all.length - 1 ? `border-bottom:1px dashed ${C.line};` : "";
      const value = o?.html ? v! : nl2br(v!);
      return `<tr>
<td style="${border}padding:12px 0;font-size:13px;color:${C.muted};width:38%;vertical-align:top">${esc(k)}</td>
<td style="${border}padding:12px 0;font-size:15px;color:${C.ink};font-weight:${o?.highlight ? 700 : 500};vertical-align:top">${value}</td>
</tr>`;
    })
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;background:${C.ticket};border:1px solid ${C.line};border-radius:16px">
<tr><td style="padding:16px 20px 4px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="font-size:11px;letter-spacing:1.6px;text-transform:uppercase;font-weight:700;color:${C.muted}">${esc(title)}</td>
${ref ? `<td align="right" style="font-size:11px;letter-spacing:1px;color:${C.muted};font-family:ui-monospace,Menlo,Consolas,monospace">#${esc(ref.slice(-8).toUpperCase())}</td>` : ""}
</tr></table>
</td></tr>
<tr><td style="padding:0 20px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${body}</table></td></tr>
</table>`;
}

/** Numbered "what happens next" timeline. Steps before `current` show a tick. */
export function steps(title: string, list: { title: string; text: string }[], current = 0) {
  const rows = list
    .map((s, i) => {
      const done = i < current;
      const now = i === current;
      const dot = done
        ? `<td width="30" height="30" align="center" style="width:30px;height:30px;border-radius:15px;background:${TONES.green.bg};color:#fff;font-size:15px;font-weight:700">&#10003;</td>`
        : `<td width="30" height="30" align="center" style="width:30px;height:30px;border-radius:15px;background:${now ? C.accent : C.ticket};border:1px solid ${now ? C.accent : C.line};color:${now ? "#fff" : C.muted};font-size:13px;font-weight:700">${i + 1}</td>`;
      return `<tr>
<td width="44" valign="top" style="padding:0 0 18px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${dot}</tr></table></td>
<td valign="top" style="padding:3px 0 18px">
<div style="font-size:15px;font-weight:700;color:${done ? C.muted : C.ink}">${esc(s.title)}</div>
<div style="margin-top:3px;font-size:14px;line-height:1.55;color:${C.muted}">${esc(s.text)}</div>
</td></tr>`;
    })
    .join("");
  return `<div style="margin:8px 0 6px;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;font-weight:700;color:${C.muted}">${esc(title)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:10px 0 12px">${rows}</table>`;
}

type Btn = { href: string; label: string; variant?: "primary" | "ghost" | "dark" };

/** Bulletproof buttons (tables, so Outlook keeps the shape). */
export function buttons(list: Btn[]) {
  const cells = list
    .map((b) => {
      const v = b.variant ?? "primary";
      const bg = v === "primary" ? C.accent : v === "dark" ? C.ink : C.paper;
      const color = v === "ghost" ? C.ink : "#ffffff";
      const border = v === "ghost" ? `border:1px solid ${C.line};` : "";
      return `<td style="padding:0 10px 10px 0"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td align="center" bgcolor="${bg}" style="border-radius:999px;${border}background:${bg}">
<a href="${esc(b.href)}" style="display:inline-block;padding:14px 24px;font-family:${FONT};font-size:15px;font-weight:700;color:${color};text-decoration:none;border-radius:999px">${esc(b.label)}</a>
</td></tr></table></td>`;
    })
    .join("");
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 18px"><tr>${cells}</tr></table>`;
}

/** A message / note block with an accent edge. */
export function quote(label: string, text: string, tone: Tone = "accent") {
  const t = TONES[tone];
  return `<div style="margin:4px 0 8px;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;font-weight:700;color:${C.muted}">${esc(label)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px"><tr>
<td width="4" style="width:4px;background:${t.bg};border-radius:4px 0 0 4px"></td>
<td style="background:${t.soft};border-radius:0 12px 12px 0;padding:16px 18px;font-size:15px;line-height:1.65;color:${C.ink}">${nl2br(text)}</td>
</tr></table>`;
}

/** "Your contact at Webond" card. */
export function contact(person: { label: string; email: string; blurb?: string }, note = "Just reply to this email. It goes straight to the person handling your request.") {
  const initial = person.label.trim()[0]?.toUpperCase() ?? "W";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:12px 0 4px;border:1px solid ${C.line};border-radius:16px">
<tr><td style="padding:18px 20px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td width="44" height="44" align="center" style="width:44px;height:44px;border-radius:22px;background:${C.ink};color:#fff;font-size:18px;font-weight:700">${esc(initial)}</td>
<td style="padding-left:14px">
<div style="font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:${C.muted};font-weight:700">Your contact · ${esc(person.label)}</div>
<div style="margin-top:3px;font-size:15px;font-weight:700"><a href="mailto:${esc(person.email)}" style="color:${C.ink};text-decoration:none">${esc(person.email)}</a></div>
</td></tr></table>
<div style="margin-top:12px;font-size:13px;line-height:1.55;color:${C.muted}">${esc(note)}</div>
</td></tr></table>`;
}

/** Small key facts in a row, e.g. for team alerts: [["Budget", "₹50k"], …] */
export function chips(items: [string, string | null | undefined][]) {
  const cells = items
    .filter(([, v]) => v)
    .map(
      ([k, v]) =>
        `<td style="padding:0 8px 8px 0"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:${C.ticket};border:1px solid ${C.line};border-radius:12px;padding:10px 14px">
<div style="font-size:10px;letter-spacing:1.4px;text-transform:uppercase;color:${C.muted};font-weight:700">${esc(k)}</div>
<div style="margin-top:2px;font-size:14px;font-weight:700;color:${C.ink}">${esc(v!)}</div></td></tr></table></td>`,
    )
    .join("");
  return cells ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:4px 0 16px"><tr>${cells}</tr></table>` : "";
}

/* ---------------- Page ---------------- */

export type Hero = { pill: string; tone?: Tone; title: string; subtitle?: string };

export function doc(brand: MailBrand, opts: { preheader: string; hero: Hero; body: string; reason: string }) {
  const tone = TONES[opts.hero.tone ?? "accent"];
  const socials = brand.socials.map((s) => `<a href="${esc(s.href)}" style="color:${C.muted};text-decoration:none;font-weight:600">${esc(s.label)}</a>`).join(`<span style="color:${C.line}">&nbsp;&nbsp;·&nbsp;&nbsp;</span>`);
  const year = new Date().getFullYear();

  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">
<title>${esc(opts.hero.title)}</title>
<style>
  @media (max-width:620px){ .px{padding-left:22px!important;padding-right:22px!important} .h1{font-size:26px!important} }
  a{color:${C.accentDeep}}
</style>
</head>
<body style="margin:0;padding:0;background:${C.page};font-family:${FONT};color:${C.ink};-webkit-font-smoothing:antialiased">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(opts.preheader)}${"&#8204;&nbsp;".repeat(60)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.page}"><tr><td align="center" style="padding:28px 12px 40px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">

<!-- Brand bar -->
<tr><td style="padding:0 6px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="font-size:20px;font-weight:800;letter-spacing:-0.4px;color:${C.ink}"><span style="color:${C.accent}">&#9679;</span>&nbsp;${esc(brand.name)}</td>
<td align="right" style="font-size:13px"><a href="${esc(brand.url)}" style="color:${C.muted};text-decoration:none;font-weight:600">${esc(brand.domain)} &rarr;</a></td>
</tr></table>
</td></tr>

<!-- Hero -->
<tr><td class="px" style="background:${C.night};background-image:linear-gradient(135deg,#2a120b 0%,${C.night} 55%,#101018 100%);border-radius:24px 24px 0 0;padding:40px 40px 36px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:${tone.bg};color:${tone.text};border-radius:999px;padding:7px 14px;font-size:11px;font-weight:800;letter-spacing:1.6px;text-transform:uppercase">${esc(opts.hero.pill)}</td></tr></table>
<h1 class="h1" style="margin:20px 0 0;font-size:32px;line-height:1.15;letter-spacing:-0.6px;color:#ffffff;font-weight:800">${esc(opts.hero.title)}</h1>
${opts.hero.subtitle ? `<p style="margin:12px 0 0;font-size:16px;line-height:1.6;color:#b9b5bf">${esc(opts.hero.subtitle)}</p>` : ""}
</td></tr>
<tr><td style="height:4px;line-height:4px;font-size:0;background:${C.accent};background-image:linear-gradient(90deg,${C.accent},#ffb020,${C.accent})">&nbsp;</td></tr>

<!-- Body -->
<tr><td class="px" style="background:${C.paper};border-radius:0 0 24px 24px;padding:36px 40px 32px">
${opts.body}
</td></tr>

<!-- Footer -->
<tr><td style="padding:28px 16px 0;text-align:center">
<div style="font-size:16px;font-weight:800;color:${C.ink}"><span style="color:${C.accent}">&#9679;</span>&nbsp;${esc(brand.name)}</div>
${brand.tagline ? `<div style="margin-top:6px;font-size:13px;color:${C.muted}">${esc(brand.tagline)}</div>` : ""}
<div style="margin-top:6px;font-size:13px;color:${C.muted}">Podcast hosts &amp; creators · Software development · Video editing</div>
${socials ? `<div style="margin-top:14px;font-size:13px">${socials}</div>` : ""}
<div style="margin-top:16px;font-size:12px;line-height:1.6;color:#9a96a0">${esc(opts.reason)}<br>
Need help? <a href="mailto:${esc(brand.supportEmail)}" style="color:${C.muted}">${esc(brand.supportEmail)}</a>${brand.city ? ` · ${esc(brand.city)}` : ""}<br>
&copy; ${year} ${esc(brand.name)} · <a href="${esc(brand.url)}" style="color:#9a96a0;text-decoration:none">${esc(brand.domain)}</a></div>
</td></tr>

</table></td></tr></table>
</body></html>`;
}

/** Plain-text twin of a mail (spam filters and text-only clients like having one). */
export function text(lines: (string | null | undefined | false)[]) {
  return lines.filter((l) => l !== null && l !== undefined && l !== false).join("\n");
}
