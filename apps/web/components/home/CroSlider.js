"use client";

import { useEffect, useRef, useState } from "react";
import { Banknote, ChevronLeft, ChevronRight, RotateCcw, ShieldCheck } from "lucide-react";
import { ASSETS, CONTENT, fill } from "./homeContent";
import { PITCH } from "./pitchCopy";
import { Lines, WhatsAppIcon } from "./Brand";
import { clamp, useReducedMotion, useSeen } from "./hooks";

// Where each marker sits on the slider, in %: [x, y] on wide screens, [x, y] on phones.
const MARKERS = [
  { wide: [15, 36], phone: [14, 26] },
  { wide: [42, 21], phone: [26, 55] },
  { wide: [47, 60], phone: [34, 71.5] },
  { wide: [57, 81], phone: [86, 91] },
  { wide: [73, 66], phone: null },
  { wide: [89, 76], phone: [84, 78] },
];

function Photo({ className }) {
  return ASSETS.DEMO_PRODUCT ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={ASSETS.DEMO_PRODUCT} alt="" className={className} loading="lazy" decoding="async" draggable={false} />
  ) : (
    <span className={className} />
  );
}

function Before() {
  if (ASSETS.BEFORE_SHOT) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={ASSETS.BEFORE_SHOT} alt="" className="hm-ba__shot" draggable={false} />;
  }
  return (
    <div className="hm-old">
      <p className="hm-old__nav">Rawal Kurta House <span>home | shop | about | contact | blog</span></p>
      <div className="hm-old__body">
        <Photo className="hm-old__photo" />
        <div className="hm-old__text">
          <h4>Cotton Kurta Dark Green Mens New</h4>
          <p>
            This is a good quality kurta made from cotton. It can be worn on many occasions. Price is Rs 4,900 and it comes in
            small, medium and large, please write the size in the order notes. Delivery takes some days. Wash with cold water.
            For more information about this product read our other pages or send an email.
          </p>
          <p>Colour may be different from the picture. Contact us for returns.</p>
          <span className="hm-old__buy">Add to cart</span>
        </div>
        <div className="hm-old__form">
          <b>Checkout (step 1 of 4)</b>
          {["First name", "Last name", "Company", "Email", "Confirm email", "Address line 1", "Address line 2", "Postcode", "Fax"].map((f) => (
            <span key={f}>{f}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

function After() {
  if (ASSETS.AFTER_SHOT) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={ASSETS.AFTER_SHOT} alt="" className="hm-ba__shot" draggable={false} />;
  }
  return (
    <div className="hm-new">
      <div className="hm-new__gallery">
        <Photo />
        <span><i /><i /><i /><i /></span>
      </div>
      <div className="hm-new__info">
        <h4>Green cotton kurta</h4>
        <p className="hm-new__price">Rs 4,900 <span>Free delivery</span></p>
        <div className="hm-new__chips">
          {["S", "M", "L", "XL"].map((s) => <span key={s} className={s === "M" ? "is-on" : ""}>{s}</span>)}
          <i style={{ background: "#4b5145" }} />
          <i style={{ background: "#c9b48f" }} />
        </div>
        <ul>
          <li><Banknote /> Cash on delivery</li>
          <li><RotateCcw /> Easy returns</li>
          <li><ShieldCheck /> Secure checkout</li>
        </ul>
        <p className="hm-new__note">Soft handloom cotton, cut for warm days.</p>
      </div>
      <div className="hm-new__checkout">
        <b>Checkout</b>
        <span>Name</span>
        <span>Phone</span>
        <span>City</span>
        <p><i /> Cash on delivery</p>
        <p className="hm-new__total">Total <b>Rs 4,900</b></p>
        <em>Place order</em>
      </div>
      <div className="hm-new__bar">
        <p>Green cotton kurta · M <b>Rs 4,900</b></p>
        <span>Add to cart</span>
      </div>
      <div className="hm-new__chat"><WhatsAppIcon size="2.2rem" /></div>
    </div>
  );
}

function BeforeAfter({ c }) {
  const box = useRef(null);
  // How far from the left the handle stands, in %. Everything right of it shows the "after" page.
  const [at, setAt] = useState(52);
  const [picked, setPicked] = useState(-1);
  const after = Math.round(100 - at);
  // A phone has room for one page at a time, so it starts with more of the new one showing.
  useEffect(() => {
    if (window.innerWidth <= 560) setAt(24);
  }, []);

  const follow = (event) => {
    const rect = box.current.getBoundingClientRect();
    setAt(clamp(((event.clientX - rect.left) / rect.width) * 100, 0, 100));
  };

  return (
    <>
    <div
      ref={box}
      className="hm-ba rise"
      dir="ltr"
      style={{ "--at": `${at}%` }}
      onPointerDown={(event) => {
        if (event.button) return;
        // Phones keep vertical scrolling (touch-action: pan-y); sideways moves belong to the slider.
        event.currentTarget.setPointerCapture(event.pointerId);
        follow(event);
      }}
      onPointerMove={(event) => event.currentTarget.hasPointerCapture(event.pointerId) && follow(event)}
    >
      <div className="hm-ba__page" aria-hidden="true"><Before /></div>
      <div className="hm-ba__page hm-ba__page--after" aria-hidden="true"><After /></div>
      <span className="hm-ba__label">{c.before}</span>
      <span className="hm-ba__label hm-ba__label--after">{c.after}</span>
      {MARKERS.map((marker, i) => (
        <button
          type="button"
          key={i}
          className="hm-ba__marker"
          aria-label={`${i + 1}. ${c.markers[i]}`}
          aria-pressed={picked === i}
          // The slider would take the press for a drag.
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => setPicked(picked === i ? -1 : i)}
          data-side={marker.wide[0] > 70 ? "left" : undefined}
          data-phone={marker.phone ? undefined : "none"}
          data-on={at <= marker.wide[0] || undefined}
          data-on-phone={(marker.phone && at <= marker.phone[0]) || undefined}
          style={{ "--x": `${marker.wide[0]}%`, "--y": `${marker.wide[1]}%`, "--mx": `${marker.phone?.[0]}%`, "--my": `${marker.phone?.[1]}%` }}
        >
          <b>{i + 1}</b>
          <span>{c.markers[i]}</span>
        </button>
      ))}
      <button
        type="button"
        role="slider"
        className="hm-ba__handle"
        aria-label={c.slider}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={after}
        aria-valuetext={fill(c.showing, { n: after })}
        onKeyDown={(event) => {
          const move = { ArrowLeft: -4, ArrowDown: 4, ArrowRight: 4, ArrowUp: -4, PageUp: -20, PageDown: 20, Home: 100, End: -100 }[event.key];
          if (!move) return;
          event.preventDefault();
          setAt((v) => clamp(v + move, 0, 100));
        }}
      >
        <span>
          <ChevronLeft size={15} aria-hidden="true" />
          <ChevronRight size={15} aria-hidden="true" />
        </span>
      </button>
    </div>
    <p className="hm-ba__why" role="status">
      {picked < 0 ? c.tap : <><b>{picked + 1}. {c.markers[picked]}.</b> {c.why[picked]}</>}
    </p>
    </>
  );
}

/** Counts up once when first seen, keeping whatever stands around the number ("38%", "2.1x"). */
function Stat({ value, label }) {
  const ref = useRef(null);
  const seen = useSeen(ref);
  const reduced = useReducedMotion();
  const [, before, number, end] = String(value).match(/^(\D*)([\d.,]*)(.*)$/);
  const total = parseFloat(number.replace(/,/g, "")) || 0;
  const decimals = (number.split(".")[1] || "").length;
  const [shown, setShown] = useState(total);

  useEffect(() => {
    if (!seen || reduced) return undefined;
    let raf = 0;
    const start = performance.now();
    const tick = (now) => {
      const p = clamp((now - start) / 1400);
      setShown(total * (1 - (1 - p) ** 3));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [seen, reduced, total]);

  return (
    <li ref={ref}>
      <strong>
        {before}
        {number ? shown.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : ""}
        {end}
      </strong>
      {label}
    </li>
  );
}

export default function CroSlider({ t, lang }) {
  const stats = [CONTENT.STAT_1, CONTENT.STAT_2, CONTENT.STAT_3].filter((s) => s?.value);
  return (
    <section id="cro" className="hm-cro" aria-labelledby="cro-title">
      <div className="hm-section">
        <h2 id="cro-title" className="rise">
          <Lines lines={t.cro.title} />
        </h2>
        <p className="hm-cro__note rise">{PITCH[lang].croNote}</p>
        <BeforeAfter c={t.cro} />
        {stats.length ? (
          <ul className="hm-cro__stats">
            {stats.map((s) => <Stat key={s.label} {...s} />)}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
