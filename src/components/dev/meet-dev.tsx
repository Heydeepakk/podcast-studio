"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, Hand, MessageCircle } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Magnetic } from "@/components/motion/magnetic";
import { Lottie, type LottieHandle } from "@/components/motion/lottie";

const LINES = [
  "Hey there! 👋 Got an idea? Let's code it together.",
  "Websites, apps, AI tools… we build them all. 🚀",
  "You'll get a live demo link every week. No surprises.",
  "Tell us your idea. Fixed quote in 24 hours. ✨",
];

/** Tech chips that pop in around the developer once he lands. */
const CHIPS = [
  { label: "Next.js", cls: "left-[2%] top-[34%]", d: 0 },
  { label: "React Native", cls: "right-[0%] top-[46%]", d: 0.08 },
  { label: "Node.js", cls: "left-[8%] bottom-[14%]", d: 0.16 },
  { label: "AI ✦", cls: "right-[10%] bottom-[8%]", d: 0.24 },
];

/**
 * "Meet your developer": an illustrated developer (Lottie) flies in from the
 * distance and lands in front of you holding his laptop, then floats gently.
 * A speech bubble types out a greeting; tapping him replays it with a new line.
 *
 * Animation: "Developer Presentation" by Brian on LottieFiles (Lottie Simple License).
 */
export function MeetDev({ whatsapp }: { whatsapp?: string | null }) {
  const reduce = !!useReducedMotion();
  const player = useRef<LottieHandle>(null);
  const [arrived, setArrived] = useState(false);
  const [typed, setTyped] = useState("");
  const [line, setLine] = useState(0);
  const text = LINES[line];
  const onArrive = useCallback(() => setArrived(true), []);

  // Typewriter for the speech bubble (by grapheme, so emoji stay whole).
  useEffect(() => {
    if (!arrived) return;
    const chars = Array.from(text);
    let i = reduce ? chars.length - 1 : 0;
    const id = setInterval(() => {
      i += 1;
      setTyped(chars.slice(0, i).join(""));
      if (i >= chars.length) clearInterval(id);
    }, 36);
    return () => clearInterval(id);
  }, [arrived, reduce, text]);

  const poke = () => {
    if (!arrived) return;
    setArrived(false);
    setTyped("");
    setLine((n) => (n + 1) % LINES.length);
    player.current?.replay();
  };

  return (
    <section aria-labelledby="meet-dev-title" className="relative overflow-hidden py-16 sm:py-24">
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[70%] w-[90%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] bg-[radial-gradient(closest-side,var(--accent-soft),transparent)]" />
      <Container className="grid items-center gap-8 lg:grid-cols-[1fr_1.15fr] lg:gap-12">
        <div className="order-2 min-w-0 lg:order-1">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-xs font-semibold uppercase tracking-[0.2em] text-accent"
          >
            Meet your developer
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
              <ButtonLink href="/contact" size="lg">
                Develop your code with us <ArrowRight className="h-4 w-4" aria-hidden />
              </ButtonLink>
            </Magnetic>
            {whatsapp && (
              <Magnetic>
                <ButtonLink href={whatsapp} size="lg" variant="secondary">
                  <MessageCircle className="h-4 w-4" aria-hidden /> Say hi on WhatsApp
                </ButtonLink>
              </Magnetic>
            )}
          </motion.div>
        </div>

        {/* Stage */}
        <div className="order-1 min-w-0 lg:order-2">
          {/* Speech bubble (reserved height so nothing jumps) */}
          <div className="relative h-[4.5rem] sm:h-[5rem]">
            <AnimatePresence>
              {arrived && (
                <motion.div
                  key={line}
                  initial={{ opacity: 0, scale: 0.6, y: 16 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.15 } }}
                  transition={{ type: "spring", stiffness: 280, damping: 18 }}
                  className="absolute bottom-0 left-[6%] max-w-[17rem] origin-bottom-left rounded-3xl rounded-bl-md border border-border bg-bg-elevated px-4 py-3 text-sm font-medium shadow-xl sm:left-[14%] sm:max-w-[20rem] sm:text-base"
                >
                  <p aria-live="polite">
                    {typed}
                    {typed.length < text.length && <span className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-pulse bg-accent" />}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div
            onClick={poke}
            role="presentation"
            className="group relative mt-2 aspect-[1488/1000] cursor-pointer select-none"
          >
            {/* Glow disc behind him */}
            <motion.div
              aria-hidden
              initial={{ scale: 0.6, opacity: 0 }}
              whileInView={{ scale: 1, opacity: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-[8%] -z-10 rounded-full bg-[radial-gradient(circle_at_40%_40%,var(--accent-soft),transparent_70%)]"
            />

            {/* Gentle float once he has landed */}
            <motion.div
              className="h-full w-full"
              animate={arrived && !reduce ? { y: [0, -10, 0], rotate: [0, -0.6, 0] } : { y: 0, rotate: 0 }}
              transition={arrived && !reduce ? { duration: 4, repeat: Infinity, ease: "easeInOut" } : { duration: 0.3 }}
            >
              <Lottie
                ref={player}
                src="/lottie/developer-presentation.json"
                onComplete={onArrive}
                className="h-full w-full transition-transform duration-300 group-active:scale-[0.98]"
                label="Illustrated developer presenting code on a laptop"
              />
            </motion.div>

            {/* Tech chips */}
            <AnimatePresence>
              {arrived &&
                CHIPS.map((c) => (
                  <motion.span
                    key={c.label}
                    aria-hidden
                    initial={{ opacity: 0, scale: 0.4 }}
                    animate={reduce ? { opacity: 1, scale: 1 } : { opacity: 1, scale: 1, y: [0, -6, 0] }}
                    exit={{ opacity: 0, scale: 0.6 }}
                    transition={{
                      opacity: { delay: 0.3 + c.d },
                      scale: { delay: 0.3 + c.d, type: "spring", stiffness: 320, damping: 16 },
                      y: { delay: 0.8 + c.d, duration: 3 + c.d * 4, repeat: Infinity, ease: "easeInOut" },
                    }}
                    className={`pointer-events-none absolute ${c.cls} rounded-full border border-border bg-bg-elevated/90 px-3 py-1.5 font-mono text-[11px] font-semibold shadow-lg backdrop-blur sm:text-xs`}
                  >
                    {c.label}
                  </motion.span>
                ))}
            </AnimatePresence>

            {arrived && (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 2 }}
                className="pointer-events-none absolute -bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-border bg-bg-elevated/80 px-3 py-1 text-xs text-fg-muted backdrop-blur"
                aria-hidden
              >
                <Hand className="h-3.5 w-3.5" /> Tap to say hi again
              </motion.p>
            )}
          </div>
        </div>
      </Container>
    </section>
  );
}
