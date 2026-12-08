import * as THREE from 'three';
import { gsap } from 'gsap';
import { LUMINA, img } from '../data.js';

const vert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position, 1.0); }`;

// Two-texture transition with a horizontal light-smear: rows of the image get
// stretched by different amounts, like the reference slider.
const frag = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uT1, uT2;
uniform vec2 uRes, uS1, uS2;
uniform float uP, uDir, uTime;

vec2 cover(vec2 uv, vec2 s) {
  float rs = uRes.x / uRes.y, ri = s.x / s.y;
  vec2 scale = rs < ri ? vec2(rs / ri, 1.0) : vec2(1.0, ri / rs);
  return (uv - 0.5) * scale + 0.5;
}
float hash(float n) { return fract(sin(n * 91.345) * 43758.5453); }
float bandNoise(float y) {
  float b = floor(y * 90.0);
  return mix(hash(b), hash(b + 1.0), smoothstep(0.0, 1.0, fract(y * 90.0)));
}

void main() {
  vec2 uv = vUv;
  float p = uP;
  float n = bandNoise(uv.y) * 0.6 + 0.4 * (0.5 + 0.5 * sin(uv.y * 7.0 + uTime * 0.6));
  float smear = sin(p * 3.14159265);
  float mixAmt = smoothstep(0.0, 1.0, clamp((p - 0.5) * 2.2 + (n - 0.5) * 1.4 + 0.5, 0.0, 1.0));

  vec4 c1 = vec4(0.0), c2 = vec4(0.0);
  float tot = 0.0;
  for (int i = 0; i < 14; i++) {
    float k = float(i) / 13.0;
    float w = 1.0 - k * 0.6;
    vec2 o1 = vec2(uDir * (p * 0.55 * (0.4 + n) + smear * k * 0.22 * n), 0.0);
    vec2 o2 = vec2(-uDir * ((1.0 - p) * 0.55 * (0.4 + n) + smear * k * 0.22 * n), 0.0);
    c1 += texture2D(uT1, clamp(cover(uv - o1, uS1), 0.0, 1.0)) * w;
    c2 += texture2D(uT2, clamp(cover(uv - o2, uS2), 0.0, 1.0)) * w;
    tot += w;
  }
  c1 /= tot; c2 /= tot;
  vec4 col = mix(c1, c2, mixAmt);
  col.rgb += smear * 0.08 * n; // light bloom while moving
  // subtle vignette
  float v = smoothstep(1.2, 0.35, length(uv - vec2(0.5, 0.55)));
  col.rgb *= mix(0.75, 1.0, v);
  gl_FragColor = col;
}`;

export function initLumina() {
  const section = document.getElementById('lumina');
  const canvas = document.getElementById('luminaCanvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin('anonymous');

  const mobile = () => innerWidth < 768;
  const textures = LUMINA.map((s) => {
    const t = loader.load(img(mobile() ? s.mobile : s.img, mobile() ? 1200 : 2400), (tex) => {
      tex.userData.size = new THREE.Vector2(tex.image.width, tex.image.height);
      syncSizes();
      draw();
    });
    t.colorSpace = THREE.SRGBColorSpace;
    t.minFilter = THREE.LinearFilter;
    t.userData.size = new THREE.Vector2(16, 9);
    return t;
  });

  const uniforms = {
    uT1: { value: textures[0] }, uT2: { value: textures[1] },
    uS1: { value: textures[0].userData.size }, uS2: { value: textures[1].userData.size },
    uRes: { value: new THREE.Vector2(1, 1) }, uP: { value: 0 }, uDir: { value: 1 }, uTime: { value: 0 },
  };
  const syncSizes = () => { uniforms.uS1.value = uniforms.uT1.value.userData.size; uniforms.uS2.value = uniforms.uT2.value.userData.size; };
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag })));

  function resize() {
    const w = section.clientWidth, h = section.clientHeight;
    renderer.setSize(w, h, false);
    uniforms.uRes.value.set(w, h);
    draw();
  }
  const draw = () => renderer.render(scene, camera);

  // ---- slides / UI ----
  let index = 0, busy = false;
  const title = document.getElementById('luminaTitle');
  const text = document.getElementById('luminaText');
  const link = section.querySelector('.lumina__link');
  title.textContent = LUMINA[0].title;
  text.textContent = LUMINA[0].text;
  const prog = document.getElementById('luminaProgress');
  document.getElementById('luminaTotal').textContent = String(LUMINA.length).padStart(2, '0');
  prog.innerHTML = LUMINA.map(() => '<button><i></i></button>').join('');
  const bars = [...prog.querySelectorAll('i')];
  [...prog.children].forEach((b, i) => b.addEventListener('click', () => go(i)));

  const DURATION = 6;
  let timer = null;
  function runTimer() {
    timer?.kill();
    bars.forEach((b, i) => gsap.set(b, { scaleX: i < index ? 1 : 0 }));
    timer = gsap.to(bars[index], { scaleX: 1, duration: DURATION, ease: 'none', onComplete: () => go(index + 1) });
    if (!inView) timer.pause();
  }

  function setText(i, dir) {
    const s = LUMINA[i];
    const els = [title, text, link];
    gsap.to(els, {
      y: -30 * dir, opacity: 0, duration: 0.4, ease: 'power2.in', stagger: 0.04,
      onComplete: () => {
        title.textContent = s.title; text.textContent = s.text;
        gsap.fromTo(els, { y: 40 * dir, opacity: 0 }, { y: 0, opacity: 1, duration: 1, ease: 'expo.out', stagger: 0.08 });
      },
    });
    document.getElementById('luminaIdx').textContent = String(i + 1).padStart(2, '0');
  }

  function go(next, dir = 1) {
    next = ((next % LUMINA.length) + LUMINA.length) % LUMINA.length;
    if (busy || next === index) return;
    busy = true;
    uniforms.uT1.value = textures[index];
    uniforms.uT2.value = textures[next];
    uniforms.uDir.value = dir;
    syncSizes();
    setText(next, dir);
    index = next;
    runTimer();
    gsap.fromTo(uniforms.uP, { value: 0 }, {
      value: 1, duration: 1.6, ease: 'power3.inOut',
      onComplete: () => { uniforms.uT1.value = textures[index]; uniforms.uP.value = 0; syncSizes(); busy = false; },
    });
  }

  // swipe / drag
  let sx = null;
  section.addEventListener('pointerdown', (e) => { sx = e.clientX; });
  addEventListener('pointerup', (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx; sx = null;
    if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
  });

  let inView = false;
  new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    inView ? timer?.resume() : timer?.pause();
  }).observe(section);

  gsap.ticker.add((t) => {
    if (!inView) return;
    uniforms.uTime.value = t;
    draw();
  });

  addEventListener('resize', resize);
  resize();
  runTimer();
  gsap.set([title, text, link], { opacity: 1 });
}
