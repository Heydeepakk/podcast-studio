import { ImageResponse } from "next/og";
import { siteConfig } from "@/config/site";

export const alt = "Webond";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          background: "linear-gradient(135deg, #0a0a0c 0%, #1a0a06 50%, #0a0a0c 100%)",
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          justifyContent: "flex-end",
          padding: "72px 80px",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0, left: 0, right: 0, bottom: 0,
            background: "radial-gradient(60% 60% at 70% 30%, rgba(255,90,54,0.25), transparent 70%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
            backgroundSize: "80px 80px",
          }}
        />
        <div style={{ width: 64, height: 4, background: "#ff5a36", borderRadius: 2, marginBottom: 32 }} />
        <div style={{ fontSize: 80, fontWeight: 700, color: "#ffffff", lineHeight: 1, letterSpacing: "-2px" }}>
          Webond
        </div>
        <div style={{ fontSize: 28, color: "rgba(255,255,255,0.6)", marginTop: 20, maxWidth: 800, lineHeight: 1.4 }}>
          {siteConfig.description}
        </div>
        <div style={{ fontSize: 18, color: "#ff5a36", marginTop: 40, letterSpacing: "0.05em" }}>
          {siteConfig.url.replace("https://", "")}
        </div>
      </div>
    ),
    { ...size },
  );
}
