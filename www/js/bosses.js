/* Samurai Shadow: painted boss art, animated as a puppet (squash/stretch, lean, lunge) driven by the boss state machine.
   Reads only: st, phase, stT, atk{w,a,f}, vx, hurtT, dead, deadT, tele, face, animT, runPh, scale. Hitboxes never depend on it. */
const Bosses = (() => {
  const M = typeof BossManifest !== 'undefined' ? BossManifest : null;
  let img = null, ready = false;
  const H = { ronin: 158, oni: 232, ninja: 140, shogun: 188 };   // on-screen height in logical px at e.scale = def scale
  const BASE = { ronin: 1.26, oni: 1.9, ninja: 1.14, shogun: 1.45 };
  const FACE = { ronin: 1, oni: 1, ninja: 1, shogun: -1 };        // direction the painting looks (sword side)
  const sstep = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  function init() {
    if (!M) return;
    img = new Image(); img.onload = () => { ready = true; }; img.onerror = () => console.warn('[Bosses] atlas failed - rig used'); img.src = M.atlas;
  }
  const active = e => ready && M && e && e.boss && M.items[e.type] && (typeof UI === 'undefined' || UI.S.charArt !== false);
  function draw(g, e, dt) {
    const s = M.items[e.type]; if (!s) return false;
    const hh = H[e.type] * (e.scale / (BASE[e.type] || e.scale)), ww = s.w / s.h * hh, fy = (s.foot + 1) / s.h * hh;
    const t = (e.animT || 0), face = e.face || 1;
    let rot = 0, ox = 0, oy = 0, sx = 1, sy = 1;
    const idleB = Math.sin(t * 2.1);
    sy += 0.014 * idleB; sx -= 0.007 * idleB; rot += 0.012 * Math.sin(t * 1.1);
    const moving = Math.abs(e.vx || 0) > 25 && e.st !== 'attack' && !e.dead;
    if (moving) { const w = Math.abs(Math.sin((e.runPh || 0))); oy -= w * 5; rot += face * 0.045; sy += 0.02 * w; }
    const a = e.atk;
    if (e.st === 'attack' && a) {
      const wD = a.w, aD = a.a, fD = a.f, T = e.stT || 0;
      if (e.phase === 'w') { const k = sstep(T / Math.max(0.05, wD)); rot += -face * 0.16 * k; ox -= face * 12 * k; sy *= 1 - 0.05 * k; sx *= 1 + 0.03 * k; if (a.style === 'overhead' || a.kind === 'smash') { oy -= 14 * k; sy *= 1 + 0.05 * k; } }
      else if (e.phase === 'a') { const k = sstep(T / Math.max(0.05, aD)); rot += face * (0.22 - 0.04 * k); ox += face * 20 * (1 - 0.3 * k); sx *= 1.07; sy *= 0.97; if (a.style === 'overhead' || a.kind === 'smash') { oy += 6; sy *= 0.93; sx *= 1.08; } }
      else if (e.phase === 'f') { const k = 1 - sstep(T / Math.max(0.05, fD)); rot += face * 0.12 * k; ox += face * 10 * k; }
    } else if (e.st === 'hurt' || e.st === 'stun') { rot -= face * 0.1; ox -= face * 10; sy *= 0.97; }
    else if (e.st === 'cast') { const p = Math.sin((e.stT || 0) * 8); sy *= 1.05 + 0.02 * p; oy -= 8; }
    let alpha = e.alpha === undefined ? 1 : e.alpha;
    if (e.dead) { const k = sstep((e.deadT || 0) / 0.7); rot = -face * 1.45 * k; sy *= 1 - 0.1 * k; oy += 0; }
    g.save();
    g.translate(e.x + ox, e.y + oy); g.rotate(rot * 1); g.scale(sx * (e.sx || 1), sy * (e.sy || 1));
    g.globalAlpha = alpha;
    const flip = face !== FACE[e.type];
    if (flip) g.scale(-1, 1);
    const sm = g.imageSmoothingEnabled, q = g.imageSmoothingQuality; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(img, s.x, s.y, s.w, s.h, -ww / 2, -fy, ww, hh);
    // white hit flash (additive, masked by the sprite itself)
    if (e.flash > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(0.8, e.flash * 3) * alpha; g.drawImage(img, s.x, s.y, s.w, s.h, -ww / 2, -fy, ww, hh); }
    g.imageSmoothingEnabled = sm; g.imageSmoothingQuality = q;
    g.restore();
    return true;
  }
  return { init, active, draw, get ready() { return ready; } };
})();
