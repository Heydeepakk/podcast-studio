import type { Metadata } from "next";
import { ArrowRight, BadgeCheck, Clock, Layers, MessageCircle, Rocket, ShieldCheck, Smartphone, Zap } from "lucide-react";
import { getPublishedServices, getPublishedWork } from "@/lib/data";
import { getSettings } from "@/lib/settings";
import { waLink } from "@/lib/site-settings";
import { toList, toMetrics } from "@/lib/list";
import { siteConfig } from "@/config/site";
import { stats as homeStats } from "@/content/home";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { ButtonLink } from "@/components/ui/button";
import { Reveal } from "@/components/motion/reveal";
import { Counter } from "@/components/motion/counter";
import { Magnetic } from "@/components/motion/magnetic";
import { ServiceCard } from "@/components/services/service-card";
import { TechMarquee } from "@/components/services/tech-marquee";
import { DevHero } from "@/components/dev/dev-hero";
import { BuildShowcase } from "@/components/dev/build-showcase";
import { DevProcess } from "@/components/dev/dev-process";
import { CodeZoom } from "@/components/dev/code-zoom";
import { MeetDev } from "@/components/dev/meet-dev";
import { DevGuide } from "@/components/dev/dev-guide";
import { Lottie } from "@/components/motion/lottie";

export const metadata: Metadata = {
  title: "Software Development: Websites, Web Apps, Mobile Apps & AI",
  description:
    "Custom software development: websites, e-commerce, web apps, mobile apps, marketplaces and AI automation. Free scope call, fixed quote in 24 hours, weekly live demos.",
  alternates: { canonical: "/development" },
  openGraph: {
    title: "We build the app. You grow the business.",
    description: "Websites, web apps, mobile apps and AI tools, designed, built and launched by one senior team.",
    url: "/development",
  },
};

const WHY = [
  { Icon: Clock, title: "Fixed quote in 24h", body: "Clear scope, price and timeline up front. No surprise invoices." },
  { Icon: Zap, title: "Fast by default", body: "Modern stacks, optimised for speed, SEO and Core Web Vitals." },
  { Icon: Smartphone, title: "Mobile-first", body: "Every screen designed for the phone in your customer's hand." },
  { Icon: ShieldCheck, title: "You own the code", body: "Full source, accounts and docs handed over. No lock-in." },
  { Icon: Layers, title: "Built to scale", body: "Clean architecture that handles growth from 10 to 10 lakh users." },
  { Icon: BadgeCheck, title: "Support after launch", body: "We stay on for fixes, hosting and new features." },
];

export default async function DevelopmentPage() {
  const [works, services, settings] = await Promise.all([getPublishedWork(), getPublishedServices(), getSettings()]);
  const h = settings.pageHeadings.development ?? {};

  const builds = works
    .filter((w) => w.category === "software")
    .map((w) => ({
      slug: w.slug,
      title: w.title,
      client: w.client,
      year: w.year,
      summary: w.summary,
      coverUrl: w.coverUrl,
      accent: w.accent,
      liveUrl: w.liveUrl,
      tags: toList(w.tags),
      metrics: toMetrics(w.metrics),
    }));
  const devServices = services.filter((s) => s.category === "software");
  const stack = Array.from(new Set([...builds.flatMap((b) => b.tags), ...devServices.flatMap((s) => toList(s.tags))]));
  const wa = waLink(settings, "Hi! I want to build a website / app. Can we talk?");
  const shipped = homeStats.find((s) => /app|website/i.test(s.label));

  const numbers = [
    shipped && { to: shipped.to, suffix: shipped.suffix, label: "Apps & websites shipped" },
    builds.length > 0 && { to: builds.length, suffix: "", label: "Case studies you can visit" },
    stack.length > 0 && { to: stack.length, suffix: "+", label: "Technologies we ship with" },
    { to: 24, suffix: "h", label: "To get your fixed quote" },
  ].filter((n) => !!n);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: "Software development",
    serviceType: "Custom software, web and mobile app development",
    provider: { "@type": "Organization", name: settings.name, url: siteConfig.url },
    areaServed: "Worldwide",
    url: `${siteConfig.url}/development`,
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Software development services",
      itemListElement: devServices.map((s) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: s.title, description: s.summary } })),
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <DevHero
        eyebrow={h.eyebrow}
        title={h.title}
        lede={h.lede}
        projects={builds.map((b) => ({
          slug: b.slug,
          title: b.title,
          client: b.client,
          coverUrl: b.coverUrl,
          accent: b.accent,
          tags: b.tags,
          host: (b.liveUrl ?? `${b.client.toLowerCase().replace(/[^a-z0-9]+/g, "")}.app`).replace(/^https?:\/\/(www\.)?/, ""),
        }))}
      />

      <MeetDev whatsapp={wa} />

      <CodeZoom />

      {/* Numbers */}
      <section aria-label="Development in numbers" className="border-y border-border py-12 sm:py-14">
        <Container>
          <dl className="grid grid-cols-2 gap-y-10 md:grid-cols-4">
            {numbers.map((n, i) => (
              <Reveal key={n.label} delay={i * 0.08} className="flex flex-col-reverse items-center text-center md:border-l md:border-border md:first:border-l-0">
                <dt className="mt-2 px-2 text-sm text-fg-muted">{n.label}</dt>
                <dd className="font-display text-4xl font-semibold tracking-tight sm:text-6xl">
                  <Counter to={n.to} suffix={n.suffix} />
                </dd>
              </Reveal>
            ))}
          </dl>
        </Container>
      </section>

      {stack.length > 0 && (
        <section aria-label="Technologies" className="py-10 sm:py-12">
          <p className="mb-6 text-center text-xs font-semibold uppercase tracking-[0.2em] text-fg-muted">Built with</p>
          <TechMarquee items={stack} />
        </section>
      )}

      {/* Real projects */}
      {builds.length > 0 && (
        <section id="builds" aria-labelledby="builds-title" className="scroll-mt-24 py-20 sm:py-32">
          <Container>
            <div>
              <Reveal>
                <SectionHeading
                  eyebrow="What we've built"
                  title={<span id="builds-title">Real products. Live right now.</span>}
                  lede="Marketplaces, e-commerce, Web3 and media platforms. Click any project to see how we built it."
                />
              </Reveal>
            </div>
            <div className="mt-14 sm:mt-20">
              <BuildShowcase builds={builds} />
            </div>
          </Container>
        </section>
      )}

      {/* Services */}
      {devServices.length > 0 && (
        <section aria-labelledby="dev-services-title" className="bg-bg-elevated/40 py-20 sm:py-32">
          <Container>
            <Reveal>
              <SectionHeading
                eyebrow="What we build"
                title={<span id="dev-services-title">One team for your whole product.</span>}
                lede="Pick one, or let us handle all of it: design, code, launch and growth."
              />
            </Reveal>
            <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {devServices.map((s, i) => (
                <Reveal as="li" key={s.id} delay={i * 0.08}>
                  <ServiceCard s={s} href="/contact" />
                </Reveal>
              ))}
            </ul>
          </Container>
        </section>
      )}

      {/* Process */}
      <section id="process" aria-labelledby="dev-process-title" className="scroll-mt-24 py-20 sm:py-32">
        <Container>
          <Reveal>
            <SectionHeading
              align="center"
              eyebrow="How it works"
              title={<span id="dev-process-title">From idea to launch, without the stress.</span>}
              lede="A simple process with a working demo every week, so you never wonder what's happening."
            />
          </Reveal>
          <div className="mt-14 sm:mt-20">
            <DevProcess />
          </div>
        </Container>
      </section>

      {/* Why us */}
      <section aria-labelledby="dev-why-title" className="py-20 sm:py-28">
        <Container>
          <div className="grid items-center gap-6 md:grid-cols-[1.2fr_1fr]">
            <Reveal>
              <SectionHeading eyebrow="Why clients pick us" title={<span id="dev-why-title">The boring stuff, done right.</span>} />
            </Reveal>
            <Reveal delay={0.1} className="relative mx-auto w-full max-w-[20rem] md:max-w-[22rem]">
              <div aria-hidden className="absolute inset-[10%] -z-10 rounded-full bg-[radial-gradient(closest-side,var(--accent-soft),transparent)]" />
              <Lottie src="/lottie/developer-design.json" loop className="aspect-square w-full" label="Developer designing an app interface" />
            </Reveal>
          </div>
          <ul className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {WHY.map(({ Icon, title, body }, i) => (
              <Reveal as="li" key={title} delay={(i % 3) * 0.08}>
                <div className="group h-full rounded-[var(--radius-card)] border border-border bg-bg-elevated p-5 transition-[border-color,transform] duration-300 hover:-translate-y-1 hover:border-accent/50 sm:p-6">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/10 text-accent transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <h3 className="mt-4 text-lg font-semibold">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">{body}</p>
                </div>
              </Reveal>
            ))}
          </ul>
        </Container>
      </section>

      {/* CTA */}
      <section aria-labelledby="dev-cta-title" className="pb-24 sm:pb-32">
        <Container>
          <Reveal>
            <div className="grain relative overflow-hidden rounded-[2rem] bg-accent px-6 py-14 text-center text-accent-fg sm:px-12 sm:py-20">
              <div aria-hidden className="absolute -left-20 -top-20 h-72 w-72 rounded-full bg-white/15 blur-3xl motion-safe:animate-pulse" />
              <div aria-hidden className="absolute -bottom-24 -right-16 h-80 w-80 rounded-full bg-black/15 blur-3xl" />
              <Rocket aria-hidden className="relative mx-auto h-10 w-10 motion-safe:animate-bounce" />
              <h2 id="dev-cta-title" className="relative mx-auto mt-5 max-w-2xl text-3xl font-semibold leading-tight sm:text-5xl">
                Got an idea? Get a free estimate in 24 hours.
              </h2>
              <p className="relative mx-auto mt-4 max-w-xl text-accent-fg/85 sm:text-lg">
                Tell us what you want to build. We&apos;ll reply with scope, timeline and a fixed price. No strings attached.
              </p>
              <div className="relative mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
                <Magnetic>
                  <ButtonLink href="/contact" size="lg" className="w-full bg-white text-black hover:bg-white/90 sm:w-auto">
                    Start your project <ArrowRight className="h-4 w-4" aria-hidden />
                  </ButtonLink>
                </Magnetic>
                {wa && (
                  <Magnetic>
                    <ButtonLink href={wa} size="lg" variant="secondary" className="w-full border-white/40 bg-transparent text-accent-fg hover:bg-white/10 sm:w-auto">
                      <MessageCircle className="h-4 w-4" aria-hidden /> Chat on WhatsApp
                    </ButtonLink>
                  </Magnetic>
                )}
              </div>
            </div>
          </Reveal>
        </Container>
      </section>

      <DevGuide />
    </>
  );
}
