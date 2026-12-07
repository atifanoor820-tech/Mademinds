import * as THREE from 'three';
import { createTextureFactory } from './textures.js';

export const ROOM = { x: 4.6, z0: -4.6, z1: 4.2, h: 3.9 };

/**
 * Constructs the complete 3D architectural boutique room, lighting rig,
 * display fixtures (brass rail, birch pegboard, floating shoe/bag walls),
 * interior decor (rug, bouclé bench, olive trees, framed posters, oak shelf, corner figure),
 * and real-time planar concrete floor reflection.
 */
export function buildBoutiqueRoom({
  renderer,
  scene,
  camera,
  canvas,
  palette,
  fonts,
  config,
  items,
  lightMode,
  onReadyKick,
}) {
  const tex = createTextureFactory(palette, fonts);
  const { rnd, hex, paint } = tex;

  // Soft overhead studio PMREM reflections
  {
    const env = new THREE.Scene();
    env.add(
      new THREE.Mesh(
        new THREE.BoxGeometry(12, 6, 12),
        new THREE.MeshBasicMaterial({ color: palette.wall.clone().multiplyScalar(0.55), side: THREE.BackSide }),
      ),
    );
    const addPanel = (w, h, x, y, z, ry, c) => {
      const p = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }),
      );
      p.position.set(x, y, z);
      p.rotation.set(Math.PI / 2, 0, ry);
      env.add(p);
    };
    for (const x of [-3, 0, 3]) {
      addPanel(0.5, 9, x, 2.9, 0, 0, palette.glow.clone().multiplyScalar(5));
    }
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.04).texture;
    scene.environmentIntensity = 0.55;
    pm.dispose();
  }

  const W = ROOM.x * 2;
  const D = ROOM.z1 - ROOM.z0;
  const ZC = (ROOM.z0 + ROOM.z1) / 2;

  const mats = {
    wall: (wide) => new THREE.MeshStandardMaterial({ map: tex.plaster(palette.wall, wide, 0.5), roughness: 0.94 }),
    feature: new THREE.MeshStandardMaterial({ map: tex.plaster(palette.feature, true, 0.9), roughness: 0.7 }),
    floor: new THREE.MeshStandardMaterial({
      map: tex.concrete,
      roughness: 0.3,
      metalness: 0.0,
      color: new THREE.Color(0.86, 0.85, 0.83),
    }),
    ceil: new THREE.MeshStandardMaterial({
      map: tex.plaster(palette.wall.clone().lerp(new THREE.Color('#ffffff'), 0.3), true, 0.5),
      roughness: 1,
    }),
    wood: new THREE.MeshStandardMaterial({ map: tex.woodGrain, roughness: 0.55 }),
    metal: new THREE.MeshStandardMaterial({ color: palette.metal, roughness: 0.28, metalness: 1 }),
    black: new THREE.MeshStandardMaterial({ color: '#1b1a19', roughness: 0.45, metalness: 0.4 }),
    boucle: new THREE.MeshStandardMaterial({ color: '#efe8dc', roughness: 1 }),
    rug: new THREE.MeshStandardMaterial({ map: tex.rug, roughness: 1 }),
    ceramic: new THREE.MeshStandardMaterial({ color: '#d9d0c3', roughness: 0.6 }),
    leaf: new THREE.MeshStandardMaterial({ color: '#6d7c52', roughness: 0.8, side: THREE.DoubleSide }),
    bark: new THREE.MeshStandardMaterial({ color: '#6d5c48', roughness: 1 }),
    light: new THREE.MeshBasicMaterial({
      color: palette.glow.clone().lerp(new THREE.Color('#ffffff'), 0.4).multiplyScalar(1.6),
    }),
  };

  const addPlane = (w, h, m) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    p.receiveShadow = true;
    scene.add(p);
    return p;
  };
  const addBox = (w, h, d, m, x, y, z) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    b.castShadow = true;
    b.receiveShadow = true;
    scene.add(b);
    return b;
  };
  const addGlow = (w, h, x, y, z, ry, opacity = 0.5, mapTex = tex.glowTex, rx = 0) => {
    const p = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        map: mapTex,
        color: palette.glow,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    p.position.set(x, y, z);
    p.rotation.set(rx, ry, 0);
    p.renderOrder = 2;
    scene.add(p);
    return p;
  };
  const makeShade = (w, h, o) =>
    new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: tex.blob, transparent: true, opacity: o, depthWrite: false }),
    );

  // ── Architectural shell: concrete floor, plaster walls, deep forest feature wall, ceiling ──
  const floor = addPlane(W, D, mats.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, ZC);

  const ceil = addPlane(W, D, mats.ceil);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, ROOM.h, ZC);

  const back = addPlane(W, ROOM.h, mats.feature);
  back.position.set(0, ROOM.h / 2, ROOM.z0);

  const front = addPlane(W, ROOM.h, mats.wall(true));
  front.position.set(0, ROOM.h / 2, ROOM.z1);
  front.rotation.y = Math.PI;

  const left = addPlane(D, ROOM.h, mats.wall(false));
  left.position.set(-ROOM.x, ROOM.h / 2, ZC);
  left.rotation.y = Math.PI / 2;

  const right = addPlane(D, ROOM.h, mats.wall(false));
  right.position.set(ROOM.x, ROOM.h / 2, ZC);
  right.rotation.y = -Math.PI / 2;

  // Recessed shadow-gap plinth along every wall
  for (const [x, z, ry, len] of [
    [0, ROOM.z0 + 0.004, 0, W],
    [0, ROOM.z1 - 0.004, Math.PI, W],
    [-ROOM.x + 0.004, ZC, Math.PI / 2, D],
    [ROOM.x - 0.004, ZC, -Math.PI / 2, D],
  ]) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.07), new THREE.MeshBasicMaterial({ color: '#2a2622' }));
    b.position.set(x, 0.035, z);
    b.rotation.y = ry;
    scene.add(b);
  }

  // Linear architectural ceiling slots + feature wall hidden cove wash
  for (const x of [-2.6, 0, 2.6]) {
    const s = addBox(0.08, 0.02, D * 0.78, mats.light, x, ROOM.h - 0.005, ZC + 0.2);
    s.castShadow = false;
  }
  addBox(W, 0.02, 0.06, mats.light, 0, ROOM.h - 0.01, ROOM.z0 + 0.04).castShadow = false;
  addGlow(W, 1.7, 0, ROOM.h - 0.85, ROOM.z0 + 0.01, 0, 0.32);

  // ── Lighting rig: hemisphere ambient, soft directional key, ceiling track spots + volumetric cones ──
  scene.add(new THREE.HemisphereLight('#fff4e6', '#5c5045', 0.55));

  const key = new THREE.DirectionalLight('#fff1dd', 0.9);
  key.position.set(1.5, 7, 2.5);
  key.target.position.set(0, 0, -1);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 10;
  key.shadow.bias = -0.0005;
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 20 });
  scene.add(key, key.target);

  const addCan = (x, z, tx, ty, tz) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.16, 18), mats.black);
    c.position.set(x, ROOM.h - 0.18, z);
    c.lookAt(tx, ty, tz);
    c.rotateX(Math.PI / 2);
    scene.add(c);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.04, 18), mats.light);
    lens.position.set(0, -0.081, 0);
    lens.rotation.x = Math.PI / 2;
    c.add(lens);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 8), mats.black);
    stem.position.set(x, ROOM.h - 0.05, z);
    scene.add(stem);
  };

  const coneMat = new THREE.MeshBasicMaterial({
    map: tex.coneTex,
    color: palette.glow,
    transparent: true,
    opacity: 0.085,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });

  const addSpot = (x, y, z, tx, ty, tz, power, angle = 0.42, shadow = false, cone = true) => {
    const s = new THREE.SpotLight(palette.glow, power, 9, angle, 0.85, 2);
    s.position.set(x, y, z);
    s.target.position.set(tx, ty, tz);
    if (shadow && !lightMode) {
      s.castShadow = true;
      s.shadow.mapSize.set(1024, 1024);
      s.shadow.radius = 6;
      s.shadow.bias = -0.0008;
    }
    scene.add(s, s.target);
    addCan(x, z, tx, ty, tz);
    if (cone) {
      const from = new THREE.Vector3(x, ROOM.h - 0.26, z);
      const dir = new THREE.Vector3(tx, ty, tz).sub(from);
      const L = dir.length() * 0.92;
      dir.normalize();
      const m = new THREE.Mesh(new THREE.ConeGeometry(Math.tan(angle) * L * 0.72, L, 40, 1, true), coneMat);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
      m.position.copy(from).addScaledVector(dir, L / 2);
      m.renderOrder = 2;
      scene.add(m);
    }
    return s;
  };

  // ── 1. Back Wall: Brass Clothing Rail + Oak Plinth + Backlit Store Sign ──
  const clothes = items.map((_, i) => i).filter((i) => items[i].cat === 'clothing');
  const rail = {
    y: 1.98,
    z: -4.3,
    gap: clothes.length > 14 ? Math.max(0.34, 6.6 / (clothes.length - 1)) : 0.44,
    tallest: 1.06,
  };
  const half = Math.max(1.2, ((clothes.length - 1) * rail.gap) / 2);

  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, half * 2 + 0.9, 20), mats.metal);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, rail.y, rail.z);
  bar.castShadow = true;
  scene.add(bar);

  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, rail.z - ROOM.z0, 12), mats.metal);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(sx * (half + 0.4), rail.y, (rail.z + ROOM.z0) / 2);
    scene.add(arm);
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.012, 24), mats.metal);
    plate.rotation.x = Math.PI / 2;
    plate.position.set(sx * (half + 0.4), rail.y, ROOM.z0 + 0.006);
    scene.add(plate);
  }
  for (const x of [-half * 0.66, 0, half * 0.66]) {
    addSpot(x, ROOM.h - 0.25, rail.z + 1.15, x, 1.35, ROOM.z0, 26, 0.5, x === 0);
  }
  addBox(half * 2 + 1.2, 0.1, 0.38, mats.wood, 0, 0.05, ROOM.z0 + 0.19);
  addBox(half * 2 + 1.2, 0.008, 0.02, mats.light, 0, 0.004, ROOM.z0 + 0.39).castShadow = false;

  const logoTex = paint(2048, 512, (g, w, h) => tex.drawBrandSign(g, w, h, config.brand));
  const logoMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 0.6),
    new THREE.MeshBasicMaterial({ map: logoTex, transparent: true, depthWrite: false }),
  );
  logoMesh.position.set(0, 2.78, ROOM.z0 + 0.03);
  scene.add(logoMesh);
  addGlow(3.2, 1.2, 0, 2.78, ROOM.z0 + 0.015, 0, 0.12, tex.haloTex);
  if (document.fonts) {
    document.fonts.ready.then(() => {
      tex.drawBrandSign(logoTex.image.getContext('2d'), 2048, 512, config.brand);
      logoTex.needsUpdate = true;
      onReadyKick();
    });
  }

  // ── 2. Left Wall: Backlit Birch Pegboard for Caps & Headwear ──
  const caps = items.map((_, i) => i).filter((i) => items[i].cat === 'caps');
  const pegCols = caps.length > 9 ? 4 : 3;
  const pegRows = Math.max(2, Math.min(3, Math.ceil(caps.length / pegCols)));
  const pegW = pegCols * 0.62 + 0.24;
  const pegH = pegRows * 0.4 + 0.3;
  const pegY = 1.62;
  const peg = { cols: pegCols, top: pegY + pegH / 2 - 0.2 };

  const pegMat = new THREE.MeshStandardMaterial({ map: tex.pegboard, roughness: 0.6 });
  const pegboard = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, pegH, pegW),
    [pegMat, mats.wood, mats.wood, mats.wood, mats.wood, mats.wood],
  );
  pegboard.position.set(-ROOM.x + 0.07, pegY, -1.2);
  pegboard.castShadow = true;
  pegboard.receiveShadow = true;
  scene.add(pegboard);
  addGlow(pegW + 0.7, pegH + 0.7, -ROOM.x + 0.012, pegY, -1.2, Math.PI / 2, 0.38, tex.haloTex);
  addSpot(-ROOM.x + 1.5, ROOM.h - 0.25, -1.2, -ROOM.x, 1.6, -1.2, 22, 0.55, true);

  // Brass pegs behind each cap
  caps.forEach((_, k) => {
    const py = peg.top - Math.floor(k / pegCols) * 0.4 - 0.08;
    const pz = -1.2 + ((k % pegCols) - (pegCols - 1) / 2) * 0.62;
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 10), mats.metal);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(-ROOM.x + 0.13, py, pz);
    scene.add(pin);
  });

  // ── 3. Right Wall (Shoes) & Front Wall (Bags): Floating Architectural Ledges + LED Under-Strips ──
  const shoes = items.map((_, i) => i).filter((i) => items[i].cat === 'shoes');
  const bags = items.map((_, i) => i).filter((i) => items[i].cat === 'bags');
  const slots = {};
  const ledgeMat = new THREE.MeshStandardMaterial({
    color: palette.feature.clone().lerp(new THREE.Color('#ffffff'), 0.28),
    roughness: 0.35,
    metalness: 0.6,
  });

  const buildGridWall = (list, o) => {
    const n = list.length;
    if (!n) return;
    const cols = o.cols || Math.min(5, n);
    const rows = Math.ceil(n / cols);
    const wA = cols * o.gapA;
    const hY = rows * o.gapY;
    const P = (a, y, d) =>
      o.along === 'z'
        ? new THREE.Vector3(o.at + o.normal[0] * d, y, a)
        : new THREE.Vector3(a, y, o.at + o.normal[1] * d);

    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(wA + 0.5, hY + 0.55),
      new THREE.MeshStandardMaterial({ map: tex.plaster(palette.feature, true, 0.9), roughness: 0.75 }),
    );
    panel.position.copy(P(o.centre, o.y0 + hY / 2 - o.gapY / 2 + 0.22, 0.006));
    panel.rotation.y = o.face;
    panel.receiveShadow = true;
    scene.add(panel);

    addGlow(wA + 0.5, 0.9, 0, 0, 0, o.face, 0.25).position.copy(
      P(o.centre, o.y0 + hY - o.gapY / 2 + 0.05, 0.01),
    );
    for (const sx of [-1, 1]) {
      const ap = P(o.centre + sx * wA * 0.25, 0, 0);
      addSpot(ap.x + o.normal[0] * 1.6, ROOM.h - 0.25, ap.z + o.normal[1] * 1.6, ap.x, o.y0 + hY / 2, ap.z, 14, 0.62);
    }

    list.forEach((i, k) => {
      const c = k % cols;
      const r = Math.floor(k / cols);
      const rowN = Math.min(cols, n - r * cols);
      const a = o.centre + (c - (rowN - 1) / 2) * o.gapA * o.dir;
      const y = o.y0 + (rows - 1 - r) * o.gapY;

      const shelf = new THREE.Mesh(new THREE.BoxGeometry(o.gapA * 0.82, 0.022, 0.16), ledgeMat);
      shelf.position.copy(P(a, y - 0.011, 0.08));
      shelf.rotation.y = o.face;
      shelf.castShadow = true;
      shelf.receiveShadow = true;
      scene.add(shelf);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(o.gapA * 0.8, 0.004, 0.01), mats.light);
      strip.position.copy(P(a, y - 0.024, 0.15));
      strip.rotation.y = o.face;
      scene.add(strip);

      const lt = new THREE.Mesh(
        new THREE.PlaneGeometry(o.gapA * 0.82, (o.gapA * 0.82 * 150) / 640),
        new THREE.MeshBasicMaterial({ map: tex.shelfLabel(items[i]), transparent: true, depthWrite: false }),
      );
      lt.position.copy(P(a, y - 0.17, 0.01));
      lt.rotation.y = o.face;
      scene.add(lt);

      slots[i] = { pos: P(a, y + 0.004, 0.11), face: o.face, h: o.itemH, label: lt };
    });
  };

  const shoeWall = {
    along: 'z',
    at: ROOM.x,
    normal: [-1, 0],
    face: -Math.PI / 2,
    dir: -1,
    centre: -0.75,
    gapA: 0.8,
    gapY: 0.68,
    y0: 0.66,
    itemH: 0.27,
    cols: shoes.length > 12 ? 5 : 4,
  };
  if (shoes.length > 15) shoeWall.cols = Math.ceil(shoes.length / 3);
  buildGridWall(shoes, shoeWall);

  const bagWall = {
    along: 'x',
    at: ROOM.z1,
    normal: [0, -1],
    face: Math.PI,
    dir: -1,
    centre: 0,
    gapA: 0.92,
    gapY: 0.86,
    y0: bags.length > 5 ? 0.78 : 1.0,
    itemH: 0.5,
    cols: Math.min(5, Math.max(1, Math.ceil(bags.length / (bags.length > 5 ? 2 : 1)))),
  };
  buildGridWall(bags, bagWall);

  // ── 4. Center Lounge: Woven Rug + Round Bouclé Ottoman + Olive Trees ──
  {
    const rugMesh = new THREE.Mesh(new THREE.CircleGeometry(1.5, 64), mats.rug);
    rugMesh.rotation.x = -Math.PI / 2;
    rugMesh.position.set(-0.6, 0.006, 1.4);
    rugMesh.receiveShadow = true;
    scene.add(rugMesh);

    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.36, 48), mats.boucle);
    seat.position.set(-0.6, 0.24, 1.4);
    seat.castShadow = true;
    seat.receiveShadow = true;
    scene.add(seat);

    const top = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.07, 16, 64), mats.boucle);
    top.rotation.x = Math.PI / 2;
    top.position.set(-0.6, 0.42, 1.4);
    top.castShadow = true;
    scene.add(top);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 40), mats.black);
    base.position.set(-0.6, 0.03, 1.4);
    scene.add(base);

    addSpot(-0.6, ROOM.h - 0.25, 1.4, -0.6, 0.3, 1.4, 10, 0.5, false, false);
  }

  const addTree = (x, z, s) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.3 * s, 0.24 * s, 0.6 * s, 32), mats.ceramic);
    pot.position.set(x, 0.3 * s, z);
    pot.castShadow = true;
    pot.receiveShadow = true;
    scene.add(pot);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.045, 1.7 * s, 8), mats.bark);
    trunk.position.set(x, 1.4 * s, z);
    trunk.rotation.z = 0.06;
    trunk.castShadow = true;
    scene.add(trunk);

    const n = 1200;
    const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.07, 0.02), mats.leaf, n);
    const o = new THREE.Object3D();
    const cxArr = [0, 0.26, -0.22, 0.14, -0.1, 0.05];
    const cyArr = [2.25, 2.0, 1.95, 1.75, 2.45, 1.6];
    const czArr = [0, -0.12, 0.14, 0.22, -0.06, -0.2];
    for (let i = 0; i < n; i++) {
      const c = Math.floor(rnd() * 6);
      const u = rnd() * Math.PI * 2;
      const v = Math.acos(2 * rnd() - 1);
      const r = 0.3 * Math.cbrt(rnd());
      o.position.set(
        x + (cxArr[c] + r * Math.sin(v) * Math.cos(u)) * s,
        (cyArr[c] + r * Math.cos(v) * 0.8) * s,
        z + (czArr[c] + r * Math.sin(v) * Math.sin(u)) * s,
      );
      o.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      o.updateMatrix();
      leaves.setMatrixAt(i, o.matrix);
    }
    leaves.castShadow = true;
    scene.add(leaves);
  };
  addTree(-ROOM.x + 0.42, ROOM.z0 + 0.42, 1.0);
  addTree(-ROOM.x + 0.6, ROOM.z1 - 0.6, 1.0);

  // ── 5. Dressed Corner Figure / Mannequin (subtly turns toward visitor) ──
  let mannequin = null;
  if (config.mannequin) {
    const mx = ROOM.x - 1.5;
    const mz = ROOM.z1 - 0.65;
    const H = 2.0;
    const face = Math.atan2(-mx, -mz + 0.6);

    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(0.65, 0.65),
      new THREE.MeshBasicMaterial({ map: tex.blob, transparent: true, opacity: 0.4, depthWrite: false }),
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(mx, 0.003, mz);
    scene.add(pool);

    const mm = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1, 0.965, 0.92),
      transparent: true,
      alphaTest: 0.03,
      depthWrite: false,
      opacity: 0,
    });
    const fig = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mm);
    const holder = new THREE.Group();
    holder.position.set(mx, 0, mz);
    holder.rotation.y = face;
    holder.add(fig);
    scene.add(holder);

    new THREE.TextureLoader().load(config.mannequin, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      mm.map = t;
      mm.opacity = 1;
      mm.needsUpdate = true;
      fig.scale.set((t.image.width / t.image.height) * H, H, 1);
      fig.position.y = H / 2;
      onReadyKick();
    });

    mannequin = { holder, face, turn: -0.25 };
    addSpot(mx - 0.9, ROOM.h - 0.25, mz - 0.9, mx, 1.0, mz, 9, 0.36);
  }

  // ── 6. Framed Editorial Posters + Oak Decor Shelf + Front Wall Slogan ──
  const addArt = (x, y, z, ry, w, h, v) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    scene.add(g);

    const fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, h + 0.06, 0.035), mats.black);
    fr.position.z = 0.018;
    fr.castShadow = true;
    g.add(fr);

    const mount = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ color: '#f3efe7', roughness: 1 }),
    );
    mount.position.z = 0.036;
    g.add(mount);

    const url = config.posters[v];
    const pw = url ? w * 0.9 : w * 0.78;
    const ph = url ? h * 0.92 : h * 0.82;
    const pm = new THREE.MeshStandardMaterial({ map: tex.abstractArt(w, h, v), roughness: 0.85 });
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), pm);
    pic.position.z = 0.037;
    g.add(pic);

    if (url) {
      new THREE.TextureLoader().load(url, (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        const a = t.image.width / t.image.height;
        const f = pw / ph;
        if (a > f) {
          t.repeat.set(f / a, 1);
          t.offset.set((1 - f / a) / 2, 0);
        } else {
          t.repeat.set(1, a / f);
          t.offset.set(0, (1 - a / f) / 2);
        }
        pm.map = t;
        pm.needsUpdate = true;
        onReadyKick();
      });
    }
  };

  const addDecorLedge = (x, y, z, ry, w) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    scene.add(g);

    const sh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, 0.24), mats.wood);
    sh.position.z = 0.12;
    sh.castShadow = true;
    sh.receiveShadow = true;
    g.add(sh);

    const vase = new THREE.Mesh(
      new THREE.LatheGeometry(
        [0.001, 0.05, 0.075, 0.07, 0.03, 0.035].map((r, i) => new THREE.Vector2(r, i * 0.06)),
        28,
      ),
      mats.ceramic,
    );
    vase.position.set(-w * 0.3, 0.02, 0.12);
    vase.castShadow = true;
    g.add(vase);

    const bowl = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#2b2a27', roughness: 0.5 }),
    );
    bowl.rotation.x = Math.PI;
    bowl.position.set(w * 0.05, 0.1, 0.12);
    bowl.castShadow = true;
    g.add(bowl);

    ['#d8cfc0', '#7d4b32', '#2c3a33', '#e6dfd3'].forEach((c, i) => {
      const bk = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, 0.2 - i * 0.015, 0.16),
        new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }),
      );
      bk.position.set(w * 0.3 + i * 0.037, 0.12 - i * 0.0075, 0.11);
      bk.castShadow = true;
      g.add(bk);
    });
  };

  addArt(-ROOM.x, 1.75, 1.55, Math.PI / 2, 0.62, 0.84, 0);
  addArt(-ROOM.x, 1.75, 2.35, Math.PI / 2, 0.62, 0.84, 1);
  addDecorLedge(-ROOM.x, 1.05, 1.95, Math.PI / 2, 1.3);
  addArt(ROOM.x, 1.72, 2.1, -Math.PI / 2, 0.72, 1.0, 2);
  addArt(ROOM.x, 1.72, 3.1, -Math.PI / 2, 0.72, 1.0, 3);

  {
    const t = paint(1024, 128, (g, w, h) => {
      g.fillStyle = hex(palette.feature);
      g.font = `600 44px ${fonts.sans}, Arial, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText((config.slogan || '').toUpperCase().split('').join('\u200A'), w / 2, h / 2);
    });
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 0.4),
      new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }),
    );
    m.position.set(0, 2.75, ROOM.z1 - 0.01);
    m.rotation.y = Math.PI;
    scene.add(m);
  }

  // ── 7. Real-time blurred planar reflection on the polished concrete floor ──
  const reflRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const mirror = new THREE.PerspectiveCamera();
  const texMatrix = new THREE.Matrix4();
  const reflUniforms = {
    tRefl: { value: reflRT.texture },
    uTex: { value: texMatrix },
    uAmt: { value: 0.42 },
    uPx: { value: new THREE.Vector2(1, 1) },
  };
  mats.floor.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, reflUniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uTex; varying vec4 vRefl;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvRefl = uTex * modelMatrix * vec4(transformed, 1.0);');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D tRefl; uniform float uAmt; uniform vec2 uPx; varying vec4 vRefl;',
      )
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
        vec2 ruv = vRefl.xy / vRefl.w; vec3 rc = vec3(0.0);
        for (int i = 0; i < 9; i++) {
          float a = float(i) * 2.39996;
          float rr = sqrt(float(i) / 9.0) * 5.0;
          rc += texture2D(tRefl, ruv + vec2(cos(a), sin(a)) * rr * uPx).rgb;
        }
        gl_FragColor.rgb += rc / 9.0 * uAmt;`,
      );
  };

  const tmpV = new THREE.Vector3();
  const tmpL = new THREE.Vector3();
  const upV = new THREE.Vector3();

  const renderReflection = () => {
    const pr = renderer.getPixelRatio();
    const w = Math.max(1, Math.round(canvas.clientWidth * pr * 0.5));
    const h = Math.max(1, Math.round(canvas.clientHeight * pr * 0.5));
    if (reflRT.width !== w || reflRT.height !== h) reflRT.setSize(w, h);
    reflUniforms.uPx.value.set(1 / w, 1 / h);

    camera.updateMatrixWorld();
    mirror.position.copy(camera.position).setY(-camera.position.y);
    camera.getWorldDirection(tmpV);
    tmpL.copy(camera.position).add(tmpV);
    tmpL.y = -tmpL.y;
    upV.set(0, 1, 0).applyQuaternion(camera.quaternion);
    upV.y = -upV.y;
    mirror.up.copy(upV);
    mirror.lookAt(tmpL);
    mirror.fov = camera.fov;
    mirror.aspect = camera.aspect;
    mirror.near = camera.near;
    mirror.far = camera.far;
    mirror.updateProjectionMatrix();
    mirror.updateMatrixWorld();

    texMatrix
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(mirror.projectionMatrix)
      .multiply(mirror.matrixWorldInverse);

    floor.visible = false;
    renderer.setRenderTarget(reflRT);
    renderer.render(scene, mirror);
    renderer.setRenderTarget(null);
    floor.visible = true;
  };

  return {
    rail,
    peg,
    slots,
    lists: { clothing: clothes, caps, bags, shoes },
    railHalf: ((clothes.length - 1) * rail.gap) / 2,
    shoeWall,
    mannequin,
    makeShade,
    reflUniforms,
    renderReflection,
    dispose: () => {
      reflRT.dispose();
    },
  };
}
