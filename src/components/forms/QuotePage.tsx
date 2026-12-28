import Link from "next/link";
import type { ReactNode } from "react";
import { trust } from "@/lib/site";

export function QuoteIntro({ title, lead, copy, scene }: { title: string; lead: string; copy: string; scene: ReactNode }) {
  return (
    <section className="quote-intro">
      <div className="quote-wrap">
        <div className="quote-copy">
          <Link href="/" className="back"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M13 8H3m4-4L3 8l4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>Back to home</Link>
          <h1>{title}</h1>
          <p className="lead"><strong>{lead}</strong> {copy}</p>
        </div>
        {scene}
      </div>
    </section>
  );
}

export const TrustStrip = () => (
  <dl className="trust">{trust.map((t) => <div key={t.value}><dt>{t.label}</dt><dd>{t.value}</dd></div>)}</dl>
);
