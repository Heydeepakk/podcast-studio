import type { Metadata } from "next";
import { Rss } from "lucide-react";
import { getPublishedPosts } from "@/lib/data";
import { getSettings } from "@/lib/settings";
import { siteConfig } from "@/config/site";
import { Container } from "@/components/ui/container";
import { SplitHeading } from "@/components/motion/split-heading";
import { Reveal } from "@/components/motion/reveal";
import { BlogIndex } from "@/components/blog/blog-index";
import { PostCard, type PostCardData } from "@/components/blog/post-card";
import { AdSlot } from "@/components/ads/adsense";
import { FaqSection } from "@/components/home/faq-section";

export const metadata: Metadata = {
  title: "Blog: Podcasting, Influencer Marketing, Video Editing & App Development",
  description:
    "Practical, no-fluff guides on booking podcast guests and influencers, creator rates, editing reels and Shorts that go viral, and what it really costs to build an app.",
  alternates: {
    canonical: "/blog",
    languages: { en: "/blog", "x-default": "/blog" },
    types: { "application/rss+xml": [{ url: "/blog/rss.xml", title: "Blog RSS feed" }] },
  },
  openGraph: { type: "website", url: "/blog" },
};

export default async function BlogPage() {
  const [posts, settings] = await Promise.all([getPublishedPosts(), getSettings()]);
  const { name, pageHeadings } = settings;
  const h = pageHeadings.blog ?? {};
  const cards = posts.map((p) => ({
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    coverUrl: p.coverUrl,
    coverAlt: p.coverAlt,
    category: p.category,
    readMinutes: p.readMinutes,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    tags: p.tags,
  }));
  const lead: PostCardData | undefined = cards.find((_, i) => posts[i].featured) ?? cards[0];
  const rest = cards.filter((c) => c.slug !== lead?.slug);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: `${name} Blog`,
    url: `${siteConfig.url}/blog`,
    publisher: { "@type": "Organization", name, url: siteConfig.url },
    blogPost: posts.slice(0, 20).map((p) => ({
      "@type": "BlogPosting",
      headline: p.title,
      url: `${siteConfig.url}/blog/${p.slug}`,
      datePublished: p.publishedAt?.toISOString(),
      image: p.coverUrl ?? undefined,
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <section className="relative overflow-hidden pt-36 pb-16 sm:pt-44">
        <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 -z-10 h-[600px] w-[900px] -translate-x-1/2 rounded-full bg-accent/15 blur-[140px]" />
        <Container>
          <SplitHeading
            as="h1"
            onLoad
            eyebrow={h.eyebrow || "The journal"}
            className="font-display text-[clamp(2.5rem,7vw,6rem)] font-semibold leading-[0.95] tracking-tight"
            lede={
              h.lede ? (
                <>{h.lede}{" "}
                  <a href="/blog/rss.xml" className="inline-flex items-center gap-1 whitespace-nowrap text-accent hover:underline">
                    <Rss className="h-4 w-4" aria-hidden /> RSS
                  </a>
                </>
              ) : (
                <>
                  Playbooks on influencer &amp; celebrity marketing, creator pricing, scroll-stopping video and building digital products.{" "}
                  <a href="/blog/rss.xml" className="inline-flex items-center gap-1 whitespace-nowrap text-accent hover:underline">
                    <Rss className="h-4 w-4" aria-hidden /> RSS
                  </a>
                </>
              )
            }
          >
            {h.title || "Ideas that travel."}
          </SplitHeading>
        </Container>
      </section>

      <Container className="pb-24 sm:pb-32">
        {cards.length === 0 ? (
          <div className="rounded-[var(--radius-card)] border border-dashed border-border p-16 text-center text-fg-muted">
            The first articles are on their way. Check back soon.
          </div>
        ) : (
          <>
            {lead && (
              <Reveal>
                <PostCard p={lead} large priority />
              </Reveal>
            )}
            <AdSlot slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_DISPLAY} className="my-12" />
            {rest.length > 0 && (
              <div className="mt-16">
                <BlogIndex posts={rest} />
              </div>
            )}
            {rest.length > 3 && <AdSlot slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_DISPLAY} className="mt-16" />}
          </>
        )}
      </Container>

      <FaqSection page="blog" />
    </>
  );
}
