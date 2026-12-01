'use strict';
/* Procedural fighter rig: 2-bone IK limbs, pose library, katana/spear/bow/club weapons.
   Angles are measured from "straight down", positive towards the facing direction.
   Local space: origin at the feet, +x forward, y down. */
const Rig = (() => {
  const TH = 24, SH = 25, UA = 17, FA = 17, TOR = 34, HR = 10;
  const LEG = TH + SH, ARM = UA + FA;
  const DEF = { lean: 0, ht: 0, lfa: 0.35, lfr: 0.96, lba: -0.45, lbr: 0.92, afa: 1.05, afr: 0.75, aba: 0.8, abr: 0.55, sw: 2.1, two: 1, th: 0 };
  const KEYS = Object.keys(DEF);
  const P = o => Object.assign({}, DEF, o);
  const mix = (a, b, t) => { const r = {}; for (const k of KEYS) r[k] = a[k] + (b[k] - a[k]) * t; return r; };
  const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const easeOut = t => 1 - (1 - t) * (1 - t);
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
  function runPose(ph, lean, bow) {
    const s = Math.sin(ph), c = Math.cos(ph);
    return P({
      lean: lean, lfa: 0.95 * s, lfr: 0.92 - 0.3 * Math.max(0, c), lba: -0.95 * s, lbr: 0.92 - 0.3 * Math.max(0, -c),
      afa: bow ? 1.2 + 0.2 * s : -0.15 + 0.35 * s, afr: 0.8, aba: 0.2 - 0.95 * s, abr: 0.85, sw: bow ? 1.57 : -1.75 + 0.15 * s, two: 0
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
    const hipY = grounded ? -Math.max(dyF, dyB) : -LEG * 0.86;
    const hip = { x: 0, y: hipY };
    const footF = { x: 3 + fF * Math.sin(p.lfa), y: hipY + dyF };
    const footB = { x: -3 + fB * Math.sin(p.lba), y: hipY + dyB };
    const kF = ik(hip.x + 3, hip.y, footF.x, footF.y, TH, SH, -1);
    const kB = ik(hip.x - 3, hip.y, footB.x, footB.y, TH, SH, -1);
    const sh = { x: hip.x + Math.sin(p.lean) * TOR, y: hip.y - Math.cos(p.lean) * TOR };
    const head = { x: sh.x + Math.sin(p.lean + p.ht) * (HR + 5), y: sh.y - Math.cos(p.lean + p.ht) * (HR + 5) };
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
  function limb(g, a, b, w, col, rim, lx) {
    g.lineCap = 'round'; g.strokeStyle = col; g.lineWidth = w;
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    if (rim) {
      g.strokeStyle = rim; g.lineWidth = Math.max(0.8, w * 0.22);
      g.beginPath(); g.moveTo(a.x + lx * w * 0.3, a.y - w * 0.05); g.lineTo(b.x + lx * w * 0.3, b.y - w * 0.05); g.stroke();
    }
  }
  const shade = (c, t) => Art.mixc(c, '#000000', t);

  function drawHead(g, f, rg, rim) {
    const pal = f.pal, hx = rg.head.x, hy = rg.head.y, ht = f.pose.lean + f.pose.ht;
    g.save(); g.translate(hx, hy); g.rotate(ht * 0.6);
    const type = f.head;
    const face = () => { g.fillStyle = pal.skin; g.beginPath(); g.arc(0, 0, HR, 0, 7); g.fill(); };
    if (type === 'topknot') {
      face();
      g.fillStyle = pal.hair; g.beginPath(); g.arc(0, -0.5, HR + 0.6, Math.PI * 1.0, Math.PI * 2.08); g.fill();
      g.beginPath(); g.ellipse(-3, -HR - 3.2, 3.4, 4.4, -0.3, 0, 7); g.fill();
      g.strokeStyle = pal.scarf; g.lineWidth = 2.6; g.beginPath(); g.moveTo(-HR + 0.5, -2.2); g.lineTo(HR - 0.5, -3.4); g.stroke();
      g.fillStyle = pal.eye || '#1a1410'; g.fillRect(4, 0.4, 3.6, 1.5);
      if (rim) { g.strokeStyle = rim; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, HR - 0.5, -0.9, 0.9); g.stroke(); }
    } else if (type === 'kasa') {
      face();
      g.fillStyle = pal.hat; g.beginPath(); g.moveTo(-23, -1); g.quadraticCurveTo(-8, -4, 0, -HR - 13); g.quadraticCurveTo(8, -4, 23, -1); g.quadraticCurveTo(0, 5, -23, -1); g.fill();
      g.strokeStyle = shade(pal.hat, 0.35); g.lineWidth = 0.8;
      for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 3.2, -HR - 9 + Math.abs(i) * 2.2); g.lineTo(i * 7, -0.5); g.stroke(); }
      g.fillStyle = shade(pal.hat, 0.6); g.fillRect(-HR * 0.9, 0.5, HR * 2, 2.2);
      g.fillStyle = pal.eye || '#1a1410'; g.fillRect(3.5, 3, 3.4, 1.3);
    } else if (type === 'jingasa') {
      face();
      g.fillStyle = pal.hat; g.beginPath(); g.ellipse(0, -3, 17, 11, 0, Math.PI, 0); g.fill();
      g.beginPath(); g.ellipse(0, -2.5, 20, 3.2, 0, 0, 7); g.fill();
      g.fillStyle = pal.hat2; g.beginPath(); g.arc(1, -8, 3.2, 0, 7); g.fill();
      g.fillStyle = pal.eye || '#1a1410'; g.fillRect(4, 2.2, 3.4, 1.4);
      g.fillStyle = pal.armor; g.fillRect(-9, 4, 18, 5);
    } else if (type === 'hood') {
      g.fillStyle = pal.hat; g.beginPath(); g.arc(0, 0, HR + 1.2, 0, 7); g.fill();
      g.beginPath(); g.moveTo(-HR, -3); g.quadraticCurveTo(-HR - 12, -5, -HR - 17, 4); g.quadraticCurveTo(-HR - 8, 0, -HR + 2, 5); g.fill();
      g.fillStyle = pal.skin; g.fillRect(1, -3.6, HR - 1, 4.4);
      g.fillStyle = pal.eye || '#ff3b3b'; g.fillRect(4.5, -2.3, 4, 1.7);
      if (rim) { g.strokeStyle = rim; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, HR + 0.3, -0.9, 0.9); g.stroke(); }
    } else if (type === 'kabuto') {
      face();
      g.fillStyle = pal.hat2; g.beginPath(); g.moveTo(-HR - 2, 2); g.lineTo(HR + 1, 2); g.lineTo(HR - 1, HR); g.lineTo(-HR + 3, HR); g.fill(); // menpo
      g.fillStyle = pal.hat; g.beginPath(); g.arc(0, -1, HR + 2, Math.PI, 2 * Math.PI); g.fill();
      g.beginPath(); g.moveTo(-HR - 3, -2); g.lineTo(-HR - 9, 9); g.lineTo(-HR + 2, 5); g.fill(); // neck guard
      g.fillStyle = pal.crest || '#e8c14a';
      g.beginPath(); g.moveTo(-1, -HR - 1); g.quadraticCurveTo(-12, -HR - 12, -18, -HR - 22); g.quadraticCurveTo(-8, -HR - 10, 1, -HR + 1); g.fill();
      g.beginPath(); g.moveTo(3, -HR - 1); g.quadraticCurveTo(14, -HR - 12, 21, -HR - 20); g.quadraticCurveTo(10, -HR - 9, 1, -HR + 1); g.fill();
      g.fillStyle = pal.eye || '#ffd24a'; g.fillRect(3.5, -0.5, 4.5, 1.6);
    } else if (type === 'oni') {
      g.fillStyle = pal.skin; g.beginPath(); g.arc(0, 0, HR + 1, 0, 7); g.fill();
      g.fillStyle = pal.hair; g.beginPath(); g.moveTo(-HR - 2, 0);
      for (let i = 0; i < 6; i++) g.lineTo(-HR + i * 4, -HR - 4 - (i % 2) * 5);
      g.lineTo(HR + 1, -2); g.lineTo(0, -3); g.fill();
      g.fillStyle = '#f2e8cf';
      g.beginPath(); g.moveTo(-2, -HR); g.quadraticCurveTo(-5, -HR - 8, -2, -HR - 15); g.quadraticCurveTo(0, -HR - 7, 2, -HR + 1); g.fill();
      g.beginPath(); g.moveTo(4, -HR + 1); g.quadraticCurveTo(8, -HR - 7, 12, -HR - 13); g.quadraticCurveTo(10, -HR - 5, 8, -HR + 3); g.fill();
      g.fillStyle = '#ffe14a'; g.fillRect(2.5, -1.5, 4, 1.8);
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(3, 5); g.lineTo(4.4, 8.6); g.lineTo(5.8, 5); g.fill();
      g.beginPath(); g.moveTo(-1, 5); g.lineTo(0.4, 8.2); g.lineTo(1.8, 5); g.fill();
    }
    g.restore();
  }

  function drawWeapon(g, f, rg, t) {
    const p = f.pose, type = f.weapon;
    g.save(); g.translate(rg.hF.x, rg.hF.y); g.rotate(Math.PI / 2 - p.sw);
    const tele = f.tele || 0, tc = f.teleCol || '#ff3b3b';
    if (type === 'katana' || type === 'odachi') {
      const L = type === 'odachi' ? 76 : 50, bw = type === 'odachi' ? 3.6 : 3;
      g.fillStyle = '#17120f'; g.fillRect(-11, -2, 11, 4);
      g.fillStyle = '#c9a24a'; g.beginPath(); g.ellipse(0.5, 0, 1.6, 4.6, 0, 0, 7); g.fill();
      const gr = g.createLinearGradient(0, -bw, 0, bw); gr.addColorStop(0, '#f6fbff'); gr.addColorStop(0.5, '#b8c6d6'); gr.addColorStop(1, '#7c8a9c');
      g.fillStyle = gr; g.beginPath(); g.moveTo(2, -bw * 0.7); g.quadraticCurveTo(L * 0.6, -bw - 1.5, L, -1); g.lineTo(L - 3, bw * 0.55); g.quadraticCurveTo(L * 0.55, bw - 0.5, 2, bw * 0.7); g.fill();
      if (f.shine) { g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 1; g.beginPath(); g.moveTo(8, 0); g.lineTo(L - 6, -0.5); g.stroke(); g.restore(); }
      if (tele > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = Art.rgba(tc, 0.85 * tele); g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(4, 0); g.lineTo(L, 0); g.stroke(); g.restore(); }
    } else if (type === 'spear') {
      g.strokeStyle = '#6b4a2b'; g.lineWidth = 3.4; g.lineCap = 'butt'; g.beginPath(); g.moveTo(-30, 0); g.lineTo(62, 0); g.stroke();
      g.fillStyle = '#d7dee6'; g.beginPath(); g.moveTo(60, -3.4); g.lineTo(84, 0); g.lineTo(60, 3.4); g.fill();
      g.fillStyle = '#b3282d'; g.beginPath(); g.moveTo(56, 0); g.quadraticCurveTo(52, 9, 46, 12); g.quadraticCurveTo(52, 4, 58, 1); g.fill();
      if (tele > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = Art.rgba(tc, 0.85 * tele); g.lineWidth = 6; g.beginPath(); g.moveTo(58, 0); g.lineTo(84, 0); g.stroke(); g.restore(); }
    } else if (type === 'kanabo') {
      g.fillStyle = '#2a2530'; g.beginPath(); g.moveTo(-8, -2.4); g.lineTo(30, -3); g.lineTo(68, -8); g.lineTo(72, 0); g.lineTo(68, 8); g.lineTo(30, 3); g.lineTo(-8, 2.4); g.fill();
      g.fillStyle = '#7a7385';
      for (let i = 0; i < 7; i++) { const x = 34 + i * 5; g.beginPath(); g.arc(x, -((x - 30) / 5 + 2) * 0.9 - 1, 1.5, 0, 7); g.arc(x + 2, ((x - 30) / 5 + 2) * 0.9, 1.5, 0, 7); g.fill(); }
      if (tele > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = Art.rgba(tc, 0.8 * tele); g.lineWidth = 8; g.beginPath(); g.moveTo(34, 0); g.lineTo(70, 0); g.stroke(); g.restore(); }
    } else if (type === 'kunai') {
      g.fillStyle = '#c9ced6'; g.beginPath(); g.moveTo(0, -2); g.lineTo(18, 0); g.lineTo(0, 2); g.fill();
      g.strokeStyle = '#17120f'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-6, 0); g.lineTo(0, 0); g.stroke();
      g.strokeStyle = '#8a8f99'; g.lineWidth = 1; g.beginPath(); g.arc(-8, 0, 2.6, 0, 7); g.stroke();
      if (tele > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = Art.rgba(tc, 0.9 * tele); g.lineWidth = 5; g.beginPath(); g.moveTo(2, 0); g.lineTo(18, 0); g.stroke(); g.restore(); }
    } else if (type === 'bow') {
      g.rotate(0);
      g.strokeStyle = '#4a3320'; g.lineWidth = 3; g.lineCap = 'round';
      const pull = f.draw || 0;
      g.beginPath(); g.moveTo(-6, -32); g.quadraticCurveTo(10, 0, -6, 32); g.stroke();
      g.strokeStyle = 'rgba(235,225,200,0.9)'; g.lineWidth = 0.9;
      g.beginPath(); g.moveTo(-6, -32); g.lineTo(-6 - pull * 14, 0); g.lineTo(-6, 32); g.stroke();
      if (f.nocked) {
        g.strokeStyle = '#7a5a3a'; g.lineWidth = 1.7; g.beginPath(); g.moveTo(-6 - pull * 14, 0); g.lineTo(40, 0); g.stroke();
        g.fillStyle = '#d7dee6'; g.beginPath(); g.moveTo(40, -2.4); g.lineTo(48, 0); g.lineTo(40, 2.4); g.fill();
      }
      if (tele > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = Art.rgba(tc, 0.7 * tele); g.lineWidth = 5; g.beginPath(); g.moveTo(30, 0); g.lineTo(48, 0); g.stroke(); g.restore(); }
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

  // Draw one fighter. Caller sets up nothing: this applies the world transform itself.
  function draw(g, f, dt, rimCol, ambCol) {
    const pal = f.pal, pose = f.pose;
    const wlen = f.weapon === 'bow' ? 0 : WLEN[f.weapon] || 50;
    const rg = solve(pose, f.onGround !== false, wlen);
    f.rg = rg;
    g.save();
    g.translate(f.x, f.y);
    g.scale(f.face * f.scale, f.scale);
    if (f.rot) g.rotate(f.rot);
    if (f.alpha !== undefined && f.alpha < 1) g.globalAlpha = Math.max(0, f.alpha);
    const rim = rimCol ? Art.rgba(rimCol, 0.5) : null, lx = 1; // light from the right in world space
    const lxl = f.face; // local-space light direction
    const dark = pal.pants, darkB = shade(pal.pants, 0.35);

    // back arm
    limb(g, rg.sh, rg.eB, 7.4, shade(pal.cloth, 0.38), null, lxl);
    limb(g, rg.eB, rg.hB, 6, shade(pal.cloth, 0.38), null, lxl);
    g.fillStyle = shade(pal.skin, 0.2); g.beginPath(); g.arc(rg.hB.x, rg.hB.y, 3, 0, 7); g.fill();
    // back leg
    limb(g, rg.hip, rg.kB, 12.5, darkB, null, lxl);
    limb(g, rg.kB, rg.fB, 9.5, darkB, null, lxl);
    g.fillStyle = shade(pal.footwear || '#2a2018', 0.25); g.beginPath(); g.ellipse(rg.fB.x + 3, rg.fB.y - 1, 7, 3.2, 0, 0, 7); g.fill();
    // front leg
    limb(g, rg.hip, rg.kF, 13, dark, rim, lxl);
    limb(g, rg.kF, rg.fF, 10, dark, rim, lxl);
    g.fillStyle = pal.footwear || '#2a2018'; g.beginPath(); g.ellipse(rg.fF.x + 3, rg.fF.y - 1, 7.4, 3.4, 0, 0, 7); g.fill();
    // hakama skirt
    g.fillStyle = dark; g.beginPath();
    g.moveTo(rg.hip.x - 9, rg.hip.y - 4); g.lineTo(rg.hip.x + 10, rg.hip.y - 4);
    g.lineTo((rg.kF.x + rg.hip.x) / 2 + 12, rg.hip.y + 16); g.lineTo((rg.kB.x + rg.hip.x) / 2 - 12, rg.hip.y + 16); g.closePath(); g.fill();
    // scarf (behind torso)
    if (f.scarfCol) { scarfStep(f, rg, dt); drawScarf(g, f, f.scarfCol); }
    // scabbard
    g.save(); g.translate(rg.hip.x - 3, rg.hip.y - 6); g.rotate(-0.15 + (f.weapon === 'katana' || f.weapon === 'odachi' ? 0 : 0.2));
    if (f.weapon === 'katana' || f.weapon === 'odachi') { g.fillStyle = '#1b1612'; g.fillRect(-26, -1.8, 30, 3.6); g.fillStyle = '#b3282d'; g.fillRect(-3, -2.4, 3, 4.8); }
    g.restore();
    // torso
    const tg = g.createLinearGradient(rg.sh.x, rg.sh.y, rg.hip.x, rg.hip.y);
    tg.addColorStop(0, pal.cloth); tg.addColorStop(1, shade(pal.cloth, 0.3));
    g.fillStyle = tg; g.beginPath();
    g.moveTo(rg.sh.x - 8, rg.sh.y + 1); g.lineTo(rg.sh.x + 7, rg.sh.y - 1);
    g.lineTo(rg.hip.x + 9, rg.hip.y - 5); g.lineTo(rg.hip.x - 9, rg.hip.y - 4); g.closePath(); g.fill();
    if (rim) { g.strokeStyle = rim; g.lineWidth = 1.2; g.beginPath(); g.moveTo(rg.sh.x + 7, rg.sh.y - 1); g.lineTo(rg.hip.x + 9, rg.hip.y - 5); g.stroke(); }
    if (pal.armor) {
      g.fillStyle = pal.armor; g.beginPath();
      g.moveTo(rg.sh.x - 7, rg.sh.y + 4); g.lineTo(rg.sh.x + 7, rg.sh.y + 2); g.lineTo(rg.hip.x + 8, rg.hip.y - 9); g.lineTo(rg.hip.x - 8, rg.hip.y - 8); g.closePath(); g.fill();
      g.strokeStyle = pal.trim || '#d4a53a'; g.lineWidth = 1.1;
      for (let i = 1; i < 4; i++) { const k = i / 4; g.beginPath(); g.moveTo(rg.sh.x - 7 + (rg.hip.x - rg.sh.x) * k, rg.sh.y + 4 + (rg.hip.y - 9 - rg.sh.y - 4) * k); g.lineTo(rg.sh.x + 7 + (rg.hip.x + 1 - rg.sh.x - 7) * k, rg.sh.y + 2 + (rg.hip.y - 9 - rg.sh.y - 2) * k); g.stroke(); }
    } else {
      g.strokeStyle = pal.trim || '#ffffff'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(rg.sh.x + 1, rg.sh.y - 1); g.lineTo(rg.sh.x + 7, rg.sh.y + 12); g.moveTo(rg.sh.x + 1, rg.sh.y - 1); g.lineTo(rg.sh.x - 4, rg.sh.y + 12); g.stroke();
    }
    // obi
    g.strokeStyle = pal.sash; g.lineWidth = 6; g.lineCap = 'butt'; g.beginPath(); g.moveTo(rg.hip.x - 9, rg.hip.y - 7); g.lineTo(rg.hip.x + 9, rg.hip.y - 8); g.stroke();
    // neck + head
    g.strokeStyle = pal.skin; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(rg.sh.x, rg.sh.y); g.lineTo(rg.head.x, rg.head.y); g.stroke();
    drawHead(g, f, rg, rim);
    if (pal.pauldron) {
      g.fillStyle = pal.pauldron; g.beginPath(); g.ellipse(rg.sh.x + 1, rg.sh.y + 2, 9, 6, -0.2, 0, 7); g.fill();
      g.strokeStyle = pal.trim || '#d4a53a'; g.lineWidth = 1; g.stroke();
    }
    // front arm
    limb(g, rg.sh, rg.eF, 8, pal.cloth, rim, lxl);
    limb(g, rg.eF, rg.hF, 6.4, pal.cloth, rim, lxl);
    if (pal.bracer) { limb(g, { x: (rg.eF.x + rg.hF.x) / 2, y: (rg.eF.y + rg.hF.y) / 2 }, rg.hF, 7, pal.bracer, null, lxl); }
    g.fillStyle = pal.skin; g.beginPath(); g.arc(rg.hF.x, rg.hF.y, 3.2, 0, 7); g.fill();
    // weapon
    if (f.weapon && !f.hideWeapon) drawWeapon(g, f, rg, f.animT || 0);
    g.restore();
  }

  return { P, POSE, STYLES, mix, ease, easeOut, attackPose, runPose, solve, draw, WLEN };
})();
