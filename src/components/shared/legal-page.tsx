import { Container } from "@/components/ui/container";
import { Markdown } from "@/components/blog/markdown";

/** Simple readable page for policies and the about page. */
export function LegalPage({ eyebrow, title, updated, body }: { eyebrow: string; title: string; updated?: string; body: string }) {
  return (
    <section className="relative overflow-x-clip pt-32 pb-24 sm:pt-40">
      <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 -z-10 h-[480px] w-[900px] -translate-x-1/2 rounded-full bg-accent/10 blur-[140px]" />
      <Container className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">{eyebrow}</p>
        <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight sm:text-5xl">{title}</h1>
        {updated && <p className="mt-4 text-sm text-fg-muted">Last updated: {updated}</p>}
        <div className="mt-10">
          <Markdown>{body}</Markdown>
        </div>
      </Container>
    </section>
  );
}
