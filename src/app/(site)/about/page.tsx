import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { teamContacts } from "@/config/site";
import { LegalPage } from "@/components/shared/legal-page";

export const metadata: Metadata = {
  title: "About Us: Podcast Talent, Video Editing & App Development",
  description:
    "Who we are and what we do: we book podcast hosts, guests and influencers, edit podcasts, reels and YouTube videos, and build web and mobile apps.",
  alternates: { canonical: "/about" },
};

export default async function AboutPage() {
  const { name, city } = await getSettings();
  const t = teamContacts;
  const body = `
${name} is a small, senior team${city ? ` based in ${city}` : ""} that helps brands, founders and podcasters do three things well.

## 1. Put the right face on your show or campaign

We book podcast hosts, celebrity guests, influencers and creators for podcasts, brand promotions, launches and events. Every profile on our [talent roster](/talent) is listed with the talent's consent. Can't find who you want? [Request any creator](/request-creator) and our PR team will reach out for you.

## 2. Edit content people actually finish watching

Full podcast episodes, reels, YouTube Shorts and long-form YouTube videos, edited for retention: tight cuts, captions, sound and hooks. See the [showreel](/editing).

## 3. Build the software behind your business

Websites, web apps, mobile apps and AI tools, scoped clearly and shipped fast. See [what we build](/development).

## How we work

- **Clear quotes.** You know the scope and price before work starts.
- **One point of contact.** A named person handles your request from start to finish.
- **Fast replies.** We answer every enquiry within 24 hours on working days.

## Talk to the right person

| For | Email |
| --- | --- |
| ${t.talent.label} | [${t.talent.email}](mailto:${t.talent.email}) |
| ${t.studio.label} | [${t.studio.email}](mailto:${t.studio.email}) |
| ${t.support.label} | [${t.support.email}](mailto:${t.support.email}) |

Or use the [contact form](/contact) and we'll route it for you.
`;
  return <LegalPage eyebrow={`About ${name}`} title="Creators, content and code. Under one roof." body={body} />;
}
