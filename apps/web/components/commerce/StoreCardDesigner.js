"use client";

import "../../app/store-card.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Brush, Circle, Copy, Eraser, ImagePlus, Minus, MousePointer2, PaintBucket, Redo2, Square, Trash2, Type, Undo2, X } from "lucide-react";
import { isSampleProduct } from "../../lib/brandHelpers";
import { CARD_STARTS, CARD_WIDTH, CODE_WORDS, editableCard, LAYER_TYPES, layerAt, MAX_CODE, MAX_LAYERS, newLayer, paintKey, PRODUCT_PARTS, resizeBox, startDrawing, strokeShape } from "../../lib/storeCard";
import { CardFace, libraryProduct } from "../storefront/StoreOwnCard";
import { ColourField, ImageField, SelectField, TextField, Toggle } from "./StoreEditorFields";

const TOOLS = [
  { id: "select", label: "Select and move", icon: MousePointer2 },
  { id: "draw", label: "Brush", icon: Brush },
  { id: "erase", label: "Eraser: click a part, or drag over strokes", icon: Eraser },
  { id: "fill", label: "Fill with colour", icon: PaintBucket },
  { id: "line", label: "Line", icon: Minus },
  { id: "rect", label: "Rectangle", icon: Square },
  { id: "ellipse", label: "Circle", icon: Circle },
  { id: "text", label: "Text", icon: Type },
];
const COLOURS = ["#000000", "#4b5563", "#9ca3af", "#ffffff", "#7f1d1d", "#dc2626", "#f97316", "#facc15", "#16a34a", "#0d9488", "#38bdf8", "#2563eb", "#4f46e5", "#9333ea", "#ec4899", "#fbcfe8", "#78350f", "#d6b98c", "#f7f3ec", "#dcfce7"];
const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
const ALIGN = [
  { id: "left", label: "Left" },
  { id: "center", label: "Centre" },
  { id: "right", label: "Right" },
];
const FIT = [
  { id: "cover", label: "Fill the box" },
  { id: "contain", label: "Show all of it" },
];
const SAMPLE = { id: "sample", title: "Sample product", price: 2400, compareAtPrice: 3000, category: "Category", inStock: true };

function Slider({ label, value, min, max, onChange }) {
  return (
    <label className="seField">
      <span>
        {label}: {Math.round(value)}
      </span>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

/** Colour that can also be switched off ("" = none). */
function OptionalColour({ label, value, start, onChange }) {
  return (
    <>
      <Toggle label={label} checked={Boolean(value)} onChange={(on) => onChange(on ? start : "")} />
      {value && <ColourField label="Colour" value={value} onChange={onChange} />}
    </>
  );
}

/**
 * Full-screen designer for the store's product card: paint it like a picture, or write it in HTML.
 * card: the card so far or null. mode: "draw" | "code". onSave gets the new card.
 */
export default function StoreCardDesigner({ card: first, mode, products, currency, onSave, onClose }) {
  const [card, setCard] = useState(() => editableCard(first, mode));
  const [steps, setSteps] = useState({ past: [], future: [] });
  const [tool, setTool] = useState("select");
  const [colour, setColour] = useState("#dc2626");
  const [thick, setThick] = useState(6);
  const [picked, setPicked] = useState("");
  const [productId, setProductId] = useState("");
  const lastEdit = useRef({ key: "", at: 0 });
  const gesture = useRef(null);
  const board = useRef(null);
  const root = useRef(null);
  const html = useRef(null);
  const started = useRef(null);
  started.current ??= JSON.stringify(card);

  const real = useMemo(() => products.filter((p) => !isSampleProduct(p)).slice(0, 60), [products]);
  const product = useMemo(() => {
    const p = libraryProduct(real.find((x) => x.id === productId) || real[0] || SAMPLE, "");
    // Old price and sale badge need something to show while they are placed.
    return p.compare ? p : { ...p, compare: Math.round(p.price * 1.25) || 100 };
  }, [real, productId]);

  useEffect(() => root.current.focus(), []);

  // ---------------------------------------------------------------- changes and undo
  const remember = (before) => setSteps((s) => ({ past: [...s.past, before].slice(-80), future: [] }));
  /** `key` groups fast changes of one setting into one undo step. */
  const change = (next, key = "") => {
    const now = Date.now();
    if (!key || lastEdit.current.key !== key || now - lastEdit.current.at > 1200) remember(card);
    lastEdit.current = { key, at: now };
    setCard(next);
  };
  const step = (from, to) => {
    if (!steps[from].length) return;
    lastEdit.current = { key: "", at: 0 };
    setSteps({ ...steps, [from]: steps[from].slice(0, -1), [to]: [...steps[to], card] });
    setCard(steps[from][steps[from].length - 1]);
  };
  const { draw } = card;
  const layers = draw.layers;
  const layer = layers.find((l) => l.id === picked) || null;
  const withLayers = (list, base = card) => ({ ...base, draw: { ...base.draw, layers: list } });
  const setDraw = (patch, key) => change({ ...card, draw: { ...draw, ...patch } }, key);
  const setLayer = (patch, key = Object.keys(patch)[0]) => change(withLayers(layers.map((l) => (l.id === picked ? { ...l, ...patch } : l))), `${picked}:${key}`);
  const full = layers.length >= MAX_LAYERS;
  const addLayer = (type, values) => {
    if (full) return;
    const next = newLayer(type, values);
    change(withLayers([...layers, next]));
    setPicked(next.id);
    setTool("select");
  };
  const removeLayer = () => {
    change(withLayers(layers.filter((l) => l.id !== picked)));
    setPicked("");
  };
  const copyLayer = () => layer && addLayer(layer.type, { ...layer, id: newLayer(layer.type).id, x: layer.x + 10, y: layer.y + 10 });
  const reorder = (by) => {
    const from = layers.indexOf(layer);
    const to = from + by;
    if (to < 0 || to >= layers.length) return;
    const list = layers.filter((l) => l !== layer);
    list.splice(to, 0, layer);
    change(withLayers(list));
  };
  const pickColour = (c) => {
    setColour(c);
    const key = layer && tool === "select" && paintKey(layer.type);
    if (key) setLayer({ [key]: c });
  };

  // ---------------------------------------------------------------- the mouse (or finger) on the card
  const point = (e) => {
    const box = board.current.getBoundingClientRect();
    const scale = CARD_WIDTH / box.width;
    return [(e.clientX - box.left) * scale, (e.clientY - box.top) * scale];
  };
  /** A click removes the front part. Dragging on removes strokes and lines only, not the photo under them. */
  const erase = (x, y, dragging) => {
    const hit = layerAt(gesture.current.now.draw.layers.filter((l) => !dragging || l.type === "draw" || l.type === "line"), x, y);
    if (!hit) return;
    gesture.current.now = withLayers(gesture.current.now.draw.layers.filter((l) => l !== hit), gesture.current.now);
    setCard(gesture.current.now);
  };
  const onDown = (e) => {
    if (e.button || gesture.current) return;
    const [x, y] = point(e);
    const handle = e.target.dataset?.handle;
    e.currentTarget.setPointerCapture(e.pointerId);
    const begin = (more) => (gesture.current = { before: card, now: card, from: [x, y], ...more });
    if (handle && layer) return begin({ kind: "resize", handle, layer });
    if (tool === "select") {
      const hit = layerAt(layers, x, y);
      setPicked(hit?.id || "");
      if (hit) begin({ kind: "move", layer: hit });
    } else if (tool === "erase") {
      setPicked("");
      begin({ kind: "erase" });
      erase(x, y);
    } else if (tool === "fill") {
      const hit = layerAt(layers, x, y);
      const key = hit && paintKey(hit.type);
      if (key) change(withLayers(layers.map((l) => (l === hit ? { ...l, [key]: colour } : l))));
      else if (!hit) setDraw({ bg: colour });
    } else if (tool === "text") {
      begin({ kind: "text" }); // placed on release: pressing the mouse would take the focus from its text box
    } else if (!full) {
      const values = tool === "draw" || tool === "line" ? { color: colour, line: thick } : { fill: colour };
      begin({ kind: "new", path: [[x, y]], layer: newLayer(tool, { ...values, x, y }) });
      if (tool === "draw") onMove(e);
    }
  };
  const onMove = (e) => {
    const g = gesture.current;
    if (!g || g.kind === "text") return;
    const [x, y] = point(e);
    const [x0, y0] = g.from;
    if (g.kind === "erase") return erase(x, y, true);
    let next;
    if (g.kind === "move") next = { ...g.layer, x: Math.round(g.layer.x + x - x0), y: Math.round(g.layer.y + y - y0) };
    else if (g.kind === "resize") next = { ...g.layer, ...resizeBox(g.layer, g.handle, x - x0, y - y0) };
    else if (g.layer.type === "draw") {
      g.path.push([x, y]);
      next = { ...g.layer, ...strokeShape(g.path) };
    } else if (g.layer.type === "line") {
      // Shift keeps a line straight and a shape even, as in any paint program.
      const flat = e.shiftKey && Math.abs(x - x0) >= Math.abs(y - y0);
      next = { ...g.layer, ...strokeShape([g.from, [e.shiftKey && !flat ? x0 : x, flat ? y0 : y]]) };
    } else {
      const w = Math.abs(x - x0);
      const h = e.shiftKey ? w : Math.abs(y - y0);
      next = { ...g.layer, x: Math.round(x < x0 ? x0 - w : x0), y: Math.round(y < y0 ? y0 - h : y0), w: Math.max(1, Math.round(w)), h: Math.max(1, Math.round(h)) };
    }
    if (g.kind !== "new" && next.x === g.layer.x && next.y === g.layer.y && next.w === g.layer.w && next.h === g.layer.h && g.now === g.before) return;
    const list = g.before.draw.layers;
    g.now = withLayers(g.kind === "new" ? [...list, next] : list.map((l) => (l.id === next.id ? next : l)), g.before);
    setCard(g.now);
  };
  const onUp = () => {
    const g = gesture.current;
    gesture.current = null;
    if (g?.kind === "text") return addLayer("text", { x: Math.round(g.from[0]), y: Math.round(g.from[1]), color: colour });
    if (!g || g.now === g.before) return;
    lastEdit.current = { key: "", at: 0 };
    remember(g.before);
    if (g.kind === "new" && g.layer.type !== "draw") {
      setPicked(g.layer.id);
      setTool("select");
    }
  };

  const close = () => {
    if (JSON.stringify(card) !== started.current && !window.confirm("Close without using this card? Your changes to it will be lost.")) return;
    onClose();
  };
  const onKeyDown = (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== "range" && e.target.type !== "checkbox";
    const ctrl = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (e.key === "Escape") {
      e.stopPropagation();
      if (picked || tool !== "select") {
        setPicked("");
        setTool("select");
      } else close();
    } else if (e.key === "Tab") {
      // Keep the focus in the designer: the editor behind it is covered.
      const all = [...root.current.querySelectorAll("button:not(:disabled),input:not([hidden]),textarea,select,[tabindex='0']")].filter((n) => n.offsetParent);
      const end = e.shiftKey ? all[0] : all[all.length - 1];
      if (document.activeElement === end || (e.shiftKey && document.activeElement === root.current)) {
        e.preventDefault();
        (e.shiftKey ? all[all.length - 1] : all[0]).focus();
      }
    } else if (typing || card.mode !== "draw" || gesture.current) {
      // the browser's own undo and arrows
    } else if (ctrl && key === "z") {
      e.preventDefault();
      if (e.shiftKey) step("future", "past");
      else step("past", "future");
    } else if (ctrl && key === "y") {
      e.preventDefault();
      step("future", "past");
    } else if (ctrl && key === "d" && layer) {
      e.preventDefault();
      copyLayer();
    } else if (layer && (e.key === "Delete" || e.key === "Backspace")) {
      e.preventDefault();
      removeLayer();
    } else if (layer && e.key.startsWith("Arrow") && e.target.type !== "range") {
      e.preventDefault();
      const by = e.shiftKey ? 10 : 1;
      const dx = { ArrowLeft: -by, ArrowRight: by }[e.key] || 0;
      const dy = { ArrowUp: -by, ArrowDown: by }[e.key] || 0;
      setLayer({ x: layer.x + dx, y: layer.y + dy }, "nudge");
    }
  };

  const insertWord = (word) => {
    const box = html.current;
    const text = `{{${word}}}`;
    const start = box.selectionStart;
    const next = card.html.slice(0, start) + text + card.html.slice(box.selectionEnd);
    if (next.length > MAX_CODE) return;
    change({ ...card, html: next });
    requestAnimationFrame(() => {
      box.focus();
      box.setSelectionRange(start + text.length, start + text.length);
    });
  };

  const has = (key) => layer && key in LAYER_TYPES[layer.type].make;
  const number = (key, label) => (
    <TextField label={label} type="number" dir="ltr" value={Math.round(layer[key])} onChange={(v) => v !== "" && Number.isFinite(Number(v)) && setLayer({ [key]: Math.min(900, Math.max(key === "w" || key === "h" ? 1 : -900, Number(v))) })} />
  );
  const nameOf = (l) => (l.type === "text" && l.text.trim().slice(0, 24)) || LAYER_TYPES[l.type]?.label || "Part";

  return (
    <div className="scd" role="dialog" aria-modal="true" aria-label="Product card designer" ref={root} tabIndex={-1} onKeyDown={onKeyDown}>
      <header className="scd__bar">
        <button type="button" className="seIcon" onClick={close} aria-label="Close without using the card" title="Close">
          <X size={17} />
        </button>
        <h3>Product card</h3>
        <div className="scdTabs" role="group" aria-label="How to make the card">
          <button type="button" aria-pressed={card.mode === "draw"} onClick={() => setCard({ ...card, mode: "draw" })}>
            Draw
          </button>
          <button type="button" aria-pressed={card.mode === "code"} onClick={() => setCard({ ...card, mode: "code" })}>
            HTML code
          </button>
        </div>
        {real.length > 1 && (
          <select className="seInput scd__product" aria-label="Show with product" value={productId || real[0].id} onChange={(e) => setProductId(e.target.value)}>
            {real.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        )}
        <span className="scd__end">
          <button type="button" className="seIcon" onClick={() => step("past", "future")} disabled={!steps.past.length} aria-label="Undo" title="Undo (Ctrl+Z)">
            <Undo2 size={16} />
          </button>
          <button type="button" className="seIcon" onClick={() => step("future", "past")} disabled={!steps.future.length} aria-label="Redo" title="Redo (Ctrl+Y)">
            <Redo2 size={16} />
          </button>
          <button type="button" className="seBtn seBtn--dark" disabled={card.mode === "code" && !card.html.trim()} onClick={() => onSave(card)}>
            Use this card
          </button>
        </span>
      </header>

      {card.mode === "draw" ? (
        <div className="scd__work">
          <aside className="scd__tools" aria-label="Tools">
            <div className="scdTools" role="group" aria-label="Drawing tools">
              {TOOLS.map(({ id, label, icon: Icon }) => (
                <button key={id} type="button" aria-pressed={tool === id} aria-label={label} title={label} onClick={() => setTool(id)}>
                  <Icon size={18} />
                </button>
              ))}
            </div>
            <div className="scdColours" role="group" aria-label="Colours">
              <label className="scdColours__now" title="Any other colour">
                <input type="color" value={colour} onChange={(e) => pickColour(e.target.value)} aria-label="Chosen colour" />
              </label>
              {COLOURS.map((c) => (
                <button key={c} type="button" style={{ background: c }} aria-label={`Colour ${c}`} aria-pressed={colour === c} onClick={() => pickColour(c)} />
              ))}
            </div>
            {(tool === "draw" || tool === "line") && <Slider label="Thickness" min={1} max={40} value={thick} onChange={setThick} />}
            <h4>Add to the card</h4>
            <div className="scdParts">
              {PRODUCT_PARTS.map((type) => (
                <button key={type} type="button" className="seBtn" disabled={full} onClick={() => addLayer(type, type === "photo" ? { x: 0, y: 0 } : {})}>
                  {LAYER_TYPES[type].label}
                </button>
              ))}
              <button type="button" className="seBtn" disabled={full} onClick={() => addLayer("picture")}>
                <ImagePlus size={14} /> Own picture
              </button>
            </div>
            {full && <p className="seHint seHint--warn">The card is full. Remove something before you add more.</p>}
          </aside>

          <main className="scd__stage">
            <div className="scdCard" style={{ "--h": draw.h }}>
              <CardFace card={card} product={product} currency={currency} />
              <div
                ref={board}
                className={`scdBoard is-${tool}`}
                tabIndex={0}
                role="application"
                aria-label="Card. Choose a part in the list, then move it with the arrow keys."
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
              >
                {layer && tool === "select" && (
                  <div
                    className="scdPick"
                    style={{ left: `${(layer.x / CARD_WIDTH) * 100}%`, top: `${(layer.y / draw.h) * 100}%`, width: `${(layer.w / CARD_WIDTH) * 100}%`, height: `${(layer.h / draw.h) * 100}%` }}
                  >
                    {HANDLES.map((h) => (
                      <i key={h} data-handle={h} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </main>

          <aside className="scd__props" aria-label="Settings">
            {layer ? (
              <>
                <div className="scdHead">
                  <h4>{LAYER_TYPES[layer.type].label}</h4>
                  <button type="button" className="seIcon" onClick={() => reorder(1)} disabled={layers.indexOf(layer) === layers.length - 1} aria-label="Bring forward" title="Bring forward">
                    <ArrowUp size={15} />
                  </button>
                  <button type="button" className="seIcon" onClick={() => reorder(-1)} disabled={layers.indexOf(layer) === 0} aria-label="Send back" title="Send back">
                    <ArrowDown size={15} />
                  </button>
                  <button type="button" className="seIcon" onClick={copyLayer} disabled={full} aria-label="Duplicate" title="Duplicate (Ctrl+D)">
                    <Copy size={15} />
                  </button>
                  <button type="button" className="seIcon" onClick={removeLayer} aria-label="Delete" title="Delete">
                    <Trash2 size={15} />
                  </button>
                </div>
                {has("text") && (
                  <TextField
                    key={layer.id}
                    label="Text"
                    long={layer.type === "text"}
                    maxLength={500}
                    autoFocus={layer.type === "text"}
                    onFocus={(e) => layer.text === LAYER_TYPES[layer.type].make.text && e.target.select()}
                    value={layer.text}
                    onChange={(text) => setLayer({ text })}
                    hint={layer.type === "badge" ? "{n} becomes the discount. Shown only on products with an old price." : undefined}
                  />
                )}
                {layer.type === "oldPrice" && <p className="seHint">Shown only on products that have an old price.</p>}
                {layer.type === "button" && <p className="seHint">The whole card opens the product page, the button too.</p>}
                {has("src") && <ImageField key={layer.id} label="Picture" value={layer.src} onChange={(src) => setCard((c) => withLayers(c.draw.layers.map((l) => (l.id === layer.id ? { ...l, src } : l)), c))} />}
                {has("size") && <Slider label="Letter size" min={10} max={72} value={layer.size} onChange={(size) => setLayer({ size })} />}
                {has("size") && <Toggle label="Bold" checked={Boolean(layer.bold)} onChange={(bold) => setLayer({ bold })} />}
                {has("align") && <SelectField label="Position of the text" value={layer.align} options={ALIGN} onChange={(align) => setLayer({ align })} />}
                {has("fill") && (has("line") ? <OptionalColour label="Filled" value={layer.fill} start={colour} onChange={(fill) => setLayer({ fill })} /> : <ColourField label="Background" value={layer.fill || "#ffffff"} onChange={(fill) => setLayer({ fill })} />)}
                {has("line") && <Slider label={has("fill") ? "Outline" : "Thickness"} min={has("fill") ? 0 : 1} max={40} value={layer.line} onChange={(line) => setLayer({ line })} />}
                {has("color") && (!has("fill") || !has("line") || layer.line > 0) && <ColourField label={has("fill") && has("line") ? "Outline colour" : has("size") ? "Text colour" : "Colour"} value={layer.color || "#111111"} onChange={(color) => setLayer({ color })} />}
                {has("fit") && <SelectField label="Photo" value={layer.fit || "cover"} options={FIT} onChange={(fit) => setLayer({ fit })} />}
                {has("round") && <Slider label="Round corners" min={0} max={150} value={layer.round || 0} onChange={(round) => setLayer({ round })} />}
                <Slider label="Visibility %" min={5} max={100} value={layer.opacity ?? 100} onChange={(opacity) => setLayer({ opacity })} />
                <div className="scdNumbers">
                  {number("x", "Left")}
                  {number("y", "Top")}
                  {number("w", "Width")}
                  {number("h", "Height")}
                </div>
              </>
            ) : (
              <>
                <h4>Start from</h4>
                <div className="scdParts">
                  {CARD_STARTS.map((s) => (
                    <button key={s.id} type="button" className="seBtn" onClick={() => change({ ...card, draw: startDrawing(s.id) })}>
                      {s.label}
                    </button>
                  ))}
                </div>
                <h4>Card</h4>
                <ColourField label="Background" value={draw.bg || "#ffffff"} onChange={(bg) => setDraw({ bg }, "bg")} />
                <Slider label="Height" min={160} max={640} value={draw.h} onChange={(h) => setDraw({ h }, "h")} />
                <Slider label="Round corners" min={0} max={80} value={draw.radius} onChange={(radius) => setDraw({ radius }, "radius")} />
                <OptionalColour label="Border" value={draw.border} start="#d1d5db" onChange={(border) => setDraw({ border }, "border")} />
                <Toggle label="Shadow" checked={Boolean(draw.shadow)} onChange={(shadow) => setDraw({ shadow })} />
              </>
            )}
            {layers.length > 0 && (
              <>
                <h4>Parts, front to back</h4>
                <ul className="scdLayers">
                  {[...layers].reverse().map((l) => (
                    <li key={l.id}>
                      <button
                        type="button"
                        aria-pressed={l.id === picked}
                        onClick={() => {
                          setTool("select");
                          setPicked(l.id === picked ? "" : l.id);
                        }}
                      >
                        {nameOf(l)}
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </aside>
        </div>
      ) : (
        <div className="scd__work scd__work--code">
          <div className="scdCode">
            <label className="scdCode__box">
              <span>HTML</span>
              <textarea ref={html} className="seInput" dir="ltr" spellCheck={false} maxLength={MAX_CODE} value={card.html} onChange={(e) => change({ ...card, html: e.target.value }, "html")} />
            </label>
            <div className="scdWords" role="group" aria-label="Put product details into the HTML">
              {CODE_WORDS.map((w) => (
                <button key={w} type="button" onClick={() => insertWord(w)}>{`{{${w}}}`}</button>
              ))}
            </div>
            <label className="scdCode__box">
              <span>CSS</span>
              <textarea className="seInput" dir="ltr" spellCheck={false} maxLength={MAX_CODE} value={card.css} onChange={(e) => change({ ...card, css: e.target.value }, "css")} />
            </label>
            {/<script|\son[a-z]+\s*=|<iframe|<form|<link/i.test(card.html) && <p className="seHint seHint--warn">Scripts, forms, frames and linked files are left out. Use HTML and CSS only.</p>}
            <p className="seHint">
              Click a detail to insert it. Add <code>data-if=&quot;old_price&quot;</code> to a tag to show it only when the product has that detail. The whole card opens the product page.
            </p>
          </div>
          <main className="scd__stage scd__stage--code">
            {[
              ["Computer", 280],
              ["Phone", 168],
            ].map(([label, width]) => (
              <figure key={label} style={{ width }}>
                <figcaption>{label}</figcaption>
                <div className="scdFrame">
                  <CardFace card={card} product={product} currency={currency} />
                </div>
              </figure>
            ))}
          </main>
        </div>
      )}
    </div>
  );
}
