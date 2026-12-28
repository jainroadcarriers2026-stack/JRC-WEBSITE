"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { site, waLink } from "@/lib/site";
import { Logo, WaIcon } from "./Icons";

const NAV = [["/#services", "Services"], ["/#load", "Industries"], ["/#warehousing", "Warehousing"], ["/#contact", "Contact"]] as const;

export function Header() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [open]);
  if (path.startsWith("/admin")) return null;
  return (
    <header className="header">
      <div className="wide">
        <Link href="/" aria-label="JRC, Jain Road Carriers, home"><Logo /></Link>
        <button className="menu-btn" type="button" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>
          <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d={open ? "M4 4l12 12M16 4 4 16" : "M2 5h16M2 10h16M2 15h16"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          {open ? "Close" : "Menu"}
        </button>
        <nav id="nav" data-open={open} aria-label="Main">
          {NAV.map(([href, label]) => <Link key={href} href={href} onClick={() => setOpen(false)}>{label}</Link>)}
          {path !== "/logistics-quote" && <Link className="btn primary small" href="/logistics-quote">Get Logistics Quote</Link>}
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  const path = usePathname();
  if (path.startsWith("/admin")) return null;
  return (
    <footer className="footer">
      <div className="wide">
        <div><Logo /><p>{site.tagline}</p><p className="dim">Road transportation of goods and warehousing.</p></div>
        <address>
          <h2>Contact</h2>
          <a href={`mailto:${site.email}`}>{site.email}</a>
          <a href={`tel:${site.phoneE164}`}>{site.phoneDisplay}</a>
          <a href={waLink()} target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a>
        </address>
        <nav aria-label="Footer">
          <h2>Quotes</h2>
          <Link href="/logistics-quote">Get Logistics Quote</Link>
          <Link href="/warehousing-quote">Get Warehousing Quote</Link>
          <Link href="/privacy">Privacy Policy</Link>
        </nav>
      </div>
    </footer>
  );
}

/** Steps aside while someone is typing and whenever consent or submit controls are on screen. */
export function FloatingWhatsApp() {
  const path = usePathname();
  const [typing, setTyping] = useState(false);
  const [covered, setCovered] = useState(false);
  useEffect(() => {
    const field = (t: EventTarget | null) => t instanceof HTMLElement && t.matches("input:not([type=checkbox],[type=radio]), textarea, select");
    const on = (e: FocusEvent) => setTyping(field(e.target));
    const off = () => setTyping(false);
    addEventListener("focusin", on);
    addEventListener("focusout", off);
    return () => { removeEventListener("focusin", on); removeEventListener("focusout", off); };
  }, []);
  useEffect(() => {
    setCovered(false);
    const seen = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target);
      setCovered(seen.size > 0);
    });
    const scan = () => {
      for (const el of seen) if (!el.isConnected) { seen.delete(el); setCovered(seen.size > 0); }
      document.querySelectorAll(".keep-clear").forEach((el) => io.observe(el));
    };
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, [path]);
  if (path.startsWith("/admin")) return null;
  const hidden = typing || covered;
  return (
    <a className="float round" data-hidden={hidden} tabIndex={hidden ? -1 : 0} aria-hidden={hidden} href={waLink()} target="_blank" rel="noopener noreferrer">
      <WaIcon size={26} /><span>Chat on WhatsApp</span>
    </a>
  );
}

export const Motion = ({ children }: { children: ReactNode }) => <MotionConfig reducedMotion="user" transition={{ duration: 0.22, ease: "easeOut" }}>{children}</MotionConfig>;
