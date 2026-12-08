import { gsap } from 'gsap';
import { esc, img, money } from '../data.js';

// A garment / bag hanging from a hook. Has side / front / back photos and
// fakes a 3D "turn" by squashing on X while cross-fading views.
export class Hang {
  constructor(item, { tag = true, res = 640 } = {}) {
    this.item = item;
    this.face = 'side';
    this.h = 300;
    this.aspect = { side: 0.35, front: 0.615, back: 0.62 };
    this.angle = 0; // swing angle (deg)
    this.vel = 0;
    this.el = document.createElement('div');
    this.el.className = 'hang';
    this.el.setAttribute('role', 'button');
    this.el.setAttribute('aria-label', item.name);
    this.el.innerHTML = `
      <div class="hang__garment">
        ${['side', 'front', 'back'].map((f) => `<div class="hang__view" data-face="${f}" style="opacity:${f === 'side' ? 1 : 0}"><img alt="${esc(item.name)} – ${f}" draggable="false" ${f === 'side' ? '' : 'loading="lazy"'} src="${esc(img(item[f], res))}"></div>`).join('')}
      </div>
      ${tag ? `<div class="hang__tag"><span>${window.MM ? money(item.price) : `$${item.price}`}</span></div>` : ''}`;
    this.garment = this.el.querySelector('.hang__garment');
    this.tag = this.el.querySelector('.hang__tag');
    this.views = {};
    this.el.querySelectorAll('.hang__view').forEach((v) => {
      const f = v.dataset.face;
      this.views[f] = v;
      const im = v.querySelector('img');
      const set = () => { if (im.naturalWidth) { this.aspect[f] = im.naturalWidth / im.naturalHeight; this.onAspect?.(); } };
      im.complete ? set() : im.addEventListener('load', set, { once: true });
    });
    this.tagAngle = 0;
    this.tagVel = 0;
  }

  width(face = this.face) { return this.h * this.aspect[face]; }

  setHeight(h) { this.h = h; this.el.style.height = `${h}px`; }

  turn(face) {
    if (face === this.face) return;
    const from = this.views[this.face];
    const to = this.views[face];
    this.face = face;
    gsap.timeline({ defaults: { ease: 'power2.inOut' } })
      .to(this.garment, { scaleX: 0.55, duration: 0.22 })
      .add(() => { from.style.opacity = 0; to.style.opacity = 1; })
      .to(this.garment, { scaleX: 1, duration: 0.45, ease: 'back.out(1.6)' });
    this.kick(face === 'side' ? -3 : 4);
    this.onTurn?.(face);
  }

  kick(force = 4) { this.vel += force; this.tagVel += force * 2.4; }

  // Spring physics for the swing, called every frame.
  step(target = 0) {
    this.vel += (target - this.angle) * 0.06;
    this.vel *= 0.9;
    this.angle += this.vel;
    this.tagVel += (-this.angle * 1.5 - this.tagAngle) * 0.05;
    this.tagVel *= 0.88;
    this.tagAngle += this.tagVel;
    this.garment.style.rotate = `${this.angle.toFixed(3)}deg`;
    if (this.tag) this.tag.style.rotate = `${(this.tagAngle - 8).toFixed(3)}deg`;
  }
}
