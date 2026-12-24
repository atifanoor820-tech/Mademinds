"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Flag, Globe2 } from "lucide-react";
import { Reveal } from "./LandingSections";
import { whenNear } from "../../lib/whenIdle";
import { initialsOf, teamMembers } from "../../lib/siteInfo";

const HUBS = [
  {
    id: "dubai",
    name: "Dubai HQ",
    subtitle: "GCC Operations",
    lat: 25.2048,
    lng: 55.2708,
    isHq: true,
    photo: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=160&q=80",
  },
  {
    id: "london",
    name: "London",
    subtitle: "UK & Europe",
    lat: 51.5072,
    lng: -0.1276,
    isHq: false,
    photo: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=160&q=80",
  },
  {
    id: "lahore",
    name: "Lahore",
    subtitle: "Engineering & COD",
    lat: 31.5204,
    lng: 74.3587,
    isHq: false,
    photo: "https://images.unsplash.com/photo-1589308078059-be1415eab4c3?auto=format&fit=crop&w=160&q=80",
  },
  {
    id: "riyadh",
    name: "Riyadh",
    subtitle: "KSA RTL Hub",
    lat: 24.7136,
    lng: 46.6753,
    isHq: false,
    photo: "https://images.unsplash.com/photo-1586724237569-f3d0c1dee8c6?auto=format&fit=crop&w=160&q=80",
  },
  {
    id: "newyork",
    name: "New York",
    subtitle: "North America",
    lat: 40.7128,
    lng: -74.006,
    isHq: false,
    photo: "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?auto=format&fit=crop&w=160&q=80",
  },
];

const ARCS = [
  { from: [25.2048, 55.2708], to: [51.5072, -0.1276] },
  { from: [25.2048, 55.2708], to: [31.5204, 74.3587] },
  { from: [25.2048, 55.2708], to: [24.7136, 46.6753] },
  { from: [51.5072, -0.1276], to: [40.7128, -74.006] },
  { from: [31.5204, 74.3587], to: [1.3521, 103.8198] },
  { from: [40.7128, -74.006], to: [25.2048, 55.2708] },
];

// Luminous golden city-light clusters like orbital night earth imagery
const CITY_LIGHTS = [
  { location: [25.2048, 55.2708], size: 0.085, color: [0.96, 0.62, 0.42] }, // Dubai
  { location: [24.4539, 54.3773], size: 0.05, color: [0.96, 0.62, 0.42] }, // Abu Dhabi
  { location: [24.7136, 46.6753], size: 0.065, color: [0.96, 0.62, 0.42] }, // Riyadh
  { location: [21.4858, 39.1925], size: 0.055, color: [0.96, 0.62, 0.42] }, // Jeddah
  { location: [31.5204, 74.3587], size: 0.075, color: [0.96, 0.62, 0.42] }, // Lahore
  { location: [24.8607, 67.0011], size: 0.06, color: [0.96, 0.62, 0.42] }, // Karachi
  { location: [33.6844, 73.0479], size: 0.045, color: [0.96, 0.62, 0.42] }, // Islamabad
  { location: [51.5072, -0.1276], size: 0.08, color: [0.96, 0.62, 0.42] }, // London
  { location: [52.3676, 4.9041], size: 0.055, color: [0.96, 0.62, 0.42] }, // Amsterdam
  { location: [48.8566, 2.3522], size: 0.055, color: [0.96, 0.62, 0.42] }, // Paris
  { location: [41.0082, 28.9784], size: 0.06, color: [0.96, 0.62, 0.42] }, // Istanbul
  { location: [40.7128, -74.006], size: 0.08, color: [0.96, 0.62, 0.42] }, // New York
  { location: [43.6532, -79.3832], size: 0.055, color: [0.96, 0.62, 0.42] }, // Toronto
  { location: [1.3521, 103.8198], size: 0.065, color: [0.96, 0.62, 0.42] }, // Singapore
  { location: [-33.8688, 151.2093], size: 0.055, color: [0.96, 0.62, 0.42] }, // Sydney
];

const STARS = [
  { x: 10, y: 14, s: 2.5, o: 0.7 },
  { x: 18, y: 38, s: 1.8, o: 0.45 },
  { x: 8, y: 66, s: 2.2, o: 0.55 },
  { x: 88, y: 16, s: 2.8, o: 0.8 },
  { x: 92, y: 42, s: 1.8, o: 0.5 },
  { x: 84, y: 72, s: 2.4, o: 0.65 },
  { x: 26, y: 8, s: 2, o: 0.6 },
  { x: 74, y: 9, s: 2.2, o: 0.55 },
  { x: 95, y: 64, s: 2, o: 0.5 },
  { x: 5, y: 28, s: 1.6, o: 0.4 },
];


const ACCENT_RGB = {
  madminds: [0.88, 0.42, 0.21],
  jade: [0.32, 0.9, 0.67],
};

// Matches cobe's exact spherical-to-screen projection (phi, theta, scale=1, offset)
function projectHub(lat, lng, phi, theta, radiusRatio = 0.8, offsetY = 0) {
  const latRad = (lat * Math.PI) / 180;
  const lngRad = (lng * Math.PI) / 180;
  const cLat = Math.cos(latRad);
  const sLat = Math.sin(latRad);
  const cLng = Math.cos(lngRad);
  const sLng = Math.sin(lngRad);

  // cobe point on unit sphere
  const x0 = -cLat * cLng;
  const y0 = sLat;
  const z0 = cLat * sLng;

  // Rotate around Y by phi
  const cPhi = Math.cos(phi);
  const sPhi = Math.sin(phi);
  const x1 = x0 * cPhi + z0 * sPhi;
  const y1 = y0;
  const z1 = -x0 * sPhi + z0 * cPhi;

  // Rotate around X by theta
  const cTh = Math.cos(theta);
  const sTh = Math.sin(theta);
  const y2 = y1 * cTh - z1 * sTh;
  const z2 = y1 * sTh + z1 * cTh;

  // Orthographic projection inside square canvas
  const u = 0.5 + x1 * radiusRatio * 0.5;
  const v = 0.5 - y2 * radiusRatio * 0.5 + offsetY * 0.5;
  return { u, v, z: z2, visible: z2 > 0.14 };
}

export default function GlobalNetworkSection({ theme = "dark", accent = "jade", copy = null }) {
  const g = copy || {
    eyebrow: "Real Company, Real People",
    titleLine1: "A Remote-First Team",
    titleLine2: "with a Global Vision",
    stat1: "Worldwide Markets",
    stat2: "Team members",
    stat3: "Currencies & 5 Languages",
  };
  const canvasRef = useRef(null);
  const pinRefs = useRef({});
  const pointerRef = useRef({ dragging: false, startX: 0, startPhi: 0 });
  const phiRef = useRef(4.15); // Starts centered nicely on Europe / Middle East / South Asia
  const targetPhiRef = useRef(null);
  const team = teamMembers();
  const [activeHub, setActiveHub] = useState("dubai");

  const ticks = useMemo(() => {
    const arr = [];
    const count = 160;
    for (let i = 0; i < count; i += 1) {
      const deg = (i / count) * 360;
      arr.push(deg);
    }
    return arr;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const startGlobe = (createGlobe) => {
      const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
      const accentVec = ACCENT_RGB[accent] || ACCENT_RGB.jade;
      const theta = 0.34;
      let width = Math.max(canvas.offsetWidth, 320);

      const globe = createGlobe(canvas, {
        devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2),
        width: width * 2,
        height: width * 2,
        phi: phiRef.current,
        theta,
        dark: 0.92,
        diffuse: 1.85,
        mapSamples: 32000,
        mapBrightness: 10.5,
        mapBaseBrightness: 0.08,
        baseColor: [0.72, 0.5, 0.4],
        markerColor: [0.96, 0.62, 0.42],
        glowColor: [0.77, 0.32, 0.12],
        arcColor: [0.98, 0.97, 0.9],
        arcWidth: 0.62,
        arcHeight: 0.26,
        scale: 1.0,
        markers: CITY_LIGHTS,
        arcs: ARCS.map((a) => ({
          from: a.from,
          to: a.to,
          color: [0.98, 0.97, 0.9],
        })),
      });

      const onResize = () => {
        if (!canvas) return;
        width = Math.max(canvas.offsetWidth, 320);
        globe.update({ width: width * 2, height: width * 2 });
      };
      window.addEventListener("resize", onResize);

      let rafId = 0;
      let inView = true;

      const io = new IntersectionObserver(
        ([entry]) => {
          inView = entry?.isIntersecting ?? true;
        },
        { rootMargin: "120px" }
      );
      io.observe(canvas);

      const frame = () => {
        rafId = requestAnimationFrame(frame);
        if (!inView || document.hidden) return;

        if (!pointerRef.current.dragging) {
          if (targetPhiRef.current !== null) {
            const diff = targetPhiRef.current - phiRef.current;
            if (Math.abs(diff) < 0.004) {
              phiRef.current = targetPhiRef.current;
              targetPhiRef.current = null;
            } else {
              phiRef.current += diff * 0.065;
            }
          } else if (!reducedMotion) {
            phiRef.current += 0.0022;
          }
        }

        globe.update({ phi: phiRef.current, theta });

        // Update floating HTML hub pin badges to track the exact 3D surface coordinates
        HUBS.forEach((hub) => {
          const el = pinRefs.current[hub.id];
          if (!el) return;
          const proj = projectHub(hub.lat, hub.lng, phiRef.current, theta, 0.82, 0);
          el.style.left = `${(proj.u * 100).toFixed(2)}%`;
          el.style.top = `${(proj.v * 100).toFixed(2)}%`;
          const vis = proj.visible && proj.v < 0.62;
          el.style.opacity = vis ? `${Math.min(1, (proj.z - 0.14) * 2.4).toFixed(3)}` : "0";
          el.style.pointerEvents = vis ? "auto" : "none";
          el.style.transform = `translate(-50%, -100%) scale(${vis ? (0.88 + proj.z * 0.14).toFixed(3) : "0.78"})`;
        });
      };

      rafId = requestAnimationFrame(frame);

      return () => {
        cancelAnimationFrame(rafId);
        io.disconnect();
        window.removeEventListener("resize", onResize);
        globe.destroy();
      };
    };

    // The globe is far down the page: fetch and start it only when the visitor gets close.
    let cancelled = false;
    let stopGlobe = null;
    const cancelNear = whenNear(canvas, () => {
      import("cobe")
        .then(({ default: createGlobe }) => {
          if (!cancelled) stopGlobe = startGlobe(createGlobe);
        })
        .catch((error) => console.error("Globe did not load:", error));
    });
    return () => {
      cancelled = true;
      cancelNear();
      stopGlobe?.();
    };
  }, [theme, accent]);

  const focusHub = (hub) => {
    setActiveHub(hub.id);
    // Target phi so this hub faces front-center
    const desired = ((90 - hub.lng) * Math.PI) / 180;
    // Pick nearest equivalent angle to current phi to avoid long spin
    const twoPi = Math.PI * 2;
    const cur = phiRef.current;
    const k = Math.round((cur - desired) / twoPi);
    targetPhiRef.current = desired + k * twoPi;
  };

  return (
    <section id="global" aria-labelledby="global-title" className="mm-section mm-global-sec">
      <div className="mm-container">
        <div className="mm-global-stage">
          {/* Outer Compass Tick-Mark Ring */}
          <svg
            className="mm-global-ticks"
            viewBox="0 0 1000 1000"
            fill="none"
            aria-hidden="true"
          >
            {ticks.map((deg) => (
              <line
                key={deg}
                x1="500"
                y1="26"
                x2="500"
                y2="42"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                transform={`rotate(${deg} 500 500)`}
              />
            ))}
          </svg>

          {/* Header & 3-Stat Strip */}
          <div className="mm-global-head">
            <Reveal>
              <p className="mm-global-eyebrow">{g.eyebrow}</p>
              <h2 id="global-title" className="mm-global-title">
                {g.titleLine1}
                <br />
                {g.titleLine2}
              </h2>
            </Reveal>

            <Reveal delay={0.08}>
              <div className="mm-global-stats">
                <div className="mm-global-stat">
                  <div className="mm-global-stat__top">
                    <Flag size={20} strokeWidth={2} className="mm-global-stat__icon" />
                    <strong>7</strong>
                  </div>
                  <span>{g.stat1}</span>
                </div>

                <span aria-hidden="true" className="mm-global-divider" />

                {team.length ? (
                  <>
                    <div className="mm-global-stat">
                      <div className="mm-global-stat__top">
                        <span className="mm-global-avatars">
                          {team.slice(0, 4).map((m) => (
                            <i key={m.name} title={`${m.name}, ${m.role}`}>
                              {m.photo ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={m.photo} alt={`${m.name}, ${m.role}`} loading="lazy" decoding="async" />
                              ) : (
                                <span className="mm-global-avatar-initials">{initialsOf(m.name)}</span>
                              )}
                            </i>
                          ))}
                        </span>
                        <strong>{team.length}</strong>
                      </div>
                      <span>{g.stat2}</span>
                    </div>

                    <span aria-hidden="true" className="mm-global-divider" />
                  </>
                ) : null}

                <div className="mm-global-stat">
                  <div className="mm-global-stat__top">
                    <Globe2 size={20} strokeWidth={2} className="mm-global-stat__icon" />
                    <strong>38+</strong>
                  </div>
                  <span>{g.stat3}</span>
                </div>
              </div>
            </Reveal>

            {/* Quick Hub Focus Pills */}
            <div className="mm-global-hub-pills" role="group" aria-label="Focus global hub">
              {HUBS.map((hub) => (
                <button
                  key={hub.id}
                  type="button"
                  onClick={() => focusHub(hub)}
                  className={`mm-global-hub-btn ${activeHub === hub.id ? "is-active" : ""} ${hub.isHq ? "is-hq" : ""}`}
                >
                  {hub.isHq ? <Flag size={11} /> : null}
                  {hub.name}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Cobe WebGL 3D Luminous Emerald Night-Earth Globe */}
          <div className="mm-globe-viewport">
            <div aria-hidden="true" className="mm-globe-halo" />
            <div aria-hidden="true" className="mm-globe-stars">
              {STARS.map((st, idx) => (
                <span
                  key={idx}
                  style={{
                    left: `${st.x}%`,
                    top: `${st.y}%`,
                    width: st.s,
                    height: st.s,
                    opacity: st.o,
                    animationDelay: `${(idx * 0.45).toFixed(2)}s`,
                  }}
                />
              ))}
            </div>
            <div
              className="mm-globe-box"
              onPointerDown={(e) => {
                pointerRef.current.dragging = true;
                pointerRef.current.startX = e.clientX;
                pointerRef.current.startPhi = phiRef.current;
                targetPhiRef.current = null;
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (!pointerRef.current.dragging) return;
                const dx = e.clientX - pointerRef.current.startX;
                phiRef.current = pointerRef.current.startPhi + dx * 0.0055;
              }}
              onPointerUp={() => {
                pointerRef.current.dragging = false;
              }}
              onPointerCancel={() => {
                pointerRef.current.dragging = false;
              }}
            >
              <canvas
                ref={canvasRef}
                className="mm-globe-canvas"
                aria-label="Interactive 3D global network globe"
              />

              {/* Floating 3D-Projected Hub Pins */}
              {HUBS.map((hub) => (
                <button
                  key={hub.id}
                  ref={(el) => {
                    pinRefs.current[hub.id] = el;
                  }}
                  type="button"
                  onClick={() => focusHub(hub)}
                  className={`mm-globe-pin ${hub.isHq ? "is-hq" : ""}`}
                  style={{ opacity: 0 }}
                >
                  <span className="mm-globe-pin__photo">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={hub.photo} alt={`${hub.name} skyline`} loading="lazy" decoding="async" />
                  </span>
                  <span className="mm-globe-pin__pill">
                    {hub.isHq ? <Flag size={11} strokeWidth={2.4} /> : null}
                    {hub.name}
                  </span>
                  <span className="mm-globe-pin__dot" aria-hidden="true" />
                </button>
              ))}
            </div>
            <div aria-hidden="true" className="mm-globe-horizon-fade" />
          </div>
        </div>
      </div>
    </section>
  );
}
