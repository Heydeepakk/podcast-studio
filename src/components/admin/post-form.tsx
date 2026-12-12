"use client";

import { useDeferredValue, useMemo, useRef, useState } from "react";
import {
  Bold,
  CheckCircle2,
  CircleAlert,
  CircleX,
  Code,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Minus,
  Quote,
  Table,
} from "lucide-react";
import { saveItem } from "@/app/actions/admin";
import { analyzeSeo, readingMinutes, wordCount } from "@/lib/blog";
import { slugify } from "@/lib/list";
import { uploadFile } from "@/lib/upload-client";
import { cn } from "@/lib/utils";
import { siteConfig } from "@/config/site";
import { Markdown } from "@/components/blog/markdown";
import type { Post } from "@/generated/prisma/client";
import { AdminForm, Section, TextAreaField, TextField, ToggleField } from "./admin-form";
import { ImageField } from "./image-field";

export const blogCategories = ["Guides", "Podcasting", "App Development", "Influencer Marketing", "Celebrity Marketing", "Video Editing", "Social Media", "Software", "Case Studies", "News"];

const toLocalInput = (d: Date | null | undefined) => (d ? new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");

export function PostForm({ post, footer }: { post?: Post; footer?: React.ReactNode }) {
  const [title, setTitle] = useState(post?.title ?? "");
  const [slug, setSlug] = useState(post?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!post);
  const [excerpt, setExcerpt] = useState(post?.excerpt ?? "");
  const [content, setContent] = useState(post?.content ?? "");
  const [seoTitle, setSeoTitle] = useState(post?.seoTitle ?? "");
  const [seoDescription, setSeoDescription] = useState(post?.seoDescription ?? "");
  const [focusKeyword, setFocusKeyword] = useState(post?.focusKeyword ?? "");
  const [coverUrl, setCoverUrl] = useState(post?.coverUrl ?? "");
  const [coverAlt, setCoverAlt] = useState(post?.coverAlt ?? "");

  const effectiveSlug = slugTouched ? slug : slugify(title);
  const deferred = useDeferredValue({ title, seoTitle, seoDescription, excerpt, slug: effectiveSlug, focusKeyword, content, coverUrl, coverAlt });
  const seo = useMemo(() => analyzeSeo(deferred), [deferred]);

  return (
    <AdminForm action={saveItem.bind(null, "post")} footer={footer}>
      {post && <input type="hidden" name="id" value={post.id} />}

      <Section title="Article">
        <TextField
          name="title"
          label="Title"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="sm:col-span-2"
          hint="The H1 on the page. Make it specific and curiosity-driven, e.g. “How Much Do Instagram Influencers Charge in 2027?”"
        />
        <TextField
          name="slug"
          label="URL slug"
          value={effectiveSlug}
          onChange={(e) => {
            setSlugTouched(true);
            setSlug(e.target.value);
          }}
          hint={`${siteConfig.url.replace(/^https?:\/\//, "")}/blog/${effectiveSlug || "…"}`}
        />
        <TextField name="category" label="Category" defaultValue={post?.category ?? "Guides"} list="blog-categories" required />
        <datalist id="blog-categories">
          {blogCategories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <TextAreaField
          name="excerpt"
          label="Summary"
          required
          rows={3}
          value={excerpt}
          onChange={(e) => setExcerpt(e.target.value)}
          hint={`Shown on blog cards and used as the meta description if you leave that empty. ${excerpt.length}/400`}
        />
        <div className="sm:col-span-2">
          <MarkdownEditor value={content} onChange={setContent} />
        </div>
      </Section>

      <Section title="Cover image" description="1200×630 or larger. Used on the article, in Google Discover and when shared on WhatsApp, Facebook, LinkedIn and X.">
        <ImageField name="coverUrl" label="Cover" value={coverUrl} onChange={setCoverUrl} />
        <TextField name="coverAlt" label="Cover alt text" value={coverAlt} onChange={(e) => setCoverAlt(e.target.value)} hint="Describe the image for screen readers and Google Images." />
      </Section>

      <Section title="SEO" description="Live analysis updates as you type. Aim for a green score before publishing.">
        <div className="sm:col-span-2">
          <SeoPanel score={seo.score} checks={seo.checks} />
        </div>
        <TextField
          name="focusKeyword"
          label="Focus keyword"
          value={focusKeyword}
          onChange={(e) => setFocusKeyword(e.target.value)}
          hint="The main phrase people search for, e.g. “influencer marketing cost”."
        />
        <TextField name="tags" label="Tags" defaultValue={post?.tags ?? ""} hint="Comma-separated, e.g. instagram, brand deals, 2027" />
        <TextField
          name="seoTitle"
          label="SEO title (optional)"
          value={seoTitle}
          onChange={(e) => setSeoTitle(e.target.value)}
          maxLength={70}
          hint={`Title in Google results if different from the H1. ${(seoTitle || title).length}/60`}
          className="sm:col-span-2"
        />
        <TextAreaField
          name="seoDescription"
          label="Meta description (optional)"
          rows={2}
          value={seoDescription}
          onChange={(e) => setSeoDescription(e.target.value)}
          maxLength={170}
          hint={`The grey text under the link in Google. ${(seoDescription || excerpt).length}/160`}
        />
        <div className="sm:col-span-2">
          <SerpPreview title={seoTitle || title} description={seoDescription || excerpt} slug={effectiveSlug} />
        </div>
        <TextField name="canonicalUrl" label="Canonical URL (optional)" defaultValue={post?.canonicalUrl ?? ""} type="url" hint="Only if this article was first published elsewhere." />
        <ToggleField name="noindex" label="Hide from search engines (noindex)" hint="For thin or private posts. Leave off normally." defaultChecked={post?.noindex} />
      </Section>

      <Section title="Publishing">
        <TextField name="author" label="Author" defaultValue={post?.author ?? ""} hint="Shown on the article (good for E-E-A-T)." />
        <TextField
          name="publishedAt"
          label="Publish date"
          type="datetime-local"
          defaultValue={toLocalInput(post?.publishedAt)}
          hint="Leave empty to use the moment you first publish."
        />
        <ToggleField name="published" label="Published" hint="Visible on the blog, in the sitemap and RSS feed." defaultChecked={post?.published} />
        <ToggleField name="featured" label="Featured" hint="Pinned as the big story at the top of the blog." defaultChecked={post?.featured} />
      </Section>
    </AdminForm>
  );
}

/* ------------------------------------------------------------------ */

type Wrap = { before: string; after?: string; placeholder?: string; line?: boolean };

function MarkdownEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<"write" | "preview" | "split">("split");
  const [uploading, setUploading] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const preview = useDeferredValue(value);

  const insert = ({ before, after = "", placeholder = "", line }: Wrap) => {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const sel = value.slice(s, e) || placeholder;
    const needsNl = line && s > 0 && value[s - 1] !== "\n";
    const text = `${needsNl ? "\n" : ""}${before}${sel}${after}`;
    const next = value.slice(0, s) + text + value.slice(e);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const start = s + (needsNl ? 1 : 0) + before.length;
      el.setSelectionRange(start, start + sel.length);
    });
  };

  const onImage = async (file?: File) => {
    if (!file) return;
    setError(null);
    setUploading(0);
    try {
      const { url } = await uploadFile(file, setUploading);
      insert({ before: "![", after: `](${url})`, placeholder: "Describe the image", line: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(null);
    }
  };

  const tools: { label: string; Icon: typeof Bold; w: Wrap }[] = [
    { label: "Heading", Icon: Heading2, w: { before: "## ", placeholder: "Section heading", line: true } },
    { label: "Subheading", Icon: Heading3, w: { before: "### ", placeholder: "Subheading", line: true } },
    { label: "Bold", Icon: Bold, w: { before: "**", after: "**", placeholder: "bold text" } },
    { label: "Italic", Icon: Italic, w: { before: "_", after: "_", placeholder: "italic text" } },
    { label: "Link", Icon: Link2, w: { before: "[", after: "](https://)", placeholder: "link text" } },
    { label: "Bulleted list", Icon: List, w: { before: "- ", placeholder: "List item", line: true } },
    { label: "Numbered list", Icon: ListOrdered, w: { before: "1. ", placeholder: "First step", line: true } },
    { label: "Quote", Icon: Quote, w: { before: "> ", placeholder: "Quote", line: true } },
    { label: "Code", Icon: Code, w: { before: "`", after: "`", placeholder: "code" } },
    { label: "Table", Icon: Table, w: { before: "| Column | Column |\n| --- | --- |\n| ", after: " | Value |\n", placeholder: "Value", line: true } },
    { label: "Divider", Icon: Minus, w: { before: "\n---\n", line: true } },
  ];

  const words = wordCount(value);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium">
          Content <span className="text-red-500">*</span>
        </span>
        <div role="tablist" aria-label="Editor view" className="inline-flex rounded-full border border-border p-0.5 text-xs">
          {(["write", "split", "preview"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cn("rounded-full px-3 py-1.5 font-medium capitalize", tab === t ? "bg-fg text-bg" : "text-fg-muted hover:text-fg")}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-bg focus-within:border-accent">
        <div className="flex flex-wrap items-center gap-0.5 border-b border-border p-1.5">
          {tools.map(({ label, Icon, w }) => (
            <button
              key={label}
              type="button"
              title={label}
              aria-label={label}
              onClick={() => insert(w)}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-fg-muted hover:bg-fg/10 hover:text-fg"
            >
              <Icon className="h-4 w-4" aria-hidden />
            </button>
          ))}
          <button
            type="button"
            title="Upload image"
            aria-label="Upload image"
            onClick={() => fileRef.current?.click()}
            disabled={uploading !== null}
            className="flex h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-fg-muted hover:bg-fg/10 hover:text-fg"
          >
            {uploading !== null ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <ImagePlus className="h-4 w-4" aria-hidden />}
            {uploading !== null ? `${Math.round(uploading)}%` : "Image"}
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onImage(e.target.files?.[0])} />
          <span className="ml-auto px-2 text-xs text-fg-muted tabular-nums">
            {words.toLocaleString()} words · {readingMinutes(value)} min read
          </span>
        </div>

        <div className={cn("grid", tab === "split" && "lg:grid-cols-2")}>
          <textarea
            ref={ref}
            name="content"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onPaste={(e) => {
              const f = e.clipboardData.files?.[0];
              if (f?.type.startsWith("image/")) {
                e.preventDefault();
                onImage(f);
              }
            }}
            rows={24}
            spellCheck
            placeholder={"Start with a hook that answers the reader's question.\n\n## First section\n\nWrite in short paragraphs…"}
            className={cn(
              "min-h-[28rem] w-full resize-y bg-transparent p-4 font-mono text-sm leading-relaxed focus:outline-none",
              tab === "preview" && "hidden",
            )}
          />
          {tab !== "write" && (
            <div className={cn("max-h-[40rem] overflow-y-auto p-5", tab === "split" && "hidden border-l border-border lg:block")}>
              {preview.trim() ? <Markdown className="!text-base">{preview}</Markdown> : <p className="text-sm text-fg-muted">Nothing to preview yet.</p>}
            </div>
          )}
        </div>
      </div>
      {error && <p className="text-xs font-medium text-red-500">{error}</p>}
      <p className="text-xs text-fg-muted">
        Markdown: <code>## Heading</code>, <code>**bold**</code>, <code>[link](/talent)</code>, <code>![alt text](image-url)</code>. Paste or upload images straight into the editor.
      </p>
    </div>
  );
}

function SeoPanel({ score, checks }: { score: number; checks: { id: string; status: "good" | "ok" | "bad"; text: string }[] }) {
  const tone = score >= 75 ? "#10b981" : score >= 50 ? "#f59e0b" : "#ef4444";
  const label = score >= 75 ? "Good" : score >= 50 ? "Needs work" : "Poor";
  const order = { bad: 0, ok: 1, good: 2 };
  const sorted = [...checks].sort((a, b) => order[a.status] - order[b.status]);
  const r = 28;
  const c = 2 * Math.PI * r;
  return (
    <div className="grid gap-5 rounded-2xl border border-border bg-bg p-5 sm:grid-cols-[auto_1fr]">
      <div className="flex items-center gap-4 sm:flex-col sm:justify-center">
        <svg viewBox="0 0 64 64" className="h-20 w-20 -rotate-90" aria-hidden>
          <circle cx="32" cy="32" r={r} fill="none" stroke="currentColor" strokeOpacity="0.1" strokeWidth="6" />
          <circle
            cx="32"
            cy="32"
            r={r}
            fill="none"
            stroke={tone}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - score / 100)}
            className="transition-[stroke-dashoffset] duration-700"
          />
        </svg>
        <p className="text-center">
          <span className="block font-display text-2xl font-semibold tabular-nums" style={{ color: tone }}>
            {score}
          </span>
          <span className="text-xs text-fg-muted">SEO score · {label}</span>
        </p>
      </div>
      <ul className="space-y-2 text-sm" aria-label="SEO checks">
        {sorted.map((ch) => (
          <li key={ch.id} className="flex items-start gap-2">
            {ch.status === "good" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-label="Good" />
            ) : ch.status === "ok" ? (
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" aria-label="Improve" />
            ) : (
              <CircleX className="mt-0.5 h-4 w-4 shrink-0 text-red-500" aria-label="Problem" />
            )}
            <span className={ch.status === "good" ? "text-fg-muted" : undefined}>{ch.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SerpPreview({ title, description, slug }: { title: string; description: string; slug: string }) {
  const host = siteConfig.url.replace(/^https?:\/\//, "");
  const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
  return (
    <div className="rounded-2xl border border-border bg-white p-4 text-left font-[arial,sans-serif] dark:bg-[#202124]">
      <p className="text-xs font-semibold uppercase tracking-wider text-fg-muted">Google preview</p>
      <p className="mt-3 truncate text-sm text-[#202124] dark:text-[#dadce0]">
        {siteConfig.name} <span className="text-[#4d5156] dark:text-[#bdc1c6]">· {host} › blog › {slug || "…"}</span>
      </p>
      <p className="mt-1 text-xl leading-snug text-[#1a0dab] dark:text-[#8ab4f8]">{cut(title || "Your article title", 60)}</p>
      <p className="mt-1 text-sm leading-relaxed text-[#4d5156] dark:text-[#bdc1c6]">{cut(description || "Your meta description shows here.", 160)}</p>
    </div>
  );
}
