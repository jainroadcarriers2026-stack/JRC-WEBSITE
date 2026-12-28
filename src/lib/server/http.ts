import type { z } from "zod";
import { fieldErrors } from "@/lib/validation";
import { createEnquiry, type EnquiryType } from "./enquiries";
import { kickOutbox } from "./outbox";

const json = (status: number, body: unknown, headers?: Record<string, string>) =>
  Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });

/** Fixed-window limiter. In memory, which matches the single-process deployment. */
const hits = new Map<string, { n: number; reset: number }>();
export function limited(key: string, max: number, windowMs: number) {
  const t = Date.now();
  if (hits.size > 10_000) for (const [k, v] of hits) if (v.reset < t) hits.delete(k);
  const h = hits.get(key);
  if (!h || h.reset < t) {
    hits.set(key, { n: 1, reset: t + windowMs });
    return false;
  }
  return ++h.n > max;
}

/** The last hop is the one our own proxy (or Next itself) wrote; earlier entries can be forged by the client. */
export const clientIp = (h: Headers) => h.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";

export async function readLimited(req: Request, max: number): Promise<string | null> {
  if (Number(req.headers.get("content-length") ?? 0) > max) return null;
  const reader = req.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if ((size += value.length) > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

const MIN_FILL_MS = 2500;
const FAILED = "We couldn’t submit your enquiry. Please try again or contact us on WhatsApp.";

type Parsed = { name: string; company: string; phone: string; email: string; consent: true; marketing_consent: boolean };

export async function submitEnquiry(req: Request, type: EnquiryType, schema: z.ZodType<Parsed>) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== host)) return json(403, { message: FAILED });
  if (!req.headers.get("content-type")?.startsWith("application/json")) return json(415, { message: FAILED });
  if (limited(`form:${clientIp(req.headers)}`, 20, 10 * 60_000))
    return json(429, { message: "Too many attempts. Please wait a few minutes, or contact us on WhatsApp." }, { "retry-after": "600" });

  const raw = await readLimited(req, 32_000);
  if (raw === null) return json(413, { message: FAILED });
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw);
    if (typeof body !== "object" || body === null || Array.isArray(body)) throw 0;
  } catch {
    return json(400, { message: FAILED });
  }

  // Spam controls: a hidden field people never see, and a form completed faster than anyone can type.
  // Rejected openly, because a success message without a stored lead is not allowed.
  if (body.website || !(Number(body.elapsed_ms) >= MIN_FILL_MS)) return json(400, { message: FAILED });

  const parsed = schema.safeParse(body);
  if (!parsed.success) return json(422, { message: "Please check the highlighted fields.", errors: fieldErrors(parsed.error) });

  const { name, company, phone, email, consent: _consent, marketing_consent, ...fields } = parsed.data;
  const key = typeof body.idempotency_key === "string" && /^[\w-]{16,64}$/.test(body.idempotency_key) ? `web:${body.idempotency_key}` : undefined;
  try {
    const { reference, duplicate } = createEnquiry({
      type, name, company, phone, email, fields,
      source: `Website /${type}-quote`,
      marketingConsent: marketing_consent,
      idempotencyKey: key,
    });
    void kickOutbox();
    return json(duplicate ? 200 : 201, { reference });
  } catch (e) {
    console.error(`[enquiries] could not store ${type} enquiry:`, e);
    return json(500, { message: FAILED });
  }
}
