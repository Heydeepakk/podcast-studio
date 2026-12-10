"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { gsap } from "gsap";
import { TextPlugin } from "gsap/TextPlugin";
import { useGSAP } from "@gsap/react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { GuideLine } from "./guide-lines";

gsap.registerPlugin(TextPlugin, useGSAP);

/**
 * Speech bubble that types each line with GSAP's TextPlugin (emoji-safe),
 * pops in with a squash-and-stretch, then reveals the line's next step.
 */
export function GuideBubble({ line, className, tail = "left" }: { line: GuideLine; className?: string; tail?: "left" | "bottom" }) {
  const box = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const [typedFor, setTypedFor] = useState<GuideLine | null>(null);
  const done = typedFor === line;

  useGSAP(
    () => {
      const el = text.current;
      if (!el) return;
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduce) {
        el.textContent = line.text;
        setTypedFor(line);
        return;
      }
      el.textContent = "";
      gsap
        .timeline()
        .fromTo(box.current, { scale: 0.7, opacity: 0, y: 10 }, { scale: 1, opacity: 1, y: 0, duration: 0.45, ease: "back.out(2.2)" })
        .to(el, { text: { value: line.text }, duration: Math.min(2.6, line.text.length * 0.032), ease: "none", onComplete: () => setTypedFor(line) }, "-=0.2");
    },
    { dependencies: [line], scope: box },
  );

  return (
    <div
      ref={box}
      className={cn(
        "relative rounded-3xl border border-border bg-bg-elevated/95 px-4 py-3 text-sm font-medium shadow-xl shadow-black/10 backdrop-blur sm:text-base",
        tail === "left" ? "origin-bottom-left rounded-bl-md" : "origin-bottom rounded-br-md",
        className,
      )}
    >
      <p className="sr-only" aria-live="polite">
        {line.text}
      </p>
      <p aria-hidden>
        <span ref={text} />
        {!done && <span className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-pulse bg-accent" />}
      </p>
      {line.cta && (
        <Link
          href={line.cta.href}
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "mt-2 inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-white transition-[opacity,transform] duration-300 hover:scale-105",
            done ? "opacity-100" : "pointer-events-none translate-y-1 opacity-0",
          )}
        >
          {line.cta.label} <ArrowRight className="h-3 w-3" aria-hidden />
        </Link>
      )}
    </div>
  );
}
