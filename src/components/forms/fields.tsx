"use client";
import { AnimatePresence, motion } from "motion/react";
import { useId, useRef, useState, type ReactNode } from "react";
import { todayIST } from "@/lib/validation";
import type { Enquiry } from "./useEnquiry";

type Base = { f: Enquiry; name: string; label: string; required?: boolean; hint?: string };

function Wrap({ f, name, label, required, hint, children, group }: Base & { children: ReactNode; group?: boolean }) {
  const error = f.errors[name];
  const Tag = group ? "div" : "label";
  return (
    <div className="field">
      <Tag className="label" id={`${name}-label`} {...(group ? {} : { htmlFor: name })}>
        {label}
        {required ? <span className="req" aria-hidden="true"> *</span> : <span className="opt"> (optional)</span>}
      </Tag>
      {children}
      {error ? <p className="error" id={`${name}-error`}><ErrorIcon />{error}</p> : hint ? <p className="hint" id={`${name}-hint`}>{hint}</p> : null}
    </div>
  );
}
const ErrorIcon = () => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M8 4.2v4.6M8 11.2v.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
);

const aria = ({ f, name, required, hint }: Base) => ({
  "aria-invalid": f.errors[name] ? true : undefined,
  "aria-required": required || undefined,
  "aria-describedby": f.errors[name] ? `${name}-error` : hint ? `${name}-hint` : undefined,
});

export function Text(p: Base & { type?: "text" | "email" | "tel"; placeholder?: string; autoComplete?: string; prefix?: string; maxLength?: number }) {
  const input = (
    <input id={p.name} name={p.name} type={p.type ?? "text"} inputMode={p.type === "tel" ? "tel" : p.type === "email" ? "email" : undefined}
      placeholder={p.placeholder} autoComplete={p.autoComplete ?? "off"} maxLength={p.maxLength ?? 120}
      value={String(p.f.values[p.name])} onChange={(e) => p.f.set(p.name, e.target.value)} {...aria(p)} />
  );
  return <Wrap {...p}>{p.prefix ? <div className="joined"><span className="prefix">{p.prefix}</span>{input}</div> : input}</Wrap>;
}

export function Select(p: Base & { options: readonly string[]; blank?: string }) {
  const v = String(p.f.values[p.name]);
  return (
    <Wrap {...p}>
      <select id={p.name} name={p.name} value={v} onChange={(e) => p.f.set(p.name, e.target.value)} {...aria(p)}>
        <option value="">{p.blank ?? "Select an option"}</option>
        {p.options.map((o) => <option key={o}>{o}</option>)}
      </select>
      {v === "Other" && <OtherText f={p.f} name={p.name} label={p.label} />}
    </Wrap>
  );
}

const OtherText = ({ f, name, label }: { f: Enquiry; name: string; label: string }) => (
  <input className="other" aria-label={`${label}: please specify`} placeholder="Please specify" maxLength={80}
    value={String(f.values[`${name}_other`] ?? "")} onChange={(e) => f.set(`${name}_other`, e.target.value)} />
);

/** Number with a unit. Units are radio buttons so none is assumed for the customer. */
export function Quantity(p: Base & { units: readonly string[]; disabled?: boolean; placeholder?: string }) {
  const unit = `${p.name}_unit`;
  return (
    <Wrap {...p}>
      <div className="joined quantity" data-disabled={p.disabled || undefined}>
        <input id={p.name} name={p.name} type="text" inputMode="decimal" placeholder={p.placeholder ?? "0"} maxLength={14} disabled={p.disabled}
          value={String(p.f.values[p.name])} onChange={(e) => p.f.set(p.name, e.target.value.replace(/[^\d.,]/g, ""))} {...aria(p)} />
        <div className="units" role="radiogroup" aria-label={`${p.label} unit`}>
          {p.units.map((u) => (
            <label key={u}>
              <input type="radio" name={unit} value={u} checked={p.f.values[unit] === u} disabled={p.disabled} onChange={() => p.f.set(unit, u)} />
              <span>{u}</span>
            </label>
          ))}
        </div>
      </div>
    </Wrap>
  );
}

export function DateChoice(p: Base) {
  const mode = String(p.f.values[`${p.name}_mode`]);
  return (
    <Wrap {...p}>
      <div className="date-choice">
        <select id={p.name} value={mode} {...(mode === "date" ? {} : aria(p))}
          onChange={(e) => { p.f.set(`${p.name}_mode`, e.target.value); p.f.set(p.name, e.target.value === "ASAP" ? "ASAP" : ""); }}>
          <option value="">Not decided</option>
          <option value="ASAP">ASAP</option>
          <option value="date">Select date</option>
        </select>
        {mode === "date" && (
          <input type="date" aria-label={`${p.label}, date`} min={todayIST()} value={String(p.f.values[p.name])}
            onChange={(e) => p.f.set(p.name, e.target.value)} {...aria(p)} />
        )}
      </div>
    </Wrap>
  );
}

export function Checks(p: Base & { options: readonly string[] }) {
  const v = p.f.values[p.name] as string[];
  const toggle = (o: string) =>
    p.f.set(p.name, v.includes(o) ? v.filter((x) => x !== o) : o === "None" ? ["None"] : [...v.filter((x) => x !== "None"), o]);
  return (
    <Wrap {...p} group>
      <div className="chips" role="group" aria-labelledby={`${p.name}-label`}>
        {p.options.map((o) => (
          <label key={o} className="chip">
            <input type="checkbox" checked={v.includes(o)} onChange={() => toggle(o)} />
            <span>{o}</span>
          </label>
        ))}
      </div>
      {v.includes("Other") && <OtherText f={p.f} name={p.name} label={p.label} />}
    </Wrap>
  );
}

export function Check({ f, name, children }: { f: Enquiry; name: string; children: ReactNode }) {
  const error = f.errors[name];
  return (
    <div className="check-row">
      <label className="check">
        <input type="checkbox" id={name} name={name} checked={Boolean(f.values[name])} onChange={(e) => f.set(name, e.target.checked)}
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${name}-error` : undefined} />
        <span>{children}</span>
      </label>
      {error && <p className="error" id={`${name}-error`}><ErrorIcon />{error}</p>}
    </div>
  );
}

/** Free text with searchable suggestions. Anything typed is accepted. */
export function Combobox(p: Base & { options: readonly string[]; placeholder?: string }) {
  const list = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [typed, setTyped] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const value = String(p.f.values[p.name]);
  const shown = typed && value ? p.options.filter((o) => o.toLowerCase().includes(value.toLowerCase())) : p.options;
  const pick = (o: string) => {
    p.f.set(p.name, o === "Other" ? "" : o);
    setOpen(false);
    setActive(-1);
    input.current?.focus();
  };
  const key = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return setOpen(true);
      const n = shown.length;
      if (n) setActive((a) => (e.key === "ArrowDown" ? (a + 1) % n : (a <= 0 ? n : a) - 1));
    } else if (e.key === "Enter" && open && active >= 0 && shown[active]) {
      e.preventDefault();
      pick(shown[active]);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      setOpen(false);
    }
  };
  const visible = open && shown.length > 0;
  return (
    <Wrap {...p}>
      <div className="combo" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
        <input ref={input} id={p.name} name={p.name} role="combobox" aria-expanded={visible} aria-controls={list} aria-autocomplete="list"
          aria-activedescendant={visible && active >= 0 ? `${list}-${active}` : undefined}
          autoComplete="off" placeholder={p.placeholder} maxLength={160} value={value} onKeyDown={key}
          onClick={() => { setTyped(false); setOpen(true); }}
          onChange={(e) => { p.f.set(p.name, e.target.value); setTyped(true); setOpen(true); setActive(-1); }} {...aria(p)} />
        <svg className="caret" viewBox="0 0 12 8" width="12" height="8" aria-hidden="true"><path d="m1 1.5 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
        <ul id={list} role="listbox" aria-label={`${p.label} suggestions`} hidden={!visible}>
          {shown.map((o, i) => (
            <li key={o} id={`${list}-${i}`} role="option" aria-selected={i === active} onPointerDown={(e) => e.preventDefault()} onClick={() => pick(o)}>
              {o === "Other" ? "Other: type your own" : o}
            </li>
          ))}
        </ul>
      </div>
    </Wrap>
  );
}

export function Reveal({ show, children, id }: { show: boolean; children: ReactNode; id?: string }) {
  const [settled, setSettled] = useState(show);
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div id={id} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.22, ease: "easeOut" }} style={{ overflow: settled ? "visible" : "hidden" }}
          onAnimationStart={() => setSettled(false)} onAnimationComplete={() => setSettled(true)}>
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
