"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { EllipsisVertical, Layers, MousePointer2, Shirt, ShoppingBag } from "lucide-react";
import { ASSETS } from "./homeContent";
import { GrassImage } from "./Grass";
import { Lines, Tag } from "./Brand";
import { clamp, isTouch, pointerShift, remPx, useFrameLoop, useReducedMotion } from "./hooks";

const ROD = 12.3;
const HOMES = [{ x: -4.6, y: -4 }, { x: 4.6, y: 4.16 }];

/** Two discs on a rod: each is held to its place by a spring, leans to the pointer and can be grabbed and thrown. */
function RodToy() {
  const stage = useRef(null);
  const discs = useRef([]);
  const rod = useRef(null);
  const state = useRef({ p: HOMES.map((h) => ({ ...h, vx: 0, vy: 0 })), pointer: null, held: -1, grab: { x: 0, y: 0 } });
  const reduced = useReducedMotion();

  const paint = () => {
    const [a, b] = state.current.p;
    state.current.p.forEach((p, i) => {
      discs.current[i].style.transform = `translate(-50%, -50%) translate(${p.x.toFixed(3)}rem, ${p.y.toFixed(3)}rem)`;
    });
    rod.current.style.transform = `translate(${a.x.toFixed(3)}rem, ${a.y.toFixed(3)}rem) rotate(${Math.atan2(b.y - a.y, b.x - a.x).toFixed(4)}rad)`;
  };
  useEffect(paint, []);

  useFrameLoop(
    stage,
    (_, dt) => {
      const s = state.current;
      s.p.forEach((p, i) => {
        if (i === s.held && s.pointer) {
          const x = s.pointer.x + s.grab.x;
          const y = s.pointer.y + s.grab.y;
          // The speed of the hand is what the disc is thrown with.
          p.vx = p.vx * 0.6 + ((x - p.x) / dt) * 0.4;
          p.vy = p.vy * 0.6 + ((y - p.y) / dt) * 0.4;
          p.x = x;
          p.y = y;
          return;
        }
        let ax = (HOMES[i].x - p.x) * 46;
        let ay = (HOMES[i].y - p.y) * 46;
        if (s.pointer && s.held < 0) {
          const dx = s.pointer.x - p.x;
          const dy = s.pointer.y - p.y;
          const far = Math.hypot(dx, dy) || 1;
          const pull = 95 * (1 - clamp(far / 20));
          ax += (dx / far) * pull;
          ay += (dy / far) * pull;
        }
        const drag = Math.exp(-3.4 * dt);
        p.vx = (p.vx + ax * dt) * drag;
        p.vy = (p.vy + ay * dt) * drag;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      });
      // Keep the rod's length; a held disc does not give way.
      const [a, b] = s.p;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const length = Math.hypot(dx, dy) || 0.001;
      const off = (length - ROD) / length;
      const shareA = s.held === 0 ? 0 : s.held === 1 ? 1 : 0.5;
      a.x += dx * off * shareA;
      a.y += dy * off * shareA;
      b.x -= dx * off * (1 - shareA);
      b.y -= dy * off * (1 - shareA);
      const slide = ((b.vx - a.vx) * dx + (b.vy - a.vy) * dy) / (length * length);
      if (s.held !== 0) { a.vx += dx * slide * shareA; a.vy += dy * slide * shareA; }
      if (s.held !== 1) { b.vx -= dx * slide * (1 - shareA); b.vy -= dy * slide * (1 - shareA); }
      paint();
    },
    !reduced
  );

  const locate = (event) => {
    const box = stage.current.getBoundingClientRect();
    const rem = remPx();
    return { x: (event.clientX - box.left - box.width / 2) / rem, y: (event.clientY - box.top - box.height / 2) / rem };
  };
  const release = () => {
    state.current.held = -1;
    stage.current.removeAttribute("data-held");
  };

  return (
    <div
      ref={stage}
      className="hm-rod"
      dir="ltr"
      aria-hidden="true"
      onPointerMove={(event) => {
        if (event.pointerType === "touch" && state.current.held < 0) return;
        state.current.pointer = locate(event);
      }}
      onPointerLeave={() => {
        if (state.current.held < 0) state.current.pointer = null;
      }}
      onPointerUp={(event) => {
        release();
        if (event.pointerType === "touch") state.current.pointer = null;
      }}
      onPointerCancel={release}
    >
      <div ref={rod} className="hm-rod__bar" />
      {[Shirt, ShoppingBag].map((Icon, i) => (
        <div
          key={i}
          ref={(el) => {
            discs.current[i] = el;
          }}
          className={`hm-rod__disc hm-rod__disc--${i}`}
          onPointerDown={(event) => {
            const at = locate(event);
            const p = state.current.p[i];
            state.current.pointer = at;
            state.current.grab = { x: p.x - at.x, y: p.y - at.y };
            state.current.held = i;
            stage.current.setPointerCapture(event.pointerId);
            stage.current.setAttribute("data-held", "");
          }}
        >
          <Icon strokeWidth={1.4} />
        </div>
      ))}
    </div>
  );
}

/** Browse, add to cart, order placed. A small labelled arrow follows the pointer. */
function StepsScene({ copy }) {
  const stage = useRef(null);
  const steps = useRef([]);
  const arrow = useRef(null);
  const now = useRef({ x: 0, y: 0, tx: null, ty: null });
  const [active, setActive] = useState(-1);
  const reduced = useReducedMotion();

  const rest = () => {
    const step = steps.current[1];
    now.current.tx = step.offsetLeft + step.offsetWidth * 0.82;
    now.current.ty = step.offsetTop + step.offsetHeight * 0.86;
  };
  const paint = () => {
    arrow.current.style.transform = `translate(${now.current.x.toFixed(1)}px, ${now.current.y.toFixed(1)}px)`;
  };
  useEffect(() => {
    let hovering = false;
    const settle = () => {
      if (hovering) return;
      rest();
      now.current.x = now.current.tx;
      now.current.y = now.current.ty;
      paint();
    };
    settle();
    const sizes = new ResizeObserver(settle);
    sizes.observe(stage.current);
    return () => {
      hovering = true;
      sizes.disconnect();
    };
  }, []);

  useFrameLoop(
    stage,
    () => {
      const n = now.current;
      if (Math.abs(n.tx - n.x) + Math.abs(n.ty - n.y) < 0.1) return;
      n.x += (n.tx - n.x) * 0.12;
      n.y += (n.ty - n.y) * 0.12;
      paint();
    },
    !reduced
  );

  return (
    <div
      ref={stage}
      className="hm-steps"
      data-active={active >= 0 ? active : undefined}
      aria-hidden="true"
      dir="ltr"
      onPointerMove={(event) => {
        if (event.pointerType === "touch" || reduced) return;
        const box = stage.current.getBoundingClientRect();
        now.current.tx = event.clientX - box.left + 6;
        now.current.ty = event.clientY - box.top + 8;
        setActive(steps.current.findIndex((el) => el.contains(event.target)));
      }}
      onPointerLeave={() => {
        rest();
        setActive(-1);
      }}
    >
      {copy.steps.map((step, i) => (
        <div key={i} className="hm-steps__group">
          {i ? <i className={`hm-steps__line hm-steps__line--${i}`} /> : null}
          <div
            ref={(el) => {
              steps.current[i] = el;
            }}
            className="hm-step"
          >
            <p>
              {step.title}
              <EllipsisVertical />
            </p>
            <span>{step.sub}</span>
            {i === 2 ? (
              <ul>
                {copy.tags.map((tag) => (
                  <li key={tag}>{tag}</li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      ))}
      <div ref={arrow} className="hm-steps__arrow">
        <MousePointer2 fill="currentColor" />
        <span>
          <b>SG</b>
          {copy.steps[active >= 0 ? active : 1].say}
        </span>
      </div>
    </div>
  );
}

const curve = (t) => 0.12 + 0.76 * (t * t * (3 - 2 * t)) + 0.035 * Math.sin(t * 9);
const CURVE_POINTS = Array.from({ length: 61 }, (_, i) => [i / 60, curve(i / 60)]);
const CURVE_PATH = CURVE_POINTS.map(([x, y], i) => `${i ? "L" : "M"}${(x * 100).toFixed(2)} ${((1 - y) * 100).toFixed(2)}`).join("");

/** A made-up example, and labelled as one at all times: these are not client numbers. */
function TrendScene({ copy }) {
  const stage = useRef(null);
  const [t, setT] = useState(0.5);
  const goal = useRef(0.5);
  const reduced = useReducedMotion();
  const level = (curve(t) - curve(0)) / (curve(1) - curve(0));
  const orders = Math.round(12 + 19 * level);

  useFrameLoop(
    stage,
    () => {
      setT((v) => (Math.abs(goal.current - v) < 0.0005 ? v : v + (goal.current - v) * 0.14));
    },
    !reduced
  );

  const aim = (event) => {
    const box = stage.current.getBoundingClientRect();
    goal.current = clamp((event.clientX - box.left) / box.width, 0.02, 0.98);
    if (reduced) setT(goal.current);
  };

  return (
    <div className="hm-trend" dir="ltr" aria-hidden="true">
      <div className="hm-trend__head">
        <div>
          <p>{copy.trend}</p>
          <strong>{(orders / 10).toFixed(1)}%</strong>
        </div>
        <span>{copy.example}</span>
      </div>
      <div
        ref={stage}
        className="hm-trend__plot"
        onPointerMove={aim}
        onPointerLeave={() => {
          goal.current = 0.5;
          if (reduced) setT(0.5);
        }}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>
            <linearGradient id="hm-trend-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#F4D9CA" stopOpacity=".26" />
              <stop offset="1" stopColor="#F4D9CA" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${CURVE_PATH}L100 100L0 100Z`} fill="url(#hm-trend-fill)" />
          <path d={CURVE_PATH} fill="none" stroke="#FAF8F4" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="hm-trend__point" data-left={t > 0.62 || undefined} style={{ left: `${t * 100}%`, top: `${(1 - curve(t)) * 100}%`, "--t": t }}>
          <i />
          <span>
            1,000 {copy.visitors} · {orders} {copy.orders}
          </span>
        </div>
        <div className="hm-trend__drop" style={{ left: `${t * 100}%`, top: `${(1 - curve(t)) * 100}%` }} />
      </div>
    </div>
  );
}

function Card({ id, copy, live, src, className, children }) {
  return (
    <article className={`hm-card rise ${className}`} {...pointerShift}>
      <svg className="hm-card__arcs" viewBox="0 0 500 446" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <circle cx="430" cy="60" r="150" />
        <circle cx="430" cy="60" r="230" />
        <rect x="-60" y="250" width="240" height="120" rx="60" />
      </svg>
      <GrassImage src={src} className="hm-grass--card" />
      {children}
      <div className="hm-card__text">
        <h3>{copy.title}</h3>
        <p>{copy.body}</p>
      </div>
      <Link href={`/themes?demo=${id}`} className="hm-card__live" aria-label={`${live}: ${copy.title}`} prefetch={false}>
        {live} <span aria-hidden="true">↗</span>
      </Link>
    </article>
  );
}

export default function ThemeCards({ t }) {
  const c = t.themes;
  const [touch, setTouch] = useState(false);
  useEffect(() => setTouch(isTouch()), []);
  return (
    <section id="themes" className="hm-section hm-themes" aria-labelledby="themes-title" data-touch={touch || undefined}>
      <Tag icon={Layers}>{c.tag}</Tag>
      <div className="hm-split rise">
        <h2 id="themes-title">
          <Lines lines={c.title} />
        </h2>
        <p>{c.lead}</p>
      </div>
      <div className="hm-cards">
        <Card id="bustaniya" copy={c.fashion} live={c.live} src={ASSETS.CARD_HILL} className="hm-card--fashion">
          <RodToy />
        </Card>
        <Card id="holey" copy={c.food} live={c.live} src={ASSETS.CARD_HILL} className="hm-card--food">
          <StepsScene copy={c.food} />
        </Card>
        <Card id="nikey" copy={c.street} live={c.live} src={ASSETS.CARD_GRASS} className="hm-card--street">
          <TrendScene copy={c.street} />
        </Card>
      </div>
      <div className="hm-center">
        <Link href="/themes" className="hm-btn hm-btn--line">
          {c.all}
        </Link>
      </div>
    </section>
  );
}
