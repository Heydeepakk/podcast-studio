"use client";

import { Fragment, useEffect, useRef, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, CheckCircle2, ChevronDown, Loader2, Sparkles } from "lucide-react";
import { saveItem } from "@/app/actions/admin";
import { importTalentProfile } from "@/app/actions/profile-import";
import type { ImportField, ProfileImport } from "@/lib/social-profile";
import { talentCategories } from "@/config/categories";
import type { Talent } from "@/generated/prisma/client";
import { cn } from "@/lib/utils";
import { AdminForm, ColorField, Section, TextAreaField, TextField, useFieldError, useFormErrors } from "./admin-form";
import { ImageField } from "./image-field";

const num = (n: number | null | undefined) => (n ? String(n) : "");

/** Fields that live in the collapsed "More details" panel (it opens when one of them has an error). */
const DETAIL_FIELDS = ["bio", "location", "languages", "coverUrl", "videoUrl", "engagementRate", "avgViews", "facebook", "facebookFollowers", "x", "xFollowers", "website", "slug", "accent"];

type Values = Record<string, string>;

/** Everything the form shows, as strings (what the inputs hold). */
function toValues(t?: Talent): Values {
  return {
    name: t?.name ?? "",
    category: t?.category ?? "",
    headline: t?.headline ?? "",
    bio: t?.bio ?? "",
    imageUrl: t?.imageUrl ?? "",
    coverUrl: t?.coverUrl ?? "",
    location: t?.location ?? "",
    languages: t?.languages ?? "",
    website: t?.website ?? "",
    facebook: t?.facebook ?? "",
    facebookFollowers: num(t?.facebookFollowers),
    x: t?.x ?? "",
    xFollowers: num(t?.xFollowers),
    slug: t?.slug ?? "",
    accent: t?.accent ?? "#ff5a36",
    instagram: t?.instagram ?? "",
    youtube: t?.youtube ?? "",
    instagramFollowers: num(t?.instagramFollowers),
    youtubeSubscribers: num(t?.youtubeSubscribers),
    engagementRate: t?.engagementRate != null ? String(t.engagementRate) : "",
    avgViews: num(t?.avgViews),
    videoUrl: t?.videoUrl ?? "",
  };
}

const LABELS: Record<ImportField, string> = {
  name: "Name",
  category: "Category",
  headline: "One-liner",
  imageUrl: "Photo",
  bio: "Bio",
  coverUrl: "Cover banner",
  location: "Based in",
  languages: "Languages",
  website: "Website",
  slug: "Page URL",
  accent: "Colour",
  instagramFollowers: "Instagram followers",
  youtubeSubscribers: "YouTube subscribers",
  engagementRate: "Engagement rate",
  avgViews: "Avg views",
  videoUrl: "Latest video",
};
/** Live numbers: always refreshed by a fetch. */
const LIVE: ImportField[] = ["instagramFollowers", "youtubeSubscribers", "engagementRate", "avgViews", "videoUrl"];

/**
 * Add / edit a talent profile. Only photo, name and category are needed;
 * everything else is optional. Fields not on this form are left untouched on save.
 */
export function TalentForm({ talent, footer }: { talent?: Talent; footer?: React.ReactNode }) {
  const t = talent;
  const [values, setValues] = useState(() => toValues(t));
  const [version, setVersion] = useState(0);
  const [filled, setFilled] = useState<ImportField[]>([]);

  // Flash the fields that were just filled in.
  useEffect(() => {
    if (!version) return;
    for (const k of filled) {
      const el = document.querySelector<HTMLInputElement>(`[name="${k}"]`);
      const box = el?.type === "hidden" ? el.parentElement : el;
      box?.animate(
        [{ boxShadow: "0 0 0 4px rgba(16,185,129,0.5)" }, { boxShadow: "0 0 0 4px rgba(16,185,129,0.5)", offset: 0.6 }, { boxShadow: "0 0 0 0 rgba(16,185,129,0)" }],
        { duration: 2600, easing: "ease-out" },
      );
    }
  }, [version, filled]);

  const apply = (form: HTMLFormElement | null, res: ProfileImport, overwrite: boolean) => {
    const current: Values = { ...values, ...(form ? (Object.fromEntries(new FormData(form)) as Values) : {}) };
    const next = { ...current };
    const got: ImportField[] = [];
    for (const [k, v] of Object.entries(res.fields) as [ImportField, string][]) {
      const empty = !current[k]?.trim() || (k === "accent" && current[k] === "#ff5a36");
      if (overwrite || empty || LIVE.includes(k)) {
        next[k] = v;
        got.push(k);
      }
    }
    setValues(next);
    setFilled(got);
    setVersion((n) => n + 1);
    const missing = (Object.keys(LABELS) as ImportField[]).filter((k) => !next[k]?.trim());
    return { got, missing };
  };

  return (
    <AdminForm action={saveItem.bind(null, "talent")} footer={footer}>
      {t && <input type="hidden" name="id" value={t.id} />}

      <ImportCard initialInstagram={values.instagram} initialYoutube={values.youtube} isNew={!t} onImport={apply} />

      {/* Re-mounted after an import so every field picks up the fetched values. */}
      <Fragment key={version}>
        <Section title="Basics" description="All you need to list someone. Everything else is optional.">
          <div className="sm:row-span-3">
            <ImageField name="imageUrl" label="Photo" defaultValue={values.imageUrl} aspect="aspect-[3/4] max-w-56" />
          </div>
          <TextField name="name" label="Full name" defaultValue={values.name} required autoFocus={!t && !version} placeholder="e.g. Riya Kapoor" />
          <CategoryField defaultValue={values.category} />
          <TextField
            name="headline"
            label="One-liner"
            defaultValue={values.headline}
            maxLength={160}
            placeholder="Optional, e.g. Mumbai's favourite food creator"
            hint="Shown on the talent card. Empty = the category."
          />
        </Section>

        <Section title="Social reach" description="Filled by “Fetch details”. Type numbers in yourself for anything that didn't come through.">
          <TextField name="instagramFollowers" label="Instagram followers" defaultValue={values.instagramFollowers} inputMode="numeric" placeholder="e.g. 125000" />
          <TextField name="youtubeSubscribers" label="YouTube subscribers" defaultValue={values.youtubeSubscribers} inputMode="numeric" placeholder="e.g. 48000" />
        </Section>

        <PublishSection t={t} />

        <MoreDetails values={values} startOpen={filled.some((f) => DETAIL_FIELDS.includes(f))} />
      </Fragment>
    </AdminForm>
  );
}

type ImportState = { kind: "idle" } | { kind: "done"; got: ImportField[]; missing: ImportField[]; res: ProfileImport };

/**
 * Paste the talent's Instagram / YouTube links → "Fetch details" pulls their public
 * name, photo, bio, followers, engagement and more into the form below.
 */
function ImportCard({ initialInstagram, initialYoutube, isNew, onImport }: {
  initialInstagram: string;
  initialYoutube: string;
  isNew: boolean;
  onImport: (form: HTMLFormElement | null, res: ProfileImport, overwrite: boolean) => { got: ImportField[]; missing: ImportField[] };
}) {
  const [ig, setIg] = useState(initialInstagram);
  const [yt, setYt] = useState(initialYoutube);
  const [overwrite, setOverwrite] = useState(false);
  const [state, setState] = useState<ImportState>({ kind: "idle" });
  const [pending, start] = useTransition();
  const root = useRef<HTMLDivElement>(null);
  const lastAuto = useRef("");

  const run = () =>
    start(async () => {
      try {
        const res = await importTalentProfile(yt, ig);
        const { got, missing } = onImport(root.current?.closest("form") ?? null, res, overwrite);
        setState({ kind: "done", got, missing, res });
      } catch {
        setState({ kind: "done", got: [], missing: [], res: { fields: {}, source: {}, notes: ["Couldn't reach the server. Try again, or fill the form in yourself."] } });
      }
    });

  // New profile: fetch as soon as a link is pasted (on leaving the box).
  const auto = () => {
    const key = `${ig.trim()}|${yt.trim()}`;
    if (!isNew || key === "|" || key === lastAuto.current || pending) return;
    lastAuto.current = key;
    run();
  };

  const missing = state.kind === "done" ? state.missing : [];

  const focus = (k: string) => {
    const el = document.querySelector<HTMLInputElement>(`[name="${k}"]`);
    const target = el?.type === "hidden" ? el.parentElement : el;
    target?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (el && el.type !== "hidden") setTimeout(() => el.focus({ preventScroll: true }), 400);
  };

  return (
    <div ref={root} className="relative overflow-hidden rounded-3xl border border-accent/30 bg-gradient-to-br from-accent/[0.07] via-bg-elevated to-bg-elevated p-6 sm:p-8">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent text-white shadow-lg shadow-accent/30">
          <Sparkles className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h2 className="font-sans text-lg font-semibold tracking-normal">Start from their profiles</h2>
          <p className="mt-1 text-sm text-fg-muted">
            Paste their Instagram and/or YouTube link. We fetch their name, photo, bio, followers, engagement and more. Anything we can&apos;t get, type in below.
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <TextField name="instagram" label="Instagram link" type="url" value={ig} onChange={(e) => setIg(e.target.value)} onBlur={auto} placeholder="https://instagram.com/…" />
        <TextField name="youtube" label="YouTube link" type="url" value={yt} onChange={(e) => setYt(e.target.value)} onBlur={auto} placeholder="https://youtube.com/@…" />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={run}
          disabled={pending || (!ig.trim() && !yt.trim())}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-white shadow-lg shadow-accent/25 transition-[transform,opacity] hover:scale-[1.03] active:scale-95 disabled:pointer-events-none disabled:opacity-50"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />}
          {pending ? "Fetching from profiles…" : "Fetch details"}
        </button>
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-fg-muted">
          <input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
          Overwrite what I&apos;ve already typed
        </label>
      </div>

      <div aria-live="polite">
        <AnimatePresence mode="wait">
          {state.kind === "done" && !pending && (
            <motion.div key={state.got.join()} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-6 space-y-4 text-sm">
              {state.got.length > 0 && (
                <div>
                  <p className="flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" aria-hidden /> Filled {state.got.length} field{state.got.length === 1 ? "" : "s"}. Check them, then Save.
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {state.got.map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => focus(k)}
                        className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium hover:border-emerald-500/60"
                      >
                        {LABELS[k]} <span className="text-fg-muted">· {state.res.source[k]}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {missing.length > 0 && (
                <div>
                  <p className="flex items-center gap-1.5 font-medium text-amber-600 dark:text-amber-400">
                    <AlertCircle className="h-4 w-4" aria-hidden /> Not available from their profiles, please type in:
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {missing.map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => focus(k)}
                        className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium hover:border-amber-500/60"
                      >
                        {LABELS[k]}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {state.res.notes.length > 0 && (
                <ul className="space-y-1 text-xs text-fg-muted">
                  {state.res.notes.map((n) => (
                    <li key={n}>• {n}</li>
                  ))}
                </ul>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function CategoryField({ defaultValue }: { defaultValue?: string }) {
  const [value, setValue] = useState(defaultValue ?? "");
  const error = useFieldError("category");
  return (
    <div>
      <label htmlFor="category" className="mb-2 block text-sm font-medium">
        Category <span className="text-accent">*</span>
      </label>
      <div className="flex flex-wrap gap-2">
        {talentCategories.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={value === c}
            onClick={() => setValue(c)}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm transition-all duration-200 active:scale-95",
              value === c ? "border-accent bg-accent text-white" : "border-border hover:border-fg/40",
            )}
          >
            {c}
          </button>
        ))}
      </div>
      <input
        id="category"
        name="category"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="…or type your own"
        maxLength={60}
        aria-invalid={!!error}
        className={cn(
          "mt-3 h-11 w-full rounded-2xl border bg-bg px-4 text-sm focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15",
          error ? "border-red-500" : "border-border",
        )}
      />
      {error && (
        <p role="alert" className="mt-2 text-xs font-medium text-red-500">
          {error}
        </p>
      )}
    </div>
  );
}

/** One switch to go live: turning it on also records that the talent agreed to be listed. */
function PublishSection({ t }: { t?: Talent }) {
  const [live, setLive] = useState(!!(t?.published && t?.consent));
  const error = useFieldError("consent");
  return (
    <Section title="Publish">
      <input type="hidden" name="published" value={live ? "on" : ""} />
      <input type="hidden" name="consent" value={live || t?.consent ? "on" : ""} />
      <Switch
        checked={live}
        onChange={setLive}
        label="Show on website"
        hint="By turning this on you confirm this person agreed to be listed."
        error={error}
      />
      <FeaturedSwitch defaultChecked={!!t?.featured} />
    </Section>
  );
}

function FeaturedSwitch({ defaultChecked }: { defaultChecked: boolean }) {
  const [on, setOn] = useState(defaultChecked);
  return (
    <>
      <input type="hidden" name="featured" value={on ? "on" : ""} />
      <Switch checked={on} onChange={setOn} label="Feature on home page" hint="Shown first in the home page talent carousel." />
    </>
  );
}

function Switch({ checked, onChange, label, hint, error }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; error?: string }) {
  return (
    <div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "flex w-full items-center justify-between gap-4 rounded-2xl border p-4 text-left transition-colors duration-300",
          checked ? "border-accent/60 bg-accent/[0.05]" : "border-border hover:border-fg/30",
          error && "border-red-500",
        )}
      >
        <span>
          <span className="block text-sm font-medium">{label}</span>
          {hint && <span className="mt-0.5 block text-xs text-fg-muted">{hint}</span>}
        </span>
        <span aria-hidden className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors duration-300", checked ? "bg-accent" : "bg-fg/15")}>
          <motion.span
            className="absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow"
            animate={{ x: checked ? 20 : 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 32 }}
          />
        </span>
      </button>
      {error && (
        <p role="alert" className="mt-2 text-xs font-medium text-red-500">
          {error}
        </p>
      )}
    </div>
  );
}

/** Optional extras, collapsed by default. Still submitted when closed. */
function MoreDetails({ values: v, startOpen }: { values: Values; startOpen: boolean }) {
  const errors = useFormErrors();
  const hasError = DETAIL_FIELDS.some((f) => errors[f]?.length);
  const [open, setOpen] = useState(startOpen);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reveal fields the server flagged
    if (hasError) setOpen(true);
  }, [hasError]);

  return (
    <div className="rounded-3xl border border-border bg-bg-elevated">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-4 p-6 text-left sm:px-8"
      >
        <span>
          <span className="block font-sans text-lg font-semibold">More details</span>
          <span className="mt-1 block text-sm text-fg-muted">Optional: bio, banner, location, latest video, engagement, other socials, page URL and colour.</span>
        </span>
        <ChevronDown className={cn("h-5 w-5 shrink-0 transition-transform duration-300", open && "rotate-180")} aria-hidden />
      </button>
      <div className={cn("grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
        <div className="overflow-hidden" inert={!open}>
          <div className="grid gap-5 px-6 pb-8 sm:grid-cols-2 sm:px-8">
            <TextAreaField name="bio" label="Bio" defaultValue={v.bio} rows={5} hint="Leave a blank line between paragraphs." />
            <div className="sm:col-span-2">
              <ImageField name="coverUrl" label="Cover banner" defaultValue={v.coverUrl} aspect="aspect-[16/5]" />
            </div>
            <TextField name="location" label="Based in" defaultValue={v.location} placeholder="Mumbai" />
            <TextField name="languages" label="Languages" defaultValue={v.languages} placeholder="Hindi, English" />
            <TextField name="videoUrl" label="Latest / best video" type="url" defaultValue={v.videoUrl} placeholder="https://youtube.com/watch?v=…" />
            <TextField name="engagementRate" label="Engagement rate (%)" defaultValue={v.engagementRate} inputMode="decimal" placeholder="e.g. 4.2" />
            <TextField name="avgViews" label="Average views" defaultValue={v.avgViews} inputMode="numeric" placeholder="e.g. 85000" />
            <TextField name="website" label="Website" type="url" defaultValue={v.website} />
            <TextField name="facebook" label="Facebook link" type="url" defaultValue={v.facebook} />
            <TextField name="facebookFollowers" label="Facebook followers" defaultValue={v.facebookFollowers} inputMode="numeric" />
            <TextField name="x" label="X (Twitter) link" type="url" defaultValue={v.x} />
            <TextField name="xFollowers" label="X followers" defaultValue={v.xFollowers} inputMode="numeric" />
            <TextField name="slug" label="Page URL" defaultValue={v.slug} hint="Leave empty to make one from the name." />
            <ColorField name="accent" label="Accent colour" defaultValue={v.accent} />
          </div>
        </div>
      </div>
    </div>
  );
}
