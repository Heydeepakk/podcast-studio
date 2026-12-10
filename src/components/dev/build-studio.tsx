"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { TextPlugin } from "gsap/TextPlugin";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { Physics2DPlugin } from "gsap/Physics2DPlugin";
import { motion, useMotionValue, useSpring } from "motion/react";
import { CheckCircle2, FileCode2, Folder, Loader2, Rocket, Terminal } from "lucide-react";
import { MediaImage } from "@/components/shared/media-image";
import { cn } from "@/lib/utils";
import type { HeroProject } from "./dev-hero";

gsap.registerPlugin(useGSAP, TextPlugin, ScrambleTextPlugin, DrawSVGPlugin, MotionPathPlugin, Physics2DPlugin);

type Seg = { t: string; c?: string; ac?: boolean };
const KW = "text-violet-600 dark:text-violet-400";
const FN = "text-sky-600 dark:text-sky-400";
const STR = "text-emerald-600 dark:text-emerald-400";

function codeFor(p: HeroProject | undefined): Seg[][] {
  const stack = (p?.tags.length ? p.tags : ["Next.js", "Node.js", "PostgreSQL"]).slice(0, 3);
  return [
    [{ t: "import ", c: KW }, { t: "{ createApp, ship }", c: FN }, { t: " from ", c: KW }, { t: '"@/core"', c: STR }, { t: ";" }],
    [],
    [{ t: "export default ", c: KW }, { t: "createApp", c: FN, ac: true }, { t: "({" }],
    [{ t: "  name: " }, { t: JSON.stringify(p?.client ?? "Your product"), c: STR }, { t: "," }],
    [{ t: "  stack: " }, { t: `[${stack.map((s) => `"${s}"`).join(", ")}]`, c: STR }, { t: "," }],
    [{ t: "  mobileFirst: " }, { t: "true", c: KW }, { t: "," }],
    [{ t: "});" }],
    [{ t: "await ", c: KW }, { t: "ship", c: FN }, { t: "(" }, { t: '"production"', c: STR }, { t: ");" }],
  ];
}

const TERM = ["$ npm run build", "✓ Types checked", "✓ Tests passed", "✓ Optimised for mobile & SEO"];
const AC = ["createApp", "createRoute", "createStore"];
const CONFETTI = ["#ff5a36", "#10b981", "#f59e0b", "#38bdf8", "#a78bfa", "#f472b6"];
const FILES = [
  { n: "app", dir: true },
  { n: "page.tsx", on: true },
  { n: "layout.tsx" },
  { n: "api", dir: true },
  { n: "components", dir: true },
  { n: "deploy.ts" },
];

/**
 * The hero's "watch us build it" studio, one GSAP timeline per project:
 * code types itself (with autocomplete) → terminal builds → a cursor clicks Deploy →
 * the editor tilts away while the site's wireframe draws in → the real product
 * bursts in from the button, the URL scrambles to its domain, confetti. Then the next one.
 */
export function BuildStudio({ projects }: { projects: HeroProject[] }) {
  const root = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const [idx, setIdx] = useState(0);
  const count = Math.max(projects.length, 1);
  const p = projects.length ? projects[idx % count] : undefined;
  const lines = codeFor(p);

  // 3D tilt toward the pointer.
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const tiltX = useSpring(rx, { stiffness: 120, damping: 16 });
  const tiltY = useSpring(ry, { stiffness: 120, damping: 16 });

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const q = gsap.utils.selector(el);
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(q("[data-ide]"), { autoAlpha: 0 });
        gsap.set(q("[data-site]"), { autoAlpha: 1, clipPath: "none" });
        gsap.set(q("[data-shot]"), { clipPath: "none" });
        gsap.set(q("[data-wire]"), { autoAlpha: 0 });
        gsap.set(q("[data-url]"), { text: p?.host ?? "localhost:3000" });
        gsap.set(q("[data-cap]"), { autoAlpha: 1 });
      });

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // Position of an element inside the studio, in its own (untransformed) pixels.
        const pos = (node: Element | undefined, fx = 0.5, fy = 0.5) => {
          let x = 0;
          let y = 0;
          let n = node as HTMLElement | null;
          while (n && n !== el) {
            x += n.offsetLeft;
            y += n.offsetTop;
            n = n.offsetParent as HTMLElement | null;
          }
          const h = node as HTMLElement | undefined;
          return { x: x + (h?.offsetWidth ?? 0) * fx, y: y + (h?.offsetHeight ?? 0) * fy };
        };
        const ide = q("[data-ide]");
        const site = q("[data-site]");
        const cursor = q("[data-cursor]");
        const deploy = q("[data-deploy]")[0];
        const deployLabel = q("[data-deploy-label]");
        const body = q("[data-body]")[0];
        const toast = q("[data-toast]")[0];
        const segs = q("[data-seg]");
        const termLines = q("[data-tl]");
        const ac = q("[data-acpop]");

        const start = pos(body, 0.55, 0.75);
        const btn = pos(deploy, 0.45, 0.6);
        const mid = pos(body, 0.6, 0.55);
        const boom = pos(toast, 0.5, 0.5);
        const pieces = q("[data-confetti]");
        gsap.set(pieces, { x: boom.x, y: boom.y, autoAlpha: 0 });

        const tl = gsap.timeline({
          onComplete: () => setIdx((n) => n + 1),
          onUpdate() {
            const bar = el.querySelector<HTMLElement>("[data-chip-bar][data-on]");
            if (bar) bar.style.transform = `scaleX(${this.progress()})`;
          },
        });
        tlRef.current = tl;

        // Reset
        tl.set(ide, { autoAlpha: 1, scale: 1, rotateX: 0, y: 0, filter: "blur(0px)" })
          .set(site, { autoAlpha: 0, clipPath: "inset(0% 0% 0% 0%)" })
          .set(q("[data-shot]"), { clipPath: "circle(0% at 92% 0%)" })
          .set(q("[data-wire]"), { autoAlpha: 1 })
          .set(q("[data-wire] *"), { drawSVG: "0%" })
          .set(q("[data-cap]"), { autoAlpha: 0, y: 14 })
          .set(segs, { text: "" })
          .set(termLines, { text: "" })
          .set(q("[data-term]"), { yPercent: 110, autoAlpha: 1 })
          .set(q("[data-bar]"), { scaleX: 0 })
          .set(ac, { autoAlpha: 0 })
          .set(toast, { autoAlpha: 0 })
          .set(deployLabel, { text: "Deploy" })
          .set(deploy, { attr: { "data-state": "idle" } })
          .set(q("[data-url]"), { text: "localhost:3000" })
          .set(cursor, { x: start.x, y: start.y, autoAlpha: 0, scale: 1 });

        // 1. Code types itself, line by line.
        q("[data-line]").forEach((line) => {
          tl.call(() => {
            el.querySelectorAll("[data-line]").forEach((l) => l.removeAttribute("data-active"));
            line.setAttribute("data-active", "");
          });
          line.querySelectorAll<HTMLElement>("[data-seg]").forEach((seg) => {
            const full = seg.dataset.text ?? "";
            if (seg.dataset.ac) {
              tl.to(seg, { text: full.slice(0, 3), duration: 0.12, ease: "none" })
                .fromTo(ac, { autoAlpha: 0, y: -6, scale: 0.95 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.22, ease: "back.out(2)" })
                .to(q("[data-ac-hi]"), { yPercent: 100, duration: 0.15, delay: 0.25 })
                .to(q("[data-ac-hi]"), { yPercent: 0, duration: 0.15, delay: 0.12 })
                .to(seg, { text: full, duration: 0.01, delay: 0.15 })
                .to(ac, { autoAlpha: 0, scale: 0.95, duration: 0.15 });
            } else {
              tl.to(seg, { text: full, duration: Math.max(0.04, full.length * 0.026), ease: "none" });
            }
          });
        });

        // 2. Terminal: build passes.
        tl.to(q("[data-term]"), { yPercent: 0, duration: 0.55, ease: "expo.out" }, "+=0.15")
          .to(termLines[0], { text: TERM[0], duration: 0.45, ease: "none" })
          .to(q("[data-bar]"), { scaleX: 1, duration: 1.3, ease: "power2.inOut" }, ">");
        termLines.slice(1).forEach((t, i) =>
          tl.to(t, { scrambleText: { text: TERM[i + 1], chars: "01<>/{}#*", speed: 0.7 }, duration: 0.5 }, `<${i === 0 ? 0.1 : 0.38}`),
        );

        // 3. A cursor flies to Deploy and clicks it.
        tl.to(cursor, { autoAlpha: 1, duration: 0.2 }, "-=0.4")
          .to(cursor, { motionPath: { path: [start, { x: (start.x + btn.x) / 2 + 30, y: btn.y + 70 }, btn], curviness: 1.4 }, duration: 0.9, ease: "power2.inOut" }, "<")
          .to(cursor, { scale: 0.8, duration: 0.08, yoyo: true, repeat: 1 })
          .fromTo(q("[data-ripple]"), { scale: 0, autoAlpha: 0.7 }, { scale: 3.2, autoAlpha: 0, duration: 0.6, ease: "expo.out" }, "<")
          .set(deploy, { attr: { "data-state": "busy" } }, "<")
          .to(deployLabel, { text: "Deploying", duration: 0.25 }, "<");

        // 4. Editor tilts away; the site's wireframe draws itself.
        tl.to(ide, { scale: 0.9, rotateX: 14, y: 20, autoAlpha: 0, filter: "blur(6px)", duration: 0.7, ease: "power3.in" }, "+=0.55")
          .set(site, { autoAlpha: 1 }, "<0.25")
          .fromTo(q("[data-wire] *"), { drawSVG: "0%" }, { drawSVG: "100%", duration: 0.75, stagger: 0.05, ease: "power2.out" }, "<")
          .to(q("[data-url]"), { scrambleText: { text: p?.host ?? "your-app.com", chars: "lowerCase", speed: 0.6 }, duration: 0.8 }, "<");

        // 5. The real product bursts in from the button. Confetti.
        tl.to(q("[data-shot]"), { clipPath: "circle(150% at 92% 0%)", duration: 1.1, ease: "expo.inOut" }, ">-0.15")
          .to(q("[data-wire]"), { autoAlpha: 0, duration: 0.4 }, "<0.55")
          .set(deploy, { attr: { "data-state": "live" } }, "<")
          .to(deployLabel, { text: "Live", duration: 0.2 }, "<")
          .fromTo(toast, { y: -14, autoAlpha: 0, scale: 0.85 }, { y: 0, autoAlpha: 1, scale: 1, duration: 0.5, ease: "back.out(2.4)" }, "-=0.35")
          .addLabel("boom", "<0.1");
        pieces.forEach((pc) =>
          tl.fromTo(
            pc,
            { x: boom.x, y: boom.y, autoAlpha: 1, rotation: 0 },
            { physics2D: { velocity: gsap.utils.random(180, 380), angle: gsap.utils.random(200, 340), gravity: 520 }, rotation: gsap.utils.random(-540, 540), autoAlpha: 0, duration: 1.5, ease: "none" },
            "boom",
          ),
        );
        tl.to(q("[data-cap]"), { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.08, ease: "expo.out" }, "boom")
          .to(cursor, { motionPath: { path: [btn, { x: mid.x + 40, y: mid.y - 30 }, mid], curviness: 1.2 }, duration: 1.3, ease: "power1.inOut" }, "boom+=0.3")
          .to(cursor, { autoAlpha: 0, duration: 0.3 }, ">0.6")
          .to(toast, { autoAlpha: 0, y: -8, duration: 0.4 }, "+=1.8")
          // 6. Out, then the next product.
          .addLabel("out", "+=0.6")
          // The empty editor is already waiting underneath, so there's never a blank frame.
          .set(segs, { text: "" }, "out")
          .set(q("[data-term]"), { yPercent: 110 }, "out")
          .set(deploy, { attr: { "data-state": "idle" } }, "out")
          .set(deployLabel, { text: "Deploy" }, "out")
          .set(ide, { autoAlpha: 1, scale: 1, rotateX: 0, y: 0, filter: "blur(0px)" }, "out")
          .to(site, { clipPath: "inset(0% 0% 100% 0%)", duration: 0.6, ease: "expo.in" }, "out")
          .to(q("[data-url]"), { text: "localhost:3000", duration: 0.3 }, "out+=0.3");
      });

      return () => mm.revert();
    },
    { scope: root, dependencies: [idx, p?.slug], revertOnUpdate: true },
  );

  // Pause when off-screen.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? tlRef.current?.resume() : tlRef.current?.pause()));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div className="mx-auto w-full max-w-xl [perspective:1400px]">
      <motion.div
        style={{ rotateX: tiltX, rotateY: tiltY }}
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse") return;
          const r = e.currentTarget.getBoundingClientRect();
          ry.set(((e.clientX - r.left) / r.width - 0.5) * 10);
          rx.set(-((e.clientY - r.top) / r.height - 0.5) * 8);
        }}
        onPointerLeave={() => {
          rx.set(0);
          ry.set(0);
        }}
        className="relative [transform-style:preserve-3d]"
      >
        <div aria-hidden className="absolute -inset-8 -z-10 rounded-[3rem] bg-[radial-gradient(closest-side,var(--accent-soft),transparent)] blur-2xl" />

        {/* Spinning light border */}
        <div className="rounded-2xl bg-[conic-gradient(from_var(--border-angle),transparent_0deg,var(--accent)_50deg,#38bdf8_110deg,transparent_170deg,transparent_360deg)] p-[1.5px] shadow-2xl shadow-black/20 motion-safe:animate-[border-spin_6s_linear_infinite] sm:rounded-3xl">
          <div ref={root} className="relative overflow-hidden rounded-[calc(1rem-1.5px)] bg-bg-elevated sm:rounded-[calc(1.5rem-1.5px)]">
            {/* Title bar */}
            <div className="flex items-center gap-2 border-b border-border px-3 py-2.5 sm:px-4 sm:py-3">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-red-400" />
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-400" />
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400" />
              <span className="ml-2 flex min-w-0 flex-1 items-center gap-1.5 rounded-md bg-bg px-2.5 py-1 font-mono text-[10px] text-fg-muted sm:ml-3 sm:text-[11px]">
                <span aria-hidden className="text-emerald-500">●</span>
                <span data-url className="truncate">
                  {p?.host ?? "localhost:3000"}
                </span>
              </span>
              <span
                data-deploy
                data-state="idle"
                className="group/deploy relative inline-flex shrink-0 items-center gap-1 rounded-md bg-accent px-2.5 py-1 text-[10px] font-semibold text-white transition-colors data-[state=live]:bg-emerald-500 sm:text-[11px]"
              >
                <span data-ripple aria-hidden className="absolute inset-0 m-auto h-6 w-6 rounded-full bg-accent/60 opacity-0" />
                <Rocket className="h-3 w-3 group-data-[state=busy]/deploy:hidden group-data-[state=live]/deploy:hidden" aria-hidden />
                <Loader2 className="hidden h-3 w-3 animate-spin group-data-[state=busy]/deploy:inline" aria-hidden />
                <CheckCircle2 className="hidden h-3 w-3 group-data-[state=live]/deploy:inline" aria-hidden />
                <span data-deploy-label>Deploy</span>
              </span>
            </div>

            <div data-body className="relative aspect-[16/10] overflow-hidden">
              {/* IDE */}
              <div data-ide aria-hidden className="absolute inset-0 flex origin-bottom">
                <div className="hidden w-[24%] shrink-0 flex-col gap-1 border-r border-border bg-bg/40 p-2.5 font-mono text-[10px] text-fg-muted sm:flex">
                  <span className="mb-1 text-[9px] uppercase tracking-widest text-fg-muted/70">Explorer</span>
                  {FILES.map((f) => (
                    <span key={f.n} className={cn("flex items-center gap-1.5 truncate rounded px-1.5 py-0.5", !f.dir && "pl-4", f.on && "bg-accent/10 text-fg")}>
                      {f.dir ? <Folder className="h-3 w-3 shrink-0 text-amber-500" /> : <FileCode2 className="h-3 w-3 shrink-0 text-sky-500" />}
                      {f.n}
                    </span>
                  ))}
                </div>
                <div className="relative flex min-w-0 flex-1 flex-col">
                  <div className="flex border-b border-border font-mono text-[10px]">
                    <span className="border-r border-border border-b-2 border-b-accent bg-bg-elevated px-3 py-1.5 text-fg">page.tsx</span>
                    <span className="px-3 py-1.5 text-fg-muted">deploy.ts</span>
                  </div>
                  <div className="relative flex-1 px-2 py-2 font-mono text-[10px] leading-[1.75] sm:px-3 sm:py-3 sm:text-[12.5px]">
                    {lines.map((segs, n) => (
                      <div key={n} data-line className="group relative flex whitespace-pre rounded-sm data-[active]:bg-accent/[0.07]">
                        <span className="mr-2.5 inline-block w-4 shrink-0 text-right text-fg-muted/50 sm:mr-4">{n + 1}</span>
                        <span className="min-w-0 truncate">
                          {segs.length === 0 && " "}
                          {segs.map((s, k) => (
                            <span key={k} data-seg data-text={s.t} data-ac={s.ac ? "" : undefined} className={s.c}>
                              {s.t}
                            </span>
                          ))}
                          <span className="ml-px hidden h-[1.1em] w-[2px] translate-y-[0.2em] animate-pulse bg-accent group-data-[active]:inline-block" />
                        </span>
                        {segs.some((s) => s.ac) && (
                          <span data-acpop className="absolute left-[6.5rem] top-full z-10 w-36 overflow-hidden rounded-lg border border-border bg-bg-elevated py-1 font-mono text-[10px] opacity-0 shadow-xl sm:left-[9.5rem] sm:text-[11px]">
                            <span data-ac-hi className="absolute inset-x-1 top-1 h-[1.6rem] rounded bg-accent/15 sm:h-[1.75rem]" />
                            {AC.map((a) => (
                              <span key={a} className="relative flex h-[1.6rem] items-center gap-2 px-2.5 sm:h-[1.75rem]">
                                <span className="text-violet-500">ƒ</span>
                                {a}
                              </span>
                            ))}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                  {/* Terminal */}
                  <div data-term className="invisible absolute inset-x-0 bottom-0 h-[44%] border-t border-border bg-[#0d0e14] px-3 py-2 font-mono text-[10px] leading-[1.7] text-white/85 sm:text-[11.5px]">
                    <div className="mb-1 flex items-center gap-1.5 text-[9px] uppercase tracking-widest text-white/40">
                      <Terminal className="h-3 w-3" /> Terminal
                      <span className="relative ml-auto h-1 w-16 overflow-hidden rounded-full bg-white/10 sm:w-24">
                        <span data-bar className="absolute inset-0 origin-left bg-emerald-400" style={{ transform: "scaleX(0)" }} />
                      </span>
                    </div>
                    {TERM.map((t, i) => (
                      <div key={t} data-tl className={i === 0 ? "text-white" : "text-emerald-400"}>
                        {t}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Live site */}
              <div data-site className="invisible absolute inset-0">
                <svg data-wire aria-hidden viewBox="0 0 160 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full stroke-accent" fill="none" strokeWidth={1.2}>
                  <rect x="6" y="6" width="148" height="10" rx="2" vectorEffect="non-scaling-stroke" />
                  <rect x="9" y="9" width="16" height="4" rx="1" vectorEffect="non-scaling-stroke" />
                  <rect x="6" y="22" width="90" height="34" rx="3" vectorEffect="non-scaling-stroke" />
                  <path d="M12 32 H70 M12 40 H58 M12 48 H40" vectorEffect="non-scaling-stroke" />
                  <rect x="102" y="22" width="52" height="34" rx="3" vectorEffect="non-scaling-stroke" />
                  <rect x="6" y="62" width="46" height="32" rx="3" vectorEffect="non-scaling-stroke" />
                  <rect x="57" y="62" width="46" height="32" rx="3" vectorEffect="non-scaling-stroke" />
                  <rect x="108" y="62" width="46" height="32" rx="3" vectorEffect="non-scaling-stroke" />
                </svg>
                {p && (
                  <div data-shot className="absolute inset-0">
                    <Link href={`/development/${p.slug}`} className="group absolute inset-0 block" aria-label={`Case study: ${p.title}`}>
                      <MediaImage
                        src={p.coverUrl}
                        alt={p.title}
                        accent={p.accent}
                        label={p.client}
                        sizes="(min-width: 1024px) 40vw, 100vw"
                        className="absolute inset-0"
                        imgClassName="transition-transform duration-700 group-hover:scale-105"
                      />
                      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                      <div className="absolute inset-x-3 bottom-3 text-white sm:inset-x-4 sm:bottom-4">
                        <p data-cap className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/70 sm:text-[11px]">
                          Shipped for {p.client}
                        </p>
                        <p data-cap className="mt-1 line-clamp-2 text-sm font-semibold leading-tight sm:text-lg">
                          {p.title}
                        </p>
                      </div>
                    </Link>
                  </div>
                )}
                <span
                  data-toast
                  className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-2.5 py-1 text-[10px] font-semibold text-white opacity-0 shadow-lg shadow-emerald-500/30 sm:text-[11px]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Live in production
                </span>
              </div>
            </div>

            {/* Confetti + demo cursor (above everything) */}
            {Array.from({ length: 22 }, (_, i) => (
              <span
                key={i}
                data-confetti
                aria-hidden
                className={cn("pointer-events-none absolute left-0 top-0 z-20 opacity-0", i % 3 ? "h-1.5 w-1.5 rounded-full" : "h-2.5 w-1 rounded-[1px]")}
                style={{ background: CONFETTI[i % CONFETTI.length] }}
              />
            ))}
            <svg data-cursor aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute left-0 top-0 z-30 h-5 w-5 opacity-0 drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)] sm:h-6 sm:w-6">
              <path d="M4 2 L4 19 L8.5 15 L11.5 22 L14.5 20.7 L11.6 14 L17.5 14 Z" fill="#fff" stroke="#111" strokeWidth="1.4" strokeLinejoin="round" />
            </svg>
          </div>
        </div>

        {/* Floating chips */}
        <motion.div
          aria-hidden
          animate={{ y: [0, -8, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -top-4 right-4 hidden rounded-2xl border border-border bg-bg-elevated/90 px-3 py-2 text-xs font-semibold shadow-xl backdrop-blur motion-reduce:!transform-none sm:block [transform:translateZ(40px)]"
        >
          ⚡ Fast & SEO-ready
        </motion.div>
        <motion.div
          aria-hidden
          animate={{ y: [0, 8, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -left-5 top-1/3 hidden rounded-2xl border border-border bg-bg-elevated/90 px-3 py-2 text-xs font-semibold shadow-xl backdrop-blur motion-reduce:!transform-none md:block [transform:translateZ(60px)]"
        >
          📱 Mobile-first
        </motion.div>
      </motion.div>

      {/* Project chips: progress + jump */}
      {projects.length > 1 && (
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {projects.slice(0, 5).map((pr, n) => {
            const on = n === idx % count;
            return (
              <button
                key={pr.slug}
                type="button"
                onClick={() => setIdx(n)}
                className={cn(
                  "relative overflow-hidden rounded-full border px-3 py-1 text-[11px] font-medium transition-colors",
                  on ? "border-accent/50 text-fg" : "border-border text-fg-muted hover:text-fg",
                )}
                aria-pressed={on}
              >
                <span
                  data-chip-bar
                  data-on={on ? "" : undefined}
                  aria-hidden
                  className={cn("absolute inset-0 origin-left bg-accent/15", !on && "opacity-0")}
                  style={{ transform: "scaleX(0)" }}
                />
                <span className="relative">{pr.client}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
