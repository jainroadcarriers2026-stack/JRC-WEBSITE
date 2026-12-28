import { TYPES, type Enquiry } from "./enquiries";

export const ist = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)) + " IST";

const label = (key: string) => key.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const show = (v: unknown) =>
  v === true ? "Yes" : v === false ? "No" : Array.isArray(v) ? v.join(", ") : v === undefined || v === null ? "" : String(v);

/** Every stored value, ready for the notification email and the admin screen. Blank optional fields say so. */
export function enquiryRows(e: Enquiry): [string, string][] {
  const fields = JSON.parse(e.fields) as Record<string, unknown>;
  return [
    ["Reference", e.reference],
    ["Type", TYPES[e.type].label],
    ["Assigned to", e.team],
    ["Name", e.name],
    ["Company", e.company || "Not specified"],
    ["Phone", `+91 ${e.phone}`.replace("+91 +", "+")],
    ["Email", e.email || "Not specified"],
    ...Object.entries(fields).map(([k, v]): [string, string] => [label(k), show(v) || "Not specified"]),
    ["Contact consent", `Given ${ist(e.consent_at)}`],
    ["Marketing consent", e.marketing_consent ? "Yes" : "No"],
    ["Received", ist(e.created_at)],
    ["Source", e.source],
  ];
}

const esc = (v: string) =>
  v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function enquiryEmail(e: Enquiry) {
  const list = enquiryRows(e);
  return {
    subject: `[${TYPES[e.type].prefix}] New enquiry - ${e.reference}`,
    text: list.map(([k, v]) => `${k}: ${v}`).join("\n"),
    html: `<div style="font:15px/1.5 Arial,sans-serif;color:#0b1f3a"><h2 style="margin:0 0 12px">${esc(TYPES[e.type].label)}: ${esc(e.reference)}</h2><table cellpadding="8" style="border-collapse:collapse">${list
      .map(([k, v]) => `<tr><td style="border-bottom:1px solid #dde3ec;vertical-align:top;color:#4a5b73">${esc(k)}</td><td style="border-bottom:1px solid #dde3ec">${esc(v).replace(/\n/g, "<br>")}</td></tr>`)
      .join("")}</table></div>`,
  };
}
