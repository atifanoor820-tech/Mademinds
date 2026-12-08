"use client";

import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Copy, GripVertical, Trash2 } from "lucide-react";
import { dropTarget } from "./storeSections";

/*
 * Drag and drop for the store editor. A component from "Add a section", a row of the section list or a section in the
 * preview itself can be dropped on the page or in the list. The preview is a same-origin frame on a canvas that can be
 * zoomed, so everything is measured from here, in window pixels, and the themes need no code for it. Pointer events, so it works with a finger too.
 */
const START = 6; // px before a press becomes a drag
const EDGE = 70; // px from the top or bottom of the free part of the canvas where it scrolls

const boxes = (nodes, id) => {
  const seen = new Set();
  return [...nodes]
    .map((n) => ({ id: id(n), node: n, rect: n.getBoundingClientRect() }))
    .filter((b) => b.rect.height > 0 && !seen.has(b.id) && seen.add(b.id))
    .map(({ id: key, node, rect }) => ({ id: key, node, top: rect.top, bottom: rect.bottom, left: rect.left, width: rect.width }));
};
const within = (r, x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

/** frame(): the home page's iframe. area: element over the part of the canvas no panel covers. onPan(dy) moves the canvas. */
export default function StoreDragLayer({ ref, frame, area, onPan, list, enabled, sections, nameOf, onDrop, onMove, onCopy, onDelete }) {
  const [drag, setDrag] = useState(null); // { label, x, y, line }
  const [hover, setHover] = useState(""); // id of the section under the mouse in the preview
  const bar = useRef(null);
  const live = useRef({});
  const stop = useRef(null);
  useLayoutEffect(() => {
    live.current = { enabled, onDrop, onPan };
  });

  const doc = () => {
    try {
      return frame()?.contentDocument || null;
    } catch {
      return null;
    }
  };
  /** The frame in the window: its box, its zoom and the part of it that can be seen. */
  const stageBox = () => {
    const node = frame();
    if (!node || !area.current) return null;
    const box = node.getBoundingClientRect();
    const free = area.current.getBoundingClientRect();
    return {
      box,
      scale: box.width / node.offsetWidth || 1,
      seen: { left: Math.max(box.left, free.left), right: Math.min(box.right, free.right), top: Math.max(box.top, free.top), bottom: Math.min(box.bottom, free.bottom) },
    };
  };
  /** Sections of the page in window pixels. */
  const pageBoxes = (stage) =>
    boxes(doc()?.querySelectorAll("[data-mm-section]") || [], (n) => n.getAttribute("data-mm-section")).map((b) => ({
      ...b,
      top: stage.box.top + b.top * stage.scale,
      bottom: stage.box.top + b.bottom * stage.scale,
      left: stage.box.left + b.left * stage.scale,
      width: b.width * stage.scale,
    }));

  /** Where a drop at this point of the window would go. */
  function locate(x, y) {
    const ul = list.current;
    if (ul && within(ul.getBoundingClientRect(), x, y)) {
      const rows = boxes(ul.children, (n) => n.dataset.id);
      const hit = rows.length ? dropTarget(rows, y) : null;
      return hit && { before: hit.before, line: { left: rows[0].left, width: rows[0].width, top: hit.y } };
    }
    const stage = stageBox();
    if (!stage || !live.current.enabled || !within(stage.seen, x, y)) return null;
    const found = pageBoxes(stage);
    const host = doc()?.querySelector("[data-mm-sections]")?.getBoundingClientRect();
    const hit = found.length ? dropTarget(found, y) : { before: null, y: host?.width ? stage.box.top + host.top * stage.scale : y };
    const top = Math.min(stage.seen.bottom - 4, Math.max(stage.seen.top + 4, hit.y));
    return { before: hit.before, page: true, line: { left: stage.box.left + 6, width: stage.box.width - 12, top } };
  }

  /** pointerdown on anything that can be dragged. source: { type } for a new section, { id } for one that exists. */
  function start(e, source, label) {
    if (e.button !== 0 || stop.current || (e.pointerType !== "mouse" && !e.target.closest(".seGrip"))) return;
    const from = e.currentTarget;
    const { pointerId, clientX, clientY } = e;
    let point = { x: clientX, y: clientY };
    let active = false;
    let entered = false;
    let raf = 0;

    const tick = () => {
      const stage = stageBox();
      const view = frame()?.contentWindow;
      if (stage && view && live.current.enabled && within(stage.seen, point.x, point.y)) {
        const { seen, box, scale } = stage;
        if (!entered) {
          // The theme's own parts can fill several screens: go to where sections are.
          entered = true;
          const places = pageBoxes(stage);
          const spot = places[0]?.node || doc()?.querySelector("[data-mm-sections]");
          if (spot && !places.some((p) => p.bottom > seen.top && p.top < seen.bottom)) view.scrollBy({ top: spot.getBoundingClientRect().top - view.innerHeight / 2, behavior: "instant" });
        }
        const up = EDGE - (point.y - seen.top);
        const down = EDGE - (seen.bottom - point.y);
        const by = (up > 0 ? -up : down > 0 ? down : 0) / 5;
        const before = view.scrollY;
        if (by) view.scrollBy({ top: by / scale, behavior: "instant" });
        // A page shown at full height does not scroll: the canvas moves, as long as there is more of the page that way.
        if (by && Math.abs(view.scrollY - before) < 1 && (by < 0 ? box.top < seen.top - 1 : box.bottom > seen.bottom + 1)) live.current.onPan(-by);
      }
      setDrag({ label, ...point, line: locate(point.x, point.y)?.line || null });
      raf = requestAnimationFrame(tick);
    };
    const onPointerMove = (ev) => {
      if (ev.pointerId !== pointerId) return;
      point = { x: ev.clientX, y: ev.clientY };
      if (active || Math.hypot(point.x - clientX, point.y - clientY) < START) return;
      active = true;
      from.setPointerCapture(pointerId); // keeps the events coming while the pointer is over the preview frame
      tick();
    };
    const end = (how) => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey, true);
      stop.current = null;
      if (!active) return;
      // Letting go also clicks what was pressed; that click must not add or open anything.
      const swallow = (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      const release = () => setTimeout(() => window.removeEventListener("click", swallow, true), 60);
      if (how !== "cancel") window.addEventListener("click", swallow, { capture: true, once: true });
      if (how === "drop") release();
      if (how === "escape") window.addEventListener("pointerup", release, { once: true }); // the button is still down
      setDrag(null);
      const target = how === "drop" && locate(point.x, point.y);
      if (target) live.current.onDrop(source, target.before);
    };
    const onUp = (ev) => {
      if (ev.pointerId !== pointerId) return;
      point = { x: ev.clientX, y: ev.clientY };
      end("drop");
    };
    const onCancel = (ev) => ev.pointerId === pointerId && end("cancel");
    const onKey = (ev) => {
      if (ev.key !== "Escape") return;
      ev.preventDefault();
      ev.stopPropagation();
      end("escape");
    };
    stop.current = () => end("cancel");
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey, true);
  }
  useEffect(() => () => stop.current?.(), []);

  /** The preview (re)loaded: follow the pointer inside it. */
  function attach() {
    setHover("");
    doc()?.addEventListener("pointerover", (e) => {
      const hit = e.target.closest?.("[data-mm-section]");
      setHover(hit ? hit.getAttribute("data-mm-section") : "");
    });
  }
  useImperativeHandle(ref, () => ({ start, attach }));

  // The bar sticks to its section while the page scrolls or changes under it.
  const index = enabled ? sections.findIndex((s) => s.id === hover) : -1;
  const shown = index !== -1;
  useEffect(() => {
    if (!shown) return undefined;
    let raf = 0;
    const follow = () => {
      const stage = stageBox();
      const box = stage && pageBoxes(stage).find((b) => b.id === hover);
      const visible = box && box.bottom > stage.seen.top + 44 && box.top < stage.seen.bottom - 44 && stage.seen.right - stage.seen.left > 200;
      if (bar.current) {
        bar.current.style.visibility = visible ? "visible" : "hidden";
        if (visible) bar.current.style.transform = `translate(${Math.round(Math.max(stage.seen.left, box.left) + 8)}px, ${Math.round(Math.max(stage.seen.top, box.top) + 8)}px)`;
      }
      raf = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(raf);
  });

  const name = shown ? nameOf(sections[index]) : "";
  return (
    <>
      {shown && (
        <div ref={bar} className="seBar" role="group" aria-label={`Section: ${name}`} data-drag={drag ? "" : undefined}>
          <span className="seBar__grip seGrip" title="Drag to move" onPointerDown={(e) => start(e, { id: hover }, name)}>
            <GripVertical size={15} aria-hidden="true" /> <b>{name}</b>
          </span>
          <button type="button" disabled={index === 0} onClick={() => onMove(index, index - 1)} aria-label={`Move up: ${name}`}>
            <ArrowUp size={14} />
          </button>
          <button type="button" disabled={index === sections.length - 1} onClick={() => onMove(index, index + 1)} aria-label={`Move down: ${name}`}>
            <ArrowDown size={14} />
          </button>
          <button type="button" onClick={() => onCopy(sections[index])} aria-label={`Duplicate: ${name}`}>
            <Copy size={14} />
          </button>
          <button type="button" onClick={() => onDelete(hover)} aria-label={`Delete: ${name}`}>
            <Trash2 size={14} />
          </button>
        </div>
      )}
      {drag?.line && <div className="seDropLine" style={drag.line} />}
      {drag && (
        <div className="seGhost" style={{ transform: `translate(${drag.x + 12}px, ${drag.y + 10}px)` }}>
          {drag.label}
        </div>
      )}
    </>
  );
}
