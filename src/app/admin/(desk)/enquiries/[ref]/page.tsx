import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/server/auth";
import { deliveries, getEnquiry, history, STATUSES } from "@/lib/server/enquiries";
import { enquiryRows, ist } from "@/lib/server/format";
import { removeEnquiry, retry, updateStatus } from "../../../actions";

export default async function Page({ params }: { params: Promise<{ ref: string }> }) {
  await requireAdmin();
  const e = getEnquiry((await params).ref);
  if (!e) notFound();
  return (
    <>
      <p><Link href="/admin">All enquiries</Link></p>
      <h1>{e.reference}</h1>
      <div className="admin-cols">
        <dl className="card details">{enquiryRows(e).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <div>
          <form action={updateStatus} className="card stack">
            <h2>Status: {e.status}</h2>
            <input type="hidden" name="ref" value={e.reference} />
            <select key={e.status} name="status" defaultValue={e.status} aria-label="New status">{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
            <input name="note" placeholder="Note (optional)" aria-label="Note" maxLength={1000} />
            <button className="btn primary">Update status</button>
            <ul className="log">{history(e.id).map((h) => <li key={h.at + h.status}><b>{h.status}</b> {h.note}<small>{ist(h.at)}</small></li>)}</ul>
          </form>
          <div className="card stack">
            <h2>Notifications</h2>
            {deliveries(e.id).map((d) => (
              <form action={retry} key={d.id}>
                <input type="hidden" name="job" value={d.id} />
                <p>{d.channel}: {d.status}, {d.attempts} attempt{d.attempts === 1 ? "" : "s"}{d.last_error && <small>{d.last_error}</small>}</p>
                {d.status !== "sent" && <button className="btn outline">Send now</button>}
              </form>
            ))}
          </div>
          <form action={removeEnquiry} className="card stack">
            <h2>Delete</h2>
            <input type="hidden" name="ref" value={e.reference} />
            <label className="check"><input type="checkbox" name="confirm" required /><span>Permanently delete this enquiry and its history</span></label>
            <button className="btn outline">Delete enquiry</button>
          </form>
        </div>
      </div>
    </>
  );
}
