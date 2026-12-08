"use client";

import "@xyflow/react/dist/base.css";
import { memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { Background, BackgroundVariant, ReactFlow, ReactFlowProvider, useReactFlow, useStore } from "@xyflow/react";
import { Maximize, Minus, Play, Plus } from "lucide-react";

/*
 * The store editor's canvas: every page of the store as a live frame on one board you can move and zoom (React Flow).
 * Only the chosen page reacts to the mouse; the others are pictures until they are clicked. Frames are same-origin, so
 * their height and wheel events are read from here.
 */
const SIZES = { desktop: { width: 1280, height: 860, gap: 130 }, phone: { width: 390, height: 844, gap: 90 } };
const COLUMNS = [["home"], ["products", "product"], ["cart", "checkout", "thanks"]];
const MIN_ZOOM = 0.05;
const MAX_ZOOM = 1.5;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

// A frame as high as its page: "full screen high" parts would otherwise grow with the frame without end.
const FULL_PAGE = 'html,body{height:auto!important;min-height:0!important;overflow:hidden!important}[style*="100vh"]{min-height:0!important}';

const PageNode = memo(function PageNode({ data }) {
  const { page, active, live, usable, frameKey, size, height, api } = data;
  const zoom = useStore((s) => s.transform[2]);
  const setFrame = useCallback((node) => api.current.frame(page.id, node), [api, page.id]);
  return (
    <div className={`seBoard ${active ? "is-active" : ""}`} style={{ "--z": zoom, width: size.width, height }}>
      <div className="seBoard__label nopan" style={{ maxWidth: size.width * zoom }}>
        <button type="button" aria-pressed={active} onClick={() => api.current.choose(page.id)}>
          {page.label}
        </button>
        <button type="button" className="seBoard__play" onClick={() => api.current.play(page.id)} aria-label={`Preview: ${page.label}`}>
          <Play size={12} fill="currentColor" strokeWidth={0} />
        </button>
      </div>
      {live ? (
        <iframe
          key={`${page.src}:${frameKey}`}
          ref={setFrame}
          src={page.src}
          title={`${page.label} preview`}
          tabIndex={active ? 0 : -1}
          style={{ pointerEvents: usable ? "auto" : "none" }}
          onLoad={(e) => api.current.loaded(page, e.currentTarget)}
        />
      ) : (
        <div className="seBoard__wait">{page.label}</div>
      )}
    </div>
  );
});
const NODE_TYPES = { page: PageNode };

function ZoomBar({ onFit }) {
  const flow = useReactFlow();
  const zoom = useStore((s) => s.transform[2]);
  return (
    <div className="seZoom sePill" role="group" aria-label="Zoom">
      <button type="button" className="seIcon" onClick={() => flow.zoomOut({ duration: 150 })} aria-label="Zoom out">
        <Minus size={15} />
      </button>
      <output>{Math.round(zoom * 100)}%</output>
      <button type="button" className="seIcon" onClick={() => flow.zoomIn({ duration: 150 })} aria-label="Zoom in">
        <Plus size={15} />
      </button>
      <button type="button" className="seIcon" onClick={onFit} aria-label="Show all pages" title="Show all pages">
        <Maximize size={14} />
      </button>
    </div>
  );
}

/**
 * pages: [{ id, label, src, scrolls }]; `scrolls` keeps a frame at screen height (themes animate on scroll).
 * area: element over the part of the board that no panel covers. ref: { send, pageOf, go, reveal, pan }.
 */
function Canvas({ ref, pages, active, device, hand, compact, frameKey, area, onChoose, onPlay, onLoaded }) {
  const flow = useReactFlow();
  const size = SIZES[device];
  const root = useRef(null);
  const frames = useRef(new Map());
  const watchers = useRef(new Map());
  const [heights, setHeights] = useState({}); // `${device}:${page}` → px
  const [started, setStarted] = useState(() => new Set([active]));
  const [rest, setRest] = useState(false);

  // The chosen page first, the others once it is there. A phone only opens the pages that are chosen.
  useEffect(() => setStarted((s) => (s.has(active) ? s : new Set(s).add(active))), [active]);
  useEffect(() => {
    if (compact) return undefined;
    const t = setTimeout(() => setRest(true), 4000);
    return () => clearTimeout(t);
  }, [compact]);

  const api = useRef(null);
  const nodes = useMemo(() => {
    const byId = new Map(pages.map((p) => [p.id, p]));
    const columns = device === "phone" ? pages.map((p) => [p.id]) : COLUMNS;
    return columns.flatMap((ids, column) => {
      let y = 0;
      return ids.map((id) => {
        const page = byId.get(id);
        const height = page.scrolls ? size.height : heights[`${device}:${id}`] || size.height;
        const node = {
          id,
          type: "page",
          position: { x: column * (size.width + size.gap), y },
          width: size.width,
          height,
          data: { page, active: id === active, usable: id === active && !hand, live: started.has(id) || (rest && !compact), frameKey, size, height, api },
        };
        y += height + size.gap;
        return node;
      });
    });
  }, [pages, active, hand, device, size, heights, started, rest, compact, frameKey]);
  const live = useRef({});
  live.current = { nodes, device, active, onLoaded };

  // ---------------------------------------------------------------- moving the board
  const space = () => {
    const board = root.current.getBoundingClientRect();
    const a = area.current.getBoundingClientRect();
    return { left: a.left - board.left, top: a.top - board.top, width: a.width, height: a.height };
  };
  const go = useCallback((id, { share = 0.94, duration = 350 } = {}) => {
    const node = live.current.nodes.find((n) => n.id === id);
    const a = space();
    const zoom = clamp((a.width * share) / node.width, MIN_ZOOM, 1);
    flow.setViewport({ zoom, x: a.left + (a.width - node.width * zoom) / 2 - node.position.x * zoom, y: a.top + 40 - node.position.y * zoom }, { duration });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const fitAll = () => {
    const a = space();
    const right = Math.max(...nodes.map((n) => n.position.x + n.width));
    const bottom = Math.max(...nodes.map((n) => n.position.y + n.height));
    const zoom = clamp(Math.min((a.width - 40) / right, (a.height - 70) / bottom), MIN_ZOOM, 1);
    flow.setViewport({ zoom, x: a.left + (a.width - right * zoom) / 2, y: a.top + 40 }, { duration: 350 });
  };
  const home = () => go(live.current.active, { share: compact ? 0.94 : live.current.device === "phone" ? 0.4 : 0.72, duration: 0 });
  useEffect(() => {
    if (flow.viewportInitialized) home();
  }, [device, flow.viewportInitialized]); // eslint-disable-line react-hooks/exhaustive-deps

  /** The wheel over the chosen page: zooms or moves the board, unless the page itself scrolls. */
  const wheel = (page, frame) => (e) => {
    if (page.scrolls && !e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const box = frame.getBoundingClientRect();
    const scale = box.width / frame.offsetWidth;
    root.current.querySelector(".react-flow__pane").dispatchEvent(
      new WheelEvent("wheel", {
        bubbles: true,
        cancelable: true,
        clientX: box.left + e.clientX * scale,
        clientY: box.top + e.clientY * scale,
        deltaX: e.deltaX,
        deltaY: e.deltaY,
        deltaMode: e.deltaMode,
        ctrlKey: e.ctrlKey || e.metaKey,
        shiftKey: e.shiftKey,
      }),
    );
  };
  const unwatch = (id) => {
    watchers.current.get(id)?.disconnect();
    watchers.current.delete(id);
  };
  useEffect(() => () => watchers.current.forEach((w) => w.disconnect()), []);

  api.current = {
    choose: onChoose,
    play: onPlay,
    frame: (id, node) => {
      if (node) return frames.current.set(id, node);
      unwatch(id);
      frames.current.delete(id);
      return undefined;
    },
    loaded: (page, frame) => {
      const doc = frame.contentDocument;
      if (!doc?.body) return;
      unwatch(page.id);
      doc.addEventListener("wheel", wheel(page, frame), { passive: false });
      if (!page.scrolls) {
        doc.head.appendChild(Object.assign(doc.createElement("style"), { textContent: FULL_PAGE }));
        const measure = () => {
          const height = clamp(Math.ceil(doc.body.offsetHeight), 420, 14000);
          const key = `${live.current.device}:${page.id}`;
          setHeights((h) => (Math.abs((h[key] || 0) - height) < 2 ? h : { ...h, [key]: height }));
        };
        const watcher = new ResizeObserver(measure);
        watcher.observe(doc.body);
        watchers.current.set(page.id, watcher);
        measure();
      }
      if (page.id === active && !compact) setRest(true);
      live.current.onLoaded(page.id);
    },
  };

  useImperativeHandle(ref, () => ({
    /** To every page, or to one. */
    send: (message, id) => frames.current.forEach((f, key) => (!id || id === key) && f.contentWindow?.postMessage(message, window.location.origin)),
    pageOf: (source) => [...frames.current].find(([, f]) => f.contentWindow === source)?.[0] || "",
    frame: (id) => frames.current.get(id) || null,
    go,
    pan: (dy) => {
      const v = flow.getViewport();
      flow.setViewport({ ...v, y: v.y + dy });
    },
    /** Brings a part of a page (px inside its frame) on screen, if it is not. */
    reveal: (id, top, height) => {
      const node = live.current.nodes.find((n) => n.id === id);
      const v = flow.getViewport();
      const a = space();
      const y = v.y + (node.position.y + top) * v.zoom;
      const end = y + Math.min(height * v.zoom, a.height * 0.5);
      const x = v.x + node.position.x * v.zoom;
      const beside = x + node.width * v.zoom < a.left + 80 || x > a.left + a.width - 80;
      if (!beside && y >= a.top && end <= a.top + a.height) return;
      const middle = a.top + Math.max(60, (a.height - height * v.zoom) / 2);
      flow.setViewport({ zoom: v.zoom, x: beside ? a.left + (a.width - node.width * v.zoom) / 2 - node.position.x * v.zoom : v.x, y: middle - (node.position.y + top) * v.zoom }, { duration: 250 });
    },
  }));

  return (
    <div className={`seCanvas ${hand ? "is-hand" : ""}`} ref={root}>
      <ReactFlow
        nodes={nodes}
        nodeTypes={NODE_TYPES}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        colorMode="light"
        panOnDrag
        panOnScroll
        zoomOnScroll={false}
        zoomOnPinch
        zoomOnDoubleClick={false}
        nodesDraggable={false}
        nodesConnectable={false}
        nodesFocusable={false}
        elementsSelectable={false}
        disableKeyboardA11y
        deleteKeyCode={null}
        selectionKeyCode={null}
        multiSelectionKeyCode={null}
        onNodeClick={(e, node) => !hand && node.id !== active && !e.target.closest(".seBoard__label") && onChoose(node.id)}
        onNodeDoubleClick={(e, node) => !hand && go(node.id)}
        attributionPosition="bottom-right"
      >
        <Background variant={BackgroundVariant.Dots} gap={22} size={1.6} color="#cfd1d6" />
      </ReactFlow>
      <ZoomBar onFit={fitAll} />
    </div>
  );
}

export default function StoreCanvas(props) {
  return (
    <ReactFlowProvider>
      <Canvas {...props} />
    </ReactFlowProvider>
  );
}
