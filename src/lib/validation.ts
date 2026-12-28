import { z } from "zod";
import {
  CONTACT_METHODS, DURATIONS, FREQUENCIES, HANDLING, INVENTORY_UNITS, SPACE_UNITS,
  STORAGE_TYPES, TRANSPORT, VEHICLES, WEIGHT_UNITS,
} from "./options";

/** Shared by the browser forms, the API routes and the WhatsApp bot. The server result is authoritative. */

// Control and bidirectional-override characters have no place in an enquiry; newlines survive only in remarks.
const strip = (s: string) =>
  s.replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "").trim();
const line = (s: string) => strip(s.replace(/[\r\n\t]+/g, " ")).replace(/ {2,}/g, " ");

const str = z.string({ error: "Enter a valid value." }).max(2000, "This is too long.");
const text = (message: string, max = 120) =>
  z.string({ error: message }).max(2000, "This is too long.").transform(line)
    .pipe(z.string().min(2, message).max(max, `Keep this under ${max} characters.`));
const optText = (max = 120) =>
  str.default("").transform(line).pipe(z.string().max(max, `Keep this under ${max} characters.`));

export const PHONE_ERROR = "Enter a valid 10-digit mobile number.";
export const normalisePhone = (raw: string) => {
  const d = raw.replace(/[\s().-]/g, "");
  return d.replace(/^(?:\+91|0091|91(?=\d{10}$)|0(?=\d{10}$))/, "");
};

const PIN_ERROR = "Enter a valid 6-digit PIN code.";
/** Free text is fine. Anything typed as a number must be a real-looking Indian PIN. */
export const pinOk = (v: string) => {
  const compact = v.replace(/(\d)\s(?=\d)/g, "$1");
  if (/^\d+$/.test(compact)) return /^[1-9]\d{5}$/.test(compact);
  return (compact.match(/\d{5,}/g) ?? []).every((n) => /^[1-9]\d{5}$/.test(n));
};

const amount = (message: string) =>
  z.union([z.string(), z.number()], { error: message })
    .transform((v) => String(v).replace(/,/g, "").trim())
    .refine((v) => /^\d{1,9}(\.\d{1,3})?$/.test(v) && Number(v) > 0, message)
    .transform(Number);

const optAmount = (message: string) =>
  z.union([z.literal("").transform(() => undefined), amount(message)]).optional();

export const todayIST = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);

const DATE_ERROR = "Choose ASAP or a date from today onwards.";
export const dateOk = (v: string) => {
  if (v === "" || v === "ASAP") return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v) && v >= todayIST() && v < "2100";
};

const oneOf = (list: readonly string[], message = "Choose an option from the list.") =>
  str.default("").transform(line)
    .refine((v) => v === "" || list.includes(v) || (list.includes("Other") && /^Other: .{1,80}$/.test(v)), message);

export const field = {
  name: text("Enter your full name.", 80),
  company: optText(120),
  phone: z.string({ error: PHONE_ERROR }).max(40, PHONE_ERROR).transform(normalisePhone)
    .refine((v) => /^[6-9]\d{9}$/.test(v), PHONE_ERROR),
  email: str.default("").transform(line)
    .refine((v) => v === "" || (v.length <= 160 && z.email().safeParse(v).success), "Enter a valid email address, or leave this blank."),
  location: (message: string) => text(message).refine(pinOk, PIN_ERROR),
  optLocation: optText().refine((v) => v === "" || pinOk(v), PIN_ERROR),
  material: text("Tell us what the material is.", 160),
  weight: amount("Enter a positive weight and select KG or MT."),
  weightUnit: z.enum(WEIGHT_UNITS, { error: "Enter a positive weight and select KG or MT." }),
  vehicle: oneOf(VEHICLES),
  date: str.default("").transform(line).refine(dateOk, DATE_ERROR),
  frequency: oneOf(FREQUENCIES),
  remarks: str.default("").transform(strip),
  duration: z.enum(DURATIONS, { error: "Select storage duration." }),
};

const flag = z.boolean().default(false);
const contact = {
  name: field.name,
  company: field.company,
  phone: field.phone,
  email: field.email,
  contact_method: oneOf(CONTACT_METHODS),
  remarks: field.remarks,
  hazardous: flag,
  consent: z.literal(true, { error: "Please confirm consent to submit." }),
  marketing_consent: flag,
};

export const logisticsSchema = z.object({
  ...contact,
  corporate_rfq: flag,
  origin: field.location("Enter the pickup location."),
  destination: field.location("Enter the delivery location."),
  material: field.material,
  weight: field.weight,
  weight_unit: field.weightUnit,
  weight_estimate: flag,
  vehicle: field.vehicle,
  pickup_date: field.date,
  frequency: field.frequency,
}).superRefine((v, ctx) => {
  if (v.corporate_rfq && !v.company)
    ctx.addIssue({ code: "custom", path: ["company"], message: "Enter your company name for a corporate RFQ." });
});

const SPACE_ERROR = "Enter the space you need and its unit, or choose Need assistance.";
export const warehousingSchema = z.object({
  ...contact,
  location: field.location("Enter your preferred warehouse location."),
  space_assistance: flag,
  space: optAmount(SPACE_ERROR),
  space_unit: oneOf(SPACE_UNITS),
  material: field.material,
  inventory: optAmount("Enter a positive quantity, or leave this blank."),
  inventory_unit: oneOf(INVENTORY_UNITS),
  duration: field.duration,
  start_date: field.date,
  storage_type: oneOf(STORAGE_TYPES),
  handling: z.array(oneOf(HANDLING)).max(HANDLING.length).default([]),
  transport: oneOf(TRANSPORT),
  transport_origin: field.optLocation,
  transport_destination: field.optLocation,
  transport_tonnage: optAmount("Enter a positive tonnage, or leave this blank."),
  transport_frequency: field.frequency,
}).superRefine((v, ctx) => {
  if (!v.space_assistance && (v.space === undefined || !v.space_unit))
    ctx.addIssue({ code: "custom", path: ["space"], message: SPACE_ERROR });
  if (v.inventory !== undefined && !v.inventory_unit)
    ctx.addIssue({ code: "custom", path: ["inventory"], message: "Select a unit for the inventory quantity." });
}).transform((v) => ({
  ...v,
  // Values hidden by a later choice must not reach the record.
  ...(v.space_assistance ? { space: undefined, space_unit: "" } : {}),
  ...(v.inventory === undefined ? { inventory_unit: "" } : {}),
  ...(v.transport !== "Yes"
    ? { transport_origin: "", transport_destination: "", transport_tonnage: undefined, transport_frequency: "" }
    : {}),
}));

export type LogisticsEnquiry = z.output<typeof logisticsSchema>;
export type WarehousingEnquiry = z.output<typeof warehousingSchema>;

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    let key = String(issue.path[0] ?? "form");
    if (key === "weight_unit") key = "weight"; // one control, one message
    out[key] ??= issue.message;
  }
  return out;
}
