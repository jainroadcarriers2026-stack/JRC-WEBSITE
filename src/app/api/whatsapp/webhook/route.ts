import { handleInbound, recordStatus } from "@/lib/server/conversations";
import { readLimited } from "@/lib/server/http";
import { kickOutbox } from "@/lib/server/outbox";
import { validSignature, whatsappConfigured } from "@/lib/server/whatsapp-api";

export const dynamic = "force-dynamic";

/** Meta calls this once to verify the webhook URL. */
export function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  if (whatsappConfigured() && q.get("hub.mode") === "subscribe" && q.get("hub.verify_token") === process.env.WHATSAPP_VERIFY_TOKEN)
    return new Response(q.get("hub.challenge") ?? "", { headers: { "content-type": "text/plain" } });
  return new Response("Forbidden", { status: 403 });
}

interface Inbound {
  id: string;
  from: string;
  type: string;
  text?: { body: string };
  button?: { text: string };
  interactive?: { list_reply?: { id: string }; button_reply?: { id: string } };
}
interface Hook {
  entry?: { changes?: { value?: { metadata?: { phone_number_id?: string }; messages?: Inbound[]; statuses?: { id: string; status: string }[] } }[] }[];
}

const textOf = (m: Inbound) =>
  m.text?.body ?? m.interactive?.list_reply?.id ?? m.interactive?.button_reply?.id ?? m.button?.text ?? `[${m.type} message]`;

export async function POST(req: Request) {
  if (!whatsappConfigured()) return new Response("Not configured", { status: 503 });
  const raw = await readLimited(req, 1_000_000);
  if (raw === null || !validSignature(raw, req.headers.get("x-hub-signature-256"))) return new Response("Forbidden", { status: 403 });
  try {
    for (const entry of (JSON.parse(raw) as Hook).entry ?? [])
      for (const { value } of entry.changes ?? []) {
        if (value?.metadata?.phone_number_id !== process.env.WHATSAPP_PHONE_NUMBER_ID) continue;
        for (const s of value?.statuses ?? []) recordStatus(s.id, s.status);
        for (const m of value?.messages ?? []) if (m.type !== "reaction") handleInbound(m.from, textOf(m), m.id);
      }
  } catch (e) {
    console.error("[whatsapp] webhook failed, Meta will redeliver:", e);
    return new Response("Error", { status: 500 });
  }
  void kickOutbox();
  return new Response("OK");
}
