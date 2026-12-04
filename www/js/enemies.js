/* Samurai Shadow: painted regular enemies as multi-pose puppets. Frames are cut from the enemy art sheet; each enemy type has an idle / walk /
   wind-up / strike / recover / hurt pose set. Reads only enemy state (st, phase, stT, atk, vx, hurtT, dead, deadT, face, animT). Never touches hitboxes. */
const EnemyArt = (() => {
  const M = typeof EnemyManifest !== 'undefined' ? EnemyManifest : null;
  let img = null, ready = false;
  // h: on-screen height (logical px) of the first idle pose at def scale; face: direction the paintings look
  const CONF = {
    ashigaru: { h: 128, face: 1, idle: [56, 57, 58, 57], walk: [58, 82, 58, 56], w: [57], a: [37], f: [58], hurt: 56 },
    ronin: { h: 130, face: 1, idle: [4, 6, 7, 8], walk: [40, 41, 42, 43], w: [44], a: [39], f: [44, 8], hurt: 12 },
    archer: { h: 122, face: 1, idle: [36, 33, 38, 33], walk: [34, 35, 34, 36], w: [33], a: [3], f: [36], hurt: 38 },
    oni: { h: 176, face: 1, idle: [83, 84, 80, 84], walk: [83, 84, 83, 80], w: [60], a: [61], f: [59, 83], hurt: 80 },
    ninja: { h: 104, face: 1, idle: [28, 29, 30, 29], walk: [23, 24, 52, 24], w: [31, 16], a: [45, 46], f: [47, 28], hurt: 26 }
  };
  const sstep = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const BASE = {};
  function init() {
    if (!M) return;
    img = new Image(); img.onload = () => { ready = true; for (const k in CONF) { const f = M.frames['e' + CONF[k].idle[0]]; BASE[k] = f ? f.hh : 1; } };
    img.onerror = () => console.warn('[EnemyArt] atlas failed - rig used'); img.src = M.atlas;
  }
  const active = e => ready && M && e && !e.boss && CONF[e.type] && (typeof UI === 'undefined' || UI.state.charArt !== false);
  function samp(seq, u, cyc) {
    const n = seq.length; if (n === 1) return { a: seq[0], b: seq[0], m: 0 };
    const pos = cyc ? ((u % 1) + 1) % 1 * n : clamp(u, 0, 0.9999) * n; let i = Math.floor(pos); if (i > n - 1) i = n - 1;
    const nx = cyc ? (i + 1) % n : Math.min(n - 1, i + 1), fr = pos - i;
    return { a: seq[i], b: seq[nx], m: nx === i ? 0 : sstep((fr - 0.4) / 0.6) };
  }
  function pick(e, C) {
    const T = e.stT || 0, a = e.atk;
    if (e.dead) return { a: C.hurt, m: 0 };
    if (e.st === 'attack' && a) {
      if (e.phase === 'w') return Object.assign({ k: 'w' }, samp(C.w, T / Math.max(0.05, a.w), false));
      if (e.phase === 'a') return Object.assign({ k: 'a' }, samp(C.a, T / Math.max(0.05, a.a), false));
      return Object.assign({ k: 'f' }, samp(C.f, T / Math.max(0.05, a.f), false));
    }
    if (e.st === 'hurt' || e.st === 'stun') return { k: 'h', a: C.hurt, m: 0 };
    if (Math.abs(e.vx || 0) > 22) return Object.assign({ k: 'walk' }, samp(C.walk, (((e.runPh || 0) / 6.283) % 1 + 1) % 1, true));
    return Object.assign({ k: 'idle' }, samp(C.idle, ((e.animT || 0) * 0.55) % 1, true));
  }
  function blit(g, name, k, alpha, add) {
    const F = M.frames['e' + name]; if (!F) return;
    g.globalAlpha = alpha; if (add) g.globalCompositeOperation = 'lighter';
    g.drawImage(img, F.x, F.y, F.w, F.h, -F.px * k, -F.py * k, F.w * k, F.h * k);
    if (add) g.globalCompositeOperation = 'source-over';
  }
  function draw(g, e, dt) {
    const C = CONF[e.type]; if (!C) return false;
    const sc = (e.scale / (e.def ? e.def.scale : e.scale)), k = C.h * sc / (BASE[e.type] || 1);
    const face = e.face || 1, t = e.animT || 0, p = pick(e, C);
    let rot = 0, ox = 0, oy = 0, sx = 1, sy = 1;
    const b = Math.sin(t * 2.2); sy += 0.012 * b; sx -= 0.006 * b;
    if (p.k === 'walk') { oy -= Math.abs(Math.sin(e.runPh || 0)) * 3; rot += face * 0.03; }
    const a = e.atk;
    if (e.st === 'attack' && a) {
      const T = e.stT || 0;
      if (e.phase === 'w') { const u = sstep(T / Math.max(0.05, a.w)); ox -= face * 8 * u; rot -= face * 0.08 * u; }
      else if (e.phase === 'a') { ox += face * 14; rot += face * 0.1; sx *= 1.05; }
      else { const u = 1 - sstep(T / Math.max(0.05, a.f)); ox += face * 6 * u; rot += face * 0.05 * u; }
    } else if (e.st === 'hurt' || e.st === 'stun') { ox -= face * 8; rot -= face * 0.08; }
    const al = e.alpha === undefined ? 1 : e.alpha;
    if (e.dead) { const u = sstep((e.deadT || 0) / 0.6); rot = -face * 1.5 * u; sy *= 1 - 0.15 * u; }
    g.save(); g.translate(e.x + ox, e.y + oy); g.rotate(rot); g.scale(sx * (e.sx || 1), sy * (e.sy || 1));
    if (face !== C.face) g.scale(-1, 1);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    blit(g, p.a, k, al); if (p.b && p.m > 0.01) blit(g, p.b, k, al * p.m);
    if (e.flash > 0) { blit(g, p.a, k, Math.min(0.7, e.flash * 3) * al, true); }
    g.restore();
    return true;
  }
  return { init, active, draw, get ready() { return ready; } };
})();
