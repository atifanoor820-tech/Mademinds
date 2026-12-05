"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { PALETTE, DEFAULT_THEME, applyTheme, savedTheme } from "./theme";
import { THEME_COPY } from "./ThemePicker";
import { useLang } from "@/i18n";

const SEEN_KEY = "mm-theme-dock-seen";

const DOCK = {
  en: { title: "Pick your colour", note: "Try your brand colour on this page. Saved on this device.", done: "Done", open: "Change colour" },
  es: { title: "Elige tu color", note: "Prueba el color de tu marca en esta página. Se guarda en este dispositivo.", done: "Listo", open: "Cambiar color" },
  ar: { title: "اختر لونك", note: "جرّب لون علامتك على هذه الصفحة. يُحفظ على هذا الجهاز.", done: "تم", open: "تغيير اللون" },
  ur: { title: "اپنا رنگ چنیں", note: "اس صفحے پر اپنے برانڈ کا رنگ آزمائیں۔ یہ اسی ڈیوائس پر محفوظ رہے گا۔", done: "ہو گیا", open: "رنگ بدلیں" },
  hi: { title: "अपना रंग चुनें", note: "इस पेज पर अपने ब्रांड का रंग आज़माएँ। यह इसी डिवाइस पर सेव रहेगा।", done: "हो गया", open: "रंग बदलें" },
};

/* Bottom-right colour widget — opens once like a cookie notice, then lives as a small button. */
export default function ThemeDock() {
  const { lang } = useLang();
  const d = DOCK[lang] || DOCK.en;
  const names = (THEME_COPY[lang] || THEME_COPY.en).names;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(DEFAULT_THEME);
  const ref = useRef(null);

  useEffect(() => {
    setActive(savedTheme());
    const onChange = (e) => setActive(e.detail);
    window.addEventListener("mm-theme-change", onChange);

    let seen = false;
    try {
      seen = !!localStorage.getItem(SEEN_KEY);
    } catch {}
    const timer = seen ? null : setTimeout(() => setOpen(true), 2500);

    return () => {
      window.removeEventListener("mm-theme-change", onChange);
      if (timer) clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && close();
    const onDown = (e) => !ref.current?.contains(e.target) && close();
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  const close = () => {
    setOpen(false);
    try {
      localStorage.setItem(SEEN_KEY, "1");
    } catch {}
  };

  const cur = PALETTE.find((p) => p.key === active) || PALETTE[0];

  return (
    <div className={`tdock ${open ? "is-open" : ""}`} ref={ref}>
      <div className="tdock__card" role="dialog" aria-label={d.title} aria-hidden={!open}>
        <div className="tdock__head">
          <span className="tdock__icon">
            <Icon name="palette" size={18} />
          </span>
          <div>
            <p className="tdock__title">{d.title}</p>
            <p className="tdock__note">{d.note}</p>
          </div>
        </div>
        <div className="tdock__grid" role="radiogroup" aria-label={d.title}>
          {PALETTE.map((p) => (
            <button
              key={p.key}
              role="radio"
              aria-checked={active === p.key}
              aria-label={names[p.key]}
              title={names[p.key]}
              tabIndex={open ? 0 : -1}
              className={`tdock__sw ${active === p.key ? "is-on" : ""}`}
              style={{ "--sw": p.hex }}
              onClick={() => applyTheme(p.key)}
            >
              {active === p.key && <Icon name="check" size={13} stroke={2.8} />}
            </button>
          ))}
        </div>
        <p className="tdock__current">
          <i style={{ background: cur.hex }} />
          {names[cur.key]}
          <code dir="ltr">{cur.hex}</code>
        </p>
        <div className="tdock__actions">
          <button
            className="tdock__reset"
            tabIndex={open ? 0 : -1}
            onClick={() => applyTheme(DEFAULT_THEME)}
            disabled={active === DEFAULT_THEME}
          >
            {(THEME_COPY[lang] || THEME_COPY.en).reset}
          </button>
          <button className="tdock__done" tabIndex={open ? 0 : -1} onClick={close}>
            {d.done}
          </button>
        </div>
      </div>

      <button
        className="tdock__fab"
        aria-label={d.open}
        aria-expanded={open}
        title={d.open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <span className="tdock__ring" style={{ background: cur.hex }} />
        <Icon name={open ? "close" : "palette"} size={20} />
      </button>
    </div>
  );
}
