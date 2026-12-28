import type { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

/**
 * SQLite through Node's built-in driver: no native module to compile, one file to back up.
 * The app must run as a single process on a host with a persistent disk.
 */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS enquiries (
  id INTEGER PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL,
  team TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'New',
  name TEXT NOT NULL,
  company TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  fields TEXT NOT NULL,
  source TEXT NOT NULL,
  consent_at TEXT NOT NULL,
  marketing_consent INTEGER NOT NULL DEFAULT 0,
  idempotency_key TEXT UNIQUE,
  fingerprint TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS enquiries_fingerprint ON enquiries (fingerprint, created_at);
CREATE TABLE IF NOT EXISTS status_history (
  id INTEGER PRIMARY KEY,
  enquiry_id INTEGER NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS outbox (
  id INTEGER PRIMARY KEY,
  channel TEXT NOT NULL,
  enquiry_id INTEGER REFERENCES enquiries(id) ON DELETE CASCADE,
  payload TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TEXT NOT NULL,
  last_error TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  sent_at TEXT
);
CREATE INDEX IF NOT EXISTS outbox_due ON outbox (status, next_attempt_at);
CREATE TABLE IF NOT EXISTS wa_sessions (
  phone TEXT PRIMARY KEY,
  mode TEXT NOT NULL DEFAULT 'bot',
  needs_agent INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL DEFAULT '{}',
  last_inbound_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS wa_messages (
  id INTEGER PRIMARY KEY,
  wamid TEXT UNIQUE,
  phone TEXT NOT NULL,
  direction TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT '',
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS wa_messages_phone ON wa_messages (phone, id);
`;

// Kept on globalThis so the background worker and route bundles share one connection.
const g = globalThis as unknown as { __jrcDb?: DatabaseSync; __jrcDepth?: number };

export function db(): DatabaseSync {
  if (g.__jrcDb) return g.__jrcDb;
  const file = process.env.DATABASE_PATH || path.join(process.cwd(), "data", "jrc.db");
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const sqlite = process.getBuiltinModule("node:sqlite");
  const conn = new sqlite.DatabaseSync(file);
  conn.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA secure_delete = ON;");
  conn.exec(SCHEMA);
  return (g.__jrcDb = conn);
}

/** Synchronous, nestable transaction. */
export function tx<T>(fn: () => T): T {
  const conn = db();
  const depth = g.__jrcDepth ?? 0;
  const sp = `sp${depth}`;
  conn.exec(depth ? `SAVEPOINT ${sp}` : "BEGIN IMMEDIATE");
  g.__jrcDepth = depth + 1;
  try {
    const out = fn();
    conn.exec(depth ? `RELEASE ${sp}` : "COMMIT");
    return out;
  } catch (e) {
    conn.exec(depth ? `ROLLBACK TO ${sp}; RELEASE ${sp}` : "ROLLBACK");
    throw e;
  } finally {
    g.__jrcDepth = depth;
  }
}

export const now = () => new Date().toISOString();
