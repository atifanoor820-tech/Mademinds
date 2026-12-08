import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { COORDS, esc, img, money } from '../data.js';
import { quickView } from '../lib/shop.js';

// Co-ord sets: the section pins while you scroll and the cards slide sideways,
// each card tilting in 3D as it passes the centre. Cards follow the mouse.
export function initLookbook() {
  const section = document.getElementById('coords');
  const track = document.getElementById('coordTrack');
  const counter = document.getElementById('coordCount');

  track.innerHTML = COORDS.map((c, i) => `
    <article class="look" data-i="${i}">
      <div class="look__media"><img src="${esc(img(c.img))}" alt="${esc(c.name)}" loading="lazy" draggable="false"></div>
      <div class="look__info">
        <span>${String(i + 1).padStart(2, '0')}</span>
        <h3>${esc(c.name)}</h3>
        <p>${money(c.price)}${c.compare ? ` <s>${money(c.compare)}</s>` : ''}</p>
      </div>
      ${c.compare ? `<b class="look__badge">${Math.round((1 - c.price / c.compare) * 100)}% off</b>` : ''}
    </article>`).join('');
  const cards = [...track.children];
  cards.forEach((card, i) => {
    card.addEventListener('click', () => quickView(COORDS[i]));
    const media = card.querySelector('.look__media');
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      gsap.to(media, { rotateY: x * 14, rotateX: -y * 14, duration: 0.6, ease: 'power3.out' });
    });
    card.addEventListener('pointerleave', () => gsap.to(media, { rotateY: 0, rotateX: 0, duration: 0.9, ease: 'elastic.out(1,.5)' }));
  });
  counter.textContent = `${COORDS.length} sets`;

  const mm = gsap.matchMedia();
  mm.add('(min-width: 900px)', () => {
    const dist = () => track.scrollWidth - innerWidth + 80;
    const tween = gsap.to(track, {
      x: () => -dist(),
      ease: 'none',
      scrollTrigger: {
        trigger: section, start: 'top top', end: () => `+=${dist()}`,
        pin: true, scrub: 1, invalidateOnRefresh: true,
        onUpdate: (s) => gsap.set('#coordBar', { scaleX: s.progress }),
      },
    });
    // 3D tilt depending on position while scrolling sideways
    cards.forEach((card) => {
      gsap.to(card, {
        ease: 'none',
        keyframes: { rotateY: [-26, 0, 26], z: [-140, 0, -140], easeEach: 'none' },
        scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true },
      });
    });
  });
}
