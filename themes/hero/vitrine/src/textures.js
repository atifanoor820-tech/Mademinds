import * as THREE from 'three';

/**
 * Deterministic PRNG + procedural PBR canvas textures for the Vitrine architectural boutique:
 * lime-washed trowel plaster with corner AO, saw-cut concrete floor, natural oak grain,
 * pale birch plywood pegboard, woven rug, light cones/halos, shelf labels, and backlit logo.
 */
export function createTextureFactory(palette, fonts) {
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const hex = (c) => '#' + c.getHexString();

  const paint = (w, h, fn) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    fn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };

  const plaster = (base, wide, strength = 1) =>
    paint(1024, 512, (g, w, h) => {
      g.fillStyle = hex(base);
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 340; i++) {
        const x = rnd() * w;
        const y = rnd() * h;
        const r = 30 + rnd() * 140;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(
          0,
          rnd() > 0.5 ? `rgba(255,255,255,${0.05 * strength})` : `rgba(40,30,20,${0.05 * strength})`,
        );
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      const edge = (x0, y0, x1, y1, a) => {
        const gr = g.createLinearGradient(x0, y0, x1, y1);
        gr.addColorStop(0, `rgba(30,22,14,${a})`);
        gr.addColorStop(1, 'rgba(30,22,14,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, w, h);
      };
      edge(0, h, 0, h * 0.6, 0.22);
      edge(0, 0, 0, h * 0.2, 0.12);
      edge(0, 0, w * (wide ? 0.07 : 0.1), 0, 0.2);
      edge(w, 0, w * (wide ? 0.93 : 0.9), 0, 0.2);
      for (let i = 0; i < 14000; i++) {
        g.fillStyle = `rgba(0,0,0,${rnd() * 0.035})`;
        g.fillRect(rnd() * w, rnd() * h, 1, 1);
      }
    });

  const concrete = paint(1024, 1024, (g, w, h) => {
    g.fillStyle = hex(palette.floor);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const r = 14 + rnd() * 110;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, rnd() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(60,50,40,0.06)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(40,32,24,${rnd() * 0.06})`;
      g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5);
    }
    g.strokeStyle = 'rgba(40,30,20,0.12)';
    g.lineWidth = 2;
    for (const p of [w / 3, (2 * w) / 3]) {
      g.beginPath();
      g.moveTo(p, 0);
      g.lineTo(p, h);
      g.stroke();
      g.beginPath();
      g.moveTo(0, p);
      g.lineTo(w, p);
      g.stroke();
    }
  });

  const woodGrain = paint(512, 1024, (g, w, h) => {
    g.fillStyle = hex(palette.wood);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) {
      const x = rnd() * w;
      g.strokeStyle = `rgba(90,55,25,${0.04 + rnd() * 0.1})`;
      g.lineWidth = 0.6 + rnd() * 2.4;
      g.beginPath();
      g.moveTo(x, 0);
      for (let y = 0; y <= h; y += 20) {
        g.lineTo(x + Math.sin(y * 0.01 + i) * (3 + rnd() * 3), y);
      }
      g.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const y = rnd() * h;
      const kx = w * rnd();
      const gr = g.createRadialGradient(kx, y, 0, kx, y, 40);
      gr.addColorStop(0, 'rgba(70,40,15,0.18)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(0, y - 40, w, 80);
    }
  });

  const pegboard = paint(1024, 640, (g, w, h) => {
    g.fillStyle = hex(palette.wood.clone().lerp(new THREE.Color('#f1e4cc'), 0.35));
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const y = rnd() * h;
      g.strokeStyle = `rgba(120,80,40,${0.025 + rnd() * 0.05})`;
      g.lineWidth = 0.5 + rnd() * 1.2;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) {
        g.lineTo(x, y + Math.sin(x * 0.006 + i) * 2.5);
      }
      g.stroke();
    }
    for (let y = 24; y < h; y += 40) {
      for (let x = 24; x < w; x += 40) {
        g.fillStyle = 'rgba(40,24,10,0.6)';
        g.beginPath();
        g.arc(x, y, 4.5, 0, Math.PI * 2);
        g.fill();
      }
    }
  });

  const rug = paint(512, 512, (g, w, h) => {
    g.fillStyle = '#b9ab95';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) {
      g.fillStyle = `rgba(${rnd() > 0.5 ? '255,250,240' : '80,66,50'},${rnd() * 0.12})`;
      g.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
    g.strokeStyle = 'rgba(80,66,50,0.25)';
    g.lineWidth = 10;
    g.beginPath();
    g.arc(w / 2, h / 2, w * 0.44, 0, Math.PI * 2);
    g.stroke();
  });

  const glowTex = paint(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.35)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });

  const haloTex = paint(256, 256, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0.3)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });

  const coneTex = paint(64, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.35)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });

  const blob = paint(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(30,24,18,1)');
    gr.addColorStop(1, 'rgba(30,24,18,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  });

  const shelfLabel = (it) =>
    paint(640, 150, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = hex(palette.logoInk);
      g.font = `600 44px ${fonts.sans}, Arial, sans-serif`;
      g.textBaseline = 'top';
      g.textAlign = 'left';
      g.fillText(it.title, 0, 6);
      g.font = '400 34px "JetBrains Mono", "Courier New", monospace';
      g.textAlign = 'right';
      g.globalAlpha = 0.82;
      g.fillText(it.product ? it.product.price.replace(/\.00$/, '') : '', w, 14);
      g.textAlign = 'left';
      g.globalAlpha = 0.56;
      g.font = '400 26px "JetBrains Mono", "Courier New", monospace';
      g.fillText((it.kind || '').toUpperCase().split('').join(' '), 0, 84);
    });

  const drawBrandSign = (g, w, h, brand) => {
    g.clearRect(0, 0, w, h);
    let size = 300;
    const text = brand.toUpperCase();
    g.font = `italic 900 ${size}px ${fonts.logo}, Arial Black, sans-serif`;
    while (g.measureText(text).width > w * 0.9 && size > 60) {
      size -= 10;
      g.font = `italic 900 ${size}px ${fonts.logo}, Arial Black, sans-serif`;
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = 'rgba(255,214,150,0.55)';
    g.shadowBlur = 40;
    g.fillStyle = hex(palette.logoInk);
    g.fillText(text, w / 2, h / 2);
    g.shadowBlur = 0;
    g.fillText(text, w / 2, h / 2);
  };

  const abstractArt = (w, h, variant) => {
    const ART = [
      [palette.feature, '#c46a45', '#e9dcc4'],
      ['#e9dcc4', palette.feature, '#b8955a'],
      ['#c46a45', '#e9dcc4', palette.feature],
      [palette.feature, '#e9dcc4', '#b8955a'],
    ];
    const [a, b2, c] = ART[variant % 4].map((q) => (typeof q === 'string' ? q : hex(q)));
    return paint(400, Math.round((400 * h) / w), (g, W2, H2) => {
      g.fillStyle = c;
      g.fillRect(0, 0, W2, H2);
      g.fillStyle = a;
      g.beginPath();
      g.moveTo(W2 * 0.18, H2);
      g.lineTo(W2 * 0.18, H2 * 0.45);
      g.arc(W2 * 0.5, H2 * 0.45, W2 * 0.32, Math.PI, 0);
      g.lineTo(W2 * 0.82, H2);
      g.fill();
      g.fillStyle = b2;
      g.beginPath();
      g.arc(W2 * (variant % 2 ? 0.3 : 0.68), H2 * 0.3, W2 * 0.13, 0, Math.PI * 2);
      g.fill();
      for (let i = 0; i < 2500; i++) {
        g.fillStyle = `rgba(0,0,0,${rnd() * 0.05})`;
        g.fillRect(rnd() * W2, rnd() * H2, 1, 1);
      }
    });
  };

  return {
    rnd,
    hex,
    paint,
    plaster,
    concrete,
    woodGrain,
    pegboard,
    rug,
    glowTex,
    haloTex,
    coneTex,
    blob,
    shelfLabel,
    drawBrandSign,
    abstractArt,
  };
}
