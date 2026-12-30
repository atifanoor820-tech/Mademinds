"use client";

import { useEffect, useRef } from "react";
import { clamp, prefersReducedMotion } from "./hooks";

const FILES = "/home/mascot";

const Eye = ({ x }) => (
  <g className="hm-bud__eye" style={{ transformOrigin: `${x}px 352px` }}>
    <ellipse cx={x} cy="352" rx="34" ry="40" fill="#20201e" />
    <g className="hm-bud__look">
      <circle cx={x + 11} cy="336" r="12" fill="#fff" />
      <circle cx={x - 12} cy="366" r="5.5" fill="#fff" opacity=".85" />
    </g>
  </g>
);

const Arc = ({ x }) => <path d={`M${x - 28} 360q28 -36 56 0`} fill="none" stroke="#20201e" strokeWidth="11" strokeLinecap="round" />;

/**
 * The furry shopping bag of the home page. The pictures come from scripts/render-mascot.mjs, the face is drawn here.
 * mood: "open" or "happy". wear: "headset" or "flag". wave: one arm up. follow: the eyes follow the pointer.
 */
export default function Mascot({ mood = "open", wear, wave = false, follow = false, small = false, className = "" }) {
  const ref = useRef(null);
  const size = small ? 320 : 800;

  useEffect(() => {
    if (!follow || prefersReducedMotion()) return undefined;
    let raf = 0;
    const onMove = (event) => {
      if (event.pointerType === "touch" || raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const box = ref.current?.getBoundingClientRect();
        if (!box) return;
        ref.current.style.setProperty("--ex", clamp((event.clientX - box.left - box.width / 2) / 500, -1, 1).toFixed(3));
        ref.current.style.setProperty("--ey", clamp((event.clientY - box.top - box.height * 0.44) / 400, -1, 1).toFixed(3));
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, [follow]);

  const picture = (name) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`${FILES}/${name}-${size}.webp`} alt="" width={size} height={size} decoding="async" loading={follow ? "eager" : "lazy"} draggable={false} />
  );

  return (
    <span ref={ref} className={`hm-bud ${className}`} data-wave={wave || undefined} aria-hidden="true">
      <span className="hm-bud__handle">{picture("handle")}</span>
      {picture("body")}
      <svg viewBox="0 0 800 800">
        <ellipse cx="258" cy="416" rx="34" ry="20" fill="#c4511f" opacity=".34" />
        <ellipse cx="542" cy="416" rx="34" ry="20" fill="#c4511f" opacity=".34" />
        {mood === "happy" ? (
          <>
            <Arc x={312} />
            <Arc x={488} />
            <path d="M368 392h64q-3 44 -32 44t-32 -44z" fill="#20201e" stroke="#20201e" strokeWidth="8" strokeLinejoin="round" />
            <path d="M382 424q18 -14 36 0q-6 10 -18 10t-18 -10z" fill="#e8835a" />
          </>
        ) : (
          <>
            <Eye x={312} />
            <Eye x={488} />
            <path d="M374 398q26 26 52 0" fill="none" stroke="#20201e" strokeWidth="10" strokeLinecap="round" />
          </>
        )}
        {wear === "headset" ? (
          <g fill="none" stroke="#20201e" strokeLinecap="round">
            <path d="M182 350C170 90 630 90 618 350" strokeWidth="18" />
            <path d="M184 390q8 72 104 70" strokeWidth="9" />
            <circle cx="296" cy="460" r="12" fill="#20201e" />
            <rect x="154" y="318" width="50" height="92" rx="24" fill="#a9b8a2" strokeWidth="9" />
            <rect x="596" y="318" width="50" height="92" rx="24" fill="#a9b8a2" strokeWidth="9" />
          </g>
        ) : null}
      </svg>
      <span className="hm-bud__arm">{picture("arm")}</span>
      <span className="hm-bud__arm hm-bud__arm--right">
        <span>
          {wear === "flag" ? (
            <svg viewBox="0 0 800 800">
              <path d="M104 566L24 706" stroke="#20201e" strokeWidth="9" strokeLinecap="round" />
              <path d="M52 658L24 706L-48 610z" fill="#a9b8a2" stroke="#a9b8a2" strokeWidth="8" strokeLinejoin="round" />
            </svg>
          ) : null}
          {picture("arm")}
        </span>
      </span>
    </span>
  );
}

/** What the mascot says. side: where the mascot stands, seen from the bubble. */
export function Say({ children, side = "end", ...rest }) {
  return <span className="hm-say" data-side={side} {...rest}>{children}</span>;
}
