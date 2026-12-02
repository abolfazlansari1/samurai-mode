'use strict';
/* Procedural parallax backgrounds: layered silhouettes, mist, light rays, ambient particles.
   Everything is pre-rendered once per stage into tileable canvases. */
const Art = (() => {
  const H = 540, LW = 1280, M = 70, FT = 392;
  let T = null, TI = 0, BI = 0, Q = 1, buildTok = 0, curLights = null;
  let L = {};
  const amb = [];
  let flash = 0, nextFlash = 5;

  // ---------- helpers
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const hex = c => { c = c.replace('#', ''); return [parseInt(c.substr(0, 2), 16), parseInt(c.substr(2, 2), 16), parseInt(c.substr(4, 2), 16)]; };
  function mixc(a, b, t) {
    const A = hex(a), B = hex(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }
  function rgba(c, a) { const v = hex(c); return `rgba(${v[0]},${v[1]},${v[2]},${a})`; }
  function mk(w, h, res) {
    res = res || 1;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w * res)); c.height = Math.max(1, Math.ceil(h * res));
    const g = c.getContext('2d'); g.scale(res, res);
    return { c, g };
  }
  // a layer canvas covering logical y in [y0, y1], drawn at low resolution (cheap to build and to composite)
  function mkL(res, y0, y1, w) {
    w = w || LW;
    const o = mk(w, y1 - y0, res);
    o.g.translate(0, -y0); o.c._y0 = y0; o.c._h = y1 - y0; o.c._w = w;
    return o;
  }
  const blurOn = () => {}, blurOff = () => {};

  // ---------- themes
  const THEMES = [
    { // 1 bamboo forest at night
      sky: ['#060a1b', '#12234a', '#33567a', '#85a3ba'], moon: { x: 0.74, y: 118, r: 54, col: '#f3f0dc', glow: '#bcd8ff' }, stars: true,
      far: ['#3b5877', '#27405f'], mid: ['#233853', '#162a45'], fog: '#8fb0cf', fogA: 0.3, cloud: '#9fb8d6',
      ground: { edge: '#3f6249', top: '#2b3e32', body: '#131b17', line: 'rgba(170,210,180,0.10)', lit: '#86b898', stone: '#46604f' },
      tint: 'rgba(40,80,140,0.10)', light: '#bcd6ff', rim: '#bcd6ff', amb: '#8fb0e0',
      props: 'pagoda', midProp: 'bamboo', fgProp: 'bamboo', particles: ['firefly', 'leaf']
    },
    { // 2 burning village at dusk
      sky: ['#150818', '#4f1b2c', '#c0443a', '#ffa45c'], moon: { x: 0.28, y: 342, r: 84, col: '#ffd69a', glow: '#ff9a52', sun: true }, stars: false,
      far: ['#7a3a3e', '#552834'], mid: ['#42202c', '#2b1620'], fog: '#ff9a62', fogA: 0.34, cloud: '#e0705a',
      ground: { edge: '#5d3b2e', top: '#3f2c27', body: '#1a1013', line: 'rgba(255,170,110,0.10)', lit: '#e39a62', stone: '#5a4038' },
      tint: 'rgba(255,100,40,0.10)', light: '#ffb070', rim: '#ffb070', amb: '#ff9a62',
      props: 'village', midProp: 'houses', fgProp: 'posts', particles: ['ember']
    },
    { // 3 snow shrine
      sky: ['#091430', '#1d3d6b', '#5d8dbc', '#cfe4f2'], moon: { x: 0.26, y: 108, r: 42, col: '#ffffff', glow: '#cfe8ff', crescent: true }, stars: true,
      far: ['#86a2c6', '#5d7ba4'], mid: ['#4d6b94', '#37507a'], fog: '#e2f0ff', fogA: 0.36, cloud: '#dbeaf8', snowCap: true,
      ground: { edge: '#ffffff', top: '#dfeaf5', body: '#8da6bf', line: 'rgba(255,255,255,0.22)', lit: '#ffffff', stone: '#b9cde0' },
      tint: 'rgba(120,170,230,0.10)', light: '#d8ecff', rim: '#d8ecff', amb: '#a8c8f0',
      props: 'shrine', midProp: 'pines', fgProp: 'branches', particles: ['snow']
    },
    { // 4 castle under red moon
      sky: ['#05030b', '#200c2a', '#561a37', '#9b2b3e'], moon: { x: 0.7, y: 150, r: 92, col: '#ff6a55', glow: '#ff3b4a' }, stars: true,
      far: ['#4a2146', '#331432'], mid: ['#2c1230', '#1d0c24'], fog: '#c04a6a', fogA: 0.28, cloud: '#8a2f55',
      ground: { edge: '#554a5e', top: '#3b3242', body: '#150f1a', line: 'rgba(255,150,170,0.12)', lit: '#c47a8c', stone: '#4a4052', pers: true },
      tint: 'rgba(180,30,60,0.10)', light: '#ff8a8a', rim: '#ff9a9a', amb: '#d06a8a',
      props: 'castle', midProp: 'walls', fgProp: 'pillars', particles: ['ember'], lightning: true
    }
  ];

  // ---------- silhouette primitives
  function roof(g, cx, y, w, h) {
    g.beginPath();
    g.moveTo(cx - w / 2 - 8, y + 3);
    g.quadraticCurveTo(cx - w / 4, y + 1, cx - 2, y - h);
    g.lineTo(cx + 2, y - h);
    g.quadraticCurveTo(cx + w / 4, y + 1, cx + w / 2 + 8, y + 3);
    g.quadraticCurveTo(cx, y + 8, cx - w / 2 - 8, y + 3);
    g.fill();
  }
  function glowRect(g, x, y, w, h, col, a) {
    if (curLights) curLights.push({ x: x + w / 2, y: y + h / 2, r: Math.max(w, h) * 2.6 + 10, a });
    g.save(); g.globalCompositeOperation = 'lighter';
    const gr = g.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, Math.max(w, h) * 2.2);
    gr.addColorStop(0, rgba(col, a)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr; g.fillRect(x - w * 3, y - h * 3, w * 7, h * 7);
    g.fillStyle = rgba(col, Math.min(1, a * 1.6)); g.fillRect(x, y, w, h);
    g.restore();
  }
  function pagoda(g, x, by, s, col, tiers, win) {
    let y = by, w = 74 * s;
    g.fillStyle = col;
    g.fillRect(x - w * 0.45, y - 12 * s, w * 0.9, 12 * s);
    y -= 12 * s;
    for (let i = 0; i < tiers; i++) {
      const bh = 15 * s;
      g.fillStyle = col; g.fillRect(x - w * 0.3, y - bh, w * 0.6, bh);
      if (win) glowRect(g, x - 3 * s, y - bh + 4 * s, 6 * s, 7 * s, win, 0.35);
      y -= bh;
      g.fillStyle = col; roof(g, x, y, w, 13 * s);
      y -= 5 * s; w *= 0.82;
    }
    g.fillStyle = col; g.fillRect(x - 1.3 * s, y - 34 * s, 2.6 * s, 34 * s);
    g.fillRect(x - 4 * s, y - 22 * s, 8 * s, 1.6 * s); g.fillRect(x - 3 * s, y - 28 * s, 6 * s, 1.6 * s);
  }
  function torii(g, x, by, s, col) {
    g.fillStyle = col;
    const pw = 7 * s, ph = 78 * s, sp = 46 * s;
    g.fillRect(x - sp / 2 - pw / 2, by - ph, pw, ph);
    g.fillRect(x + sp / 2 - pw / 2, by - ph, pw, ph);
    g.fillRect(x - sp / 2 - 4 * s, by - ph * 0.72, sp + 8 * s, 5 * s);
    g.beginPath();
    g.moveTo(x - sp / 2 - 20 * s, by - ph - 2 * s);
    g.quadraticCurveTo(x, by - ph + 6 * s, x + sp / 2 + 20 * s, by - ph - 2 * s);
    g.lineTo(x + sp / 2 + 14 * s, by - ph + 8 * s);
    g.quadraticCurveTo(x, by - ph + 12 * s, x - sp / 2 - 14 * s, by - ph + 8 * s);
    g.closePath(); g.fill();
  }
  function house(g, x, by, s, col, win, burnt) {
    const w = 78 * s, h = 36 * s;
    g.fillStyle = col; g.fillRect(x - w / 2, by - h, w, h);
    roof(g, x, by - h, w + 14 * s, 26 * s);
    if (win) {
      glowRect(g, x - w * 0.3, by - h * 0.68, 7 * s, 9 * s, win, 0.55);
      glowRect(g, x + w * 0.12, by - h * 0.68, 7 * s, 9 * s, win, 0.45);
    }
    if (burnt) { g.fillStyle = col; g.fillRect(x + w * 0.3, by - h - 14 * s, 4 * s, 14 * s); }
  }
  function castle(g, x, by, s, col) {
    g.fillStyle = col;
    g.beginPath(); g.moveTo(x - 190 * s, by); g.lineTo(x - 160 * s, by - 62 * s); g.lineTo(x + 160 * s, by - 62 * s); g.lineTo(x + 190 * s, by); g.closePath(); g.fill();
    let y = by - 62 * s, w = 250 * s;
    for (let i = 0; i < 5; i++) {
      const bh = 34 * s;
      g.fillStyle = col; g.fillRect(x - w * 0.36, y - bh, w * 0.72, bh);
      glowRect(g, x - 16 * s, y - bh + 10 * s, 6 * s, 9 * s, '#ffb25a', 0.5);
      glowRect(g, x + 10 * s, y - bh + 10 * s, 6 * s, 9 * s, '#ffb25a', 0.4);
      y -= bh;
      g.fillStyle = col; roof(g, x, y, w, 22 * s);
      y -= 9 * s; w *= 0.78;
    }
    g.fillRect(x - 1.6 * s, y - 40 * s, 3.2 * s, 40 * s);
    // side turrets
    [-1, 1].forEach(sd => {
      g.fillStyle = col; g.fillRect(x + sd * 205 * s - 24 * s, by - 100 * s, 48 * s, 100 * s);
      roof(g, x + sd * 205 * s, by - 100 * s, 54 * s, 24 * s);
      glowRect(g, x + sd * 205 * s - 3 * s, by - 70 * s, 6 * s, 9 * s, '#ffb25a', 0.45);
    });
  }
  function pine(g, x, by, s, col, snow) {
    g.fillStyle = col; g.fillRect(x - 3 * s, by - 20 * s, 6 * s, 20 * s);
    let y = by - 14 * s, w = 54 * s;
    for (let i = 0; i < 5; i++) {
      g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x, y - 40 * s); g.lineTo(x + w / 2, y); g.closePath(); g.fill();
      if (snow) {
        g.save(); g.fillStyle = 'rgba(235,245,255,0.85)';
        g.beginPath(); g.moveTo(x - w * 0.27, y - 20 * s); g.lineTo(x, y - 40 * s); g.lineTo(x + w * 0.27, y - 20 * s);
        g.quadraticCurveTo(x, y - 14 * s, x - w * 0.27, y - 20 * s); g.fill(); g.restore();
      }
      y -= 26 * s; w *= 0.8;
    }
  }
  function bamboo(g, r, x, by, h, w, col, hi, leaf, lean) {
    const topX = x + lean;
    g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'butt';
    g.beginPath(); g.moveTo(x, by); g.quadraticCurveTo(x + lean * 0.2, by - h * 0.55, topX, by - h); g.stroke();
    if (hi) { g.strokeStyle = hi; g.lineWidth = Math.max(1, w * 0.22); g.beginPath(); g.moveTo(x + w * 0.3, by); g.quadraticCurveTo(x + lean * 0.2 + w * 0.3, by - h * 0.55, topX + w * 0.3, by - h); g.stroke(); }
    // nodes
    const nodes = Math.floor(h / (34 + r() * 16));
    for (let i = 1; i <= nodes; i++) {
      const t = i / (nodes + 1), nx = x + lean * (2 * 0.2 * t * (1 - t) + t * t * 0.8), ny = by - h * t;
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(nx - w * 0.6, ny, w * 1.2, Math.max(1.3, w * 0.16));
      if (r() < 0.6 && leaf) leafCluster(g, r, nx, ny, w * 3 + 10, leaf, i % 2 ? 1 : -1);
    }
    if (leaf) leafCluster(g, r, topX, by - h, w * 3.4 + 14, leaf, 1), leafCluster(g, r, topX, by - h + 4, w * 3 + 10, leaf, -1);
  }
  function leafCluster(g, r, x, y, len, col, dir) {
    g.fillStyle = col;
    for (let i = 0; i < 5; i++) {
      const a = (-0.2 + i * 0.32 + (r() - 0.5) * 0.2) * dir, l = len * (0.55 + r() * 0.5);
      g.save(); g.translate(x, y); g.rotate(a + (dir > 0 ? 0.25 : Math.PI - 0.25));
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, -l * 0.11, l, 0); g.quadraticCurveTo(l * 0.5, l * 0.07, 0, 0); g.fill();
      g.restore();
    }
  }
  function grass(g, r, y0, count, hMin, hMax, col, jitter) {
    g.strokeStyle = col; g.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const x = r() * LW, h = hMin + r() * (hMax - hMin), j = (r() - 0.5) * jitter;
      g.lineWidth = 1.6 + r() * 2.4;
      g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x + j * 0.2, y0 - h * 0.6, x + j, y0 - h); g.stroke();
    }
  }
  function smoke(g, r, x, by, h, col, a) {
    g.save(); blurOn(g, 9);
    for (let i = 0; i < 9; i++) {
      const t = i / 8, rr = 10 + t * 38;
      g.fillStyle = rgba(col, a * (1 - t * 0.7));
      g.beginPath(); g.arc(x + Math.sin(t * 3 + x) * 20 * t + t * 24, by - t * h, rr, 0, 7); g.fill();
    }
    blurOff(g); g.restore();
  }

  // ---------- layers
  function ridgeObj(seed, base, amp) {
    const r = rng(seed);
    return { base, a1: amp * 0.45, a2: amp * 0.35, a3: amp * 0.6, a4: amp * 0.22, a5: amp * 0.06, p1: r() * 6.28, p2: r() * 6.28, p3: r() * 6.28, p4: r() * 6.28, p5: r() * 6.28, amp };
  }
  function ridgeY(o, x) {
    const k = 2 * Math.PI / LW;
    return o.base - (o.a1 * Math.sin(k * x + o.p1) + o.a2 * Math.sin(k * 2 * x + o.p2) +
      o.a3 * (1 - Math.abs(Math.sin(k * 3 * x + o.p3))) + o.a4 * (1 - Math.abs(Math.sin(k * 5 * x + o.p4))) + o.a5 * Math.sin(k * 11 * x + o.p5));
  }
  function mountainLayer(o, c1, c2, fogCol, fogA, snow) {
    const { c, g } = mkL(0.45, Math.floor(o.base - o.amp * 1.9), H);
    const p = new Path2D();
    p.moveTo(0, H + M);
    for (let x = 0; x <= LW; x += 6) p.lineTo(x, ridgeY(o, x));
    p.lineTo(LW, H + M); p.closePath();
    const top = o.base - o.amp * 1.7;
    const gr = g.createLinearGradient(0, top, 0, H);
    gr.addColorStop(0, c1); gr.addColorStop(1, c2);
    g.fillStyle = gr; g.fill(p);
    if (snow) {
      g.save(); g.clip(p);
      const sg = g.createLinearGradient(0, top, 0, top + o.amp * 0.9);
      sg.addColorStop(0, 'rgba(245,250,255,0.95)'); sg.addColorStop(1, 'rgba(245,250,255,0)');
      g.fillStyle = sg; g.fillRect(0, top - 10, LW, o.amp * 1.2); g.restore();
    }
    g.save(); g.clip(p);
    const fg = g.createLinearGradient(0, top, 0, H);
    fg.addColorStop(0, rgba(fogCol, 0)); fg.addColorStop(0.8, rgba(fogCol, fogA)); fg.addColorStop(1, rgba(fogCol, fogA * 1.1));
    g.fillStyle = fg; g.fillRect(0, top - 10, LW, H + M); g.restore();
    blurOff(g);
    return c;
  }

  function farProps(th, seed) {
    const r = rng(seed), { g, c } = mkL(0.55, 30, H);
    const col = mixc(th.far[1], th.fog, 0.35);
    const base = H - 120;
    blurOn(g, 1.2);
    // gentle hill line under props
    const o = ridgeObj(seed + 7, base + 40, 14);
    const p = new Path2D(); p.moveTo(0, H + M);
    for (let x = 0; x <= LW; x += 8) p.lineTo(x, ridgeY(o, x));
    p.lineTo(LW, H + M); g.fillStyle = col; g.fill(p);
    g.fillStyle = col;
    if (th.props === 'pagoda') {
      pagoda(g, 300, base + 18, 1.5, col, 5, '#ffc27a'); pagoda(g, 880, base + 22, 1.05, col, 3, null);
      torii(g, 590, base + 30, 1.1, col); torii(g, 1130, base + 34, 0.85, col);
      for (let i = 0; i < 6; i++) house(g, 60 + i * 215 + r() * 40, base + 36, 0.55 + r() * 0.2, col, i % 2 ? '#ffcf88' : null);
    } else if (th.props === 'village') {
      for (let i = 0; i < 8; i++) house(g, 80 + i * 160 + r() * 30, base + 34 + r() * 8, 0.8 + r() * 0.45, col, '#ffb25a', i % 3 === 0);
      pagoda(g, 700, base + 24, 1.3, col, 4, '#ff9a52');
      smoke(g, r, 200, base, 210, '#2a1018', 0.35); smoke(g, r, 840, base, 260, '#2a1018', 0.35); smoke(g, r, 1100, base + 6, 180, '#2a1018', 0.3);
    } else if (th.props === 'shrine') {
      house(g, 330, base + 30, 1.6, col, '#ffe2a8'); roof(g, 330, base - 20, 190, 38);
      torii(g, 650, base + 34, 1.6, mixc(col, '#c94a4a', 0.15)); torii(g, 760, base + 40, 1.3, mixc(col, '#c94a4a', 0.15)); torii(g, 850, base + 44, 1.05, mixc(col, '#c94a4a', 0.15));
      pagoda(g, 1100, base + 30, 1.0, col, 3, '#ffe2a8');
      for (let i = 0; i < 5; i++) pine(g, 80 + i * 260 + r() * 60, base + 40, 0.9 + r() * 0.5, col, true);
    } else {
      castle(g, 640, base + 56, 1.55, col);
    }
    blurOff(g);
    return c;
  }

  function midLayer(th, seed) {
    const r = rng(seed), { g, c } = mkL(0.65, -M, H);
    const dark = th.mid[1];
    blurOn(g, 0.8);
    if (th.midProp === 'bamboo') {
      const n = 34;
      for (let i = 0; i < n; i++) {
        const x = (i + r() * 0.8) * (LW / n), h = 300 + r() * 330, w = 7 + r() * 7;
        const shade = mixc(th.mid[0], '#06100c', 0.2 + r() * 0.45), lean = (r() - 0.5) * 60, sd = seed * 100 + i;
        const hi = rgba(th.rim, 0.22), lf = mixc(shade, '#0a1a10', 0.2);
        bamboo(g, rng(sd), x, H + 20, h, w, shade, hi, lf, lean);
        if (x < 90) bamboo(g, rng(sd), x + LW, H + 20, h, w, shade, hi, lf, lean);
        if (x > LW - 90) bamboo(g, rng(sd), x - LW, H + 20, h, w, shade, hi, lf, lean);
      }
      grass(g, r, FT + 6, 90, 14, 34, mixc(th.mid[1], '#04100a', 0.3), 14);
    } else if (th.midProp === 'houses') {
      for (let i = 0; i < 5; i++) {
        const x = 110 + i * 230 + r() * 40;
        house(g, x, FT + 26, 1.75 + r() * 0.5, mixc(dark, '#000000', 0.25), '#ff9a4a', i % 2 === 0);
        g.fillStyle = mixc(dark, '#000000', 0.4);
        for (let k = 0; k < 4; k++) g.fillRect(x + 70 + k * 12, FT + 6, 4, 22);
      }
      smoke(g, r, 350, FT, 300, '#1a0a10', 0.4); smoke(g, r, 980, FT, 260, '#1a0a10', 0.4);
    } else if (th.midProp === 'pines') {
      for (let i = 0; i < 12; i++) pine(g, 90 + i * ((LW - 180) / 11) + (r() - 0.5) * 30, FT + 20, 1.3 + r() * 1.0, mixc(th.mid[1], '#0c1a2c', 0.35 + r() * 0.3), true);
    } else { // walls with banners and torches
      g.fillStyle = mixc(dark, '#000000', 0.2);
      g.fillRect(0, FT - 90, LW, 120);
      for (let x = 0; x < LW; x += 40) g.fillRect(x, FT - 104, 24, 16);
      for (let i = 0; i < 5; i++) {
        const x = 120 + i * 250 + r() * 40;
        g.fillStyle = mixc('#7a1428', '#000000', 0.25); g.beginPath();
        g.moveTo(x - 16, FT - 330); g.lineTo(x + 16, FT - 330); g.lineTo(x + 16, FT - 140); g.lineTo(x, FT - 156); g.lineTo(x - 16, FT - 140); g.fill();
        g.fillStyle = dark; g.fillRect(x - 20, FT - 336, 40, 6);
        glowRect(g, x + 80, FT - 70, 7, 10, '#ff9a42', 0.65);
      }
    }
    blurOff(g);
    return c;
  }

  function fgLayer(th, seed) {
    const r = rng(seed), { g, c } = mkL(0.4, -M, H);
    const col = mixc(th.mid[1], '#020408', 0.7);
    blurOn(g, 3.2);
    if (th.fgProp === 'bamboo') {
      [180, 690, 1120].forEach((x, i) => {
        const xx = x + r() * 60, w = 15 + r() * 6, sd = seed * 7 + i;
        bamboo(g, rng(sd), xx, H + 40, 640, w, col, rgba(th.rim, 0.18), col, (i - 1) * 40);
      });
      grass(g, r, H + 10, 90, 40, 100, col, 30);
    } else if (th.fgProp === 'posts') {
      [260, 960].forEach(x => {
        g.fillStyle = col; g.fillRect(x - 12, 40, 24, H);
        g.fillRect(x - 70, 120, 140, 10);
        glowRect(g, x + 36, 150, 14, 24, '#ff9a42', 0.7);
        glowRect(g, x - 56, 150, 14, 24, '#ff9a42', 0.6);
      });
      grass(g, r, H + 10, 60, 30, 70, col, 24);
    } else if (th.fgProp === 'branches') {
      [240, 900].forEach((x, i) => {
        g.fillStyle = mixc(th.mid[1], '#0a1424', 0.45);
        for (let k = 0; k < 3; k++) {
          const yy = -14 + k * 15, ww = 110 - k * 26;
          g.beginPath(); g.moveTo(x - ww, yy); g.lineTo(x, yy + 30 + k * 4); g.lineTo(x + ww, yy); g.closePath(); g.fill();
        }
      });
      g.fillStyle = 'rgba(225,238,250,0.9)';
      for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(107 + k * 213, H + 4, 100, 34, 0, Math.PI, 0); g.fill(); }
    } else {
      [120, 840].forEach(x => {
        g.fillStyle = col; g.fillRect(x - 17, -20, 34, H + 40);
        g.fillRect(x - 26, 60, 52, 12);
        g.fillStyle = mixc(col, '#7a1428', 0.5); g.fillRect(x - 17, 270, 34, 7);
        glowRect(g, x + 30, 300, 11, 18, '#ff8a42', 0.6);
      });
    }
    blurOff(g);
    return c;
  }

  function ell(g, x, y, rx, ry) {
    for (const ox of [0, -LW, LW]) {
      if (x + ox < -rx || x + ox > LW + rx) continue;
      g.beginPath(); g.ellipse(x + ox, y, rx, ry, 0, Math.PI, 0); g.fill();
    }
  }
  function groundEdge(th, seed) {
    const r = rng(seed), g0 = th.ground;
    const { g, c } = mkL(1, 0, 56); // edge at y=36 inside
    g.fillStyle = g0.top; g.fillRect(0, 36, LW, 20);
    if (BI === 0) {
      grass(g, r, 36, 360, 8, 22, g0.edge, 8); grass(g, r, 36, 160, 6, 14, g0.lit, 6);
    } else if (BI === 2) {
      g.fillStyle = g0.edge;
      for (let i = 0; i < 90; i++) ell(g, r() * LW, 36, 14 + r() * 26, 5 + r() * 9);
    } else {
      g.fillStyle = g0.edge;
      for (let i = 0; i < 70; i++) ell(g, r() * LW, 38, 6 + r() * 18, 3 + r() * 7);
      grass(g, r, 36, 90, 4, 10, g0.lit, 4);
    }
    g.fillStyle = rgba(g0.lit, 0.45); g.fillRect(0, 36, LW, 1.5);
    return c;
  }
  function groundTex(th, seed) {
    const r = rng(seed), g0 = th.ground;
    const { g, c } = mkL(0.5, 0, H - FT);
    for (let i = 0; i < 130; i++) {
      const y = r() * (H - FT), k = y / (H - FT);
      const w = 6 + k * 34 + r() * 14, h = w * (0.2 + k * 0.18);
      g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,' + (0.1 + r() * 0.15) + ')' : rgba(g0.stone, 0.12 + r() * 0.16);
      const x = r() * LW;
      for (const ox of [0, -LW, LW]) { if (x + ox < -w || x + ox > LW + w) continue; g.beginPath(); g.ellipse(x + ox, y, w, h, 0, 0, 7); g.fill(); }
    }
    return c;
  }
  function cloudTile(th, seed) {
    const r = rng(seed), { g, c } = mkL(0.3, 0, 240);
    blurOn(g, 7);
    for (let i = 0; i < 9; i++) {
      const x = r() * LW, y = 30 + r() * 170, w = 120 + r() * 230;
      for (let k = 0; k < 6; k++) {
        g.fillStyle = rgba(th.cloud, 0.1 + r() * 0.12);
        g.beginPath(); g.ellipse(x + (k - 3) * w * 0.18, y + (r() - 0.5) * 12, w * 0.3, 10 + r() * 14, 0, 0, 7); g.fill();
      }
    }
    blurOff(g);
    return c;
  }
  function mistTile(th, seed) {
    const r = rng(seed), { g, c } = mkL(0.3, 0, 130);
    blurOn(g, 14);
    for (let i = 0; i < 12; i++) {
      g.fillStyle = rgba(th.fog, 0.1 + r() * 0.1);
      g.beginPath(); g.ellipse(r() * LW, 40 + r() * 50, 150 + r() * 180, 18 + r() * 14, 0, 0, 7); g.fill();
    }
    blurOff(g);
    return c;
  }
  function makeMoon(th) {
    const m = th.moon, R = m.r, S = Math.ceil(R * 7);
    const { g, c } = mk(S, S);
    const cx = S / 2, cy = S / 2;
    const gr = g.createRadialGradient(cx, cy, R * 0.6, cx, cy, S / 2);
    gr.addColorStop(0, rgba(m.glow, m.sun ? 0.55 : 0.42)); gr.addColorStop(0.35, rgba(m.glow, 0.13)); gr.addColorStop(1, rgba(m.glow, 0));
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    const d = mk(S, S);
    d.g.fillStyle = m.col; d.g.beginPath(); d.g.arc(cx, cy, R, 0, 7); d.g.fill();
    if (!m.sun) {
      const r = rng(11);
      d.g.fillStyle = 'rgba(0,0,0,0.07)';
      for (let i = 0; i < 9; i++) { d.g.beginPath(); d.g.arc(cx + (r() - 0.5) * R * 1.2, cy + (r() - 0.5) * R * 1.2, 3 + r() * R * 0.18, 0, 7); d.g.fill(); }
    } else {
      d.g.fillStyle = 'rgba(120,30,20,0.25)';
      for (let i = 0; i < 5; i++) d.g.fillRect(cx - R, cy + R * 0.1 + i * R * 0.17, R * 2, 2 + i * 1.4);
    }
    if (m.crescent) {
      d.g.globalCompositeOperation = 'destination-out';
      d.g.beginPath(); d.g.arc(cx + R * 0.5, cy - R * 0.12, R * 0.88, 0, 7); d.g.fill();
    }
    g.drawImage(d.c, 0, 0, S, S);
    return { c, S };
  }
  // ---------- baked sky: gradient, stars, moon/sun
  function makeSky(th, seed) {
    const SW = LW + 80, { c, g } = mkL(0.5, -20, H + 20, SW);
    g.translate(40, 0);
    const gr = g.createLinearGradient(0, 0, 0, H);
    th.sky.forEach((col, i) => gr.addColorStop(i / (th.sky.length - 1) * 0.98, col));
    g.fillStyle = gr; g.fillRect(-40, -20, SW, H + 40);
    if (th.stars) {
      const r = rng(seed + 3);
      for (let i = 0; i < 190; i++) {
        g.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.6})`;
        const s = 0.6 + r() * 1.4; g.fillRect(r() * LW, r() * 320, s, s);
      }
    }
    const mo = makeMoon(th);
    g.drawImage(mo.c, th.moon.x * LW - mo.S / 2, th.moon.y - mo.S / 2, mo.S, mo.S);
    return c;
  }
  function makeTwinkle(th, seed) {
    if (!th.stars) return [];
    const r = rng(seed + 5), a = [];
    for (let i = 0; i < 34; i++) a.push({ x: r(), y: r() * 300, s: 1.2 + r() * 1.6, ph: r() * 6.28, sp: 1 + r() * 2.5 });
    return a;
  }
  function makeRays(th) {
    const { g, c } = mkL(0.3, 0, H, LW);
    const m = th.moon, sx = m.x * LW, sy = m.y, r = rng(77);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const a = 0.35 + i * 0.16 + r() * 0.08, wdt = 0.03 + r() * 0.05;
      const x1 = sx + Math.cos(a + wdt) * 1500, y1 = sy + Math.sin(a + wdt) * 1500;
      const x2 = sx + Math.cos(a - wdt) * 1500, y2 = sy + Math.sin(a - wdt) * 1500;
      const gr = g.createRadialGradient(sx, sy, 20, sx, sy, 820);
      gr.addColorStop(0, rgba(th.light, 0.16)); gr.addColorStop(1, rgba(th.light, 0));
      g.fillStyle = gr; g.beginPath(); g.moveTo(sx, sy); g.lineTo(x1, y1); g.lineTo(x2, y2); g.closePath(); g.fill();
    }
    return c;
  }
  function makeOverlay(th) {
    const { g, c } = mk(200, 112, 1);
    g.fillStyle = th.tint; g.fillRect(0, 0, 200, 112);
    const gr = g.createRadialGradient(100, 62, 28, 100, 56, 150);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.6)');
    g.fillStyle = gr; g.fillRect(0, 0, 200, 112);
    return c;
  }
  function makeGlows() {
    const out = {};
    for (const [k, col] of Object.entries({ warm: '#ffb25a', cool: '#9fc0ff', green: '#d2ff8c', red: '#ff6a55', white: '#ffffff' })) {
      const { g, c } = mk(64, 64, 1);
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, rgba(col, 1)); gr.addColorStop(0.35, rgba(col, 0.35)); gr.addColorStop(1, rgba(col, 0));
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64); out[k] = c;
    }
    return out;
  }
  function makeBirds(idx) {
    if (idx !== 0 && idx !== 2) return [];
    const r = rng(900 + idx), a = [];
    for (let i = 0; i < 5; i++) a.push({ x: r() * 1400, y: 70 + r() * 150, v: 14 + r() * 16, ph: r() * 6.28, s: 0.7 + r() * 0.7 });
    return a;
  }

  // ---------- ambient particles
  function initParticles(th, W) {
    amb.length = 0;
    const r = Math.random;
    const add = (kind, n) => {
      for (let i = 0; i < n; i++) amb.push({
        kind, x: r() * (W + 200), y: r() * H, z: 0.25 + r() * 1.25, ph: r() * 6.28, sz: 0.6 + r() * 1.2,
        vx: kind === 'snow' ? -20 - r() * 30 : (r() - 0.5) * 20, vy: kind === 'ember' ? -30 - r() * 50 : kind === 'snow' ? 40 + r() * 60 : kind === 'leaf' ? 30 + r() * 30 : (r() - 0.5) * 10
      });
    };
    th.particles.forEach(k => add(k, k === 'snow' ? 90 : k === 'ember' ? 46 : k === 'firefly' ? 24 : 18));
  }
  function updateParticles(dt, W) {
    for (const p of amb) {
      p.ph += dt * (p.kind === 'firefly' ? 1.4 : 2);
      p.x += (p.vx + Math.sin(p.ph) * (p.kind === 'leaf' || p.kind === 'snow' ? 24 : 12)) * dt * p.z;
      p.y += (p.vy + (p.kind === 'firefly' ? Math.cos(p.ph * 0.8) * 12 : 0)) * dt * p.z;
      if (p.y > H + 20) { p.y = -20; p.x = Math.random() * (W + 200); }
      if (p.y < -30) { p.y = H + 20; p.x = Math.random() * (W + 200); }
    }
  }
  function drawParticles(g, cam, W, front) {
    const span = W + 200, skip = Q === 0 ? 2 : 1;
    g.save();
    let snowPath = null;
    for (let i = 0; i < amb.length; i += skip) {
      const p = amb[i];
      if ((p.z >= 0.95) !== front) continue;
      let sx = (p.x - cam * p.z * 0.6) % span; if (sx < 0) sx += span; sx -= 100;
      const y = p.y, s = p.sz * p.z;
      if (p.kind === 'firefly') {
        const a = (0.4 + 0.6 * Math.sin(p.ph * 2.3)) * 0.9;
        if (a <= 0.05 || !L.glow) continue;
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = a;
        const d = 18 * s + 6; g.drawImage(L.glow.green, sx - d / 2, y - d / 2, d, d);
      } else if (p.kind === 'ember') {
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(p.ph * 1.7));
        g.fillStyle = '#ff9a3a'; const d = 2 + 3 * s; g.fillRect(sx - d / 2, y - d / 2, d, d);
      } else if (p.kind === 'snow') {
        if (!snowPath) { snowPath = new Path2D(); }
        snowPath.moveTo(sx + 1 + 1.5 * s, y); snowPath.arc(sx, y, 0.9 + 1.5 * s * (front ? 1.3 : 1), 0, 7);
      } else {
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.85;
        g.fillStyle = `rgb(${40 + Math.round(30 * p.z)},${90 + Math.round(40 * p.z)},60)`;
        g.save(); g.translate(sx, y); g.rotate(p.ph); g.beginPath(); g.ellipse(0, 0, 4.5 * s + 1, 1.7 * s + 0.5, 0, 0, 7); g.fill(); g.restore();
      }
    }
    if (snowPath) { g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.7; g.fillStyle = '#fff'; g.fill(snowPath); }
    g.restore();
  }

  // ---------- build (async, chunked so the UI never freezes)
  const nextFrame = () => new Promise(r => { let done = false; const f = () => { if (!done) { done = true; r(); } }; setTimeout(f, 34); requestAnimationFrame(() => setTimeout(f, 0)); });
  async function build(idx, W, resHint, onProgress) {
    const tok = ++buildTok; BI = idx;
    const th = THEMES[idx], s0 = 100 + idx * 31, NL = {};
    const steps = [
      () => { NL.sky = makeSky(th, s0); NL.twinkle = makeTwinkle(th, s0); NL.birds = makeBirds(idx); },
      () => { NL.far = mountainLayer(ridgeObj(s0 + 1, 330, 130), th.far[0], th.far[1], th.fog, th.fogA * 1.2, th.snowCap); },
      () => { NL.mid = mountainLayer(ridgeObj(s0 + 2, 392, 110), th.mid[0], th.mid[1], th.fog, th.fogA * 0.8, th.snowCap); },
      () => { curLights = []; NL.props = farProps(th, s0 + 3); NL.lights = curLights; curLights = null; },
      () => { NL.trees = midLayer(th, s0 + 4); },
      () => { NL.fg = fgLayer(th, s0 + 5); },
      () => { NL.edge = groundEdge(th, s0 + 6); NL.tex = groundTex(th, s0 + 7); },
      () => { NL.clouds = cloudTile(th, s0 + 9); NL.mist = mistTile(th, s0 + 10); NL.rays = makeRays(th); NL.over = makeOverlay(th); NL.glow = makeGlows(); }
    ];
    for (let i = 0; i < steps.length; i++) {
      steps[i]();
      if (onProgress) onProgress((i + 1) / steps.length);
      await nextFrame();
      if (tok !== buildTok) return false;
    }
    const old = L; L = NL; T = th; TI = idx;
    for (const k of Object.keys(old)) { const v = old[k]; if (v && v.width !== undefined) { v.width = 0; v.height = 0; } }
    initParticles(th, W);
    flash = 0; nextFlash = 4 + Math.random() * 5;
    return true;
  }

  // ---------- drawing
  function bandDraw(g, c, speed, cam, W, yShift, extraX) {
    const w = c._w || LW;
    let off = -((((cam * speed + (extraX || 0)) % w) + w) % w);
    off = Math.round(off);
    const y = Math.round(c._y0 + yShift), h = c._h;
    for (let x = off; x < W; x += w) g.drawImage(c, x, y, w + 1, h);
  }
  function glowAt(g, spr, x, y, d, a) { g.globalAlpha = a; g.drawImage(spr, x - d / 2, y - d / 2, d, d); }

  function draw(g, cam, camY, W, t) {
    const th = T, sx = W / LW;
    // sky
    g.drawImage(L.sky, (-40 + Math.min(40, cam * 0.012)) * sx, -20 + camY * 0.04, (LW + 80) * sx, H + 40);
    if (Q > 0 && L.twinkle.length) {
      g.fillStyle = '#fff';
      for (const s of L.twinkle) { g.globalAlpha = 0.3 + 0.7 * Math.abs(Math.sin(t * s.sp + s.ph)); g.fillRect(s.x * W, s.y + camY * 0.04, s.s, s.s); }
      g.globalAlpha = 1;
    }
    bandDraw(g, L.clouds, 0.03, cam, W, 20 + camY * 0.05, t * 6);
    if (Q > 0) {
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.65 + 0.35 * Math.sin(t * 0.35);
      g.drawImage(L.rays, 0, 0, W, H); g.restore();
    }
    // birds
    if (L.birds.length) {
      g.strokeStyle = Art.mixc(th.far[1], '#000000', 0.5); g.lineWidth = 1.6; g.lineCap = 'round';
      const span = W + 160;
      for (const b of L.birds) {
        const x = ((((b.x + t * b.v) % span) + span) % span) - 80, y = b.y + Math.sin(t * 0.7 + b.ph) * 14 + camY * 0.1, f = Math.sin(t * 9 + b.ph) * 5 * b.s, k = b.s;
        g.beginPath(); g.moveTo(x - 9 * k, y - f); g.quadraticCurveTo(x - 4 * k, y - 3 * k + f * 0.3, x, y); g.quadraticCurveTo(x + 4 * k, y - 3 * k + f * 0.3, x + 9 * k, y - f); g.stroke();
      }
    }
    bandDraw(g, L.far, 0.07, cam, W, camY * 0.07);
    bandDraw(g, L.mist, 0.05, cam, W, 250 + camY * 0.1, t * 9);
    bandDraw(g, L.mid, 0.14, cam, W, camY * 0.14);
    bandDraw(g, L.props, 0.26, cam, W, camY * 0.245);
    // animated window / fire glow on distant props
    if (Q > 0 && L.lights.length) {
      g.save(); g.globalCompositeOperation = 'lighter';
      const base = -((cam * 0.26) % LW), spr = L.glow.warm;
      for (let k = 0; k < 3; k++) for (const l of L.lights) {
        const x = base + k * LW + l.x; if (x < -50 || x > W + 50) continue;
        const fl = 0.55 + 0.45 * Math.sin(t * 11 + l.x * 0.37) * Math.sin(t * 4.3 + l.y);
        glowAt(g, spr, x, l.y + camY * 0.245, l.r * (1 + 0.2 * fl), 0.22 + 0.2 * fl);
      }
      g.restore();
    }
    g.globalAlpha = 0.9; bandDraw(g, L.mist, 0.12, cam, W, 300 + camY * 0.25, -t * 13); g.globalAlpha = 1;
    drawParticles(g, cam, W, false);
    // trees sway in the wind
    const sway = 0.012 * Math.sin(t * 0.9) + 0.006 * Math.sin(t * 2.3);
    g.save(); g.transform(1, 0, sway, 1, -sway * (FT + 40), 0);
    bandDraw(g, L.trees, 0.5, cam, W, camY * 0.455);
    g.restore();
    drawFloor(g, cam, camY, W, t);
  }

  function drawFloor(g, cam, camY, W, t) {
    const gd = T.ground, y0 = FT + camY * 0.9;
    const gr = g.createLinearGradient(0, y0, 0, H + 40);
    gr.addColorStop(0, gd.top); gr.addColorStop(1, gd.body);
    g.fillStyle = gr; g.fillRect(0, y0, W, H - y0 + 60);
    bandDraw(g, L.tex, 1, cam, W, y0);
    g.strokeStyle = gd.line; g.lineWidth = 1;
    g.beginPath();
    for (let i = 1; i < 9; i++) { const k = Math.pow(i / 9, 1.8), y = y0 + k * (H - FT); g.moveTo(0, y); g.lineTo(W, y); }
    const vx = W / 2, vy = y0 - 170, spread = (H + 40 - vy) / (y0 - vy), sp = gd.pers ? 110 : 190;
    for (let wx = Math.floor(cam / sp) * sp; wx < cam + W + sp; wx += sp) { const sx = wx - cam; g.moveTo(sx, y0); g.lineTo(vx + (sx - vx) * spread, H + 40); }
    g.stroke();
    bandDraw(g, L.edge, 1, cam, W, y0 - 36 - L.edge._y0);
    if (TI === 3 && L.glow) {
      const sp2 = 520;
      for (let wx = Math.floor((cam - 200) / sp2) * sp2 + 260; wx < cam + W + 200; wx += sp2) {
        const sx = wx - cam, fl = 0.75 + 0.25 * Math.sin(t * 11 + wx);
        g.save(); g.globalCompositeOperation = 'lighter'; glowAt(g, L.glow.warm, sx, y0 - 20, 300, 0.45 * fl); g.restore();
        g.fillStyle = '#1a1018'; g.fillRect(sx - 10, y0 - 12, 20, 14);
        g.fillStyle = `rgba(255,${150 + Math.round(70 * fl)},60,0.95)`;
        g.beginPath(); g.moveTo(sx - 9, y0 - 12); g.quadraticCurveTo(sx - 3, y0 - 30 * fl, sx, y0 - 38 * fl); g.quadraticCurveTo(sx + 4, y0 - 24, sx + 9, y0 - 12); g.fill();
      }
    }
  }

  function drawFront(g, cam, camY, W, t) {
    drawParticles(g, cam, W, true);
    const sway = 0.02 * Math.sin(t * 0.8 + 1) + 0.008 * Math.sin(t * 2.1);
    g.save(); g.globalAlpha = 0.97; g.transform(1, 0, sway, 1, -sway * (FT + 80), 0);
    bandDraw(g, L.fg, 1.45, cam, W, camY * 1.4 * 0.7);
    g.restore();
    g.drawImage(L.over, 0, 0, W, H);
    if (flash > 0.01) { g.fillStyle = `rgba(230,200,255,${flash * 0.5})`; g.fillRect(0, 0, W, H); }
  }

  function update(dt, W) {
    updateParticles(dt, W);
    if (T && T.lightning) {
      nextFlash -= dt;
      if (nextFlash <= 0) { flash = 1; nextFlash = 5 + Math.random() * 8; setTimeout(() => Sound.play('thunder'), 350 + Math.random() * 500); }
    }
    if (flash > 0) flash = Math.max(0, flash - dt * (flash > 0.5 ? 3 : 1.6));
  }

  return {
    build, draw, drawFront, update, THEMES, FT, H, mixc, rgba,
    theme: () => T, themeIdx: () => TI, ready: () => !!T,
    setQuality(q) { Q = q; }, get quality() { return Q; }
  };
})();
