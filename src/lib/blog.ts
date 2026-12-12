/** Blog helpers shared by the server (pages) and the client (admin editor). */
import GithubSlugger from "github-slugger";

/** Markdown → plain text (good enough for counting words and SEO checks). */
export function stripMarkdown(md: string) {
  return md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_>~|-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export const wordCount = (md: string) => (stripMarkdown(md).match(/\S+/g) ?? []).length;

/** ~225 words per minute, at least 1. */
export const readingMinutes = (md: string) => Math.max(1, Math.round(wordCount(md) / 225));

export type TocItem = { id: string; text: string; level: 2 | 3 };

/** H2/H3 headings with the same ids rehype-slug gives them. */
export function extractToc(md: string): TocItem[] {
  const slugger = new GithubSlugger();
  const out: TocItem[] = [];
  let inCode = false;
  for (const line of md.split("\n")) {
    if (line.trim().startsWith("```")) inCode = !inCode;
    if (inCode) continue;
    const m = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!m) continue;
    const text = m[2].replace(/[*_`]/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
    const id = slugger.slug(text); // keep slugger in sync with every heading level
    if (m[1].length === 2 || m[1].length === 3) out.push({ id, text, level: m[1].length as 2 | 3 });
  }
  return out;
}

export const splitTags = (tags: string) =>
  tags
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

/* ------------------------------------------------------------------ */
/* SEO analysis (Yoast-style), run live in the admin editor.          */

export type SeoCheck = { id: string; status: "good" | "ok" | "bad"; text: string };

export function analyzeSeo(p: {
  title: string;
  seoTitle: string;
  seoDescription: string;
  excerpt: string;
  slug: string;
  focusKeyword: string;
  content: string;
  coverUrl: string;
  coverAlt: string;
}): { score: number; checks: SeoCheck[] } {
  const checks: SeoCheck[] = [];
  const add = (id: string, status: SeoCheck["status"], text: string) => checks.push({ id, status, text });
  const kw = p.focusKeyword.trim().toLowerCase();
  const title = (p.seoTitle || p.title).trim();
  const desc = (p.seoDescription || p.excerpt).trim();
  const text = stripMarkdown(p.content);
  const lower = text.toLowerCase();
  const words = wordCount(p.content);

  // Title length (Google shows ~50-60 chars).
  if (title.length >= 35 && title.length <= 60) add("title", "good", `SEO title is ${title.length} characters. Perfect for Google.`);
  else if (title.length > 60) add("title", "ok", `SEO title is ${title.length} characters; Google may cut it after ~60.`);
  else add("title", "bad", `SEO title is only ${title.length} characters. Aim for 35-60.`);

  // Meta description.
  if (desc.length >= 120 && desc.length <= 160) add("desc", "good", `Meta description is ${desc.length} characters.`);
  else if (desc.length > 160) add("desc", "ok", `Meta description is ${desc.length} characters; it may be cut after ~160.`);
  else add("desc", "bad", `Meta description is ${desc.length} characters. Aim for 120-160 to win the click.`);

  // Length.
  if (words >= 900) add("length", "good", `${words} words: long-form content ranks and gets shared more.`);
  else if (words >= 500) add("length", "ok", `${words} words. 900+ words tends to rank better for competitive topics.`);
  else add("length", "bad", `Only ${words} words. Write at least 500, ideally 900+.`);

  // Structure.
  const h2 = (p.content.match(/^##\s+/gm) ?? []).length;
  if (h2 >= 2) add("headings", "good", `${h2} subheadings (H2) make the article easy to scan.`);
  else add("headings", "bad", "Add at least 2 subheadings (## Heading) to break the article up.");
  if (/^#\s+/m.test(p.content)) add("h1", "bad", "Don't use a single # heading in the body; the title is already the H1. Use ## instead.");

  // Links.
  const links = [...p.content.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]).filter((h) => !/\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(h));
  const internal = links.filter((h) => h.startsWith("/")).length;
  const external = links.length - internal;
  add("internal", internal ? "good" : "ok", internal ? `${internal} internal link(s) to your own pages.` : "Link to at least one of your own pages (e.g. /talent or /services).");
  add("external", external ? "good" : "ok", external ? `${external} outbound link(s) to sources.` : "Consider linking to one trusted outside source.");

  // Images.
  const imgs = [...p.content.matchAll(/!\[([^\]]*)\]\(/g)];
  if (!p.coverUrl) add("cover", "bad", "Add a cover image. It's used for Google Discover, Facebook, WhatsApp and X previews.");
  else if (!p.coverAlt.trim()) add("cover", "ok", "Add alt text to the cover image.");
  else add("cover", "good", "Cover image has alt text.");
  if (imgs.some((m) => !m[1].trim())) add("alt", "bad", "Some images in the article have no alt text: ![describe it](url).");

  // Focus keyword.
  if (!kw) {
    add("kw", "bad", "Set a focus keyword: the main search phrase you want this article to rank for.");
  } else {
    const has = (s: string) => s.toLowerCase().includes(kw);
    add("kw-title", has(title) ? "good" : "bad", has(title) ? "Focus keyword is in the SEO title." : "Put the focus keyword in the SEO title, ideally near the start.");
    add("kw-desc", has(desc) ? "good" : "bad", has(desc) ? "Focus keyword is in the meta description." : "Use the focus keyword in the meta description.");
    const slugKw = kw.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const inSlug = p.slug ? p.slug.includes(slugKw) : true;
    add("kw-slug", inSlug ? "good" : "ok", inSlug ? "Focus keyword is in the URL." : "Include the focus keyword in the URL slug.");
    const intro = lower.split(/\s+/).slice(0, 120).join(" ");
    add("kw-intro", intro.includes(kw) ? "good" : "bad", intro.includes(kw) ? "Focus keyword appears in the introduction." : "Mention the focus keyword in the first paragraph.");
    const sub = (p.content.match(/^#{2,3}\s+.*$/gm) ?? []).some((h) => has(h));
    add("kw-sub", sub ? "good" : "ok", sub ? "Focus keyword appears in a subheading." : "Use the focus keyword (or a variation) in at least one subheading.");
    const count = lower.split(kw).length - 1;
    const density = words ? (count * kw.split(/\s+/).length * 100) / words : 0;
    if (count === 0) add("kw-density", "bad", "The focus keyword doesn't appear in the text.");
    else if (density > 3) add("kw-density", "bad", `Keyword density ${density.toFixed(1)}% is too high. It reads as spam; aim for 0.5-2.5%.`);
    else if (density < 0.5) add("kw-density", "ok", `Keyword used ${count}×, density ${density.toFixed(1)}%. Aim for 0.5-2.5%.`);
    else add("kw-density", "good", `Keyword used ${count}×, density ${density.toFixed(1)}%.`);
  }

  // Readability: average sentence length.
  const sentences = text.split(/[.!?]+\s/).filter((s) => s.trim().length > 0);
  const avg = sentences.length ? words / sentences.length : 0;
  if (words > 0) {
    if (avg <= 20) add("read", "good", `Average sentence is ${avg.toFixed(0)} words: easy to read, including for non-native readers.`);
    else add("read", "ok", `Average sentence is ${avg.toFixed(0)} words. Shorter sentences (under 20) read better worldwide.`);
  }

  const weight = { good: 1, ok: 0.5, bad: 0 };
  const score = checks.length ? Math.round((checks.reduce((n, c) => n + weight[c.status], 0) / checks.length) * 100) : 0;
  return { score, checks };
}

/**
 * Split an article into chunks so ads can sit between them: the first ad after
 * `first` blocks, then one every `every` blocks, at most `max` ads, never inside
 * a code fence and never right before a heading's own paragraph is cut off.
 */
export function splitForAds(md: string, { first = 4, every = 9, max = 3, minBlocks = 8 } = {}): string[] {
  // Blocks separated by blank lines, keeping fenced code intact.
  const blocks: string[] = [];
  let buf: string[] = [];
  let inCode = false;
  for (const line of md.split("\n")) {
    if (line.trim().startsWith("```")) inCode = !inCode;
    if (!inCode && line.trim() === "") {
      if (buf.length) blocks.push(buf.join("\n"));
      buf = [];
    } else buf.push(line);
  }
  if (buf.length) blocks.push(buf.join("\n"));
  if (blocks.length < minBlocks) return [md];

  const chunks: string[] = [];
  let start = 0;
  let cut = first;
  while (chunks.length < max && cut < blocks.length - 2) {
    // Don't leave a heading dangling at the end of a chunk.
    while (cut > start + 1 && /^#{1,6}\s/.test(blocks[cut - 1])) cut--;
    chunks.push(blocks.slice(start, cut).join("\n\n"));
    start = cut;
    cut = start + every;
  }
  chunks.push(blocks.slice(start).join("\n\n"));
  return chunks;
}

/**
 * Questions under an "## FAQ" (or "Frequently asked questions") heading, written as
 * "### Question" + answer paragraphs. Used for FAQPage structured data.
 */
export function extractFaqs(md: string): { q: string; a: string }[] {
  const start = md.search(/^##\s+(FAQ|FAQs|Frequently asked questions)\b.*$/im);
  if (start < 0) return [];
  const section = md.slice(start).split("\n").slice(1).join("\n");
  const end = section.search(/^##\s/m);
  const body = end >= 0 ? section.slice(0, end) : section;
  return body
    .split(/^###\s+/m)
    .slice(1)
    .map((chunk) => {
      const [q, ...rest] = chunk.split("\n");
      return { q: q.trim(), a: stripMarkdown(rest.join("\n")).slice(0, 1000) };
    })
    .filter((f) => f.q && f.a)
    .slice(0, 10);
}
