import type { Metadata } from "next";
import { Suspense } from "react";
import { Handshake, Mail, SearchX, ShieldCheck } from "lucide-react";
import { teamContacts } from "@/config/site";
import { Container } from "@/components/ui/container";
import { Reveal } from "@/components/motion/reveal";
import { CreatorRequestForm } from "@/components/talent/creator-request-form";

export const metadata: Metadata = {
  title: "Request a Creator or Influencer",
  description:
    "Can't find the creator you want on our roster? Tell us who. Our PR team reaches out to them for your podcast, brand collab or event, and keeps you posted by email.",
  alternates: { canonical: "/request-creator" },
};

const STEPS = [
  { Icon: SearchX, title: "Tell us who", body: "Any creator, influencer, actor or expert, even if they're not on our roster." },
  { Icon: Handshake, title: "We reach out", body: "Our PR team finds their manager and pitches your brief professionally." },
  { Icon: Mail, title: "You hear back", body: "We email you at every step, usually within 2–5 working days." },
];

export default function RequestCreatorPage({ searchParams }: PageProps<"/request-creator">) {
  return (
    <section className="relative overflow-x-clip pt-32 pb-24 sm:pt-40 sm:pb-32">
      <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 -z-10 h-[560px] w-[1000px] -translate-x-1/2 rounded-full bg-accent/10 blur-[140px]" />
      <Container className="grid gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-5">
          <Reveal>
            <p className="inline-flex items-center gap-2 rounded-full border border-border bg-bg-elevated px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-accent">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" /> Request a creator
            </p>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              Can&apos;t find them? <span className="text-accent">We&apos;ll go get them.</span>
            </h1>
            <p className="mt-6 max-w-md text-lg text-fg-muted">
              Want a creator on your podcast, or to hire an influencer who isn&apos;t listed? Tell us who. Our team reaches out on your behalf.
            </p>
          </Reveal>

          <ol className="mt-10 space-y-3">
            {STEPS.map(({ Icon, title, body }, i) => (
              <Reveal as="li" key={title} delay={0.08 * (i + 1)}>
                <div className="flex gap-4 rounded-[var(--radius-card)] border border-border bg-bg-elevated p-5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span>
                    <span className="font-mono text-xs text-fg-muted">Step 0{i + 1}</span>
                    <span className="block font-semibold">{title}</span>
                    <span className="mt-1 block text-sm text-fg-muted">{body}</span>
                  </span>
                </div>
              </Reveal>
            ))}
          </ol>

          <Reveal delay={0.35}>
            <p className="mt-8 flex items-start gap-2 text-sm text-fg-muted">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
              <span>
                We never promise a creator before they agree. Questions? Write to{" "}
                <a href={`mailto:${teamContacts.talent.email}`} className="font-medium text-fg underline-offset-4 hover:underline">
                  {teamContacts.talent.email}
                </a>
                .
              </span>
            </p>
          </Reveal>
        </div>

        <Reveal delay={0.1} className="lg:col-span-7">
          <Suspense fallback={<CreatorRequestForm />}>
            <PrefilledForm searchParams={searchParams} />
          </Suspense>
        </Reveal>
      </Container>
    </section>
  );
}

async function PrefilledForm({ searchParams }: { searchParams: PageProps<"/request-creator">["searchParams"] }) {
  const { name } = await searchParams;
  const initial = (Array.isArray(name) ? name[0] : name)?.slice(0, 120) ?? "";
  return <CreatorRequestForm key={initial} initialName={initial} />;
}
