import { AdsenseScript } from "@/components/ads/adsense";

/**
 * Ads live on the blog only: service pages stay clean and fast for clients,
 * while article traffic earns. (Auto ads, if switched on in AdSense, also stay here.)
 */
export default function BlogLayout({ children }: LayoutProps<"/blog">) {
  return (
    <>
      {children}
      <AdsenseScript />
    </>
  );
}
