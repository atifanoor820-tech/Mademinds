"use client";

import { useEffect, useRef, useState } from "react";
import { whenIdle, whenNear } from "../../lib/whenIdle";
import { ASSETS } from "./homeContent";
import { clamp, isTouch, prefersReducedMotion } from "./hooks";

/*
 * Grass pictures come on flat #0047FF. The same formula removes the blue in the shader (hero hills) and on a 2D canvas
 * (every other grass picture): d = b - max(r, g), alpha = 1 - smoothstep(.05, .26, d), b no higher than max(r, g) + .02.
 * That formula misses blue behind thin orange strands (they turn purple). Grass never has more blue than green, so any
 * extra blue is background showing through: it is taken out of the colour and the pixel made that much clearer.
 */
const BLUE_SHARE = 0.722; // b - g of the pure background: 1 - 0x47 / 255

function loadPicture(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Grass picture did not load: ${src}`));
    img.src = src;
  });
}

export function keyImage(img) {
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const picture = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = picture.data;
  for (let i = 0; i < px.length; i += 4) {
    let r = px[i] / 255;
    let g = px[i + 1] / 255;
    const b = px[i + 2] / 255;
    if (b <= g) continue;
    const d = b - Math.max(r, g);
    const t = clamp((d - 0.05) / 0.21);
    const mixed = clamp((b - g) / BLUE_SHARE, 0, 0.9);
    const alpha = Math.min(1 - t * t * (3 - 2 * t), 1 - mixed);
    r = clamp(r / (1 - mixed));
    g = clamp((g - 0.278 * mixed) / (1 - mixed));
    px[i] = r * 255;
    px[i + 1] = g * 255;
    px[i + 2] = clamp(Math.min((b - mixed) / (1 - mixed), Math.max(r, g) + 0.02)) * 255;
    px[i + 3] = alpha * 255;
  }
  ctx.putImageData(picture, 0, 0);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(URL.createObjectURL(blob)) : reject(new Error("Could not cut out the grass"))), "image/png")
  );
}

// One cut-out per picture, kept for the life of the tab.
const cutOuts = new Map();
function cutOut(src) {
  if (!cutOuts.has(src)) {
    const job = loadPicture(src)
      .then((img) => new Promise((resolve) => {
        const run = () => resolve(img);
        if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 1500 });
        else setTimeout(run, 50);
      }))
      .then(keyImage);
    job.catch(() => cutOuts.delete(src));
    cutOuts.set(src, job);
  }
  return cutOuts.get(src);
}

/** Plain hills drawn with CSS, for an empty grass slot or a browser without WebGL. */
export function HillsFallback() {
  return (
    <div className="hm-hills" aria-hidden="true">
      <i />
      <i />
      <i />
    </div>
  );
}

/** A cut-out grass picture along the bottom of its (positioned) parent. Shifts with the parent's --px. */
export function GrassImage({ src, className = "" }) {
  const ref = useRef(null);
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(!src);

  useEffect(() => {
    if (!src) return undefined;
    let alive = true;
    const cancel = whenNear(ref.current, () => {
      cutOut(src)
        .then((result) => alive && setUrl(result))
        .catch(() => alive && setFailed(true));
    }, "900px");
    return () => {
      alive = false;
      cancel();
    };
  }, [src]);

  return (
    <div ref={ref} className={`hm-grass ${className}`} data-ready={url || failed ? "" : undefined} aria-hidden="true">
      {failed ? <HillsFallback /> : url ? <div className="hm-grass__picture" style={{ backgroundImage: `url(${url})` }} /> : null}
    </div>
  );
}

const VERTEX = "attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}";
const FRAGMENT = `
precision mediump float;
varying vec2 uv;
uniform sampler2D a;
uniform sampler2D b;
uniform float blend;
uniform float dark;
vec4 cut(vec3 c){
  float d=c.b-max(c.r,c.g);
  float mixed=clamp((c.b-c.g)/${BLUE_SHARE.toFixed(3)},0.,.9);
  float alpha=min(1.-smoothstep(.05,.26,d),1.-mixed);
  vec3 o=clamp((c-mixed*vec3(0.,.278,1.))/(1.-mixed),0.,1.);
  o.b=min(o.b,max(o.r,o.g)+.02);
  return vec4(o,alpha);
}
vec3 look(vec2 at){return mix(texture2D(a,at).rgb,texture2D(b,at).rgb,blend);}
float solid(vec2 at){return at.y<0.?0.:cut(look(at)).a;}
void main(){
  vec4 g=cut(look(uv));
  if(dark>0.){
    float edge=1.-(solid(uv-vec2(0.,.008))+solid(uv-vec2(0.,.02))+solid(uv-vec2(0.,.04)))/3.;
    vec3 night=mix(g.rgb*.86,vec3(.769,.318,.122),clamp(edge,0.,1.)*.25);
    night+=vec3(.769,.318,.122)*edge*edge*.35;
    g.rgb=mix(g.rgb,night,dark);
  }
  gl_FragColor=vec4(g.rgb*g.a,g.a);
}`;

const FRAME_EVERY = 0.12;

/** Plays the clip once, hidden, and hands over a picture every .12 s. Resolves when the clip has ended. */
function readFrames(src, width, onFrame, signal) {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.crossOrigin = "anonymous";
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = Math.round((width * 9) / 21);
    const ctx = canvas.getContext("2d", { alpha: false });
    let next = 0;

    const stop = () => {
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
    const grab = () => {
      if (signal.aborted) return;
      if (video.currentTime >= next) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        onFrame(canvas);
        next += FRAME_EVERY;
      }
      if (!video.ended) step();
    };
    const step = () => {
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(grab);
      else requestAnimationFrame(grab);
    };
    signal.addEventListener("abort", stop);
    video.addEventListener("error", () => !signal.aborted && reject(new Error("The wind clip did not load")));
    video.addEventListener("ended", () => {
      stop();
      resolve();
    });
    video.addEventListener("canplaythrough", () => {
      step();
      video.play().catch(reject);
    }, { once: true });
    video.src = src;
  });
}

/** The hero's grass hills. The gust follows the pointer (on touch screens, the scroll through the hero). */
export function GrassCanvas({ heroRef }) {
  const canvasRef = useRef(null);
  const [plain, setPlain] = useState(!ASSETS.HILLS_STILL);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
    if (!gl) {
      setPlain(true);
      return undefined;
    }

    const hero = heroRef.current;
    const reduced = prefersReducedMotion();
    const touch = isTouch();
    const abort = new AbortController();
    const frames = [];
    let still = null;
    let ready = false;
    let raf = 0;
    let visible = true;
    let target = 0.5;
    let position = 0;
    let shiftX = 0;
    let shiftY = 0;
    let pointerY = 0.5;
    const isDark = () => document.documentElement.getAttribute("data-theme") === "dark";
    let dark = isDark() ? 1 : 0;

    const compile = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error("Grass shader:", gl.getProgramInfoLog(program));
      setPlain(true);
      return undefined;
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    const at = Object.fromEntries(["a", "b", "blend", "dark"].map((name) => [name, gl.getUniformLocation(program, name)]));
    gl.uniform1i(at.a, 0);
    gl.uniform1i(at.b, 1);
    gl.clearColor(0, 0, 0, 0);

    const texture = (source) => {
      const tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
      return tex;
    };

    const draw = () => {
      if (!still) return;
      let first = still;
      let second = still;
      let blend = 0;
      if (ready) {
        const exact = clamp(position) * (frames.length - 1);
        const index = Math.min(frames.length - 1, Math.floor(exact));
        first = frames[index];
        second = frames[Math.min(frames.length - 1, index + 1)];
        blend = exact - index;
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, first);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, second);
      gl.uniform1f(at.blend, blend);
      gl.uniform1f(at.dark, dark);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const resize = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      draw();
    };

    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      const t = now / 1000;
      if (touch) {
        const box = hero.getBoundingClientRect();
        target = clamp(-box.top / (box.height * 0.8));
      }
      const sway = 0.06 * Math.sin(t * 0.55) + 0.03 * Math.sin(t * 1.27);
      position += (clamp(target * 0.84 + 0.08 + sway) - position) * 0.06;
      dark += ((isDark() ? 1 : 0) - dark) * 0.15;
      if (dark < 0.002) dark = 0;
      if (!touch) {
        shiftX += ((0.5 - target) * 2.4 - shiftX) * 0.06;
        shiftY += ((0.5 - pointerY) * 1 - shiftY) * 0.06;
        canvas.style.transform = `translate3d(${shiftX.toFixed(3)}rem, ${shiftY.toFixed(3)}rem, 0)`;
      }
      draw();
    };
    const run = () => {
      cancelAnimationFrame(raf);
      if (visible && !reduced) raf = requestAnimationFrame(tick);
    };

    const onPointer = (event) => {
      if (event.pointerType === "touch") return;
      target = clamp(event.clientX / window.innerWidth);
      pointerY = clamp(event.clientY / window.innerHeight);
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    const sizes = new ResizeObserver(resize);
    sizes.observe(canvas);
    const inView = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      run();
    });
    inView.observe(canvas);
    // Without the loop, the switch between light and dark still has to be drawn.
    const mode = new MutationObserver(() => {
      if (!reduced) return;
      dark = isDark() ? 1 : 0;
      draw();
    });
    mode.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const onLost = (event) => {
      event.preventDefault();
      cancelAnimationFrame(raf);
      setPlain(true);
    };
    canvas.addEventListener("webglcontextlost", onLost);

    let cancelIdle = () => {};
    loadPicture(ASSETS.HILLS_STILL)
      .then((img) => {
        if (abort.signal.aborted) return;
        still = texture(img);
        resize();
        canvas.setAttribute("data-ready", "");
        if (reduced || !ASSETS.HILLS_WIND || navigator.connection?.saveData) return;
        cancelIdle = whenIdle(() => {
          const width = window.innerWidth <= 900 ? 720 : 1440;
          readFrames(ASSETS.HILLS_WIND, width, (picture) => frames.push(texture(picture)), abort.signal)
            .then(() => {
              // The clip starts on the still, so the hills move on from there.
              position = 0;
              ready = frames.length > 1;
            })
            .catch((error) => console.warn("The hills stay still:", error.message));
        });
      })
      .catch(() => !abort.signal.aborted && setPlain(true));

    return () => {
      abort.abort();
      cancelIdle();
      cancelAnimationFrame(raf);
      sizes.disconnect();
      inView.disconnect();
      mode.disconnect();
      window.removeEventListener("pointermove", onPointer);
      canvas.removeEventListener("webglcontextlost", onLost);
      frames.forEach((tex) => gl.deleteTexture(tex));
      gl.deleteTexture(still);
      gl.deleteProgram(program);
    };
  }, [heroRef]);

  return (
    <div className="hm-hero__hills" aria-hidden="true">
      {plain ? <HillsFallback /> : <canvas ref={canvasRef} />}
    </div>
  );
}
