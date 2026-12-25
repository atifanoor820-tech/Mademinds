"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft, Bell, Check, ClipboardCheck, EllipsisVertical, House, LayoutDashboard, MessageCircle, Move, Package, PanelLeftClose,
  Redo2, RefreshCw, Search, ShieldCheck, ShoppingBag, Sparkles, Undo2, Wallet, X,
} from "lucide-react";
import { Logo, WhatsAppIcon } from "./Brand";
import { clamp, isTouch, prefersReducedMotion, remPx } from "./hooks";

// Where the blocks start, in rem from the canvas' top left corner.
const HOME = { visit: { x: 2.6, y: 7 }, remind: { x: 28.5, y: 6.6 }, order: { x: 24.5, y: 13.6 } };
// On a phone the board is narrow and tall, so the same blocks run down it.
const HOME_NARROW = { visit: { x: 15, y: 7 }, order: { x: 1.4, y: 18 }, remind: { x: 11.4, y: 26 } };
const LINKS = [["visit", "remind"], ["visit", "order"]];
const MENU = [
  [LayoutDashboard, "Overview"],
  [ShoppingBag, "Orders"],
  [House, "Store builder"],
  [Package, "Products"],
  [ShieldCheck, "COD checks"],
  [Wallet, "Settlements"],
];
const CHECKS = ["Sticky add to cart", "Trust badges under price", "COD confirm on WhatsApp", "Loads under 2 s"];
const clone = (places) => Object.fromEntries(Object.entries(places).map(([k, v]) => [k, { ...v }]));

/** The hero's store builder: a working toy. Blocks drag (or move with the arrow keys) and their connectors follow. */
export default function StoreBuilder({ heroRef }) {
  const panelRef = useRef(null);
  const boardRef = useRef(null);
  const blocks = useRef({});
  const lines = useRef([]);
  const places = useRef(clone(HOME));
  const undone = useRef(null);
  const narrow = useRef(false);
  const held = useRef(null);
  const saveTimer = useRef(0);
  const [zoom, setZoom] = useState(80);
  const [saving, setSaving] = useState(false);
  const [published, setPublished] = useState(false);
  const [dragged, setDragged] = useState(false);

  // The zoom label starts at 80%, which is the size the blocks are drawn at.
  const scale = zoom / 80;

  const place = useCallback(() => {
    const rem = remPx();
    const isNarrow = boardRef.current.clientWidth / rem < 48;
    if (isNarrow !== narrow.current) {
      narrow.current = isNarrow;
      places.current = clone(isNarrow ? HOME_NARROW : HOME);
      undone.current = null;
    }
    for (const [id, el] of Object.entries(blocks.current)) {
      if (el) el.style.transform = `translate(${places.current[id].x}rem, ${places.current[id].y}rem)`;
    }
    LINKS.forEach(([from, to], i) => {
      const a = blocks.current[from];
      const b = blocks.current[to];
      if (!a || !b || !lines.current[i]) return;
      if (isNarrow) {
        const left = places.current[from].x * rem + a.offsetWidth / 2;
        const top = places.current[from].y * rem + a.offsetHeight;
        const toLeft = places.current[to].x * rem + b.offsetWidth * (to === "remind" ? 0.8 : 0.5);
        const toTop = places.current[to].y * rem;
        const drop = Math.max(2 * rem, Math.abs(toTop - top) / 2);
        lines.current[i].setAttribute("d", `M${left} ${top}C${left} ${top + drop} ${toLeft} ${toTop - drop} ${toLeft} ${toTop}`);
        return;
      }
      const x1 = places.current[from].x * rem + a.offsetWidth;
      const y1 = places.current[from].y * rem + a.offsetHeight / 2;
      const x2 = places.current[to].x * rem;
      const y2 = places.current[to].y * rem + b.offsetHeight / 2;
      const bend = Math.max(3 * rem, Math.abs(x2 - x1) / 2);
      lines.current[i].setAttribute("d", `M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`);
    });
  }, []);

  useEffect(() => {
    place();
    const sizes = new ResizeObserver(place);
    sizes.observe(boardRef.current);
    Object.values(blocks.current).forEach((el) => el && sizes.observe(el));
    return () => {
      sizes.disconnect();
      clearTimeout(saveTimer.current);
    };
  }, [place]);

  const save = () => {
    setDragged(true);
    setSaving(true);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => setSaving(false), 900);
  };

  const moveTo = (id, x, y) => {
    const rem = remPx();
    const board = boardRef.current;
    const el = blocks.current[id];
    places.current[id] = {
      x: clamp(x, 0, Math.max(0, (board.clientWidth - el.offsetWidth) / rem)),
      y: clamp(y, 0, Math.max(0, (board.clientHeight - el.offsetHeight) / rem)),
    };
    place();
  };

  const blockProps = (id, label) => ({
    ref: (el) => {
      blocks.current[id] = el;
    },
    type: "button",
    "aria-label": `${label}. Drag to move, or use the arrow keys.`,
    onPointerDown(event) {
      if (event.button) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.setAttribute("data-held", "");
      held.current = { id, x: event.clientX, y: event.clientY, from: { ...places.current[id] }, moved: false };
    },
    onPointerMove(event) {
      const grip = held.current;
      if (grip?.id !== id) return;
      const px = remPx() * scale;
      const dx = (event.clientX - grip.x) / px;
      const dy = (event.clientY - grip.y) / px;
      grip.moved ||= Math.hypot(dx, dy) > 0.3;
      moveTo(id, grip.from.x + dx, grip.from.y + dy);
    },
    onPointerUp: (event) => drop(event, id),
    // The browser took the finger over to scroll the page: the block goes back.
    onPointerCancel(event) {
      if (held.current?.id !== id) return;
      event.currentTarget.removeAttribute("data-held");
      places.current[id] = held.current.from;
      held.current = null;
      place();
    },
    onKeyDown(event) {
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!step) return;
      event.preventDefault();
      undone.current = null;
      moveTo(id, places.current[id].x + step[0], places.current[id].y + step[1]);
      save();
    },
  });

  function drop(event, id) {
    if (held.current?.id !== id) return;
    event.currentTarget.removeAttribute("data-held");
    if (held.current.moved) {
      undone.current = null;
      save();
    }
    held.current = null;
  }

  const undo = () => {
    undone.current = { places: clone(places.current), zoom };
    places.current = clone(narrow.current ? HOME_NARROW : HOME);
    setZoom(80);
    place();
    save();
  };
  const redo = () => {
    if (!undone.current) return;
    places.current = undone.current.places;
    setZoom(undone.current.zoom);
    undone.current = null;
    place();
    save();
  };

  // Tilt towards the pointer, 8% of the way each frame. It stops by itself once it has caught up.
  useEffect(() => {
    if (prefersReducedMotion() || isTouch()) return undefined;
    const hero = heroRef.current;
    let raf = 0;
    const goal = { x: 0, y: 0, lift: 0 };
    const now = { x: 0, y: 0, lift: 0 };
    const start = performance.now() + 1200;
    const tick = () => {
      let rest = true;
      for (const key of Object.keys(goal)) {
        now[key] += (goal[key] - now[key]) * 0.08;
        if (Math.abs(goal[key] - now[key]) > 0.002) rest = false;
      }
      panelRef.current?.style.setProperty(
        "transform",
        `translateY(${-now.lift.toFixed(3)}rem) rotateX(${now.x.toFixed(3)}deg) rotateY(${now.y.toFixed(3)}deg)`
      );
      raf = rest ? 0 : requestAnimationFrame(tick);
    };
    const aim = (event) => {
      if (event.pointerType === "touch" || performance.now() < start) return;
      const box = hero.getBoundingClientRect();
      const px = clamp((event.clientX - box.left) / box.width) * 2 - 1;
      const py = clamp(event.clientY / window.innerHeight) * 2 - 1;
      // While a block is held the panel keeps still, so the block stays under the pointer.
      if (held.current) return;
      goal.y = px * 4.5;
      goal.x = -py * 4;
      goal.lift = (1 - py) * 0.5;
      raf ||= requestAnimationFrame(tick);
    };
    const level = () => {
      Object.assign(goal, { x: 0, y: 0, lift: 0 });
      raf ||= requestAnimationFrame(tick);
    };
    hero.addEventListener("pointermove", aim);
    hero.addEventListener("pointerleave", level);
    return () => {
      cancelAnimationFrame(raf);
      hero.removeEventListener("pointermove", aim);
      hero.removeEventListener("pointerleave", level);
    };
  }, [heroRef]);

  return (
    <div id="product" className="hm-builder" dir="ltr" lang="en" role="group" aria-label="Store builder preview">
      <div ref={panelRef} className="hm-builder__panel">
        <aside className="hm-builder__side" aria-hidden="true">
          <div className="hm-builder__brand">
            <Logo />
            <b>MadeMinds</b>
            <PanelLeftClose />
          </div>
          <div className="hm-builder__search">
            <Search />
            Search…
            <kbd>⌘ F</kbd>
          </div>
          <small>WORKSPACE</small>
          <ul>
            {MENU.map(([Icon, label]) => (
              <li key={label} className={label === "Store builder" ? "is-active" : ""}>
                <Icon strokeWidth={1.7} />
                {label}
              </li>
            ))}
          </ul>
        </aside>

        <div className="hm-builder__main">
          <div className="hm-builder__top" aria-hidden="true">
            <p>
              Stores <i>/</i> Bustaniya <i>/</i> <b>Home page</b>
            </p>
            <span className="hm-builder__icon"><MessageCircle /></span>
            <span className="hm-builder__icon"><Bell /></span>
            <span className="hm-builder__tips">CRO tips <Sparkles /></span>
            <span className="hm-initials">BA</span>
          </div>

          <div className="hm-builder__work">
            <div ref={boardRef} className="hm-board" style={{ transform: `scale(${scale})` }}>
              <svg className="hm-board__lines" aria-hidden="true">
                {LINKS.map((link, i) => (
                  <path key={link.join()} ref={(el) => { lines.current[i] = el; }} />
                ))}
              </svg>
              <button {...blockProps("visit", "Visitor lands: home hero with best sellers")} className="hm-block">
                <span className="hm-block__head">Visitor lands <EllipsisVertical aria-hidden="true" /></span>
                <span className="hm-block__body">Home hero with best sellers</span>
              </button>
              <button {...blockProps("remind", "Cart left? Send WhatsApp reminder")} className="hm-block hm-block--pill">
                <span className="hm-block__disc"><WhatsAppIcon size="1.3rem" /></span>
                Cart left? Send WhatsApp reminder
              </button>
              <button {...blockProps("order", "Order placed: COD verified, label printed")} className="hm-block">
                <span className="hm-block__head">Order placed <EllipsisVertical aria-hidden="true" /></span>
                <span className="hm-block__body">COD verified, label printed</span>
              </button>
            </div>

            <div className="hm-bar">
              <ArrowLeft aria-hidden="true" />
              <b>Bustaniya home page</b>
              <span className="hm-bar__draft">DRAFT</span>
              <span className="hm-bar__saved" role="status" data-saving={saving || undefined}>
                <RefreshCw aria-hidden="true" />
                {saving ? "Saving…" : "Saved just now"}
              </span>
              <span className="hm-bar__people" aria-hidden="true">
                <span className="hm-initials">BA</span>
                <span className="hm-initials hm-initials--peach">US</span>
                <span className="hm-initials hm-initials--orange">SG</span>
              </span>
              <i aria-hidden="true" />
              <button type="button" className="hm-bar__save" onClick={save}>Save draft</button>
              <button type="button" className="hm-bar__publish" aria-pressed={published} onClick={() => setPublished((v) => !v)}>
                {published ? "Published ✓" : "Publish"}
              </button>
              <EllipsisVertical aria-hidden="true" />
            </div>

            <div className="hm-tools hm-tools--undo">
              <button type="button" aria-label="Undo: put the blocks back" onClick={undo}><Undo2 /></button>
              <button type="button" aria-label="Redo" onClick={redo}><Redo2 /></button>
            </div>
            <div className="hm-tools hm-tools--zoom">
              <button type="button" aria-label="Zoom out" disabled={zoom <= 60} onClick={() => setZoom((z) => Math.max(60, z - 10))}>−</button>
              <output>{zoom}%</output>
              <button type="button" aria-label="Zoom in" disabled={zoom >= 110} onClick={() => setZoom((z) => Math.min(110, z + 10))}>+</button>
            </div>
            <p className="hm-hint" data-gone={dragged || undefined}>
              <Move aria-hidden="true" /> Drag the blocks
            </p>
          </div>
        </div>

        <aside className="hm-builder__checks" aria-hidden="true">
          <p>
            <span><ClipboardCheck /></span>
            <b>CRO check</b>
            <X />
          </p>
          <ul>
            {CHECKS.map((label, i) => (
              <li key={label} data-open={i === 3 || undefined}>
                <span>{i === 3 ? null : <Check strokeWidth={3} />}</span>
                <div>
                  {label}
                  {i === 3 ? <small>In progress</small> : null}
                </div>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
