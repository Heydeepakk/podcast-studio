import "server-only";
import { teamContacts, type TeamKey } from "@/config/site";
import { getNotifyEmails, getSettings } from "@/lib/settings";
import { mailBrand, parseEmails } from "@/lib/mail";

/** The department's address plus the admin's notification list (deduped). */
export async function teamInbox(key: TeamKey) {
  const notify = parseEmails(await getNotifyEmails());
  return Array.from(new Set([teamContacts[key].email, ...notify]));
}

/** Brand details for emails, from the admin's settings. */
export async function brandForMail() {
  return mailBrand(await getSettings());
}

/** Which department handles an enquiry. */
export function teamForEnquiry(type: string, serviceCategory?: string | null): TeamKey {
  if (type === "talent") return "talent";
  if (type === "service") return serviceCategory === "talent" ? "talent" : serviceCategory ? "studio" : "support";
  return "support";
}
