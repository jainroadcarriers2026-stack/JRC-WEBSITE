import { db, now, tx } from "./db";
import { acknowledged, newState, step, type BotState, type Reply } from "./bot";
import { createEnquiry } from "./enquiries";

export interface Session {
  phone: string;
  mode: "bot" | "agent";
  needs_agent: number;
  state: string;
  last_inbound_at: string;
  updated_at: string;
}

const enqueue = (phone: string, r: Reply & { template?: string }) => {
  const at = now();
  db().prepare("INSERT INTO outbox (channel, payload, next_attempt_at, created_at) VALUES ('whatsapp', ?, ?, ?)")
    .run(JSON.stringify({ to: phone, ...r }), at, at);
};

export const getSession = (phone: string) =>
  db().prepare("SELECT * FROM wa_sessions WHERE phone = ?").get(phone) as unknown as Session | undefined;
export const listSessions = () =>
  db().prepare("SELECT * FROM wa_sessions ORDER BY needs_agent DESC, updated_at DESC LIMIT 100").all() as unknown as Session[];
export const transcript = (phone: string) =>
  (db().prepare("SELECT direction, body, status, at FROM wa_messages WHERE phone = ? ORDER BY id DESC LIMIT 200").all(phone) as {
    direction: "in" | "out"; body: string; status: string; at: string;
  }[]).reverse();

/** One inbound message, stored and answered atomically. Redelivered webhooks are ignored. */
export function handleInbound(phone: string, text: string, wamid: string) {
  tx(() => {
    const conn = db();
    const at = now();
    const fresh = conn.prepare("INSERT OR IGNORE INTO wa_messages (wamid, phone, direction, body, at) VALUES (?, ?, 'in', ?, ?)")
      .run(wamid, phone, text.slice(0, 4096), at).changes;
    if (!fresh) return;
    conn.prepare(`INSERT INTO wa_sessions (phone, state, last_inbound_at, updated_at) VALUES (?1, ?2, ?3, ?3)
      ON CONFLICT (phone) DO UPDATE SET last_inbound_at = ?3, updated_at = ?3`).run(phone, JSON.stringify(newState()), at);
    const session = getSession(phone)!;
    if (session.mode === "agent") return; // a person has the conversation

    let result = step(JSON.parse(session.state) as BotState, text);
    if (result.needsAgent) conn.prepare("UPDATE wa_sessions SET needs_agent = 1 WHERE phone = ?").run(phone);
    if (result.submit) {
      const { type, answers, context } = result.submit;
      const { name, company, ...fields } = answers;
      try {
        const { reference } = createEnquiry({
          type,
          name: name || "WhatsApp customer",
          company,
          phone: phone.replace(/^91(?=\d{10}$)/, ""),
          fields: { ...fields, ...(context ? { earlier_conversation: context } : {}) },
          source: "WhatsApp bot",
          idempotencyKey: `wa:${wamid}`,
        });
        result = acknowledged(reference);
      } catch (e) {
        console.error("[bot] could not store lead:", e);
        result = { state: result.state, replies: [{ text: "We couldn't submit your enquiry. Please reply CONFIRM to try again, or type AGENT." }] };
      }
    }
    conn.prepare("UPDATE wa_sessions SET state = ? WHERE phone = ?").run(JSON.stringify(result.state), phone);
    for (const r of result.replies) enqueue(phone, r);
  });
}

export const recordStatus = (wamid: string, status: string) =>
  db().prepare("UPDATE wa_messages SET status = ? WHERE wamid = ? AND direction = 'out'").run(status, wamid);

/** Take over keeps the bot state untouched, so the enquiry summary is still there when the agent looks. */
export const takeOver = (phone: string) =>
  db().prepare("UPDATE wa_sessions SET mode = 'agent', needs_agent = 0, updated_at = ? WHERE phone = ?").run(now(), phone);
export const release = (phone: string) =>
  db().prepare("UPDATE wa_sessions SET mode = 'bot', updated_at = ? WHERE phone = ?").run(now(), phone);

/** WhatsApp only allows free-form replies within 24 hours of the customer's last message. */
export const windowOpen = (s: Session) => Date.now() - Date.parse(s.last_inbound_at) < 24 * 3_600_000;

export function agentReply(phone: string, text: string) {
  const s = getSession(phone);
  if (!s || s.mode !== "agent" || !windowOpen(s) || !text.trim()) return;
  enqueue(phone, { text: text.trim().slice(0, 4096) });
}
export function agentTemplate(phone: string) {
  const template = process.env.WHATSAPP_TEMPLATE_NAME;
  if (template && getSession(phone)?.mode === "agent") enqueue(phone, { text: `[Template: ${template}]`, template });
}
export const deleteConversation = (phone: string) => tx(() => {
  db().prepare("DELETE FROM wa_messages WHERE phone = ?").run(phone);
  db().prepare("DELETE FROM wa_sessions WHERE phone = ?").run(phone);
  db().prepare("DELETE FROM outbox WHERE channel = 'whatsapp' AND json_extract(payload, '$.to') = ?").run(phone);
});
