/* Meva — hand-drawn SVG art for every dry fruit. art(item) returns an <svg> string: a little pile of that fruit. */
(function () {
  const hex = h => { h = h.replace("#", ""); if (h.length === 3) h = h.split("").map(x => x + x).join(""); const n = parseInt(h, 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const shade = (c, f) => { const [r, g, b] = hex(c); const t = f < 0 ? 0 : 255, p = Math.abs(f); return `rgb(${Math.round(r + (t - r) * p)},${Math.round(g + (t - g) * p)},${Math.round(b + (t - b) * p)})`; };
  const rng = seed => { let s = 0; for (const ch of seed) s = (s * 31 + ch.charCodeAt(0)) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const hi = (rx, ry, x = -3, y = -4) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" opacity=".22"/>`;

  // each piece is drawn around 0,0 at roughly 24 units across
  const P = {
    almond: (c) => `<path d="M0,-12 C6,-7 8,4 0,11 C-8,4 -6,-7 0,-12Z" fill="${c}" stroke="${shade(c, -.3)}" stroke-width=".8"/>
      <path d="M-2,-6 q-1,6 0,12 M2,-5 q1,5 0,10 M0,-9 v17" stroke="${shade(c, -.35)}" stroke-width=".6" fill="none" opacity=".45"/>${hi(2, 4, -2, -3)}`,
    cashew: (c) => `<path d="M-9,-6 C-12,4 -4,11 5,9 C9,8 10,4 7,3 C2,5 -3,2 -3,-5 C-3,-9 -8,-9 -9,-6Z" fill="${c}" stroke="${shade(c, -.25)}" stroke-width=".8"/>
      <path d="M-6,-3 C-7,4 -2,7 4,6" stroke="${shade(c, -.15)}" stroke-width=".7" fill="none" opacity=".6"/>${hi(1.6, 3, -6, -2)}`,
    pistachio: (c, c2) => `<ellipse rx="8" ry="10.5" fill="${c2}" stroke="${shade(c2, -.3)}" stroke-width=".8"/>
      <path d="M-1,-9 C4,-6 5,4 1,9 C-2,4 -3,-4 -1,-9Z" fill="${c}"/><path d="M-1,-9 C-3,-4 -2,4 1,9" stroke="${shade(c, -.3)}" stroke-width=".7" fill="none"/>${hi(2, 4, -4, -3)}`,
    walnut: (c) => `<path d="M-11,0 C-11,-8 -5,-10 0,-7 C5,-10 11,-8 11,0 C11,8 5,10 0,7 C-5,10 -11,8 -11,0Z" fill="${c}" stroke="${shade(c, -.35)}" stroke-width=".8"/>
      <path d="M0,-7 V7 M-9,-2 q3,-3 5,0 t4,0 M1,-2 q3,-3 5,0 t3,0 M-8,3 q3,3 5,0 t3,0 M2,3 q3,3 5,0" stroke="${shade(c, -.35)}" stroke-width=".9" fill="none"/>${hi(3, 2, -5, -5)}`,
    walnutShell: (c) => `<circle r="10.5" fill="${c}" stroke="${shade(c, -.3)}" stroke-width=".8"/>
      <path d="M0,-10.5 C-3,-4 -3,4 0,10.5 M-6,-7 q-3,4 -1,9 M6,-7 q3,4 1,9 M-3,-3 q2,2 0,5 M4,-2 q-2,3 0,5" stroke="${shade(c, -.3)}" stroke-width=".8" fill="none"/>${hi(3, 3, -4, -4)}`,
    pine: (c, c2) => `<path d="M0,-11 C4,-8 4,8 0,11 C-4,8 -4,-8 0,-11Z" fill="${c2}" stroke="${shade(c2, -.3)}" stroke-width=".6"/>
      <path d="M0,-11 C2.4,-8 2.6,-2 0,1 C-2.6,-2 -2.4,-8 0,-11Z" fill="${c}"/>${hi(1, 3, -1, 4)}`,
    peanut: (c) => `<path d="M0,-12 C6,-12 7,-6 4,-1 C7,4 6,12 0,12 C-6,12 -7,4 -4,-1 C-7,-6 -6,-12 0,-12Z" fill="${c}" stroke="${shade(c, -.3)}" stroke-width=".8"/>
      <path d="M-3,-8 h6 M-3,-4 h6 M-3,4 h6 M-3,8 h6 M-2,-10 v20 M2,-10 v20" stroke="${shade(c, -.25)}" stroke-width=".5" opacity=".5"/>${hi(1.6, 3, -2, -6)}`,
    hazelnut: (c) => `<path d="M0,-11 C3,-9 10,-4 9,3 C8,10 -8,10 -9,3 C-10,-4 -3,-9 0,-11Z" fill="${c}" stroke="${shade(c, -.3)}" stroke-width=".8"/>
      <ellipse cy="6" rx="6.5" ry="3.2" fill="${shade(c, .3)}"/>${hi(2.4, 3.4, -3, -2)}`,
    pecan: (c) => `<ellipse rx="6.5" ry="12" fill="${c}" stroke="${shade(c, -.35)}" stroke-width=".8"/>
      <path d="M0,-12 V12 M-6,-6 l3,1 l-3,2 l3,1 l-3,2 l3,1 l-3,2 l3,1 M6,-6 l-3,1 l3,2 l-3,1 l3,2 l-3,1 l3,2 l-3,1" stroke="${shade(c, -.4)}" stroke-width=".8" fill="none"/>${hi(1.4, 4, -3, -4)}`,
    macadamia: (c) => `<circle r="9" fill="${c}" stroke="${shade(c, -.2)}" stroke-width=".8"/><circle cx="3" cy="3" r="1.4" fill="${shade(c, -.15)}"/>${hi(3, 3)}`,
    brazil: (c, c2) => `<path d="M-4,-12 C4,-11 7,0 4,10 C0,12 -6,10 -6,4 C-7,-4 -7,-10 -4,-12Z" fill="${c}" stroke="${shade(c, -.3)}" stroke-width=".8"/>
      <path d="M-5,-6 C-2,-7 1,-4 -2,-1 C-4,1 -6,0 -5,-6Z M1,3 C3,2 4,6 2,8 C0,8 0,5 1,3Z" fill="${c2}" opacity=".85"/>${hi(1.4, 4, 1, -3)}`,
    raisin: (c, _, r) => { let d = ""; const n = 9; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, rr = 4.2 + (r() - .5) * 1.6; d += (i ? "L" : "M") + (Math.cos(a) * rr * 1.25).toFixed(1) + "," + (Math.sin(a) * rr).toFixed(1); }
      return `<path d="${d}Z" fill="${c}" stroke="${shade(c, -.35)}" stroke-width=".6" stroke-linejoin="round"/><path d="M-3,-1 q2,-2 4,0 M-1,2 q2,-1 3,1" stroke="${shade(c, -.4)}" stroke-width=".6" fill="none"/>${hi(1.4, 1, -1.5, -2)}`; },
    berry: (c, _, r) => { let d = ""; const n = 8; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, rr = 3.6 + (r() - .5) * 1.8; d += (i ? "L" : "M") + (Math.cos(a) * rr).toFixed(1) + "," + (Math.sin(a) * rr * 1.2).toFixed(1); }
      return `<path d="${d}Z" fill="${c}" stroke="${shade(c, -.35)}" stroke-width=".6" stroke-linejoin="round"/>${hi(1.2, 1, -1, -1.6)}`; },
    fig: (c) => `<path d="M0,-11 C3,-11 3,-8 5,-7 C10,-4 11,5 6,9 C2,12 -2,12 -6,9 C-11,5 -10,-4 -5,-7 C-3,-8 -3,-11 0,-11Z" fill="${c}" stroke="${shade(c, -.3)}" stroke-width=".8"/>
      <path d="M0,-9 C-1,-2 -1,4 0,10 M-5,-5 C-7,0 -6,5 -3,9 M5,-5 C7,0 6,5 3,9" stroke="${shade(c, -.25)}" stroke-width=".7" fill="none" opacity=".6"/>
      <circle cy="2" r="2" fill="${shade(c, -.35)}" opacity=".5"/>${hi(3, 2, -3, -5)}`,
    apricot: (c) => `<ellipse rx="10.5" ry="9" fill="${c}" stroke="${shade(c, -.25)}" stroke-width=".8"/>
      <path d="M-6,-3 C-2,0 2,0 6,-3" stroke="${shade(c, -.25)}" stroke-width="1" fill="none"/><path d="M-4,4 C0,6 3,5 5,3" stroke="${shade(c, -.2)}" stroke-width=".8" fill="none" opacity=".6"/>${hi(3.5, 2.2, -3, -5)}`,
    prune: (c) => `<ellipse rx="8" ry="10" fill="${c}" stroke="${shade(c, -.4)}" stroke-width=".8"/><path d="M-3,-6 q-2,6 1,12 M3,-5 q2,4 0,9" stroke="${shade(c, .15)}" stroke-width=".7" fill="none" opacity=".6"/>${hi(2, 3.5, -3, -4)}`,
    coconut: (c) => `<path d="M-11,-3 C-9,-10 8,-11 11,-3 L8,7 C2,10 -4,10 -9,6Z" fill="${c}"/>
      <path d="M-8.5,-2.5 C-6,-7.5 6,-8 8.5,-2.5 L6.5,5 C2,7 -3,7 -7,4Z" fill="#f8f2e4"/><path d="M-5,0 h9 M-4,3 h8" stroke="#e6dcc6" stroke-width=".7"/>`,
    makhana: (c, _, r) => `<circle r="8" fill="${c}" stroke="#dcccae" stroke-width=".8"/>
      <path d="M${-3 - r() * 3},${-2 + r() * 2} c2,-2 4,0 3,2 c-2,1 -3,1 -3,-2Z M${1 + r() * 2},${2 + r() * 2} c1,-1 3,0 2,2 c-1,1 -3,0 -2,-2Z" fill="#8a6a48" opacity=".8"/>${hi(2.4, 2.4, -2, -3)}`,
    mango: (c) => `<path d="M-12,4 C-8,-6 4,-9 12,-5 C10,0 2,5 -10,8Z" fill="${c}" stroke="${shade(c, -.25)}" stroke-width=".8"/>
      <path d="M-8,4 C-3,-1 4,-4 9,-4" stroke="${shade(c, .3)}" stroke-width="1" fill="none"/>`,
    kiwi: (c) => { let s = ""; for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; s += `<ellipse cx="${(Math.cos(a) * 4.6).toFixed(1)}" cy="${(Math.sin(a) * 4.6).toFixed(1)}" rx=".6" ry="1" transform="rotate(${(a * 57.3 + 90).toFixed(0)} ${(Math.cos(a) * 4.6).toFixed(1)} ${(Math.sin(a) * 4.6).toFixed(1)})" fill="#2a2010"/>`; }
      return `<circle r="10" fill="${shade(c, -.2)}"/><circle r="9" fill="${c}"/><ellipse rx="2.6" ry="2" fill="#f2f0d0"/>${s}`; },
    pineapple: (c) => `<path d="M0,-10.5 A10.5,10.5 0 1 1 -0.01,-10.5Z M0,-3 A3,3 0 1 0 0.01,-3Z" fill-rule="evenodd" fill="${c}" stroke="${shade(c, -.25)}" stroke-width=".8"/>
      <path d="M0,-4 V-10 M0,4 V10 M4,0 H10 M-4,0 H-10 M3,3 L7,7 M-3,-3 L-7,-7 M3,-3 L7,-7 M-3,3 L-7,7" stroke="${shade(c, -.15)}" stroke-width=".8"/>`,
    date: (c) => `<ellipse rx="6.5" ry="12" fill="${c}" stroke="${shade(c, -.4)}" stroke-width=".8"/>
      <path d="M-3,-8 q2,3 0,6 M2,-6 q-2,4 1,8 M-2,3 q2,3 0,6 M3,4 q-1,2 0,4" stroke="${shade(c, .18)}" stroke-width=".7" fill="none" opacity=".7"/>${hi(1.6, 4, -2, -4)}`,
    seed: (c) => `<path d="M0,-6 C3,-4 3.5,3 0,6 C-3.5,3 -3,-4 0,-6Z" fill="${c}" stroke="${shade(c, -.3)}" stroke-width=".5"/>${hi(.8, 2, -1, -1)}`,
    tiny: (c) => `<ellipse rx="1.6" ry="1.2" fill="${c}"/><ellipse cx="-.5" cy="-.4" rx=".5" ry=".3" fill="#fff" opacity=".35"/>`,
    crumb: (c, _, r) => `<path d="M-2,-1 L${1 + r()},${-2 - r()} L2.4,1 L-1,2.2Z" fill="${c}"/>`,
  };

  // mixes = several kinds in one pile
  const MIX = {
    mix: [["almond", "#a8642e"], ["cashew", "#efd9b0"], ["pistachio", "#9cbf4f", "#e7d3ad"], ["walnut", "#b9894f"], ["raisin", "#c98b2c"], ["apricot", "#e58a2a"]],
    trail: [["almond", "#a8642e"], ["peanut", "#d8b27a"], ["raisin", "#2b1a22"], ["berry", "#b0182e"], ["cashew", "#efd9b0"], ["seed", "#5e8a3a"]],
    seedmix: [["seed", "#efe6cf"], ["seed", "#5e8a3a"], ["seed", "#cfc6a8"], ["seed", "#d9c48e"]],
    panjiri: [["crumb", "#e0c08a"], ["crumb", "#c9a46a"], ["almond", "#a8642e"], ["makhana", "#f6efe0"], ["seed", "#efe6cf"], ["crumb", "#e0c08a"]],
  };
  // how many pieces in a pile and how big
  const SIZE = { raisin: [34, .95], berry: [34, .95], seed: [38, 1.05], tiny: [260, 1], seedmix: [38, 1.05], makhana: [11, 1.05], pine: [16, .95], peanut: [12, .9], panjiri: [44, .95] };

  function art(item) {
    const r = rng(item.id), kind = item.kind, mix = MIX[kind];
    const [n, k] = SIZE[kind] || (mix ? [12, .8] : [8, 1.05]);
    const pts = [];
    for (let i = 0; i < n; i++) {
      // fill a dome: wider at the bottom, back rows higher up
      const u = r() * 2 - 1, h = Math.pow(r(), .8);
      const half = 34 * Math.sqrt(1 - h * .82);
      pts.push({ x: 50 + u * half, y: 72 - h * 34 + (r() - .5) * 4, rot: (r() - .5) * 160, s: k * (.85 + r() * .3) });
    }
    pts.sort((a, b) => a.y - b.y);
    const body = pts.map(p => {
      const [kk, c, c2] = mix ? mix[(r() * mix.length) | 0] : [kind, item.c, item.c2];
      const sc = kind === "tiny" ? 1 : p.s * (mix && (kk === "raisin" || kk === "berry" || kk === "seed" || kk === "crumb") ? .9 : 1);
      return `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.rot.toFixed(0)}) scale(${sc.toFixed(2)})">${P[kk](c, c2 || item.c2 || c, r)}</g>`;
    }).join("");
    return `<svg class="art" viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="50" cy="80" rx="38" ry="7" fill="rgba(40,20,5,.18)"/>${body}</svg>`;
  }
  window.MevaArt = art;
})();
