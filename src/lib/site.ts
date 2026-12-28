/** Public business details. Everything customer-facing reads from here. */
export const site = {
  name: "Jain Road Carriers",
  short: "JRC",
  tagline: "Moving Industry by Road. Storing Value with Trust.",
  email: "jainroadcarriers2026@gmail.com",
  phoneDisplay: "+91 91366 04354",
  phoneE164: "+919136604354",
  waNumber: "919136604354",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  /** Set to true once JRC has approved the wording on /privacy. Removes the draft notice. */
  privacyApproved: false,
  /** Closed leads are deleted after this many days. Stated on /privacy and enforced by the server. */
  retentionDays: 730,
} as const;

export const trust = [
  { value: "25+ years", label: "Trust & experience" },
  { value: "2,000+ network", label: "Transporters & trucks" },
  { value: "1,00,000 sq. ft.", label: "Warehouse space" },
  { value: "6+ industries", label: "Sector expertise" },
] as const;

export const waLink = (message?: string) =>
  `https://wa.me/${site.waNumber}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
