"use client";
import dynamic from "next/dynamic";
import { warehousingMessage } from "@/lib/messages";
import { CONTACT_METHODS, DURATIONS, FREQUENCIES, HANDLING, INVENTORY_UNITS, MATERIALS, SPACE_UNITS, STORAGE_TYPES, TRANSPORT } from "@/lib/options";
import { warehousingSchema } from "@/lib/validation";
import type { Storage } from "@/components/three/WarehouseScene";
import { Check, Checks, Combobox, DateChoice, Quantity, Reveal, Select, Text } from "./fields";
import { QuoteIntro, TrustStrip } from "./QuotePage";
import { ContactFields, Finish, MoreDetails, SafetyNotes, Success } from "./Shell";
import { toPayload, useEnquiry } from "./useEnquiry";

const WarehouseScene = dynamic(() => import("@/components/three/WarehouseScene"), { ssr: false });

const initial = {
  name: "", company: "", phone: "", email: "", contact_method: "",
  location: "", space: "", space_unit: "", space_assistance: false, material: "", hazardous: false, duration: "",
  inventory: "", inventory_unit: "", start_date: "", start_date_mode: "", storage_type: "", handling: [] as string[], handling_other: "",
  transport: "", transport_origin: "", transport_destination: "", transport_tonnage: "", transport_frequency: "", transport_frequency_other: "",
  remarks: "", consent: false, marketing_consent: false, website: "",
};
const SMALL = "Warehouse allocation, site visits and pricing are subject to confirmation. No automatic reservation is created.";
const SCENE: Record<string, Storage> = { Shared: "shared", Dedicated: "dedicated", Floor: "floor", "Pallet / rack": "rack", Industrial: "industrial" };

export default function WarehousingForm() {
  const f = useEnquiry({ initial, schema: warehousingSchema, endpoint: "/api/enquiries/warehousing", storageKey: "jrc-warehousing", fromQuery: ["storage_type"] });
  const v = f.values;
  const message = warehousingMessage(toPayload(v));
  return (
    <>
      <QuoteIntro title="Get Warehousing Quote" lead="More than storage. Space for growth." copy="Tell us what you need to store, and our team will help identify a suitable warehousing solution."
        scene={<WarehouseScene className="quote-scene" kind={SCENE[String(v.storage_type)] ?? "rack"} />} />
      <div className="form-wrap">
        <TrustStrip />
        {f.status === "done" ? (
          <Success title="Thank you for considering Jain Road Carriers!" reference={f.reference} small={SMALL} onReset={f.reset}
            body="Your warehousing enquiry has been received. Our team will assess your space, material and handling requirements and contact you with a customised proposal."
            next="You may also connect on WhatsApp to discuss availability or schedule a site visit." message={`Hello JRC Team, my warehousing enquiry reference is ${f.reference}.`} />
        ) : (
          <form ref={f.form} className="card" onSubmit={f.submit} noValidate aria-label="Warehousing quote">
            <p className="hint">Fields marked <span className="req">*</span> are required.</p>
            <div className="grid">
              <ContactFields f={f} />
              <fieldset>
                <legend>Storage details</legend>
                <Text f={f} name="location" label="Preferred location" required placeholder="City, area, state or PIN code" />
                <Quantity f={f} name="space" label="Required space" required units={SPACE_UNITS} disabled={Boolean(v.space_assistance)} />
                <Check f={f} name="space_assistance">Need assistance working out the space</Check>
                <Combobox f={f} name="material" label="Material" required options={MATERIALS} placeholder="Choose or describe the material" />
                <Select f={f} name="duration" label="Storage duration" required options={DURATIONS} blank="Select storage duration" />
                <SafetyNotes f={f} storage />
              </fieldset>
            </div>
            <MoreDetails f={f} fields={["contact_method", "inventory", "start_date", "storage_type", "handling", "transport", "transport_origin", "transport_destination", "transport_tonnage"]}>
              <Select f={f} name="contact_method" label="Preferred contact method" options={CONTACT_METHODS} blank="No preference" />
              <Quantity f={f} name="inventory" label="Approximate inventory" units={INVENTORY_UNITS} />
              <DateChoice f={f} name="start_date" label="Expected start date" />
              <Select f={f} name="storage_type" label="Storage type" options={STORAGE_TYPES} blank="Select storage type" />
              <Checks f={f} name="handling" label="Handling" options={HANDLING} />
              <Select f={f} name="transport" label="Transportation required" options={TRANSPORT} blank="Not decided" />
              <div className="span">
                <Reveal show={v.transport === "Yes"}>
                  <div className="grid">
                    <Text f={f} name="transport_origin" label="Transport from" placeholder="City, state or PIN code" />
                    <Text f={f} name="transport_destination" label="Transport to" placeholder="City, state or PIN code" />
                    <TonnageField f={f} />
                    <Select f={f} name="transport_frequency" label="Transport frequency" options={FREQUENCIES} blank="Not sure" />
                  </div>
                </Reveal>
              </div>
              <p className="hint span">Storage and handling options are subject to actual facility capability.</p>
            </MoreDetails>
            <Finish f={f} submitLabel="Request Storage Quote" waLabel="Discuss Storage on WhatsApp" message={message} small={SMALL} remarksHint="Stacking, dispatch, security, special storage or other requirements" />
          </form>
        )}
      </div>
    </>
  );
}

const TonnageField = ({ f }: { f: ReturnType<typeof useEnquiry> }) => <Text f={f} name="transport_tonnage" label="Expected tonnage (MT)" placeholder="For example 12" maxLength={14} />;
