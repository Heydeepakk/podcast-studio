"use client";

import Script from "next/script";
import { useEffect, useRef } from "react";

import { ADSENSE_CLIENT } from "@/config/site";

export { ADSENSE_CLIENT };

/** Loads the AdSense library once (site layout). Renders nothing when AdSense isn't configured. */
export function AdsenseScript() {
  if (!ADSENSE_CLIENT) return null;
  return (
    <Script
      id="adsense"
      async
      strategy="afterInteractive"
      crossOrigin="anonymous"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
    />
  );
}

/**
 * One responsive ad unit. `slot` is the ad unit id from AdSense → Ads → By ad unit.
 * Space is reserved (min-height) so the article doesn't jump when the ad loads.
 */
export function AdSlot({ slot, format = "auto", className }: { slot?: string; format?: "auto" | "fluid"; className?: string }) {
  const ref = useRef<HTMLModElement>(null);

  useEffect(() => {
    if (!ADSENSE_CLIENT || !slot || !ref.current || ref.current.dataset.adsbygoogleStatus) return;
    try {
      ((window as unknown as { adsbygoogle: unknown[] }).adsbygoogle ||= []).push({});
    } catch {}
  }, [slot]);

  if (!ADSENSE_CLIENT || !slot) return null;
  return (
    <aside aria-label="Advertisement" className={className}>
      <p className="mb-1 text-center text-[0.65rem] uppercase tracking-[0.2em] text-fg-muted">Advertisement</p>
      <ins
        ref={ref}
        className="adsbygoogle block min-h-[100px]"
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={slot}
        data-ad-format={format === "fluid" ? "fluid" : "auto"}
        data-ad-layout={format === "fluid" ? "in-article" : undefined}
        data-full-width-responsive="true"
      />
    </aside>
  );
}
