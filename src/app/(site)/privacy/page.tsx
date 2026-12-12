import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { siteConfig, teamContacts } from "@/config/site";
import { LegalPage } from "@/components/shared/legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How we collect, use and protect your information, including cookies, analytics and advertising on our blog.",
  alternates: { canonical: "/privacy" },
};

export default async function PrivacyPage() {
  const { name } = await getSettings();
  const support = teamContacts.support.email;
  const body = `
${name} ("we", "us") runs ${siteConfig.domain}. This policy explains what information we collect, why, and the choices you have.

## What we collect

- **Details you send us.** When you fill in a contact, booking or "request a creator" form, we store what you enter: your name, email, phone number, company and message.
- **Account details.** If you create an account to manage bookings, we store your name, email and a securely hashed password.
- **Usage data.** Like most websites, we collect basic technical information such as your browser, device, pages viewed and approximate location (from your IP address), through Google Analytics.

## How we use it

- To reply to you, arrange bookings and keep you updated by email.
- To reach out to creators you asked us to contact, sharing only what is needed for your request.
- To understand which pages are useful and improve the website.
- To keep the site secure and prevent spam and abuse.

We do **not** sell your personal information.

## Cookies, analytics and advertising

We use cookies and similar technologies:

- **Essential cookies** keep you signed in and remember preferences such as light or dark mode.
- **Analytics cookies** (Google Analytics) help us understand how visitors use the site. Google's practices are described at [policies.google.com/technologies/partner-sites](https://policies.google.com/technologies/partner-sites).
- **Advertising cookies.** Our blog shows ads served by **Google AdSense**. Third-party vendors, including Google, use cookies to serve ads based on your previous visits to this and other websites. Google's use of advertising cookies enables it and its partners to serve ads based on your visits to our site and/or other sites on the internet.

You can opt out of personalised advertising at [Google Ads Settings](https://adssettings.google.com), or opt out of some third-party vendors' use of cookies at [aboutads.info](https://www.aboutads.info/choices/). You can also block or delete cookies in your browser settings. Visitors in the EEA, UK and Switzerland are asked for consent before personalised ads are shown.

## Sharing

We share information only with services that help us run the site (hosting, database, email delivery, image hosting, analytics and advertising), with creators or their managers when you ask us to contact them, or when the law requires it.

## How long we keep it

We keep enquiries and bookings for as long as needed to serve you and meet legal or accounting obligations, then delete them.

## Your rights

You can ask us to see, correct or delete the personal information we hold about you. Email **[${support}](mailto:${support})** and we will respond within 30 days.

## Children

Our services are not directed at children under 13, and we do not knowingly collect their information.

## Changes

We may update this policy. The date at the top shows the latest version.

## Contact

Questions about privacy? Write to [${support}](mailto:${support}).
`;
  return <LegalPage eyebrow="Legal" title="Privacy Policy" updated="12 December 2026" body={body} />;
}
