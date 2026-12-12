"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { CheckCircle2, Link2, Loader2, Lock, Mic, Megaphone, PartyPopper, Radio, Send, Sparkles, UserRoundSearch } from "lucide-react";
import { submitCreatorRequest } from "@/app/actions/creator-request";
import { CREATOR_PURPOSES, type CreatorPurpose } from "@/config/creator-requests";
import { cn } from "@/lib/utils";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
type Errors = Record<string, string | undefined>;

const PURPOSE_ICONS: Record<CreatorPurpose, typeof Mic> = {
  "podcast-guest": Mic,
  "podcast-host": Radio,
  brand: Megaphone,
  event: PartyPopper,
  other: Sparkles,
};
const BUDGETS = ["Under ₹25k", "₹25k – ₹1L", "₹1L – ₹5L", "₹5L+", "Not sure yet"];

function check(name: string, value: string): string | undefined {
  const v = value.trim();
  switch (name) {
    case "creatorName":
      return v.length < 2 ? "Who should we reach? Enter their name or handle" : undefined;
    case "purpose":
      return v ? undefined : "Pick what you need them for";
    case "name":
      return v.length < 2 ? "Please tell us your name" : undefined;
    case "email":
      if (!v) return "Enter your email";
      return EMAIL_RE.test(v) ? undefined : "Enter a valid email address, e.g. name@company.com";
    case "phone":
      return v && !/^[+\d][\d\s-]{6,}$/.test(v) ? "Enter a valid phone number" : undefined;
  }
}
const REQUIRED = ["creatorName", "purpose", "name", "email", "phone"];

const inputCls = (bad?: boolean) =>
  cn(
    "h-12 w-full rounded-2xl border bg-bg px-4 text-[15px] transition-[border-color,box-shadow] placeholder:text-fg-muted/70 focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15",
    bad ? "border-red-500" : "border-border",
  );

function Field({ label, name, error, hint, children, className }: { label: string; name: string; error?: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={name} className="mb-2 block text-sm font-medium">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${name}-error`} role="alert" className="mt-1.5 text-xs font-medium text-red-500">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-fg-muted">{hint}</p>
      ) : null}
    </div>
  );
}

/**
 * "Can't find them? Tell us who." A visitor names a creator who isn't on the
 * roster; our PR team reaches out and emails them at every step.
 */
export function CreatorRequestForm({ initialName = "" }: { initialName?: string }) {
  const [state, action, pending] = useActionState(submitCreatorRequest, null);
  const [local, setLocal] = useState<Errors>({});
  const [purpose, setPurpose] = useState<CreatorPurpose | "">("");
  const [budget, setBudget] = useState("");
  const [formKey, setFormKey] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const server: Errors = Object.fromEntries(Object.entries(state?.errors ?? {}).map(([k, v]) => [k, v?.[0]]));
  const errors: Errors = { ...server, ...local };
  const done = !!state?.ok && !dismissed;

  useEffect(() => {
    if (state && !state.ok && state.errors) {
      const first = REQUIRED.find((k) => state.errors?.[k]);
      if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    }
  }, [state]);

  const onBlur = (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.currentTarget;
    if (REQUIRED.includes(name)) setLocal((l) => ({ ...l, [name]: check(name, value) }));
  };
  const onChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.currentTarget;
    if (errors[name] && !check(name, value)) setLocal((l) => ({ ...l, [name]: undefined }));
  };

  const submit = (ev: React.FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const fd = new FormData(ev.currentTarget);
    const next: Errors = {};
    for (const k of REQUIRED) next[k] = check(k, String(fd.get(k) ?? ""));
    setLocal(next);
    const first = REQUIRED.find((k) => next[k]);
    if (first) {
      ev.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    setDismissed(false);
    startTransition(() => action(fd));
  };

  const again = () => {
    setDismissed(true);
    setFormKey((k) => k + 1);
    setLocal({});
    setPurpose("");
    setBudget("");
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative overflow-hidden rounded-[2rem] border border-border bg-bg-elevated shadow-2xl shadow-black/5">
        <AnimatePresence mode="wait" initial={false}>
          {done ? (
            <motion.div
              key="done"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center px-6 py-16 text-center sm:px-12"
              role="status"
            >
              <motion.span
                initial={{ scale: 0, rotate: -30 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.1 }}
                className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xl shadow-emerald-500/30"
              >
                <CheckCircle2 className="h-10 w-10" aria-hidden />
              </motion.span>
              <h3 className="mt-6 text-2xl font-semibold sm:text-3xl">We&apos;re on it!</h3>
              <p className="mt-3 max-w-md text-fg-muted">{state?.message}</p>
              <ol className="mt-8 grid w-full max-w-lg gap-3 text-left sm:grid-cols-3">
                {["We find their manager", "We pitch your brief", "You get an answer"].map((s, i) => (
                  <motion.li
                    key={s}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.35 + i * 0.1 }}
                    className="rounded-2xl border border-border bg-bg p-4 text-sm"
                  >
                    <span className="font-mono text-xs text-accent">0{i + 1}</span>
                    <span className="mt-1 block font-medium">{s}</span>
                  </motion.li>
                ))}
              </ol>
              <button type="button" onClick={again} className="mt-8 text-sm font-medium text-accent hover:underline">
                Request another creator
              </button>
            </motion.div>
          ) : (
            <motion.form
              key={`form-${formKey}`}
              ref={formRef}
              onSubmit={submit}
              noValidate
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="p-5 sm:p-8 lg:p-10"
            >
              {/* Honeypot */}
              <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />

              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-accent text-white">
                  <UserRoundSearch className="h-5 w-5" aria-hidden />
                </span>
                <h3 className="text-lg font-semibold">Who do you want?</h3>
              </div>

              <div className="mt-6 grid gap-5">
                <Field label="Creator or influencer *" name="creatorName" error={errors.creatorName}>
                  <input
                    id="creatorName"
                    name="creatorName"
                    defaultValue={initialName}
                    onBlur={onBlur}
                    onChange={onChange}
                    maxLength={120}
                    placeholder="e.g. Ranveer Allahbadia or @beerbiceps"
                    aria-invalid={!!errors.creatorName}
                    className={cn(inputCls(!!errors.creatorName), "h-14 text-lg font-medium")}
                  />
                </Field>

                <Field label="Their profile links (optional)" name="links" hint="Instagram, YouTube or any link. One per line. Helps us find the right person fast.">
                  <div className="relative">
                    <Link2 className="pointer-events-none absolute left-4 top-4 h-4 w-4 text-fg-muted" aria-hidden />
                    <textarea
                      id="links"
                      name="links"
                      rows={2}
                      maxLength={1000}
                      placeholder={"https://instagram.com/…\nhttps://youtube.com/@…"}
                      className={cn(inputCls(), "h-auto resize-y py-3 pl-10 font-mono text-sm")}
                    />
                  </div>
                </Field>

                <fieldset>
                  <legend className="mb-2 block text-sm font-medium">What do you want them for? *</legend>
                  <input type="hidden" name="purpose" value={purpose} />
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {(Object.keys(CREATOR_PURPOSES) as CreatorPurpose[]).map((p) => {
                      const Icon = PURPOSE_ICONS[p];
                      const on = purpose === p;
                      return (
                        <button
                          key={p}
                          type="button"
                          aria-pressed={on}
                          onClick={() => {
                            setPurpose(p);
                            setLocal((l) => ({ ...l, purpose: undefined }));
                          }}
                          className={cn(
                            "flex min-h-14 items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left text-sm font-medium transition-all duration-200 active:scale-[0.97]",
                            on ? "border-accent bg-accent text-white shadow-lg shadow-accent/25" : "border-border hover:border-fg/40",
                          )}
                        >
                          <Icon className={cn("h-4 w-4 shrink-0", on ? "text-white" : "text-accent")} aria-hidden />
                          {CREATOR_PURPOSES[p]}
                        </button>
                      );
                    })}
                  </div>
                  {errors.purpose && (
                    <p role="alert" className="mt-1.5 text-xs font-medium text-red-500">
                      {errors.purpose}
                    </p>
                  )}
                </fieldset>

                <div className="grid gap-5 sm:grid-cols-2">
                  <fieldset>
                    <legend className="mb-2 block text-sm font-medium">Budget (optional)</legend>
                    <input type="hidden" name="budget" value={budget} />
                    <div className="flex flex-wrap gap-2">
                      {BUDGETS.map((b) => (
                        <button
                          key={b}
                          type="button"
                          aria-pressed={budget === b}
                          onClick={() => setBudget(budget === b ? "" : b)}
                          className={cn(
                            "rounded-full border px-3.5 py-1.5 text-sm transition-all active:scale-95",
                            budget === b ? "border-fg bg-fg text-bg" : "border-border hover:border-fg/40",
                          )}
                        >
                          {b}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  <Field label="When? (optional)" name="timeline">
                    <input id="timeline" name="timeline" maxLength={120} placeholder="e.g. Next month, or 20 Jan 2027" className={inputCls()} />
                  </Field>
                </div>
              </div>

              <div className="my-8 h-px bg-border" />

              <h3 className="text-lg font-semibold">About you</h3>
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <Field label="Your name *" name="name" error={errors.name}>
                  <input id="name" name="name" autoComplete="name" onBlur={onBlur} onChange={onChange} maxLength={120} aria-invalid={!!errors.name} className={inputCls(!!errors.name)} />
                </Field>
                <Field label="Email *" name="email" error={errors.email}>
                  <input id="email" name="email" type="email" autoComplete="email" onBlur={onBlur} onChange={onChange} maxLength={200} placeholder="name@company.com" aria-invalid={!!errors.email} className={inputCls(!!errors.email)} />
                </Field>
                <Field label="Phone / WhatsApp" name="phone" error={errors.phone}>
                  <input id="phone" name="phone" type="tel" autoComplete="tel" onBlur={onBlur} onChange={onChange} maxLength={30} placeholder="+91 98765 43210" aria-invalid={!!errors.phone} className={inputCls(!!errors.phone)} />
                </Field>
                <Field label="Company / podcast name" name="company">
                  <input id="company" name="company" autoComplete="organization" maxLength={120} className={inputCls()} />
                </Field>
                <Field label="Your brief (optional)" name="details" className="sm:col-span-2" hint="Topic, format, audience, anything that helps us pitch you well.">
                  <textarea id="details" name="details" rows={4} maxLength={4000} className={cn(inputCls(), "h-auto resize-y py-3")} />
                </Field>
              </div>

              {state && !state.ok && (
                <p role="alert" className="mt-6 rounded-2xl bg-red-500/10 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400">
                  {state.message}
                </p>
              )}

              <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="inline-flex items-center gap-1.5 text-xs text-fg-muted">
                  <Lock className="h-3.5 w-3.5" aria-hidden /> Free to ask. We only use your details for this request.
                </p>
                <button
                  type="submit"
                  disabled={pending}
                  className="group inline-flex h-13 min-h-12 items-center justify-center gap-2 rounded-full bg-accent px-7 text-[15px] font-semibold text-white shadow-xl shadow-accent/30 transition-transform hover:scale-[1.03] active:scale-95 disabled:opacity-60"
                >
                  {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />}
                  {pending ? "Sending…" : "Ask us to reach them"}
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
