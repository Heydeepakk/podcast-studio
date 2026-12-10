"use client";

import { useRef } from "react";
import { gsap } from "gsap";
import { SplitText } from "gsap/SplitText";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { TextPlugin } from "gsap/TextPlugin";
import { ArrowDown, ArrowRight, CheckCircle2 } from "lucide-react";
import { Container } from "@/components/ui/container";
import { ButtonLink } from "@/components/ui/button";
import { Magnetic } from "@/components/motion/magnetic";
import { ParticleBuild } from "./particle-build";
import { introDelay } from "@/lib/intro";

gsap.registerPlugin(useGSAP, SplitText, ScrollTrigger, TextPlugin);

export type HeroProject = { slug: string; title: string; client: string; coverUrl: string | null; accent: string; tags: string[]; host: string };

const PROMISES = ["Free scope call", "Fixed quote in 24h", "Weekly live demos"];
const BUILDING = ["a website", "a mobile app", "an AI assistant", "an online store", "a booking system", "a SaaS dashboard"];

/**
 * Software development hero. Left: the promise + CTAs. Right: an editor that
 * "types" a build, deploys it, then shows one of our real shipped products,
 * cycling through them. Reduced motion: static code + first project.
 */
export function DevHero({ projects, eyebrow, title, lede }: { projects: HeroProject[]; eyebrow?: string; title?: string; lede?: string }) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const split = SplitText.create("[data-dev-title]", { type: "lines", mask: "lines" });
        gsap.set("[data-dev-intro]", { autoAlpha: 1 });
        gsap
          .timeline({ defaults: { ease: "expo.out" }, delay: introDelay(0) })
          .from("[data-dev-badge]", { y: -16, autoAlpha: 0, duration: 0.8 })
          .from(split.lines, { yPercent: 110, duration: 1.2, stagger: 0.1 }, "-=0.5")
          .from("[data-dev-fade]", { y: 24, autoAlpha: 0, duration: 0.9, stagger: 0.08 }, "-=0.8")
          .from("[data-dev-window]", { y: 70, rotateX: 18, scale: 0.94, autoAlpha: 0, duration: 1.4, transformPerspective: 1200 }, 0.3);
        // "building: …" types, holds, deletes, next.
        const word = root.current?.querySelector("[data-dev-word]");
        if (word) {
          const loop = gsap.timeline({ repeat: -1, delay: introDelay(0) + 1.2 });
          BUILDING.forEach((w) =>
            loop
              .to(word, { text: w, duration: w.length * 0.055, ease: "none" })
              .to(word, { text: "", duration: w.length * 0.025, ease: "none" }, "+=1.6"),
          );
        }
        // Scroll-out: the code window zooms toward you while the copy drifts away.
        const st = { trigger: root.current, start: "top top", end: "bottom top", scrub: 0.6 };
        gsap.to("[data-dev-zoom]", { scale: 1.18, rotateX: -8, yPercent: 8, ease: "none", transformPerspective: 1200, scrollTrigger: st });
        gsap.to("[data-dev-copy]", { yPercent: -18, autoAlpha: 0.15, ease: "none", scrollTrigger: st });

        return () => split.revert();
      });
      mm.add("(prefers-reduced-motion: reduce)", () => gsap.set("[data-dev-intro]", { autoAlpha: 1 }));
    },
    { scope: root },
  );

  return (
    <section
      ref={root}
      aria-labelledby="dev-title"
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
      }}
      className="relative isolate overflow-hidden pt-24 pb-16 sm:pt-32 sm:pb-24 lg:min-h-[100svh] lg:pt-36">
      {/* Background: glow + faint code grid */}
      <div aria-hidden className="absolute inset-0 -z-10">
        <div className="absolute -top-1/3 left-1/2 h-[80vh] w-[120vw] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,var(--accent-soft),transparent)] opacity-80" />
        <div className="absolute inset-0 bg-[linear-gradient(var(--border)_1px,transparent_1px),linear-gradient(90deg,var(--border)_1px,transparent_1px)] [background-size:44px_44px] opacity-40 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]" />
        {/* Cursor spotlight: the grid lights up in the brand colour under the pointer */}
        <div className="absolute inset-0 bg-[linear-gradient(var(--accent)_1px,transparent_1px),linear-gradient(90deg,var(--accent)_1px,transparent_1px)] [background-size:44px_44px] opacity-30 [mask-image:radial-gradient(260px_circle_at_var(--mx,70%)_var(--my,40%),black,transparent)] motion-reduce:hidden" />
        <div className="absolute left-[10%] top-[20%] h-72 w-72 rounded-full bg-accent/20 blur-3xl motion-safe:animate-[orb-breathe_9s_ease-in-out_infinite]" />
        <div className="absolute bottom-[10%] right-[8%] h-80 w-80 rounded-full bg-sky-400/15 blur-3xl motion-safe:animate-[orb-breathe_11s_ease-in-out_infinite_reverse]" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-bg to-transparent" />
      </div>

      <Container className="grid items-center gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
        <div data-dev-copy className="min-w-0">
          <p
            data-dev-intro
            data-dev-badge
            className="mb-5 inline-flex items-center gap-2 rounded-full border border-border bg-bg-elevated/70 px-3 py-1.5 text-xs font-medium text-fg-muted backdrop-blur sm:mb-7"
          >
            <span aria-hidden className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            {eyebrow || "Software development · Taking new projects"}
          </p>

          <p data-dev-intro data-dev-fade aria-hidden className="mb-3 font-mono text-sm text-fg-muted sm:text-base">
            <span className="text-accent">&gt;</span> building: <span data-dev-word className="font-semibold text-fg">a website</span>
            <span className="ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[0.2em] animate-pulse bg-accent" />
          </p>

          <h1 id="dev-title" data-dev-intro data-dev-title className="max-w-2xl text-[clamp(2.3rem,5vw,4.6rem)] font-semibold leading-[0.98]">
            {title || "We build the app. "}
            {!title && <span className="text-accent">You grow the business.</span>}
          </h1>

          <p data-dev-intro data-dev-fade className="mt-5 max-w-xl text-base leading-relaxed text-fg-muted sm:mt-6 sm:text-xl">
            {lede ||
              "Websites, web apps, mobile apps, marketplaces and AI tools, designed, built and launched by one senior team. You see progress every week."}
          </p>

          <div data-dev-intro data-dev-fade className="mt-8 flex flex-wrap items-center gap-3">
            <Magnetic>
              <ButtonLink href="/contact" size="lg">
                Get a free estimate
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
              </ButtonLink>
            </Magnetic>
            <Magnetic>
              <ButtonLink href="#builds" size="lg" variant="secondary">
                See what we&apos;ve built <ArrowDown className="h-4 w-4" aria-hidden />
              </ButtonLink>
            </Magnetic>
          </div>

          <ul data-dev-intro data-dev-fade className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {PROMISES.map((p) => (
              <li key={p} className="inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden /> {p}
              </li>
            ))}
          </ul>
        </div>

        <div data-dev-intro data-dev-window className="min-w-0">
          <div data-dev-zoom className="will-change-transform">
            <ParticleBuild projects={projects} />
          </div>
        </div>
      </Container>
    </section>
  );
}
