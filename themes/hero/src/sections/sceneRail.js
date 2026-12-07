import { gsap } from 'gsap';
import { SCENE_RAIL } from '../data.js';
import { Hang } from '../lib/hang.js';
import { quickView } from '../lib/shop.js';

// Endless curved clothes rail: items drift along a sagging rod, follow its curve,
// swing with velocity, turn to front on hover and open a quick view on click.
export function initSceneRail(lenis) {
  const stage = document.getElementById('sceneStage');
  const wrap = document.getElementById('sceneItems');
  const path = document.getElementById('railPath');
  const svg = document.getElementById('sceneRail');
  const bar = document.getElementById('sceneProgress');
  const isTouch = matchMedia('(hover: none)').matches;

  const list = [...SCENE_RAIL, ...SCENE_RAIL, ...SCENE_RAIL];
  const items = list.map((item) => {
    const h = new Hang(item, { res: 700 });
    h.w = h.width();
    wrap.appendChild(h.el);
    h.onTurn = (face) => gsap.to(h, { w: h.width(face), duration: 0.7, ease: 'expo.out' });
    h.onAspect = () => { if (!gsap.isTweening(h)) h.w = h.width(); };
    if (!isTouch) {
      h.el.addEventListener('pointerenter', () => { hovered = h; h.turn('front'); });
      h.el.addEventListener('pointerleave', () => { if (hovered === h) hovered = null; h.turn('side'); });
    }
    h.el.addEventListener('click', () => {
      if (moved > 6) return;
      if (h.face === 'side') h.turn('front');
      else quickView(item);
    });
    return h;
  });

  let W = 0, H = 0, y0 = 0, sag = 0, gap = 14;
  const railY = (x) => { const t = Math.min(Math.max(x / W, -0.2), 1.2); return y0 + sag * 4 * t * (1 - t); };
  const railSlope = (x) => (sag * 4 * (1 - (2 * x) / W)) / W;

  function layout() {
    W = stage.clientWidth;
    H = stage.clientHeight;
    y0 = 18;
    sag = Math.min(46, W * 0.03);
    svg.setAttribute('viewBox', `0 0 ${W} 140`);
    path.setAttribute('d', `M -20 ${y0 + 6} Q ${W / 2} ${y0 + 6 + sag * 2} ${W + 20} ${y0 + 6}`);
    const gh = W < 900 ? Math.min(H * 0.86, W * 0.45) : Math.min(H * 0.78, 340);
    gap = Math.max(8, W * 0.008);
    items.forEach((h) => { h.setHeight(gh); h.w = h.width(); });
  }
  layout();
  addEventListener('resize', layout);

  // drift / drag state
  let offset = 0, vel = 0, dragging = false, lastX = 0, moved = 0, hovered = null;
  const auto = -0.45; // px per frame (60fps)

  stage.addEventListener('pointerdown', (e) => {
    dragging = true; moved = 0; lastX = e.clientX; vel = 0;
    stage.classList.add('is-dragging');
  });
  addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX; moved += Math.abs(dx);
    offset += dx; vel = dx;
  });
  addEventListener('pointerup', () => { dragging = false; stage.classList.remove('is-dragging'); });

  let scrollVel = 0;
  lenis.on('scroll', ({ velocity }) => { scrollVel = velocity; });

  // entrance: garments drop onto the rail
  gsap.from(items.map((h) => h.garment), { yPercent: -18, opacity: 0, duration: 1.4, ease: 'elastic.out(1, .55)', stagger: 0.05, delay: 0.3 });
  gsap.from(svg, { opacity: 0, scaleX: 0.6, duration: 1.2, ease: 'expo.out', transformOrigin: '50% 0' });

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(stage);

  gsap.ticker.add((time, dt) => {
    if (!visible) return;
    const f = Math.min(dt / 16.67, 3);
    if (!dragging) {
      vel *= 0.94;
      const drift = hovered ? auto * 0.1 : auto;
      offset += (drift - scrollVel * 0.35) * f + vel;
    }
    scrollVel *= 0.9;
    const total = items.reduce((a, h) => a + h.w + gap, 0);
    const speed = dragging ? vel : (hovered ? 0 : auto) - scrollVel * 0.35 + vel;
    let cursor = 0;
    for (const h of items) {
      const w = h.w;
      let x = ((cursor + offset) % total + total) % total - w - gap; // wrap
      cursor += w + gap;
      const cx = x + w / 2;
      const y = railY(cx);
      const rail = (Math.atan(railSlope(cx)) * 180) / Math.PI;
      h.el.style.transform = `translate3d(${x.toFixed(2)}px, ${(y - 2).toFixed(2)}px, 0) rotate(${(rail * 0.55).toFixed(3)}deg)`;
      h.el.style.width = `${w}px`;
      h.step(Math.max(-14, Math.min(14, -speed * 1.6)));
    }
    const p = (((-offset % total) + total) % total) / total;
    bar.style.transform = `translateX(${(p * 150).toFixed(2)}%)`;
  });
}
