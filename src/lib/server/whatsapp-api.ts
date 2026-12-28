import { createHmac, timingSafeEqual } from "node:crypto";
import { MENU, WELCOME_LIST_BODY } from "@/lib/messages";

/** Meta WhatsApp Cloud API client (phase 2). Inactive until every variable below is set. */
export const whatsappConfigured = () =>
  Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_APP_SECRET && process.env.WHATSAPP_VERIFY_TOKEN);

export interface WaPayload {
  to: string;
  /** Always present: it is the fallback when an interactive message is refused, and what the transcript shows. */
  text: string;
  interactive?: "menu" | "confirm";
  template?: string;
}

export class WhatsAppError extends Error {
  constructor(message: string, readonly permanent: boolean) {
    super(message);
  }
}

// List row titles are capped at 24 characters by WhatsApp; the description carries the full label.
const rowTitle = (label: string) => (label.length > 24 ? label.replace("Become a ", "") : label);

function content(p: WaPayload) {
  if (p.template)
    return { type: "template", template: { name: p.template, language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "en" } } };
  if (p.interactive === "menu")
    return {
      type: "interactive",
      interactive: {
        type: "list",
        body: { text: WELCOME_LIST_BODY },
        action: {
          button: "Select requirement",
          sections: [{ title: "How can we help?", rows: MENU.map((m, i) => ({ id: String(i + 1), title: rowTitle(m), description: m })) }],
        },
      },
    };
  if (p.interactive === "confirm")
    return {
      type: "interactive",
      interactive: {
        type: "button",
        body: { text: p.text.slice(0, 1024) },
        action: { buttons: ["Confirm", "Edit", "Cancel"].map((t) => ({ type: "reply", reply: { id: t.toLowerCase(), title: t } })) },
      },
    };
  return { type: "text", text: { body: p.text.slice(0, 4096), preview_url: false } };
}

export async function sendWhatsApp(p: WaPayload): Promise<string> {
  const version = process.env.WHATSAPP_API_VERSION || "v24.0";
  const base = process.env.WHATSAPP_API_BASE || "https://graph.facebook.com";
  const res = await fetch(`${base}/${version}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: p.to, ...content(p) }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await res.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { message?: string; code?: number } };
  if (!res.ok || !body.messages?.[0])
    // 401/403 means the token needs replacing, so those stay retryable along with throttling and outages.
    throw new WhatsAppError(`WhatsApp API ${res.status}: ${body.error?.message ?? "no message id"}`, res.status === 400 || res.status === 404);
  return body.messages[0].id;
}

export function validSignature(raw: string, header: string | null) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret || !header) return false;
  const expected = Buffer.from(`sha256=${createHmac("sha256", secret).update(raw).digest("hex")}`);
  const given = Buffer.from(header);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
