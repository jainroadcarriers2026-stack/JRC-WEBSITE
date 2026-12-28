import { describe, expect, it } from "vitest";
import { fieldErrors, logisticsSchema, todayIST, warehousingSchema } from "@/lib/validation";
import { logisticsMessage, warehousingMessage } from "@/lib/messages";
import { waLink } from "@/lib/site";
import { lg, wh } from "./fixtures";

const errs = (schema: typeof logisticsSchema | typeof warehousingSchema, v: object) => {
  const r = schema.safeParse(v);
  return r.success ? {} : fieldErrors(r.error);
};

describe("logistics", () => {
  it("accepts the required fields alone and normalises them", () => {
    expect(logisticsSchema.parse(lg)).toMatchObject({ phone: "9876543210", weight: 12.5, weight_unit: "MT", company: "" });
  });
  it("reports every missing required field with the specified copy", () => {
    expect(errs(logisticsSchema, {})).toEqual({
      name: "Enter your full name.", phone: "Enter a valid 10-digit mobile number.", origin: "Enter the pickup location.",
      destination: "Enter the delivery location.", material: "Tell us what the material is.",
      weight: "Enter a positive weight and select KG or MT.", consent: "Please confirm consent to submit.",
    });
  });
  it.each(["12345", "5876543210", "98765432101", "abc", "+1 9876543210"])("rejects phone %s", (phone) =>
    expect(errs(logisticsSchema, { ...lg, phone })).toHaveProperty("phone"));
  it.each(["0", "-4", "1e9", "", "abc", "NaN"])("rejects weight %s", (weight) =>
    expect(errs(logisticsSchema, { ...lg, weight })).toHaveProperty("weight"));
  it.each(["4110", "012345", "1234567", "Pune 41100"])("rejects PIN in %s", (origin) =>
    expect(errs(logisticsSchema, { ...lg, origin })).toEqual({ origin: "Enter a valid 6-digit PIN code." }));
  it.each(["411 001", "Pune 411001", "Sector 18, Noida"])("accepts location %s", (origin) =>
    expect(errs(logisticsSchema, { ...lg, origin })).toEqual({}));
  it("requires a company only for a corporate RFQ", () => {
    expect(errs(logisticsSchema, { ...lg, corporate_rfq: true })).toHaveProperty("company");
    expect(errs(logisticsSchema, { ...lg, corporate_rfq: true, company: "Acme" })).toEqual({});
  });
  it("checks dates and options", () => {
    expect(errs(logisticsSchema, { ...lg, pickup_date: "2020-01-01" })).toHaveProperty("pickup_date");
    expect(errs(logisticsSchema, { ...lg, pickup_date: "2099-02-31" })).toHaveProperty("pickup_date");
    expect(errs(logisticsSchema, { ...lg, pickup_date: todayIST(), vehicle: "Other: low-bed" })).toEqual({});
    expect(errs(logisticsSchema, { ...lg, vehicle: "Cargo ship" })).toHaveProperty("vehicle");
  });
  it("strips control characters and line breaks", () => {
    expect(logisticsSchema.parse({ ...lg, name: "Asha\r\nBcc: x\u202E" }).name).toBe("Asha Bcc: x");
  });
});

describe("warehousing", () => {
  it("takes a quantity with a unit, or Need assistance", () => {
    expect(warehousingSchema.parse(wh)).toMatchObject({ space: 5000, space_unit: "sq. ft." });
    expect(errs(warehousingSchema, { ...wh, space: "" })).toHaveProperty("space");
    expect(errs(warehousingSchema, { ...wh, space_unit: "" })).toHaveProperty("space");
    expect(errs(warehousingSchema, { ...wh, space: "", space_unit: "", space_assistance: true })).toEqual({});
  });
  it("needs a duration", () => expect(errs(warehousingSchema, { ...wh, duration: "" })).toEqual({ duration: "Select storage duration." }));
  it("drops transport details unless transport is required", () => {
    expect(warehousingSchema.parse({ ...wh, transport: "No", transport_origin: "Pune" }).transport_origin).toBe("");
    expect(warehousingSchema.parse({ ...wh, transport: "Yes", transport_origin: "Pune" }).transport_origin).toBe("Pune");
  });
});

describe("WhatsApp messages", () => {
  it("matches the logistics template and survives encoding", () => {
    const m = logisticsMessage({ ...lg, company: "R&D #1 + Sons", vehicle: "32-ft truck", pickup_date: "ASAP", frequency: "Weekly", remarks: "2 loads" });
    expect(m).toBe(`Hello JRC Team,

I would like to request a quotation for road transportation.

Name: Asha Rao
Company: R&D #1 + Sons
Pickup Location: Mumbai
Delivery Location: 411001
Material: Metals & steel
Total Weight: 12.5 MT
Vehicle Requirement: 32-ft truck
Expected Pickup Date: ASAP
Shipment Frequency: Weekly
Additional Requirements: 2 loads

Kindly share your best commercial offer.

Thank you.`);
    const url = new URL(waLink(m));
    expect(url.origin + url.pathname).toBe("https://wa.me/919136604354");
    expect(url.searchParams.get("text")).toBe(m);
  });
  it("includes warehousing values", () => {
    expect(warehousingMessage({ ...wh, handling: ["Loading", "Crane"], transport: "Yes" })).toContain(
      "Required Space: 5,000 sq. ft.\nMaterial: Paper\nStorage Duration: 1–3 months\nMaterial Handling Requirements: Loading, Crane\nTransportation Required: Yes");
  });
});
