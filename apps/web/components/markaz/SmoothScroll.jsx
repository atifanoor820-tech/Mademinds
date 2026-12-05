"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

/* Lenis smooth scrolling for the whole page, plus smooth in-page anchor links.
   Skipped for visitors who prefer reduced motion. */
export default function SmoothScroll() {
  const pathname = usePathname();

  // New page → start at the top (or at the #hash if the link had one)
  useEffect(() => {
    const lenis = window.__lenis;
    const hash = window.location.hash;
    const target = hash && hash !== "#" ? document.querySelector(hash) : null;
    if (lenis) {
      if (target) requestAnimationFrame(() => lenis.scrollTo(target, { offset: -76, immediate: true }));
      else lenis.scrollTo(0, { immediate: true });
    }
  }, [pathname]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.4,
    });
    window.__lenis = lenis;

    let raf = requestAnimationFrame(function loop(time) {
      lenis.raf(time);
      raf = requestAnimationFrame(loop);
    });

    const onClick = (e) => {
      const a = e.target.closest?.('a[href^="#"]');
      if (!a) return;
      const id = a.getAttribute("href");
      if (id === "#") return;
      const el = id === "#top" ? 0 : document.querySelector(id);
      if (el === null) return;
      e.preventDefault();
      lenis.scrollTo(el, { offset: -76, duration: 1.4 });
      history.replaceState(null, "", id);
    };
    document.addEventListener("click", onClick);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("click", onClick);
      lenis.destroy();
      delete window.__lenis;
    };
  }, []);

  return null;
}
