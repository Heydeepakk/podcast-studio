import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import Script from "next/script";
import { GoogleAnalytics } from "@next/third-parties/google";
import "./globals.css";
import { ADSENSE_CLIENT, siteConfig } from "@/config/site";
import { getSettings } from "@/lib/settings";
import { ThemeProvider } from "@/components/providers/theme-provider";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
const body = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const { name, tagline } = await getSettings();
  const description = tagline || siteConfig.description;
  return {
    metadataBase: new URL(siteConfig.url),
    title: {
      default: `${name} | Podcast Hosts & Creators, Video Editing & App Development`,
      template: `%s | ${name}`,
    },
    description,
    applicationName: name,
    keywords: [
      "podcast host booking",
      "celebrity podcast guests",
      "book influencers for podcast",
      "hire influencers India",
      "influencer marketing agency India",
      "celebrity brand promotions",
      "podcast video editing",
      "reels and YouTube Shorts editing",
      "YouTube video editing services",
      "web and mobile app development India",
      "custom software development",
      name,
      siteConfig.domain,
    ],
    authors: [{ name }],
    creator: name,
    publisher: name,
    openGraph: {
      type: "website",
      locale: siteConfig.locale,
      siteName: name,
      url: "/",
      title: `${name} | Podcast Hosts & Creators, Video Editing & App Development`,
      description,
      images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: name }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${name} | Podcast Hosts & Creators, Video Editing & App Development`,
      description,
      images: ["/opengraph-image"],
    },
    alternates: { canonical: "/" },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
    verification: {
      google: process.env.NEXT_PUBLIC_GSC_VERIFICATION || undefined,
      ...(process.env.NEXT_PUBLIC_BING_VERIFICATION && { other: { "msvalidate.01": process.env.NEXT_PUBLIC_BING_VERIFICATION } }),
    },
    // Lets AdSense verify the site on every page, even though ads only load on the blog.
    other: { "google-adsense-account": ADSENSE_CLIENT },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0c" },
    { media: "(prefers-color-scheme: light)", color: "#f7f5f2" },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { name, email, phone, city, instagram, youtube, linkedin, x, facebook } = await getSettings();

  // WebSite + Organization: tells Google the site name ("Webond") to show in results
  // and ties the brand to its logo and social profiles.
  const home = `${siteConfig.url}/`;
  const orgSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${home}#website`,
        name,
        alternateName: [siteConfig.domain, `www.${siteConfig.domain}`],
        url: home,
        inLanguage: "en-IN",
        publisher: { "@id": `${home}#organization` },
      },
      {
        "@type": "Organization",
        "@id": `${home}#organization`,
        name,
        url: home,
        logo: `${siteConfig.url}/opengraph-image`,
        ...(email && { email }),
        ...(phone && { telephone: phone }),
        ...(city && { address: { "@type": "PostalAddress", addressLocality: city, addressCountry: "IN" } }),
        sameAs: [instagram, youtube, linkedin, x, facebook].filter(Boolean),
      },
    ],
  };

  return (
    <html lang="en-IN" className={`${display.variable} ${body.variable} antialiased`} suppressHydrationWarning>
      <head>
        <Script
          id="init-classes"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html:
              "(function(){var d=document.documentElement;d.classList.add('js');try{if(!sessionStorage.getItem('intro-seen')&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!/^\\/admin/.test(location.pathname)){d.classList.add('intro');setTimeout(function(){d.classList.remove('intro')},6000)}}catch(e){}})()",
          }}
        />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgSchema).replace(/</g, "\\u003c") }} />
      </head>
      <body className="flex min-h-screen flex-col">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
      {process.env.NEXT_PUBLIC_GA4_ID && <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA4_ID} />}
    </html>
  );
}
