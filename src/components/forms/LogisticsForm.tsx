"use client";
import dynamic from "next/dynamic";
import { logisticsMessage } from "@/lib/messages";
import { CONTACT_METHODS, FREQUENCIES, MATERIALS, VEHICLES, WEIGHT_UNITS } from "@/lib/options";
import { logisticsSchema } from "@/lib/validation";
import { industryOf } from "@/components/three/industry";
import { Check, Combobox, DateChoice, Quantity, Select, Text } from "./fields";
import { QuoteIntro, TrustStrip } from "./QuotePage";
import { ContactFields, Finish, MoreDetails, SafetyNotes, Success } from "./Shell";
import { toPayload, useEnquiry } from "./useEnquiry";

const LoadScene = dynamic(() => import("@/components/three/LoadScene"), { ssr: false });

const initial = {
  name: "", company: "", corporate_rfq: false, phone: "", email: "", contact_method: "",
  origin: "", destination: "", material: "", weight: "", weight_unit: "", weight_estimate: false, hazardous: false,
  vehicle: "", vehicle_other: "", pickup_date: "", pickup_date_mode: "", frequency: "", frequency_other: "",
  remarks: "", consent: false, marketing_consent: false, website: "",
};
const SMALL = "No booking or rate is confirmed by submitting this form. All quotations are subject to operational feasibility and commercial approval.";

export default function LogisticsForm() {
  const f = useEnquiry({ initial, schema: logisticsSchema, endpoint: "/api/enquiries/logistics", storageKey: "jrc-logistics", fromQuery: ["material", "vehicle"] });
  const v = f.values;
  const vehicle = String(v.vehicle);
  const feet = Number(vehicle.match(/^(\d+)-ft/)?.[1] ?? (vehicle === "Mini truck" ? 9 : vehicle === "Trailer" ? 32 : 22));
  const message = logisticsMessage(toPayload(v));
  return (
    <>
      <QuoteIntro title="Get Logistics Quote" lead="Let’s move your business forward." copy="Get a competitive road transportation quote tailored to your cargo and route."
        scene={<LoadScene className="quote-scene" cab="#ef741b" feet={feet} industry={industryOf(String(v.material))} body={vehicle === "Closed truck" || feet >= 32 && vehicle !== "Trailer" ? "closed" : "open"} />} />
      <div className="form-wrap">
        <TrustStrip />
        {f.status === "done" ? (
          <Success title="Thank you for choosing Jain Road Carriers!" reference={f.reference} small={SMALL} onReset={f.reset}
            body="Your logistics enquiry has been received. Our team will review your route, cargo and vehicle requirements and contact you with a customised quotation."
            next="For urgent requirements, connect with us on WhatsApp." message={`Hello JRC Team, my logistics enquiry reference is ${f.reference}.`} />
        ) : (
          <form ref={f.form} className="card" onSubmit={f.submit} noValidate aria-label="Logistics quote">
            <p className="hint">Fields marked <span className="req">*</span> are required.</p>
            <div className="grid">
              <ContactFields f={f} rfq />
              <fieldset>
                <legend>Shipment details</legend>
                <Text f={f} name="origin" label="Pickup location" required placeholder="City, state or 6-digit PIN code" />
                <Text f={f} name="destination" label="Delivery location" required placeholder="City, state or 6-digit PIN code" />
                <Combobox f={f} name="material" label="Material" required options={MATERIALS} placeholder="Choose or describe your cargo" />
                <Quantity f={f} name="weight" label="Approximate weight" required units={WEIGHT_UNITS} />
                <Check f={f} name="weight_estimate">This weight is an estimate</Check>
                <SafetyNotes f={f} />
              </fieldset>
            </div>
            <MoreDetails f={f} fields={["contact_method", "vehicle", "pickup_date", "frequency"]}>
              <Select f={f} name="contact_method" label="Preferred contact method" options={CONTACT_METHODS} blank="No preference" />
              <Select f={f} name="vehicle" label="Vehicle preference" options={VEHICLES} blank="Not sure" />
              <DateChoice f={f} name="pickup_date" label="Expected pickup date" />
              <Select f={f} name="frequency" label="Shipment frequency" options={FREQUENCIES} blank="Not sure" />
            </MoreDetails>
            <Finish f={f} submitLabel="Request Freight Quote" waLabel="Discuss on WhatsApp" message={message} small={SMALL} remarksHint="Cargo dimensions, packages, loading/unloading or special handling" />
          </form>
        )}
      </div>
    </>
  );
}
