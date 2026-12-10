"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { ArrowRight, Hand, MessageCircle } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Magnetic } from "@/components/motion/magnetic";
import { Lottie } from "@/components/motion/lottie";
import type { RobotControls } from "@/components/three/robot-guide-scene";
import { GuideBubble } from "./guide-bubble";
import { MEET_LINES, POKE_REACTIONS, greeting, shuffleBag, type GuideLine } from "./guide-lines";

const RobotGuideScene = dynamic(() => import("@/components/three/robot-guide-scene"), { ssr: false });

/**
 * "Meet your developer": Bit, a 3D robot guide, walks in, waves and keeps talking:
 * an endless shuffled stream of tips, each with its own gesture. Tap him to react.
 */
export function MeetDev({ whatsapp }: { whatsapp?: string | null }) {
  const section = useRef<HTMLElement>(null);
  const controls = useRef<RobotControls>({ cue: 0, gesture: null, mood: null });
  const [lines] = useState(() => shuffleBag(MEET_LINES));
  const [pokes] = useState(() => shuffleBag(POKE_REACTIONS));
  const [line, setLine] = useState<GuideLine | null>(null);
  const [inView, setInView] = useState(false);
  const [hold, setHold] = useState(false);

  const cue = (gesture: GuideLine["gesture"], mood?: GuideLine["mood"]) => {
    const c = controls.current;
    c.cue += 1;
    c.gesture = gesture ?? null;
    c.mood = mood ?? null;
  };

  // Scrolling through the section swings the camera around Bit.
  const { scrollYProgress } = useScroll({ target: section, offset: ["start end", "end start"] });
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    controls.current.orbit = (v - 0.5) * 2;
  });

  // Bit reacts when you go for a button.
  const react = (gesture: GuideLine["gesture"]) => {
    if (line) cue(gesture);
  };

  const onArrive = useCallback(() => setLine(greeting()), []);

  const say = (next: GuideLine, react = true) => {
    setLine(next);
    if (react) cue(next.gesture, next.mood);
  };

  const poke = () => {
    if (!line) return;
    const r = pokes();
    cue(r.gesture, r.mood);
    say(lines(), false);
  };

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Keep talking: a new line every few seconds while you're looking (and not hovering the bubble).
  useEffect(() => {
    if (!line || !inView || hold) return;
    const id = setTimeout(() => {
      const next = lines();
      setLine(next);
      const c = controls.current;
      c.cue += 1;
      c.gesture = next.gesture ?? null;
      c.mood = next.mood ?? null;
    }, 4200 + line.text.length * 45);
    return () => clearTimeout(id);
  }, [line, inView, hold, lines]);

  return (
    <section id="meet-dev" ref={section} aria-labelledby="meet-dev-title" className="relative overflow-hidden py-16 sm:py-24">
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[75%] w-[95%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] bg-[radial-gradient(closest-side,var(--accent-soft),transparent)]" />
      <Container className="grid items-center gap-6 lg:grid-cols-[1fr_1.2fr] lg:gap-10">
        <div className="order-2 min-w-0 lg:order-1">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-xs font-semibold uppercase tracking-[0.2em] text-accent"
          >
            Meet your build buddy
          </motion.p>
          <motion.h2
            id="meet-dev-title"
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="mt-3 text-[clamp(2rem,4.5vw,3.6rem)] font-semibold leading-[1.02]"
          >
            Don&apos;t just hire coders. <span className="text-accent">Build with us.</span>
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="mt-4 max-w-lg text-base leading-relaxed text-fg-muted sm:text-lg"
          >
            Talk directly to the people writing your code. No middlemen, no jargon. Just clear updates, honest advice and a product you&apos;re proud of.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="mt-7 flex flex-wrap gap-3"
          >
            <Magnetic>
              <ButtonLink href="/contact" size="lg" onMouseEnter={() => react("Jump")} onFocus={() => react("Jump")}>
                Develop your code with us <ArrowRight className="h-4 w-4" aria-hidden />
              </ButtonLink>
            </Magnetic>
            {whatsapp && (
              <Magnetic>
                <ButtonLink href={whatsapp} size="lg" variant="secondary" onMouseEnter={() => react("Wave")} onFocus={() => react("Wave")}>
                  <MessageCircle className="h-4 w-4" aria-hidden /> Say hi on WhatsApp
                </ButtonLink>
              </Magnetic>
            )}
          </motion.div>
        </div>

        {/* Stage */}
        <div className="relative order-1 h-[min(72svh,540px)] min-w-0 select-none sm:h-[600px] lg:order-2">
          <div onClick={poke} role="presentation" className="absolute inset-0 cursor-pointer">
            <RobotGuideScene
              controls={controls}
              onArrive={onArrive}
              className="h-full w-full"
              fallback={<Lottie src="/lottie/developer-presentation.json" onComplete={onArrive} className="h-full w-full" label="Illustrated developer presenting code" />}
            />
          </div>

          <div
            className="pointer-events-none absolute inset-x-0 top-0 flex justify-start px-1 sm:px-6"
            onMouseEnter={() => setHold(true)}
            onMouseLeave={() => setHold(false)}
          >
            {line && <GuideBubble line={line} className="pointer-events-auto max-w-[17rem] sm:max-w-[21rem]" />}
          </div>

          {line && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 2.5 }}
              className="pointer-events-none absolute bottom-1 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-bg-elevated/80 px-3 py-1 text-xs text-fg-muted backdrop-blur"
              aria-hidden
            >
              <Hand className="h-3.5 w-3.5" /> Tap Bit to make him react
            </motion.p>
          )}
        </div>
      </Container>
    </section>
  );
}
