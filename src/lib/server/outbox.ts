import { createHmac } from "node:crypto";
import nodemailer from "nodemailer";
import { site } from "@/lib/site";
import { db, now } from "./db";
import { purgeExpired, type Enquiry } from "./enquiries";
import { enquiryEmail } from "./format";
import { sendWhatsApp, whatsappConfigured, WhatsAppError, type WaPayload } from "./whatsapp-api";

/** Notifications are written with the lead, then delivered here with retries. A failed send never loses a lead. */
const MAX_ATTEMPTS = 12;
const TICK_MS = 30_000;

interface Job {
  id: number;
  channel: "email" | "crm" | "whatsapp";
  enquiry_id: number | null;
  payload: string;
  attempts: number;
}

export const emailConfigured = () => Boolean(process.env.SMTP_HOST && process.env.MAIL_FROM);

function mailer() {
  const port = Number(process.env.SMTP_PORT || 587);
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: port !== 465 && process.env.SMTP_ALLOW_PLAINTEXT !== "1",
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 20_000,
  });
}

const configured = (channel: Job["channel"]) =>
  channel === "email" ? emailConfigured() : channel === "crm" ? Boolean(process.env.CRM_WEBHOOK_URL) : whatsappConfigured();

async function deliver(job: Job) {
  if (job.channel === "whatsapp") {
    const p = JSON.parse(job.payload) as WaPayload;
    let wamid: string;
    try {
      wamid = await sendWhatsApp(p);
    } catch (e) {
      // Interactive message refused: fall back to the plain text menu, as specified.
      if (!(e instanceof WhatsAppError) || !e.permanent || !p.interactive) throw e;
      wamid = await sendWhatsApp({ to: p.to, text: p.text });
    }
    db().prepare("INSERT OR IGNORE INTO wa_messages (wamid, phone, direction, body, status, at) VALUES (?, ?, 'out', ?, 'sent', ?)")
      .run(wamid, p.to, p.text, now());
    return;
  }
  const e = db().prepare("SELECT * FROM enquiries WHERE id = ?").get(job.enquiry_id) as unknown as Enquiry;
  if (job.channel === "email") {
    await mailer().sendMail({
      from: process.env.MAIL_FROM,
      to: process.env.LEAD_EMAIL || site.email,
      replyTo: e.email || undefined,
      messageId: `<${e.reference}@leads.jrc>`,
      ...enquiryEmail(e),
    });
    return;
  }
  const body = JSON.stringify({ ...e, fields: JSON.parse(e.fields), fingerprint: undefined, idempotency_key: undefined });
  const res = await fetch(process.env.CRM_WEBHOOK_URL!, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "idempotency-key": e.reference,
      ...(process.env.CRM_WEBHOOK_SECRET
        ? { "x-jrc-signature": createHmac("sha256", process.env.CRM_WEBHOOK_SECRET).update(body).digest("hex") }
        : {}),
    },
    body,
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`CRM responded ${res.status}`);
}

const g = globalThis as unknown as { __jrcDrain?: Promise<void>; __jrcAgain?: boolean; __jrcTimer?: NodeJS.Timeout };

async function drain() {
  const conn = db();
  const tried = new Set<number>();
  const blocked = new Set<string>(); // keeps one customer's WhatsApp messages in order
  for (;;) {
    const job = (conn.prepare(
      "SELECT id, channel, enquiry_id, payload, attempts FROM outbox WHERE status = 'pending' AND next_attempt_at <= ? ORDER BY id LIMIT 200",
    ).all(now()) as unknown as Job[]).find((j) => !tried.has(j.id) && configured(j.channel));
    if (!job) return;
    tried.add(job.id);
    const to = job.channel === "whatsapp" ? (JSON.parse(job.payload) as WaPayload).to : "";
    if (to && blocked.has(to)) continue;
    try {
      await deliver(job);
      conn.prepare("UPDATE outbox SET status = 'sent', attempts = attempts + 1, sent_at = ?, last_error = '' WHERE id = ?").run(now(), job.id);
    } catch (err) {
      if (to) blocked.add(to);
      const message = err instanceof Error ? err.message.slice(0, 300) : "Unknown error";
      const attempts = job.attempts + 1;
      const dead = attempts >= MAX_ATTEMPTS || (err instanceof WhatsAppError && err.permanent);
      const wait = Math.min(30_000 * 2 ** (attempts - 1), 6 * 3_600_000);
      conn.prepare("UPDATE outbox SET status = ?, attempts = ?, next_attempt_at = ?, last_error = ? WHERE id = ?")
        .run(dead ? "failed" : "pending", attempts, new Date(Date.now() + wait).toISOString(), message, job.id);
      console.error(`[outbox] ${job.channel} #${job.id} attempt ${attempts} failed${dead ? " permanently" : ", will retry"}: ${message}`);
    }
  }
}

/** Start delivery without waiting for it. Runs are serialised, so a job is never sent twice in parallel. */
export function kickOutbox(): Promise<void> {
  if (g.__jrcDrain) {
    g.__jrcAgain = true;
    return g.__jrcDrain;
  }
  g.__jrcDrain = (async () => {
    do {
      g.__jrcAgain = false;
      await drain();
    } while (g.__jrcAgain);
  })()
    .catch((e) => console.error("[outbox] worker error:", e))
    .finally(() => { g.__jrcDrain = undefined; });
  return g.__jrcDrain;
}

export const retryJob = (id: number) =>
  db().prepare("UPDATE outbox SET status = 'pending', attempts = 0, next_attempt_at = ? WHERE id = ? AND status != 'sent'").run(now(), id);

export function startWorker() {
  if (g.__jrcTimer) return;
  if (!emailConfigured()) console.warn("[outbox] SMTP_HOST / MAIL_FROM are not set. Leads are stored; emails wait in the queue until they are.");
  let lastPurge = 0;
  const tick = () => {
    void kickOutbox();
    if (Date.now() - lastPurge > 86_400_000) {
      lastPurge = Date.now();
      try {
        const n = purgeExpired(site.retentionDays);
        if (n) console.info(`[retention] deleted ${n} expired enquiries`);
      } catch (e) {
        console.error("[retention] purge failed:", e);
      }
    }
  };
  tick();
  g.__jrcTimer = setInterval(tick, TICK_MS);
  g.__jrcTimer.unref();
}
