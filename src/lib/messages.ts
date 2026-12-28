/** Customer-facing WhatsApp copy from the specification (section 03). */

export type Values = Record<string, unknown>;
const s = (v: unknown) => (Array.isArray(v) ? v.join(", ") : v === undefined || v === null ? "" : String(v)).trim();
const qty = (n: unknown, unit: unknown) => (s(n) ? `${s(n)} ${s(unit)}`.trim() : "");
const rows = (list: [string, string][]) => list.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join("\n");

const hazard = (v: Values) => (v.hazardous ? "Cargo declared hazardous or unusual; please contact me about safe handling and the SDS." : "");

export function logisticsMessage(v: Values) {
  return [
    "Hello JRC Team,",
    "I would like to request a quotation for road transportation.",
    rows([
      ["Name", s(v.name)],
      ["Company", s(v.company)],
      ["Pickup Location", s(v.origin)],
      ["Delivery Location", s(v.destination)],
      ["Material", s(v.material)],
      ["Total Weight", qty(v.weight, v.weight_unit) + (s(v.weight) && v.weight_estimate ? " (estimate)" : "")],
      ["Vehicle Requirement", s(v.vehicle)],
      ["Expected Pickup Date", s(v.pickup_date)],
      ["Shipment Frequency", s(v.frequency)],
      ["Additional Requirements", [s(v.remarks), hazard(v)].filter(Boolean).join(" ")],
    ]),
    "Kindly share your best commercial offer.",
    "Thank you.",
  ].filter(Boolean).join("\n\n");
}

export function warehousingMessage(v: Values) {
  const route = v.transport === "Yes"
    ? rows([
        ["Transport From", s(v.transport_origin)],
        ["Transport To", s(v.transport_destination)],
        ["Expected Tonnage", qty(v.transport_tonnage, "MT")],
        ["Transport Frequency", s(v.transport_frequency)],
      ])
    : "";
  return [
    "Hello JRC Team,",
    "I am interested in your warehousing and storage services.",
    [rows([
      ["Name", s(v.name)],
      ["Company", s(v.company)],
      ["Preferred Warehouse Location", s(v.location)],
      ["Required Space", v.space_assistance ? "Need assistance" : qty(v.space, v.space_unit)],
      ["Material", s(v.material)],
      ["Approximate Inventory", qty(v.inventory, v.inventory_unit)],
      ["Storage Duration", s(v.duration)],
      ["Expected Start Date", s(v.start_date)],
      ["Storage Type", s(v.storage_type)],
      ["Material Handling Requirements", s(v.handling)],
      ["Transportation Required", s(v.transport)],
    ]), route, rows([["Additional Requirements", [s(v.remarks), hazard(v)].filter(Boolean).join(" ")]])]
      .filter(Boolean).join("\n"),
    "Kindly share your best commercial proposal and warehouse availability.",
    "Thank you.",
  ].filter(Boolean).join("\n\n");
}

export const MENU = [
  "Get Logistics Quote",
  "Get Warehousing Quote",
  "Track My Shipment",
  "Schedule Warehouse Visit",
  "Become a Transport Partner",
  "Speak to Our Team",
] as const;

const WELCOME_HEAD = `👋 Welcome to *Jain Road Carriers (JRC)*!

25+ Years of Trust & Experience
2,000+ Transporters & Trucks Network
1,00,000 Sq. Ft. Warehouse Space

How may we assist you today?`;
const WELCOME_TAIL = `Please select your requirement.

*Moving Industry by Road. Storing Value with Trust.*`;

export const WELCOME_TEXT = `${WELCOME_HEAD}\n\n${MENU.map((m, i) => `${i + 1}\uFE0F\u20E3 ${m}`).join("\n")}\n\n${WELCOME_TAIL}`;
export const WELCOME_LIST_BODY = `${WELCOME_HEAD}\n\n${WELCOME_TAIL}`;

export const ACK = (reference: string) =>
  `Thank you for sharing your requirements with JRC. Your enquiry reference is ${reference}. Our team will review the details and contact you. To return to the main menu, type MENU.`;
