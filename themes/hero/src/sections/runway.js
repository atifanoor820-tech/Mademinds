import { gsap } from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';
import { LOOKS, esc, img, money, VENDOR } from '../data.js';
import { addToCart, openCart, quickView } from '../lib/shop.js';

gsap.registerPlugin(Draggable, InertiaPlugin);

// "Try the Look": draggable line-up of models, pins on the active look and
// a side panel with the pieces + bundle price.
export function initRunway() {
  const viewport = document.getElementById('runwayViewport');
  const track = document.getElementById('runwayTrack');
  const dots = document.getElementById('runwayDots');
  const cards = document.getElementById('lookCards');
  let active = -1;

  const models = LOOKS.map((look, i) => {
    const m = document.createElement('div');
    m.className = 'model';
    m.innerHTML = `<img src="${esc(img(look.model, 900))}" alt="Look ${i + 1}: ${esc(look.name)}" draggable="false">` +
      look.pieces.map((p, j) => `<button class="model__pin" style="left:${p.pin[0]}%;top:${p.pin[1]}%" data-piece="${j}" aria-label="${esc(p.name)}">${j + 1}</button>`).join('');
    m.addEventListener('click', (e) => {
      const pin = e.target.closest('.model__pin');
      if (pin && i === active) quickView(look.pieces[+pin.dataset.piece]);
      else if (i !== active) goTo(i);
    });
    m.querySelectorAll('.model__pin').forEach((pin) => {
      pin.addEventListener('pointerenter', () => cards.children[+pin.dataset.piece]?.classList.add('is-hot'));
      pin.addEventListener('pointerleave', () => cards.children[+pin.dataset.piece]?.classList.remove('is-hot'));
    });
    track.appendChild(m);
    return m;
  });

  dots.innerHTML = LOOKS.map((l, i) => `<button>${String(i + 1).padStart(2, '0')}<em>${esc(l.name)}</em></button>`).join('');
  [...dots.children].forEach((d, i) => d.addEventListener('click', () => goTo(i)));

  // x position that centres model i in the viewport
  const targetX = (i) => {
    const m = models[i];
    return viewport.clientWidth * 0.42 - (m.offsetLeft + m.offsetWidth / 2);
  };
  const snaps = () => models.map((_, i) => targetX(i));

  function nearest(x) {
    let best = 0, d = Infinity;
    snaps().forEach((s, i) => { const dd = Math.abs(s - x); if (dd < d) { d = dd; best = i; } });
    return best;
  }

  function styleModels() {
    const x = gsap.getProperty(track, 'x');
    const cx = viewport.clientWidth * 0.42;
    models.forEach((m) => {
      const mc = m.offsetLeft + m.offsetWidth / 2 + x;
      const d = Math.min(Math.abs(mc - cx) / (viewport.clientWidth * 0.5), 1);
      gsap.set(m, { scale: 1 - d * 0.28, opacity: 1 - d * 0.55 });
    });
  }

  function setActive(i) {
    if (i === active) return;
    active = i;
    const look = LOOKS[i];
    models.forEach((m, k) => m.classList.toggle('is-active', k === i));
    [...dots.children].forEach((d, k) => d.classList.toggle('is-active', k === i));
    document.getElementById('lookName').textContent = `Look ${i + 1}: ${look.name}`;
    document.getElementById('lookCount').textContent = `${look.pieces.length} pieces`;
    const full = look.pieces.reduce((a, p) => a + p.price, 0) * 0.9;
    document.getElementById('addLook').textContent = `Add full look — ${money(full)}`;
    cards.innerHTML = look.pieces.map((p, j) => `
      <div class="card" data-j="${j}">
        <div class="card__thumb"><img src="${esc(img(p.thumb, 300))}" alt=""><b>${j + 1}</b></div>
        <div class="card__info"><small>${esc(VENDOR)}</small><p>${esc(p.name)}</p><span>${money(p.price)}</span></div>
        <button class="card__add" aria-label="Add ${esc(p.name)}">+</button>
      </div>`).join('');
    [...cards.children].forEach((c, j) => {
      const p = look.pieces[j];
      c.addEventListener('click', (e) => {
        if (e.target.closest('.card__add')) { addToCart(p, p.sizes[0]); openCart(); } else quickView(p);
      });
    });
    gsap.from(cards.children, { y: 24, opacity: 0, duration: 0.7, ease: 'expo.out', stagger: 0.08 });
  }

  function goTo(i) {
    gsap.to(track, { x: targetX(i), duration: 1.1, ease: 'expo.out', onUpdate: styleModels });
    setActive(i);
  }

  document.getElementById('addLook').addEventListener('click', () => {
    LOOKS[active].pieces.forEach((p) => addToCart(p, p.sizes[0], p.price * 0.9));
    openCart();
  });

  const [drag] = Draggable.create(track, {
    type: 'x',
    trigger: viewport,
    inertia: true,
    dragClickables: false,
    edgeResistance: 0.8,
    onPress() { this.applyBounds({ minX: targetX(models.length - 1), maxX: targetX(0) }); },
    snap: (x) => targetX(nearest(x)),
    onDrag() { styleModels(); setActive(nearest(this.x)); },
    onThrowUpdate() { styleModels(); setActive(nearest(this.x)); },
  });

  const init = () => { gsap.set(track, { x: targetX(Math.max(active, 0)) }); styleModels(); };
  setActive(0);
  // wait for model images so offsets are right
  Promise.all(models.map((m) => m.querySelector('img').decode().catch(() => {}))).then(init);
  init();
  addEventListener('resize', init);
  return drag;
}
