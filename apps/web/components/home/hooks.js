"use client";

import { useEffect, useRef, useState } from "react";

export const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
export const isTouch = () => window.matchMedia("(hover: none), (pointer: coarse)").matches;
export const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
/** One rem in px; the page scales its root font size with the window. */
export const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 10;

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

/**
 * Shows every .rise block inside `ref` as it scrolls into view. The mark is a data attribute, which React leaves alone
 * when it re-renders. If the observer never answers, everything is shown after 4 seconds.
 */
export function useRise(ref) {
  useEffect(() => {
    const blocks = [...ref.current.querySelectorAll(".rise")];
    const show = (el) => el.setAttribute("data-in", "");
    if (prefersReducedMotion() || !window.IntersectionObserver) {
      blocks.forEach(show);
      return undefined;
    }
    let answered = false;
    const io = new IntersectionObserver(
      (entries) => {
        answered = true;
        entries.forEach((entry) => {
          // A block taller than the window may never be 15% visible.
          const enough = entry.intersectionRatio >= 0.15 || entry.intersectionRect.height > window.innerHeight * 0.3;
          if (!entry.isIntersecting || !enough) return;
          show(entry.target);
          io.unobserve(entry.target);
        });
      },
      { threshold: [0, 0.05, 0.15] }
    );
    blocks.forEach((el) => io.observe(el));
    const failsafe = setTimeout(() => {
      if (!answered) blocks.forEach(show);
    }, 4000);
    return () => {
      io.disconnect();
      clearTimeout(failsafe);
    };
  }, [ref]);
}

/** Calls `frame(seconds, dt)` on every animation frame while `ref` is on screen and the tab is visible. */
export function useFrameLoop(ref, frame, enabled = true) {
  const saved = useRef(frame);
  useEffect(() => {
    saved.current = frame;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return undefined;
    let raf = 0;
    let last = 0;
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      saved.current(now / 1000, dt);
    };
    const io = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(raf);
      last = 0;
      if (entry.isIntersecting) raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [ref, enabled]);
}

/** True once `ref` has been on screen. */
export function useSeen(ref, threshold = 0.3) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setSeen(true);
        io.disconnect();
      },
      { threshold }
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [ref, threshold]);
  return seen;
}

/** Pointer handlers that set --px / --py (-1..1) on the element, for grass that shifts against the pointer. */
export const pointerShift = {
  onPointerMove(event) {
    if (event.pointerType === "touch") return;
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--px", (((event.clientX - box.left) / box.width) * 2 - 1).toFixed(3));
    event.currentTarget.style.setProperty("--py", (((event.clientY - box.top) / box.height) * 2 - 1).toFixed(3));
  },
  onPointerLeave(event) {
    event.currentTarget.style.setProperty("--px", "0");
    event.currentTarget.style.setProperty("--py", "0");
  },
};
