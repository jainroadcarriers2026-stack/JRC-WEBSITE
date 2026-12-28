import { createHmac } from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_PATH = ":memory:";
import { db } from "@/lib/server/db";
import { createEnquiry, deleteEnquiry, getEnquiry, history, purgeExpired, setStatus } from "@/lib/server/enquiries";
import { enquiryEmail } from "@/lib/server/format";
import { getSession, handleInbound, release, takeOver, transcript } from "@/lib/server/conversations";
import { kickOutbox } from "@/lib/server/outbox";
import { POST as postLogistics } from "@/app/api/enquiries/logistics/route";
import { GET as verify, POST as hook } from "@/app/api/whatsapp/webhook/route";
import { lg } from "./fixtures";

const count = (t: string) => (db().prepare(`SELECT count(*) n FROM ${t}`).get() as { n: number }).n;
const queued = () => (db().prepare("SELECT payload FROM outbox WHERE channel = 'whatsapp' ORDER BY id").all() as { payload: string }[]).map((r) => JSON.parse(r.payload).text as string);
let n = 0;
const say = (phone: string, ...texts: string[]) => {
  for (const t of texts) handleInbound(phone, t, `m${++n}`);
  return queued().at(-1)!;
};
const P = "919876543210";

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  db().exec("DELETE FROM outbox; DELETE FROM enquiries; DELETE FROM wa_sessions; DELETE FROM wa_messages;");
});

const request = (body: object, ip: string, headers = {}) =>
  new Request("http://jrc.test/api/enquiries/logistics", {
    method: "POST", headers: { "content-type": "application/json", host: "jrc.test", "x-forwarded-for": ip, ...headers },
    body: JSON.stringify({ elapsed_ms: 9000, ...body }),
  });

describe("enquiry API", () => {
  it("stores the lead, consent, history and a queued email, then returns the reference", async () => {
    const res = await postLogistics(request(lg, "1.1.1.1"));
    expect(res.status).toBe(201);
    const { reference } = await res.json();
    expect(reference).toMatch(/^JRC-LG-[2-9A-Z]{6}$/);
    const e = getEnquiry(reference)!;
    expect(e).toMatchObject({ status: "New", team: "Logistics team", source: "Website /logistics-quote", phone: "9876543210" });
    expect(e.consent_at).toBeTruthy();
    expect(history(e.id)).toHaveLength(1);
    expect(count("outbox")).toBe(1);
  });
  it("creates nothing for invalid input", async () => {
    const res = await postLogistics(request({ ...lg, phone: "1" }, "1.1.1.2"));
    expect(res.status).toBe(422);
    expect((await res.json()).errors).toHaveProperty("phone");
    expect(count("enquiries")).toBe(0);
  });
  it("returns the first reference for repeats", async () => {
    const a = await (await postLogistics(request(lg, "1.1.1.3"))).json();
    const b = await (await postLogistics(request(lg, "1.1.1.3"))).json();
    expect(b.reference).toBe(a.reference);
    expect(count("enquiries")).toBe(1);
  });
  it("blocks bots, cross-site posts, oversized bodies and floods", async () => {
    expect((await postLogistics(request({ ...lg, website: "x" }, "1.1.1.4"))).status).toBe(400);
    expect((await postLogistics(request({ ...lg, elapsed_ms: 10 }, "1.1.1.4"))).status).toBe(400);
    expect((await postLogistics(request(lg, "1.1.1.4", { origin: "https://evil.test" }))).status).toBe(403);
    expect((await postLogistics(request({ ...lg, remarks: "x".repeat(40_000) }, "1.1.1.4"))).status).toBe(413);
    let status = 0;
    for (let i = 0; i < 21; i++) status = (await postLogistics(request({}, "1.1.1.5"))).status;
    expect(status).toBe(429);
    expect(count("enquiries")).toBe(0);
  });
});

describe("lead records", () => {
  const make = (over = {}) => createEnquiry({ type: "warehousing", name: "<b>A</b>", phone: "9876543210", fields: { material: "x" }, source: "t", ...over }).reference;
  it("escapes email content and uses the specified subject", () => {
    const ref = make();
    const mail = enquiryEmail(getEnquiry(ref)!);
    expect(mail.subject).toBe(`[JRC-WH] New enquiry - ${ref}`);
    expect(mail.html).toContain("&lt;b&gt;A&lt;/b&gt;");
  });
  it("keeps status history, deletes on request and purges only closed leads", () => {
    const a = make(), b = make({ name: "B" });
    setStatus(a, "Closed", "done");
    expect(history(getEnquiry(a)!.id).map((h) => h.status)).toEqual(["Closed", "New"]);
    db().exec("UPDATE enquiries SET updated_at = '2000-01-01'");
    expect(purgeExpired(730)).toBe(1);
    expect(getEnquiry(b)).toBeTruthy();
    deleteEnquiry(b);
    expect(count("enquiries") + count("outbox") + count("status_history")).toBe(0);
  });
});

describe("bot", () => {
  it("runs the logistics flow through validation, skip, edit and confirm", () => {
    expect(say(P, "hello")).toContain("Welcome to *Jain Road Carriers (JRC)*!");
    say(P, "1", "Asha Rao", "skip", "Mumbai", "Pune");
    expect(say(P, "Steel coils", "heavy")).toContain("KG or MT");
    say(P, "12 mt", "9", "asap", "3", "skip");
    expect(queued().at(-2)).toContain("Weight: 12 MT\nVehicle: 32-ft truck\nPickup date: ASAP\nFrequency: Weekly");
    expect(count("enquiries")).toBe(0);
    say(P, "edit", "6", "14 MT");
    expect(queued().at(-2)).toContain("Weight: 14 MT");
    expect(say(P, "confirm")).toMatch(/Your enquiry reference is JRC-LG-\w{6}\. .* type MENU\./);
    expect(count("enquiries")).toBe(1);
    say(P, "confirm");
    expect(count("enquiries")).toBe(1);
  });
  it("completes the other five menu choices", () => {
    const flows: [string, string[], string][] = [
      ["2", ["Ravi K", "Acme", "Bhiwandi", "5000 sq ft", "Paper reels", "3", "40 pallets", "skip", "1", "2"], "JRC-WH"],
      ["3", ["LR 12345", "Ravi K"], "JRC-TR"],
      ["4", ["Ravi K", "skip", "Bhiwandi", "asap", "11 AM"], "JRC-WV"],
      ["5", ["Ravi K", "Acme", "Pune", "9876543210", "32-ft", "10 trucks", "Mumbai-Delhi"], "JRC-TP"],
      ["6", ["Need rates", "Tomorrow morning"], "JRC-CB"],
    ];
    for (const [pick, answers, prefix] of flows) expect(say(P, "menu", pick, ...answers, "confirm")).toContain(prefix);
    expect(count("enquiries")).toBe(5);
  });
  it("never gives a tracking status", () => {
    say(P, "menu", "3", "LR 12345", "Ravi K", "confirm");
    expect(queued().join(" ")).not.toMatch(/in transit|delivered|out for delivery/i);
    expect(getSession(P)!.needs_agent).toBe(1);
  });
  it("handles unknown input, back, cancel and agent", () => {
    say(P, "hi");
    say(P, "blah");
    expect(say(P, "blah")).toBeTruthy();
    expect(queued().join("\n")).toContain("type AGENT");
    expect(say(P, "2", "Ravi", "back")).toContain("full name");
    say(P, "cancel");
    expect(queued().at(-2)).toContain("cancelled");
    say(P, "1", "Ravi K", "Acme", "agent", "Urgent load", "Now", "confirm");
    expect((db().prepare("SELECT fields FROM enquiries").get() as { fields: string }).fields).toContain("Company: Acme");
  });
  it("stays silent during agent takeover and resumes in place after release", () => {
    say(P, "1", "1", "Ravi K");
    takeOver(P);
    const before = queued().length;
    say(P, "Acme");
    expect(queued()).toHaveLength(before);
    expect(transcript(P).at(-1)!.body).toBe("Acme");
    release(P);
    expect(say(P, "Acme")).toContain("pickup location");
  });
  it("ignores redelivered messages", () => {
    handleInbound(P, "hi", "same");
    const before = queued().length;
    handleInbound(P, "hi", "same");
    expect(queued()).toHaveLength(before);
  });
});

describe("webhook and delivery", () => {
  let server: http.Server;
  const sent: { type: string }[] = [];
  let mode: "ok" | "down" | "no-interactive" = "ok";
  beforeAll(async () => {
    server = http.createServer((req, res) => {
      let b = "";
      req.on("data", (c) => (b += c)).on("end", () => {
        const body = JSON.parse(b);
        const fail = mode === "down" ? 500 : mode === "no-interactive" && body.type === "interactive" ? 400 : 0;
        if (!fail) sent.push(body);
        res.writeHead(fail || 200, { "content-type": "application/json" }).end(JSON.stringify(fail ? { error: { message: "no" } } : { messages: [{ id: `out${sent.length}` }] }));
      });
    }).listen(0, "127.0.0.1");
    await new Promise((r) => server.once("listening", r));
    Object.assign(process.env, {
      WHATSAPP_TOKEN: "t", WHATSAPP_PHONE_NUMBER_ID: "42", WHATSAPP_APP_SECRET: "s", WHATSAPP_VERIFY_TOKEN: "v",
      WHATSAPP_API_BASE: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    });
  });
  afterAll(() => void server.close());
  const call = (value: object, secret = "s") => {
    const raw = JSON.stringify({ entry: [{ changes: [{ value: { metadata: { phone_number_id: "42" }, ...value } }] }] });
    return hook(new Request("http://x/", { method: "POST", body: raw, headers: { "x-hub-signature-256": `sha256=${createHmac("sha256", secret).update(raw).digest("hex")}` } }));
  };
  const msg = (id: string, body: string) => ({ messages: [{ id, from: P, type: "text", text: { body } }] });

  it("verifies the handshake and signatures", async () => {
    expect(await verify(new Request("http://x/?hub.mode=subscribe&hub.verify_token=v&hub.challenge=99")).text()).toBe("99");
    expect(verify(new Request("http://x/?hub.mode=subscribe&hub.verify_token=bad")).status).toBe(403);
    expect((await call(msg("a0", "hi"), "wrong")).status).toBe(403);
    expect(count("wa_messages")).toBe(0);
  });
  it("sends the six-row list and records delivery status", async () => {
    mode = "ok";
    await call(msg("a1", "hi"));
    await kickOutbox();
    const list = sent.at(-1) as unknown as { interactive: { action: { sections: { rows: { title: string }[] }[] } } };
    const titles = list.interactive.action.sections[0].rows.map((r) => r.title);
    expect(titles).toHaveLength(6);
    expect(Math.max(...titles.map((t) => t.length))).toBeLessThanOrEqual(24);
    await call({ statuses: [{ id: `out${sent.length}`, status: "read" }] });
    expect(transcript(P).at(-1)!.status).toBe("read");
  });
  it("falls back to the text menu", async () => {
    mode = "no-interactive";
    await call(msg("a2", "menu"));
    await kickOutbox();
    expect(sent.at(-1)!.type).toBe("text");
  });
  it("logs a failed send and retries it", async () => {
    mode = "down";
    await call(msg("a3", "menu"));
    await kickOutbox();
    const job = () => db().prepare("SELECT status, attempts, last_error FROM outbox ORDER BY id DESC").get() as { status: string; attempts: number; last_error: string };
    expect(job()).toMatchObject({ status: "pending", attempts: 1 });
    expect(job().last_error).toContain("500");
    mode = "ok";
    db().exec("UPDATE outbox SET next_attempt_at = '2000-01-01'");
    await kickOutbox();
    expect(job().status).toBe("sent");
  });
});
