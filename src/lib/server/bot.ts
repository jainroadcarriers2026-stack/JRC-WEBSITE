import type { z } from "zod";
import { ACK, WELCOME_TEXT } from "@/lib/messages";
import { DURATIONS, FREQUENCIES, HANDLING, looksDefence, looksHazardous, TRANSPORT, VEHICLES } from "@/lib/options";
import { dateOk, field } from "@/lib/validation";
import type { EnquiryType } from "./enquiries";

/**
 * The WhatsApp conversation as a pure function: (state, input) -> (state, replies, effects).
 * No I/O here, so every branch is unit-tested and the storage layer decides when a lead exists.
 */
export interface BotState {
  flow?: EnquiryType;
  step: number;
  answers: Record<string, string>;
  phase: "menu" | "asking" | "confirm" | "edit";
  /** Set while re-asking a single question chosen from the summary. */
  editing?: boolean;
  misses: number;
  /** Unfinished answers kept when the customer asks for a person mid-flow. */
  context?: string;
}
export interface Reply { text: string; interactive?: "menu" | "confirm" }
export interface BotResult {
  state: BotState;
  replies: Reply[];
  submit?: { type: EnquiryType; answers: Record<string, string>; context?: string };
  needsAgent?: boolean;
}

export const newState = (): BotState => ({ step: 0, answers: {}, phase: "menu", misses: 0 });

type Check = (raw: string) => { value: string } | { error: string };
interface Question { key: string; label: string; ask: string; optional?: boolean; check: Check }

const viaSchema = (schema: z.ZodType): Check => (raw) => {
  const r = schema.safeParse(raw);
  return r.success ? { value: String(r.data) } : { error: r.error.issues[0].message };
};
const free = (message: string, max = 300): Check => (raw) => {
  const v = raw.replace(/\s+/g, " ").trim();
  return v.length < 2 ? { error: message } : { value: v.slice(0, max) };
};
const choice = (options: readonly string[]): Check => (raw) => {
  const n = Number(raw);
  if (/^\d{1,2}$/.test(raw) && options[n - 1]) return { value: options[n - 1] };
  const hit = options.find((o) => o.toLowerCase() === raw.toLowerCase());
  if (hit) return { value: hit };
  return options.includes("Other") && raw.length > 2 && !/^\d+$/.test(raw)
    ? { value: `Other: ${raw.slice(0, 80)}` }
    : { error: `Please reply with a number from 1 to ${options.length}.` };
};
const quantity = (units: Record<string, string>, message: string, assist = false): Check => (raw) => {
  if (assist && /assist|not sure|help/i.test(raw)) return { value: "Need assistance" };
  const m = raw.replace(/,/g, "").toLowerCase().match(/^(?:approx\.?|about|around|~)?\s*(\d{1,9}(?:\.\d{1,3})?)\s*([a-z. ]+)$/);
  const unit = m && units[m[2].replace(/[. ]/g, "")];
  return m && unit && Number(m[1]) > 0 ? { value: `${Number(m[1])} ${unit}` } : { error: message };
};
const WEIGHT = { kg: "KG", kgs: "KG", kilogram: "KG", kilograms: "KG", mt: "MT", ton: "MT", tons: "MT", tonne: "MT", tonnes: "MT" };
const PALLET = { pallet: "pallets", pallets: "pallets" };
const date: Check = (raw) => {
  if (/^asap$/i.test(raw)) return { value: "ASAP" };
  const m = raw.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  const iso = m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : raw;
  return iso && dateOk(iso) ? { value: iso } : { error: "Please reply ASAP or a date from today onwards, as DD/MM/YYYY." };
};
const numbered = (options: readonly string[]) => options.map((o, i) => `${i + 1}. ${o}`).join("\n");

const name: Question = { key: "name", label: "Name", ask: "May I have your full name?", check: viaSchema(field.name) };
const company: Question = { key: "company", label: "Company", ask: "What is your company or organisation name?", optional: true, check: free("Enter your company name.", 120) };

export const FLOWS: Record<EnquiryType, Question[]> = {
  logistics: [
    name, company,
    { key: "origin", label: "Pickup", ask: "What is the pickup location? City, state or 6-digit PIN code.", check: viaSchema(field.location("Enter the pickup location.")) },
    { key: "destination", label: "Delivery", ask: "What is the delivery location? City, state or 6-digit PIN code.", check: viaSchema(field.location("Enter the delivery location.")) },
    { key: "material", label: "Material", ask: "What material are you moving? For example metals & steel, paper, paints or machinery.", check: viaSchema(field.material) },
    { key: "weight", label: "Weight", ask: "What is the approximate weight? Please include KG or MT, for example 12 MT.", check: quantity(WEIGHT, "Enter a positive weight with KG or MT, for example 12 MT.") },
    { key: "vehicle", label: "Vehicle", ask: `Which vehicle would you prefer?\n${numbered(VEHICLES)}`, optional: true, check: choice(VEHICLES) },
    { key: "pickup_date", label: "Pickup date", ask: "When do you need the pickup? Reply ASAP or a date as DD/MM/YYYY.", optional: true, check: date },
    { key: "frequency", label: "Frequency", ask: `How often will this shipment move?\n${numbered(FREQUENCIES)}`, optional: true, check: choice(FREQUENCIES) },
    { key: "remarks", label: "Additional requirements", ask: "Any other requirements, such as dimensions, packages, loading or special handling?", optional: true, check: free("Please describe the requirement.", 1000) },
  ],
  warehousing: [
    name, company,
    { key: "location", label: "Preferred location", ask: "Where do you need warehouse space? City, area, state or PIN code.", check: viaSchema(field.location("Enter your preferred warehouse location.")) },
    { key: "space", label: "Space", ask: "How much space do you need? Include sq ft, pallets or MT, for example 5000 sq ft. Reply NEED ASSISTANCE if you are not sure.", check: quantity({ sqft: "sq. ft.", squarefeet: "sq. ft.", sft: "sq. ft.", ...PALLET, mt: "MT", tons: "MT", tonnes: "MT" }, "Enter a positive number with sq ft, pallets or MT, or reply NEED ASSISTANCE.", true) },
    { key: "material", label: "Material", ask: "What material will be stored?", check: viaSchema(field.material) },
    { key: "duration", label: "Duration", ask: `How long do you need storage?\n${numbered(DURATIONS)}`, check: choice(DURATIONS) },
    { key: "inventory", label: "Inventory", ask: "What is the approximate inventory? Include KG, MT, pallets or units, for example 40 pallets.", optional: true, check: quantity({ ...WEIGHT, ...PALLET, unit: "units", units: "units" }, "Enter a positive quantity with KG, MT, pallets or units.") },
    { key: "start_date", label: "Start date", ask: "When would you like to start? Reply ASAP or a date as DD/MM/YYYY.", optional: true, check: date },
    { key: "handling", label: "Handling", ask: `What handling do you need?\n${numbered(HANDLING)}`, optional: true, check: choice(HANDLING) },
    { key: "transport", label: "Transport", ask: `Do you also need transport?\n${numbered(TRANSPORT)}`, optional: true, check: choice(TRANSPORT) },
  ],
  tracking: [
    { key: "lr_number", label: "LR / consignment number", ask: "Please share your LR or consignment number.", check: (raw) => (/^[a-z0-9][a-z0-9/ -]{2,29}$/i.test(raw) ? { value: raw.toUpperCase() } : { error: "Enter the LR or consignment number printed on your receipt." }) },
    { key: "name", label: "Name", ask: "For verification, what is the consignor or consignee name on this shipment? Our team checks this before sharing any details.", check: viaSchema(field.name) },
  ],
  visit: [
    name, company,
    { key: "location", label: "Preferred location", ask: "Which warehouse location would you like to visit?", check: viaSchema(field.location("Enter your preferred location.")) },
    { key: "visit_date", label: "Date", ask: "Which date suits you? Reply ASAP or a date as DD/MM/YYYY.", check: date },
    { key: "visit_time", label: "Time", ask: "What time would you prefer? For example 11 AM.", check: free("Enter a preferred time, for example 11 AM.", 40) },
  ],
  partner: [
    name, company,
    { key: "city", label: "City", ask: "Which city do you operate from?", check: viaSchema(field.location("Enter your city.")) },
    { key: "mobile", label: "Mobile", ask: "What is the best 10-digit mobile number for you?", check: viaSchema(field.phone) },
    { key: "vehicle_types", label: "Vehicle types", ask: "Which vehicle types do you have?", check: free("Tell us your vehicle types.") },
    { key: "fleet", label: "Fleet / network", ask: "Please share your fleet size or network details.", check: free("Tell us about your fleet or network.") },
    { key: "routes", label: "Routes", ask: "Which routes do you usually run?", check: free("Tell us your usual routes.") },
  ],
  callback: [
    { key: "requirement", label: "Requirement", ask: "Please tell us briefly what you need.", check: free("Please describe your requirement.", 1000) },
    { key: "callback_time", label: "Preferred callback time", ask: "When would you like us to call back?", check: free("Enter a preferred callback time.", 80) },
  ],
};
const ORDER: EnquiryType[] = ["logistics", "warehousing", "tracking", "visit", "partner", "callback"];

const prompt = (q: Question): Reply => ({ text: q.optional ? `${q.ask}\n\nType SKIP to leave this out.` : q.ask });
const menu = (lead?: string): BotResult => ({
  state: newState(),
  replies: [...(lead ? [{ text: lead }] : []), { text: WELCOME_TEXT, interactive: "menu" }],
});

function describe(flow: EnquiryType, answers: Record<string, string>, numberedList = false) {
  return FLOWS[flow].map((q, i) => `${numberedList ? `${i + 1}. ` : ""}${q.label}: ${answers[q.key] || "Not specified"}`).join("\n");
}

function summary(s: BotState): BotResult {
  const flow = s.flow!;
  const all = Object.values(s.answers).join(" ");
  const notes = [
    looksHazardous(all) && "Our team will arrange a safe follow-up about the material classification and SDS.",
    looksDefence(all) && "Please do not share classified defence details in this chat.",
  ].filter(Boolean);
  return {
    state: { ...s, phase: "confirm", editing: false, misses: 0 },
    replies: [
      { text: ["*Please check your details*", describe(flow, s.answers), ...notes].join("\n\n") },
      {
        text: `Reply CONFIRM to send this to JRC, EDIT to change something, or CANCEL.\n\nBy confirming, you consent to JRC contacting you about this enquiry. Privacy Policy: ${process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}/privacy`,
        interactive: "confirm",
      },
    ],
  };
}

function begin(flow: EnquiryType, context?: string): BotResult {
  return { state: { ...newState(), flow, phase: "asking", context }, replies: [prompt(FLOWS[flow][0])] };
}

function unknown(s: BotState, text: string, again: Reply[]): BotResult {
  const misses = s.misses + 1;
  // After two misses, point to a person rather than looping. No promise about how soon.
  return { state: { ...s, misses }, replies: [{ text: misses >= 2 ? `${text}\n\nYou can also type AGENT to ask for our team, or MENU to start again.` : text }, ...again] };
}

export function step(s: BotState, raw: string): BotResult {
  const input = raw.trim();
  const word = input.toLowerCase().replace(/[.!]+$/, "");

  if (["menu", "home", "restart", "start", "hi", "hello", "hey", "namaste"].includes(word)) return menu();
  if (word === "cancel" && s.phase !== "menu") return menu("Your request has been cancelled. Nothing was submitted.");
  if (["agent", "human", "speak to agent"].includes(word) && s.flow !== "callback") {
    const context = s.flow && Object.keys(s.answers).length ? `${s.flow}: ${describe(s.flow, s.answers)}` : undefined;
    const r = begin("callback", context);
    r.replies.unshift({ text: "I will pass this to our team. They will reply when they are available." });
    return { ...r, needsAgent: true };
  }

  if (s.phase === "menu") {
    const pick = ORDER[Number(word) - 1];
    if (/^[1-6]$/.test(word) && pick) return begin(pick);
    // The very first message is usually a greeting or a website-prefilled enquiry, so just show the menu.
    if (s.misses === 0) return { ...menu(), state: { ...newState(), misses: 1 } };
    return unknown(s, "Sorry, I did not understand that. Please reply with a number from 1 to 6.", s.misses < 2 ? [{ text: WELCOME_TEXT, interactive: "menu" }] : []);
  }

  const flow = s.flow!;
  const questions = FLOWS[flow];

  if (s.phase === "confirm") {
    if (word === "confirm") return { state: s, replies: [], submit: { type: flow, answers: s.answers, context: s.context }, needsAgent: flow === "callback" || flow === "tracking" };
    if (word === "edit" || word === "back")
      return { state: { ...s, phase: "edit", misses: 0 }, replies: [{ text: `Which detail would you like to change? Reply with its number.\n\n${describe(flow, s.answers, true)}` }] };
    return unknown(s, "Please reply CONFIRM, EDIT or CANCEL.", []);
  }

  if (s.phase === "edit") {
    if (word === "back") return summary(s);
    const q = /^\d{1,2}$/.test(word) ? questions[Number(word) - 1] : undefined;
    if (!q) return unknown(s, `Please reply with a number from 1 to ${questions.length}, or BACK.`, []);
    return { state: { ...s, phase: "asking", editing: true, step: Number(word) - 1, misses: 0 }, replies: [prompt(q)] };
  }

  if (word === "back") {
    if (s.editing) return summary(s);
    if (s.step === 0) return menu();
    return { state: { ...s, step: s.step - 1, misses: 0 }, replies: [prompt(questions[s.step - 1])] };
  }

  const q = questions[s.step];
  const answers = { ...s.answers };
  if (word === "skip") {
    if (!q.optional) return unknown(s, "We need this detail to help you.", [prompt(q)]);
    delete answers[q.key];
  } else {
    const r = q.check(input);
    if ("error" in r) return unknown(s, r.error, []);
    answers[q.key] = r.value;
  }
  const next: BotState = { ...s, answers, step: s.step + 1, misses: 0 };
  if (s.editing || next.step >= questions.length) return summary(next);
  return { state: next, replies: [prompt(questions[next.step])] };
}

export const acknowledged = (reference: string): BotResult => ({ state: { ...newState(), misses: 1 }, replies: [{ text: ACK(reference) }] });
