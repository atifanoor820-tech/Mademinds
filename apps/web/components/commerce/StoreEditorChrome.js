"use client";

import "../../app/store-start.css";
import { useEffect, useId, useRef, useState } from "react";
import { Monitor, Search, Smartphone, X } from "lucide-react";

/** Button with a small menu. items: [{ label, icon, onClick, danger, disabled }]; falsy items are left out. */
export function MenuButton({ className, label, items, align = "left", children }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const button = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    root.current.querySelector("[role=menuitem]:not(:disabled)")?.focus();
    const away = (e) => !root.current?.contains(e.target) && setOpen(false);
    document.addEventListener("pointerdown", away);
    window.addEventListener("blur", away); // a click inside a preview frame
    return () => {
      document.removeEventListener("pointerdown", away);
      window.removeEventListener("blur", away);
    };
  }, [open]);
  const onKeyDown = (e) => {
    if (!open) return;
    if (e.key === "Escape") {
      e.stopPropagation();
      setOpen(false);
      button.current.focus();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const all = [...root.current.querySelectorAll("[role=menuitem]:not(:disabled)")];
      all[(all.indexOf(document.activeElement) + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
    } else if (e.key === "Tab") setOpen(false);
  };
  return (
    <div className="stMenu" ref={root} onKeyDown={onKeyDown}>
      <button type="button" ref={button} className={className} aria-haspopup="menu" aria-expanded={open} aria-label={label} onClick={() => setOpen((v) => !v)}>
        {children}
      </button>
      {open && (
        <div className={`stMenu__list stMenu__list--${align}`} role="menu" aria-label={label}>
          {items.filter(Boolean).map(({ label: text, icon: Icon, onClick, danger, disabled }) => (
            <button
              key={text}
              type="button"
              role="menuitem"
              disabled={disabled}
              className={danger ? "is-danger" : ""}
              onClick={() => {
                setOpen(false);
                button.current.focus();
                onClick();
              }}
            >
              {Icon && <Icon size={15} aria-hidden="true" />} {text}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** "Jump to…": finds pages, sections and settings. targets: [{ id, label, note, go }]. */
export function JumpTo({ targets }) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const input = useRef(null);
  const list = useId();
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const found = targets.filter((t) => words.every((w) => `${t.label} ${t.note}`.toLowerCase().includes(w))).slice(0, 40);
  const current = Math.min(at, found.length - 1);

  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "k") return;
      e.preventDefault();
      input.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const pick = (target) => {
    setText("");
    setAt(0);
    setOpen(false);
    input.current.blur();
    target.go();
  };
  const onKeyDown = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (found.length) setAt((current + (e.key === "ArrowDown" ? 1 : -1) + found.length) % found.length);
    } else if (e.key === "Enter" && found[current]) pick(found[current]);
    else if (e.key === "Escape") input.current.blur();
  };
  useEffect(() => {
    if (open) document.getElementById(`${list}-${current}`)?.scrollIntoView({ block: "nearest" });
  }, [open, current, list]);

  return (
    <div className="seJump">
      <label className="sePill seJump__box">
        <Search size={15} aria-hidden="true" />
        <input
          ref={input}
          role="combobox"
          aria-label="Jump to a page, section or setting"
          aria-expanded={open}
          aria-controls={list}
          aria-activedescendant={open && found.length ? `${list}-${current}` : undefined}
          placeholder="Jump to…"
          value={text}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onChange={(e) => {
            setText(e.target.value);
            setAt(0);
          }}
          onKeyDown={onKeyDown}
        />
      </label>
      {open && (
        <ul className="seJump__list" id={list} role="listbox" aria-label="Places in your store">
          {found.map((t, i) => (
            <li key={t.id} id={`${list}-${i}`} role="option" aria-selected={i === current} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(t)}>
              <span>{t.label}</span> <small>{t.note}</small>
            </li>
          ))}
          {!found.length && <li className="seJump__none">Nothing found</li>}
        </ul>
      )}
    </div>
  );
}

export function DeviceSwitch({ device, onChange }) {
  return (
    <div className="seDevices" role="group" aria-label="Screen size">
      <button type="button" aria-pressed={device === "desktop"} onClick={() => onChange("desktop")} aria-label="Computer">
        <Monitor size={16} />
      </button>
      <button type="button" aria-pressed={device === "phone"} onClick={() => onChange("phone")} aria-label="Phone">
        <Smartphone size={16} />
      </button>
    </div>
  );
}

/** One page at its real size, without the editor around it. */
export function PlayPreview({ pages, start, device: first, onClose }) {
  const [id, setId] = useState(start);
  const [device, setDevice] = useState(first);
  const page = pages.find((p) => p.id === id);
  const close = useRef(null);
  useEffect(() => {
    close.current.focus();
  }, []);
  const onKey = (e) => {
    if (e.key === "Escape") onClose();
  };
  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  return (
    <div className="sePlay" role="dialog" aria-modal="true" aria-label="Full preview">
      <div className="sePlay__bar">
        <select className="seInput" aria-label="Page" value={id} onChange={(e) => setId(e.target.value)}>
          {pages.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <DeviceSwitch device={device} onChange={setDevice} />
        <button type="button" ref={close} className="seBtn" onClick={onClose}>
          <X size={14} /> Close
        </button>
      </div>
      <div className={`sePlay__stage sePlay__stage--${device}`}>
        <iframe key={`${id}:${device}`} src={page.src} title={`${page.label} at full size`} onLoad={(e) => e.currentTarget.contentWindow.addEventListener("keydown", onKey)} />
      </div>
    </div>
  );
}
