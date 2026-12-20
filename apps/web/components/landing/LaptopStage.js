"use client";

import { useEffect, useRef } from "react";
import StageBackdrop, { StageGrain } from "./StageBackdrop";
import { whenIdle, whenNear } from "../../lib/whenIdle";

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export default function LaptopStage({
  id,
  labelledBy,
  mode = "open",
  screenView = "overview",
  brandWord = "MadeMinds",
  action = null,
  children,
}) {
  const sectionRef = useRef(null);
  const canvasHostRef = useRef(null);
  const linkRef = useRef({ originX: -1, originY: -1, progress: mode === "close" ? 1 : 0 });

  useEffect(() => {
    const section = sectionRef.current;
    const host = canvasHostRef.current;
    if (!section || !host) return undefined;

    let cancelled = false;
    let unmountScene = null;
    const start = async () => {
      // The scene paints the logo and text onto the laptop's screen, so both must be ready first.
      const [{ mountLaptopStage }, brandMarkImg] = await Promise.all([
        import("./laptopScene"),
        loadImage("/mark.webp"),
        document.fonts?.ready,
      ]);
      if (!cancelled) unmountScene = mountLaptopStage({ section, host, linkRef, mode, screenView, brandMarkImg });
    };
    const load = () => start().catch((error) => console.error("3D laptop did not load:", error));
    // The hero is on screen at once but must not hold up the text; the closing stage waits until it is near.
    const cancelWait = mode === "open" ? whenIdle(load) : whenNear(section, load, "1200px");

    return () => {
      cancelled = true;
      cancelWait();
      unmountScene?.();
    };
  }, [mode, screenView]);

  const isOpen = mode === "open";

  return (
    <section
      ref={sectionRef}
      id={id}
      data-stage="true"
      aria-labelledby={labelledBy}
      className={`mm-stage ${isOpen ? "mm-stage--open" : "mm-stage--close"}`}
    >
      <div className="mm-stage__sticky">
        <StageBackdrop linkRef={linkRef} seed={isOpen ? 4.2 : 9.6} />
        <div aria-hidden="true" className="mm-stage__wordmark">
          {brandWord}
        </div>
        <StageGrain />
        <div ref={canvasHostRef} className="mm-stage__canvas-wrap" />
        <div aria-hidden="true" className="mm-stage__floor-fade" />
        {action ? <div className="mm-stage__watch-wrap">{action}</div> : null}
        {!isOpen ? <div className="mm-stage__copy">{children}</div> : null}
      </div>
      {isOpen ? <div className="mm-stage__copy">{children}</div> : null}
    </section>
  );
}
