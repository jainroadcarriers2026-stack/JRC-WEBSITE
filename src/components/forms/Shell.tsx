"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { looksDefence, looksHazardous } from "@/lib/options";
import { waLink } from "@/lib/site";
import { WaIcon } from "@/components/Icons";
import { Check, Reveal, Text } from "./fields";
import type { Enquiry } from "./useEnquiry";

export function ContactFields({ f, rfq }: { f: Enquiry; rfq?: boolean }) {
  return (
    <fieldset>
      <legend>Contact details</legend>
      <Text f={f} name="name" label="Full name" required placeholder="Enter your full name" autoComplete="name" maxLength={80} />
      <Text f={f} name="company" label="Company name" required={Boolean(rfq && f.values.corporate_rfq)} placeholder="Company or organisation name" autoComplete="organization" />
      {rfq && <Check f={f} name="corporate_rfq">This is a corporate RFQ</Check>}
      <Text f={f} name="phone" label="Mobile number" required type="tel" prefix="+91" placeholder="10-digit mobile" autoComplete="tel-national" maxLength={18} />
      <Text f={f} name="email" label="Email address" type="email" placeholder="name@company.com" autoComplete="email" maxLength={160} />
    </fieldset>
  );
}

export function SafetyNotes({ f, storage }: { f: Enquiry; storage?: boolean }) {
  const material = `${f.values.material} ${f.values.remarks}`;
  const hazard = Boolean(f.values.hazardous) || looksHazardous(material);
  return (
    <>
      <Check f={f} name="hazardous">The {storage ? "material" : "cargo"} is hazardous or unusual</Check>
      <div aria-live="polite">
        <Reveal show={hazard}>
          <p className="note">
            {storage
              ? "We will contact you securely for the material classification and Safety Data Sheet (SDS). Storage depends on actual facility capability."
              : "We will contact you to discuss safe handling and may ask for the Safety Data Sheet (SDS). You do not need to add it here."}
          </p>
        </Reveal>
        <Reveal show={looksDefence(material)}>
          <p className="note">Please do not enter classified defence details in this form. A general description is enough.</p>
        </Reveal>
      </div>
    </>
  );
}

export function MoreDetails({ f, fields, children }: { f: Enquiry; fields: string[]; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const hasError = fields.some((x) => f.errors[x]);
  // Open for errors, and for values restored after a reload or passed in from the homepage.
  useEffect(() => { if (hasError) setOpen(true); }, [hasError]);
  useEffect(() => {
    if (f.loaded && fields.some((x) => (Array.isArray(f.values[x]) ? (f.values[x] as string[]).length : f.values[x]))) setOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.loaded]);
  return (
    <div className="more">
      <button type="button" className="more-toggle" aria-expanded={open} aria-controls="more-details" onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d={open ? "M2 8h12" : "M2 8h12M8 2v12"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        {open ? "Hide extra details" : "Add more details"}
      </button>
      <Reveal show={open} id="more-details"><div className="grid more-body">{children}</div></Reveal>
    </div>
  );
}

export function Finish({ f, submitLabel, waLabel, message, small, remarksHint }: {
  f: Enquiry; submitLabel: string; waLabel: string; message: string; small: string; remarksHint: string;
}) {
  const sending = f.status === "sending";
  return (
    <div className="finish">
      <div className="field">
        <label className="label" htmlFor="remarks">Additional requirements<span className="opt"> (optional)</span></label>
        <textarea id="remarks" name="remarks" rows={3} maxLength={2000} placeholder={remarksHint}
          value={String(f.values.remarks)} onChange={(e) => f.set("remarks", e.target.value)}
          aria-invalid={f.errors.remarks ? true : undefined} aria-describedby={f.errors.remarks ? "remarks-error" : undefined} />
        {f.errors.remarks && <p className="error" id="remarks-error">{f.errors.remarks}</p>}
      </div>
      {/* Hidden from people and assistive technology; only bots fill it. */}
      <div className="trap" aria-hidden="true">
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" value={String(f.values.website)} onChange={(e) => f.set("website", e.target.value)} /></label>
      </div>
      <div className="keep-clear">
        <Check f={f} name="consent">
          I consent to JRC contacting me regarding this enquiry and acknowledge the <Link href="/privacy" target="_blank">Privacy Policy</Link>.<span className="req" aria-hidden="true"> *</span>
        </Check>
        <Check f={f} name="marketing_consent">JRC may also send me occasional service updates (optional).</Check>
        <div role="alert" className="alert-slot">
          {f.message && <p className={f.status === "failed" ? "alert" : "alert mild"}>{f.message}</p>}
        </div>
        <div className="actions">
          <button className="btn primary" type="submit" aria-disabled={sending}>
            {sending && <span className="spinner" aria-hidden="true" />}
            {sending ? "Submitting your request…" : submitLabel}
          </button>
          <a className="btn wa" href={waLink(message)} target="_blank" rel="noopener noreferrer"><WaIcon />{waLabel}</a>
        </div>
        <p className="hint">WhatsApp opens with your details filled in. You must tap Send there for the message to reach us. Opening WhatsApp does not submit this form.</p>
        <p className="hint">{small}</p>
      </div>
    </div>
  );
}

export function Success({ title, body, reference, next, small, message, onReset }: {
  title: string; body: string; reference: string; next: string; small: string; message: string; onReset: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); window.scrollTo({ top: 0 }); }, []);
  return (
    <motion.div className="card success" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">
        <circle cx="28" cy="28" r="28" fill="#ef741b" />
        <motion.path d="m17 29 8 8 15-17" fill="none" stroke="#0b1f3a" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.25, delay: 0.1 }} />
      </svg>
      <h2 ref={heading} tabIndex={-1}>{title}</h2>
      <p>{body}</p>
      <p className="reference"><span>Enquiry reference</span><strong>{reference}</strong></p>
      <p>{next}</p>
      <div className="actions">
        <a className="btn wa" href={waLink(message)} target="_blank" rel="noopener noreferrer"><WaIcon />Connect on WhatsApp</a>
        <Link className="btn outline" href="/">Back to home</Link>
        <button className="btn text" type="button" onClick={onReset}>Send another enquiry</button>
      </div>
      <p className="hint">{small}</p>
    </motion.div>
  );
}
