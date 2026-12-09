"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import type { AnimationItem } from "lottie-web";
import { cn } from "@/lib/utils";

export type LottieHandle = { replay: () => void };

/**
 * Lightweight Lottie player (SVG, lottie-web "light" build, loaded on demand).
 * - Starts when scrolled into view, pauses while off-screen.
 * - `loop`: loops the whole animation, or only `loopFrom`…end after the first play
 *   (so an intro plays once, then its final moment keeps breathing).
 * - Reduced motion: shows the final frame, no playback.
 */
export const Lottie = forwardRef<
  LottieHandle,
  {
    src: string;
    loop?: boolean;
    /** Frame to loop back to after the first full play (requires loop). */
    loopFrom?: number;
    speed?: number;
    className?: string;
    label?: string;
    onComplete?: () => void;
  }
>(function Lottie({ src, loop = false, loopFrom, speed = 1, className, label, onComplete }, ref) {
  const box = useRef<HTMLDivElement>(null);
  const anim = useRef<AnimationItem | null>(null);
  const done = useRef(onComplete);
  useEffect(() => {
    done.current = onComplete;
  }, [onComplete]);

  useImperativeHandle(ref, () => ({
    replay: () => {
      const a = anim.current;
      if (!a || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      a.goToAndPlay(0, true);
    },
  }));

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let cancelled = false;
    let io: IntersectionObserver | undefined;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

    import("lottie-web/build/player/lottie_light").then(({ default: lottie }) => {
      if (cancelled) return;
      const a = lottie.loadAnimation({
        container: el,
        renderer: "svg",
        loop: false,
        autoplay: false,
        path: src,
        rendererSettings: { preserveAspectRatio: "xMidYMid meet", progressiveLoad: true },
      });
      anim.current = a;
      a.setSpeed(speed);

      a.addEventListener("DOMLoaded", () => {
        if (reduce) {
          a.goToAndStop(a.totalFrames - 1, true);
          done.current?.();
          return;
        }
        io = new IntersectionObserver(
          ([e]) => {
            if (e.isIntersecting) a.play();
            else a.pause();
          },
          { threshold: 0.3 },
        );
        io.observe(el);
      });
      a.addEventListener("complete", () => {
        done.current?.();
        if (!loop) return;
        if (loopFrom != null) a.playSegments([loopFrom, a.totalFrames - 1], true);
        else a.goToAndPlay(0, true);
      });
      // When looping a segment, keep looping it.
      a.addEventListener("loopComplete", () => {
        if (loop && loopFrom != null) a.playSegments([loopFrom, a.totalFrames - 1], true);
      });
    });

    return () => {
      cancelled = true;
      io?.disconnect();
      anim.current?.destroy();
      anim.current = null;
    };
  }, [src, loop, loopFrom, speed]);

  return <div ref={box} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={cn("[&_svg]:!h-full [&_svg]:!w-full", className)} />;
});
