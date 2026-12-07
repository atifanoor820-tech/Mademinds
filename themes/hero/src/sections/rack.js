import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { RACK, BAG_RAIL } from '../data.js';
import { Hang } from '../lib/hang.js';
import { quickView } from '../lib/shop.js';

// Straight chrome rail. Pieces drop onto their hooks when scrolled into view,
// swing on hover and turn to face you.
export function initRacks() {
  document.querySelectorAll('[data-rack]').forEach((rail) => {
    const data = rail.dataset.rack === 'bags' ? BAG_RAIL : RACK;
    const row = document.createElement('div');
    row.className = 'rack__items';
    rail.appendChild(row);
    const isTouch = matchMedia('(hover: none)').matches;

    const items = data.map((item) => {
      const h = new Hang(item, { res: 600 });
      row.appendChild(h.el);
      const fit = () => { h.el.style.width = `${h.width()}px`; };
      h.onAspect = fit;
      h.onTurn = fit;
      if (!isTouch) {
        h.el.addEventListener('pointerenter', () => h.turn('front'));
        h.el.addEventListener('pointerleave', () => h.turn('side'));
        h.el.addEventListener('pointermove', (e) => {
          const r = h.el.getBoundingClientRect();
          h.vel += ((e.clientX - r.left) / r.width - 0.5) * 0.25;
        });
      }
      h.el.addEventListener('click', () => (isTouch && h.face === 'side' ? h.turn('front') : quickView(item)));
      return h;
    });

    function layout() {
      const W = rail.clientWidth;
      const n = items.length;
      const avg = items.reduce((a, h) => a + h.aspect.side, 0) / n;
      // leave room for one piece to open to its front view
      const H = Math.min(420, (W * 0.92 - n * 14) / (n * avg + 0.35));
      rail.style.height = `${H + 40}px`;
      items.forEach((h) => { h.setHeight(H); h.el.style.width = `${h.width()}px`; });
    }
    layout();
    addEventListener('resize', layout);

    gsap.set(items.map((h) => h.garment), { yPercent: -110, opacity: 0 });
    ScrollTrigger.create({
      trigger: rail,
      start: 'top 75%',
      once: true,
      onEnter: () => {
        gsap.to(items.map((h) => h.garment), {
          yPercent: 0, opacity: 1, duration: 1.1, ease: 'bounce.out', stagger: { each: 0.07, from: 'center' },
          onComplete() { /* nothing */ },
        });
        items.forEach((h, i) => gsap.delayedCall(0.6 + i * 0.07, () => h.kick(i % 2 ? 5 : -5)));
      },
    });

    let visible = false;
    ScrollTrigger.create({ trigger: rail, start: 'top bottom', end: 'bottom top', onToggle: (s) => { visible = s.isActive; } });
    gsap.ticker.add(() => { if (visible) items.forEach((h) => h.step(0)); });
  });
}
