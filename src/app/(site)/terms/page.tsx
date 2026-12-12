import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { siteConfig, teamContacts } from "@/config/site";
import { LegalPage } from "@/components/shared/legal-page";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: "The terms for using our website, booking creators, and our development and video-editing services.",
  alternates: { canonical: "/terms" },
};

export default async function TermsPage() {
  const { name } = await getSettings();
  const support = teamContacts.support.email;
  const body = `
By using ${siteConfig.domain} you agree to these terms. If you don't agree, please don't use the site.

## Our services

${name} connects brands and podcasts with hosts, guests, influencers and creators, and provides software development and video-editing services. Specific work is agreed in a written quote or contract, which takes priority over these terms.

## Bookings and creator requests

- A booking request is not confirmed until we confirm it in writing.
- When you request a creator who isn't on our roster, we will try to reach them, but we can't guarantee they will reply or agree.
- Creator availability, fees and conditions are set by the creator or their management.

## Your content

You keep ownership of the footage, brand assets and material you send us. You give us permission to use it only to deliver the work you asked for. Make sure you have the rights to anything you send.

## Website content

Text, design and media on this site belong to ${name} or are used with permission. Creator names and images are shown with their consent. Blog articles are for general information and are not professional, legal or financial advice.

## Acceptable use

Don't misuse the site: no spam, scraping, attempts to break security, or submitting false information.

## Liability

We work hard to keep information accurate, but the site is provided "as is". To the extent the law allows, we're not liable for indirect losses arising from using the site.

## Changes

We may update these terms. Continued use of the site means you accept the latest version.

## Contact

Questions? Email [${support}](mailto:${support}).
`;
  return <LegalPage eyebrow="Legal" title="Terms of Use" updated="12 December 2026" body={body} />;
}
