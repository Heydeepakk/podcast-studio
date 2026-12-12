/** /ads.txt: authorises Google AdSense to sell ads on this domain (required to avoid revenue loss). */
import { ADSENSE_CLIENT } from "@/config/site";

export function GET() {
  const client = ADSENSE_CLIENT;
  const body = client ? `google.com, ${client.replace(/^ca-/, "")}, DIRECT, f08c47fec0942fa0\n` : "# AdSense not configured\n";
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" } });
}
