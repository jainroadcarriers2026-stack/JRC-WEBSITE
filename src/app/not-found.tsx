import Link from "next/link";

export default function NotFound() {
  return (
    <div className="prose">
      <h1>This page does not exist</h1>
      <p>The address may have changed. You can start again from the homepage or go straight to a quote.</p>
      <div className="actions"><Link className="btn primary" href="/">Go to homepage</Link><Link className="btn outline" href="/logistics-quote">Get Logistics Quote</Link></div>
    </div>
  );
}
