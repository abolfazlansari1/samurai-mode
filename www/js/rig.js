'use strict';
/* Procedural fighter rig: 2-bone IK limbs, pose library, katana/spear/bow/club weapons.
   Angles are measured from "straight down", positive towards the facing direction.
   Local space: origin at the feet, +x forward, y down. */
const Rig = (() => {
  const TH = 25, SH = 26, UA = 18, FA = 18, TOR = 36, HR = 10.5;
  const LEG = TH + SH, ARM = UA + FA;
  const DEF = { lean: 0, ht: 0, lfa: 0.35, lfr: 0.96, lba: -0.45, lbr: 0.92, afa: 1.05, afr: 0.75, aba: 0.8, abr: 0.55, sw: 2.1, two: 1, th: 0, hm: 0 };
  const KEYS = Object.keys(DEF);
  const P = o => Object.assign({}, DEF, o);
  const mix = (a, b, t) => { const r = {}; for (const k of KEYS) r[k] = a[k] + (b[k] - a[k]) * t; return r; };
  const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const easeOut = t => 1 - (1 - t) * (1 - t);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const clamp01 = t => t < 0 ? 0 : t > 1 ? 1 : t;
  const dirx = a => Math.sin(a), diry = a => Math.cos(a);

  // ---------- pose library
  const POSE = {
    idle: P({ lean: 0.1, lfa: 0.4, lfr: 0.95, lba: -0.5, lbr: 0.9, afa: 1.0, afr: 0.72, aba: 0.85, abr: 0.55, sw: 2.15, two: 1 }),
    idleBow: P({ lean: 0.05, lfa: 0.3, lfr: 0.96, lba: -0.4, lbr: 0.94, afa: 1.5, afr: 0.9, sw: 1.57, two: 0, aba: 0.35, abr: 0.7 }),
    idleSpear: P({ lean: 0.08, lfa: 0.45, lfr: 0.93, lba: -0.55, lbr: 0.9, afa: 0.9, afr: 0.62, sw: 1.35, two: 0.7, aba: 0.7, abr: 0.5 }),
    idleClub: P({ lean: 0.12, lfa: 0.35, lfr: 0.92, lba: -0.4, lbr: 0.9, afa: 0.5, afr: 0.8, sw: 2.6, two: 0.5, aba: 0.6, abr: 0.6 }),
    jump: P({ lean: 0.05, lfa: 0.9, lfr: 0.62, lba: -0.2, lbr: 0.68, afa: 2.3, afr: 0.8, aba: 2.0, abr: 0.7, sw: 2.9, two: 0.4 }),
    fall: P({ lean: 0.12, lfa: 0.35, lfr: 0.93, lba: -0.55, lbr: 0.9, afa: 1.9, afr: 0.8, aba: 1.4, abr: 0.8, sw: 2.5, two: 0.3 }),
    dash: P({ lean: 0.75, lfa: 1.0, lfr: 0.95, lba: -1.1, lbr: 0.95, afa: -0.9, afr: 0.85, aba: -0.5, abr: 0.8, sw: -1.5, two: 0 }),
    block: P({ lean: -0.05, lfa: 0.35, lfr: 0.82, lba: -0.5, lbr: 0.8, afa: 1.1, afr: 0.6, aba: 0.95, abr: 0.5, sw: 3.0, two: 1 }),
    hurt: P({ lean: -0.5, ht: -0.4, lfa: 0.5, lfr: 0.9, lba: -0.1, lbr: 0.95, afa: 2.2, afr: 0.7, aba: 1.6, abr: 0.8, sw: 2.6, two: 0 }),
    kneel: P({ lean: 0.25, ht: 0.3, lfa: 1.1, lfr: 0.6, lba: -1.4, lbr: 0.45, afa: 0.4, afr: 0.6, aba: 0.2, abr: 0.6, sw: 0.2, two: 0 }),
    stun: P({ lean: -0.18, ht: 0.35, lfa: 0.3, lfr: 0.95, lba: -0.3, lbr: 0.95, afa: 0.2, afr: 0.8, aba: 0.1, abr: 0.8, sw: 0.3, two: 0 }),
    cast: P({ lean: 0.2, lfa: 0.9, lfr: 0.7, lba: -0.9, lbr: 0.7, afa: -0.7, afr: 0.9, aba: -0.6, abr: 0.8, sw: -1.0, two: 1 }),
    castGo: P({ lean: 0.1, lfa: 0.5, lfr: 0.95, lba: -0.5, lbr: 0.95, afa: 1.57, afr: 1, aba: 1.57, abr: 0.95, sw: 1.57, two: 1, th: 6 }),
    win: P({ lean: -0.05, lfa: 0.2, lfr: 0.97, lba: -0.2, lbr: 0.97, afa: 2.9, afr: 0.95, aba: 2.5, abr: 0.7, sw: 3.1, two: 0.4 }),
    dead: P({ lean: -0.3, ht: -0.3, lfa: 0.5, lfr: 0.8, lba: -0.3, lbr: 0.85, afa: 2.4, afr: 0.8, aba: 2.0, abr: 0.8, sw: 2.8, two: 0 })
  };
  const STYLES = {
    slashH: {
      w: P({ lean: -0.2, lfa: 0.25, lfr: 0.95, lba: -0.6, lbr: 0.9, afa: 2.5, afr: 0.75, aba: 2.2, abr: 0.6, sw: 3.5, two: 1 }),
      s: P({ lean: 0.38, lfa: 0.8, lfr: 0.82, lba: -0.8, lbr: 0.88, afa: 1.45, afr: 1.0, aba: 1.3, abr: 0.8, sw: 1.55, two: 1, th: 8 }),
      f: P({ lean: 0.3, lfa: 0.7, lfr: 0.85, lba: -0.7, lbr: 0.9, afa: 0.85, afr: 0.9, aba: 0.8, abr: 0.8, sw: 0.5, two: 1, th: 4 })
    },
    slashUp: {
      w: P({ lean: 0.15, lfa: 0.5, lfr: 0.85, lba: -0.6, lbr: 0.85, afa: 0.3, afr: 0.85, aba: 0.1, abr: 0.8, sw: -0.4, two: 1 }),
      s: P({ lean: 0.32, lfa: 0.85, lfr: 0.82, lba: -0.8, lbr: 0.9, afa: 1.9, afr: 1.0, aba: 1.7, abr: 0.8, sw: 2.7, two: 1, th: 6 }),
      f: P({ lean: 0.2, lfa: 0.6, lfr: 0.9, lba: -0.6, lbr: 0.92, afa: 2.5, afr: 0.85, aba: 2.2, abr: 0.7, sw: 3.2, two: 1 })
    },
    overhead: {
      w: P({ lean: -0.38, lfa: 0.2, lfr: 0.88, lba: -0.5, lbr: 0.85, afa: 2.9, afr: 0.9, aba: 2.7, abr: 0.8, sw: 3.65, two: 1 }),
      s: P({ lean: 0.55, lfa: 0.95, lfr: 0.78, lba: -0.95, lbr: 0.9, afa: 1.25, afr: 1.0, aba: 1.1, abr: 0.8, sw: 1.05, two: 1, th: 10 }),
      f: P({ lean: 0.5, lfa: 0.9, lfr: 0.8, lba: -0.9, lbr: 0.9, afa: 0.95, afr: 0.9, aba: 0.8, abr: 0.8, sw: 0.7, two: 1, th: 6 })
    },
    thrust: {
      w: P({ lean: -0.12, lfa: 0.3, lfr: 0.9, lba: -0.7, lbr: 0.88, afa: 0.35, afr: 0.5, aba: 0.5, abr: 0.5, sw: 1.45, two: 0.6, th: -12 }),
      s: P({ lean: 0.32, lfa: 0.8, lfr: 0.84, lba: -0.8, lbr: 0.92, afa: 1.5, afr: 1.0, aba: 1.3, abr: 0.9, sw: 1.5, two: 0.7, th: 24 }),
      f: P({ lean: 0.22, lfa: 0.7, lfr: 0.86, lba: -0.7, lbr: 0.92, afa: 1.4, afr: 0.9, aba: 1.2, abr: 0.8, sw: 1.45, two: 0.7, th: 12 })
    },
    smash: {
      w: P({ lean: -0.45, lfa: 0.15, lfr: 0.92, lba: -0.35, lbr: 0.9, afa: 3.0, afr: 0.95, aba: 2.8, abr: 0.9, sw: 3.75, two: 1 }),
      s: P({ lean: 0.65, lfa: 1.0, lfr: 0.74, lba: -1.0, lbr: 0.88, afa: 1.0, afr: 1.0, aba: 0.9, abr: 0.9, sw: 0.95, two: 1, th: 12 }),
      f: P({ lean: 0.6, lfa: 1.0, lfr: 0.74, lba: -1.0, lbr: 0.88, afa: 0.9, afr: 0.95, aba: 0.8, abr: 0.9, sw: 0.85, two: 1, th: 10 })
    },
    sweep: {
      w: P({ lean: -0.1, lfa: 0.3, lfr: 0.9, lba: -0.8, lbr: 0.88, afa: -0.5, afr: 0.9, aba: -0.4, abr: 0.8, sw: -1.3, two: 0.8 }),
      s: P({ lean: 0.4, lfa: 0.9, lfr: 0.82, lba: -0.9, lbr: 0.9, afa: 1.45, afr: 1.0, aba: 1.3, abr: 0.9, sw: 1.6, two: 0.8, th: 8 }),
      f: P({ lean: 0.3, lfa: 0.7, lfr: 0.85, lba: -0.8, lbr: 0.9, afa: 1.9, afr: 0.9, aba: 1.6, abr: 0.8, sw: 2.2, two: 0.8 })
    },
    shoot: {
      w: P({ lean: 0.0, lfa: 0.3, lfr: 0.96, lba: -0.45, lbr: 0.94, afa: 1.5, afr: 0.95, aba: 1.2, abr: 0.42, sw: 1.57, two: 0 }),
      s: P({ lean: 0.04, lfa: 0.3, lfr: 0.96, lba: -0.45, lbr: 0.94, afa: 1.5, afr: 0.98, aba: 1.0, abr: 0.95, sw: 1.57, two: 0 }),
      f: P({ lean: 0.04, lfa: 0.3, lfr: 0.96, lba: -0.45, lbr: 0.94, afa: 1.5, afr: 0.95, aba: 0.6, abr: 0.8, sw: 1.57, two: 0 })
    },
    throw: {
      w: P({ lean: -0.22, lfa: 0.3, lfr: 0.92, lba: -0.6, lbr: 0.9, afa: 2.7, afr: 0.8, aba: 0.5, abr: 0.8, sw: 3.2, two: 0 }),
      s: P({ lean: 0.32, lfa: 0.7, lfr: 0.86, lba: -0.8, lbr: 0.92, afa: 1.4, afr: 1.0, aba: 0.7, abr: 0.8, sw: 1.6, two: 0 }),
      f: P({ lean: 0.2, lfa: 0.5, lfr: 0.92, lba: -0.6, lbr: 0.92, afa: 1.0, afr: 0.9, aba: 0.6, abr: 0.8, sw: 1.0, two: 0 })
    },
    dashslash: {
      w: P({ lean: 0.25, lfa: 0.7, lfr: 0.8, lba: -0.95, lbr: 0.85, afa: -0.5, afr: 0.9, aba: -0.3, abr: 0.8, sw: -1.4, two: 0 }),
      s: P({ lean: 0.78, lfa: 1.0, lfr: 0.95, lba: -1.1, lbr: 0.95, afa: 1.4, afr: 1.0, aba: -0.6, abr: 0.8, sw: 1.5, two: 0 }),
      f: P({ lean: 0.5, lfa: 0.8, lfr: 0.9, lba: -0.9, lbr: 0.92, afa: 1.2, afr: 0.9, aba: -0.2, abr: 0.8, sw: 1.3, two: 0 })
    },
    air: {
      w: P({ lean: -0.3, lfa: 0.7, lfr: 0.6, lba: -0.2, lbr: 0.7, afa: 2.6, afr: 0.85, aba: 2.3, abr: 0.7, sw: 3.5, two: 1 }),
      s: P({ lean: 0.65, lfa: 0.8, lfr: 0.62, lba: -0.4, lbr: 0.7, afa: 1.3, afr: 1.0, aba: 1.2, abr: 0.8, sw: 1.0, two: 1, th: 8 }),
      f: P({ lean: 0.4, lfa: 0.6, lfr: 0.65, lba: -0.3, lbr: 0.7, afa: 0.9, afr: 0.9, aba: 0.8, abr: 0.8, sw: 0.7, two: 1 })
    }
  };

  function attackPose(style, phase, u) {
    const S = STYLES[style] || STYLES.slashH, idle = POSE.idle;
    u = clamp01(u);
    if (phase === 'w') return mix(idle, S.w, ease(u));
    if (phase === 'a') return mix(S.w, S.s, easeOut(u));
    if (u < 0.3) return mix(S.s, S.f, u / 0.3);
    return mix(S.f, idle, ease((u - 0.3) / 0.7));
  }
  // v: 0 = walk .. 1 = sprint
  function runPose(ph, lean, bow, v) {
    v = v === undefined ? 0.7 : clamp(v, 0, 1);
    const s = Math.sin(ph), c = Math.cos(ph), amp = 0.42 + 0.4 * v, lift = 0.22 + 0.32 * v, sw = 0.35 + 0.7 * v;
    return P({
      lean: lean + v * 0.1, ht: -v * 0.08, hm: 0.8 + 0.06 * v, lfa: amp * s + 0.08, lfr: 0.97 - lift * Math.max(0, c), lba: -amp * s - 0.08, lbr: 0.97 - lift * Math.max(0, -c),
      afa: bow ? 1.2 + 0.15 * s : -0.1 + sw * 0.5 * s + 0.3, afr: 0.82 - 0.22 * v, aba: bow ? 0.3 : 0.2 - sw * 0.5 * s, abr: 0.85 - 0.25 * v, sw: bow ? 1.57 : -1.75 + 0.2 * s, two: 0
    });
  }

  // ---------- IK
  function ik(ox, oy, tx, ty, l1, l2, side) {
    let dx = tx - ox, dy = ty - oy, d = Math.hypot(dx, dy);
    const mx = l1 + l2 - 0.01;
    if (d > mx) { dx *= mx / d; dy *= mx / d; d = mx; }
    if (d < 0.5) d = 0.5;
    const a = Math.atan2(dy, dx);
    const A = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
    const ang = a + side * A;
    return { jx: ox + Math.cos(ang) * l1, jy: oy + Math.sin(ang) * l1, ex: ox + dx, ey: oy + dy };
  }

  function solve(p, grounded, wlen) {
    const fF = LEG * p.lfr, fB = LEG * p.lbr;
    const dyF = fF * Math.cos(p.lfa), dyB = fB * Math.cos(p.lba);
    const hipY = grounded ? -Math.max(dyF, dyB, LEG * p.hm) : -LEG * 0.86;
    const hip = { x: 0, y: hipY };
    const footF = { x: 3 + fF * Math.sin(p.lfa), y: hipY + dyF };
    const footB = { x: -3 + fB * Math.sin(p.lba), y: hipY + dyB };
    const kF = ik(hip.x + 3, hip.y, footF.x, footF.y, TH, SH, -1);
    const kB = ik(hip.x - 3, hip.y, footB.x, footB.y, TH, SH, -1);
    const sh = { x: hip.x + Math.sin(p.lean) * TOR, y: hip.y - Math.cos(p.lean) * TOR };
    const head = { x: sh.x + Math.sin(p.lean + p.ht) * (HR + 3.2), y: sh.y - Math.cos(p.lean + p.ht) * (HR + 3.2) };
    const hF = { x: sh.x + Math.sin(p.afa) * p.afr * ARM + p.th, y: sh.y + Math.cos(p.afa) * p.afr * ARM };
    const swx = Math.sin(p.sw), swy = Math.cos(p.sw);
    const grip = { x: hF.x - swx * 8, y: hF.y - swy * 8 };
    const bk = { x: sh.x + Math.sin(p.aba) * p.abr * ARM, y: sh.y + Math.cos(p.aba) * p.abr * ARM };
    const hB = { x: bk.x + (grip.x - bk.x) * p.two, y: bk.y + (grip.y - bk.y) * p.two };
    const eF = ik(sh.x, sh.y, hF.x, hF.y, UA, FA, 1);
    const eB = ik(sh.x - 2, sh.y, hB.x, hB.y, UA, FA, 1);
    return {
      hip, sh, head, neck: { x: sh.x, y: sh.y - 2 },
      kF: { x: kF.jx, y: kF.jy }, fF: { x: kF.ex, y: kF.ey }, kB: { x: kB.jx, y: kB.jy }, fB: { x: kB.ex, y: kB.ey },
      eF: { x: eF.jx, y: eF.jy }, hF: { x: eF.ex, y: eF.ey }, eB: { x: eB.jx, y: eB.jy }, hB: { x: eB.ex, y: eB.ey },
      swx, swy, tip: { x: hF.x + swx * wlen, y: hF.y + swy * wlen }, mid: { x: hF.x + swx * wlen * 0.45, y: hF.y + swy * wlen * 0.45 }
    };
  }

  // ---------- drawing helpers
  const WLEN = { katana: 52, odachi: 76, spear: 78, kanabo: 70, kunai: 20, bow: 0 };
  const shade = (c, t) => Art.mixc(c, '#000000', t);
  const lite = (c, t) => Art.mixc(c, '#ffffff', t);
  const line = (g, a, b) => { g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); };

  const OL = '#0c0b12';
  function capsuleP(g, a, b, r0, r1) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx), k = Math.acos(clamp((r0 - r1) / d, -1, 1));
    g.moveTo(a.x + Math.cos(ang + k) * r0, a.y + Math.sin(ang + k) * r0);
    g.arc(a.x, a.y, r0, ang + k, ang + 2 * Math.PI - k, false);
    g.arc(b.x, b.y, r1, ang - k, ang + k, false); g.closePath();
  }
  function inked(g, fill, ol) { g.lineJoin = 'round'; g.strokeStyle = OL; g.lineWidth = ol * 2; g.stroke(); g.fillStyle = fill; g.fill(); }
  function limbShape(g, a, b, r0, r1, col, lx) {
    g.beginPath(); capsuleP(g, a, b, r0, r1);
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1; let nx = -dy / d, ny = dx / d; if (nx * lx - ny * 0.4 < 0) { nx = -nx; ny = -ny; }
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, r = (r0 + r1) / 2 + 1;
    const gr = g.createLinearGradient(mx - nx * r, my - ny * r, mx + nx * r, my + ny * r); gr.addColorStop(0, shade(col, 0.36)); gr.addColorStop(0.55, col); gr.addColorStop(1, lite(col, 0.16));
    inked(g, gr, 1.6);
  }
  // cylinder-shaded limb: base, shadow side, highlight side (light comes from the right of the screen)
  function limb(g, a, b, w, col, lx, hi) {
    g.lineCap = 'round';
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
    let nx = -dy / d, ny = dx / d;
    if (nx * lx - ny * 0.4 < 0) { nx = -nx; ny = -ny; }
    g.strokeStyle = col; g.lineWidth = w; line(g, a, b);
    g.strokeStyle = shade(col, 0.34); g.lineWidth = w * 0.46;
    line(g, { x: a.x - nx * w * 0.26, y: a.y - ny * w * 0.26 }, { x: b.x - nx * w * 0.26, y: b.y - ny * w * 0.26 });
    g.strokeStyle = hi || lite(col, 0.2); g.globalAlpha = 0.85; g.lineWidth = Math.max(1, w * 0.16);
    line(g, { x: a.x + nx * w * 0.3, y: a.y + ny * w * 0.3 }, { x: b.x + nx * w * 0.3, y: b.y + ny * w * 0.3 });
    g.globalAlpha = 1;
  }
  // tapered cloth segment (sleeve / trouser leg) with fold lines
  function cloth(g, a, b, w0, w1, col, lx, folds) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
    const P = (p, n, w) => ({ x: p.x + nx * n * w / 2, y: p.y + ny * n * w / 2 });
    g.fillStyle = col; g.beginPath();
    const a1 = P(a, 1, w0), b1 = P(b, 1, w1), b2 = P(b, -1, w1), a2 = P(a, -1, w0);
    g.moveTo(a1.x, a1.y); g.lineTo(b1.x, b1.y); g.lineTo(b2.x, b2.y); g.lineTo(a2.x, a2.y); g.closePath(); g.fill();
    // shadow half
    const sh = (nx * lx - ny * 0.4 > 0) ? -1 : 1;
    const m1 = P(a, 0, 0), m2 = P(b, 0, 0), s1 = sh > 0 ? a1 : a2, s2 = sh > 0 ? b1 : b2;
    g.fillStyle = shade(col, 0.3); g.globalAlpha = 0.55; g.beginPath(); g.moveTo(m1.x, m1.y); g.lineTo(m2.x, m2.y); g.lineTo(s2.x, s2.y); g.lineTo(s1.x, s1.y); g.closePath(); g.fill(); g.globalAlpha = 1;
    if (folds) {
      g.strokeStyle = shade(col, 0.45); g.lineWidth = 0.9; g.globalAlpha = 0.7;
      for (let i = 1; i <= folds; i++) { const k = i / (folds + 1) * 2 - 1; line(g, P(a, k * 0.85, w0), P(b, k * 0.85, w1)); }
      g.globalAlpha = 1;
    }
  }

  function drawHead(g, f, rg, rim) {
    const pal = f.pal, hx = rg.head.x, hy = rg.head.y, ht = f.pose.lean + f.pose.ht, HR2 = HR + 1.5;
    const hurt = f.expr === 'hurt', angry = f.expr === 'angry';
    g.save(); g.translate(hx, hy); g.rotate(ht * 0.6);
    g.fillStyle = OL; g.beginPath(); g.arc(0, 0, HR2 + 1.5, 0, 7); g.fill();
    const faceShade = () => {
      const gr = g.createRadialGradient(3, -2, 1, 0, 0, HR2 + 2); gr.addColorStop(0, lite(pal.skin, 0.12)); gr.addColorStop(1, shade(pal.skin, 0.28));
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, HR2, 0, 7); g.fill();
      g.fillStyle = shade(pal.skin, 0.18); g.beginPath(); g.ellipse(-HR2 + 1.2, 1.6, 2.2, 3.2, 0, 0, 7); g.fill(); // ear
    };
    const eyes = (col, x0) => {
      const ex = x0 === undefined ? 4.6 : x0;
      g.fillStyle = '#f6efe2'; g.beginPath(); g.ellipse(ex + 0.6, 0.2, 2.9, hurt ? 1.0 : 1.9, 0, 0, 7); g.fill();
      g.fillStyle = col || '#1a1410'; g.beginPath(); g.arc(ex + 1.5, 0.3, hurt ? 0.9 : 1.3, 0, 7); g.fill();
      g.strokeStyle = pal.hair || '#15110e'; g.lineWidth = 1.8; g.lineCap = 'round';
      g.beginPath(); g.moveTo(ex - 2.4, angry ? -3.6 : -2.6); g.lineTo(ex + 4, angry ? -1.4 : -3.2); g.stroke();
      // nose and mouth
      g.strokeStyle = shade(pal.skin, 0.4); g.lineWidth = 1; g.beginPath(); g.moveTo(HR2 - 0.6, 1.2); g.lineTo(HR2 + 1.2, 3.4); g.lineTo(HR2 - 0.8, 3.8); g.stroke();
      g.strokeStyle = shade(pal.skin, 0.55); g.lineWidth = 1.1; g.beginPath();
      if (hurt) { g.arc(5.4, 6.8, 1.5, 0, 7); } else { g.moveTo(3.2, 6.6); g.lineTo(7, angry ? 7.8 : 6.4); }
      g.stroke();
    };
    const type = f.head;
    if (type === 'topknot') {
      // hair tail behind
      const sw = f.hairSw || 0;
      g.fillStyle = pal.hair; g.beginPath(); g.moveTo(-3, -HR2 - 1); g.quadraticCurveTo(-12 + sw, -HR2 - 4, -16 + sw * 1.6, -HR2 + 4 + Math.abs(sw) * 0.3); g.quadraticCurveTo(-8, -HR2 - 1, -2, -HR2 + 3); g.fill();
      faceShade();
      g.fillStyle = pal.hair; g.beginPath(); g.arc(0, -0.5, HR2 + 0.6, Math.PI * 0.98, Math.PI * 2.1); g.fill();
      g.fillStyle = shade(pal.hair, -0.0); g.beginPath(); g.ellipse(-2, -HR2 - 3.6, 3.8, 4.8, -0.3, 0, 7); g.fill();
      g.fillStyle = lite(pal.hair, 0.25); g.beginPath(); g.ellipse(-0.6, -HR2 - 4.6, 1.2, 2.4, -0.3, 0, 7); g.fill();
      g.strokeStyle = pal.scarf || '#c1272d'; g.lineWidth = 2.8; g.beginPath(); g.moveTo(-HR2 + 0.5, -5.6); g.lineTo(HR2 - 0.5, -6.8); g.stroke(); // hachimaki
      const tail = f.knotTail || 0;
      g.beginPath(); g.moveTo(-HR2 + 0.5, -5.6); g.quadraticCurveTo(-HR2 - 6, -3 + tail, -HR2 - 11 + tail * 0.5, 1 + tail); g.lineWidth = 2.4; g.stroke();
      eyes(pal.eye);
    } else if (type === 'kasa') {
      faceShade(); eyes(pal.eye);
      g.fillStyle = shade(pal.hat, 0.1); g.beginPath(); g.moveTo(-25, -1); g.quadraticCurveTo(-9, -4, 0, -HR2 - 14); g.quadraticCurveTo(9, -4, 25, -1); g.quadraticCurveTo(0, 6, -25, -1); g.fill();
      g.fillStyle = pal.hat; g.beginPath(); g.moveTo(-3, -HR2 - 13); g.quadraticCurveTo(9, -4, 25, -1); g.quadraticCurveTo(10, -3, 2, -HR2 - 11); g.fill();
      g.strokeStyle = shade(pal.hat, 0.4); g.lineWidth = 0.8;
      for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(i * 2.6, -HR2 - 9 + Math.abs(i) * 2.2); g.lineTo(i * 6.5, -0.5); g.stroke(); }
      g.fillStyle = shade(pal.hat, 0.65); g.beginPath(); g.ellipse(0, 1.4, 24, 2.6, 0, 0, 7); g.fill(); // brim shadow on face
      g.strokeStyle = '#2a2018'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-6, 2); g.quadraticCurveTo(-4, HR2 + 2, 2, HR2 + 3); g.stroke();
    } else if (type === 'jingasa') {
      faceShade(); eyes(pal.eye);
      g.fillStyle = pal.armor; g.fillRect(-9, 5, 18, 6);
      g.fillStyle = shade(pal.hat, 0.1); g.beginPath(); g.ellipse(0, -3, 19, 12, 0, Math.PI, 0); g.fill();
      g.fillStyle = pal.hat; g.beginPath(); g.ellipse(2, -4, 14, 8, 0, Math.PI, 0); g.fill();
      g.fillStyle = shade(pal.hat, 0.3); g.beginPath(); g.ellipse(0, -2.4, 22, 3.6, 0, 0, 7); g.fill();
      g.fillStyle = pal.hat2; g.beginPath(); g.arc(1, -9.5, 3.4, 0, 7); g.fill();
      g.fillStyle = lite(pal.hat2, 0.4); g.beginPath(); g.arc(0, -10.4, 1.2, 0, 7); g.fill();
    } else if (type === 'hood') {
      g.fillStyle = pal.hat; g.beginPath(); g.arc(0, 0, HR2 + 1.2, 0, 7); g.fill();
      const w = f.hoodSw || 0;
      g.beginPath(); g.moveTo(-HR2, -3); g.quadraticCurveTo(-HR2 - 12, -5 + w, -HR2 - 19 + w, 5 + w); g.quadraticCurveTo(-HR2 - 8, 1, -HR2 + 2, 6); g.fill();
      g.fillStyle = shade(pal.hat, 0.35); g.beginPath(); g.arc(-2, 2, HR2 - 2, 0, 7); g.fill();
      g.fillStyle = pal.skin; g.beginPath(); g.roundRect ? g.roundRect(1, -4.2, HR2 - 1, 5.6, 2) : g.rect(1, -4.2, HR2 - 1, 5.6); g.fill();
      g.fillStyle = shade(pal.skin, 0.3); g.fillRect(1, -4.2, HR2 - 1, 1.6);
      g.fillStyle = pal.eye || '#ff3b3b'; g.save(); g.globalCompositeOperation = 'lighter'; g.fillRect(4.6, -2.6, 4.6, 1.8); g.restore();
      g.fillStyle = pal.hat; g.fillRect(-1, 2, HR2 + 2, 7);
    } else if (type === 'kabuto') {
      faceShade(); eyes(pal.eye || '#ffd24a');
      g.fillStyle = pal.hat2; g.beginPath(); g.moveTo(-HR2 - 2, 2); g.lineTo(HR2 + 1.5, 2.4); g.lineTo(HR2 - 1, HR2 + 1); g.lineTo(-HR2 + 3, HR2 + 1); g.fill();
      g.fillStyle = shade(pal.hat2, 0.3); g.fillRect(-HR2 + 2, 4.6, HR2 * 2 - 3, 1.2);
      g.fillStyle = pal.hat; g.beginPath(); g.arc(0, -1, HR2 + 2, Math.PI, 2 * Math.PI); g.fill();
      g.fillStyle = lite(pal.hat, 0.2); g.beginPath(); g.arc(1, -2, HR2 - 2, Math.PI * 1.1, Math.PI * 1.7); g.lineWidth = 2; g.strokeStyle = lite(pal.hat, 0.25); g.stroke();
      g.fillStyle = pal.hat; g.beginPath(); g.moveTo(-HR2 - 3, -2); g.lineTo(-HR2 - 11, 11); g.lineTo(-HR2 + 2, 6); g.fill();
      g.beginPath(); g.moveTo(-HR2 - 3, 2); g.lineTo(-HR2 - 9, 14); g.lineTo(-HR2 + 2, 9); g.fill();
      g.fillStyle = pal.crest || '#e8c14a';
      g.beginPath(); g.moveTo(-1, -HR2 - 1); g.quadraticCurveTo(-13, -HR2 - 13, -20, -HR2 - 25); g.quadraticCurveTo(-9, -HR2 - 11, 1, -HR2 + 1); g.fill();
      g.beginPath(); g.moveTo(3, -HR2 - 1); g.quadraticCurveTo(15, -HR2 - 13, 23, -HR2 - 22); g.quadraticCurveTo(11, -HR2 - 10, 1, -HR2 + 1); g.fill();
      g.beginPath(); g.arc(1, -HR2 - 2, 3, 0, 7); g.fill();
    } else if (type === 'oni') {
      g.fillStyle = pal.hair; g.beginPath(); g.moveTo(-HR2 - 3, 2);
      for (let i = 0; i < 7; i++) g.lineTo(-HR2 + i * 3.8, -HR2 - 3 - (i % 2) * 7);
      g.lineTo(HR2 + 1, -2); g.lineTo(0, 4); g.fill();
      const gr = g.createRadialGradient(3, -2, 1, 0, 0, HR2 + 3); gr.addColorStop(0, lite(pal.skin, 0.1)); gr.addColorStop(1, shade(pal.skin, 0.32));
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, HR2 + 1, 0, 7); g.fill();
      g.fillStyle = shade(pal.skin, 0.4); g.beginPath(); g.moveTo(-2, -5); g.lineTo(9, -3.5); g.lineTo(9, -1); g.lineTo(-2, -2.5); g.fill(); // heavy brow
      g.fillStyle = '#f2e8cf';
      g.beginPath(); g.moveTo(-3, -HR2 + 1); g.quadraticCurveTo(-6, -HR2 - 9, -3, -HR2 - 17); g.quadraticCurveTo(0, -HR2 - 8, 2, -HR2 + 2); g.fill();
      g.beginPath(); g.moveTo(4, -HR2 + 2); g.quadraticCurveTo(9, -HR2 - 8, 13, -HR2 - 15); g.quadraticCurveTo(11, -HR2 - 5, 9, -HR2 + 4); g.fill();
      g.fillStyle = '#ffe14a'; g.save(); g.globalCompositeOperation = 'lighter'; g.fillRect(3.2, -1.8, 4.6, 2.2); g.restore();
      g.fillStyle = '#10080a'; g.fillRect(4.6, -1.6, 1.4, 1.8);
      g.fillStyle = '#1a0a0c'; g.beginPath(); g.moveTo(1, 6); g.lineTo(9, 5.6); g.lineTo(8, 9.4); g.lineTo(2, 9.6); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(3, 6); g.lineTo(4.2, 9.6); g.lineTo(5.4, 6); g.fill(); g.beginPath(); g.moveTo(6.4, 6); g.lineTo(7.4, 9.2); g.lineTo(8.4, 5.8); g.fill();
    }
    g.restore();
  }

  function drawWeapon(g, f, rg, t) {
    const p = f.pose, type = f.weapon;
    g.save(); g.translate(rg.hF.x, rg.hF.y); g.rotate(Math.PI / 2 - p.sw);
    const tele = f.tele || 0, tc = f.teleCol || '#ff3b3b';
    const glow = (x0, x1, w, a) => { g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = Art.rgba(tc, a * tele); g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, 0); g.lineTo(x1, 0); g.stroke(); g.restore(); };
    if (type === 'katana' || type === 'odachi') {
      const L = type === 'odachi' ? 78 : 52, bw = type === 'odachi' ? 3.8 : 3.1;
      // handle (tsuka) with diamond wrap
      g.fillStyle = '#15100d'; g.fillRect(-12, -2.3, 12, 4.6);
      g.strokeStyle = type === 'odachi' ? '#b3282d' : '#9a8a6a'; g.lineWidth = 1;
      for (let i = -11; i < 0; i += 3) { g.beginPath(); g.moveTo(i, -2.3); g.lineTo(i + 1.5, 2.3); g.moveTo(i + 1.5, -2.3); g.lineTo(i, 2.3); g.stroke(); }
      g.fillStyle = '#c9a24a'; g.beginPath(); g.ellipse(-12.5, 0, 1.6, 2.8, 0, 0, 7); g.fill(); // kashira
      // guard
      g.fillStyle = '#2a2218'; g.beginPath(); g.ellipse(0.6, 0, 2, 5.6, 0, 0, 7); g.fill();
      g.strokeStyle = '#c9a24a'; g.lineWidth = 1; g.stroke();
      // blade
      const gr = g.createLinearGradient(0, -bw, 0, bw); gr.addColorStop(0, '#f8fcff'); gr.addColorStop(0.45, '#cbd6e2'); gr.addColorStop(0.55, '#8a98ab'); gr.addColorStop(1, '#66758a');
      g.fillStyle = gr; g.beginPath(); g.moveTo(2, -bw * 0.7); g.quadraticCurveTo(L * 0.6, -bw - 1.4, L, -1.2); g.lineTo(L - 3.4, bw * 0.6); g.quadraticCurveTo(L * 0.55, bw - 0.4, 2, bw * 0.7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(5, bw * 0.15);
      for (let i = 6; i < L - 6; i += 5) g.quadraticCurveTo(i + 1.2, bw * 0.45, i + 2.5, bw * 0.1);
      g.stroke(); // hamon
      if (f.shine) { g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(6, -0.8); g.lineTo(L - 4, -0.8); g.stroke(); g.restore(); }
      if (tele > 0) glow(4, L, 7, 0.9);
    } else if (type === 'spear') {
      g.lineCap = 'butt'; g.strokeStyle = '#4a3220'; g.lineWidth = 3.8; g.beginPath(); g.moveTo(-32, 0); g.lineTo(62, 0); g.stroke();
      g.strokeStyle = '#7a5a38'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-32, -0.8); g.lineTo(62, -0.8); g.stroke();
      g.fillStyle = '#9aa3ad'; g.fillRect(56, -2.6, 6, 5.2);
      g.fillStyle = '#e1e8ef'; g.beginPath(); g.moveTo(60, -3.8); g.quadraticCurveTo(72, -4, 88, 0); g.quadraticCurveTo(72, 4, 60, 3.8); g.fill();
      g.strokeStyle = '#8a98ab'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(62, 0); g.lineTo(86, 0); g.stroke();
      g.fillStyle = '#b3282d'; g.beginPath(); g.moveTo(54, 0); g.quadraticCurveTo(50, 10, 42, 14); g.quadraticCurveTo(50, 5, 57, 1); g.fill();
      if (tele > 0) glow(58, 88, 7, 0.9);
    } else if (type === 'kanabo') {
      const gr = g.createLinearGradient(0, -9, 0, 9); gr.addColorStop(0, '#4a4456'); gr.addColorStop(0.5, '#2a2530'); gr.addColorStop(1, '#17141c');
      g.fillStyle = gr; g.beginPath(); g.moveTo(-10, -2.6); g.lineTo(30, -3.4); g.lineTo(70, -9.4); g.lineTo(76, 0); g.lineTo(70, 9.4); g.lineTo(30, 3.4); g.lineTo(-10, 2.6); g.fill();
      g.fillStyle = '#8c859a';
      for (let i = 0; i < 8; i++) { const x = 34 + i * 5, off = (x - 30) / 5 * 0.95 + 2.4; g.beginPath(); g.arc(x, -off, 1.8, 0, 7); g.arc(x + 2.5, off, 1.8, 0, 7); g.fill(); }
      g.fillStyle = '#c9a24a'; g.fillRect(-2, -3.2, 3, 6.4); g.fillRect(24, -4, 3, 8);
      if (tele > 0) glow(34, 74, 9, 0.85);
    } else if (type === 'kunai') {
      g.fillStyle = '#d6dbe3'; g.beginPath(); g.moveTo(0, -2.4); g.lineTo(20, 0); g.lineTo(0, 2.4); g.fill();
      g.strokeStyle = '#17120f'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(-7, 0); g.lineTo(0, 0); g.stroke();
      g.strokeStyle = '#9aa0ac'; g.lineWidth = 1.1; g.beginPath(); g.arc(-9.4, 0, 2.8, 0, 7); g.stroke();
      if (tele > 0) glow(2, 20, 5, 0.9);
    } else if (type === 'bow') {
      g.strokeStyle = '#3a2616'; g.lineWidth = 3.4; g.lineCap = 'round';
      const pull = f.draw || 0;
      g.beginPath(); g.moveTo(-6, -34); g.quadraticCurveTo(12, 0, -6, 34); g.stroke();
      g.strokeStyle = '#7a5a38'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-6, -34); g.quadraticCurveTo(11, 0, -6, 34); g.stroke();
      g.strokeStyle = 'rgba(235,225,200,0.92)'; g.lineWidth = 0.9;
      g.beginPath(); g.moveTo(-6, -34); g.lineTo(-6 - pull * 15, 0); g.lineTo(-6, 34); g.stroke();
      if (f.nocked) {
        g.strokeStyle = '#8a6a44'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(-6 - pull * 15, 0); g.lineTo(42, 0); g.stroke();
        g.fillStyle = '#e1e8ef'; g.beginPath(); g.moveTo(42, -2.6); g.lineTo(51, 0); g.lineTo(42, 2.6); g.fill();
        g.fillStyle = '#b3282d'; g.beginPath(); g.moveTo(-6 - pull * 15, 0); g.lineTo(-11 - pull * 15, -3); g.lineTo(-9 - pull * 15, 0); g.lineTo(-11 - pull * 15, 3); g.fill();
      }
      if (tele > 0) glow(30, 51, 5, 0.7);
    }
    g.restore();
  }

  function scarfStep(f, rg, dt) {
    const neck = rg.neck, SEG = 6.2, N = 8;
    if (!f.scarf) { f.scarf = []; for (let i = 0; i < N; i++) f.scarf.push({ x: neck.x - i * SEG, y: neck.y + i * 0.6 }); f.scx = f.x; f.scy = f.y; }
    const dx = (f.x - f.scx) * f.face / f.scale, dy = (f.y - f.scy) / f.scale; f.scx = f.x; f.scy = f.y;
    const pts = f.scarf;
    pts[0].x = neck.x - 2; pts[0].y = neck.y + 1;
    const t = f.animT || 0;
    for (let i = 1; i < N; i++) {
      const p = pts[i], q = pts[i - 1];
      p.x -= dx; p.y -= dy;
      p.x -= 38 * dt; p.y += (22 + Math.sin(t * 9 + i * 0.9) * 40) * dt;
      let vx = p.x - q.x, vy = p.y - q.y; const d = Math.hypot(vx, vy) || 1;
      p.x = q.x + vx / d * SEG; p.y = q.y + vy / d * SEG;
    }
  }
  function drawScarf(g, f, col) {
    const pts = f.scarf; if (!pts) return;
    for (let side = 0; side < 2; side++) {
      g.fillStyle = side ? shade(col, 0.3) : col;
      g.beginPath();
      const off = side * 3.2;
      const L = [], R = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        let nx = -(b.y - a.y), ny = b.x - a.x; const d = Math.hypot(nx, ny) || 1; nx /= d; ny /= d;
        const w = (4.4 - i * 0.45) * (side ? 0.8 : 1);
        L.push({ x: pts[i].x + nx * w, y: pts[i].y + ny * w + off }); R.push({ x: pts[i].x - nx * w, y: pts[i].y - ny * w + off });
      }
      g.moveTo(L[0].x, L[0].y); for (const p of L) g.lineTo(p.x, p.y);
      for (let i = R.length - 1; i >= 0; i--) g.lineTo(R[i].x, R[i].y);
      g.closePath(); g.fill();
    }
  }

  // Draw one fighter in its own local space; the caller places it with the world transform.
  function draw(g, f, dt, rimCol, ambCol) {
    const pal = f.pal, pose = f.pose;
    const wlen = f.weapon === 'bow' ? 0 : WLEN[f.weapon] || 50;
    const rg = solve(pose, f.onGround !== false, wlen);
    f.rg = rg;
    const t = f.animT || 0, vx = (f.vx || 0) * f.face / 300;
    g.save();
    g.translate(f.x, f.y);
    g.scale(f.face * f.scale * (f.sx || 1), f.scale * (f.sy || 1));
    if (f.rot) g.rotate(f.rot);
    if (f.alpha !== undefined && f.alpha < 1) g.globalAlpha = Math.max(0, f.alpha);
    const lx = f.face;
    const cloth0 = pal.cloth, dark = pal.pants, darkB = shade(pal.pants, 0.32);
    f.hairSw = clamp(-vx * 9 + Math.sin(t * 3) * 1.2, -10, 10); f.knotTail = clamp(-vx * 6 + Math.sin(t * 4.2), -6, 6); f.hoodSw = f.hairSw * 0.8;
    const sway = clamp(-vx * 10, -9, 9) + Math.sin(t * 2.6) * 0.8;

    const OLc = OL;
    const skinC = pal.skin, hemC = pal.trim && pal.armor ? pal.trim : lite(dark, 0.18);
    const br = Math.sin(t * 2.3) * (f.st === 'idle' || f.st === 'rest' ? 0.9 : 0.35);
    rg.sh.y += br * 0.5; rg.head.y += br * 0.8;
    const sleeveFlap = (e, col, a) => {
      g.beginPath(); g.moveTo(e.x - 6.5, e.y - 1); g.quadraticCurveTo(e.x - 8 + sway * 0.3, e.y + 8, e.x - 6 + sway * 0.6, e.y + 15 + a);
      g.quadraticCurveTo(e.x + 1 + sway * 0.4, e.y + 17 + a, e.x + 7 + sway * 0.5, e.y + 13 + a); g.quadraticCurveTo(e.x + 8, e.y + 6, e.x + 6, e.y - 1); g.closePath(); inked(g, col, 1.4);
    };
    const handShape = (h, col, sc) => {
      g.beginPath(); g.arc(h.x, h.y, 3.9 * sc, 0, 7); inked(g, col, 1.3);
      g.beginPath(); g.arc(h.x + 2.2, h.y - 2.2, 1.8 * sc, 0, 7); inked(g, col, 1);
    };
    const leg = (hip, k, ft, col, front) => {
      const c2 = front ? col : shade(col, 0.32);
      limbShape(g, hip, k, 10.2, 9.2, c2, lx);
      limbShape(g, k, ft, 9.2, 6.4, c2, lx);
      // knee crease + hem band
      g.strokeStyle = shade(c2, 0.5); g.lineWidth = 0.9; g.globalAlpha = 0.6; g.beginPath(); g.moveTo(k.x - 5, k.y + 1); g.quadraticCurveTo(k.x, k.y + 3, k.x + 5, k.y + 1); g.stroke(); g.globalAlpha = 1;
      const dx = ft.x - k.x, dy = ft.y - k.y, d = Math.hypot(dx, dy) || 1, hx = ft.x - dx / d * 7, hy = ft.y - dy / d * 7;
      g.beginPath(); capsuleP(g, { x: hx, y: hy }, ft, 6.9, 6.5); inked(g, front ? hemC : shade(hemC, 0.3), 1.3);
      // sandal + tabi
      g.beginPath(); g.ellipse(ft.x + 3.8, ft.y - 0.5, 9.2, 4.1, 0.04, 0, 7); inked(g, front ? (pal.footwear || '#2a2018') : shade(pal.footwear || '#2a2018', 0.25), 1.4);
      g.fillStyle = front ? '#e4ddcc' : '#b9b2a2'; g.beginPath(); g.ellipse(ft.x + 6.5, ft.y - 1.6, 4.4, 1.9, 0, 0, 7); g.fill();
    };
    // ----- back arm
    g.beginPath(); g.arc(rg.sh.x - 2, rg.sh.y + 1, 6.4, 0, 7); inked(g, shade(cloth0, 0.45), 1.4);
    limbShape(g, rg.sh, rg.eB, 6.4, 5.6, shade(cloth0, 0.45), lx);
    limbShape(g, rg.eB, rg.hB, 3.9, 3.2, shade(skinC, 0.25), lx);
    sleeveFlap(rg.eB, shade(cloth0, 0.45), 0);
    handShape(rg.hB, shade(skinC, 0.22), 0.95);
    // ----- legs
    leg(rg.hip, rg.kB, rg.fB, dark, false);
    leg(rg.hip, rg.kF, rg.fF, dark, true);
    // ----- hakama skirt
    const sk = g.createLinearGradient(rg.hip.x - 12, 0, rg.hip.x + 14, 0); sk.addColorStop(0, shade(dark, 0.3)); sk.addColorStop(0.6, dark); sk.addColorStop(1, lite(dark, 0.14));
    g.beginPath();
    g.moveTo(rg.hip.x - 11, rg.hip.y - 7); g.lineTo(rg.hip.x + 12, rg.hip.y - 7);
    g.quadraticCurveTo(rg.hip.x + 18 + sway * 0.4, rg.hip.y + 9, (rg.kF.x + rg.hip.x) / 2 + 13 + sway, rg.hip.y + 24 + Math.abs(sway) * 0.3);
    g.quadraticCurveTo(rg.hip.x + sway * 0.5, rg.hip.y + 28, (rg.kB.x + rg.hip.x) / 2 - 13 + sway, rg.hip.y + 24);
    g.quadraticCurveTo(rg.hip.x - 18 + sway * 0.4, rg.hip.y + 9, rg.hip.x - 11, rg.hip.y - 7); inked(g, sk, 1.5);
    g.strokeStyle = shade(dark, 0.5); g.lineWidth = 0.9; g.globalAlpha = 0.7;
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(rg.hip.x + i * 4, rg.hip.y - 5); g.quadraticCurveTo(rg.hip.x + i * 5.6 + sway * 0.3, rg.hip.y + 10, rg.hip.x + i * 7 + sway, rg.hip.y + 23); g.stroke(); }
    g.globalAlpha = 1;
    // ----- scarf (behind torso)
    if (f.scarfCol) { scarfStep(f, rg, dt); drawScarf(g, f, f.scarfCol); }
    // ----- scabbard
    if (f.weapon === 'katana' || f.weapon === 'odachi') {
      g.save(); g.translate(rg.hip.x - 3, rg.hip.y - 8); g.rotate(-0.15);
      g.beginPath(); g.rect(-30, -2.6, 34, 5.2); inked(g, '#1b140f', 1.2);
      g.fillStyle = '#3a2c20'; g.fillRect(-30, -2.6, 34, 1.5); g.fillStyle = '#b3282d'; g.fillRect(-4, -3, 3.4, 6); g.fillStyle = '#c9a24a'; g.fillRect(-31, -2.8, 2.6, 5.6);
      g.restore();
    }
    // ----- torso
    const tg = g.createLinearGradient(rg.sh.x - 11, 0, rg.sh.x + 11, 0); tg.addColorStop(0, shade(cloth0, 0.4)); tg.addColorStop(0.55, cloth0); tg.addColorStop(1, lite(cloth0, 0.12));
    g.beginPath();
    g.moveTo(rg.sh.x - 10, rg.sh.y + 2); g.quadraticCurveTo(rg.sh.x - 4, rg.sh.y - 5, rg.sh.x + 3, rg.sh.y - 4.5); g.quadraticCurveTo(rg.sh.x + 10, rg.sh.y - 3, rg.sh.x + 10.5, rg.sh.y + 3);
    g.quadraticCurveTo(rg.hip.x + 14, (rg.sh.y + rg.hip.y) / 2 + 2, rg.hip.x + 11.5, rg.hip.y - 5);
    g.lineTo(rg.hip.x - 11.5, rg.hip.y - 5); g.quadraticCurveTo(rg.hip.x - 13, (rg.sh.y + rg.hip.y) / 2, rg.sh.x - 10, rg.sh.y + 2); inked(g, tg, 1.6);
    g.strokeStyle = shade(cloth0, 0.5); g.lineWidth = 0.9; g.globalAlpha = 0.55;
    g.beginPath(); g.moveTo(rg.sh.x - 3, rg.sh.y + 8); g.quadraticCurveTo(rg.sh.x - 7, (rg.sh.y + rg.hip.y) / 2, rg.hip.x - 7, rg.hip.y - 9); g.stroke();
    g.beginPath(); g.moveTo(rg.sh.x + 6, rg.sh.y + 10); g.quadraticCurveTo(rg.sh.x + 8, (rg.sh.y + rg.hip.y) / 2, rg.hip.x + 8, rg.hip.y - 10); g.stroke(); g.globalAlpha = 1;
    if (pal.armor) {
      const ag = g.createLinearGradient(rg.sh.x - 9, 0, rg.sh.x + 9, 0); ag.addColorStop(0, shade(pal.armor, 0.38)); ag.addColorStop(0.6, pal.armor); ag.addColorStop(1, lite(pal.armor, 0.24));
      g.beginPath(); g.moveTo(rg.sh.x - 9, rg.sh.y + 4); g.quadraticCurveTo(rg.sh.x, rg.sh.y, rg.sh.x + 9, rg.sh.y + 2); g.lineTo(rg.hip.x + 10, rg.hip.y - 10); g.lineTo(rg.hip.x - 10, rg.hip.y - 9); inked(g, ag, 1.4);
      g.strokeStyle = pal.trim || '#d4a53a'; g.lineWidth = 1.2;
      for (let i = 1; i < 5; i++) { const k = i / 5; g.beginPath(); g.moveTo(rg.sh.x - 9 + (rg.hip.x - rg.sh.x - 1) * k, rg.sh.y + 4 + (rg.hip.y - 10 - rg.sh.y - 4) * k); g.lineTo(rg.sh.x + 9 + (rg.hip.x - rg.sh.x + 1) * k, rg.sh.y + 2 + (rg.hip.y - 10 - rg.sh.y - 2) * k); g.stroke(); }
      g.fillStyle = pal.trim || '#d4a53a'; g.beginPath(); g.arc(rg.sh.x + 1, rg.sh.y + 12, 1.9, 0, 7); g.fill();
    } else {
      g.fillStyle = '#efe9da'; g.beginPath(); g.moveTo(rg.sh.x - 5.5, rg.sh.y - 3); g.lineTo(rg.sh.x + 6, rg.sh.y - 3.6); g.lineTo(rg.sh.x + 1, rg.sh.y + 12); g.closePath(); g.fill();
      g.strokeStyle = pal.trim || '#ffffff'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(rg.sh.x + 6, rg.sh.y - 3.6); g.lineTo(rg.sh.x + 1, rg.sh.y + 13); g.moveTo(rg.sh.x - 5.5, rg.sh.y - 3); g.lineTo(rg.sh.x + 1, rg.sh.y + 13); g.stroke();
    }
    // obi + tails
    g.beginPath(); g.moveTo(rg.hip.x - 11.5, rg.hip.y - 12); g.lineTo(rg.hip.x + 11.5, rg.hip.y - 12.6); g.lineTo(rg.hip.x + 11.5, rg.hip.y - 4.6); g.lineTo(rg.hip.x - 11.5, rg.hip.y - 4); g.closePath(); inked(g, pal.sash, 1.3);
    g.fillStyle = lite(pal.sash, 0.2); g.fillRect(rg.hip.x - 11, rg.hip.y - 11.6, 22, 1.2);
    g.beginPath(); g.moveTo(rg.hip.x - 8, rg.hip.y - 6); g.quadraticCurveTo(rg.hip.x - 14 + sway, rg.hip.y + 3, rg.hip.x - 15 + sway * 1.3, rg.hip.y + 14); g.lineTo(rg.hip.x - 9.5 + sway, rg.hip.y + 14); g.quadraticCurveTo(rg.hip.x - 7, rg.hip.y + 3, rg.hip.x - 4, rg.hip.y - 6); inked(g, pal.sash, 1.2);
    // ----- neck + head
    g.beginPath(); capsuleP(g, { x: rg.sh.x, y: rg.sh.y - 1 }, rg.head, 4.4, 4); inked(g, shade(skinC, 0.14), 1.3);
    drawHead(g, f, rg, null);
    if (pal.pauldron) {
      g.beginPath(); g.ellipse(rg.sh.x + 1, rg.sh.y + 2, 11, 7, -0.2, 0, 7); inked(g, pal.pauldron, 1.4);
      g.strokeStyle = pal.trim || '#d4a53a'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(rg.sh.x + 1, rg.sh.y + 6, 10, 5.4, -0.2, 0, Math.PI); g.stroke();
    }
    // ----- front arm
    limbShape(g, rg.sh, rg.eF, 7.4, 6.4, cloth0, lx);
    if (!pal.pauldron) { g.beginPath(); g.arc(rg.sh.x + 0.5, rg.sh.y + 1.5, 7, 0, 7); inked(g, cloth0, 1.4); }
    limbShape(g, rg.eF, rg.hF, 4.2, 3.4, skinC, lx);
    if (pal.bracer) limbShape(g, { x: (rg.eF.x + rg.hF.x) / 2, y: (rg.eF.y + rg.hF.y) / 2 }, rg.hF, 4.6, 4, pal.bracer, lx);
    sleeveFlap(rg.eF, cloth0, 2);
    g.beginPath(); g.moveTo(rg.eF.x - 6.5, rg.eF.y - 1); g.quadraticCurveTo(rg.eF.x - 8 + sway * 0.3, rg.eF.y + 8, rg.eF.x - 6 + sway * 0.6, rg.eF.y + 17); g.lineTo(rg.eF.x - 1, rg.eF.y + 16); g.lineTo(rg.eF.x - 1, rg.eF.y - 1); g.closePath(); g.fillStyle = shade(cloth0, 0.3); g.globalAlpha = 0.6; g.fill(); g.globalAlpha = 1;
    handShape(rg.hF, skinC, 1);
    // ----- weapon
    if (f.weapon && !f.hideWeapon) drawWeapon(g, f, rg, t);
    g.restore();
  }

  return { P, POSE, STYLES, mix, ease, easeOut, attackPose, runPose, solve, draw, WLEN };
})();
