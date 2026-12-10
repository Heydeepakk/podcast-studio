"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { ArrowUpRight, MousePointerClick, Pause, Play, SkipForward, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { introDelay } from "@/lib/intro";
import { canUseWebGL } from "@/components/three/webgl";
import { codeLength, type BuildProject, type BuildState } from "@/components/three/particle-build-scene";
import { BuildStudio } from "./build-studio";
import type { HeroProject } from "./dev-hero";

gsap.registerPlugin(useGSAP, ScrambleTextPlugin);

const Scene = dynamic(() => import("@/components/three/particle-build-scene"), { ssr: false });

// WebGL + motion check, read once on the client (the server assumes yes).
let capable: boolean | null = null;
const subscribe = () => () => {};
const getCapable = () => (capable ??= canUseWebGL() && !matchMedia("(prefers-reduced-motion: reduce)").matches);

/**
 * Hero visual: an interactive particle wall. Code types itself out of light,
 * explodes into a galaxy on "deploy" and reassembles as the real live product.
 * Play with it: move to push particles, click for a shockwave, hold for a vortex.
 * Falls back to the DOM build studio without WebGL or with reduced motion.
 */
export function ParticleBuild({ projects }: { projects: HeroProject[] }) {
  const ok = useSyncExternalStore(subscribe, getCapable, () => true);
  if (!ok || !projects.length) return <BuildStudio projects={projects} />;
  return <Wall projects={projects} />;
}

function Wall({ projects }: { projects: HeroProject[] }) {
  const root = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const state = useRef<BuildState>({ typed: 0, mix: 0, burst: 0, intro: 1, alpha: 1, project: 0, mx: 0, my: 0, hover: 0, shockX: 0, shockY: 0, shockAt: -1e9, hold: 0 });
  const [active, setActive] = useState(0);
  const [live, setLive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [played, setPlayed] = useState(false);
  const [scene] = useState<BuildProject[]>(() => projects.map((p) => ({ client: p.client, tags: p.tags, cover: p.coverUrl, accent: p.accent })));
  const p = projects[active % projects.length];

  useGSAP(
    () => {
      const s = state.current;
      const status = root.current?.querySelector("[data-pb-status]");
      const say = (tl: gsap.core.Timeline, text: string, at?: string | number) =>
        tl.to(status ?? {}, { scrambleText: { text, chars: "01<>/{}*#", speed: 0.8 }, duration: 0.6 }, at);

      gsap.to(s, { intro: 0, duration: 2.4, ease: "expo.out", delay: introDelay(0) + 0.2 });

      const tl = gsap.timeline({ repeat: -1, delay: introDelay(0) + 0.2 });
      scene.forEach((proj, k) => {
        const len = codeLength(proj);
        const host = projects[k].host;
        tl.addLabel(`p${k}`)
          .call(() => {
            s.project = k;
            setActive(k);
            setLive(false);
          })
          .set(s, { typed: 0, mix: 0, alpha: 1 });
        say(tl, "page.tsx · writing code");
        tl.to(s, { typed: len, duration: len * 0.034, ease: "none" }, "<");
        say(tl, "$ npm run build ✓", "+=0.25");
        say(tl, "deploying to production…", "+=0.55");
        tl.to(s, { burst: 1, duration: 1.15, ease: "power2.in" }, "<")
          .to(s, { mix: 1, duration: 0.6, ease: "none" }, "<0.55")
          .addLabel(`live${k}`);
        say(tl, `live · ${host}`);
        tl.to(s, { burst: 0, duration: 1.9, ease: "expo.out" }, "<")
          .call(() => setLive(true), [], "<0.5")
          .to({}, { duration: 4.2 })
          .call(() => setLive(false))
          .to(s, { burst: 0.85, alpha: 0, duration: 0.95, ease: "power2.in" })
          .set(s, { burst: 0, mix: 0, typed: 0 });
      });
      tlRef.current = tl;
    },
    { scope: root, dependencies: [scene] },
  );

  // Pause while off-screen (unless the visitor paused it themselves).
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      const tl = tlRef.current;
      if (!tl) return;
      if (!e.isIntersecting) tl.pause();
      else if (el.dataset.userPaused !== "1") tl.resume();
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const toLocal = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -(((e.clientY - r.top) / r.height) * 2 - 1) };
  };

  const shock = (x: number, y: number) => {
    const s = state.current;
    s.shockX = x;
    s.shockY = y;
    s.shockAt = performance.now();
  };

  const explode = () => {
    setPlayed(true);
    const s = state.current;
    gsap.timeline().to(s, { burst: 1, duration: 0.7, ease: "power2.in", overwrite: false }).to(s, { burst: 0, duration: 1.6, ease: "expo.out" });
  };

  const jump = (n: number) => {
    const tl = tlRef.current;
    if (!tl) return;
    setPlayed(true);
    tl.seek(`p${n}`, true);
    const s = state.current;
    Object.assign(s, { project: n, typed: 0, mix: 0, burst: 0, alpha: 1 });
    setActive(n);
    setLive(false);
    shock(0, 0);
  };
  const next = () => jump((active + 1) % projects.length);

  const togglePause = () => {
    const tl = tlRef.current;
    if (!tl || !root.current) return;
    const nowPaused = !paused;
    root.current.dataset.userPaused = nowPaused ? "1" : "0";
    if (nowPaused) tl.pause();
    else tl.resume();
    setPaused(nowPaused);
  };

  return (
    <div ref={root} className="relative mx-auto w-full max-w-xl select-none">
      <div className="relative aspect-[16/11]">
        {/* The canvas is bigger than the stage so the galaxy can fly past its edges. */}
        <div
          className="absolute -inset-x-[14%] -inset-y-[18%] cursor-crosshair touch-pan-y"
          onPointerMove={(e) => {
            const l = toLocal(e);
            const s = state.current;
            s.mx = l.x;
            s.my = l.y;
            s.hover = 1;
          }}
          onPointerLeave={() => {
            state.current.hover = 0;
            state.current.hold = 0;
          }}
          onPointerDown={(e) => {
            setPlayed(true);
            const l = toLocal(e);
            const s = state.current;
            s.mx = l.x;
            s.my = l.y;
            s.hover = 1;
            shock(l.x, l.y);
            if (e.pointerType === "mouse") s.hold = 1;
          }}
          onPointerUp={(e) => {
            state.current.hold = 0;
            if (e.pointerType !== "mouse") state.current.hover = 0;
          }}
        >
          <Scene state={state} projects={scene} className="h-full w-full" />
        </div>

        {/* Status pill */}
        <div className="pointer-events-none absolute left-0 top-0 z-10 inline-flex max-w-[70%] items-center gap-2 rounded-full border border-border bg-bg-elevated/80 px-3 py-1.5 font-mono text-[11px] text-fg shadow-lg backdrop-blur sm:text-xs">
          <span className={cn("h-2 w-2 shrink-0 rounded-full", live ? "bg-emerald-500" : "animate-pulse bg-accent")} aria-hidden />
          <span data-pb-status aria-live="polite" className="truncate">
            page.tsx · writing code
          </span>
        </div>

        {/* Live caption */}
        <div
          className={cn(
            "absolute bottom-0 left-0 z-10 max-w-[85%] transition-[opacity,transform] duration-500",
            live ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0",
          )}
        >
          <Link
            href={`/development/${p.slug}`}
            className="group inline-flex flex-col rounded-2xl border border-border bg-bg-elevated/85 px-3.5 py-2.5 shadow-xl backdrop-blur transition-transform hover:-translate-y-0.5"
          >
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-600 dark:text-emerald-400">Live · shipped for {p.client}</span>
            <span className="mt-0.5 inline-flex items-center gap-1 text-sm font-semibold leading-tight sm:text-base">
              <span className="line-clamp-1">{p.title}</span>
              <ArrowUpRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
            </span>
          </Link>
        </div>

        {/* Play hint */}
        <div
          className={cn(
            "pointer-events-none absolute right-0 top-0 z-10 hidden items-center gap-1.5 rounded-full border border-border bg-bg-elevated/80 px-3 py-1.5 text-[11px] text-fg-muted backdrop-blur transition-opacity duration-500 sm:inline-flex",
            played && "opacity-0",
          )}
        >
          <MousePointerClick className="h-3.5 w-3.5 text-accent" aria-hidden /> Move · click · hold to play
        </div>
      </div>

      {/* Controls */}
      <div className="relative z-10 mt-4 flex flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={explode} className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-xs font-semibold text-white shadow-lg shadow-accent/30 transition-transform hover:scale-105 active:scale-95">
          <Sparkles className="h-3.5 w-3.5" aria-hidden /> Explode
        </button>
        <button type="button" onClick={next} className="inline-flex items-center gap-1.5 rounded-full border border-border bg-bg-elevated/80 px-3 py-1.5 text-xs font-medium backdrop-blur transition-colors hover:border-accent/60">
          <SkipForward className="h-3.5 w-3.5" aria-hidden /> Next build
        </button>
        <button
          type="button"
          onClick={togglePause}
          aria-pressed={paused}
          aria-label={paused ? "Play animation" : "Pause animation"}
          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-bg-elevated/80 backdrop-blur transition-colors hover:border-accent/60"
        >
          {paused ? <Play className="h-3.5 w-3.5" aria-hidden /> : <Pause className="h-3.5 w-3.5" aria-hidden />}
        </button>
        <span className="mx-1 hidden h-4 w-px bg-border sm:block" aria-hidden />
        <div className="flex gap-1.5" role="group" aria-label="Projects">
          {projects.slice(0, 6).map((pr, n) => (
            <button
              key={pr.slug}
              type="button"
              onClick={() => jump(n)}
              aria-label={`Show ${pr.client}`}
              aria-current={n === active}
              className={cn("h-2 rounded-full transition-all duration-500", n === active ? "w-6 bg-accent" : "w-2 bg-fg/20 hover:bg-fg/40")}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
