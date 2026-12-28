"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { z } from "zod";
import { fieldErrors } from "@/lib/validation";

export type FormValues = Record<string, string | boolean | string[]>;
export const FAILED = "We couldn’t submit your enquiry. Please try again or contact us on WhatsApp.";

const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

/** `x` set to "Other" plus free text in `x_other` is sent as "Other: text". */
export function toPayload(v: FormValues) {
  const out: Record<string, unknown> = {};
  for (const [k, value] of Object.entries(v)) {
    if (k.endsWith("_other") || k.endsWith("_mode")) continue;
    const other = String(v[`${k}_other`] ?? "").trim().slice(0, 80);
    if (value === "Other" && other) out[k] = `Other: ${other}`;
    else if (Array.isArray(value)) out[k] = value.map((x) => (x === "Other" && other ? `Other: ${other}` : x));
    else out[k] = value;
  }
  return out;
}

export function useEnquiry({ initial, schema, endpoint, storageKey, fromQuery }: {
  initial: FormValues; schema: z.ZodType; endpoint: string; storageKey: string; fromQuery: string[];
}) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "failed" | "done">("idle");
  const [message, setMessage] = useState("");
  const [reference, setReference] = useState("");
  const [loaded, setLoaded] = useState(false);
  const opened = useRef(0);
  const busy = useRef(false);
  const key = useRef("");
  const form = useRef<HTMLFormElement>(null);

  // Values survive rotation, reload and a trip to WhatsApp. They stay in this tab only and clear on success.
  useEffect(() => {
    opened.current = performance.now();
    key.current = newKey();
    let saved: FormValues = {};
    try { saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "{}"); } catch { /* start fresh */ }
    const query = new URLSearchParams(location.search);
    const picked = Object.fromEntries(fromQuery.flatMap((k) => (query.get(k) ? [[k, query.get(k)!.slice(0, 120)]] : [])));
    setValues((v) => ({ ...v, ...Object.fromEntries(Object.entries(saved).filter(([k, x]) => k in v && typeof x === typeof v[k])), ...picked }));
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!loaded || status === "done") return;
    // Consent is always given fresh.
    try { sessionStorage.setItem(storageKey, JSON.stringify({ ...values, consent: false, marketing_consent: false, website: "" })); } catch { /* storage off */ }
  }, [values, loaded, status, storageKey]);

  const set = useCallback((name: string, value: FormValues[string]) => {
    key.current = newKey(); // changed details are a new enquiry, an unchanged retry is not
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => {
      const field = name.replace(/_(unit|assistance|other|mode)$/, "");
      if (!(field in e)) return e;
      const { [field]: _gone, ...rest } = e;
      return rest;
    });
  }, []);

  const showErrors = (found: Record<string, string>) => {
    setErrors(found);
    const n = Object.keys(found).length;
    setMessage(n === 1 ? "One field needs your attention." : `${n} fields need your attention.`);
    setStatus("idle");
    // Wait for collapsed sections to open before moving focus.
    setTimeout(() => form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(), 60);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy.current) return;
    const payload = toPayload(values);
    const check = schema.safeParse(payload);
    if (!check.success) return showErrors(fieldErrors(check.error));
    busy.current = true;
    setErrors({});
    setMessage("");
    setStatus("sending");
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...payload, idempotency_key: key.current, elapsed_ms: Math.round(performance.now() - opened.current) }),
        signal: AbortSignal.timeout(20_000),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok && body.reference) {
        try { sessionStorage.removeItem(storageKey); } catch { /* storage off */ }
        setReference(body.reference);
        setStatus("done");
      } else if (res.status === 422 && body.errors) {
        showErrors(body.errors);
      } else {
        setMessage(body.message || FAILED);
        setStatus("failed");
      }
    } catch {
      setMessage(FAILED);
      setStatus("failed");
    } finally {
      busy.current = false;
    }
  };

  const reset = () => {
    setValues(initial);
    setErrors({});
    setMessage("");
    opened.current = performance.now();
    key.current = newKey();
    setStatus("idle");
  };

  return { values, set, errors, status, message, reference, submit, form, reset, loaded };
}
export type Enquiry = ReturnType<typeof useEnquiry>;
