"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Play } from "lucide-react";
import { whatsappLink } from "../../lib/siteInfo";
import { ASSETS, CONTENT, DEMOS, fill } from "./homeContent";
import { PITCH } from "./pitchCopy";
import { GrassImage } from "./Grass";
import { Lines, Tag, WhatsAppIcon } from "./Brand";
import { clamp, isTouch, pointerShift, useFrameLoop, useReducedMotion, useSeen } from "./hooks";

const LOOP = 22; // seconds for a page to scroll down and back up
const SWEEP = 900 + 150; // ms: the line on the laptop, plus the phone's head start given away
const PLATFORMS = ["Shopify", "WooCommerce", "Daraz shop", "Instagram only", "Other"];
// Where the three markers sit on each screen, in %.
const MARKERS = { laptop: [[40, 86], [6, 58], [56, 30]], phone: [[8, 84], [8, 50], [8, 22]] };
const SPARKS = Array.from({ length: 12 }, (_, i) => ({ top: (i * 37 + 9) % 100, delay: (i * 0.083) % 0.5, far: 2 + ((i * 7) % 5) }));

// cubic-bezier(.65, 0, .35, 1) and its inverse, close enough to the eye.
const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const easeInverse = (p) => (p < 0.5 ? Math.cbrt(p / 4) : 1 - Math.cbrt((1 - p) / 4));

/** An ordinary default-template shop, for demos without their own "before" picture. Not a real store. */
function PlainStore() {
  return (
    <div className="hm-plain" data-page="">
      <p className="hm-plain__head">
        <b>MY STORE</b>
        <span>Home &nbsp; Shop &nbsp; About us &nbsp; Contact</span>
        <span>Cart (0)</span>
      </p>
      <p className="hm-plain__title">All products</p>
      <div className="hm-plain__grid">
        {Array.from({ length: 16 }, (_, i) => (
          <div key={i}>
            <i style={{ backgroundImage: `url(${ASSETS.PLAIN_PRODUCTS[i % ASSETS.PLAIN_PRODUCTS.length]})`, backgroundPosition: `${(i * 29) % 100}% ${(i * 53) % 100}%` }} />
            <p>Product name {i + 1}</p>
            <p>Rs {(1500 + ((i * 370) % 2600)).toLocaleString("en-US")}</p>
            <span>Add to cart</span>
          </div>
        ))}
      </div>
      <p className="hm-plain__foot">Copyright my store. All rights reserved.</p>
    </div>
  );
}

/** One demo's two pages in one frame: the plain page, and the theme cut off at the sweeping line above it. */
function Pages({ demo, shot, video, live, example, leaving }) {
  // eslint-disable-next-line @next/next/no-img-element
  const picture = (src) => <img src={src} alt="" data-page="" decoding="async" draggable={false} />;
  return (
    <div className="hm-demo__pages" data-leaving={leaving || undefined}>
      <div className="hm-demo__layer" tabIndex={-1}>
        {demo.beforeShot ? picture(demo.beforeShot) : <PlainStore />}
      </div>
      {demo.beforeShot ? null : <span className="hm-demo__example">{example}</span>}
      <div className="hm-demo__layer hm-demo__layer--after" tabIndex={-1}>
        {video ? (
          <video src={video} poster={shot || undefined} autoPlay muted loop playsInline />
        ) : shot ? (
          picture(shot)
        ) : (
          <div className="hm-demo__empty">
            <b>{demo.name}</b>
            {demo.liveUrl ? <a href={demo.liveUrl} tabIndex={-1}>{live} ↗</a> : null}
          </div>
        )}
      </div>
    </div>
  );
}

function Screen({ kind, shown, d, reduced }) {
  return (
    <div className="hm-demo__screen" data-frame={kind}>
      {shown.map(({ demo, leaving }) => (
        <Pages
          key={demo.id}
          demo={demo}
          leaving={leaving}
          shot={kind === "phone" ? demo.mobileShot : demo.desktopShot}
          video={kind === "laptop" && !reduced ? demo.scrollVideo : ""}
          live={d.live}
          example={d.example}
        />
      ))}
      <div className="hm-demo__sweep">
        {SPARKS.map((s, i) => (
          <i key={i} style={{ top: `${s.top}%`, "--far": `${-s.far}rem`, animationDelay: `${s.delay}s` }} />
        ))}
      </div>
      {MARKERS[kind].map(([x, y], i) => (
        <p key={i} className="hm-demo__marker" style={{ left: `${x}%`, top: `${y}%`, "--i": i }}>
          <b>{i + 1}</b>
          <span>{d.markers[i]}</span>
        </p>
      ))}
    </div>
  );
}

/** Asks for the store's address and platform, then opens WhatsApp with both in the message. Nothing is sent from here. */
function TransformPanel({ d, open }) {
  const [link, setLink] = useState("");
  const [platform, setPlatform] = useState(PLATFORMS[0]);
  const [wrong, setWrong] = useState(false);
  const input = useRef(null);

  useEffect(() => {
    if (open) input.current.focus({ preventScroll: true });
  }, [open]);

  const send = (event) => {
    event.preventDefault();
    const store = link.trim();
    if (!/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(store)) {
      setWrong(true);
      input.current.focus();
      return;
    }
    const message = `Hi MadeMinds, please rebuild my store on a MadeMinds theme. Store: ${store}. Platform: ${platform}.`;
    window.open(`${CONTENT.WHATSAPP_URL.split("?")[0]}?text=${encodeURIComponent(message)}`, "_blank", "noopener");
  };

  return (
    <div className="hm-demo__panel" id="demo-transform" data-open={open || undefined} inert={!open}>
      <div>
        <form onSubmit={send} noValidate>
          <label>
            <span>{d.link}</span>
            <input
              ref={input}
              type="url"
              inputMode="url"
              autoComplete="url"
              dir="ltr"
              placeholder="https://yourstore.com"
              value={link}
              aria-invalid={wrong || undefined}
              aria-describedby={wrong ? "demo-link-error" : undefined}
              onChange={(event) => {
                setLink(event.target.value);
                setWrong(false);
              }}
            />
          </label>
          <label>
            <span>{d.platform}</span>
            <select value={platform} onChange={(event) => setPlatform(event.target.value)}>
              {PLATFORMS.map((name, i) => <option key={name} value={name}>{d.platforms[i]}</option>)}
            </select>
          </label>
          <button type="submit" className="hm-btn">
            <WhatsAppIcon size={16} />
            {d.send}
          </button>
          <p id="demo-link-error" role="alert">{wrong ? d.badLink : ""}</p>
          <p className="hm-demo__note">{d.note}</p>
        </form>
      </div>
    </div>
  );
}

export default function StoreDemos({ t, lang }) {
  const like = PITCH[lang].like;
  const d = t.demos;
  const stage = useRef(null);
  const tabs = useRef([]);
  const timers = useRef({});
  const touched = useRef(false);
  const scroll = useRef({ laptop: { p: 0, time: 0 }, phone: { p: 0, time: 0 }, over: "", at: 0, hover: false, finger: false, touch: false });
  const [active, setActive] = useState(0);
  const [last, setLast] = useState(-1);
  const [view, setView] = useState("after");
  const [sweeping, setSweeping] = useState(false);
  const [marked, setMarked] = useState(true);
  const [panel, setPanel] = useState(false);
  const reduced = useReducedMotion();
  const seen = useSeen(stage, 0.5);
  const demo = DEMOS[active];

  const show = (next) => {
    clearTimeout(timers.current.sweep);
    setView(next);
    setSweeping(next === "after");
    setMarked(false);
    if (next === "after") {
      timers.current.sweep = setTimeout(() => {
        setSweeping(false);
        setMarked(true);
      }, SWEEP);
    }
  };

  // Until it has been seen once, the section waits on the plain page; then the transform plays by itself.
  useEffect(() => {
    const pending = timers.current;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setView("before");
      setMarked(false);
    }
    scroll.current.touch = isTouch();
    stage.current.toggleAttribute("data-touch", scroll.current.touch);
    return () => Object.values(pending).forEach(clearTimeout);
  }, []);
  useEffect(() => {
    if (!seen) return;
    // The other demos' pages, so that switching tabs does not show an empty frame.
    DEMOS.slice(1).forEach((item) => [item.desktopShot, item.mobileShot].forEach((src) => {
      if (src) new Image().src = src;
    }));
    if (!touched.current) timers.current.first = setTimeout(() => !touched.current && show("after"), 700);
  }, [seen]);

  const choose = (index) => {
    if (index === active) return;
    clearTimeout(timers.current.leave);
    setLast(active);
    setActive(index);
    Object.assign(scroll.current, { laptop: { p: 0, time: 0 }, phone: { p: 0, time: 0 }, finger: false });
    timers.current.leave = setTimeout(() => setLast(-1), 460);
  };

  useFrameLoop(
    stage,
    (_, dt) => {
      const s = scroll.current;
      for (const frame of stage.current.querySelectorAll("[data-frame]")) {
        const room = frame.clientHeight;
        if (!room) continue;
        const own = s[frame.dataset.frame];
        if (s.over === frame.dataset.frame) {
          own.p += (s.at - own.p) * Math.min(1, dt * 5);
          // Where the slow scroll picks up again: the same place, going the same way.
          const place = easeInverse(own.p);
          own.time = (own.time % 2 > 1 ? 2 - place : place);
        } else if (!s.hover && !s.finger && view === "after" && !sweeping) {
          own.time = (own.time + dt / (LOOP / 2)) % 2;
          own.p = easeInOut(own.time > 1 ? 2 - own.time : own.time);
        } else if (s.finger) continue;
        for (const page of frame.querySelectorAll(".hm-demo__pages:not([data-leaving]) [data-page]")) {
          const y = own.p * Math.max(0, page.offsetHeight - room);
          if (s.touch) page.parentElement.scrollTop = y;
          else page.style.transform = `translate3d(0, ${-y.toFixed(2)}px, 0)`;
        }
      }
    },
    !reduced
  );

  const follow = (event) => {
    pointerShift.onPointerMove(event);
    if (event.pointerType === "touch") return;
    const s = scroll.current;
    const frame = event.target.closest("[data-frame]");
    s.hover = true;
    s.over = frame?.dataset.frame || "";
    if (!frame) return;
    const box = frame.getBoundingClientRect();
    s.at = clamp((event.clientY - box.top) / box.height);
  };

  const onTabKey = (event) => {
    const rtl = document.documentElement.dir === "rtl" ? -1 : 1;
    const step = { ArrowRight: rtl, ArrowLeft: -rtl }[event.key];
    const next = event.key === "Home" ? 0 : event.key === "End" ? DEMOS.length - 1 : step ? (active + step + DEMOS.length) % DEMOS.length : -1;
    if (next < 0) return;
    event.preventDefault();
    choose(next);
    tabs.current[next].focus();
  };

  if (!demo) return null;
  const words = d.stores[demo.id] || { type: demo.type, points: [] };
  const shown = [
    ...(last >= 0 ? [{ demo: DEMOS[last], leaving: true }] : []),
    { demo, leaving: false },
  ];
  const outside = /^https?:/.test(demo.liveUrl);

  return (
    <section id="demos" className="hm-section hm-demos" aria-labelledby="demos-title">
      <Tag icon={Play}>{d.tag}</Tag>
      <div className="hm-split rise">
        <h2 id="demos-title">
          <Lines lines={d.title} />
        </h2>
        <p>{d.lead}</p>
      </div>

      <div className="hm-demo__tabs" role="tablist" aria-label={d.tag} onKeyDown={onTabKey}>
        {DEMOS.map((item, i) => (
          <button
            key={item.id}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`demo-tab-${item.id}`}
            aria-selected={i === active}
            aria-controls="demo-stage"
            tabIndex={i === active ? 0 : -1}
            onClick={(event) => {
              choose(i);
              event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
            }}
          >
            {d.stores[item.id].type}
          </button>
        ))}
      </div>

      <div id="demo-stage" role="tabpanel" aria-labelledby={`demo-tab-${demo.id}`}>
        <p className="hm-sr">{fill(d.summary, { name: demo.name, type: words.type })}</p>
        <div
          ref={stage}
          className="hm-demo rise"
          data-view={view}
          data-sweeping={sweeping || undefined}
          data-marked={marked || undefined}
          onPointerMove={follow}
          onPointerLeave={(event) => {
            pointerShift.onPointerLeave(event);
            Object.assign(scroll.current, { hover: false, over: "" });
          }}
          onPointerDown={(event) => {
            // From here on the finger moves the page.
            if (event.pointerType === "touch" && event.target.closest("[data-frame]")) scroll.current.finger = true;
          }}
        >
          <GrassImage src={ASSETS.CARD_HILL} className="hm-grass--demo" />
          <div className="hm-demo__frames" dir="ltr" aria-hidden="true">
            <div className="hm-laptop">
              <div className="hm-laptop__lid">
                <p className="hm-laptop__bar">
                  <i /><i /><i />
                  <span>{view === "after" ? demo.domain : "yourstore.com"}</span>
                </p>
                <Screen kind="laptop" shown={shown} d={d} reduced={reduced} />
              </div>
              <div className="hm-laptop__base" />
            </div>
            <div className="hm-phone">
              <i className="hm-phone__speaker" />
              <Screen kind="phone" shown={shown} d={d} reduced={reduced} />
            </div>
          </div>
          <div key={demo.id} className="hm-demo__label">
            <h3>{words.type}</h3>
            <p>{demo.domain}</p>
            <ul>
              {words.points.map((point) => (
                <li key={point}>
                  <Check size={13} strokeWidth={2.8} aria-hidden="true" />
                  {point}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <fieldset className="hm-demo__switch">
        <legend className="hm-sr">{d.choose}</legend>
        {["before", "after"].map((side) => (
          <label key={side}>
            <input
              type="radio"
              name="demo-view"
              value={side}
              checked={view === side}
              onChange={() => {
                touched.current = true;
                show(side);
              }}
            />
            <span>{d[side]}</span>
          </label>
        ))}
      </fieldset>

      <div className="hm-demo__actions">
        {demo.liveUrl ? (
          <a href={demo.liveUrl} className="hm-btn hm-btn--line" {...(outside ? { target: "_blank", rel: "noopener" } : {})}>
            {d.open} <span aria-hidden="true">↗</span>
          </a>
        ) : null}
        <a href={whatsappLink(fill(like.message, { name: demo.name }))} target="_blank" rel="noopener noreferrer" className="hm-btn">
          <WhatsAppIcon />
          {like.cta}
        </a>
        {CONTENT.WHATSAPP_URL ? (
          <button type="button" className="hm-textlink" aria-expanded={panel} aria-controls="demo-transform" onClick={() => setPanel((v) => !v)}>
            {d.transform}
          </button>
        ) : null}
      </div>
      {CONTENT.WHATSAPP_URL ? <TransformPanel d={d} open={panel} /> : null}
    </section>
  );
}
