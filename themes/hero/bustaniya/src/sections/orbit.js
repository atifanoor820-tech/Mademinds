import { gsap } from 'gsap';
import { KURTIS as ORBIT, esc, img, money } from '../data.js';
import { quickView } from '../lib/shop.js';

// Shoe wheel: shoes sit on a huge circle; drag sideways to spin it, it snaps
// so one shoe sits on top, centred, with its details below.
export function initOrbit() {
  const section = document.getElementById('colours');
  const wheel = document.getElementById('orbitWheel');
  const rings = section.querySelector('.orbit__rings');
  const N = ORBIT.length;
  const step = 360 / N;
  let R = 800, rot = 0, idx = -1, selectedSize = null;

  const shoes = ORBIT.map((s) => {
    const el = document.createElement('div');
    el.className = 'orbit__shoe';
    el.innerHTML = `<img src="${esc(img(s.front))}" alt="${esc(s.name)}" draggable="false">`;
    wheel.appendChild(el);
    return el;
  });

  document.getElementById('orbitTotal').textContent = String(N).padStart(2, '0');
  document.getElementById('orbitLast').textContent = String(N).padStart(2, '0');

  function layout() {
    const W = section.clientWidth, H = section.clientHeight;
    R = Math.max(W * 0.5, 560);
    const cy = H * 0.17 + R; // wheel centre is far below the top shoe
    wheel.style.top = rings.style.top = `${cy}px`;
    const [a, b] = rings.children;
    a.style.width = a.style.height = `${R * 2 + 260}px`;
    b.style.width = b.style.height = `${R * 2 - 220}px`;
    render();
  }

  function render() {
    shoes.forEach((el, i) => {
      const ang = i * step + rot; // 0 = top
      const rad = (ang * Math.PI) / 180;
      const x = Math.sin(rad) * R;
      const y = -Math.cos(rad) * R;
      let d = ((ang % 360) + 540) % 360 - 180; // -180..180 distance from top
      const k = Math.min(Math.abs(d) / step, 1.6);
      const scale = 1.15 - k * 0.3;
      el.style.transform = `translate(${x}px, ${y}px) rotate(${ang * 0.25}deg) scale(${scale})`;
      el.style.opacity = Math.max(0.15, 1 - k * 0.45);
      el.style.zIndex = 10 - Math.round(k * 3);
    });
    const current = ((Math.round(-rot / step) % N) + N) % N;
    if (current !== idx) setIndex(current);
  }

  function setIndex(i) {
    idx = i;
    const s = ORBIT[i];
    document.getElementById('orbitIdx').textContent = String(i + 1).padStart(2, '0');
    const h = document.getElementById('orbitName');
    h.innerHTML = [...s.short].map((c) => `<span class="char">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('');
    gsap.from(h.children, { yPercent: 110, duration: 0.6, ease: 'expo.out', stagger: 0.02 });
    document.getElementById('orbitPrice').innerHTML = `${money(s.price)}${s.compare ? ` <s>${money(s.compare)}</s>` : ''}`;
    document.querySelectorAll('#orbitSwatches button').forEach((b, k) => b.classList.toggle('is-active', k === i));
    gsap.to('#colours', { '--tint': s.swatch, duration: 0.8 });
    document.getElementById('orbitBar').style.transform = `translateX(${(i / (N - 1)) * 614}%)`;
    const sizes = document.getElementById('orbitSizes');
    sizes.innerHTML = s.sizes.map((z) => `<button>${esc(z)}</button>`).join('');
    selectedSize = null;
  }

  document.getElementById('orbitSizes').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    [...b.parentElement.children].forEach((x) => x.classList.toggle('is-active', x === b));
    selectedSize = b.textContent;
  });
  document.getElementById('orbitDetails').addEventListener('click', () => quickView(ORBIT[idx]));

  // drag to spin
  const state = { rot: 0 };
  let down = false, lastX = 0, v = 0, moved = 0;
  section.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    down = true; lastX = e.clientX; v = 0; moved = 0;
    gsap.killTweensOf(state);
  });
  addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX; moved += Math.abs(dx);
    v = (dx / R) * (180 / Math.PI) * 1.4;
    state.rot += v;
    rot = state.rot; render();
  });
  addEventListener('pointerup', () => {
    if (!down) return;
    down = false;
    const target = Math.round((state.rot + v * 8) / step) * step;
    gsap.to(state, { rot: target, duration: 1.2, ease: 'expo.out', onUpdate: () => { rot = state.rot; render(); } });
  });
  // colour swatches jump the wheel to that colour
  const sw = document.getElementById('orbitSwatches');
  sw.innerHTML = ORBIT.map((s) => `<button style="--c:${esc(s.swatch)}" aria-label="${esc(s.short)}"></button>`).join('');
  [...sw.children].forEach((b, i) => b.addEventListener('click', () => spinTo(i)));

  // click a side piece to bring it to the top
  shoes.forEach((el, i) => el.addEventListener('click', () => {
    if (moved > 5) return;
    if (i === idx) return quickView(ORBIT[i]);
    spinTo(i);
  }));

  function spinTo(i) {
    let target = -i * step;
    while (target - state.rot > 180) target -= 360;
    while (target - state.rot < -180) target += 360;
    gsap.to(state, { rot: target, duration: 1.2, ease: 'expo.inOut', onUpdate: () => { rot = state.rot; render(); } });
  }

  layout();
  addEventListener('resize', layout);

  // intro spin as the section enters
  gsap.fromTo(state, { rot: step * 2.5 }, {
    rot: 0, ease: 'power3.out', duration: 2,
    scrollTrigger: { trigger: section, start: 'top 70%', once: true },
    onUpdate: () => { rot = state.rot; render(); },
  });
}
