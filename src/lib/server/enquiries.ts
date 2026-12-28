import { createHash, randomInt } from "node:crypto";
import { db, now, tx } from "./db";

export const TYPES = {
  logistics: { prefix: "JRC-LG", team: "Logistics team", label: "Logistics quote" },
  warehousing: { prefix: "JRC-WH", team: "Warehouse team", label: "Warehousing quote" },
  tracking: { prefix: "JRC-TR", team: "Agent", label: "Shipment tracking request" },
  visit: { prefix: "JRC-WV", team: "Warehouse team", label: "Warehouse visit request" },
  partner: { prefix: "JRC-TP", team: "Vendor onboarding", label: "Transport partner" },
  callback: { prefix: "JRC-CB", team: "Agent", label: "Callback request" },
} as const;
export type EnquiryType = keyof typeof TYPES;

export const STATUSES = ["New", "Contacted", "Quoted", "Won", "Lost", "Closed"] as const;
const FINAL = ["Won", "Lost", "Closed"];

export interface Enquiry {
  id: number;
  reference: string;
  type: EnquiryType;
  team: string;
  status: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  fields: string;
  source: string;
  consent_at: string;
  marketing_consent: number;
  created_at: string;
  updated_at: string;
}

export interface NewEnquiry {
  type: EnquiryType;
  name: string;
  company?: string;
  phone: string;
  email?: string;
  fields: Record<string, unknown>;
  source: string;
  marketingConsent?: boolean;
  idempotencyKey?: string;
}

// No 0/O, 1/I/L: references get read out over the phone.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const code = () => Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
const DUPLICATE_WINDOW_MS = 10 * 60_000;

/** Persists the lead and queues its notifications in one transaction. Repeats return the original reference. */
export function createEnquiry(e: NewEnquiry): { reference: string; duplicate: boolean } {
  const conn = db();
  const at = now();
  const fields = JSON.stringify(e.fields);
  const fingerprint = createHash("sha256")
    .update(JSON.stringify([e.type, e.name, e.company ?? "", e.phone, e.email ?? "", fields]))
    .digest("hex");

  return tx(() => {
    const existing = conn.prepare(
      "SELECT reference FROM enquiries WHERE idempotency_key = ? OR (fingerprint = ? AND created_at > ?) LIMIT 1",
    ).get(e.idempotencyKey ?? null, fingerprint, new Date(Date.now() - DUPLICATE_WINDOW_MS).toISOString()) as
      | { reference: string }
      | undefined;
    if (existing) return { reference: existing.reference, duplicate: true };

    const t = TYPES[e.type];
    let reference = "";
    do reference = `${t.prefix}-${code()}`;
    while (conn.prepare("SELECT 1 FROM enquiries WHERE reference = ?").get(reference));

    const id = conn.prepare(`INSERT INTO enquiries
      (reference, type, team, name, company, phone, email, fields, source, consent_at, marketing_consent, idempotency_key, fingerprint, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      reference, e.type, t.team, e.name, e.company ?? "", e.phone, e.email ?? "", fields, e.source, at,
      e.marketingConsent ? 1 : 0, e.idempotencyKey ?? null, fingerprint, at, at,
    ).lastInsertRowid;
    conn.prepare("INSERT INTO status_history (enquiry_id, status, note, at) VALUES (?, 'New', ?, ?)")
      .run(id, `Received from ${e.source}. Assigned to ${t.team}.`, at);

    const queue = conn.prepare("INSERT INTO outbox (channel, enquiry_id, next_attempt_at, created_at) VALUES (?, ?, ?, ?)");
    queue.run("email", id, at, at);
    if (process.env.CRM_WEBHOOK_URL) queue.run("crm", id, at, at);
    return { reference, duplicate: false };
  });
}

export const getEnquiry = (reference: string) =>
  db().prepare("SELECT * FROM enquiries WHERE reference = ?").get(reference) as unknown as Enquiry | undefined;

export function listEnquiries(filter: { type?: string; status?: string; q?: string }, limit = 200) {
  const q = `%${(filter.q ?? "").replace(/[\\%_]/g, "\\$&")}%`;
  return db().prepare(`SELECT e.*, (SELECT status FROM outbox o WHERE o.enquiry_id = e.id AND o.channel = 'email') AS email_status
    FROM enquiries e
    WHERE (?1 = '' OR type = ?1) AND (?2 = '' OR status = ?2)
      AND (reference LIKE ?3 ESCAPE '\\' OR name LIKE ?3 ESCAPE '\\' OR company LIKE ?3 ESCAPE '\\' OR phone LIKE ?3 ESCAPE '\\')
    ORDER BY id DESC LIMIT ?4`).all(filter.type ?? "", filter.status ?? "", q, limit) as unknown as (Enquiry & {
    email_status: string | null;
  })[];
}

export function setStatus(reference: string, status: string, note: string) {
  if (!(STATUSES as readonly string[]).includes(status)) throw new Error("Unknown status");
  tx(() => {
    const e = getEnquiry(reference);
    if (!e) return;
    const at = now();
    db().prepare("UPDATE enquiries SET status = ?, updated_at = ? WHERE id = ?").run(status, at, e.id);
    db().prepare("INSERT INTO status_history (enquiry_id, status, note, at) VALUES (?, ?, ?, ?)")
      .run(e.id, status, note.slice(0, 1000), at);
  });
}

export const history = (id: number) =>
  db().prepare("SELECT status, note, at FROM status_history WHERE enquiry_id = ? ORDER BY id DESC").all(id) as {
    status: string; note: string; at: string;
  }[];

export const deliveries = (id: number) =>
  db().prepare("SELECT id, channel, status, attempts, last_error, sent_at FROM outbox WHERE enquiry_id = ?").all(id) as {
    id: number; channel: string; status: string; attempts: number; last_error: string; sent_at: string | null;
  }[];

export const deleteEnquiry = (reference: string) =>
  db().prepare("DELETE FROM enquiries WHERE reference = ?").run(reference);

/** Enforces the retention period stated in the privacy notice. Open leads are kept until someone closes them. */
export function purgeExpired(days: number) {
  const cutoff = new Date(Date.now() - days * 86_400_000).toISOString();
  return tx(() => {
    const conn = db();
    const n = conn.prepare(
      `DELETE FROM enquiries WHERE updated_at < ? AND status IN (${FINAL.map(() => "?").join(",")})`,
    ).run(cutoff, ...FINAL).changes;
    conn.prepare("DELETE FROM wa_messages WHERE at < ?").run(cutoff);
    conn.prepare("DELETE FROM wa_sessions WHERE updated_at < ? AND mode = 'bot'").run(cutoff);
    conn.prepare("DELETE FROM outbox WHERE enquiry_id IS NULL AND created_at < ?").run(cutoff);
    return Number(n);
  });
}
