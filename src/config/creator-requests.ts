/** "Request a creator": what the visitor wants them for, and how far along we are. */

export const CREATOR_PURPOSES = {
  "podcast-guest": "Guest on my podcast",
  "podcast-host": "Host / anchor my podcast",
  brand: "Brand promotion or collab",
  event: "Event or appearance",
  other: "Something else",
} as const;
export type CreatorPurpose = keyof typeof CREATOR_PURPOSES;

export const CREATOR_STATUSES = ["new", "reaching-out", "interested", "booked", "unavailable"] as const;
export type CreatorStatus = (typeof CREATOR_STATUSES)[number];

export const CREATOR_STATUS_LABEL: Record<CreatorStatus, string> = {
  new: "New",
  "reaching-out": "Reaching out",
  interested: "Creator interested",
  booked: "Booked",
  unavailable: "Not available",
};
