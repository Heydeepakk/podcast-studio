"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bot, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { RobotControls } from "@/components/three/robot-guide-scene";
import { GuideBubble } from "./guide-bubble";
import { MEET_LINES, SECTION_TIPS, shuffleBag, type GuideLine } from "./guide-lines";

const RobotGuideScene = dynamic(() => import("@/components/three/robot-guide-scene"), { ssr: false });

/**
 * Once you scroll past "Meet your build buddy", Bit docks in the corner and
 * follows you down the page, with a fresh tip for each section you reach.
 */
export function DevGuide() {
  const controls = useRef<RobotControls>({ cue: 0, gesture: null, mood: null });
  const [bags] = useState(() => ({
    general: shuffleBag(MEET_LINES),
    sections: SECTION_TIPS.map((s) => shuffleBag(s.lines)),
  }));
  const [docked, setDocked] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [closed, setClosed] = useState(false);
  const [section, setSection] = useState(-1);
  const [line, setLine] = useState<GuideLine | null>(null);
  const [open, setOpen] = useState(false);

  const say = (l: GuideLine) => {
    setLine(l);
    setOpen(true);
    const c = controls.current;
    c.cue += 1;
    c.gesture = l.gesture ?? null;
    c.mood = l.mood ?? null;
  };

  // Dock once the main Bit has scrolled away above you.
  useEffect(() => {
    const meet = document.getElementById("meet-dev");
    if (!meet) return;
    const io = new IntersectionObserver(([e]) => {
      const past = !e.isIntersecting && e.boundingClientRect.top < 0;
      setDocked(past);
      if (past) setMounted(true);
    });
    io.observe(meet);
    return () => io.disconnect();
  }, []);

  // Which section sits in the middle of the screen.
  useEffect(() => {
    const els = SECTION_TIPS.map((s) => document.querySelector(s.selector));
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setSection(els.indexOf(e.target));
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    els.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  // New section → new tip.
  useEffect(() => {
    if (!docked || closed || section < 0) return;
    const id = setTimeout(() => {
      const l = bags.sections[section]();
      setLine(l);
      setOpen(true);
      const c = controls.current;
      c.cue += 1;
      c.gesture = l.gesture ?? null;
      c.mood = l.mood ?? null;
    }, 500);
    return () => clearTimeout(id);
  }, [docked, closed, section, bags]);

  // Tuck the bubble away after a while so it never nags.
  useEffect(() => {
    if (!open) return;
    const id = setTimeout(() => setOpen(false), 9000);
    return () => clearTimeout(id);
  }, [open, line]);

  if (closed) return null;

  const tap = () => {
    const next = section >= 0 && Math.random() < 0.6 ? bags.sections[section]() : bags.general();
    say(next);
  };

  return (
    <div
      className={cn(
        "fixed bottom-3 left-3 z-40 flex items-end gap-1 transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] sm:bottom-5 sm:left-5",
        docked ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-[130%] opacity-0",
      )}
    >
      <div className="relative">
        <button
          type="button"
          onClick={tap}
          aria-label="Ask Bit for a tip"
          className="relative block h-[112px] w-[88px] rounded-3xl sm:h-[136px] sm:w-[108px]"
        >
          <span aria-hidden className="absolute inset-x-2 bottom-1 top-6 -z-10 rounded-full bg-[radial-gradient(closest-side,var(--accent-soft),transparent)]" />
          {mounted && (
            <RobotGuideScene
              controls={controls}
              variant="mini"
              className="h-full w-full"
              fallback={
                <span className="flex h-full w-full items-center justify-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent text-white shadow-lg">
                    <Bot className="h-7 w-7" aria-hidden />
                  </span>
                </span>
              }
            />
          )}
        </button>
        <button
          type="button"
          onClick={() => setClosed(true)}
          aria-label="Hide Bit"
          className="absolute -right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-bg-elevated text-fg-muted shadow hover:text-fg"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>
      <AnimatePresence>
        {open && line && (
          <motion.div
            key="bubble"
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8, transition: { duration: 0.2 } }}
            className="mb-16 sm:mb-20"
            onMouseEnter={() => setOpen(true)}
          >
            <GuideBubble line={line} className="max-w-[min(15rem,calc(100vw-8rem))] py-2.5 text-[13px] sm:max-w-[17rem] sm:text-sm" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
