"use client";

import { useEffect, useRef, useState } from "react";
import {
  BarChart3, CreditCard, Globe, KeyRound, Layers, Lock, MessageSquare, Package, ShieldCheck, Store, Truck, Webhook,
} from "lucide-react";
import { whenNear } from "../../lib/whenIdle";
import { initialsOf, teamMembers } from "../../lib/siteInfo";
import { clamp, isTouch, prefersReducedMotion } from "./hooks";

const OFFICES = [
  { id: "dubai", name: "Dubai HQ", at: [25.2048, 55.2708] },
  { id: "london", name: "London", at: [51.5072, -0.1276] },
  { id: "lahore", name: "Lahore", at: [31.5204, 74.3587] },
  { id: "riyadh", name: "Riyadh", at: [24.7136, 46.6753] },
  { id: "newyork", name: "New York", at: [40.7128, -74.006] },
];
const office = Object.fromEntries(OFFICES.map((o) => [o.id, o.at]));
const ARCS = [["dubai", "london"], ["dubai", "lahore"], ["dubai", "riyadh"], ["london", "newyork"], ["newyork", "dubai"]];
const PEACH = [0.957, 0.851, 0.792];
const TILT = 0.34;
const LEAN = (8 * Math.PI) / 180;
const RADIUS = 0.85; // of the canvas: cobe's globe (.8) plus how far its markers stand out (.05)

/** Where cobe puts a place on the canvas (0..1), and how far it faces the viewer. */
function project([lat, lng], phi, theta) {
  const a = (lat * Math.PI) / 180;
  const b = (lng * Math.PI) / 180;
  const x = Math.cos(a) * Math.cos(b);
  const y = Math.sin(a);
  const z = -Math.cos(a) * Math.sin(b);
  const x1 = x * Math.cos(phi) + z * Math.sin(phi);
  const z1 = z * Math.cos(phi) - x * Math.sin(phi);
  return {
    left: 0.5 + (x1 * RADIUS) / 2,
    top: 0.5 - ((y * Math.cos(theta) - z1 * Math.sin(theta)) * RADIUS) / 2,
    facing: y * Math.sin(theta) + z1 * Math.cos(theta),
  };
}

function GlobeView({ goalRef }) {
  const box = useRef(null);
  const canvasRef = useRef(null);
  const pins = useRef({});

  useEffect(() => {
    const canvas = canvasRef.current;
    const reduced = prefersReducedMotion();
    let stopped = false;
    let stop = () => {};
    const drag = { on: false, x: 0, phi: 0 };
    let phi = 4.15;
    const lean = { x: 0, y: 0, toX: 0, toY: 0 };

    const aim = (event) => {
      if (drag.on) {
        phi = drag.phi + (event.clientX - drag.x) * 0.0055;
        return;
      }
      if (event.pointerType === "touch" || reduced || isTouch()) return;
      const rect = box.current.getBoundingClientRect();
      lean.toX = clamp((event.clientX - rect.left - rect.width / 2) / window.innerWidth, -0.5, 0.5) * 2 * LEAN;
      lean.toY = clamp((event.clientY - rect.top - rect.height / 2) / window.innerHeight, -0.5, 0.5) * 2 * LEAN;
    };
    const grab = (event) => {
      Object.assign(drag, { on: true, x: event.clientX, phi });
      goalRef.current = null;
    };
    const letGo = () => {
      drag.on = false;
    };
    const host = box.current;
    host.addEventListener("pointerdown", grab);
    window.addEventListener("pointermove", aim, { passive: true });
    window.addEventListener("pointerup", letGo);
    window.addEventListener("pointercancel", letGo);

    const start = (createGlobe) => {
      const size = () => Math.max(300, canvas.offsetWidth) * Math.min(window.devicePixelRatio || 1, 2);
      const globe = createGlobe(canvas, {
        devicePixelRatio: 1,
        width: size(),
        height: size(),
        phi,
        theta: TILT,
        dark: 1,
        diffuse: 1.1,
        mapSamples: 20000,
        mapBrightness: 3.2,
        mapBaseBrightness: 0.02,
        baseColor: [0.34, 0.335, 0.32],
        markerColor: [0.769, 0.318, 0.122],
        glowColor: [0.24, 0.17, 0.14],
        markers: OFFICES.map((o) => ({ location: o.at, size: 0.05 })),
        arcs: ARCS.map(([from, to]) => ({ from: office[from], to: office[to], color: PEACH })),
        arcColor: PEACH,
        arcWidth: 0.5,
        arcHeight: 0.26,
      });
      let raf = 0;
      let visible = true;
      const sizes = new ResizeObserver(() => globe.update({ width: size(), height: size() }));
      sizes.observe(canvas);
      const io = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
      });
      io.observe(canvas);
      const tick = () => {
        raf = requestAnimationFrame(tick);
        if (!visible) return;
        if (goalRef.current !== null) {
          // Take the short way round.
          const turn = Math.PI * 2;
          const gap = ((((goalRef.current - phi) % turn) + turn * 1.5) % turn) - Math.PI;
          phi += reduced ? gap : gap * 0.065;
          if (Math.abs(gap) < 0.004) goalRef.current = null;
        } else if (!drag.on && !reduced) phi += 0.0018;
        lean.x += (lean.toX - lean.x) * 0.06;
        lean.y += (lean.toY - lean.y) * 0.06;
        const theta = TILT + lean.y;
        globe.update({ phi: phi + lean.x, theta });
        for (const o of OFFICES) {
          const p = project(o.at, phi + lean.x, theta);
          const pin = pins.current[o.id];
          pin.style.left = `${(p.left * 100).toFixed(2)}%`;
          pin.style.top = `${(p.top * 100).toFixed(2)}%`;
          pin.style.opacity = clamp((p.facing - 0.12) * 4).toFixed(2);
        }
      };
      raf = requestAnimationFrame(tick);
      return () => {
        cancelAnimationFrame(raf);
        sizes.disconnect();
        io.disconnect();
        globe.destroy();
      };
    };

    const cancelNear = whenNear(canvas, () => {
      import("cobe")
        .then(({ default: createGlobe }) => {
          if (stopped) return;
          stop = start(createGlobe);
          canvas.setAttribute("data-ready", "");
        })
        .catch((error) => console.error("Globe did not load:", error));
    });
    return () => {
      stopped = true;
      cancelNear();
      stop();
      host.removeEventListener("pointerdown", grab);
      window.removeEventListener("pointermove", aim);
      window.removeEventListener("pointerup", letGo);
      window.removeEventListener("pointercancel", letGo);
    };
  }, [goalRef]);

  return (
    <div ref={box} className="hm-globe" dir="ltr" aria-hidden="true">
      <canvas ref={canvasRef} />
      {OFFICES.map((o) => (
        <span
          key={o.id}
          ref={(el) => {
            pins.current[o.id] = el;
          }}
          className="hm-globe__pin"
          data-side={o.id === "riyadh" ? "left" : undefined}
          style={{ opacity: 0 }}
        >
          <i />
          {o.name}
        </span>
      ))}
    </div>
  );
}

const INTEGRATIONS = [
  ["Stripe", CreditCard], ["PostEx", Truck], ["TCS Express", Package], ["DHL Global", Globe], ["WhatsApp", MessageSquare], ["Leopards", Truck],
  ["PayPal", CreditCard], ["Webhooks", Webhook], ["Storefront SDK", Store], ["Analytics", BarChart3], ["Multi-Hub ERP", Layers], ["2FA & SSO", ShieldCheck],
];
const SECURITY_ICONS = [Lock, KeyRound, CreditCard, Globe];

export default function ReachBand({ base }) {
  const goalRef = useRef(null);
  const [active, setActive] = useState("dubai");
  const g = base.global;
  const team = teamMembers();

  const focus = (o) => {
    setActive(o.id);
    // Turns the globe until this city faces the viewer.
    goalRef.current = -Math.PI / 2 - (o.at[1] * Math.PI) / 180;
  };

  return (
    <div className="hm-anchor" data-anchor-band="">
      <section id="global" className="hm-section hm-reach" aria-labelledby="global-title">
        <div className="hm-reach__text">
          <p className="hm-eyebrow rise">{g.eyebrow}</p>
          <h2 id="global-title" className="rise">
            {g.titleLine1} {g.titleLine2}
          </h2>
          <dl className="rise">
            <div>
              <dt>{g.stat1}</dt>
              <dd>7</dd>
            </div>
            {team.length ? (
              <div>
                <dt>{g.stat2}</dt>
                <dd title={team.map((m) => m.name).join(", ")} aria-label={String(team.length)}>
                  {team.length}
                  <span className="hm-reach__team" aria-hidden="true">
                    {team.slice(0, 4).map((m) => <i key={m.name}>{initialsOf(m.name)}</i>)}
                  </span>
                </dd>
              </div>
            ) : null}
            <div>
              <dt>{g.stat3}</dt>
              <dd>38+</dd>
            </div>
          </dl>
          <div className="hm-reach__offices rise">
            {OFFICES.map((o) => (
              <button key={o.id} type="button" aria-pressed={active === o.id} onClick={() => focus(o)}>
                {o.name}
              </button>
            ))}
          </div>
        </div>
        <GlobeView goalRef={goalRef} />
      </section>

      <section id="integrations" className="hm-integrations" aria-labelledby="integrations-title">
        <div className="hm-section">
          <div className="hm-split rise">
            <h2 id="integrations-title">{base.integrations.title}</h2>
            <p>{base.integrations.lead}</p>
          </div>
        </div>
        <div className="hm-drift" dir="ltr">
          {[INTEGRATIONS.slice(0, 6), INTEGRATIONS.slice(6)].map((row, r) => (
            <div key={r} className="hm-drift__row">
              {[0, 1, 2, 3].map((copy) => (
                <ul key={copy} aria-hidden={copy > 0 || undefined}>
                  {row.map(([name, Icon]) => (
                    <li key={name}>
                      <Icon size={18} strokeWidth={1.6} aria-hidden="true" />
                      {name}
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section id="security" className="hm-section" aria-labelledby="security-title">
        <div className="hm-split rise">
          <h2 id="security-title">{base.security.title}</h2>
          <p>{base.security.lead}</p>
        </div>
        <ul className="hm-security">
          {base.security.cards.map((card, i) => {
            const Icon = SECURITY_ICONS[i] || ShieldCheck;
            return (
              <li key={i} className="rise" style={{ "--d": i }}>
                <Icon size={28} strokeWidth={1.5} aria-hidden="true" />
                <h3>{card.title}</h3>
                <p>{card.body}</p>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
