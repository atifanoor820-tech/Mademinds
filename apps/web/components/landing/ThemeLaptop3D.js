"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { parseCssColorToRgb01 } from "./StageBackdrop";
import { buildProceduralLaptop, buildStudioEnvironment, DIMS, ensureRectAreaLights } from "./LaptopStage";

const deg = (d) => (d * Math.PI) / 180;
const clamp = (v, min = 0, max = 1) => Math.min(Math.max(v, min), max);

function readColor(style, cssVar, fallback) {
  const rgb = [0, 0, 0];
  const raw = style.getPropertyValue(cssVar);
  if (!raw.trim()) return new THREE.Color(fallback);
  parseCssColorToRgb01(raw, rgb, 0);
  return new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace);
}

/**
 * The same procedural 3D laptop as the landing hero, open, with a recorded
 * video of a live store playing on its screen. Tilts toward the pointer.
 */
export default function ThemeLaptop3D({ video, poster, label, themeKey = "" }) {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) {
      host.dataset.scene = "unavailable";
      return undefined;
    }
    ensureRectAreaLights();

    const renderer = new THREE.WebGLRenderer({ canvas, context: gl });
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = "th3d__canvas";
    host.append(canvas);

    // Video screen texture (poster image until the video has frames)
    const videoEl = document.createElement("video");
    videoEl.src = video;
    videoEl.muted = true;
    videoEl.loop = true;
    videoEl.playsInline = true;
    videoEl.preload = "auto";
    videoEl.crossOrigin = "anonymous";
    videoEl.setAttribute("muted", "");

    const posterTex = new THREE.TextureLoader().load(poster, () => {
      needsRender = true;
    });
    posterTex.colorSpace = THREE.SRGBColorSpace;
    const videoTex = new THREE.VideoTexture(videoEl);
    videoTex.colorSpace = THREE.SRGBColorSpace;
    videoTex.minFilter = THREE.LinearFilter;
    videoTex.generateMipmaps = false;

    // The laptop samples one texture object; swap its image source once video plays.
    const screenTex = posterTex;
    let usingVideo = false;
    const laptop = buildProceduralLaptop(screenTex);
    const scene = new THREE.Scene();
    scene.add(laptop.group);
    scene.add(laptop.shadow);

    const screenMats = [];
    laptop.group.traverse((o) => {
      if (o.material && o.material.emissiveMap === screenTex) screenMats.push(o.material);
    });
    const useVideo = () => {
      if (usingVideo) return;
      usingVideo = true;
      screenMats.forEach((m) => {
        m.emissiveMap = videoTex;
        m.needsUpdate = true;
      });
    };
    videoEl.addEventListener("playing", useVideo);

    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
    let envTexture = null;
    let needsRender = true;

    const syncTheme = () => {
      const style = getComputedStyle(host);
      const isDay = style.getPropertyValue("--stage-day").trim() === "1";
      laptop.setFinish(isDay);
      laptop.setShadow(isDay ? 0.42 : 0.18);
      laptop.paintLegends(style.fontFamily || "Inter, system-ui, sans-serif");
      const haze = readColor(style, "--stage-haze", "#f4d9ca");
      const glow = readColor(style, "--stage-glow", "#7a3415");
      envTexture?.dispose();
      envTexture = buildStudioEnvironment(
        renderer,
        isDay
          ? { ambient: new THREE.Color(0.46, 0.47, 0.47), key: new THREE.Color(1, 1, 1), fill: new THREE.Color(1, 1, 1).lerp(glow, 0.35) }
          : { ambient: haze.clone().multiplyScalar(0.035), key: haze, fill: glow }
      );
      scene.environment = envTexture;
      scene.environmentIntensity = isDay ? 0.85 : 0.5;
      laptop.light.color.setRGB(0.85, 0.88, 0.9);
      laptop.light.intensity = isDay ? 1.4 : 4.6;
      needsRender = true;
    };

    // Camera framing: whole open laptop, slightly from above (like the hero's open state)
    const lidDepth = DIMS.depth - DIMS.hingeInset;
    const target = new THREE.Vector3(0, 0.82, -0.05);
    let dist = 8;
    const resize = () => {
      const w = Math.max(host.clientWidth, 1);
      const h = Math.max(host.clientHeight, 1);
      renderer.setPixelRatio(clamp(window.devicePixelRatio || 1, 1, 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Fit laptop width (base width + slim margin) and total height (lid + deck), filling the frame
      const halfFov = deg(camera.fov / 2);
      const fitW = (DIMS.width * 1.04) / (2 * Math.tan(halfFov) * camera.aspect);
      const fitH = (lidDepth + 0.95) / (2 * Math.tan(halfFov));
      dist = Math.max(fitW, fitH);
      camera.updateProjectionMatrix();
      needsRender = true;
    };

    let rotX = 0;
    let rotY = -6;
    let tRotX = 0;
    let tRotY = -6;
    const onMove = (e) => {
      const r = host.getBoundingClientRect();
      tRotY = ((e.clientX - r.left) / r.width - 0.5) * 18;
      tRotX = ((e.clientY - r.top) / r.height - 0.5) * 6;
    };
    const onLeave = () => {
      tRotX = 0;
      tRotY = -6;
    };

    laptop.setAngle(deg(98));
    let rafId = 0;
    let last = performance.now();
    let inView = false;

    const tick = (now) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(now - last, 50);
      last = now;
      if (!reducedMotion && (Math.abs(tRotY - rotY) > 0.01 || Math.abs(tRotX - rotX) > 0.01)) {
        const k = 1 - Math.exp(-dt / 240);
        rotY += (tRotY - rotY) * k;
        rotX += (tRotX - rotX) * k;
        needsRender = true;
      }
      if (usingVideo && !videoEl.paused) needsRender = true;
      if (!needsRender) return;
      needsRender = false;

      laptop.group.rotation.set(deg(rotX), deg(rotY), 0);
      laptop.setAngle(deg(98));
      const elev = deg(14);
      camera.position.set(0, target.y + Math.sin(elev) * dist, target.z + Math.cos(elev) * dist);
      camera.lookAt(target);
      renderer.render(scene, camera);
      if (!host.dataset.scene) host.dataset.scene = "ready";
    };

    const sync = () => {
      const run = inView && !document.hidden;
      if (run) {
        if (!rafId) {
          last = performance.now();
          rafId = requestAnimationFrame(tick);
        }
        if (!reducedMotion) videoEl.play().catch(() => {});
      } else {
        cancelAnimationFrame(rafId);
        rafId = 0;
        videoEl.pause();
      }
    };

    const ro = new ResizeObserver(resize);
    const io = new IntersectionObserver(
      ([entry]) => {
        inView = entry?.isIntersecting ?? false;
        sync();
      },
      { rootMargin: "200px" }
    );
    const rootNode = host.closest(".mm-landing") || document.documentElement;
    const mo = new MutationObserver(syncTheme);

    resize();
    syncTheme();
    ro.observe(host);
    io.observe(host);
    mo.observe(rootNode, { attributes: true, attributeFilter: ["data-theme", "data-accent"] });
    document.addEventListener("visibilitychange", sync);
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerleave", onLeave);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      document.removeEventListener("visibilitychange", sync);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      videoEl.removeEventListener("playing", useVideo);
      videoEl.pause();
      videoEl.removeAttribute("src");
      videoEl.load();
      envTexture?.dispose();
      videoTex.dispose();
      posterTex.dispose();
      laptop.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      delete host.dataset.scene;
    };
  }, [video, poster, themeKey]);

  return (
    <div ref={hostRef} className="th3d" role="img" aria-label={label}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="th3d__fallback" src={poster} alt={label || "Store theme preview"} />
    </div>
  );
}
