"use client";

import { useEffect, useRef } from "react";
import { whenIdle, whenNear } from "../../lib/whenIdle";

/**
 * The same procedural 3D laptop as the landing hero, open, with a recorded
 * video of a live store playing on its screen. Tilts toward the pointer.
 */
export default function ThemeLaptop3D({ video, poster, label, eager = false }) {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    let cancelled = false;
    let unmountScene = null;
    let cancelIdle = () => {};
    const start = async () => {
      const { mountThemeLaptop } = await import("./themeLaptopScene");
      if (!cancelled) unmountScene = mountThemeLaptop({ host, video, poster });
    };
    // Each laptop has its own 3D scene and video, so only the ones near the screen are started.
    const cancelNear = whenNear(
      host,
      () => {
        cancelIdle = whenIdle(() => start().catch((error) => console.error("3D laptop did not load:", error)));
      },
      "300px"
    );
    return () => {
      cancelled = true;
      cancelNear();
      cancelIdle();
      unmountScene?.();
    };
  }, [video, poster]);

  return (
    <div ref={hostRef} className="th3d" role="img" aria-label={label}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="th3d__fallback" src={poster} alt={label || "Store theme preview"} loading={eager ? "eager" : "lazy"} decoding="async" />
    </div>
  );
}
