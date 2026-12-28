import Link from "next/link";
import { requireAdmin } from "@/lib/server/auth";
import { listSessions } from "@/lib/server/conversations";
import { listEnquiries, STATUSES, TYPES } from "@/lib/server/enquiries";
import { ist } from "@/lib/server/format";
import { emailConfigured } from "@/lib/server/outbox";

export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string; status?: string; q?: string }> }) {
  await requireAdmin();
  const p = await searchParams;
  const filter = { type: String(p.type ?? ""), status: String(p.status ?? ""), q: String(p.q ?? "") };
  const leads = listEnquiries(filter);
  const chats = listSessions();
  return (
    <>
      <h1>Enquiries</h1>
      {!emailConfigured() && <p className="note">Email is not set up on this server. Leads are saved here, and their notifications will send once it is.</p>}
      <form className="filters">
        <input name="q" defaultValue={filter.q} placeholder="Reference, name, company or phone" aria-label="Search" />
        <select name="type" defaultValue={filter.type} aria-label="Type"><option value="">All types</option>{Object.entries(TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</select>
        <select name="status" defaultValue={filter.status} aria-label="Status"><option value="">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <button className="btn dark">Filter</button>
      </form>
      <div className="table">
        <table>
          <thead><tr><th>Reference</th><th>Type</th><th>Name</th><th>Phone</th><th>Status</th><th>Email</th><th>Received</th></tr></thead>
          <tbody>
            {leads.map((e) => (
              <tr key={e.id}>
                <td><Link href={`/admin/enquiries/${e.reference}`}>{e.reference}</Link></td>
                <td>{TYPES[e.type].label}</td><td>{e.name}{e.company && <small>{e.company}</small>}</td><td>{e.phone}</td><td>{e.status}</td><td>{e.email_status}</td><td>{ist(e.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!leads.length && <p className="empty">No enquiries match. New ones appear here as soon as they are submitted.</p>}
      </div>
      {chats.length > 0 && (
        <>
          <h2>WhatsApp conversations</h2>
          <div className="table">
            <table>
              <thead><tr><th>Customer</th><th>Handled by</th><th>Last message</th></tr></thead>
              <tbody>{chats.map((c) => <tr key={c.phone}><td><Link href={`/admin/chats/${c.phone}`}>+{c.phone}</Link></td><td>{c.mode === "agent" ? "Agent" : c.needs_agent ? "Bot, agent requested" : "Bot"}</td><td>{ist(c.last_inbound_at)}</td></tr>)}</tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
