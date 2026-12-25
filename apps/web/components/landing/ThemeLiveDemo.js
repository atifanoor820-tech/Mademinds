"use client";

import "../../app/themes-landing.css";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Monitor, Smartphone, X } from "lucide-react";
import { CAT_LABEL } from "./themesData";

/* Interactive live store inside a laptop (desktop) or phone frame. */
const WORDS = { desktop: "Desktop", mobile: "Mobile", device: "Preview device", newTab: "Open in new tab", close: "Close demo", loading: "Loading live store…" };

export default function ThemeLiveDemo({ theme, onClose, onUse, useLabel = "Use this theme", words }) {
  const w = { ...WORDS, title: `${theme.name} live demo`, category: CAT_LABEL[theme.category], ...words };
  // Phones open straight into the phone frame; a scaled-down laptop is unreadable there.
  const [device, setDevice] = useState(() =>
    typeof window !== "undefined" && window.innerWidth < 768 ? "mobile" : "desktop",
  );
  const boxRef = useRef(null);
  const [scale, setScale] = useState(1);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box || device !== "desktop") return undefined;
    const ro = new ResizeObserver(() => setScale(Math.min(1, box.clientWidth / 1440)));
    ro.observe(box);
    return () => ro.disconnect();
  }, [device]);

  useEffect(() => setLoaded(false), [device, theme.id]);

  const frame = (
    <iframe
      key={`${theme.id}-${device}`}
      src={theme.url}
      title={w.title}
      onLoad={() => setLoaded(true)}
      className="thl-demo__iframe"
      style={device === "desktop" ? { width: 1440, height: 930, transform: `scale(${scale})` } : { width: 390, height: 800 }}
    />
  );

  return (
    <div className="thl-demo" role="dialog" aria-modal="true" aria-label={w.title} onClick={onClose}>
      <div className="thl-demo__bar" onClick={(e) => e.stopPropagation()}>
        <div className="thl-demo__title">
          <b>{theme.name}</b>
          <span>{w.category}</span>
        </div>
        <div className="thl-seg" role="group" aria-label={w.device}>
          <button type="button" aria-pressed={device === "desktop"} className={device === "desktop" ? "is-active" : ""} onClick={() => setDevice("desktop")}>
            <Monitor size={14} /> {w.desktop}
          </button>
          <button type="button" aria-pressed={device === "mobile"} className={device === "mobile" ? "is-active" : ""} onClick={() => setDevice("mobile")}>
            <Smartphone size={14} /> {w.mobile}
          </button>
        </div>
        <div className="thl-demo__actions">
          <a className="thl-btn thl-btn--ghost thl-hide-sm" href={theme.url} target="_blank" rel="noreferrer">
            {w.newTab} <ArrowUpRight size={14} />
          </a>
          {onUse ? (
            <button type="button" className="thl-btn thl-btn--accent" onClick={() => onUse(theme)}>
              {useLabel}
            </button>
          ) : (
            <Link href="/start" className="thl-btn thl-btn--accent">
              {useLabel}
            </Link>
          )}
          <button type="button" className="thl-demo__close" aria-label={w.close} onClick={onClose}>
            <X size={18} />
          </button>
        </div>
      </div>

      <div className="thl-demo__stage" onClick={(e) => e.stopPropagation()}>
        {device === "desktop" ? (
          <div className="thl-mac">
            <div className="thl-mac__lid">
              <span className="thl-mac__cam" />
              <div ref={boxRef} className="thl-mac__screen" style={{ height: 930 * scale }}>
                {!loaded && <div className="thl-demo__loading">{w.loading}</div>}
                {frame}
              </div>
            </div>
            <div className="thl-mac__base">
              <span />
            </div>
          </div>
        ) : (
          <div className="thl-phone">
            <span className="thl-phone__island" />
            <div className="thl-phone__screen">
              {!loaded && <div className="thl-demo__loading">{w.loading}</div>}
              {frame}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
