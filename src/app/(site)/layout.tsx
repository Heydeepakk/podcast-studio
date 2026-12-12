import { SmoothScroll } from "@/components/providers/smooth-scroll";
import { CustomCursor } from "@/components/motion/custom-cursor";
import { IntroCurtain } from "@/components/motion/intro-curtain";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { WhatsappButton } from "@/components/layout/whatsapp-button";
import { BackToTop } from "@/components/layout/back-to-top";
import { SettingsProvider } from "@/components/providers/settings-provider";
import { getSettings } from "@/lib/settings";
import { AdsenseScript } from "@/components/ads/adsense";
import { GoogleTagManager } from "@next/third-parties/google";
import { GTM_ID } from "@/config/site";

/** Public website chrome (the admin panel has its own layout). */
export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const settings = await getSettings();
  return (
    <SettingsProvider value={settings}>
      <AdsenseScript />
      {GTM_ID && <GoogleTagManager gtmId={GTM_ID} />}
      <a
        href="#main"
        className="sr-only z-[200] rounded-full bg-accent px-4 py-2 text-accent-fg focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <IntroCurtain />
      <SmoothScroll />
      <CustomCursor />
      <Navbar />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <Footer />
      <BackToTop />
      <WhatsappButton />
    </SettingsProvider>
  );
}
