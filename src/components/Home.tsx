"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import { MENU } from "@/lib/messages";
import { site, waLink } from "@/lib/site";
import { INDUSTRIES } from "./three/industry";
import type { Storage } from "./three/WarehouseScene";
import { Arrow, WaIcon } from "./Icons";

const HeroScene = dynamic(() => import("./three/HeroScene"), { ssr: false, loading: () => <div className="stage hero-stage"><img src="/posters/hero.webp" alt="" className="stage-poster" /></div> });
const LoadScene = dynamic(() => import("./three/LoadScene"), { ssr: false, loading: () => <div className="stage load-stage" /> });
const WarehouseScene = dynamic(() => import("./three/WarehouseScene"), { ssr: false, loading: () => <div className="stage house-stage" /> });

export const Hero = () => (
  <section className="hero">
    <HeroScene />
    <div className="wide">
      <div className="hero-copy">
        <h1>Moving Industry by Road. Storing Value with Trust.</h1>
        <p className="lead">Road transportation and warehousing for metals, paper, defence, railways, hospitality and paints.</p>
        <div className="actions">
          <Link className="btn primary" href="/logistics-quote">Get Logistics Quote</Link>
          <Link className="btn dark" href="/warehousing-quote">Get Warehousing Quote</Link>
        </div>
      </div>
    </div>
  </section>
);

/** Single-choice pills with roving focus and a sliding marker. */
function Pills<T extends string | number>({ label, options, value, onChange, id }: {
  label: string; id: string; value: T; options: readonly { value: T; label: string }[]; onChange: (v: T) => void;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const key = (e: React.KeyboardEvent, i: number) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const n = (i + step + options.length) % options.length;
    onChange(options[n].value);
    refs.current[n]?.focus();
  };
  return (
    <div className="pills-group">
      <span id={id} className="pills-label">{label}</span>
      <div className="pills" role="radiogroup" aria-labelledby={id}>
        {options.map((o, i) => (
          <button key={o.value} ref={(el) => { refs.current[i] = el; }} type="button" role="radio" aria-checked={o.value === value} tabIndex={o.value === value ? 0 : -1}
            onClick={() => onChange(o.value)} onKeyDown={(e) => key(e, i)}>
            {o.value === value && <motion.span layoutId={`${id}-mark`} className="pill-mark" />}
            <span>{o.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const LENGTHS = [14, 17, 19, 20, 22, 24, 32];

export function LoadBuilder() {
  const [industry, setIndustry] = useState(INDUSTRIES[0].id);
  const [feet, setFeet] = useState(24);
  const [body, setBody] = useState<"open" | "closed">("open");
  const chosen = INDUSTRIES.find((i) => i.id === industry)!;
  const query = new URLSearchParams({ material: chosen.material, vehicle: `${feet}-ft truck` });
  return (
    <section className="load" id="load">
      <div className="wide">
        <div className="load-head">
          <h2>Build your load</h2>
          <p>Choose what you move and the vehicle you have in mind. If you are not sure, our team can recommend one.</p>
        </div>
        <LoadScene className="load-stage" industry={industry} feet={feet} body={body} />
        <div className="load-panel">
          <Pills id="p-ind" label="Cargo" value={industry} onChange={setIndustry} options={INDUSTRIES.map((i) => ({ value: i.id, label: i.name }))} />
          <Pills id="p-len" label="Length" value={feet} onChange={setFeet} options={LENGTHS.map((l) => ({ value: l, label: `${l} ft` }))} />
          <Pills id="p-body" label="Body" value={body} onChange={setBody} options={[{ value: "open", label: "Open" }, { value: "closed", label: "Closed" }]} />
          <div className="load-go keep-clear">
            <p aria-live="polite"><strong>{chosen.note}</strong> on a {feet}-ft {body} truck</p>
            <Link className="btn dark" href={`/logistics-quote?${query}`}>Quote this load<Arrow /></Link>
          </div>
        </div>
        <p className="fine">Illustration only, not to scale for loading. Vehicle availability is confirmed with your quotation.</p>
      </div>
    </section>
  );
}

const STORAGE: { value: Storage; label: string; option: string; text: string }[] = [
  { value: "rack", label: "Pallet / rack", option: "Pallet / rack", text: "Palletised goods held on racking, with each pallet reachable from the aisle." },
  { value: "floor", label: "Floor", option: "Floor", text: "Goods stacked in blocks on the floor, suited to uniform or stackable material." },
  { value: "shared", label: "Shared", option: "Shared", text: "Your goods share a building with other customers, so you take only the space you need." },
  { value: "dedicated", label: "Dedicated", option: "Dedicated", text: "An area set aside for your goods alone." },
  { value: "industrial", label: "Industrial", option: "Industrial", text: "Space for heavy material such as coils and sections." },
];

export function WarehouseExplorer() {
  const [kind, setKind] = useState<Storage>("rack");
  const s = STORAGE.find((x) => x.value === kind)!;
  return (
    <section className="house" id="warehousing">
      <div className="wide">
        <div className="house-copy">
          <h2>More than storage. Space for growth.</h2>
          <p>1,00,000 sq. ft. of warehouse space. Pick a storage type to see how the floor is arranged.</p>
          <Pills id="p-sto" label="Storage type" value={kind} onChange={setKind} options={STORAGE} />
          <div className="house-text" aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              <motion.p key={kind} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>{s.text}</motion.p>
            </AnimatePresence>
          </div>
          <Link className="btn primary" href={`/warehousing-quote?${new URLSearchParams({ storage_type: s.option })}`}>Get Warehousing Quote</Link>
          <p className="fine">Illustration only. Storage types and handling are subject to actual facility capability.</p>
        </div>
        <WarehouseScene className="house-stage" kind={kind} />
      </div>
    </section>
  );
}

const ASK = ["", "", "track my shipment", "schedule a warehouse visit", "become a transport partner", "speak to your team"];
const DETAIL = [
  "Send your route, cargo and weight.",
  "Send your location, space and duration.",
  "Have your LR or consignment number ready. Our team verifies it before sharing details.",
  "Suggest a location, date and time. Our team confirms the appointment.",
  "Tell us about your vehicles and routes.",
  "Describe what you need and when to call you.",
];

export const Desk = () => (
  <section className="desk" id="contact">
    <div className="wide">
      <div className="desk-head">
        <h2>How may we assist you today?</h2>
        <p>The first two open a short form. The rest open WhatsApp with a message ready; tap Send to reach us.</p>
        <a className="btn wa" href={waLink()} target="_blank" rel="noopener noreferrer"><WaIcon />Chat on WhatsApp</a>
        <dl className="contact-lines">
          <div><dt>Phone and WhatsApp</dt><dd><a href={`tel:${site.phoneE164}`}>{site.phoneDisplay}</a></dd></div>
          <div><dt>Email</dt><dd><a href={`mailto:${site.email}`}>{site.email}</a></dd></div>
        </dl>
      </div>
      <ul className="desk-list">
        {MENU.map((m, i) => {
          const inner = <><span><b>{m}</b><small>{DETAIL[i]}</small></span>{i < 2 ? <Arrow /> : <WaIcon size={20} />}</>;
          return (
            <li key={m}>
              {i < 2
                ? <Link href={i ? "/warehousing-quote" : "/logistics-quote"}>{inner}</Link>
                : <a href={waLink(`Hello JRC Team, I would like to ${ASK[i]}.`)} target="_blank" rel="noopener noreferrer">{inner}</a>}
            </li>
          );
        })}
      </ul>
    </div>
  </section>
);
