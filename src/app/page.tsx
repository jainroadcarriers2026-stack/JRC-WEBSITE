import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { Desk, Hero, LoadBuilder, WarehouseExplorer } from "@/components/Home";
import { Arrow } from "@/components/Icons";
import { TrustStrip } from "@/components/forms/QuotePage";

/** Drop JRC's own photographs into public/photos with these names and rebuild; until then the section is left out. */
const PHOTOS = [
  { file: "road.jpg", alt: "Jain Road Carriers truck on the road" },
  { file: "warehouse.jpg", alt: "Inside a Jain Road Carriers warehouse" },
].filter((p) => fs.existsSync(path.join(process.cwd(), "public", "photos", p.file)));

const STEPS = [
  ["Send your requirement", "A short form with only the essentials marked as required."],
  ["Keep your reference", "You get a JRC reference as soon as your enquiry is saved."],
  ["Receive your quotation", "Our team reviews the details and contacts you with a customised quotation."],
];

export default function Page() {
  return (
    <>
      <Hero />
      <div className="wide"><TrustStrip /></div>
      <section className="services" id="services">
        <div className="wide">
          <Link href="/logistics-quote" className="service">
            <h2>Road transportation</h2>
            <p>From mini trucks to 32-ft vehicles, open and closed trucks and trailers, for one-time loads or regular contracts.</p>
            <span>Get Logistics Quote<Arrow /></span>
          </Link>
          <Link href="/warehousing-quote" className="service">
            <h2>Warehousing</h2>
            <p>Storage from under 15 days to over a year, with loading, unloading and onward transport discussed to suit your goods.</p>
            <span>Get Warehousing Quote<Arrow /></span>
          </Link>
        </div>
      </section>
      <LoadBuilder />
      <WarehouseExplorer />
      {PHOTOS.length > 0 && (
        <section className="photos wide" aria-label="Our operations">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {PHOTOS.map((p) => <img key={p.file} src={`/photos/${p.file}`} alt={p.alt} loading="lazy" />)}
        </section>
      )}
      <section className="steps">
        <div className="wide">
          <h2>How your enquiry works</h2>
          <ol>{STEPS.map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}</ol>
        </div>
      </section>
      <Desk />
    </>
  );
}
