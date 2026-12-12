"use client";

import Link from "next/link";
import { AnimatePresence, LayoutGroup, MotionConfig, animate, motion, useInView, useReducedMotion } from "motion/react";
import {
  ArrowUpRight,
  ChevronDown,
  MapPin,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { MediaImage } from "@/components/shared/media-image";
import { compactNumber } from "@/lib/list";
import { cn } from "@/lib/utils";
import { PLATFORMS, PLATFORM_KEYS, handleFromUrl, type Channel, type PlatformKey } from "./platforms";
import { Equalizer } from "@/components/motion/equalizer";

export type RosterTalent = {
  slug: string;
  name: string;
  category: string;
  headline: string;
  imageUrl: string | null;
  accent: string;
  location: string | null;
  languages: string | null;
  reach: number;
  featured: boolean;
  channels: Channel[];
  /** Set when follower counts were last pulled live from YouTube / Instagram. */
  live: boolean;
};

type SortKey = "featured" | "reach" | "name";
const SORTS: { key: SortKey; label: string }[] = [
  { key: "featured", label: "Recommended" },
  { key: "reach", label: "Most followers" },
  { key: "name", label: "Name A–Z" },
];

const EASE = [0.16, 1, 0.3, 1] as const;

const followersOn = (t: RosterTalent, p: PlatformKey | "all") =>
  p === "all" ? t.reach : (t.channels.find((c) => c.platform === p)?.followers ?? 0);

/**
 * The whole roster as one list: every row shows who they are, where they post
 * and how big each (live-synced) audience is. Category, platform, sort and
 * search all re-flow the list in place.
 */
export function TalentRoster({ talent }: { talent: RosterTalent[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [platform, setPlatform] = useState<PlatformKey | "all">("all");
  const [sort, setSort] = useState<SortKey>("featured");
  const q = useDeferredValue(query.trim().toLowerCase());

  const categories = useMemo(() => ["All", ...Array.from(new Set(talent.map((t) => t.category))).sort()], [talent]);
  const platformsInUse = useMemo(
    () => PLATFORM_KEYS.filter((p) => talent.some((t) => t.channels.some((c) => c.platform === p))),
    [talent],
  );

  const results = useMemo(() => {
    const list = talent.filter(
      (t) =>
        (category === "All" || t.category === category) &&
        (platform === "all" || t.channels.some((c) => c.platform === platform)) &&
        (!q || `${t.name} ${t.category} ${t.headline} ${t.location ?? ""}`.toLowerCase().includes(q)),
    );
    const by: Record<SortKey, ((a: RosterTalent, b: RosterTalent) => number) | null> = {
      featured: null,
      reach: (a, b) => followersOn(b, platform) - followersOn(a, platform),
      name: (a, b) => a.name.localeCompare(b.name),
    };
    const cmp = by[sort];
    return cmp ? [...list].sort(cmp) : list;
  }, [talent, category, platform, q, sort]);

  const combined = results.reduce((n, t) => n + followersOn(t, platform), 0);
  const filtered = category !== "All" || platform !== "all" || !!q;
  const reset = () => {
    setCategory("All");
    setPlatform("all");
    setQuery("");
  };

  return (
    <MotionConfig reducedMotion="user">
    <div>
      {/* Filter bar: sticks under the navbar while scrolling the list. */}
      <div className="relative z-20 -mx-2 rounded-[1.75rem] border border-border bg-bg/80 p-2 shadow-[0_20px_60px_-30px_rgb(0_0_0/0.5)] backdrop-blur-xl lg:sticky lg:top-24">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <LayoutGroup id="roster-cats">
            <div role="group" aria-label="Filter by category" className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1 lg:flex-1">
              {categories.map((c) => (
                <Chip key={c} active={c === category} onClick={() => setCategory(c)} layoutId="roster-cat">
                  {c}
                </Chip>
              ))}
            </div>
          </LayoutGroup>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative min-w-0 flex-1 lg:w-64 lg:flex-none">
              <label htmlFor="roster-search" className="sr-only">
                Search talent
              </label>
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" aria-hidden />
              <input
                id="roster-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Name, niche or city"
                className="h-11 w-full rounded-full border border-border bg-bg-elevated pl-10 pr-9 text-sm focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full hover:bg-fg/10"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              )}
            </div>
            <label className="relative">
              <span className="sr-only">Sort by</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                className="h-11 w-full appearance-none rounded-full border border-border bg-bg-elevated pl-4 pr-9 text-sm font-medium focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15"
              >
                {SORTS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" aria-hidden />
            </label>
          </div>
        </div>

        {platformsInUse.length > 0 && (
          <LayoutGroup id="roster-platforms">
            <div role="group" aria-label="Filter by platform" className="no-scrollbar mt-2 flex gap-1 overflow-x-auto border-t border-border px-1 pt-2">
              <Chip active={platform === "all"} onClick={() => setPlatform("all")} layoutId="roster-platform" small>
                All platforms
              </Chip>
              {platformsInUse.map((p) => {
                const { label, Icon, color } = PLATFORMS[p];
                return (
                  <Chip key={p} active={platform === p} onClick={() => setPlatform(p)} layoutId="roster-platform" small>
                    <Icon width={14} height={14} style={{ color: platform === p ? undefined : color }} />
                    {label}
                  </Chip>
                );
              })}
            </div>
          </LayoutGroup>
        )}
      </div>

      {/* Live summary of the current selection. */}
      <p role="status" aria-atomic="true" className="sr-only">
        {results.length} {results.length === 1 ? "profile" : "profiles"}
        {category !== "All" && ` in ${category}`}
        {platform !== "all" && ` on ${PLATFORMS[platform].label}`}
        {combined > 0 && `, ${compactNumber(combined)} ${platform === "youtube" ? "subscribers" : "followers"} combined`}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 px-1 text-sm text-fg-muted">
        <p aria-hidden>
          <span className="font-semibold text-fg">{results.length}</span> {results.length === 1 ? "profile" : "profiles"}
          {category !== "All" && ` in ${category}`}
          {platform !== "all" && ` on ${PLATFORMS[platform].label}`}
          {combined > 0 && (
            <>
              {" "}· <RollingNumber value={combined} className="font-semibold text-fg" />{" "}
              {platform === "youtube" ? "subscribers" : "followers"} combined
            </>
          )}
        </p>
        {filtered && (
          <button type="button" onClick={reset} className="inline-flex items-center gap-1 font-medium text-accent hover:underline">
            <X className="h-3.5 w-3.5" aria-hidden /> Clear filters
          </button>
        )}
      </div>

      {/* Column labels (desktop). */}
      <div
        aria-hidden
        className="mt-4 hidden grid-cols-[2.5rem_minmax(0,1.4fr)_minmax(0,1.6fr)_8rem_13rem] items-center gap-5 px-5 text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-fg-muted xl:grid"
      >
        <span>#</span>
        <span>Talent</span>
        <span>Platforms &amp; followers</span>
        <span>Total</span>
        <span className="text-right">Book</span>
      </div>

      <motion.ol layout className="mt-3 flex flex-col gap-3">
        <AnimatePresence mode="popLayout" initial={false}>
          {results.map((t, i) => (
            <RosterRow
              key={t.slug}
              t={t}
              rank={i + 1}
              highlight={platform}
            />
          ))}
        </AnimatePresence>
      </motion.ol>

      {results.length === 0 && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-6 rounded-[var(--radius-card)] border border-dashed border-border p-12 text-center"
        >
          <p className="text-lg font-medium">No one matches that yet.</p>
          <p className="mt-2 text-fg-muted">
            Tell us who you&apos;re looking for and our PR team will reach out to them for you.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
            <Link
              href={`/request-creator${query.trim() ? `?name=${encodeURIComponent(query.trim())}` : ""}`}
              className="inline-flex h-11 items-center rounded-full bg-accent px-6 text-sm font-semibold text-white shadow-lg shadow-accent/25 transition-transform hover:scale-[1.03] active:scale-95"
            >
              {query.trim() ? `Request “${query.trim().slice(0, 40)}”` : "Request a creator"}
            </Link>
            <button type="button" onClick={reset} className="text-sm font-semibold text-accent hover:underline">
              Show everyone
            </button>
          </div>
        </motion.div>
      )}

    </div>
    </MotionConfig>
  );
}

/* ------------------------------------------------------------------ */

function Chip({
  active,
  onClick,
  layoutId,
  small,
  children,
}: {
  active: boolean;
  onClick: () => void;
  layoutId: string;
  small?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full font-medium transition-colors",
        small ? "h-9 px-3.5 text-xs after:absolute after:-inset-y-1 after:inset-x-0 after:content-['']" : "h-11 px-5 text-sm",
        active ? "text-accent-fg" : "text-fg-muted hover:bg-fg/5 hover:text-fg",
      )}
    >
      {active && (
        <motion.span
          layoutId={layoutId}
          className="absolute inset-0 -z-10 rounded-full bg-accent"
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
        />
      )}
      {children}
    </button>
  );
}

/** Compact number that rolls to its new value whenever it changes. */
function RollingNumber({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(value);
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce) {
      el.textContent = compactNumber(value);
      return;
    }
    const c = animate(prev.current, value, {
      duration: 0.9,
      ease: EASE,
      onUpdate: (v) => (el.textContent = compactNumber(v)),
    });
    prev.current = value;
    return () => c.stop();
  }, [value, reduce]);
  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      {compactNumber(value)}
    </span>
  );
}


/* ------------------------------------------------------------------ */

function RosterRow({
  t,
  rank,
  highlight,
}: {
  t: RosterTalent;
  rank: number;
  highlight: PlatformKey | "all";
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, margin: "-8% 0px" });
  const total = t.channels.reduce((n, c) => n + (c.followers ?? 0), 0);
  const followers = total || t.reach;

  // Cursor-following glow.
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
  };

  return (
    <motion.li
      layout={reduce ? false : "position"}
      initial={reduce ? false : { opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-6% 0px" }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.2, ease: "easeIn" } }}
      transition={{ duration: 0.6, ease: EASE, delay: rank <= 6 ? (rank - 1) * 0.04 : 0 }}
      // Keep keyboard-focused rows clear of the sticky filter bar (desktop).
      className="lg:scroll-mt-56"
    >
      <article
        ref={ref}
        onPointerMove={onPointerMove}
        className={cn(
          "group/row relative overflow-hidden rounded-[var(--radius-card)] border border-border bg-bg-elevated transition-[border-color,box-shadow,transform] duration-500 ease-[var(--ease-out-expo)]",
          "hover:-translate-y-0.5 hover:border-[var(--row-accent)] hover:shadow-[0_24px_60px_-30px_var(--row-accent)]",
        )}
        style={{ "--row-accent": t.accent } as React.CSSProperties}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover/row:opacity-100"
          style={{
            background: `radial-gradient(420px circle at var(--mx, 50%) var(--my, 50%), color-mix(in oklab, ${t.accent} 14%, transparent), transparent 70%)`,
          }}
        />

        <div className="relative grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-4 p-4 sm:p-5 xl:grid-cols-[2.5rem_minmax(0,1.4fr)_minmax(0,1.6fr)_8rem_13rem] xl:gap-5">
          {/* Rank */}
          <span className="hidden font-mono text-sm text-fg-muted transition-colors group-hover/row:text-[var(--row-accent)] xl:block">
            {String(rank).padStart(2, "0")}
          </span>

          {/* Identity */}
          <div className="col-span-2 flex min-w-0 items-center gap-4 xl:col-span-1">
            <Avatar t={t} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-lg font-semibold leading-tight">
                  <Link href={`/talent/${t.slug}`} className="hover:text-[var(--row-accent)]">
                    {t.name}
                  </Link>
                </h3>
                <Equalizer when="row" className="opacity-40 transition-opacity duration-300 group-hover/row:opacity-100" />
                {t.featured && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wider text-accent">
                    <Sparkles className="h-3 w-3" aria-hidden /> Top pick
                  </span>
                )}
              </div>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-fg-muted">
                <span className="font-medium" style={{ color: t.accent }}>
                  {t.category}
                </span>
                {t.location && (
                  <span className="inline-flex items-center gap-0.5">
                    <MapPin className="h-3 w-3" aria-hidden /> {t.location}
                  </span>
                )}
              </p>
              <p className="mt-1 line-clamp-1 text-sm text-fg-muted">{t.headline}</p>
            </div>
          </div>

          {/* Platforms */}
          <div className="col-span-2 min-w-0 xl:col-span-1">
            {t.channels.length > 0 ? (
              <>
                <ul className="flex flex-wrap gap-1.5" aria-label={`${t.name}'s social channels`}>
                  {t.channels.map((c, i) => (
                    <PlatformPill key={c.platform} c={c} name={t.name} dim={highlight !== "all" && highlight !== c.platform} index={i} inView={inView} />
                  ))}
                </ul>
                {total > 0 && <SplitBar channels={t.channels} total={total} inView={inView} />}
              </>
            ) : (
              <p className="inline-flex items-center gap-1.5 text-sm text-fg-muted">
                <Users className="h-4 w-4" aria-hidden />
                {t.reach > 0 ? `${compactNumber(t.reach)} followers` : "Audience on request"}
              </p>
            )}
          </div>

          {/* Total followers, with a live badge when the numbers are auto-synced. */}
          <div className="min-w-0">
            <p className="text-[0.65rem] font-semibold uppercase tracking-wider text-fg-muted xl:sr-only">Total followers</p>
            {followers > 0 ? (
              <p className="font-display text-xl font-semibold tabular-nums">
                <RollingNumber value={followers} />
              </p>
            ) : (
              <p className="text-sm text-fg-muted">On request</p>
            )}
            {t.live && (
              <span className="mt-1 inline-flex items-center gap-1.5 text-[0.65rem] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-70" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-current" />
                </span>
                Live
              </span>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2">
            <Link
              href={`/talent/${t.slug}`}
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-border px-4 text-sm font-semibold transition-colors hover:border-[var(--row-accent)]"
            >
              Profile <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover/row:rotate-45" aria-hidden />
            </Link>
            <Link
              href={`/talent/${t.slug}/book`}
              className="inline-flex h-11 items-center justify-center rounded-full bg-accent px-5 text-sm font-semibold text-accent-fg transition-shadow hover:shadow-[0_10px_40px_-10px_var(--accent)]"
            >
              Book
            </Link>
          </div>
        </div>
      </article>
    </motion.li>
  );
}

function Avatar({ t }: { t: RosterTalent }) {
  return (
    <div className="relative h-16 w-16 shrink-0 sm:h-[4.5rem] sm:w-[4.5rem]">
      {/* Rotating gradient ring in the talent's accent colour. */}
      <span
        aria-hidden
        className="absolute -inset-[3px] rounded-[1.35rem] opacity-60 transition-opacity duration-500 group-hover/row:opacity-100 motion-safe:animate-[spin_6s_linear_infinite]"
        style={{ background: `conic-gradient(from 0deg, ${t.accent}, transparent 40%, ${t.accent} 70%, transparent)` }}
      />
      {/* "Speaking" pulse on hover, like the active speaker in a podcast room. */}
      <span
        aria-hidden
        className="absolute -inset-[3px] rounded-[1.35rem] border-2 opacity-0 group-hover/row:motion-safe:animate-[speak_1.4s_ease-out_infinite]"
        style={{ borderColor: t.accent }}
      />
      <div className="relative h-full w-full overflow-hidden rounded-[1.2rem] border-2 border-bg-elevated bg-bg">
        <MediaImage
          src={t.imageUrl}
          alt=""
          label={t.name}
          accent={t.accent}
          sizes="80px"
          className="absolute inset-0"
          imgClassName="transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover/row:scale-110"
        />
      </div>
    </div>
  );
}

function PlatformPill({ c, name, dim, index, inView }: { c: Channel; name: string; dim: boolean; index: number; inView: boolean }) {
  const { label, unit, color, Icon } = PLATFORMS[c.platform];
  const handle = handleFromUrl(c.url);
  const body = (
    <>
      <Icon width={14} height={14} style={{ color }} />
      <span className="font-semibold tabular-nums">{c.followers ? compactNumber(c.followers) : label}</span>
      {handle && <span className="hidden max-w-[7rem] truncate text-fg-muted 2xl:inline">{handle}</span>}
      {c.url && <ArrowUpRight className="h-3 w-3 text-fg-muted transition-transform group-hover/pill:-translate-y-0.5 group-hover/pill:translate-x-0.5" aria-hidden />}
    </>
  );
  const cls = cn(
    "group/pill relative inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-bg px-3 text-xs transition-[opacity,border-color,background] duration-300",
    c.url && "after:absolute after:-inset-y-1 after:inset-x-0 after:content-['']",
    dim && "opacity-35",
    c.url && "hover:border-[var(--pill)] hover:bg-[color-mix(in_oklab,var(--pill)_10%,transparent)]",
  );
  const title = `${label}${handle ? ` ${handle}` : ""}${c.followers ? `: ${c.followers.toLocaleString("en-IN")} ${unit}` : ""}`;
  return (
    <motion.li
      initial={{ opacity: 0, scale: 0.6 }}
      animate={inView ? { opacity: 1, scale: 1 } : undefined}
      transition={{ type: "spring", stiffness: 380, damping: 22, delay: 0.25 + index * 0.07 }}
      style={{ "--pill": color } as React.CSSProperties}
    >
      {c.url ? (
        <a href={c.url} target="_blank" rel="noopener noreferrer" title={title} aria-label={`${name} on ${title}`} className={cls}>
          {body}
        </a>
      ) : (
        <span title={title} className={cls}>
          {body}
          <span className="sr-only">
            {" "}
            {unit} on {label}
          </span>
        </span>
      )}
    </motion.li>
  );
}

/** Stacked bar: how the audience splits across platforms. */
function SplitBar({ channels, total, inView }: { channels: Channel[]; total: number; inView: boolean }) {
  return (
    <div aria-hidden className="mt-2.5 flex h-1.5 w-full max-w-xs gap-0.5 overflow-hidden rounded-full bg-fg/5">
      {channels.map((c, i) =>
        c.followers ? (
          <span key={c.platform} className="h-full" style={{ width: `${(c.followers / total) * 100}%` }}>
            <motion.span
              className="block h-full origin-left rounded-full"
              style={{ background: PLATFORMS[c.platform].color }}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: inView ? 1 : 0 }}
              transition={{ duration: 0.9, ease: EASE, delay: 0.3 + i * 0.12 }}
            />
          </span>
        ) : null,
      )}
    </div>
  );
}




/* ------------------------------------------------------------------ */

