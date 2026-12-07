import * as THREE from 'three';
import { ROOM, buildBoutiqueRoom } from './room.js';
import { createCartController } from './cart.js';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const damp = (k, dt) => 1 - Math.exp(-k * dt);

/**
 * Interactive 3D Walk-In Boutique controller:
 * - Orbit & idle drift in Store overview, smooth glides to Clothing rail, Caps pegboard, Bags & Shoes walls
 * - Raycast hover + spring-pendulum garment swing + neighboring garment parting
 * - Glass product drawer with color-swatch 3D texture swapping, size availability, gallery lightbox, and flying cart
 */
export function mountVirtualStore(root, items, config) {
  const $ = (q) => root.querySelector(q);
  const $$ = (q) => root.querySelectorAll(q);

  // Build accessible hidden list + 2D fallback flat grid
  const listEl = $('[data-list]');
  const flatEl = $('[data-flat]');
  items.forEach((it, k) => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.pick = String(k);
    btn.textContent = it.title;
    li.appendChild(btn);
    listEl.appendChild(li);

    const card = document.createElement('a');
    card.className = 'vs-card';
    card.href = '#';
    card.addEventListener('click', (e) => {
      e.preventDefault();
      if (api) api.open(k);
    });
    const pic = document.createElement('span');
    pic.className = 'vs-card-pic';
    const im = document.createElement('img');
    im.src = it.thumb || it.image;
    im.alt = it.title;
    im.loading = 'lazy';
    pic.appendChild(im);
    const name = document.createElement('span');
    name.className = 'vs-card-name';
    name.textContent = it.title;
    card.append(pic, name);
    if (it.product) {
      const pr = document.createElement('span');
      pr.className = 'vs-card-price';
      pr.textContent = it.product.price;
      card.appendChild(pr);
    }
    flatEl.appendChild(card);
  });

  // Check WebGL2 capability
  const testCanvas = document.createElement('canvas');
  let hasGL2 = false;
  try {
    hasGL2 = Boolean(window.WebGL2RenderingContext && testCanvas.getContext('webgl2'));
  } catch {
    hasGL2 = false;
  }
  if (!hasGL2) {
    root.classList.add('is-flat');
    return null;
  }

  const toast = (text) => {
    const box = $('[data-toast]');
    if (!text || !box) return;
    box.innerHTML = '';
    const p = document.createElement('p');
    p.textContent = text;
    box.appendChild(p);
    clearTimeout(box._t);
    box._t = setTimeout(() => {
      box.innerHTML = '';
    }, 3600);
  };

  const cart = createCartController(root, { onToast: toast });

  const st = {
    mode: 'store',
    open: -1,
    yaw: 0,
    yawTo: 0,
    pitch: 0,
    railX: 0,
    railTo: 0,
    pan: 0,
    panTo: 0,
    focus: -1,
    hover: -1,
    drag: null,
    ptr: null,
    touch: false,
    idle: 0,
  };

  const cv = $('[data-canvas]');
  const css = getComputedStyle(root);
  const cssCol = (n, fallback) => new THREE.Color(css.getPropertyValue(n).trim() || fallback);

  const palette = {
    wall: cssCol('--vs-wall', '#e8e1d6'),
    feature: cssCol('--vs-feature', '#26342d'),
    floor: cssCol('--vs-floor', '#a89e91'),
    wood: cssCol('--vs-wood', '#bc9f7c'),
    metal: cssCol('--vs-metal', '#b8955a'),
    glow: cssCol('--vs-glow', '#ffd49a'),
    logoInk: cssCol('--vs-logo-ink', '#efe5cf'),
  };
  const fonts = {
    sans: (css.getPropertyValue('--vs-sans').trim() || 'Inter').replace(/['"]/g, ''),
    logo: (css.getPropertyValue('--vs-logo').trim() || 'Archivo').replace(/['"]/g, ''),
  };

  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
  const lightMode =
    matchMedia('(max-width: 760px)').matches ||
    (navigator.hardwareConcurrency || 8) <= 4 ||
    (navigator.deviceMemory || 8) <= 4;

  const quality = { level: lightMode ? 1 : 0, n: 0, sum: 0 };
  renderer.setPixelRatio(Math.min(devicePixelRatio, lightMode ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = palette.wall.clone().multiplyScalar(0.5);
  const camera = new THREE.PerspectiveCamera(52, 1, 0.05, 60);

  let raf = 0;
  let last = 0;
  let seen = true;
  let lazy = false;
  const kick = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };

  const room = buildBoutiqueRoom({
    renderer,
    scene,
    camera,
    canvas: cv,
    palette,
    fonts,
    config,
    items,
    lightMode,
    onReadyKick: kick,
  });

  // ── Load all product cutout textures & place every piece at its wall station ──
  const loader = new THREE.ImageBitmapLoader().setOptions({
    imageOrientation: 'flipY',
    premultiplyAlpha: 'none',
  });
  const loadPic = (url, done) =>
    loader.load(url, (bmp) => {
      const t = new THREE.Texture(bmp);
      t.colorSpace = THREE.SRGBColorSpace;
      t.flipY = false;
      t.anisotropy = 8;
      t.needsUpdate = true;
      renderer.initTexture(t);
      done(t);
    });

  let pending = items.length;
  const markLoaded = () => {
    if (--pending <= 0) {
      root.classList.add('is-ready');
      kick();
    }
  };

  const clothes = room.lists.clothing;
  const caps = room.lists.caps;
  const maxClothH = Math.max(...clothes.map((i) => items[i].px[1]), 1);

  const pieces = items.map((it, i) => {
    const tex = new THREE.Texture();
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false;
    tex.anisotropy = 8;
    loader.load(
      it.image,
      (bmp) => {
        tex.image = bmp;
        tex.needsUpdate = true;
        renderer.initTexture(tex);
        markLoaded();
      },
      undefined,
      markLoaded,
    );

    const [pw, ph] = it.px;
    let h = 0.4;
    const base = new THREE.Vector3();
    let face = 0;
    let hang = false;

    if (it.cat === 'clothing') {
      const k = clothes.indexOf(i);
      h = (ph / maxClothH) * room.rail.tallest;
      hang = true;
      base.set(k * room.rail.gap - ((clothes.length - 1) * room.rail.gap) / 2, room.rail.y + 0.02, room.rail.z + 0.02);
    } else if (it.cat === 'caps') {
      const k = caps.indexOf(i);
      const cols = room.peg.cols;
      h = 0.22;
      base.set(
        -ROOM.x + 0.2,
        room.peg.top - Math.floor(k / cols) * 0.4 - h / 2 + 0.06,
        -1.2 + ((k % cols) - (cols - 1) / 2) * 0.62,
      );
      face = Math.PI / 2;
    } else {
      const sl = room.slots[i];
      h = sl.h;
      base.copy(sl.pos);
      base.y += h / 2;
      face = sl.face;
    }

    const w = (pw / ph) * h;
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: new THREE.Color(1, 0.965, 0.92),
      transparent: true,
      alphaTest: 0.03,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    const holder = new THREE.Group();
    holder.position.copy(base);
    holder.rotation.y = face;
    holder.add(mesh);
    scene.add(holder);

    mesh.scale.set(w, h, 1);
    mesh.position.y = hang ? -h / 2 : 0;

    const sh = room.makeShade(w * 1.25, h * 1.05, hang ? 0.16 : 0.12);
    sh.position.set(0.05, hang ? -h / 2 - 0.03 : -0.02, -0.03);
    holder.add(sh);

    return {
      i,
      it,
      holder,
      mesh,
      mat,
      sh,
      w,
      h,
      base: base.clone(),
      face,
      hang,
      label: room.slots[i] && room.slots[i].label,
      sit: Boolean(room.slots[i]),
      lo: 1,
      s: 1,
      z: 0,
      op: 1,
      off: 0,
      sw: 0,
      swV: 0,
      orig: null,
      want: null,
    };
  });

  // ── Camera stations & responsive sizing ──
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const centre = V(0, 1.62, 0.6);
  const shelfZ = room.shoeWall.centre;
  const stops = {
    caps: { pos: V(-2.2, 1.62, -1.2), look: V(-ROOM.x, 1.55, -1.2) },
    shoes: {
      pos: V(ROOM.x - (room.shoeWall.cols > 4 ? 3.35 : 2.75), 1.35, shelfZ),
      look: V(ROOM.x, 1.3, shelfZ),
      phone: 1.35,
    },
    bags: { pos: V(0, 1.4, ROOM.z1 - 2.4), look: V(0, 1.3, ROOM.z1), phone: 1.5 },
  };

  const cam = { pos: centre.clone().add(V(0, 0.05, 1.2)), look: V(0, 1.5, -3) };
  const tp = new THREE.Vector3();
  const tl = new THREE.Vector3();
  const projV = new THREE.Vector3();

  let Wd = 1;
  let Hd = 1;
  let narrow = false;
  let railDist = 2;

  const resize = () => {
    Wd = Math.max(1, root.clientWidth);
    Hd = Math.max(1, root.clientHeight);
    narrow = Wd < 760;
    renderer.setSize(Wd, Hd, false);
    camera.aspect = Wd / Hd;
    camera.fov = narrow ? 62 : 50;
    camera.updateProjectionMatrix();
    railDist = (narrow ? 2.0 : 2.95) / (2 * Math.tan((camera.fov / 2) * (Math.PI / 180))) + 0.1;
  };
  resize();
  const ro = new ResizeObserver(() => {
    resize();
    kick();
  });
  ro.observe(root);

  // ── Raycasting helper ──
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pick = (e) => {
    const r = cv.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(pieces.filter((p) => p.op > 0.5).map((p) => p.mesh));
    if (!hits.length) return -1;
    const found = pieces.find((p) => p.mesh === hits[0].object);
    return found ? found.i : -1;
  };

  const caption = $('[data-caption]');
  const sheet = $('[data-panel]');
  const DRIFT_END = 25;

  // ── Main animation loop (demand-driven, rests cleanly when still) ──
  function frame(now) {
    raf = 0;
    if (last && now - last < (lazy ? 32 : 15)) {
      raf = requestAnimationFrame(frame);
      return;
    }
    const dt = Math.min(0.033, last ? (now - last) / 1000 : 0.016);
    last = now;
    let moving = false;
    const o = st.open;
    const mode = st.mode;
    const calm = still();

    if (mode === 'store') {
      if (!st.drag && !calm && st.idle < DRIFT_END && st.hover < 0) {
        st.idle += dt;
        if (st.idle > 2.5) st.yawTo += dt * 0.05;
      }
      st.yaw += (st.yawTo - st.yaw) * (calm ? 1 : damp(4, dt));
      tp.copy(centre);
      tl.set(centre.x + Math.sin(st.yaw) * 4, 1.5 + st.pitch, centre.z - Math.cos(st.yaw) * 4);
      if (Math.abs(st.yawTo - st.yaw) > 0.0005 || (!calm && !st.drag && st.idle < DRIFT_END)) moving = true;
    } else if (mode === 'clothing') {
      st.railX += (st.railTo - st.railX) * (calm ? 1 : damp(st.drag ? 12 : 5, dt));
      let x = st.railX;
      if (o >= 0) x = pieces[o].base.x + (narrow ? 0 : 0.62);
      if (narrow && o >= 0) {
        const pc = pieces[o];
        const t = Math.tan((camera.fov * Math.PI) / 360);
        const f = clamp((sheet.offsetTop || Hd * 0.68) / Hd, 0.3, 0.9);
        const top = room.rail.y + 0.08;
        const bot = room.rail.y - pc.h * 1.28 - 0.02;
        const d = Math.max((top - bot) / (t * (2 * f - 0.3)), (pc.w * 0.72) / (t * camera.aspect));
        const cy = top - 0.76 * d * t;
        tp.set(x, cy, room.rail.z + 0.22 + d);
        tl.set(x, cy, room.rail.z + 0.22);
      } else {
        tp.set(x, narrow ? 1.55 : 1.8, room.rail.z + railDist);
        tl.set(x, narrow ? 1.45 : 1.66, room.rail.z);
      }
      if (Math.abs(st.railTo - st.railX) > 0.0005) moving = true;
    } else {
      const sp = stops[mode];
      tp.copy(sp.pos);
      tl.copy(sp.look);
      if (narrow) tp.sub(tl).multiplyScalar(sp.phone || 1.7).add(tl);

      st.pan += (st.panTo - st.pan) * (calm ? 1 : damp(st.drag ? 12 : 5, dt));
      if (o < 0 && st.pan) {
        projV.copy(tl).sub(tp);
        projV.y = 0;
        projV.normalize();
        const sx = -projV.z;
        const sz = projV.x;
        tp.x += sx * st.pan;
        tp.z += sz * st.pan;
        tl.x += sx * st.pan;
        tl.z += sz * st.pan;
      }
      if (Math.abs(st.panTo - st.pan) > 0.001) moving = true;

      if (o >= 0) {
        const p = pieces[o];
        const fwd = V(0, 0, 1).applyAxisAngle(V(0, 1, 0), p.face);
        tp.copy(p.holder.position).addScaledVector(fwd, p.sit ? (narrow ? 1.35 : 1.3) : narrow ? 1.0 : 0.9);
        tl.copy(p.holder.position);
        if (!narrow) {
          const side = V(1, 0, 0).applyAxisAngle(V(0, 1, 0), p.face);
          tp.addScaledVector(side, p.sit ? 0.36 : 0.28);
          tl.addScaledVector(side, p.sit ? 0.36 : 0.28);
        } else {
          tl.y -= p.sit ? 0.22 : 0.18;
        }
      }
    }

    const kCam = calm ? 1 : damp(st.drag ? 10 : 3, dt);
    cam.pos.lerp(tp, kCam);
    cam.look.lerp(tl, kCam);
    if (cam.pos.distanceTo(tp) + cam.look.distanceTo(tl) > 0.002) moving = true;
    camera.position.copy(cam.pos);
    camera.lookAt(cam.look);

    // Re-evaluate hover under a resting pointer as camera glides
    if (st.ptr && !narrow && o < 0 && !st.drag) {
      const h = pick(st.ptr);
      const nh = h >= 0 && (mode === 'store' || items[h].cat === mode) ? h : -1;
      if (nh !== st.hover) {
        st.hover = nh;
        root.classList.toggle('is-point', nh >= 0);
      }
    }

    // Active focus piece
    let focus = -1;
    if (mode === 'clothing') {
      if (o >= 0) focus = o;
      else if (narrow || st.touch) {
        let best = 1e9;
        for (const i of clothes) {
          const d = Math.abs(pieces[i].base.x - st.railX);
          if (d < best) {
            best = d;
            focus = i;
          }
        }
      } else focus = st.hover;
    } else if (o >= 0) {
      focus = o;
    } else if (st.hover >= 0) {
      focus = st.hover;
    }

    if (focus !== st.focus) {
      if (focus >= 0 && pieces[focus].hang) pieces[focus].swV += 0.9;
      st.focus = focus;
    }

    for (const p of pieces) {
      const isF = p.i === focus;
      const inCat = mode === p.it.cat;
      const near = inCat || o >= 0 || mode === 'store';
      const sTo = isF && near ? (p.hang ? 1.28 : p.sit ? 1.12 : 1.3) : 1;
      const zTo = isF && near ? (p.hang ? 0.22 : p.sit ? 0.03 : 0.12) : 0;
      let offTo = 0;
      if (p.hang && (mode === 'clothing' || mode === 'store') && focus >= 0 && pieces[focus].hang && !isF) {
        const d = pieces[focus].base.x - p.base.x;
        offTo = (-Math.sign(d) * (o >= 0 ? 0 : 0.17)) / Math.max(1, Math.abs(d) / room.rail.gap);
      }
      const opTo = o >= 0 && !isF ? 0.12 : 1;
      const kk = calm ? 1 : damp(7, dt);

      p.s += (sTo - p.s) * kk;
      p.z += (zTo - p.z) * kk;
      p.off += (offTo - p.off) * kk;
      p.op += (opTo - p.op) * kk;

      if (p.hang) {
        p.swV += (-p.sw * 38 - p.swV * 3) * dt;
        p.sw += p.swV * dt;
        if (calm) {
          p.sw = 0;
          p.swV = 0;
        }
      }

      const fwd = Math.sin(p.face);
      const fz = Math.cos(p.face);
      p.holder.position.set(p.base.x + p.off * (p.hang ? 1 : 0) + fwd * p.z, p.base.y, p.base.z + fz * p.z);
      p.holder.rotation.z = p.hang ? p.sw * 0.08 : 0;
      p.mesh.scale.set(p.w * p.s, p.h * p.s, 1);

      if (p.hang) p.mesh.position.y = (-p.h * p.s) / 2;
      else if (p.sit) p.mesh.position.y = (p.h * p.s - p.h) / 2;

      if (p.label) {
        const lTo = o >= 0 ? 0.1 : 1;
        p.lo += (lTo - p.lo) * kk;
        p.label.material.opacity = p.lo;
        if (Math.abs(lTo - p.lo) > 0.005) moving = true;
      }

      p.sh.scale.set(p.s, p.s, 1);
      p.sh.position.y = p.hang ? (-p.h * p.s) / 2 - 0.03 : p.sit ? -0.06 : -0.02;
      if (p.sit || p.it.cat === 'caps') p.sh.visible = false;
      p.sh.position.z = -0.03 - p.z * 0.9;
      p.mat.opacity = p.op;
      p.sh.material.opacity = (p.hang ? 0.16 : 0.12) * p.op * (1 - p.z * 0.6);
      p.mesh.renderOrder = isF ? 100 : 10 + p.i;
      p.sh.renderOrder = 1;

      if (
        Math.abs(sTo - p.s) + Math.abs(zTo - p.z) + Math.abs(offTo - p.off) + Math.abs(opTo - p.op) > 0.002 ||
        Math.abs(p.sw) > 0.001 ||
        Math.abs(p.swV) > 0.01
      ) {
        moving = true;
      }
    }

    // Floating product caption pill
    const showCap = focus >= 0 && o < 0 && (mode !== 'store' || !narrow);
    if (showCap) {
      const p = pieces[focus];
      projV.copy(p.holder.position);
      projV.y += p.hang ? -p.h * p.s - 0.06 : -(p.h * p.s) / 2 - 0.05;
      projV.project(camera);
      caption.style.transform = `translate(${(((projV.x + 1) / 2) * Wd).toFixed(1)}px, ${(((1 - projV.y) / 2) * Hd).toFixed(1)}px)`;
      if (caption.dataset.i !== String(focus)) {
        caption.dataset.i = String(focus);
        caption.innerHTML = '';
        const b = document.createElement('b');
        b.textContent = p.it.title;
        caption.append(b, document.createTextNode(p.it.product ? '  ·  ' + p.it.product.price : ''));
      }
    }
    caption.classList.toggle('is-on', showCap);

    // Concrete floor planar reflection (adaptive quality step-down if slow)
    if (quality.level < 1) {
      room.reflUniforms.uAmt.value = 0.42;
      room.renderReflection();
    } else {
      room.reflUniforms.uAmt.value = 0;
    }

    if (moving && dt > 0) {
      quality.n++;
      quality.sum += dt;
      if (quality.n >= 45) {
        if (quality.sum / quality.n > 0.026 && quality.level < 3) {
          quality.level++;
          if (quality.level === 2) {
            renderer.setPixelRatio(1);
            resize();
          }
          if (quality.level === 3) {
            renderer.shadowMap.enabled = false;
            scene.traverse((obj) => {
              if (obj.material) obj.material.needsUpdate = true;
            });
          }
        }
        quality.n = 0;
        quality.sum = 0;
      }
    }

    if (room.mannequin) {
      const m = room.mannequin;
      const a = Math.atan2(camera.position.x - m.holder.position.x, camera.position.z - m.holder.position.z);
      let d = a - m.face;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      m.holder.rotation.y = m.face + clamp(d, -0.9, 0.9) + m.turn;
    }

    renderer.render(scene, camera);
    lazy = mode === 'store' && st.idle > 2.5 && !st.drag && Math.abs(st.yawTo - st.yaw) < 0.03;
    if ((moving || root.classList.contains('is-drag')) && seen) {
      raf = requestAnimationFrame(frame);
    } else {
      last = 0;
    }
  }

  // ── Pointer & touch gestures on canvas ──
  const onDown = (e) => {
    if (e.target !== cv || (e.pointerType === 'mouse' && e.button !== 0)) return;
    st.touch = e.pointerType !== 'mouse';
    st.drag = {
      x: e.clientX,
      y: e.clientY,
      moved: 0,
      pan0: st.panTo,
      yaw0: st.yawTo,
      rail0: st.railTo,
      vel: 0,
      lx: e.clientX,
      t: performance.now(),
    };
    st.idle = 0;
    root.classList.add('is-drag');
    kick();
  };

  const onMove = (e) => {
    const d = st.drag;
    if (d) {
      const dx = e.clientX - d.x;
      const now = performance.now();
      d.moved = Math.max(d.moved, Math.hypot(dx, e.clientY - d.y));
      d.vel = (e.clientX - d.lx) / Math.max(8, now - d.t);
      d.lx = e.clientX;
      d.t = now;
      if (st.mode === 'store') {
        st.yawTo = d.yaw0 - (dx / Wd) * 2.6;
      } else if (st.mode !== 'clothing' && st.open < 0 && narrow) {
        st.panTo = clamp(d.pan0 - (dx / Wd) * 2.4, -1.25, 1.25);
      } else if (st.mode === 'clothing' && st.open < 0) {
        st.railTo = clamp(
          d.rail0 - (dx / Wd) * (narrow ? 2.2 : 4.2),
          -room.railHalf - 0.1,
          room.railHalf + 0.1,
        );
      }
      kick();
      return;
    }

    if (e.pointerType !== 'mouse' || st.open >= 0 || cart.isOpen()) return;
    const r = cv.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
      if (st.ptr) {
        st.ptr = null;
        st.hover = -1;
        kick();
      }
      return;
    }
    st.ptr = { clientX: e.clientX, clientY: e.clientY };
    if (st.mode === 'clothing' && !narrow) {
      const u = clamp((e.clientX - r.left - r.width * 0.1) / (r.width * 0.8), 0, 1);
      st.railTo = (u * 2 - 1) * room.railHalf;
    }
    const h = pick(e);
    st.hover = h >= 0 && (st.mode === 'store' || items[h].cat === st.mode) ? h : -1;
    root.classList.toggle('is-point', st.hover >= 0);
    kick();
  };

  const onUp = (e) => {
    const d = st.drag;
    st.drag = null;
    root.classList.remove('is-drag');
    if (!d) return;
    if (d.moved < 7) {
      const i = pick(e);
      if (i >= 0) {
        if (st.mode === 'store' || items[i].cat === st.mode || st.open >= 0) api.open(i);
      } else if (st.open >= 0) {
        api.closePanel();
      }
    } else if (
      st.open >= 0 &&
      Math.abs(e.clientX - d.x) > 45 &&
      Math.abs(e.clientX - d.x) > Math.abs(e.clientY - d.y) * 1.3
    ) {
      api.step(e.clientX < d.x ? 1 : -1);
    } else if (st.mode === 'clothing' && narrow && st.open < 0) {
      const to = st.railTo - d.vel * 0.9;
      const n = Math.round((to + room.railHalf) / room.rail.gap);
      st.railTo = clamp(n * room.rail.gap - room.railHalf, -room.railHalf, room.railHalf);
    }
    kick();
  };

  // Mobile pull-down to close panel
  {
    let y0 = null;
    let dy = 0;
    sheet.addEventListener('pointerdown', (e) => {
      if (!narrow || e.pointerType === 'mouse' || e.target.closest('button, input, select, a, label')) return;
      y0 = e.clientY;
      dy = 0;
      sheet.style.transition = 'none';
      try {
        sheet.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    });
    sheet.addEventListener('pointermove', (e) => {
      if (y0 === null) return;
      dy = Math.max(0, e.clientY - y0);
      sheet.style.transform = `translateY(${dy}px)`;
    });
    const endPull = () => {
      if (y0 === null) return;
      y0 = null;
      sheet.style.transition = '';
      sheet.style.transform = '';
      if (dy > 70) api.closePanel();
    };
    sheet.addEventListener('pointerup', endPull);
    sheet.addEventListener('pointercancel', endPull);
  }

  cv.addEventListener('pointerdown', onDown);
  addEventListener('pointermove', onMove);
  addEventListener('pointerup', onUp);
  addEventListener('pointercancel', onUp);

  // ── Product Panel, Color Swatch 3D Swap, Lightbox Zoom, Add-to-Cart Fly ──
  let chosen = [];
  let swapped = -1;
  let zk = -1;

  const setPic = (i, url, px) => {
    const pc = pieces[i];
    if (!pc) return;
    if (!pc.orig) pc.orig = { map: pc.mat.map, w: pc.w };
    pc.want = url;
    swapped = i;
    loadPic(url, (t) => {
      if (pc.want !== url) return t.dispose();
      if (pc.mat.map !== pc.orig.map) pc.mat.map.dispose();
      pc.mat.map = t;
      pc.w = (px[0] / px[1]) * pc.h;
      pc.mat.needsUpdate = true;
      kick();
    });
  };

  const restorePic = () => {
    const pc = swapped >= 0 ? pieces[swapped] : null;
    swapped = -1;
    if (!pc || !pc.orig) return;
    pc.want = null;
    if (pc.mat.map !== pc.orig.map) {
      pc.mat.map.dispose();
      pc.mat.map = pc.orig.map;
      pc.w = pc.orig.w;
      pc.mat.needsUpdate = true;
      kick();
    }
  };

  const qtyFor = (v, n) => {
    const min = v.min || 1;
    const step = v.step || 1;
    let q = Math.max(min, Math.round((n - min) / step) * step + min);
    if (v.max) q = Math.min(q, v.max - ((v.max - min) % step));
    return q;
  };

  const currentVariant = (i) => {
    const p = items[i]?.product;
    return p && p.variants.find((v) => v.options.every((o, n) => o === chosen[n]));
  };

  const paintVariant = (i) => {
    const p = items[i].product;
    const v = currentVariant(i);

    $$('.vs-vals button').forEach((b) => {
      const k = Number(b.dataset.k);
      const on = chosen[k] === b.dataset.v;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-checked', String(on));
      const available = p.variants.some(
        (x) => x.available && x.options[k] === b.dataset.v && x.options.every((o, n) => n === k || o === chosen[n]),
      );
      b.classList.toggle('is-out', !available);
    });

    $$('.vs-opt-top[data-label]').forEach((t) => {
      t.textContent = t.dataset.label;
      const b = document.createElement('b');
      b.textContent = chosen[Number(t.dataset.k)] || '';
      t.appendChild(b);
    });

    const imgId = v ? v.img : null;
    $$('.vs-th').forEach((t) => {
      const on = imgId != null && Number(t.dataset.img) === imgId;
      t.classList.toggle('is-on', on);
      if (on) t.parentElement.scrollLeft = Math.max(0, t.offsetLeft - t.parentElement.offsetLeft - 8);
    });

    if (items[i].swap && v && v.cut) setPic(i, v.cut, v.cpx);
    else if (swapped === i && !items[i].swap) restorePic();

    $('[data-p-price]').textContent = v ? v.price : p.price;
    const was = $('[data-p-was]');
    was.textContent = v && v.was ? v.was : '';
    was.hidden = !(v && v.was);

    const add = $('[data-p-add]');
    add.classList.remove('is-done');
    $('[data-p-view]').classList.remove('is-on');
    add.disabled = !v || !v.available;
    add.textContent = !v ? config.labels.unavailable : v.available ? config.labels.add : config.labels.soldOut;

    const q = $('[data-p-qty]');
    const ref = v || p.variants[0];
    q.min = String(ref.min || 1);
    q.step = String(ref.step || 1);
    if (ref.max) q.max = String(ref.max);
    else q.removeAttribute('max');
    q.value = String(qtyFor(ref, Number(q.value) || ref.min || 1));
  };

  const paintPanel = (i) => {
    const it = items[i];
    const p = it.product;
    $('[data-p-cat]').textContent = config.catLabels[it.cat] || '';
    const list = room.lists[it.cat] || [i];
    $('[data-p-count]').textContent = `${list.indexOf(i) + 1} / ${list.length}`;
    $('[data-pager]').hidden = list.length < 2;
    $('[data-p-name]').textContent = it.title;
    $('[data-p-colour]').textContent = it.kind || '';

    const more = $('[data-p-link]');
    more.hidden = !(p && p.url);
    more.onclick = (e) => {
      e.preventDefault();
      api.zoom(0);
    };

    const gal = $('[data-p-gal]');
    gal.textContent = '';
    ((p && p.images) || []).forEach((m, k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'vs-th';
      b.dataset.img = String(m.id);
      b.setAttribute('role', 'listitem');
      b.setAttribute('aria-label', m.alt || it.title);
      const im = document.createElement('img');
      im.src = m.thumb;
      im.alt = '';
      im.loading = 'lazy';
      im.width = 48;
      im.height = 56;
      b.appendChild(im);
      b.addEventListener('click', () => api.zoom(k));
      gal.appendChild(b);
    });

    const add = $('[data-p-add]');
    const opts = $('[data-p-opts]');
    const view = $('[data-p-view]');
    add.classList.remove('is-done');
    add.textContent = config.labels.add;
    view.classList.remove('is-on');
    opts.textContent = '';

    if (!p) {
      $('[data-p-price]').textContent = '';
      add.disabled = true;
      return;
    }

    chosen = (p.variants.find((v) => v.id === p.selected) || p.variants[0]).options.slice();

    const planRow = $('[data-p-plan-row]');
    const plan = $('[data-p-plan]');
    plan.textContent = '';
    if (p.plans && p.plans.length) {
      if (!p.needsPlan) plan.appendChild(new Option(config.labels.oneTime, ''));
      p.plans.forEach((x) => plan.appendChild(new Option(x.name, String(x.id))));
      planRow.hidden = false;
    } else {
      planRow.hidden = true;
    }

    $('[data-p-qty]').value = '';

    if (!p.single) {
      p.options.forEach((name, k) => {
        const box = document.createElement('div');
        box.className = 'vs-opt';
        const top = document.createElement('p');
        top.className = 'vs-opt-top';
        top.textContent = /size/i.test(name) ? 'Select ' + name.toLowerCase() : name;

        const vals = document.createElement('div');
        vals.className = 'vs-vals';
        vals.setAttribute('role', 'radiogroup');
        vals.setAttribute('aria-label', name);

        const sw = (p.swatches && p.swatches[k]) || [];
        const isColour = sw.some(Boolean) || /colou?r|shade/i.test(name);
        if (isColour) {
          vals.classList.add('is-sw');
          top.dataset.label = top.textContent;
          top.dataset.k = String(k);
        }

        p.values[k].forEach((val, n) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.dataset.k = String(k);
          b.dataset.v = val;
          b.setAttribute('role', 'radio');
          if (isColour) {
            const w = sw[n];
            b.style.setProperty('--sw', (w && w.color) || '#ccc');
            b.setAttribute('aria-label', val);
            b.title = val;
          } else {
            b.textContent = val;
          }
          b.addEventListener('click', () => {
            chosen[k] = val;
            paintVariant(i);
          });
          vals.appendChild(b);
        });

        box.append(top, vals);
        opts.appendChild(box);
      });
    }

    paintVariant(i);
  };

  const flyToCart = (i, imageSrc) => {
    if (still()) return Promise.resolve();
    const p = pieces[i];
    const rect = cv.getBoundingClientRect();
    const c = p.holder.position.clone();
    if (p.hang) c.y -= (p.h * p.s) / 2;
    c.project(camera);
    const sx = rect.left + ((c.x + 1) / 2) * rect.width;
    const sy = rect.top + ((1 - c.y) / 2) * rect.height;

    const icon = cart.getIconEl();
    const ir = icon ? icon.getBoundingClientRect() : { left: innerWidth - 56, top: 18, width: 36, height: 36 };
    const tx = ir.left + ir.width / 2;
    const ty = ir.top + ir.height / 2;

    const H = 120;
    const W = (p.w / p.h) * H;
    const img = new Image();
    img.className = 'vs-fly';
    img.alt = '';
    img.src = imageSrc || p.it.image;
    img.style.width = `${W}px`;
    img.style.height = `${H}px`;
    document.body.appendChild(img);

    const cx = (sx + tx) / 2;
    const cy = Math.min(sy, ty) - 120;
    const frames = [];
    for (let k = 0; k <= 24; k++) {
      const t = k / 24;
      const u = 1 - t;
      const mx = u * u * sx + 2 * u * t * cx + t * t * tx;
      const my = u * u * sy + 2 * u * t * cy + t * t * ty;
      frames.push({
        transform: `translate(${mx - W / 2}px, ${my - H / 2}px) scale(${1 - 0.85 * t})`,
        opacity: t > 0.85 ? 1 - ((t - 0.85) / 0.15) * 0.8 : 1,
        offset: t,
      });
    }

    return img
      .animate(frames, { duration: 820, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards' })
      .finished.then(
        () => {
          img.remove();
          cart.pulseIcon();
        },
        () => img.remove(),
      );
  };

  const api = {
    go(mode) {
      if (st.open >= 0) this.closePanel(true);
      st.mode = mode;
      st.hover = -1;
      st.idle = 0;
      st.panTo = 0;
      if (mode === 'clothing') {
        st.railTo = 0;
        st.railX = 0;
      }
      root.classList.toggle('is-store', mode === 'store');
      $$('[data-go]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.go === mode)));
      kick();
    },

    open(i) {
      const it = items[i];
      if (!it) return;
      restorePic();
      if (st.mode !== it.cat) this.go(it.cat);
      if (it.cat === 'clothing') st.railTo = pieces[i].base.x;
      st.open = i;
      root.classList.add('is-product');
      paintPanel(i);
      sheet.removeAttribute('inert');
      kick();
    },

    closePanel(quiet) {
      if (st.open < 0) return;
      if (items[st.open].cat === 'clothing') st.railTo = pieces[st.open].base.x;
      restorePic();
      this.zoom(-1);
      st.open = -1;
      root.classList.remove('is-product');
      sheet.setAttribute('inert', '');
      if (!quiet) kick();
    },

    step(d) {
      if (st.open < 0) return;
      const list = room.lists[items[st.open].cat];
      const k = list.indexOf(st.open);
      this.open(list[(k + d + list.length) % list.length]);
    },

    zoom(k) {
      const z = $('[data-zoom]');
      const p = st.open >= 0 ? items[st.open].product : null;
      const imgs = (p && p.images) || [];
      if (k < 0 || !imgs.length) {
        if (!z.hidden) {
          z.hidden = true;
          zk = -1;
        }
        return;
      }
      zk = (k + imgs.length) % imgs.length;
      const m = imgs[zk];
      const im = z.querySelector('[data-zi]');
      im.src = m.src;
      im.alt = m.alt || '';
      z.querySelector('[data-zc]').textContent = `${zk + 1} / ${imgs.length}`;
      z.querySelectorAll('[data-zs]').forEach((b) => {
        b.hidden = imgs.length < 2;
      });
      z.hidden = false;
      z.querySelector('[data-zx]').focus({ preventScroll: true });
    },

    async buy() {
      const i = st.open;
      const v = currentVariant(i);
      const add = $('[data-p-add]');
      if (i < 0 || !v || !v.available || add.classList.contains('is-busy')) return;
      add.classList.add('is-busy');

      const qty = qtyFor(v, Number($('[data-p-qty]').value) || v.min || 1);
      const planSelect = $('[data-p-plan]');
      const planName = planSelect && planSelect.value ? planSelect.options[planSelect.selectedIndex].text : '';
      const it = items[i];
      const variantLabel = it.product.single ? '' : v.options.join(' / ');
      const activeImg = v.cut || it.image;

      cart.add({
        variantId: v.id,
        title: it.title,
        kind: it.kind,
        variantLabel,
        planName,
        price: v.price,
        amount: v.amount,
        image: activeImg,
        qty,
      });
      // Merchant storefront: the same item goes into the real storefront cart.
      if (window.MM && it.mm) window.MM.addToCart(it.mm, { size: v.mmSize, color: v.mmColor, qty });

      add.classList.add('is-done');
      add.textContent = `${config.labels.added} ✓`;
      $('[data-p-view]').classList.add('is-on');

      await flyToCart(i, activeImg);
      add.classList.remove('is-busy');
    },
  };

  // Wire controls
  $$('[data-go]').forEach((b) => b.addEventListener('click', () => api.go(b.dataset.go)));
  $$('[data-pick]').forEach((b) => b.addEventListener('click', () => api.open(Number(b.dataset.pick))));
  $('[data-x]').addEventListener('click', () => api.closePanel());
  $$('[data-step]').forEach((b) => b.addEventListener('click', () => api.step(Number(b.dataset.step))));
  $('[data-p-add]').addEventListener('click', () => api.buy());
  $('[data-p-view]').addEventListener('click', (e) => {
    e.preventDefault();
    cart.open();
  });

  const qi = $('[data-p-qty]');
  $$('[data-q]').forEach((b) =>
    b.addEventListener('click', () => {
      const v = st.open >= 0 ? currentVariant(st.open) : null;
      if (!v) return;
      qi.value = String(qtyFor(v, (Number(qi.value) || v.min || 1) + Number(b.dataset.q) * (v.step || 1)));
    }),
  );
  qi.addEventListener('change', () => {
    const v = st.open >= 0 ? currentVariant(st.open) : null;
    if (v) qi.value = String(qtyFor(v, Number(qi.value) || v.min || 1));
  });

  const zb = $('[data-zoom]');
  zb.addEventListener('click', (e) => {
    if (e.target === zb || e.target.closest('[data-zx]')) api.zoom(-1);
  });
  zb.querySelectorAll('[data-zs]').forEach((b) => b.addEventListener('click', () => api.zoom(zk + Number(b.dataset.zs))));

  const onKey = (e) => {
    const zoomed = zk >= 0;
    if (e.key === 'Escape') {
      if (zoomed) api.zoom(-1);
      else if (cart.isOpen()) cart.close();
      else if (st.open >= 0) api.closePanel();
    } else if (st.open >= 0 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      const d = e.key === 'ArrowRight' ? 1 : -1;
      if (zoomed) api.zoom(zk + d);
      else api.step(d);
    }
  };
  addEventListener('keydown', onKey);

  const io = new IntersectionObserver((en) => {
    seen = en[0].isIntersecting;
    if (seen) kick();
  });
  io.observe(root);

  kick();

  return {
    ...api,
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onUp);
      removeEventListener('keydown', onKey);
      room.dispose();
      renderer.dispose();
    },
  };
}
