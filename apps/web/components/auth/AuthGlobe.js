"use client";

import { useEffect, useRef } from "react";
import createGlobe from "cobe";

// Golden city-light markers — same hubs as the landing page globe
const MARKERS = [
  { location: [25.2048, 55.2708], size: 0.08 }, // Dubai
  { location: [24.7136, 46.6753], size: 0.06 }, // Riyadh
  { location: [31.5204, 74.3587], size: 0.07 }, // Lahore
  { location: [24.8607, 67.0011], size: 0.06 }, // Karachi
  { location: [51.5072, -0.1276], size: 0.07 }, // London
  { location: [48.8566, 2.3522], size: 0.05 }, // Paris
  { location: [41.0082, 28.9784], size: 0.05 }, // Istanbul
  { location: [40.7128, -74.006], size: 0.07 }, // New York
  { location: [43.6532, -79.3832], size: 0.05 }, // Toronto
  { location: [1.3521, 103.8198], size: 0.06 }, // Singapore
  { location: [-33.8688, 151.2093], size: 0.05 }, // Sydney
];

const ARCS = [
  { from: [25.2048, 55.2708], to: [51.5072, -0.1276] },
  { from: [25.2048, 55.2708], to: [31.5204, 74.3587] },
  { from: [31.5204, 74.3587], to: [1.3521, 103.8198] },
  { from: [51.5072, -0.1276], to: [40.7128, -74.006] },
  { from: [24.7136, 46.6753], to: [24.8607, 67.0011] },
];

/** Compact rotating globe for the auth sidebar ("your store is globally accessible"). */
export default function AuthGlobe() {
  const canvasRef = useRef(null);
  const phiRef = useRef(4.3);
  const dragRef = useRef({ dragging: false, startX: 0, startPhi: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    let width = Math.max(canvas.offsetWidth, 240);

    const globe = createGlobe(canvas, {
      devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2),
      width: width * 2,
      height: width * 2,
      phi: phiRef.current,
      theta: 0.28,
      dark: 0.92,
      diffuse: 1.85,
      mapSamples: 22000,
      mapBrightness: 10,
      mapBaseBrightness: 0.08,
      baseColor: [0.1, 0.64, 0.54],
      markerColor: [1, 0.9, 0.62],
      glowColor: [0.14, 0.68, 0.56],
      arcColor: [0.98, 0.97, 0.9],
      arcWidth: 0.5,
      arcHeight: 0.24,
      markers: MARKERS.map((m) => ({ ...m, color: [1, 0.9, 0.62] })),
      arcs: ARCS.map((a) => ({ ...a, color: [0.98, 0.97, 0.9] })),
    });

    const onResize = () => {
      width = Math.max(canvas.offsetWidth, 240);
      globe.update({ width: width * 2, height: width * 2 });
    };
    window.addEventListener("resize", onResize);

    let rafId = 0;
    const frame = () => {
      rafId = requestAnimationFrame(frame);
      if (document.hidden) return;
      if (!dragRef.current.dragging && !reducedMotion) phiRef.current += 0.0028;
      globe.update({ phi: phiRef.current });
    };
    rafId = requestAnimationFrame(frame);
    requestAnimationFrame(() => {
      canvas.style.opacity = "1";
    });

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      globe.destroy();
    };
  }, []);

  return (
    <div
      className="cosAuthGlobe"
      onPointerDown={(e) => {
        dragRef.current = { dragging: true, startX: e.clientX, startPhi: phiRef.current };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.dragging) return;
        phiRef.current = dragRef.current.startPhi + (e.clientX - dragRef.current.startX) * 0.006;
      }}
      onPointerUp={() => {
        dragRef.current.dragging = false;
      }}
      onPointerCancel={() => {
        dragRef.current.dragging = false;
      }}
    >
      <canvas ref={canvasRef} className="cosAuthGlobeCanvas" aria-label="Rotating globe showing worldwide store reach" />
    </div>
  );
}
