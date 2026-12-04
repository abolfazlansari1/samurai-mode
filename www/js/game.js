'use strict';
/* Samurai Shadow: core game loop, player, enemies, bosses, projectiles, HUD, flow. */
(() => {
  const H = 540, GY = 440;
  const cv = document.getElementById('game');
  const g = cv.getContext('2d');
  let W = 960, scale = 1, dpr = 1, rs = 1, dprCap = 1.5;
  const HARD = { dmg: 1.2, hp: 1.1, w: 0.88, tok: 3 };   // single fixed (hard) tuning
  const diff = () => HARD;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const sign = v => v < 0 ? -1 : 1;
  const FONT = '"Vazirmatn", system-ui, sans-serif';

  // ---------------------------------------------------------------- state
  const G = {
    mode: 'loading', rid: 'a1', room: null, theme: 0, t: 0, cam: 0, camY: 0, shake: 0, freeze: 0, slow: 0, slowT: 0, flash: 0, flashRed: 0,
    p: null, en: [], pr: [], parts: [], pick: [], fl: [], arcs: [], lock: null, enc: null, plats: [], objs: [], near: null, fade: 1, fadeT: 1,
    kills: 0, combo: 0, comboT: 0, maxCombo: 0, dmgTaken: 0, parries: 0, score: 0, overT: 0, winT: 0, trans: false, dlg: null, musicTheme: -1,
    zoom: 1, foot: [], banner: null, boss: null, bossDead: false, menuCam: 0, len: 4000, building: false, insets: { l: 0, r: 0, t: 0, b: 0 }, hintT: 0, spShown: 0
  };
  let WS = World.fresh();   // persistent world save
  window.__G = G;

  // ---------------------------------------------------------------- sizing
  function readInsets() {
    const s = getComputedStyle(document.getElementById('safe-probe'));
    G.insets = { l: parseFloat(s.paddingLeft) || 0, r: parseFloat(s.paddingRight) || 0, t: parseFloat(s.paddingTop) || 0, b: parseFloat(s.paddingBottom) || 0 };
  }
  function resize() {
    const cw = window.innerWidth, ch = window.innerHeight;
    dpr = window.devicePixelRatio || 1;
    dprCap = Math.min(dpr, 1.5);
    scale = ch / H;
    W = clamp(cw / scale, 700, 1280);
    const wpx = Math.round(W * scale);
    cv.style.width = wpx + 'px'; cv.style.height = ch + 'px';
    cv.style.left = Math.round((cw - wpx) / 2) + 'px'; cv.style.right = 'auto';
    const pr = clamp(dprCap * rs, 0.5, 2);
    cv.width = Math.round(wpx * pr); cv.height = Math.round(ch * pr);
    readInsets();
  }
  function onResize() { resize(); }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => setTimeout(onResize, 200));

  // ---------------------------------------------------------------- particles / fx
  function spark(x, y, n, col, spd, life) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = rnd(0.3, 1) * spd;
      G.parts.push({ k: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: rnd(0.5, 1) * (life || 0.35), max: life || 0.35, col, grav: 500 });
    }
  }
  function dust(x, y, n, dir) {
    for (let i = 0; i < n; i++) G.parts.push({ k: 'dust', x: x + rnd(-8, 8), y: y - 2, vx: rnd(-50, 50) + (dir || 0) * rnd(20, 80), vy: rnd(-60, -10), life: rnd(0.3, 0.6), max: 0.6, size: rnd(3, 7), grav: -20 });
  }
  function ring(x, y, col, r1, life) { G.parts.push({ k: 'ring', x, y, life: life || 0.28, max: life || 0.28, col, r: r1 || 60 }); }
  function spirit(x, y) {
    for (let i = 0; i < 14; i++) G.parts.push({ k: 'spirit', x: x + rnd(-20, 20), y: y - rnd(20, 100), vx: rnd(-20, 20), vy: rnd(-90, -30), life: rnd(0.8, 1.5), max: 1.5, size: rnd(2, 4.5) });
  }
  function floater(x, y, text, col, size) { G.fl.push({ x, y, vy: -46, life: 0.9, max: 0.9, text, col: col || '#fff', size: size || 20 }); }
  function slashArc(f, style, col, big) {
    if ((f === G.p || f.boss || EnemyArt.active(f)) && Sprite.active() && Sprite.slash(f, style, big)) return;
    G.arcs.push({ x: f.x + f.face * 18 * f.scale, y: f.y - 72 * f.scale, face: f.face, style, col, r: (big ? 96 : 78) * f.scale, life: 0.2, max: 0.2 });
  }
  function addShake(v) { if (UI.S.shake) G.shake = Math.min(14, Math.max(G.shake, v)); }

  // ---------------------------------------------------------------- player
  function makePlayer() {
    return {
      x: 140, y: GY, vx: 0, vy: 0, face: 1, scale: 1.45, onGround: true, hp: World.maxHp(WS), maxhp: World.maxHp(WS), ghost: 100, ki: 0,
      pal: Data.pal.player, head: 'topknot', weapon: 'katana', scarfCol: '#c1272d', pose: Rig.POSE.idle, animT: 0, sx: 1, sy: 1, expr: '', jumpCut: false,
      st: 'idle', stT: 0, combo: 0, air: false, phase: 'w', hitSet: new Set(), jumps: 0, coyote: 0, dashT: 0, dashDir: 1, dashCd: 0, airDash: true,
      inv: 0, blocking: false, blockT: 9, hurtT: 0, runPh: 0, stepT: 0, comboRst: 0, shine: false, trailOn: false, trail: [], dead: false, alpha: 1
    };
  }
  const ATK_STYLE = ['slashH', 'slashUp', 'overhead'];
  const ATK_W = [0.07, 0.07, 0.13], ATK_A = [0.09, 0.09, 0.11], ATK_F = [0.24, 0.24, 0.4], ATK_DMG = [14, 16, 28];

  function nearestEnemy(x, range, dirOnly, face) {
    let best = null, bd = range;
    for (const e of G.en) {
      if (e.dead || e.st === 'dead') continue;
      const d = e.x - x;
      if (dirOnly && d * face < -40) continue;
      if (Math.abs(d) < bd) { bd = Math.abs(d); best = e; }
    }
    return best;
  }

  function startAttack(p, idx, air) {
    p.st = 'attack'; p.stT = 0; p.combo = idx; p.air = air; p.phase = 'w'; p.hitSet.clear(); p.blocking = false;
    const ax = Input.axis();
    if (Math.abs(ax) > 0.3) p.face = sign(ax);
    else { const n = nearestEnemy(p.x, 190, false, p.face); if (n) p.face = sign(n.x - p.x); }
    Input.consume('attack');
    G.hintT = 0;
  }
  function startSpecial(p) {
    p.st = 'special'; p.stT = 0; p.phase = 'w'; p.ki = 0; p.inv = Math.max(p.inv, 1.0); p.blocking = false;
    document.body.classList.remove('ki-full');
    Input.consume('special'); Sound.play('special'); G.flash = 0.5;
    const n = nearestEnemy(p.x, 600, false, p.face); if (n) p.face = sign(n.x - p.x);
  }

  function playerHitbox(p) {
    const reach = p.air ? 138 : (p.combo === 2 ? 162 : 138);
    const a = p.x - p.face * 10, b = p.x + p.face * reach;
    return { x1: Math.min(a, b), x2: Math.max(a, b), y1: p.y - 135 * p.scale, y2: p.y + (p.air ? 34 : 10) };
  }
  function enemyHurtbox(e) {
    const w = 20 * e.scale + 8;
    return { x1: e.x - w, x2: e.x + w, y1: e.y - 125 * e.scale, y2: e.y + 2 };
  }
  const overlap = (a, b) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
  const playerHurtbox = p => ({ x1: p.x - 24, x2: p.x + 24, y1: p.y - 152, y2: p.y });

  function updatePlayer(dt) {
    const p = G.p;
    p.animT += dt; p.inv -= dt; p.dashCd -= dt; p.coyote -= dt; p.comboRst -= dt;
    p.sx += (1 - p.sx) * Math.min(1, dt * 14); p.sy += (1 - p.sy) * Math.min(1, dt * 14);
    p.expr = p.dead || p.st === 'hurt' ? 'hurt' : (p.st === 'attack' || p.st === 'special') ? 'angry' : '';
    p.alpha = p.inv > 0 && p.st !== 'dash' ? (Math.floor(G.t * 22) % 2 ? 0.45 : 1) : 1;
    if (p.dead) { p.stT += dt; p.pose = Rig.mix(p.pose, Rig.POSE.dead, 1 - Math.exp(-dt * 10)); p.vx *= 0.9; moveBodyY(p, dt); p.x += p.vx * dt; return; }
    let ax = Input.axis();
    if (p.walkIn > 0) { p.walkIn -= dt; ax = p.face * 0.75; }
    p.trailOn = false;

    // ----- states that lock control
    if (p.st === 'hurt') {
      p.hurtT -= dt; p.vx *= Math.pow(0.02, dt);
      p.pose = Rig.mix(p.pose, Rig.POSE.hurt, 1 - Math.exp(-dt * 25));
      physics(p, dt);
      if (p.hurtT <= 0) p.st = 'idle';
      return;
    }
    if (p.st === 'dash') {
      p.dashT -= dt; p.vx = p.dashDir * 900; p.vy = 0; p.sx = 1.16; p.sy = 0.94;
      p.pose = Rig.mix(p.pose, Rig.POSE.dash, 1 - Math.exp(-dt * 30));
      p.x += p.vx * dt; boundPlayer(p);
      if (Math.random() < 0.7) G.parts.push({ k: 'ghost', x: p.x, y: p.y, face: p.face, life: 0.22, max: 0.22, pose: p.pose, sc: p.scale, fr: p._frame });
      if (p.dashT <= 0) { p.st = 'idle'; p.vx = p.dashDir * 200; }
      return;
    }
    if (p.st === 'heal') {
      p.stT += dt; p.vx *= Math.pow(0.001, dt);
      p.pose = Rig.mix(p.pose, Rig.POSE.kneel, 1 - Math.exp(-dt * 12)); p.expr = '';
      if (Math.random() < 0.5) G.parts.push({ k: 'spirit', x: p.x + rnd(-24, 24), y: p.y - rnd(0, 90), vx: 0, vy: -70, life: 0.7, max: 0.7, size: 3, grn: true });
      physics(p, dt);
      if (Input.buffered('dash', 120) && p.dashCd <= 0) { p.st = 'idle'; return; }
      if (p.stT >= 0.9) {
        WS.flask--; const amt = Math.round(p.maxhp * 0.38); p.hp = Math.min(p.maxhp, p.hp + amt); p.st = 'idle';
        Sound.play('heal'); ring(p.x, p.y - 70, '#7dff9a', 90, 0.4); spirit(p.x, p.y); floater(p.x, p.y - 160, '+' + amt, '#7dff9a', 22); saveWorld();
      }
      return;
    }
    if (p.st === 'attack') { updatePlayerAttack(p, dt, ax); return; }
    if (p.st === 'special') { updatePlayerSpecial(p, dt); return; }
    if (p.st === 'win') { physics(p, dt); p.vx *= 0.85; p.pose = Rig.mix(p.pose, Rig.POSE.win, 1 - Math.exp(-dt * 8)); return; }

    // ----- free movement
    tryFreeActions(p, ax, dt);
  }

  function tryFreeActions(p, ax, dt) {
    // block
    const wantBlock = Input.isDown('block') && p.onGround;
    if (wantBlock) {
      if (!p.blocking) {
        p.blocking = true; p.blockT = 0; Sound.play('click');
        const n = nearestEnemy(p.x, 420, false, p.face); if (n) p.face = sign(n.x - p.x);
      }
      p.blockT += dt;
    } else { p.blocking = false; p.blockT = 9; }

    const speed = p.blocking ? 65 : 300;
    const target = ax * speed;
    if (p.onGround && Math.abs(p.vx) > 190 && ax * p.vx < 0 && Math.random() < 0.5) dust(p.x, p.y, 1, p.vx > 0 ? 1 : -1);
    p.vx += (target - p.vx) * Math.min(1, dt * (p.onGround ? 14 : 6));
    if (Math.abs(ax) > 0.1 && !p.blocking) p.face = sign(ax);

    // jump
    if (Input.buffered('jump', 130) && !p.blocking) {
      if (p.onGround || p.coyote > 0) { p.vy = -980; p.onGround = false; p.jumps = 1; p.coyote = 0; p.jumpCut = false; p.sx = 0.88; p.sy = 1.16; Input.consume('jump'); Sound.play('jump'); dust(p.x, p.y, 6); }
      else if (p.jumps < 2 && (p.jumps === 0 || WS.abil.dj)) { p.vy = -860; p.jumps = 2; p.jumpCut = false; p.sx = 0.9; p.sy = 1.12; Input.consume('jump'); Sound.play('jump'); ring(p.x, p.y - 20, '#ffffff', 40, 0.2); }
    }
    // variable jump height: letting go early cuts the rise
    if (!p.onGround && p.vy < -380 && !Input.isDown('jump') && !p.jumpCut) { p.vy *= 0.5; p.jumpCut = true; }
    // dash
    if (Input.buffered('dash', 130) && p.dashCd <= 0 && (p.onGround || (p.airDash && WS.abil.ad))) {
      p.st = 'dash'; p.dashT = 0.2; p.inv = Math.max(p.inv, 0.3); p.dashCd = 0.55; p.dashDir = Math.abs(ax) > 0.1 ? sign(ax) : p.face; p.face = p.dashDir;
      if (!p.onGround) { p.airDash = false; ring(p.x, p.y - 60, '#bfe3ff', 50, 0.25); }
      p.blocking = false; Input.consume('dash'); Sound.play('dash'); dust(p.x, p.y, 6, -p.dashDir); if (Sprite.active()) Sprite.dashFx(p); return;
    }
    // interact (bonfire, chest, tablet, door)
    if (Input.buffered('interact', 220) && G.near && p.onGround && !p.blocking) { Input.consume('interact'); doInteract(G.near); return; }
    // healing gourd
    if (Input.buffered('heal', 220) && p.onGround && !p.blocking && WS.flask > 0 && p.hp < p.maxhp) {
      p.st = 'heal'; p.stT = 0; Input.consume('heal'); Sound.play('gulp'); return;
    }
    // special
    if (Input.buffered('special', 160) && p.ki >= 100) { startSpecial(p); return; }
    // attack
    if (Input.buffered('attack', 150) && !p.blocking) {
      if (!p.onGround) startAttack(p, 0, true);
      else startAttack(p, p.comboRst > 0 ? (p.combo + 1) % 3 : 0, false);
      return;
    }
    physics(p, dt);

    // pose
    let target2;
    if (p.blocking) target2 = Rig.POSE.block;
    else if (!p.onGround) target2 = p.vy < 0 ? Rig.POSE.jump : Rig.POSE.fall;
    else if (Math.abs(p.vx) > 25) {
      p.runPh += Math.abs(p.vx) * dt * 0.04;
      target2 = Rig.runPose(p.runPh, 0.1 + Math.abs(p.vx) / 300 * 0.12, false, (Math.abs(p.vx) - 60) / 250);
      p.stepT -= dt; if (p.stepT <= 0) { p.stepT = 0.17 * 300 / Math.max(160, Math.abs(p.vx)); dust(p.x - p.face * 8, p.y, 1, -p.face); Sound.play('step'); if (G.theme === 2) addFoot(p); }
    } else {
      const bob = Math.sin(p.animT * 2.4) * 0.025;
      target2 = Object.assign({}, Rig.POSE.idle, { lean: Rig.POSE.idle.lean + bob, afa: Rig.POSE.idle.afa + bob * 2 });
    }
    p.pose = Rig.mix(p.pose, target2, 1 - Math.exp(-dt * 20));
  }

  function boundPlayer(p) {
    const lo = G.lock ? G.lock.l + 26 : 24, hi = G.lock ? G.lock.r - 26 : G.len - 24;
    p.x = clamp(p.x, lo, hi);
  }
  // floor height under a body: the ground, or the top of a one-way ledge it is above
  function floorFor(o, prevY) {
    let f = GY;
    if (o === G.p) for (const pl of G.plats) {
      const top = GY - pl.y;
      if (top < f && o.x > pl.x - 8 && o.x < pl.x + pl.w + 8 && prevY <= top + 3) f = top;
    }
    return f;
  }
  function moveBodyY(o, dt) {
    const py = o.y;
    o.vy += (o.vy < 0 ? 2500 : 3800) * dt; if (o.vy > 1500) o.vy = 1500;
    o.y += o.vy * dt;
    const fl = floorFor(o, py);
    if (o.y >= fl) {
      if (o.dead && !o.bounced && o.vy > 350) { o.y = fl; o.vy = -o.vy * 0.28; o.bounced = true; o.vx *= 0.7; dust(o.x, fl, 8); Sound.play('land'); return; }
      if (!o.onGround && o.vy > 380 && !o.dead) {
        Sound.play('land'); dust(o.x, fl, 6);
        if (o.sx !== undefined) { const k = clamp(o.vy / 1500, 0.2, 1); o.sy = 1 - 0.2 * k; o.sx = 1 + 0.22 * k; }
        if (o.vy > 1000) addShake(2.5);
      }
      o.y = fl; o.vy = 0; o.onGround = true; o.jumpCut = false; if (o.jumps !== undefined) { o.jumps = 0; o.airDash = true; }
    }
    else { if (o.onGround) { o.coyote = 0.09; if (o.jumps !== undefined && o.vy >= 0) o.jumps = Math.max(o.jumps, 0); } o.onGround = false; }
  }
  function physics(p, dt) { moveBodyY(p, dt); p.x += p.vx * dt; boundPlayer(p); }

  function updatePlayerAttack(p, dt, ax) {
    p.stT += dt;
    const i = p.combo, air = p.air;
    const wD = air ? 0.06 : ATK_W[i], aD = air ? 0.1 : ATK_A[i], fD = air ? 0.2 : ATK_F[i];
    const style = air ? 'air' : ATK_STYLE[i];
    if (p.phase === 'w' && p.stT >= wD) {
      p.phase = 'a'; p.stT = 0; Sound.play(i === 2 && !air ? 'slash' : 'slash');
      p.vx = p.face * (air ? 240 : (i === 2 ? 520 : 340));
      slashArc(p, air ? 'air' : style, '#e9f4ff', i === 2 && !air);
    } else if (p.phase === 'a' && p.stT >= aD) { p.phase = 'f'; p.stT = 0; }
    else if (p.phase === 'f' && p.stT >= fD) { p.st = 'idle'; p.comboRst = 0.28; p.vx *= 0.4; return; }

    const u = p.phase === 'w' ? p.stT / wD : p.phase === 'a' ? p.stT / aD : p.stT / fD;
    p.pose = Rig.attackPose(style, p.phase, Math.min(1, u)); p.atkU = Math.min(1, u); p.atkStyle = style;
    p.trailOn = p.phase === 'a' || (p.phase === 'f' && p.stT < 0.08);
    p.shine = p.phase === 'a';
    p.vx *= Math.pow(0.0015, dt);

    if (p.phase === 'a') {
      const hb = playerHitbox(p);
      for (const e of G.en) {
        if (e.dead || e.st === 'dead' || p.hitSet.has(e) || e.ghosted) continue;
        if (overlap(hb, enemyHurtbox(e))) {
          p.hitSet.add(e);
          hitEnemy(e, (air ? 18 : ATK_DMG[i]), p.face, !air && i === 2, i === 1 && !air ? 'launch' : '');
        }
      }
      for (const pr of G.pr) {
        if (pr.own === 'e' && (pr.k === 'arrow' || pr.k === 'shuriken') && pr.x > hb.x1 - 14 && pr.x < hb.x2 + 14 && pr.y > hb.y1 && pr.y < hb.y2) {
          pr.own = 'p'; pr.vx = -pr.vx * 1.3; pr.dmg *= 2; pr.life = 1.2; Sound.play('parry'); spark(pr.x, pr.y, 8, '#fff', 260, 0.3); floater(pr.x, pr.y - 20, UI.t('parry'), '#bfe3ff', 16);
          p.ki = Math.min(100, p.ki + 3);
        }
      }
    } else p.shine = false;

    // cancels
    if (p.phase === 'f' && p.stT > fD * 0.3) {
      if (!air && p.combo < 2 && Input.buffered('attack', 200)) { startAttack(p, p.combo + 1, false); return; }
      if (Input.buffered('dash', 130) && p.dashCd <= 0 && (p.onGround || (p.airDash && WS.abil.ad))) {
        p.st = 'dash'; p.dashT = 0.2; p.inv = Math.max(p.inv, 0.3); p.dashCd = 0.55; p.dashDir = Math.abs(ax) > 0.1 ? sign(ax) : p.face; p.face = p.dashDir;
        if (!p.onGround) p.airDash = false; Input.consume('dash'); Sound.play('dash'); p.shine = false; if (Sprite.active()) Sprite.dashFx(p); return;
      }
      if (Input.buffered('jump', 130) && p.onGround) { p.vy = -980; p.onGround = false; p.jumps = 1; Input.consume('jump'); Sound.play('jump'); p.st = 'idle'; return; }
    }
    if (air && !p.onGround) {
      if (p.phase === 'a') p.vy = Math.max(p.vy, 80);
    }
    physics(p, dt);
    if (air && p.onGround) { p.st = 'idle'; }
  }

  function updatePlayerSpecial(p, dt) {
    p.stT += dt; p.inv = Math.max(p.inv, 0.1);
    if (p.phase === 'w') {
      p.pose = Rig.mix(p.pose, Rig.POSE.cast, 1 - Math.exp(-dt * 20));
      if (Math.random() < 0.6) G.parts.push({ k: 'spirit', x: p.x + rnd(-30, 30), y: p.y - rnd(0, 110), vx: 0, vy: -80, life: 0.5, max: 0.5, size: 3, blue: true });
      if (p.stT >= 0.4) {
        p.phase = 'a'; p.stT = 0;
        G.pr.push({ k: 'wave', own: 'p', x: p.x + p.face * 50, y: p.y, vx: p.face * 900, w: 62, h: 210, dmg: 58, life: 1.3, pierce: true, hit: new Set(), face: p.face });
        addShake(9); G.slow = 0.12; G.slowT = 0.25; Sound.play('heavy'); G.flash = 0.35; G.zoom = 1.06;
      }
    } else if (p.phase === 'a') {
      p.pose = Rig.POSE.castGo; if (p.stT >= 0.2) { p.phase = 'f'; p.stT = 0; }
    } else {
      p.pose = Rig.mix(p.pose, Rig.POSE.idle, 1 - Math.exp(-dt * 10));
      if (p.stT >= 0.3) p.st = 'idle';
    }
    p.vx *= 0.8; physics(p, dt);
  }

  // ---------------------------------------------------------------- damage
  function hitEnemy(e, dmg, dirx, heavy, flag) {
    if (e.dead) return;
    const p = G.p;
    dmg *= World.dmgMul(WS);
    const stunBonus = e.st === 'stun' ? 1.6 : 1;
    if (e.home !== undefined && !e.aggro) { e.aggro = true; if (!e.boss) dmg *= 1.25; }
    e.hp -= dmg * stunBonus; e.flash = 0.14; e.lastHit = G.t;
    if (heavy) G.zoom = Math.max(G.zoom, 1.03);
    p.ki = Math.min(100, p.ki + (heavy ? 9 : 6) * World.kiMul(WS));
    if (p.ki >= 100 && !document.body.classList.contains('ki-full')) { document.body.classList.add('ki-full'); Sound.play('pickup'); UI.toast(UI.t('kiReady'), 1200); }
    G.combo++; G.comboT = 2.4; G.maxCombo = Math.max(G.maxCombo, G.combo); G.score += Math.round(dmg * 2 + G.combo * 2);
    const hx = e.x - dirx * 14, hy = e.y - 70 * e.scale;
    spark(hx, hy, heavy ? 16 : 9, heavy ? '#ffe9a8' : '#ffffff', heavy ? 420 : 300, 0.3);
    if (Sprite.active()) Sprite.hit(hx, hy, dirx, heavy);
    ring(hx, hy, '#ffffff', heavy ? 70 : 44, 0.22);
    Sound.play(heavy ? 'heavy' : 'hit'); Sound.vibrate(heavy ? 35 : 18);
    G.freeze = heavy ? 0.1 : 0.055; addShake(heavy ? 7 : 3.5);
    floater(e.x, e.y - 130 * e.scale, String(Math.round(dmg * stunBonus)), heavy ? '#ffd24a' : '#ffffff', heavy ? 24 : 18);
    if (e.hp <= 0) { killEnemy(e, dirx); return; }
    const kbScale = e.boss ? 0.12 : e.def.armor ? 0.35 : 1;
    e.vx = dirx * (heavy ? 520 : 280) * kbScale;
    if (e.boss) {
      e.poise = (e.poise || 0) + dmg;
      if (e.poise > 110 && e.st !== 'stun') { e.poise = 0; interrupt(e); e.st = 'hurt'; e.stT = 0; e.hurtT = 0.5; }
    } else if (!e.def.armor || heavy) {
      interrupt(e); e.st = 'hurt'; e.stT = 0; e.hurtT = heavy ? 0.5 : 0.3;
    }
    if (e.st !== 'attack' && flag === 'launch') { e.vy = -300; e.onGround = false; }
  }
  function interrupt(e) { e.atk = null; e.tele = 0; e.ghosted = false; e.alpha = 1; e.phase = null; e.cd = Math.max(e.cd, 0.5); }

  function killEnemy(e, dirx) {
    e.dead = true; e.st = 'dead'; e.deadT = 0; e.vx = dirx * 330; e.vy = -470; e.onGround = false; e.tele = 0; e.alpha = 1; e.ghosted = false; e.bounced = false; e.expr = 'hurt'; e.sx = 1; e.sy = 1;
    G.kills++; WS.kills++; G.score += e.def.score || 100;
    if (e.pid) WS.dead[e.pid] = 1;
    addSpirit(Math.round((e.def.score || 100) / 3), e.x, e.y - 70 * e.scale);
    if (e.weapon) G.parts.push({ k: 'weapon', x: e.x + e.face * 20 * e.scale, y: e.y - 90 * e.scale, vx: dirx * rnd(120, 260), vy: -rnd(380, 620), rot: 0, vr: rnd(-10, 10), wt: e.weapon, life: 3.6, max: 3.6, sc: e.scale });
    if (G.enc && !G.enc.boss && G.enc.def.groups && G.enc.gi >= G.enc.def.groups.length && !G.en.some(o => !o.dead && o !== e)) { G.slow = 0.22; G.slowT = 0.7; G.zoom = Math.max(G.zoom, 1.05); addShake(6); }
    if (Sprite.active()) Sprite.killFx(e.x, e.y, e.scale);
    Sound.play('die'); spirit(e.x, e.y); ring(e.x, e.y - 60 * e.scale, '#ffffff', 90, 0.35);
    if (!e.boss && Math.random() < 0.07) G.pick.push({ x: e.x, y: GY, kind: 'hp', t: 0 });
    if (e.boss) {
      G.bossDead = true; G.clearT = 0; G.slow = 0.18; G.slowT = 1.6; G.flash = 0.8; Sound.play('gong'); addShake(12);
      G.pr = G.pr.filter(x => x.own === 'p'); G.boss = null; Sound.setIntensity(0);
      for (const o of G.en) if (!o.dead) { o.hp = 0; killEnemy(o, dirx); }
    }
  }

  function hurtPlayer(src, dmg, dirx, unblock, kb) {
    const p = G.p;
    if (p.dead || p.inv > 0) return false;
    dmg *= diff().dmg;
    const front = (src.x - p.x) * p.face > 0 || src.k;
    if (p.blocking && front && !unblock) {
      if (p.blockT <= 0.2) {
        G.parries++; p.ki = Math.min(100, p.ki + 14); p.inv = 0.3;
        if (src.st !== undefined && !src.k) { interrupt(src); src.st = 'stun'; src.stT = 0; src.stunT = src.boss ? 1.0 : 1.6; src.vx = -dirx * 80; }
        Sound.play('parry'); Sound.vibrate(30); G.freeze = 0.13; addShake(5);
        spark(p.x + p.face * 30, p.y - 70, 18, '#bfe3ff', 380, 0.4); ring(p.x + p.face * 30, p.y - 70, '#bfe3ff', 90, 0.3);
        floater(p.x, p.y - 150, UI.t('perfect'), '#bfe3ff', 22);
        if (p.ki >= 100) document.body.classList.add('ki-full');
        return false;
      }
      p.hp = Math.max(1, p.hp - dmg * 0.18); G.dmgTaken += dmg * 0.18;
      p.ki = Math.min(100, p.ki + 3); p.vx = dirx * 210;
      Sound.play('block'); Sound.vibrate(15); addShake(3); G.freeze = 0.04;
      spark(p.x + p.face * 26, p.y - 70, 8, '#ffe9a8', 260, 0.25);
      return false;
    }
    p.hp -= dmg; G.dmgTaken += dmg; G.combo = 0; G.comboT = 0;
    p.inv = 0.9; p.st = 'hurt'; p.hurtT = 0.34; p.stT = 0; p.blocking = false; p.trailOn = false; p.shine = false;
    p.vx = dirx * (kb || 300) * 1.2; p.vy = -340; p.onGround = false; p.sx = 0.92; p.sy = 1.08;
    Sound.play('hurt'); Sound.vibrate(70); G.freeze = 0.08; addShake(8);
    spark(p.x, p.y - 70, 10, '#ff6b6b', 300, 0.35);
    G.flashRed = 0.35;
    if (p.hp <= 0) {
      p.hp = 0; p.dead = true; p.st = 'dead'; p.stT = 0; p.vx = dirx * 260; p.vy = -420; p.onGround = false; G.overT = 0; Sound.play('die'); Sound.stopMusic();
      G.slow = 0.3; G.slowT = 1.2; G.banner = { kind: 'died', text: UI.t('youDied'), sub: '', t: 0, dur: 4 };
    }
    return true;
  }

  // ---------------------------------------------------------------- enemies
  function spawnEnemy(type, x, boss) {
    const d = boss ? Data.BOSS[type] : Data.ENEMY[type];
    const df = diff();
    const e = {
      type, boss: !!boss, def: d, x, y: GY, vx: 0, vy: 0, face: -1, scale: d.scale, hp: d.hp * df.hp, maxhp: d.hp * df.hp,
      pal: Data.pal[d.pal], head: d.head, weapon: d.weapon, pose: Rig.POSE[d.idle], onGround: true,
      st: 'idle', stT: 0, cd: rnd(0.6, 1.6), animT: Math.random() * 6, runPh: Math.random() * 6, flash: 0, tele: 0, teleCol: '#ff3b3b',
      alpha: 1, atk: null, phase: null, dead: false, deadT: 0, lastAtk: '', sumIdx: 0, rage: false, strafe: rnd(-1, 1) > 0 ? 1 : -1, strafeT: rnd(1, 3),
      hideWeapon: false, nocked: false, draw: 0, hitDone: false, chain: 0, trail: [], trailOn: false, shine: false, sx: 1, sy: 1, expr: '', lastHit: -9, vxPrev: 0
    };
    e.face = sign(G.p.x - x);
    G.en.push(e);
    return e;
  }

  function pickAttack(e, ad) {
    const list = e.def.attacks.filter(a => ad <= a.range && (!a.phase2 || e.hp < e.maxhp * 0.55));
    if (!list.length) return null;
    const alt = list.filter(a => a.id !== e.lastAtk);
    const pool = alt.length ? alt : list;
    let tot = 0; pool.forEach(a => { tot += a.wt || 1; });
    let r = Math.random() * tot;
    for (const a of pool) { r -= a.wt || 1; if (r <= 0) return a; }
    return pool[0];
  }
  function meleeTokensUsed() { return G.en.filter(x => !x.dead && x.st === 'attack' && !x.def.ranged && !x.boss).length; }

  function beginAttack(e, a) {
    e.atk = a; e.st = 'attack'; e.lastAtk = a.id; e.hitDone = false;
    e.phase = a.kind === 'tp' ? 'v' : 'w'; e.stT = 0;
    if (e.phase === 'v') { e.ghosted = true; Sound.play('tp'); spark(e.x, e.y - 60, 14, '#6a4a9a', 200, 0.4); dust(e.x, e.y, 8); }
    if (a.unblock) { Sound.play('warn'); e.teleCol = '#ff3b3b'; }
    if (a.kind === 'lightning') { startBolts(e, a); }
  }

  function startBolts(e, a) {
    const p = G.p, n = 3;
    for (let i = 0; i < n; i++) {
      const bx = clamp(p.x + (i - 1) * 130 + rnd(-30, 30), (G.lock ? G.lock.l : 0) + 40, (G.lock ? G.lock.r : G.len) - 40);
      G.pr.push({ k: 'bolt', own: 'e', x: bx, y: GY, t: -i * 0.28, warn: 0.95, dmg: a.dmg, struck: false, life: 3 });
    }
    Sound.play('warn');
  }

  function updateEnemy(e, dt) {
    const p = G.p;
    e.animT += dt; e.cd -= dt; e.flash -= dt;
    e.sx += (1 - e.sx) * Math.min(1, dt * 14); e.sy += (1 - e.sy) * Math.min(1, dt * 14);
    e.expr = e.st === 'dead' || e.st === 'hurt' || e.st === 'stun' ? 'hurt' : e.st === 'attack' ? 'angry' : '';
    if (e.st === 'dead') {
      e.deadT += dt; e.vx *= Math.pow(0.1, dt);
      moveBodyY(e, dt); e.x += e.vx * dt;
      e.pose = Rig.mix(e.pose, Rig.POSE.dead, 1 - Math.exp(-dt * 12));
      e.rot = -Math.min(1.45, e.deadT * 5) * 1.0; e.alpha = clamp(1.6 - e.deadT, 0, 1); e.hideWeapon = e.deadT > 0.4;
      return;
    }
    if (e.boss && !e.entered && G.lock && e.x < G.lock.r - 60 && e.x > G.lock.l + 60) e.entered = true;
    if (e.boss && !e.rage && e.hp < e.maxhp * 0.5) { e.rage = true; Sound.play('roar'); addShake(8); ring(e.x, e.y - 60 * e.scale, '#ff3b3b', 160, 0.5); floater(e.x, e.y - 170 * e.scale, '!', '#ff5a5a', 30); }
    // summon thresholds
    if (e.boss && e.def.summon && e.sumIdx < e.def.summon.length && e.hp < e.maxhp * e.def.summon[e.sumIdx] && e.st === 'idle') {
      e.sumIdx++; e.st = 'cast'; e.stT = 0; Sound.play('roar'); e.face = sign(p.x - e.x);
    }
    // vertical / horizontal motion
    if (!e.onGround || e.vy !== 0) moveBodyY(e, dt);
    const dx = p.x - e.x, ad = Math.abs(dx);

    switch (e.st) {
      case 'hurt':
        e.hurtT -= dt; e.vx *= Math.pow(0.02, dt);
        e.pose = Rig.mix(e.pose, Rig.POSE.hurt, 1 - Math.exp(-dt * 25));
        if (e.hurtT <= 0) { e.st = 'idle'; }
        break;
      case 'stun':
        e.stunT -= dt; e.vx *= Math.pow(0.02, dt);
        e.pose = Rig.mix(e.pose, Rig.POSE.stun, 1 - Math.exp(-dt * 18));
        if (Math.random() < 0.1) spark(e.x, e.y - 130 * e.scale, 1, '#ffe14a', 40, 0.4);
        if (e.stunT <= 0) { e.st = 'idle'; e.cd = 0.5; }
        break;
      case 'cast': {
        e.pose = Rig.mix(e.pose, Rig.POSE.cast, 1 - Math.exp(-dt * 14)); e.vx = 0; e.tele = Math.min(1, e.stT * 1.5); e.teleCol = '#b56bff';
        e.stT += dt;
        if (e.stT >= 1.1) {
          e.tele = 0; e.st = 'idle'; e.cd = 1;
          const kinds = e.type === 'shogun' ? ['ronin', 'ninja'] : e.type === 'ninja' ? ['ninja', 'ninja'] : ['ashigaru', 'ashigaru'];
          kinds.forEach((k, i) => {
            const side = i % 2 ? 1 : -1, x = clamp(e.x + side * 260, (G.lock ? G.lock.l : 0) + 50, (G.lock ? G.lock.r : G.len) - 50);
            const m = spawnEnemy(k, x, false); m.cd = 1.2; spark(x, GY - 50, 16, '#b56bff', 260, 0.5); ring(x, GY - 40, '#b56bff', 80, 0.4);
          });
          Sound.play('shock'); addShake(6);
        }
        break;
      }
      case 'attack': updateEnemyAttack(e, dt, dx); break;
      default: updateEnemyIdle(e, dt, dx, ad);
    }

    // integrate
    e.x += e.vx * dt;
    if (G.lock && !e.boss) {
      if (!e.entered && e.x > G.lock.l + 40 && e.x < G.lock.r - 40) e.entered = true;
      if (e.entered) e.x = clamp(e.x, G.lock.l + 36, G.lock.r - 36);
      else e.x = clamp(e.x, G.lock.l - 400, G.lock.vr + 400);
    } else if (!(e.boss && !e.entered)) e.x = clamp(e.x, G.lock ? G.lock.l + 36 : 20, G.lock ? G.lock.r - 36 : G.len - 20);
    // separation
    for (const o of G.en) {
      if (o === e || o.dead || !o.onGround) continue;
      const d = e.x - o.x, min = 46 * (e.scale + o.scale) / 2;
      if (Math.abs(d) < min && !e.ghosted) e.x += sign(d || (e.animT > o.animT ? 1 : -1)) * (min - Math.abs(d)) * 0.12;
    }
    if (e.flash < 0) e.flash = 0;
  }

  function updateEnemyIdle(e, dt, dx, ad) {
    const d = e.def, p = G.p, spd = d.speed * (e.rage ? 1.18 : 1);
    if (e.home !== undefined && !e.boss) {
      if (!e.aggro) {
        if (!p.dead && ad < (d.ranged ? 640 : 480) && p.y > GY - 330 && (Math.sign(dx) === e.face || ad < 220)) {
          e.aggro = true; e.cd = Math.max(e.cd, 0.6); floater(e.x, e.y - 150 * e.scale, '!', '#ff5a5a', 26); Sound.play('warn');
        } else {
          e.wt -= dt; if (e.wt <= 0) { e.wt = rnd(1.2, 3); e.wdir = Math.random() < 0.35 ? 0 : (Math.random() < 0.5 ? -1 : 1); if (Math.abs(e.x - e.home) > 150) e.wdir = sign(e.home - e.x); }
          const want = e.wdir * spd * 0.3; e.vx += (want - e.vx) * Math.min(1, dt * 6);
          if (e.wdir) e.face = e.wdir;
          if (Math.abs(e.vx) > 14) { e.runPh += Math.abs(e.vx) * dt * 0.05 / e.scale; const w = Rig.runPose(e.runPh, 0.05, false, 0.2); if (e.weapon === 'spear') { w.sw = 1.35; w.two = 0.6; } if (e.weapon === 'kanabo') w.sw = 2.6; e.pose = Rig.mix(e.pose, w, 1 - Math.exp(-dt * 10)); }
          else { const base = Rig.POSE[d.idle]; e.pose = Rig.mix(e.pose, Object.assign({}, base, { lean: base.lean + Math.sin(e.animT * 1.6) * 0.03 }), 1 - Math.exp(-dt * 8)); }
          return;
        }
      } else if (ad > 1150 && !G.lock) e.aggro = false;
    }
    e.face = sign(dx);
    let want = 0, moving = false;
    // ---- reactive behaviour: read the player's attacks, back off, then punish the whiff
    if (e.evT > 0) {
      e.evT -= dt; e.vx += (-e.face * spd * 2.1 - e.vx) * Math.min(1, dt * 16);
      e.runPh += Math.abs(e.vx) * dt * 0.05 / e.scale;
      e.pose = Rig.mix(e.pose, Rig.runPose(-e.runPh, 0.0, false, 0.9), 1 - Math.exp(-dt * 14));
      if (e.evT <= 0) { e.cd = Math.min(e.cd, 0.25); }
      return;
    }
    const pAtk = p.st === 'attack' || p.st === 'special';
    if (!e.boss && !d.ranged && pAtk && p.phase !== 'f' && ad < 150 && e.cd > 0.15 && (e.reactCd = (e.reactCd || 0) - dt) < 0 && Math.random() < 0.55) { e.evT = 0.26; e.reactCd = 1.4; Sound.play('dash'); dust(e.x, e.y, 3, e.face); return; }
    if (pAtk && p.phase === 'f' && ad < (d.engage || 90) + 90 && e.cd > 0.12 && !p.dead) e.cd = 0.1;   // punish recovery
    e.strafeT -= dt; if (e.strafeT <= 0) { e.strafe = -e.strafe; e.strafeT = rnd(1.2, 3); }
    if (d.ranged) {
      if (ad < d.keep - 70) want = -e.face * spd; else if (ad > d.keep + 90) want = e.face * spd;
    } else {
      const eng = d.engage || 90;
      const slotFull = !e.boss && meleeTokensUsed() >= diff().tok;
      if (slotFull) {
        const hold = 190 + (e.strafe > 0 ? 40 : 0);
        if (ad < hold - 20) want = -e.face * spd * 0.6; else if (ad > hold + 40) want = e.face * spd * 0.8; else want = e.strafe * spd * 0.35 * -e.face * -1;
      } else if (ad > eng) want = e.face * spd;
    }
    if (G.lock && !e.entered && !e.boss) want = e.face * spd * 1.2;
    e.vx += (want - e.vx) * Math.min(1, dt * 10); moving = Math.abs(e.vx) > 18;
    // choose attack
    const slotFull = !e.boss && !d.ranged && meleeTokensUsed() >= diff().tok;
    if (e.cd <= 0 && !slotFull && !p.dead) {
      const a = pickAttack(e, ad);
      if (a && (a.kind === 'shoot' || a.kind === 'throw' || a.kind === 'wave' || a.kind === 'lightning' || a.kind === 'tp' || ad <= a.range)) beginAttack(e, a);
    }
    if (e.st !== 'idle') return;
    // pose
    let target;
    if (moving) {
      e.runPh += Math.abs(e.vx) * dt * 0.05 / e.scale * 1.1;
      const back = (e.vx * e.face) < 0;
      target = Rig.runPose(back ? -e.runPh : e.runPh, 0.1 + Math.abs(e.vx) / 200 * 0.08, e.weapon === 'bow', Math.abs(e.vx) / (d.speed * 1.5));
      if (e.weapon === 'spear') { target.sw = 1.35; target.two = 0.6; target.afa = 0.9; target.afr = 0.62; }
      if (e.weapon === 'kanabo') { target.sw = 2.6; target.afa = 0.5; target.afr = 0.8; }
    } else {
      const bob = Math.sin(e.animT * 2.2) * 0.03, base = Rig.POSE[d.idle];
      target = Object.assign({}, base, { lean: base.lean + bob });
    }
    e.pose = Rig.mix(e.pose, target, 1 - Math.exp(-dt * 14));
  }

  function updateEnemyAttack(e, dt, dx) {
    const a = e.atk, p = G.p, d = e.def;
    if (!a) { e.st = 'idle'; return; }
    e.stT += dt;
    const wMul = diff().w * (e.rage ? 0.8 : 1), fMul = e.rage ? 0.8 : 1;
    const wD = a.w * wMul, aD = a.a, fD = a.f * fMul;

    if (e.phase === 'v') {
      e.alpha = Math.max(0, 1 - e.stT / 0.2); e.vx = 0;
      if (e.stT >= a.v) {
        // reappear behind the player
        const side = -p.face;
        const lo = (G.lock ? G.lock.l : 0) + 50, hi = (G.lock ? G.lock.r : G.len) - 50;
        e.x = clamp(p.x + side * 95, lo, hi); if (Math.abs(e.x - p.x) < 40) e.x = clamp(p.x - side * 95, lo, hi);
        e.face = sign(p.x - e.x); e.ghosted = false; e.alpha = 1; e.phase = 'w'; e.stT = 0;
        Sound.play('tp'); spark(e.x, e.y - 60, 14, '#b56bff', 240, 0.4); dust(e.x, e.y, 6);
        if (a.unblock) Sound.play('warn');
      }
      e.pose = Rig.mix(e.pose, Rig.POSE.idle, 1 - Math.exp(-dt * 12));
      return;
    }
    if (e.phase === 'w') {
      if (e.stT < wD * 0.55 && a.kind !== 'tp') e.face = sign(dx);
      e.vx *= Math.pow(0.001, dt);
      e.tele = a.unblock ? Math.min(1, e.stT / wD) : 0;
      if (a.kind === 'shoot') { e.nocked = true; e.draw = e.stT / wD; }
      if (e.stT >= wD) {
        e.phase = 'a'; e.stT = 0; e.tele = 0; e.nocked = false; e.draw = 0; e.hitDone = false;
        fireAttack(e, a);
      }
    } else if (e.phase === 'a') {
      if (a.lunge && e.stT < aD) e.vx = e.face * a.lunge * (a.style === 'dashslash' ? 1 : 0.8);
      else e.vx *= Math.pow(0.0005, dt);
      if (!e.hitDone && !a.kind || (a.kind === 'smash' || a.kind === 'tp')) meleeHit(e, a);
      if (e.stT >= aD) { e.phase = 'f'; e.stT = 0; e.vx *= 0.3; }
    } else if (e.phase === 'f') {
      e.vx *= Math.pow(0.001, dt);
      if (e.stT >= fD) {
        // chained attacks for bosses
        if (e.boss && a.chain && e.chain < a.chain - 1 && Math.abs(dx) < (a.range || 100) + 40 && !G.p.dead) {
          e.chain++; e.phase = 'w'; e.stT = 0; e.hitDone = false; e.face = sign(dx); e.stT = a.w * wMul * 0.45; e.atk = a;
        } else {
          e.chain = 0; e.st = 'idle'; e.atk = null; e.phase = null;
          e.cd = (e.boss ? rnd(0.45, 1.1) : rnd(0.7, 1.5)) * (e.rage ? 0.7 : 1) * 0.85;
          return;
        }
      }
    }
    // pose
    const u = e.phase === 'w' ? e.stT / wD : e.phase === 'a' ? e.stT / aD : e.stT / fD;
    e.pose = Rig.attackPose(a.style, e.phase, Math.min(1, u));
    e.trailOn = e.phase === 'a';
    if (a.style === 'dashslash' && e.phase === 'a') e.shine = true; else e.shine = false;
  }

  function fireAttack(e, a) {
    const p = G.p;
    Sound.play(a.kind === 'shoot' ? 'bow' : a.kind === 'throw' ? 'shuriken' : 'slash');
    const hx = e.x + e.face * 40 * e.scale, hy = e.y - 92 * e.scale;
    if (a.kind === 'shoot') {
      const aim = clamp((p.y - 60 - hy) / 560, -0.25, 0.25);
      G.pr.push({ k: 'arrow', own: 'e', x: hx, y: hy, vx: e.face * 600, vy: aim * 600 - 70, dmg: a.dmg, life: 2.4 });
    } else if (a.kind === 'throw') {
      const n = a.n || 1;
      for (let i = 0; i < n; i++) {
        const off = (i - (n - 1) / 2) * 0.2;
        G.pr.push({ k: 'shuriken', own: 'e', x: hx, y: hy, vx: e.face * 580 * Math.cos(off), vy: 580 * Math.sin(off) + (p.y - 70 - hy) * 0.35, dmg: a.dmg, life: 2, rot: 0 });
      }
    } else if (a.kind === 'wave') {
      G.pr.push({ k: 'wave', own: 'e', x: e.x + e.face * 80, y: GY, vx: e.face * 500, w: 52, h: 120, dmg: a.dmg, life: 1.9, pierce: false, hit: new Set(), face: e.face });
      slashArc(e, 'slashUp', '#ff5a6e', true);
    } else if (a.kind === 'smash') {
      const sx = e.x + e.face * a.reach * 0.85;
      Sound.play('shock'); addShake(e.boss ? 9 : 5); dust(sx, GY, 10); spark(sx, GY - 10, 12, '#ffd9a0', 300, 0.35); ring(sx, GY - 6, '#ffd9a0', 90, 0.3);
      if (a.shock || e.boss) {
        G.pr.push({ k: 'shock', own: 'e', x: sx, y: GY, vx: e.face * 500, w: 62, h: 46, dmg: Math.round(a.dmg * 0.6), life: 1.1, face: e.face });
        G.pr.push({ k: 'shock', own: 'e', x: sx, y: GY, vx: -e.face * 500, w: 62, h: 46, dmg: Math.round(a.dmg * 0.6), life: 0.5, face: -e.face });
      }
    } else if (a.kind === 'lightning') { /* bolts armed at start */ }
    else slashArc(e, a.style, e.boss ? '#ffb3b3' : '#ffd0a0', !!e.boss);
  }

  function meleeHit(e, a) {
    if (e.hitDone) return;
    const p = G.p;
    if (p.dead) return;
    const reach = a.reach || 100;
    const x1 = e.x - e.face * 6, x2 = e.x + e.face * reach;
    const isLow = a.style === 'sweep';
    const box = { x1: Math.min(x1, x2), x2: Math.max(x1, x2), y1: e.y - (isLow ? 62 : 138) * e.scale, y2: e.y + 4 };
    if (a.kind === 'smash') { box.x1 = Math.min(e.x, e.x + e.face * reach) - 10; box.x2 = Math.max(e.x, e.x + e.face * reach) + 10; box.y1 = e.y - 150 * e.scale; }
    if (overlap(box, playerHurtbox(p))) {
      e.hitDone = true;
      hurtPlayer(e, a.dmg, sign(p.x - e.x), a.unblock, a.unblock ? 380 : 300);
    }
  }

  // ---------------------------------------------------------------- projectiles / pickups
  function updateProjectiles(dt) {
    const p = G.p;
    for (const o of G.pr) {
      o.life -= dt;
      if (o.k === 'bolt') {
        o.t += dt;
        if (!o.struck && o.t >= o.warn) {
          o.struck = true; Sound.play('thunder'); addShake(7); G.flash = Math.max(G.flash, 0.3);
          if (Math.abs(p.x - o.x) < 44 && !p.dead) hurtPlayer(o, o.dmg, sign(p.x - o.x), true, 280);
          spark(o.x, GY - 40, 14, '#fff3b0', 320, 0.4);
        }
        if (o.struck && o.t > o.warn + 0.3) o.life = 0;
        continue;
      }
      if (o.stuck) continue;
      if (o.k === 'arrow') { o.vy += 300 * dt; o.ang = Math.atan2(o.vy, o.vx); }
      o.x += o.vx * dt; if (o.vy) o.y += o.vy * dt;
      if (o.k === 'shuriken') o.rot = (o.rot || 0) + dt * 22;
      if ((o.k === 'arrow' || o.k === 'shuriken') && o.y > GY - 3) { o.stuck = true; o.vx = 0; o.vy = 0; o.y = GY - 3; o.life = Math.min(o.life, 1.6); Sound.play('stick'); dust(o.x, GY, 2); continue; }
      if (o.k === 'shock' && Math.random() < 0.5) dust(o.x, GY, 1, -o.face);
      if (o.own === 'e') {
        if (o.pierce === false && o.hitDone) continue;
        const hb = playerHurtbox(p);
        let box;
        if (o.k === 'arrow') box = { x1: o.x - 22, x2: o.x + 22, y1: o.y - 6, y2: o.y + 6 };
        else if (o.k === 'shuriken') box = { x1: o.x - 10, x2: o.x + 10, y1: o.y - 10, y2: o.y + 10 };
        else box = { x1: o.x - o.w / 2, x2: o.x + o.w / 2, y1: o.y - o.h, y2: o.y };
        if (overlap(box, hb) && !p.dead) {
          const hurt = hurtPlayer({ x: o.x - o.vx * 0.01, k: o.k, st: undefined }, o.dmg, sign(o.vx), false, 260);
          if (!(o.k === 'wave' && o.pierce)) { o.life = 0; }
          else if (o.k === 'wave') o.life = 0;
          if (!hurt) spark(o.x, o.y - 30, 6, '#fff', 200, 0.2);
        }
      } else {
        for (const e of G.en) {
          if (e.dead || o.hit && o.hit.has(e) || e.ghosted) continue;
          const eb = enemyHurtbox(e);
          const box = o.k === 'wave' ? { x1: o.x - o.w / 2, x2: o.x + o.w / 2, y1: o.y - o.h, y2: o.y + 10 } : { x1: o.x - 14, x2: o.x + 14, y1: o.y - 8, y2: o.y + 8 };
          if (overlap(box, eb)) {
            if (o.hit) o.hit.add(e);
            hitEnemy(e, o.dmg, sign(o.vx), true, '');
            if (!o.pierce) o.life = 0;
          }
        }
      }
      if (o.x < (G.cam - 200) || o.x > G.cam + W + 200) o.life = Math.min(o.life, 0.05);
    }
    G.pr = G.pr.filter(o => o.life > 0);
  }

  function updatePickups(dt) {
    const p = G.p;
    for (const k of G.pick) {
      k.t += dt;
      if (!p.dead && Math.abs(k.x - p.x) < 38 && p.y > GY - 90) {
        k.done = true; p.hp = Math.min(p.maxhp, p.hp + 25); Sound.play('pickup'); floater(p.x, p.y - 140, '+25', '#7dff9a', 20);
        ring(p.x, p.y - 60, '#7dff9a', 70, 0.3);
      }
    }
    G.pick = G.pick.filter(k => !k.done && k.t < 25);
  }

  // ---------------------------------------------------------------- spirit (currency)
  function addSpirit(n, x, y) {
    WS.spirit += n;
    const c = Math.min(8, Math.ceil(n / 14));
    for (let i = 0; i < c; i++) G.parts.push({ k: 'coin', x: x + rnd(-12, 12), y: y + rnd(-20, 10), vx: rnd(-170, 170), vy: -rnd(160, 400), life: 1.8, max: 1.8, t: 0 });
  }

  // ---------------------------------------------------------------- patrols / encounters
  function spawnPatrols() {
    (G.room.pat || []).forEach((a, i) => {
      const id = G.rid + 'p' + i;
      if (WS.dead[id] || G.en.some(e => e.pid === id)) return;
      const e = spawnEnemy(a[0], a[1], false);
      e.home = a[1]; e.pid = id; e.aggro = false; e.face = i % 2 ? 1 : -1; e.wdir = 0; e.wt = rnd(0.4, 2);
    });
  }
  function startEnc(def, id) {
    G.enc = { def, id, gi: 0, boss: !!def.boss };
    const p = G.p, lx = clamp(p.x - (W - 210) / 2, 0, G.len - W);
    G.lock = { l: lx, r: lx + W - 210, vr: lx + W };
    G.en = G.en.filter(e => e.dead || (e.x > lx - 320 && e.x < lx + W + 320));
    for (const e of G.en) if (!e.dead) { e.aggro = true; e.entered = false; }
    Sound.setIntensity(def.boss ? 2 : 1);
    if (def.boss) {
      const bd = Data.BOSS[def.boss], fromLeft = (G.room.boss.dir || 1) < 0;
      const b = spawnEnemy(def.boss, fromLeft ? G.lock.l - 80 : G.lock.vr + 80, true); b.cd = 2.2; G.boss = b; b.aggro = true;
      b.vx = fromLeft ? 200 : -200;
      G.banner = { kind: 'boss', text: UI.t(bd.name), sub: UI.t('boss'), t: 0, dur: 3 };
      Sound.play('gong');
    } else spawnGroup();
  }
  function spawnGroup() {
    const e = G.enc, grp = e.def.groups[e.gi]; e.gi++;
    grp.forEach((t, i) => {
      const side = (i + e.gi) % 2 ? 1 : -1;
      const x = side > 0 ? G.lock.vr + 70 + i * 60 : G.lock.l - 70 - i * 60;
      const m = spawnEnemy(t, x, false); m.cd = rnd(0.8, 2.2); m.aggro = true;
    });
  }
  function updateEncounters(dt) {
    const p = G.p, R = G.room;
    if (!G.enc && !p.dead && !G.bossDead && !G.reward) {
      if (R.boss && !WS.boss[R.boss.type]) {
        const b = R.boss;
        if ((b.dir || 1) > 0 ? p.x >= b.x : p.x <= b.x) { startEnc({ boss: b.type }, 'boss'); return; }
      }
      (R.arenas || []).forEach((a, i) => {
        const id = G.rid + 'e' + i;
        if (!G.enc && !WS.cleared[id] && Math.abs(p.x - a.x) < 90) startEnc(a, id);
      });
    }
    if (G.enc && !G.enc.boss) {
      const alive = G.en.filter(e => !e.dead).length;
      if (G.enc.gi < G.enc.def.groups.length && alive <= 1) spawnGroup();
      else if (G.enc.gi >= G.enc.def.groups.length && alive === 0) {
        WS.cleared[G.enc.id] = 1; G.enc = null; G.lock = null; Sound.setIntensity(0); saveWorld();
      }
    }
  }

  // ---------------------------------------------------------------- loading UI
  function setProgress(p, msg) {
    const f = document.getElementById('load-fill'); if (f) f.style.width = Math.round(clamp(p, 0, 1) * 100) + '%';
    if (msg) document.getElementById('load-msg').textContent = msg;
  }
  function fatal(err) {
    console.error(err);
    G.mode = 'loading'; G.building = false; G.trans = false; UI.show('loading');
    document.getElementById('load-msg').textContent = UI.t('loadFail') + (err && err.message ? ': ' + err.message : '');
    const b = document.getElementById('load-retry'); b.classList.remove('hidden'); b.onclick = () => location.reload();
  }
  window.addEventListener('error', e => { if (G.mode === 'loading' || G.trans) fatal(e.error || { message: e.message }); });
  window.addEventListener('unhandledrejection', e => { if (G.mode === 'loading' || G.trans) fatal(e.reason); });

  // ---------------------------------------------------------------- save / load
  function loadWorldSave() {
    const s = UI.S.world;
    WS = World.fresh();
    if (s && typeof s === 'object') {
      Object.assign(WS, s);
      WS.up = Object.assign({ vit: 0, blade: 0, focus: 0, gourd: 0 }, s.up || {});
      ['lit', 'abil', 'boss', 'chest', 'tab', 'vis', 'dead', 'cleared'].forEach(k => { if (!WS[k] || typeof WS[k] !== 'object') WS[k] = {}; });
      if (!World.rooms[WS.room]) WS.room = 'a1';
      if (!World.rooms[WS.bf]) WS.bf = 'a1';
    }
  }
  const hasSave = () => !!(UI.S.world && UI.S.world.v === 2 && UI.S.world.started);
  function saveWorld() {
    const p = G.p;
    if (p && G.room && !p.dead) { WS.room = G.rid; WS.px = p.x; WS.hp = p.hp; WS.ki = p.ki; }
    WS.started = true; UI.S.world = WS; UI.save();
  }

  // ---------------------------------------------------------------- interactions
  function updateNear() {
    const p = G.p; G.near = null;
    if (G.mode !== 'play' || p.dead || G.lock || G.trans || p.st === 'heal') return;
    let best = null, bd = 74;
    for (const o of G.objs) {
      if (o.k === 'lost' || (o.k === 'chest' && o.open)) continue;
      const dy = Math.abs(p.y - (GY - (o.y || 0))), d = Math.abs(p.x - o.x);
      if (dy < 50 && d < bd) { bd = d; best = o; }
    }
    G.near = best;
    document.body.classList.toggle('can-act', !!best);
    const hn = document.getElementById('heal-n'); if (hn && hn.textContent !== String(WS.flask)) hn.textContent = WS.flask;
    if (best) {
      const lab = best.k === 'fire' ? (best.lit ? 'rest' : 'lightFire') : best.k === 'chest' ? 'open' : best.k === 'tab' ? 'read' : 'enter';
      G.nearLabel = UI.t(lab);
    }
  }
  function enemiesNear() { return G.en.some(e => !e.dead && (e.aggro || e.home === undefined) && Math.abs(e.x - G.p.x) < 700); }
  function doInteract(o) {
    switch (o.k) {
      case 'fire': interactFire(o); break;
      case 'chest': openChest(o); break;
      case 'tab': showDialog(o); break;
      case 'door':
        if (o.need && !WS.abil[o.need]) { UI.toast(UI.t('locked'), 1200); Sound.play('seal'); break; }
        Sound.play('door'); gotoRoom(o.to, { door: { at: o.at, aty: o.aty || 0 } }); break;
    }
  }
  function showDialog(o) {
    const el = document.getElementById('dialog');
    if (G.dlg && G.dlg.o === o) { hideDialog(); return; }
    G.dlg = { o }; WS.tab[o.t] = 1; Sound.play('click');
    el.textContent = UI.t('tt_' + o.t); el.classList.add('on');
  }
  function hideDialog() { G.dlg = null; const el = document.getElementById('dialog'); if (el) el.classList.remove('on'); }

  function item(key) {
    G.banner = { kind: 'item', text: UI.t('i_' + key), sub: UI.t('d_' + key), t: 0, dur: 4.4 };
    Sound.play('item'); G.flash = 0.3; saveWorld();
  }
  function giveReward(r, x, y) {
    const p = G.p;
    if (r.k === 'spirit') { addSpirit(r.n, x, y); Sound.play('coin'); UI.toast('+' + r.n + ' ' + UI.t('spirit'), 1600); }
    else if (r.k === 'shard') { WS.shards++; p.maxhp = World.maxHp(WS); p.hp = p.maxhp; item('shard'); }
    else if (r.k === 'flask') { if (WS.up.gourd < 3) { WS.up.gourd++; WS.flask = World.maxFlask(WS); item('flask'); } else addSpirit(400, x, y); }
    else if (r.k === 'abil') { WS.abil[r.a] = 1; item(r.a); }
  }
  function openChest(o) {
    o.open = true; WS.chest[o.id] = 1; Sound.play('open');
    spark(o.x, GY - (o.y || 0) - 30, 20, '#ffe9a8', 380, 0.6); ring(o.x, GY - (o.y || 0) - 30, '#ffd24a', 100, 0.4);
    giveReward(o.r, o.x, GY - (o.y || 0) - 40); saveWorld();
  }

  // ---------------------------------------------------------------- bonfire
  function restoreAtFire() {
    const p = G.p; p.maxhp = World.maxHp(WS); p.hp = p.maxhp; p.ghost = p.hp; p.ki = Math.max(p.ki, 60);
    WS.flask = World.maxFlask(WS); WS.dead = {}; WS.cleared = {};
  }
  function interactFire(o) {
    const p = G.p;
    if (enemiesNear()) { UI.toast(UI.t('foesNear'), 1500); Sound.play('seal'); return; }
    if (!o.lit) {
      o.lit = true; WS.lit[G.rid] = 1; Sound.play('ignite'); G.flash = 0.35;
      G.banner = { kind: 'fire', text: UI.t('fireLit'), sub: UI.t('r_' + G.rid), t: 0, dur: 3 };
      ring(o.x, GY - 30, '#ffb060', 140, 0.6); spark(o.x, GY - 30, 30, '#ffd29a', 420, 0.8);
    } else Sound.play('rest');
    WS.bf = G.rid; restoreAtFire();
    G.en = G.en.filter(e => e.boss); spawnPatrols();
    p.st = 'rest'; p.vx = 0; p.face = sign(o.x - p.x); G.restX = o.x - 52; G.restFx = o.x; hideDialog();
    saveWorld(); openRest();
  }
  function openRest() {
    G.mode = 'rest'; Input.clear(); document.body.classList.remove('playing', 'can-act');
    document.getElementById('rest-title').textContent = UI.t('r_' + G.rid); document.getElementById('rest-spirit').textContent = WS.spirit; showRestView('menu'); UI.show('rest');
  }
  function closeRest() {
    if (G.mode !== 'rest') return;
    UI.hideAll(); G.mode = 'play'; G.p.st = 'idle'; G.p.inv = 0.3; document.body.classList.add('playing'); saveWorld();
  }
  function buildRestPanel() {
    document.getElementById('rest-title').textContent = UI.t('r_' + G.rid);
    document.getElementById('rest-spirit').textContent = WS.spirit;
    const up = document.getElementById('rest-up'); up.innerHTML = '';
    ['vit', 'blade', 'focus', 'gourd'].forEach(k => {
      const U = World.UPGRADES[k], lv = WS.up[k], max = U.cost.length, cost = U.cost[lv];
      const b = document.createElement('button');
      b.className = 'up' + (lv >= max ? ' maxed' : WS.spirit < cost ? ' poor' : '');
      let pips = ''; for (let i = 0; i < max; i++) pips += `<i class="${i < lv ? 'on' : ''}"></i>`;
      b.innerHTML = `<span class="un">${UI.t('u_' + k)}</span><span class="ud">${UI.t('ud_' + k)}</span><span class="pips">${pips}</span><span class="uc">${lv >= max ? UI.t('maxed') : cost}</span>`;
      b.addEventListener('click', () => buyUpgrade(k));
      up.appendChild(b);
    });
  }
  function showRestView(v) {
    document.getElementById('rest-menu').classList.toggle('hidden', v !== 'menu'); document.getElementById('rest-offer').classList.toggle('hidden', v !== 'offer');
    if (v === 'offer') buildRestPanel();
  }
  function buyUpgrade(k) {
    const U = World.UPGRADES[k], lv = WS.up[k], cost = U.cost[lv];
    if (lv >= U.cost.length) return;
    if (WS.spirit < cost) { Sound.play('seal'); UI.toast(UI.t('noSpirit'), 1200); return; }
    WS.spirit -= cost; WS.up[k]++; Sound.play('pickup');
    const p = G.p;
    if (k === 'vit') { p.maxhp = World.maxHp(WS); p.hp = p.maxhp; p.ghost = p.hp; }
    if (k === 'gourd') WS.flask = World.maxFlask(WS);
    saveWorld(); buildRestPanel();
  }

  // ---------------------------------------------------------------- rooms
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  async function gotoRoom(rid, spec) {
    spec = spec || {};
    if (G.trans) return;
    G.trans = true; G.building = true;
    try {
      Input.clear(); hideDialog(); document.body.classList.remove('can-act');
      if (spec.fromMenu) { G.mode = 'loading'; UI.show('loading'); setProgress(0, UI.t('loading')); document.getElementById('load-retry').classList.add('hidden'); }
      else { G.mode = 'trans'; G.fadeT = 1; await sleep(spec.respawn ? 900 : 230); }
      await sleep(20);
      const R = World.rooms[rid];
      if (Art.themeIdx() !== R.theme) {
        const ok = await Art.build(R.theme, W, 1, pr => { if (spec.fromMenu) setProgress(pr); });
        if (!ok) { G.mode = 'play'; G.fadeT = 0; return; }
      }
      setupRoom(rid, spec);
      document.body.classList.add('playing'); document.getElementById('btn-pause').classList.remove('hidden');
      if (spec.fromMenu) { UI.hideAll(); G.fade = 1; }
      G.fadeT = 0; G.mode = 'play';
    } catch (err) { fatal(err); } finally { G.trans = false; G.building = false; }
  }
  function setupRoom(rid, spec) {
    const R = World.rooms[rid], prevReg = G.room ? G.room.reg : -1, first = !WS.vis[rid];
    G.rid = rid; G.room = R; G.len = R.len; G.theme = R.theme; G.plats = R.plats || [];
    G.en = []; G.pr = []; G.parts = []; G.pick = []; G.fl = []; G.arcs = []; G.lock = null; G.enc = null; G.boss = null; G.bossDead = false; G.reward = null; G.foot = [];
    G.slow = 0; G.slowT = 0; G.freeze = 0; G.flash = 0; G.flashRed = 0; G.zoom = 1; G.overT = 0; G.winT = 0; G.combo = 0; G.comboT = 0; G.shake = 0;
    hideDialog(); G.near = null;
    // interactive objects
    G.objs = [];
    if (R.fire !== undefined) G.objs.push({ k: 'fire', x: R.fire, y: 0, lit: !!WS.lit[rid] });
    (R.chests || []).forEach(c => G.objs.push({ k: 'chest', x: c.x, y: c.y || 0, id: c.id, r: c.r, open: !!WS.chest[c.id] }));
    (R.tabs || []).forEach(t => G.objs.push({ k: 'tab', x: t.x, y: 0, t: t.t }));
    (R.doors || []).forEach(d => G.objs.push({ k: 'door', x: d.x, y: d.y || 0, to: d.to, at: d.at, aty: d.aty || 0, need: d.need }));
    if (WS.lost && WS.lost.room === rid) G.objs.push({ k: 'lost', x: WS.lost.x, y: WS.lost.y || 0, amt: WS.lost.amt });
    // player
    const p = G.p || (G.p = makePlayer());
    Object.assign(p, { vx: 0, vy: 0, st: 'idle', stT: 0, dead: false, blocking: false, trail: [], alpha: 1, expr: '', inv: 0.6, dashT: 0, hurtT: 0, onGround: true, y: GY, sx: 1, sy: 1, rot: 0, jumps: 0, walkIn: 0, airDash: true, bounced: false, trailOn: false, shine: false });
    p.maxhp = World.maxHp(WS);
    if (spec.door) { p.x = spec.door.at; p.y = GY - spec.door.aty; p.face = spec.door.at < R.len / 2 ? 1 : -1; }
    else if (spec.side) { p.x = spec.side === 'L' ? 6 : R.len - 6; p.face = spec.side === 'L' ? 1 : -1; p.walkIn = 0.5; }
    else if (spec.bf) { p.x = R.fire - 80; p.face = 1; }
    else if (spec.pos) { p.x = clamp(WS.px || 150, 40, R.len - 40); p.hp = clamp(WS.hp || p.maxhp, 1, p.maxhp); p.ki = WS.ki || 0; }
    else { p.x = R.spawn || 150; p.face = 1; p.hp = p.maxhp; p.ki = 0; }
    p.ghost = p.hp;
    if (spec.bf) { restoreAtFire(); if (spec.travel) { WS.bf = rid; const f = G.objs.find(o => o.k === 'fire'); if (f) f.lit = true; } }
    spawnPatrols();
    Sound.setIntensity(0);
    if (G.musicTheme !== R.theme) { Sound.startMusic(R.theme); G.musicTheme = R.theme; }
    G.cam = clamp(p.x - W * 0.42, 0, Math.max(0, G.len - W)); G.camY = 0;
    if (!spec.respawn && (first || prevReg !== R.reg)) G.banner = { kind: 'area', text: UI.t('r_' + rid), sub: UI.t(World.REGION_NAMES[R.reg]), t: 0, dur: 3.6 };
    else if (!spec.respawn && !first) G.banner = { kind: 'area', text: UI.t('r_' + rid), sub: '', t: 0, dur: 2.2, small: true };
    WS.vis[rid] = 1; G.hudReset = true;
    if (!UI.S.seen) { UI.S.seen = true; UI.save(); UI.toast(UI.t('hMoveT'), 3600); }
    saveWorld();
  }
  function checkExits() {
    const p = G.p;
    if (G.lock || p.dead || G.trans || G.reward) return;
    const ax = Input.axis();
    for (const side of ['L', 'R']) {
      const e = G.room.exits[side];
      const atEdge = side === 'L' ? p.x <= 30 : p.x >= G.len - 30;
      if (!atEdge || !e) continue;
      const push = side === 'L' ? (ax < -0.2 || p.vx < -80) : (ax > 0.2 || p.vx > 80);
      if (!push) continue;
      if (World.sealed(G.rid, side, WS)) {
        if (!(G.sealT > 0)) { G.sealT = 1.6; UI.toast(UI.t('sealed'), 1500); Sound.play('seal'); addShake(3); }
        continue;
      }
      G.p.vx = 0; gotoRoom(e.to, { side: World.arrivalSide(G.rid, e.to) }); return;
    }
  }
  function collectLost() {
    const p = G.p;
    for (const o of G.objs) {
      if (o.k !== 'lost' || o.done) continue;
      if (Math.abs(p.x - o.x) < 60 && Math.abs(p.y - (GY - (o.y || 0))) < 130) {
        o.done = true; WS.lost = null; addSpirit(o.amt, o.x, GY - 60); Sound.play('item'); ring(o.x, GY - 60, '#bfe3ff', 120, 0.5);
        UI.toast(UI.t('lostBack') + ' +' + o.amt, 2200); saveWorld();
      }
    }
    G.objs = G.objs.filter(o => !o.done);
  }
  function respawn() {
    if (G.trans) return;
    const p = G.p;
    if (WS.spirit > 0) WS.lost = { room: G.rid, x: clamp(p.x, 60, G.len - 60), y: Math.max(0, GY - p.y), amt: WS.spirit };
    WS.spirit = 0; WS.deaths++; WS.dead = {}; WS.cleared = {}; G.musicTheme = -1; Sound.stopMusic();
    UI.S.world = WS; UI.save();
    gotoRoom(WS.bf, { bf: true, respawn: true });
  }
  function bossVictory() {
    const type = G.room.boss.type, rw = World.BOSS_REWARD[type];
    WS.boss[type] = 1; G.enc = null; G.lock = null; G.boss = null; G.bossDead = false; Sound.setIntensity(0);
    G.p.st = 'idle'; G.p.inv = 1;
    G.banner = { kind: 'victory', text: UI.t('felled'), sub: UI.t(Data.BOSS[type].name), t: 0, dur: 3.4 };
    G.reward = { r: rw, t: 2.4 }; saveWorld();
  }
  function showEnd() {
    WS.ended = true; saveWorld(); G.mode = 'end'; Input.clear(); document.body.classList.remove('playing', 'can-act');
    document.getElementById('btn-pause').classList.add('hidden'); UI.show('end');
  }

  // ---------------------------------------------------------------- game flow
  function newGame() {
    if (G.building) return;
    WS = World.fresh(); WS.started = true; UI.S.world = WS; UI.save();
    G.p = null; G.room = null; G.musicTheme = -1; G.fade = 1;
    gotoRoom('a1', { fromMenu: true });
  }
  function continueGame() {
    if (G.building) return;
    loadWorldSave(); G.p = null; G.room = null; G.musicTheme = -1; G.fade = 1;
    gotoRoom(WS.room, { fromMenu: true, pos: true });
  }
  function pause() {
    if (G.mode !== 'play') return;
    G.mode = 'pause'; Input.clear(); document.body.classList.remove('playing', 'can-act'); Sound.stopMusic(); G.musicTheme = -1; saveWorld(); UI.show('pause');
  }
  function resume() {
    if (G.mode !== 'pause') return;
    UI.hideAll(); G.mode = 'play'; document.body.classList.add('playing'); Sound.startMusic(G.theme); G.musicTheme = G.theme; Sound.setIntensity(G.enc ? (G.enc.boss ? 2 : 1) : 0);
  }
  function toMenu() {
    if (G.p && G.room) saveWorld();
    G.mode = 'menu'; Input.clear(); Sound.stopMusic(); G.musicTheme = -1; hideDialog(); document.body.classList.remove('playing', 'ki-full', 'can-act'); document.getElementById('btn-pause').classList.add('hidden');
    G.fadeT = 0; G.fade = 0; G.en = []; G.pr = []; G.objs = []; G.plats = []; G.lock = null; G.enc = null; G.boss = null;
    if (Art.themeIdx() !== 0) Art.build(0, W, 1).then(ok => { if (ok) G.theme = 0; }).catch(fatal);
    G.menuP = makePlayer(); G.menuP.x = 0;
    showMenu(); Sound.startMusic(0);
  }
  function showMenu() {
    document.getElementById('menu-continue').classList.toggle('hidden', !hasSave());
    UI.show('menu');
  }

  // ---------------------------------------------------------------- map & journal
  const REG_COL = ['#5f8fc4', '#d46a46', '#9fc6ea', '#c04a68'];
  function openMap() {
    if (G.mode !== 'pause') return;
    MAPTRAVEL = false; document.getElementById('journal').classList.remove('hidden'); document.getElementById('map-title').textContent = UI.t('map'); mapTravelUI();
    UI.show('map'); drawMap();
    const A = [['dj', 'i_dj'], ['ad', 'i_ad'], ['whet', 'i_whet']];
    const rows = A.map(a => `<li class="${WS.abil[a[0]] ? 'got' : ''}"><b>${WS.abil[a[0]] ? UI.t(a[1]) : '???'}</b><span>${WS.abil[a[0]] ? UI.t('d_' + a[0]) : ''}</span></li>`).join('');
    const mm = Math.floor(WS.time / 60), hh = Math.floor(mm / 60);
    const stats = [[UI.t('explored'), World.explored(WS) + '%'], [UI.t('shards'), WS.shards + ' / 5'], [UI.t('spirit'), WS.spirit], [UI.t('kills'), WS.kills], [UI.t('deaths'), WS.deaths], [UI.t('time'), (hh ? hh + ':' : '') + String(mm % 60).padStart(2, '0') + 'm']]
      .map(r => `<span>${r[0]}</span><span>${r[1]}</span>`).join('');
    document.getElementById('journal').innerHTML = `<ul class="abil">${rows}</ul><div class="stats">${stats}</div>`;
  }
  // ---- world map: every region is a row, every room a box whose width follows its real length
  const REG_TINT = ['#86a9c4', '#dd9467', '#c7dcea', '#c96a7c'];
  const MW = 800, MH = 420;
  let MAPN = [], MAPSEL = null, MAPTRAVEL = false;
  function mapLayout(w, padX, gap) {
    const regs = [0, 1, 2, 3].map(r => Object.keys(World.rooms).filter(id => World.rooms[id].reg === r && !World.rooms[id].secret).sort());
    const sums = regs.map(ids => ids.reduce((a, id) => a + World.rooms[id].len, 0));
    const S = (w - padX * 2 - 3 * gap) / Math.max.apply(null, sums);
    return { regs, S, gap, padX };
  }
  function roomBox(id, L, rowY, rh) {
    const R = World.rooms[id], ids = L.regs[R.reg];
    if (!R.secret) { let x = L.padX; for (const o of ids) { if (o === id) break; x += World.rooms[o].len * L.S + L.gap; } return { x, y: rowY, w: R.len * L.S, h: rh }; }
    const par = ids.find(o => (World.rooms[o].doors || []).some(d => d.to === id)), pb = roomBox(par, L, rowY, rh), d = World.rooms[par].doors.find(d => d.to === id);
    const w = R.len * L.S; return { x: clamp(pb.x + d.x * L.S - w / 2, L.padX, MW - L.padX - w), y: rowY + rh + 14, w, h: rh * 0.62, par, dx: pb.x + d.x * L.S };
  }
  function flamePath(c, x, y, s) { c.beginPath(); c.moveTo(x, y + 5 * s); c.bezierCurveTo(x - 5 * s, y + 4 * s, x - 4 * s, y - 2 * s, x, y - 7 * s); c.bezierCurveTo(x + 1 * s, y - 3 * s, x + 5 * s, y - 1 * s, x + 4.2 * s, y + 3 * s); c.bezierCurveTo(x + 3 * s, y + 5.5 * s, x - 3 * s, y + 5.5 * s, x, y + 5 * s); c.closePath(); }
  function drawMap() {
    const cvm = document.getElementById('map-canvas'); if (!cvm) return;
    const c = cvm.getContext('2d'); c.setTransform(cvm.width / MW, 0, 0, cvm.height / MH, 0, 0);
    c.clearRect(0, 0, MW, MH);
    // parchment
    const pg = c.createRadialGradient(MW / 2, MH / 2, 80, MW / 2, MH / 2, MW * 0.62); pg.addColorStop(0, '#e6d8b4'); pg.addColorStop(0.7, '#d0bc8c'); pg.addColorStop(1, '#a98d58');
    c.fillStyle = pg; c.beginPath(); c.roundRect(0, 0, MW, MH, 14); c.fill();
    c.save(); c.clip(); c.globalAlpha = 0.07; c.strokeStyle = '#5b3d1c'; c.lineWidth = 1;
    for (let i = 0; i < 70; i++) { const yy = (i * 53.7) % MH, xx = (i * 97.3) % MW; c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx + 40 + (i * 13) % 90, yy + ((i * 7) % 5) - 2); c.stroke(); }
    c.restore(); c.globalAlpha = 1;
    c.strokeStyle = '#3b2a18'; c.lineWidth = 2.2; c.beginPath(); c.roundRect(7, 7, MW - 14, MH - 14, 10); c.stroke(); c.lineWidth = 0.9; c.beginPath(); c.roundRect(12, 12, MW - 24, MH - 24, 8); c.stroke();
    const seen = id => !!WS.vis[id], adj = new Set();
    Object.keys(World.rooms).forEach(id => { if (!seen(id)) return; const R = World.rooms[id]; ['L', 'R'].forEach(s => { if (R.exits[s]) adj.add(R.exits[s].to); }); });
    const L = mapLayout(MW, 30, 9), rh = 40, top = 34, rowStep = 92;
    MAPN = []; const pulse = 0.5 + 0.5 * Math.sin(G.t * 4);
    c.textBaseline = 'alphabetic';
    for (let r = 0; r < 4; r++) {
      const rowY = top + r * rowStep, ids = L.regs[r], any = ids.some(seen);
      c.fillStyle = any ? '#3b2a18' : 'rgba(59,42,24,0.4)'; c.font = `700 11px ${FONT}`; c.textAlign = 'left';
      c.fillText((['I', 'II', 'III', 'IV'][r]) + '  ' + (any ? UI.t(World.REGION_NAMES[r]) : '???'), L.padX, rowY - 6);
      c.strokeStyle = 'rgba(59,42,24,0.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(L.padX, rowY - 3); c.lineTo(MW - L.padX, rowY - 3); c.stroke();
      const all = ids.concat(Object.keys(World.rooms).filter(id => World.rooms[id].reg === r && World.rooms[id].secret));
      // links first
      all.forEach(id => {
        if (!seen(id)) return; const b = roomBox(id, L, rowY, rh), R = World.rooms[id]; c.strokeStyle = '#3b2a18'; c.lineWidth = 2;
        if (!R.secret) { const to = R.exits.R && R.exits.R.to; if (to && World.rooms[to].reg === r) { const nb = roomBox(to, L, rowY, rh); c.beginPath(); c.moveTo(b.x + b.w, b.y + rh - 8); c.lineTo(nb.x, b.y + rh - 8); c.stroke(); } }
        else { c.setLineDash([3, 3]); c.beginPath(); c.moveTo(b.dx, rowY + rh); c.lineTo(b.x + b.w / 2, b.y); c.stroke(); c.setLineDash([]); }
      });
      all.forEach(id => {
        const R = World.rooms[id], b = roomBox(id, L, rowY, rh), here = id === G.rid;
        const known = seen(id), ghost = !known && adj.has(id) && !R.secret;
        if (!known && !ghost) return;
        c.beginPath(); c.roundRect(b.x, b.y, b.w, b.h, 4);
        if (known) {
          c.fillStyle = REG_TINT[r]; c.globalAlpha = 0.7; c.fill(); c.globalAlpha = 1;
          const sg = c.createLinearGradient(0, b.y, 0, b.y + b.h); sg.addColorStop(0, 'rgba(255,255,255,0.18)'); sg.addColorStop(1, 'rgba(0,0,0,0.18)'); c.fillStyle = sg; c.fill();
          c.strokeStyle = '#2b1d10'; c.lineWidth = 1.8; c.stroke();
          c.strokeStyle = 'rgba(43,29,16,0.55)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(b.x + 2, b.y + b.h - 7); c.lineTo(b.x + b.w - 2, b.y + b.h - 7); c.stroke();
          (R.plats || []).forEach(p => { c.fillStyle = 'rgba(43,29,16,0.5)'; c.fillRect(b.x + p.x * L.S, b.y + b.h - 7 - Math.min(14, p.y * 0.07), p.w * L.S, 1.6); });
          if (R.arenas) R.arenas.forEach(a => { c.fillStyle = WS.cleared[id + 'e' + R.arenas.indexOf(a)] ? 'rgba(43,29,16,0.3)' : '#8e1d22'; c.fillRect(b.x + a.x * L.S - 1.5, b.y + 4, 3, 5); });
          (R.chests || []).forEach(ch => { if (WS.chest[ch.id]) return; c.fillStyle = '#b8861b'; c.strokeStyle = '#2b1d10'; c.lineWidth = 1; const cx = b.x + ch.x * L.S; c.fillRect(cx - 3, b.y + b.h - 15, 6, 5); c.strokeRect(cx - 3, b.y + b.h - 15, 6, 5); });
          (R.doors || []).forEach(d => { if (R.secret && d.x < 200) { c.fillStyle = '#2b1d10'; c.fillRect(b.x + d.x * L.S - 2, b.y + b.h - 15, 4, 8); return; } c.fillStyle = '#2b1d10'; c.beginPath(); c.moveTo(b.x + d.x * L.S, b.y + b.h - 17); c.lineTo(b.x + d.x * L.S + 3.5, b.y + b.h - 9); c.lineTo(b.x + d.x * L.S - 3.5, b.y + b.h - 9); c.fill(); });
          if (R.boss && !WS.boss[R.boss.type]) { const bx = b.x + R.boss.x * L.S; c.fillStyle = '#a3171d'; c.beginPath(); c.arc(bx, b.y + b.h / 2 - 3, 6.5, 0, 7); c.fill(); c.strokeStyle = '#2b1d10'; c.lineWidth = 1.2; c.stroke(); c.strokeStyle = '#f2e6c6'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(bx - 3, b.y + b.h / 2 - 6); c.lineTo(bx + 3, b.y + b.h / 2); c.moveTo(bx + 3, b.y + b.h / 2 - 6); c.lineTo(bx - 3, b.y + b.h / 2); c.stroke(); }
          if (R.fire !== undefined) {
            const fx = b.x + R.fire * L.S, fy = b.y + b.h - 16, lit = !!WS.lit[id];
            if (lit) { const gl = c.createRadialGradient(fx, fy, 1, fx, fy, 16); gl.addColorStop(0, 'rgba(255,170,60,0.75)'); gl.addColorStop(1, 'rgba(255,170,60,0)'); c.fillStyle = gl; c.fillRect(fx - 16, fy - 16, 32, 32); }
            flamePath(c, fx, fy, 1.15); c.fillStyle = lit ? '#e8661c' : 'rgba(43,29,16,0.15)'; c.fill(); c.strokeStyle = '#2b1d10'; c.lineWidth = 1.3; c.stroke();
            if (MAPTRAVEL && lit) { MAPN.push({ id, x: fx - 16, y: fy - 16, w: 32, h: 32, cx: fx, cy: fy }); }
          }
          if (b.w > 60) { c.fillStyle = '#2b1d10'; c.font = `700 9.5px ${FONT}`; c.textAlign = 'left'; const nm = UI.t('r_' + id); if (c.measureText(nm).width < b.w - 8) c.fillText(nm, b.x + 4, b.y + 11); }
          if (here) {
            c.strokeStyle = `rgba(193,39,45,${0.6 + 0.4 * pulse})`; c.lineWidth = 2.4; c.beginPath(); c.roundRect(b.x - 3, b.y - 3, b.w + 6, b.h + 6, 6); c.stroke();
            const px = b.x + clamp(G.p.x / G.len, 0, 1) * b.w; c.fillStyle = '#c1272d'; c.beginPath(); c.arc(px, b.y + b.h - 11, 3.6, 0, 7); c.fill(); c.strokeStyle = '#fff4d8'; c.lineWidth = 1.3; c.stroke();
          }
        } else {
          c.fillStyle = 'rgba(43,29,16,0.08)'; c.fill(); c.setLineDash([4, 3]); c.strokeStyle = 'rgba(43,29,16,0.55)'; c.lineWidth = 1.3; c.stroke(); c.setLineDash([]);
          c.fillStyle = 'rgba(43,29,16,0.55)'; c.font = `700 16px ${FONT}`; c.textAlign = 'center'; c.fillText('?', b.x + b.w / 2, b.y + b.h / 2 + 6);
        }
      });
    }
    // travel selection
    if (MAPTRAVEL) MAPN.forEach(n => {
      const sel = n.id === MAPSEL, here = n.id === G.rid;
      c.strokeStyle = sel ? '#a3171d' : here ? 'rgba(43,29,16,0.4)' : `rgba(163,23,29,${0.35 + 0.35 * pulse})`; c.lineWidth = sel ? 2.6 : 1.6;
      c.beginPath(); c.arc(n.cx, n.cy - 1, sel ? 14 : 11.5 + pulse * 1.2, 0, 7); c.stroke();
    });
    // legend
    c.font = `600 10.5px ${FONT}`; c.fillStyle = '#3b2a18'; c.textAlign = 'left';
    let lx = L.padX; const ly = MH - 22;
    flamePath(c, lx + 4, ly, 0.9); c.fillStyle = '#e8661c'; c.fill(); c.strokeStyle = '#2b1d10'; c.lineWidth = 1; c.stroke(); c.fillStyle = '#3b2a18'; c.fillText(UI.t('bonfire'), lx + 14, ly + 4); lx += 30 + c.measureText(UI.t('bonfire')).width;
    c.fillStyle = '#a3171d'; c.beginPath(); c.arc(lx + 4, ly, 4.5, 0, 7); c.fill(); c.fillStyle = '#3b2a18'; c.fillText(UI.t('boss'), lx + 14, ly + 4); lx += 30 + c.measureText(UI.t('boss')).width;
    c.fillStyle = '#b8861b'; c.fillRect(lx, ly - 3, 7, 6); c.strokeStyle = '#2b1d10'; c.strokeRect(lx, ly - 3, 7, 6);
  }
  function mapPointer(e) {
    if (!MAPTRAVEL) return;
    const cvm = document.getElementById('map-canvas'), r = cvm.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * MW, y = (e.clientY - r.top) / r.height * MH;
    let best = null, bd = 1e9; MAPN.forEach(n => { const d = Math.hypot(x - n.cx, y - n.cy); if (d < 24 && d < bd) { bd = d; best = n; } });
    if (best && best.id !== G.rid) { MAPSEL = best.id; Sound.play('click'); mapTravelUI(); }
  }
  function mapTravelUI() {
    const go = document.getElementById('map-go'); go.classList.toggle('hidden', !MAPTRAVEL);
    go.disabled = !MAPSEL; document.getElementById('map-go-t').textContent = MAPSEL ? UI.t('travel') + ': ' + UI.t('r_' + MAPSEL) : UI.t('pickFire');
  }
  function openTravelMap() {
    MAPTRAVEL = true; MAPSEL = null; document.getElementById('journal').classList.add('hidden'); document.getElementById('map-title').textContent = UI.t('travel');
    UI.show('map'); mapTravelUI(); drawMap();
  }
  function travelGo() {
    if (!MAPSEL) return; const id = MAPSEL; MAPTRAVEL = false; MAPSEL = null; Sound.play('click'); UI.hideAll(); WS.bf = id; G.p.st = 'idle'; gotoRoom(id, { bf: true, travel: true });
  }

  document.getElementById('map-canvas').addEventListener('pointerdown', mapPointer);
  // ---------------------------------------------------------------- main update
  function update(dt) {
    G.t += dt;
    if (UI.cur === 'map') drawMap();
    if (G.mode === 'play') {
      if (G.freeze > 0) { G.freeze -= dt; updateFx(dt); return; }
      if (G.slowT > 0) { G.slowT -= dt; dt *= G.slow; }
      WS.time += dt; if (G.sealT > 0) G.sealT -= dt;
      updatePlayer(dt);
      updateEncounters(dt);
      for (const e of G.en) updateEnemy(e, dt);
      G.en = G.en.filter(e => !(e.dead && e.deadT > 1.6));
      updateProjectiles(dt); updatePickups(dt);
      updateNear(); collectLost(); checkExits();
      if (G.dlg && Math.abs(G.p.x - G.dlg.o.x) > 170) hideDialog();
      if (G.reward) { G.reward.t -= dt; if (G.reward.t <= 0) { const r = G.reward.r; G.reward = null; if (r.k === 'end') showEnd(); else giveReward(r, G.p.x, G.p.y - 80); } }
      // player/enemy body separation
      const p = G.p;
      if (p.onGround && p.st !== 'dash' && !p.dead) for (const e of G.en) {
        if (e.dead || !e.onGround) continue;
        const d = p.x - e.x, min = 30 * e.scale;
        if (Math.abs(d) < min) { const push = (min - Math.abs(d)) * 0.5; p.x += sign(d || -p.face) * push * 0.5; }
      }
      boundPlayer(p);
      // combo timer
      if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) G.combo = 0; }
      // camera
      let target = p.x - W * 0.42 + p.face * 40;
      if (G.lock) target = G.lock.l;
      target = clamp(target, 0, G.len - W);
      G.cam += (target - G.cam) * Math.min(1, dt * (G.lock ? 8 : 6));
      G.cam = clamp(G.cam, 0, G.len - W);
      G.camY += (clamp((GY - p.y) * 0.3, 0, 110) - G.camY) * Math.min(1, dt * 5);
      if (p.dead) { G.overT += dt / Math.max(0.3, G.slowT > 0 ? G.slow : 1); if (G.overT > 1.6) { G.overT = -1e9; respawn(); } }
      if (G.bossDead) { G.clearT += dt / Math.max(0.2, G.slowT > 0 ? G.slow : 1); if (G.clearT > 3) { G.bossDead = false; G.p.st = 'win'; G.winT = 0; } }
      if (G.p.st === 'win') { G.winT += dt; if (G.winT > 1) { G.winT = -1e9; bossVictory(); return; } }
      Art.update(dt, W);
      updateFx(dt);
    } else if (G.mode === 'rest') {
      Art.update(dt, W); updateFx(dt); const p = G.p; p.animT += dt; p.pose = Rig.mix(p.pose, Rig.POSE.kneel, 1 - Math.exp(-dt * 8)); p.x += (G.restX - p.x) * Math.min(1, dt * 4); p.face = 1; G.cam += (clamp(G.restFx - W * 0.3, 0, Math.max(0, G.len - W)) - G.cam) * Math.min(1, dt * 3);
    } else if (G.mode === 'menu' || G.mode === 'pause' || G.mode === 'end' || G.mode === 'trans') {
      if (G.mode === 'trans' && G.p && G.p.dead) { G.p.stT += dt; }
      if (G.mode === 'menu') { G.menuCam += dt * 28; Art.update(dt, W); updateFx(dt); const mp = G.menuP; if (mp) { mp.animT += dt; mp.pose = Object.assign({}, Rig.POSE.idle, { lean: Rig.POSE.idle.lean + Math.sin(mp.animT * 2.4) * 0.03 }); } }
    }
    if (G.zoom > 1) G.zoom = Math.max(1, G.zoom - (G.zoom - 1) * Math.min(1, dt * 5) - dt * 0.02);
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 30);
    if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 1.8);
    if (G.flashRed > 0) G.flashRed = Math.max(0, G.flashRed - dt * 1.8);
    if (G.banner) { G.banner.t += dt; if (G.banner.t > 3) G.banner = null; }
  }

  function updateFx(dt) {
    Sprite.fxUpdate(dt);
    for (const k of G.parts) {
      k.life -= dt;
      if (k.k === 'weapon') {
        k.vy += 2600 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.rot += k.vr * dt;
        if (k.y >= GY - 2) { k.y = GY - 2; if (Math.abs(k.vy) > 260) { k.vy = -k.vy * 0.3; k.vr *= 0.5; k.vx *= 0.7; Sound.play('stick'); } else { k.vy = 0; k.vx *= Math.pow(0.02, dt); k.vr *= Math.pow(0.02, dt); } }
        continue;
      }
      if (k.k === 'coin') {
        k.t += dt; const p = G.p;
        if (k.t < 0.35 || !p) { k.vy += 900 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.vx *= Math.pow(0.2, dt); }
        else { const dx = p.x - k.x, dy = p.y - 70 - k.y, d = Math.hypot(dx, dy) || 1, sp = 300 + (k.t - 0.35) * 1500; k.x += dx / d * sp * dt; k.y += dy / d * sp * dt; if (d < 24) { k.life = 0; if (G.t - (G.coinT || 0) > 0.05) { G.coinT = G.t; Sound.play('coin'); } } }
        continue;
      }
      if (k.k === 'spark' || k.k === 'dust' || k.k === 'spirit') {
        k.x += k.vx * dt; k.y += k.vy * dt; if (k.grav) k.vy += k.grav * dt;
        if (k.k === 'dust') { k.vx *= Math.pow(0.1, dt); }
      }
    }
    G.parts = G.parts.filter(k => k.life > 0);
    for (const f of G.foot) f.t += dt;
    G.foot = G.foot.filter(f => f.t < 9);
    for (const f of G.fl) { f.life -= dt; f.y += f.vy * dt; f.vy *= Math.pow(0.15, dt); }
    G.fl = G.fl.filter(f => f.life > 0);
    for (const a of G.arcs) a.life -= dt;
    G.arcs = G.arcs.filter(a => a.life > 0);
    if (G.parts.length > 400) G.parts.splice(0, G.parts.length - 400);
  }

  // ---------------------------------------------------------------- rendering
  function addFoot(p) { G.foot.push({ x: p.x - p.face * 6, y: p.y, t: 0 }); if (G.foot.length > 40) G.foot.shift(); }
  function drawFighter(f, T, dt) {
    // shadow
    const SY = f === G.p ? floorFor(f, f.y) : GY;
    const air = Math.max(0, (SY - f.y));
    g.fillStyle = `rgba(0,0,0,${0.35 * (1 - Math.min(0.7, air / 220)) * (f.alpha === undefined ? 1 : f.alpha)})`;
    g.beginPath(); g.ellipse(f.x, SY + 2, 30 * f.scale * (1 - air / 600), 7 * f.scale, 0, 0, 7); g.fill();
    if (f.alpha !== undefined && f.alpha <= 0.02) return;
    if (!((f === G.p || f === G.menuP) && Sprite.active() && Sprite.draw(g, f, dt)) && !(f.boss && Bosses.active(f) && Bosses.draw(g, f, dt)) && !(EnemyArt.active(f) && EnemyArt.draw(g, f, dt))) Rig.draw(g, f, dt, T.rim, T.amb);
    // tele glow
    if (f.tele > 0.05) {
      g.save(); g.globalCompositeOperation = 'lighter';
      const cx = f.x, cy = f.y - 80 * f.scale, r = (70 + 40 * f.tele) * f.scale;
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      gr.addColorStop(0, Art.rgba(f.teleCol, 0.5 * f.tele)); gr.addColorStop(1, Art.rgba(f.teleCol, 0));
      g.fillStyle = gr; g.fillRect(cx - r, cy - r, r * 2, r * 2); g.restore();
    }
    if (f.flash > 0) {
      g.save(); g.globalCompositeOperation = 'lighter';
      const cx = f.x, cy = f.y - 75 * f.scale, r = 70 * f.scale, gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      gr.addColorStop(0, `rgba(255,255,255,${f.flash * 4})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(cx - r, cy - r, r * 2, r * 2); g.restore();
    }
    // weapon trail
    if (f.rg) {
      const tip = f.rg.tip, wx = f.x + f.face * f.scale * tip.x, wy = f.y + f.scale * tip.y;
      if (f.trailOn && !(f === G.p && Sprite.active())) f.trail.push({ x: wx, y: wy, life: 0.16 });
      for (const t of f.trail) t.life -= dt;
      f.trail = f.trail.filter(t => t.life > 0);
      if (f.trail.length > 1) {
        g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
        for (let i = 1; i < f.trail.length; i++) {
          const a = f.trail[i - 1], b = f.trail[i], k = b.life / 0.16;
          g.strokeStyle = f === G.p ? `rgba(200,230,255,${k * 0.9})` : `rgba(255,150,130,${k * 0.8})`;
          g.lineWidth = 3 + k * 9; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
        }
        g.restore();
      }
    }
  }

  function drawArc(a) {
    const k = a.life / a.max, prog = 1 - k;
    let a0, a1, cx = a.x, cy = a.y;
    if (a.style === 'slashH') { a0 = -1.0; a1 = 1.0; }
    else if (a.style === 'slashUp') { a0 = 1.0; a1 = -1.3; cy += 14; }
    else if (a.style === 'overhead') { a0 = -2.1; a1 = 0.5; cx += 10; }
    else if (a.style === 'air') { a0 = -1.6; a1 = 0.9; }
    else { a0 = -0.9; a1 = 0.9; }
    g.save(); g.translate(cx, cy); g.scale(a.face, 1); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    const end = a0 + (a1 - a0) * Math.min(1, prog * 2.2), start = a0 + (a1 - a0) * Math.max(0, prog * 2.2 - 0.9);
    for (let i = 0; i < 3; i++) {
      g.strokeStyle = Art.rgba(a.col, (0.22 + i * 0.28) * k);
      g.lineWidth = (14 - i * 5) * (0.5 + k * 0.5);
      g.beginPath(); g.ellipse(0, 0, a.r * (1 + prog * 0.15), a.r * 0.62, 0, Math.min(start, end), Math.max(start, end)); g.stroke();
    }
    g.restore();
  }

  function drawProjectiles() {
    for (const o of G.pr) {
      if (o.k === 'arrow') {
        g.save(); g.translate(o.x, o.y); g.rotate(o.ang !== undefined ? o.ang : Math.atan2(o.vy, o.vx));
        g.strokeStyle = '#d8c9a0'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-24, 0); g.lineTo(10, 0); g.stroke();
        g.fillStyle = '#e8eef4'; g.beginPath(); g.moveTo(10, -3.4); g.lineTo(20, 0); g.lineTo(10, 3.4); g.fill();
        g.strokeStyle = '#b3282d'; g.lineWidth = 2; g.beginPath(); g.moveTo(-24, 0); g.lineTo(-30, -4); g.moveTo(-24, 0); g.lineTo(-30, 4); g.stroke();
        if (o.own === 'p') { g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(190,230,255,0.7)'; g.lineWidth = 5; g.beginPath(); g.moveTo(-30, 0); g.lineTo(18, 0); g.stroke(); }
        g.restore();
      } else if (o.k === 'shuriken' && Sprite.active() && Sprite.shuriken(g, o)) {
        if (o.own === 'p') { g.save(); g.translate(o.x, o.y); g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(190,230,255,0.7)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 15, 0, 7); g.stroke(); g.restore(); }
      } else if (o.k === 'shuriken') {
        g.save(); g.translate(o.x, o.y); g.rotate(o.rot || 0);
        g.fillStyle = '#c9ced6'; g.beginPath();
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.lineTo(Math.cos(a) * 12, Math.sin(a) * 12); g.lineTo(Math.cos(a + 0.785) * 3.5, Math.sin(a + 0.785) * 3.5); }
        g.closePath(); g.fill(); g.fillStyle = '#1a1a22'; g.beginPath(); g.arc(0, 0, 2, 0, 7); g.fill();
        if (o.own === 'p') { g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(190,230,255,0.7)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 12, 0, 7); g.stroke(); }
        g.restore();
      } else if (o.k === 'wave' && o.own === 'p' && Sprite.active()) {
        Sprite.wave(g, o);
      } else if (o.k === 'wave') {
        const col = o.own === 'p' ? [150, 215, 255] : [255, 80, 100], fade = Math.min(1, o.life * 3);
        g.save(); g.translate(o.x, o.y - o.h / 2); g.scale(o.face, 1); g.globalCompositeOperation = 'lighter';
        const hh = o.h / 2;
        for (let i = 0; i < 3; i++) {
          g.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${(0.18 + i * 0.22) * fade})`;
          g.beginPath(); g.moveTo(-6 + i * 3, -hh * (1 - i * 0.12));
          g.quadraticCurveTo(o.w * (1 - i * 0.18), 0, -6 + i * 3, hh * (1 - i * 0.12));
          g.quadraticCurveTo(o.w * (0.35 - i * 0.05), 0, -6 + i * 3, -hh * (1 - i * 0.12)); g.fill();
        }
        g.restore();
      } else if (o.k === 'shock') {
        g.save(); g.translate(o.x, GY); g.scale(o.face, 1); g.globalCompositeOperation = 'lighter';
        const gr = g.createLinearGradient(-30, 0, 30, 0); gr.addColorStop(0, 'rgba(255,190,110,0)'); gr.addColorStop(1, 'rgba(255,190,110,0.8)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(-34, 0); g.lineTo(-10, -o.h * 0.5); g.lineTo(6, -o.h * 0.9); g.lineTo(26, -o.h * 0.3); g.lineTo(30, 0); g.closePath(); g.fill();
        g.restore();
      } else if (o.k === 'bolt') {
        const warn = o.t < o.warn;
        if (o.t < 0) continue;
        g.save(); g.globalCompositeOperation = 'lighter';
        if (warn) {
          const k = o.t / o.warn, pulse = 0.5 + 0.5 * Math.sin(o.t * 30);
          g.strokeStyle = `rgba(255,${120 + Math.round(100 * pulse)},80,${0.35 + 0.5 * k})`; g.lineWidth = 3;
          g.beginPath(); g.ellipse(o.x, GY + 6, 46 * (1.2 - k * 0.2), 11, 0, 0, 7); g.stroke();
          g.fillStyle = `rgba(255,90,70,${0.12 + 0.2 * k})`; g.beginPath(); g.ellipse(o.x, GY + 6, 40, 9, 0, 0, 7); g.fill();
        } else {
          const k = 1 - (o.t - o.warn) / 0.3;
          g.strokeStyle = `rgba(255,255,230,${k})`; g.lineWidth = 10 * k + 2; g.lineJoin = 'round'; g.beginPath();
          let x = o.x, y = -20; g.moveTo(x, y);
          for (let i = 1; i <= 9; i++) { x = o.x + (i % 2 ? 1 : -1) * (14 - i) * 1.6 * ((i * 7) % 3 - 1 + 0.3); y = -20 + i * (GY + 20) / 9; g.lineTo(x, y); }
          g.lineTo(o.x, GY + 6); g.stroke();
          g.strokeStyle = `rgba(180,150,255,${k * 0.7})`; g.lineWidth = 22 * k; g.globalAlpha = 0.5; g.stroke();
          const gr = g.createRadialGradient(o.x, GY, 0, o.x, GY, 90); gr.addColorStop(0, `rgba(255,255,220,${k * 0.8})`); gr.addColorStop(1, 'rgba(255,255,220,0)');
          g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(o.x - 90, GY - 90, 180, 180);
        }
        g.restore();
      }
    }
  }

  function drawFx() {
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const k of G.parts) {
      const a = Math.max(0, k.life / k.max);
      if (k.k === 'spark') { g.strokeStyle = Art.rgba(k.col, a); g.lineWidth = 2.2 * a + 0.6; g.beginPath(); g.moveTo(k.x, k.y); g.lineTo(k.x - k.vx * 0.04, k.y - k.vy * 0.04); g.stroke(); }
      else if (k.k === 'ring') { const r = k.r * (1 - a * a); g.strokeStyle = Art.rgba(k.col, a * 0.8); g.lineWidth = 3 * a + 1; g.beginPath(); g.arc(k.x, k.y, r, 0, 7); g.stroke(); }
      else if (k.k === 'spirit') { g.fillStyle = k.blue ? `rgba(150,210,255,${a * 0.8})` : `rgba(255,240,200,${a * 0.7})`; g.beginPath(); g.arc(k.x, k.y, k.size * (0.6 + a * 0.6), 0, 7); g.fill(); }
    }
    g.restore();
    for (const k of G.parts) {
      if (k.k === 'dust') { g.fillStyle = `rgba(210,200,190,${Math.max(0, k.life / k.max) * 0.35})`; g.beginPath(); g.arc(k.x, k.y, k.size * (1.4 - k.life / k.max * 0.6), 0, 7); g.fill(); }
    }
    for (const a of G.arcs) drawArc(a);
    Sprite.fxDraw(g);
  }

  function drawPickups() {
    for (const k of G.pick) {
      const y = GY - 34 + Math.sin(k.t * 4) * 5;
      g.save(); g.globalCompositeOperation = 'lighter';
      const gr = g.createRadialGradient(k.x, y, 0, k.x, y, 34); gr.addColorStop(0, 'rgba(125,255,154,0.6)'); gr.addColorStop(1, 'rgba(125,255,154,0)');
      g.fillStyle = gr; g.fillRect(k.x - 34, y - 34, 68, 68); g.restore();
      g.fillStyle = '#c9ffd6'; g.beginPath(); g.arc(k.x, y, 8, 0, 7); g.fill();
      g.fillStyle = '#2fbf5c'; g.fillRect(k.x - 2.5, y - 5.5, 5, 11); g.fillRect(k.x - 5.5, y - 2.5, 11, 5);
    }
  }

  const DISP = () => UI.S.lang === 'fa' ? FONT : '"Shippori Mincho", "Vazirmatn", serif';
  function glow(x, y, r, col, a) {
    g.save(); g.globalCompositeOperation = 'lighter';
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, Art.rgba(col, a)); gr.addColorStop(1, Art.rgba(col, 0));
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
  }
  function drawPlats(T) {
    const gc = T.ground;
    for (const pl of G.plats) {
      const top = GY - pl.y, x = pl.x, w = pl.w;
      if (x + w < G.cam - 80 || x > G.cam + W + 80) continue;
      g.save();
      if (pl.y > 170) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(x + w / 2, GY + 3, w * 0.55, 8, 0, 0, 7); g.fill(); }
      if (pl.y <= 170) {
        const gr = g.createLinearGradient(0, top, 0, GY); gr.addColorStop(0, gc.stone); gr.addColorStop(1, gc.body);
        g.fillStyle = gr; g.beginPath(); g.moveTo(x - 6, GY + 4); g.lineTo(x - 4, top + 8); g.quadraticCurveTo(x - 2, top, x + 10, top); g.lineTo(x + w - 10, top); g.quadraticCurveTo(x + w + 2, top, x + w + 4, top + 8); g.lineTo(x + w + 6, GY + 4); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 1.5;
        for (let yy = top + 26, r = 0; yy < GY; yy += 26, r++) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); for (let xx = x + (r % 2 ? 30 : 60); xx < x + w; xx += 60) { g.beginPath(); g.moveTo(xx, yy - 26); g.lineTo(xx, yy); g.stroke(); } }
      } else {
        const gr = g.createLinearGradient(0, top, 0, top + 56); gr.addColorStop(0, gc.stone); gr.addColorStop(1, gc.body);
        g.fillStyle = gr; g.beginPath(); g.moveTo(x - 6, top + 4); g.lineTo(x + w + 6, top + 4); g.lineTo(x + w - 18, top + 30); g.lineTo(x + w * 0.62, top + 54); g.lineTo(x + w * 0.5, top + 40); g.lineTo(x + w * 0.34, top + 60); g.lineTo(x + 20, top + 28); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1.6;
        for (let i = 0; i < 3; i++) { const vx = x + 30 + i * (w - 60) / 2; g.beginPath(); g.moveTo(vx, top + 18); g.quadraticCurveTo(vx + 5, top + 40, vx - 2, top + 60 + i * 8); g.stroke(); }
      }
      g.fillStyle = gc.edge; g.beginPath(); g.roundRect ? g.roundRect(x - 6, top - 4, w + 12, 11, 4) : g.rect(x - 6, top - 4, w + 12, 11); g.fill();
      g.fillStyle = gc.lit; g.globalAlpha = 0.55; g.fillRect(x - 2, top - 4, w + 4, 1.6); g.globalAlpha = 1;
      g.restore();
    }
  }
  function drawObjs(T) {
    const play = G.mode === 'play' || G.mode === 'rest';
    for (const o of G.objs) {
      if (o.x < G.cam - 160 || o.x > G.cam + W + 160) continue;
      const by = GY - (o.y || 0);
      if (o.k === 'fire') {
        g.save(); g.translate(o.x, by);
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(0, 3, 44, 7, 0, 0, 7); g.fill();
        // stones ring
        g.fillStyle = '#3b3a42'; for (let i = -3; i <= 3; i++) { g.beginPath(); g.ellipse(i * 11, -3 + Math.abs(i) * 0.6, 7, 5.5, 0, 0, 7); g.fill(); }
        g.fillStyle = '#5a5964'; for (let i = -3; i <= 3; i++) { g.beginPath(); g.ellipse(i * 11 - 1.5, -5 + Math.abs(i) * 0.6, 4, 2.4, 0, 0, 7); g.fill(); }
        // logs
        g.fillStyle = '#2a1c14'; g.save(); g.rotate(-0.35); g.fillRect(-26, -14, 52, 9); g.restore(); g.save(); g.rotate(0.35); g.fillRect(-26, -14, 52, 9); g.restore();
        // sword planted in the pile
        g.strokeStyle = '#aab4c4'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -12); g.lineTo(2, -66); g.stroke(); g.strokeStyle = '#c9a24a'; g.lineWidth = 4; g.beginPath(); g.moveTo(-8, -50); g.lineTo(10, -50); g.stroke();
        if (o.lit) {
          const t = G.t, fl = i => Math.sin(t * (6.5 + i * 2.1) + o.x * 0.13 + i * 1.9), fl2 = i => Math.sin(t * (11 + i * 3.3) + i * 4.1);
          g.globalCompositeOperation = 'lighter';
          const T = [[-15, 38, 12, 'rgba(200,50,8,0.8)'], [14, 34, 11, 'rgba(200,60,10,0.8)'], [0, 58, 17, 'rgba(255,110,20,0.85)'], [-7, 46, 11, 'rgba(255,150,30,0.8)'], [8, 42, 10, 'rgba(255,150,30,0.8)'], [0, 38, 9, 'rgba(255,215,110,0.85)']];
          T.forEach((q, i) => {
            const h = q[1] * (1 + 0.2 * fl(i) + 0.06 * fl2(i)), w = q[2] * (1 + 0.1 * fl2(i)), bx = q[0] + fl(i + 3) * 2.5, sway = fl(i + 1) * 6 + fl2(i) * 1.5;
            g.fillStyle = q[3]; g.beginPath(); g.moveTo(bx - w, -9);
            g.bezierCurveTo(bx - w * 1.1, -h * 0.35, bx - w * 0.3 + sway * 0.5, -h * 0.65, bx + sway, -h);
            g.bezierCurveTo(bx + w * 0.4 + sway * 0.5, -h * 0.6, bx + w * 1.1, -h * 0.3, bx + w, -9); g.closePath(); g.fill();
          });
          const ch = 26 + 4 * fl(9); g.fillStyle = 'rgba(255,250,225,0.9)'; g.beginPath(); g.moveTo(-6, -9); g.bezierCurveTo(-7, -ch * 0.5, -2 + fl(2) * 2, -ch * 0.8, fl(5) * 2, -ch); g.bezierCurveTo(3, -ch * 0.7, 7, -ch * 0.4, 6, -9); g.closePath(); g.fill();
          g.globalCompositeOperation = 'source-over';
          // glowing coals
          g.fillStyle = `rgba(255,${90 + 50 * Math.sin(t * 5)},30,0.85)`; for (let i = -2; i <= 2; i++) { g.beginPath(); g.ellipse(i * 9, -8, 5, 2.4, 0, 0, 7); g.fill(); }
        } else { g.fillStyle = `rgba(255,120,60,${0.5 + 0.4 * Math.sin(G.t * 3)})`; g.beginPath(); g.arc(-4, -10, 2.2, 0, 7); g.arc(6, -12, 1.8, 0, 7); g.fill(); }
        g.restore();
        if (o.lit) {
          glow(o.x, by - 40, 260 + Math.sin(G.t * 11) * 14, '#ff9a40', 0.34); glow(o.x, by - 30, 90, '#ffd080', 0.5);
          if (Math.random() < 0.5) G.parts.push({ k: 'spark', x: o.x + rnd(-16, 16), y: by - 34, vx: rnd(-30, 30), vy: -rnd(60, 170), life: rnd(1, 2.2), max: 2.2, col: Math.random() < 0.5 ? '#ffb060' : '#ff7a30', grav: -20 });
        } else glow(o.x, by - 12, 50, '#ff8a50', 0.12 + 0.08 * Math.sin(G.t * 3));
      } else if (o.k === 'chest') {
        g.save(); g.translate(o.x, by);
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(0, 2, 30, 6, 0, 0, 7); g.fill();
        g.fillStyle = '#5c1d1d'; g.fillRect(-24, -26, 48, 26); g.fillStyle = '#7a2626'; g.fillRect(-24, -26, 48, 6);
        g.fillStyle = '#c9a24a'; g.fillRect(-24, -17, 48, 3); g.fillRect(-3, -21, 6, 10); g.fillRect(-24, -26, 3, 26); g.fillRect(21, -26, 3, 26);
        if (o.open) { g.fillStyle = '#4a1414'; g.beginPath(); g.moveTo(-24, -26); g.lineTo(-20, -44); g.lineTo(20, -44); g.lineTo(24, -26); g.closePath(); g.fill(); g.fillStyle = '#2a0d0d'; g.fillRect(-20, -27, 40, 4); }
        else { g.fillStyle = '#7a2626'; g.beginPath(); g.moveTo(-24, -26); g.quadraticCurveTo(0, -42, 24, -26); g.closePath(); g.fill(); g.strokeStyle = '#c9a24a'; g.lineWidth = 2; g.stroke(); }
        g.restore();
        if (!o.open) glow(o.x, by - 28, 60 + Math.sin(G.t * 3 + o.x) * 6, '#ffd070', 0.28);
      } else if (o.k === 'tab') {
        g.save(); g.translate(o.x, by);
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(0, 2, 26, 5, 0, 0, 7); g.fill();
        const gr = g.createLinearGradient(0, -70, 0, 0); gr.addColorStop(0, '#6b7488'); gr.addColorStop(1, '#3a4150');
        g.fillStyle = gr; g.beginPath(); g.moveTo(-18, 0); g.lineTo(-18, -56); g.quadraticCurveTo(0, -78, 18, -56); g.lineTo(18, 0); g.closePath(); g.fill();
        g.strokeStyle = WS.tab[o.t] ? 'rgba(200,215,240,0.35)' : 'rgba(150,215,255,0.9)'; g.lineWidth = 1.6;
        for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-9, -48 + i * 11); g.lineTo(-9 + 8 + (i % 2) * 6, -48 + i * 11); g.moveTo(3, -48 + i * 11); g.lineTo(9, -48 + i * 11 - 3 * (i % 2)); g.stroke(); }
        g.restore();
        if (!WS.tab[o.t]) glow(o.x, by - 40, 50, '#9fd8ff', 0.2 + 0.1 * Math.sin(G.t * 3));
      } else if (o.k === 'door') {
        g.save(); g.translate(o.x, by);
        g.fillStyle = '#0b0a10'; g.fillRect(-30, -112, 60, 112);
        const gr = g.createLinearGradient(0, -112, 0, 0); gr.addColorStop(0, 'rgba(120,70,160,0.0)'); gr.addColorStop(1, 'rgba(160,110,220,0.45)'); g.fillStyle = gr; g.fillRect(-30, -112, 60, 112);
        g.fillStyle = '#6a1f24'; g.fillRect(-40, -126, 12, 126); g.fillRect(28, -126, 12, 126); g.fillStyle = '#7a2a2e'; g.fillRect(-52, -136, 104, 12); g.fillStyle = '#4a1418'; g.fillRect(-44, -112, 88, 7);
        g.restore();
        glow(o.x, by - 60, 90, '#b080ff', 0.22 + 0.06 * Math.sin(G.t * 2));
      } else if (o.k === 'lost') {
        const y = by - 70 + Math.sin(G.t * 3) * 8;
        glow(o.x, y, 70, '#9fd8ff', 0.5); g.fillStyle = 'rgba(230,245,255,0.9)'; g.beginPath(); g.arc(o.x, y, 8, 0, 7); g.fill();
        g.fillStyle = 'rgba(200,230,255,0.5)'; g.beginPath(); g.moveTo(o.x - 7, y); g.quadraticCurveTo(o.x, y + 38, o.x + 7, y); g.fill();
        if (play && Math.random() < 0.3) G.parts.push({ k: 'spirit', x: o.x + rnd(-8, 8), y, vx: 0, vy: -30, life: 0.8, max: 0.8, size: 2.5, blue: true });
      }
    }
    // prompt above the nearest interactable
    const n = G.near;
    if (n && G.mode === 'play') {
      const py = GY - (n.y || 0) - (n.k === 'door' ? 150 : n.k === 'fire' ? 98 : 96) + Math.sin(G.t * 4) * 3, txt = G.nearLabel || '';
      g.save(); g.font = `700 15px ${FONT}`; g.textAlign = 'center';
      const tw = g.measureText(txt).width + 28;
      g.fillStyle = 'rgba(8,10,18,0.78)'; g.beginPath(); g.roundRect ? g.roundRect(n.x - tw / 2, py - 20, tw, 28, 14) : g.rect(n.x - tw / 2, py - 20, tw, 28); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 1.2; g.stroke();
      g.fillStyle = '#fff'; g.fillText(txt, n.x, py); g.restore();
    }
  }
  function drawEdges() {
    const R = G.room, h = 380;
    for (const side of ['L', 'R']) {
      const e = R.exits[side], x = side === 'L' ? 0 : G.len, dir = side === 'L' ? 1 : -1;
      if (x < G.cam - 120 || x > G.cam + W + 120) continue;
      const sealed = e && World.sealed(G.rid, side, WS);
      g.save(); g.translate(x, GY);
      const gr = g.createLinearGradient(0, 0, dir * 130, 0);
      if (!e) { gr.addColorStop(0, 'rgba(0,0,0,0.88)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); }
      else if (sealed) { gr.addColorStop(0, 'rgba(255,40,60,0.55)'); gr.addColorStop(1, 'rgba(255,40,60,0)'); }
      else { gr.addColorStop(0, 'rgba(255,255,255,0.16)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
      g.fillStyle = gr; g.fillRect(dir > 0 ? 0 : -130, -h, 130, h + 10);
      if (sealed) {
        g.globalCompositeOperation = 'lighter';
        const a = 0.55 + 0.35 * Math.sin(G.t * 5);
        g.strokeStyle = `rgba(255,70,90,${a})`; g.lineWidth = 4; g.beginPath(); g.moveTo(dir * 6, -h); g.lineTo(dir * 6, 0); g.stroke();
        g.lineWidth = 2; for (let i = 0; i < 6; i++) { const yy = -h + 40 + i * 58 + Math.sin(G.t * 2 + i) * 6; g.beginPath(); g.moveTo(dir * 6, yy); g.lineTo(dir * 26, yy + 14); g.lineTo(dir * 6, yy + 28); g.stroke(); }
      } else if (e) {
        g.fillStyle = 'rgba(255,255,255,0.55)'; const a = 0.4 + 0.4 * Math.sin(G.t * 4);
        g.globalAlpha = a; for (let i = 0; i < 2; i++) { const cx = dir * (30 + i * 16 + (Math.sin(G.t * 4) * 4)); g.beginPath(); g.moveTo(cx, -96); g.lineTo(cx + dir * 10, -84); g.lineTo(cx, -72); g.lineTo(cx - dir * 3, -72); g.lineTo(cx + dir * 7, -84); g.lineTo(cx - dir * 3, -96); g.fill(); }
      }
      g.restore();
    }
  }

  function drawWorld(dt) {
    const T = Art.theme();
    const cam = G.mode === 'menu' ? G.menuCam : G.cam;
    const sx = G.shake ? rnd(-1, 1) * G.shake : 0, sy = G.shake ? rnd(-1, 1) * G.shake * 0.6 : 0;
    g.save(); g.translate(sx, sy);
    if (G.zoom > 1.001) { g.translate(W / 2, H * 0.62); g.scale(G.zoom, G.zoom); g.translate(-W / 2, -H * 0.62); }
    Art.draw(g, cam, G.camY, W, G.t);
    g.save(); g.translate(-cam, G.camY * 0.9);
    const inWorld = G.mode !== 'menu' && G.room;
    Props.draw(g, cam, W, G.len || 4000, Math.max(0, Art.themeIdx()));
    if (inWorld) { drawEdges(); drawPlats(T); drawObjs(T); }
    // snow footprints
    for (const f of G.foot) { g.fillStyle = `rgba(110,140,185,${0.35 * (1 - f.t / 9)})`; g.beginPath(); g.ellipse(f.x, f.y + 3, 7, 2.4, 0, 0, 7); g.fill(); }
    drawPickups();
    const list = G.en.slice().sort((a, b) => (a.dead ? -1 : 0) - (b.dead ? -1 : 0));
    for (const e of list) drawFighter(e, T, dt);
    if (G.mode === 'menu') {
      const mp = G.menuP; if (mp) { mp.x = cam + W * 0.72; mp.y = GY; mp.face = -1; drawFighter(mp, T, dt); }
    } else if (G.p) {
      for (const k of G.parts) if (k.k === 'ghost') {
        const a = k.life / k.max; g.save(); g.globalAlpha = a * 0.4;
        if (!(k.fr && Sprite.active() && Sprite.drawFrame(g, k.fr, k.x, k.y, k.face, k.sc))) Rig.draw(g, { x: k.x, y: k.y, face: k.face, scale: k.sc, pal: G.p.pal, head: 'topknot', weapon: 'katana', pose: k.pose, onGround: true, trail: [] }, 0, '#9ad0ff', null);
        g.restore();
      }
      drawFighter(G.p, T, dt);
    }
    // enemy mini health bars
    for (const e of G.en) {
      if (e.dead || e.boss || G.t - e.lastHit > 2.6) continue;
      const w = 52, x = e.x - w / 2, y = e.y - 158 * e.scale, f = clamp(e.hp / e.maxhp, 0, 1);
      g.globalAlpha = Math.min(1, (2.6 - (G.t - e.lastHit)) * 2);
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(x - 1.5, y - 1.5, w + 3, 8); g.fillStyle = '#e0484e'; g.fillRect(x, y, w * f, 5); g.globalAlpha = 1;
    }
    // dropped weapons
    for (const k of G.parts) if (k.k === 'weapon') {
      g.save(); g.translate(k.x, k.y); g.rotate(k.rot); g.globalAlpha = Math.min(1, k.life);
      const L = (k.wt === 'spear' ? 120 : k.wt === 'kanabo' ? 80 : k.wt === 'odachi' ? 80 : k.wt === 'bow' ? 60 : 54) * k.sc * 0.8;
      g.strokeStyle = k.wt === 'spear' || k.wt === 'bow' ? '#6b4a2b' : k.wt === 'kanabo' ? '#3a3040' : '#cfd6e2'; g.lineWidth = k.wt === 'kanabo' ? 9 : 3.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-L / 2, 0); g.lineTo(L / 2, 0); g.stroke();
      if (k.wt === 'katana' || k.wt === 'odachi') { g.strokeStyle = '#2a1c14'; g.lineWidth = 5; g.beginPath(); g.moveTo(-L / 2, 0); g.lineTo(-L / 2 + 12, 0); g.stroke(); }
      g.restore();
    }
    drawProjectiles(); drawFx();
    for (const f of G.fl) {
      const a = Math.max(0, f.life / f.max);
      g.globalAlpha = Math.min(1, a * 2); g.font = `800 ${f.size}px ${FONT}`; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,0.7)'; g.strokeText(f.text, f.x, f.y); g.fillStyle = f.col; g.fillText(f.text, f.x, f.y); g.globalAlpha = 1;
    }
    g.restore();
    Art.drawFront(g, cam, G.camY, W, G.t);
    g.restore();
    if (G.flash > 0) { g.fillStyle = `rgba(255,255,255,${Math.min(0.7, G.flash)})`; g.fillRect(0, 0, W, H); }
    if (G.flashRed > 0) { const gr = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.95); gr.addColorStop(0, 'rgba(255,0,0,0)'); gr.addColorStop(1, `rgba(255,30,30,${G.flashRed})`); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  }

  // ---------------------------------------------------------------- HUD
  const HU = { hp: 100, ghost: 100, ki: 0, lastHp: 100, hurt: 0, heal: 0, spPop: 0, spDelta: 0, spDeltaT: 0, lastSp: 0, intro: 0, g: [1, 1, 1, 1, 1, 1, 1], gPop: [0, 0, 0, 0, 0, 0, 0], lastFlask: 3, kiFlash: 0, kiWas: false, bossT: 0, comboPop: 0, lastCombo: 0, cdD: -1, cdK: -1 };
  const easeOutBack = t => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  function slant(x, y, w, h, s) { g.beginPath(); g.moveTo(x + s, y); g.lineTo(x + w + s, y); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.closePath(); }
  function goldEdge(x, y, w, h) { const gr = g.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, '#f6e3a8'); gr.addColorStop(0.5, '#b88a3a'); gr.addColorStop(1, '#6e4f1c'); return gr; }
  function fancyBar(x, y, w, h, frac, ghost, c1, c2, o) {
    o = o || {}; const s = o.skew || 9;
    g.save();
    // plate
    slant(x - 2.5, y - 2.5, w + 5, h + 5, s); g.fillStyle = 'rgba(8,9,16,0.82)'; g.fill();
    slant(x, y, w, h, s); g.fillStyle = 'rgba(0,0,0,0.55)'; g.fill();
    g.save(); slant(x, y, w, h, s); g.clip();
    const gw = w * clamp(ghost, 0, 1); if (ghost > frac) { g.fillStyle = o.ghostCol || 'rgba(255,235,220,0.8)'; g.fillRect(x, y, gw + s, h); }
    const fw = w * clamp(frac, 0, 1);
    const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, c1); gr.addColorStop(1, c2);
    g.fillStyle = gr; g.fillRect(x, y, fw + s, h);
    g.fillStyle = 'rgba(255,255,255,0.26)'; g.fillRect(x, y, fw + s, h * 0.42);
    if (o.ticks) { g.fillStyle = 'rgba(0,0,0,0.38)'; for (let i = 1; i < o.ticks; i++) g.fillRect(x + w * i / o.ticks, y, 1.2, h); }
    if (fw > 8) { // sweeping shine
      const ph = ((G.t * 0.45 + (o.seed || 0)) % 1.6) - 0.3, sx = x + fw * ph;
      const sg = g.createLinearGradient(sx - 26, 0, sx + 26, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.32)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
      g.save(); g.beginPath(); g.rect(x, y, fw + s, h); g.clip(); g.fillStyle = sg; g.fillRect(sx - 26, y, 52, h); g.restore();
    }
    if (o.flash) { g.fillStyle = `rgba(${o.flashCol || '255,255,255'},${o.flash * 0.7})`; g.fillRect(x, y, w + s, h); }
    g.restore();
    slant(x, y, w, h, s); g.strokeStyle = goldEdge(x, y, w, h); g.lineWidth = 1.6; g.stroke();
    g.restore();
  }
  function gourdIcon(x, y, fill, pop) {
    g.save(); g.translate(x, y); const sc = 1 + pop * 0.45; g.scale(sc, sc);
    g.beginPath(); g.arc(0, 4.5, 6.8, 0, 7); g.arc(0, -5, 4.6, 0, 7);
    g.fillStyle = 'rgba(10,14,20,0.8)'; g.fill();
    g.save(); g.clip(); const top = 11 - fill * 22; const gr = g.createLinearGradient(0, top, 0, 12); gr.addColorStop(0, '#b6ffc8'); gr.addColorStop(1, '#2fbf5c'); g.fillStyle = gr; g.fillRect(-9, top, 18, 24); g.restore();
    g.strokeStyle = fill > 0.5 ? '#e8fff0' : 'rgba(255,255,255,0.4)'; g.lineWidth = 1.4; g.stroke();
    g.fillStyle = '#c9a24a'; g.fillRect(-1.3, -13, 2.6, 4);
    if (fill > 0.9) { g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(-2.6, 3, 1.4, 2.6, 0.3, 0, 7); g.fill(); }
    if (pop > 0.05) { g.strokeStyle = `rgba(125,255,154,${pop})`; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 10 + (1 - pop) * 14, 0, 7); g.stroke(); }
    g.restore();
  }
  function drawMini(x, y, nameAlpha) {
    const pw = 184, ph = 54, R = G.room; if (!R) return;
    g.save();
    const bg = g.createLinearGradient(0, y, 0, y + ph); bg.addColorStop(0, 'rgba(18,20,34,0.82)'); bg.addColorStop(1, 'rgba(8,9,16,0.82)');
    g.fillStyle = bg; g.beginPath(); g.roundRect(x, y, pw, ph, 7); g.fill();
    g.strokeStyle = goldEdge(x, y, pw, ph); g.lineWidth = 1.3; g.stroke();
    // title
    g.fillStyle = 'rgba(244,236,214,0.92)'; g.font = `700 10.5px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    let nm = UI.t('r_' + G.rid); while (nm.length > 3 && g.measureText(nm).width > pw - 40) nm = nm.slice(0, -2);
    g.fillText(nm, x + 8, y + 13);
    g.fillStyle = REG_COL[R.reg]; g.font = `700 9px ${FONT}`; g.textAlign = 'right'; g.fillText(['I', 'II', 'III', 'IV'][R.reg], x + pw - 8, y + 13);
    // room strip
    const bx = x + 9, bw = pw - 18, by = y + 24, bh = 9, k = bw / G.len;
    g.fillStyle = 'rgba(255,255,255,0.1)'; g.beginPath(); g.roundRect(bx, by, bw, bh, 3); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 1; g.stroke();
    (R.arenas || []).forEach((ar, i) => { if (WS.cleared[G.rid + 'e' + i]) return; g.fillStyle = 'rgba(200,50,60,0.35)'; g.fillRect(bx + (ar.x - 280) * k, by + 1, 560 * k, bh - 2); });
    g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(bx + G.cam * k, by - 2, Math.min(W, G.len) * k, bh + 4);
    (R.plats || []).forEach(p => { g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(bx + p.x * k, by + 2, p.w * k, 1.2); });
    G.objs.forEach(o => {
      const ox = bx + o.x * k;
      if (o.k === 'fire') { g.fillStyle = o.lit ? '#ffb347' : 'rgba(255,255,255,0.4)'; g.beginPath(); g.moveTo(ox, by - 3); g.lineTo(ox + 3, by + 4); g.lineTo(ox - 3, by + 4); g.fill(); }
      else if (o.k === 'chest' && !o.open) { g.fillStyle = '#ffd24a'; g.fillRect(ox - 2, by + 3, 4, 3.5); }
      else if (o.k === 'door') { g.fillStyle = '#e8e2d0'; g.fillRect(ox - 1.5, by + 1, 3, bh - 2); }
      else if (o.k === 'lost') { g.fillStyle = '#9fd8ff'; g.beginPath(); g.arc(ox, by + bh / 2, 2.6, 0, 7); g.fill(); }
    });
    ['L', 'R'].forEach(s => { const e = R.exits[s]; if (!e) return; const sl = World.sealed(G.rid, s, WS), ex = s === 'L' ? bx - 3 : bx + bw + 3; g.fillStyle = sl ? '#ff5a5a' : '#8fe3a5'; g.beginPath(); g.moveTo(ex + (s === 'L' ? -2 : 2), by + bh / 2); g.lineTo(ex + (s === 'L' ? 2 : -2), by - 1); g.lineTo(ex + (s === 'L' ? 2 : -2), by + bh + 1); g.fill(); });
    G.en.forEach(e => { if (e.dead) return; g.fillStyle = e.boss ? '#ff2a2a' : '#ff7a6a'; g.beginPath(); g.arc(bx + clamp(e.x, 0, G.len) * k, by + bh / 2, e.boss ? 3.4 : 2, 0, 7); g.fill(); });
    const px = bx + clamp(G.p.x, 0, G.len) * k, pu = 0.5 + 0.5 * Math.sin(G.t * 6);
    g.strokeStyle = `rgba(255,255,255,${0.3 + 0.4 * pu})`; g.lineWidth = 1; g.beginPath(); g.arc(px, by + bh / 2, 4.2 + pu, 0, 7); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(px, by + bh / 2, 2.6, 0, 7); g.fill();
    // region strip
    const ids = Object.keys(World.rooms).filter(id => World.rooms[id].reg === R.reg && !World.rooms[id].secret).sort(), tot = ids.reduce((s, id) => s + World.rooms[id].len, 0), sw = bw - (ids.length - 1) * 2;
    let cx = bx; const sy = y + 41;
    ids.forEach(id => { const w = World.rooms[id].len / tot * sw; g.fillStyle = id === G.rid ? '#fff' : WS.vis[id] ? REG_COL[R.reg] : 'rgba(255,255,255,0.12)'; g.globalAlpha = id === G.rid ? 0.55 + 0.45 * pu : WS.vis[id] ? 0.6 : 1; g.fillRect(cx, sy, w, 5); g.globalAlpha = 1; if (WS.lit[id]) { g.fillStyle = '#ffb347'; g.fillRect(cx + w / 2 - 1.5, sy - 1.5, 3, 3); } cx += w + 2; });
    g.restore();
  }
  function drawHUD() {
    const p = G.p, I = G.insets, sc = scale, dt = G.dt || 0.016, D = DISP();
    const L = Math.max(18, I.l / sc + 12), R = Math.max(18, I.r / sc + 12), Tp = Math.max(12, I.t / sc + 8);
    // --- animated state
    const cdd = Math.round(clamp(p.dashCd / 0.55, 0, 1) * 25) / 25, kk = Math.round(p.ki) / 100; if (cdd !== HU.cdD) { HU.cdD = cdd; document.documentElement.style.setProperty('--cd', cdd); } if (kk !== HU.cdK) { HU.cdK = kk; document.documentElement.style.setProperty('--ki', kk); }
    if (G.mode === 'play' || G.mode === 'rest') HU.intro = Math.min(1, HU.intro + dt * 1.6); if (G.hudReset) { HU.intro = 0; G.hudReset = false; HU.hp = p.hp; HU.ghost = p.hp; HU.lastHp = p.hp; HU.g.fill(WS.flask > 0 ? 1 : 0); HU.lastFlask = WS.flask; HU.lastSp = WS.spirit; }
    const ei = easeOutBack(clamp(HU.intro, 0, 1)), slide = (1 - Math.min(1, ei)) * -70;
    if (p.hp < HU.lastHp - 0.01) { HU.hurt = 1; HU.ghostHold = 0.45; } else if (p.hp > HU.lastHp + 0.01) HU.heal = 1;
    HU.lastHp = p.hp; HU.hurt = Math.max(0, HU.hurt - dt * 3); HU.heal = Math.max(0, HU.heal - dt * 1.6);
    HU.hp += (p.hp - HU.hp) * Math.min(1, dt * (p.hp > HU.hp ? 6 : 30));
    if (HU.ghostHold > 0) HU.ghostHold -= dt; else HU.ghost += (HU.hp - HU.ghost) * Math.min(1, dt * 3);
    if (HU.ghost < HU.hp) HU.ghost = HU.hp;
    HU.ki += (p.ki - HU.ki) * Math.min(1, dt * 8);
    const kiFull = p.ki >= 100; if (kiFull && !HU.kiWas) HU.kiFlash = 1; HU.kiWas = kiFull; HU.kiFlash = Math.max(0, HU.kiFlash - dt * 1.5);
    const mf = World.maxFlask(WS);
    if (WS.flask < HU.lastFlask) HU.gPop[WS.flask] = 1; else if (WS.flask > HU.lastFlask) for (let i = HU.lastFlask; i < WS.flask; i++) HU.gPop[i] = 1;
    HU.lastFlask = WS.flask;
    for (let i = 0; i < 7; i++) { const tgt = i < WS.flask ? 1 : 0; HU.g[i] += (tgt - HU.g[i]) * Math.min(1, dt * 7); HU.gPop[i] = Math.max(0, HU.gPop[i] - dt * 2.2); }
    if (WS.spirit !== HU.lastSp) { const d = WS.spirit - HU.lastSp; if (d > 0) { HU.spPop = 1; HU.spDelta = (HU.spDeltaT > 0 ? HU.spDelta : 0) + d; HU.spDeltaT = 1.4; } HU.lastSp = WS.spirit; }
    HU.spPop = Math.max(0, HU.spPop - dt * 3.5); HU.spDeltaT = Math.max(0, HU.spDeltaT - dt);
    G.spShown += (WS.spirit - G.spShown) * Math.min(1, dt * 7); if (Math.abs(WS.spirit - G.spShown) < 1) G.spShown = WS.spirit;
    const low = p.hp / p.maxhp < 0.3 && !p.dead, beat = low ? 0.5 + 0.5 * Math.sin(G.t * 9) : 0;
    g.save(); g.translate(slide, 0); g.globalAlpha = clamp(HU.intro * 2, 0, 1);
    // --- low health vignette
    if (low) { g.save(); g.translate(-slide, 0); const gr = g.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95); gr.addColorStop(0, 'rgba(180,0,0,0)'); gr.addColorStop(1, `rgba(200,10,20,${0.14 + beat * 0.16})`); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore(); }
    // --- emblem (ki ring)
    const ex = L + 22, ey = Tp + 24, sh = HU.hurt * 3;
    const bw = clamp(200 + (p.maxhp - 100) * 1.6, 200, 380), bx = L + 50 + (sh ? rnd(-sh, sh) : 0), by = Tp + 7 + (sh ? rnd(-sh, sh) : 0);
    g.save(); g.translate(ex, ey); const pulse = 1 + (low ? beat * 0.08 : 0) + HU.kiFlash * 0.12; g.scale(pulse, pulse);
    if (kiFull) { glow(0, 0, 44, '#ffd24a', 0.35 + 0.2 * Math.sin(G.t * 6)); }
    g.fillStyle = 'rgba(8,9,16,0.85)'; g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fill();
    g.lineWidth = 4.5; g.strokeStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(0, 0, 19, 0, 7); g.stroke();
    if (HU.ki > 0.5) { const kg = g.createLinearGradient(-20, 20, 20, -20); kg.addColorStop(0, kiFull ? '#ffb020' : '#2d79c7'); kg.addColorStop(1, kiFull ? '#fff0a0' : '#8fd4ff'); g.strokeStyle = kg; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, 19, -Math.PI / 2, -Math.PI / 2 + HU.ki / 100 * Math.PI * 2); g.stroke(); }
    g.strokeStyle = goldEdge(-22, -22, 44, 44); g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, 22.5, 0, 7); g.stroke();
    const rg = g.createRadialGradient(-3, -4, 1, 0, 0, 13); rg.addColorStop(0, '#ff7a7f'); rg.addColorStop(1, '#a8151c'); g.fillStyle = rg; g.beginPath(); g.arc(0, 0, 12.5, 0, 7); g.fill();
    if (Sprite.active() && Sprite.fxReady) {
      g.save(); g.beginPath(); g.arc(0, 0, 16.5, 0, 7); g.clip();
      const bgp = g.createRadialGradient(0, -4, 2, 0, 0, 18); bgp.addColorStop(0, '#2b3350'); bgp.addColorStop(1, '#0c0e18'); g.fillStyle = bgp; g.fillRect(-20, -20, 40, 40);
      Sprite.face(g, (HU.hurt > 0.15 || low || p.dead) ? 'face_angry' : 'face_calm', 2.5, -3, 38);
      if (HU.hurt > 0) { g.fillStyle = `rgba(255,30,40,${HU.hurt * 0.45})`; g.fillRect(-20, -20, 40, 40); }
      g.restore();
    }
    if (kiFull) { g.save(); g.rotate(G.t * 1.5); g.strokeStyle = 'rgba(255,230,140,0.9)'; g.lineWidth = 1.6; for (let i = 0; i < 8; i++) { g.rotate(Math.PI / 4); g.beginPath(); g.moveTo(15, 0); g.lineTo(19, 0); g.stroke(); } g.restore(); }
    g.restore();
    // --- health
    fancyBar(bx, by, bw, 17, HU.hp / p.maxhp, HU.ghost / p.maxhp, low ? '#ff3d44' : '#ff6a70', '#a81219', { ticks: Math.round(p.maxhp / 20), flash: HU.hurt * 0.8 + beat * 0.15, seed: 0.2 });
    if (HU.heal > 0.02) { g.save(); g.globalCompositeOperation = 'lighter'; slant(bx, by, bw * clamp(HU.hp / p.maxhp, 0, 1), 17, 9); g.fillStyle = `rgba(110,255,150,${HU.heal * 0.55})`; g.fill(); g.restore(); }
    // --- ki bar
    fancyBar(L + 50, Tp + 29, 150, 7, HU.ki / 100, 0, kiFull ? '#ffe27a' : '#7ec8ff', kiFull ? '#e0a21a' : '#2d79c7', { skew: 6, flash: HU.kiFlash, flashCol: '255,240,170', seed: 0.7 });
    if (kiFull) { g.globalAlpha = 0.55 + 0.45 * Math.sin(G.t * 8); g.fillStyle = '#ffe27a'; g.font = `700 11px ${FONT}`; g.textAlign = 'left'; g.fillText(UI.t('kiReady'), L + 214, Tp + 36); g.globalAlpha = clamp(HU.intro * 2, 0, 1); }
    // --- gourds
    const healing = p.st === 'heal';
    for (let i = 0; i < mf; i++) gourdIcon(L + 58 + i * 21, Tp + 55 + (healing ? Math.sin(G.t * 16 + i) * 1.5 : 0), HU.g[i], HU.gPop[i]);
    // --- spirit
    const sx = L + 52, sy = Tp + 82, pop = HU.spPop;
    g.save(); g.translate(sx, sy - 5); g.scale(1 + pop * 0.35, 1 + pop * 0.35);
    glow(0, 0, 16 + pop * 10, '#9fd8ff', 0.55 + pop * 0.3); g.fillStyle = '#eaf7ff'; g.beginPath(); g.moveTo(0, -6.5); g.quadraticCurveTo(7, -2, 4, 5); g.quadraticCurveTo(0, 8, -4, 5); g.quadraticCurveTo(-7, -2, 0, -6.5); g.fill(); g.restore();
    g.font = `800 ${17 + pop * 3}px ${FONT}`; g.textAlign = 'left'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,0.7)'; g.lineJoin = 'round';
    const st = String(Math.round(G.spShown)); g.strokeText(st, sx + 13, sy + 1); g.fillStyle = pop > 0.1 ? '#fff6c8' : '#fff'; g.fillText(st, sx + 13, sy + 1);
    if (HU.spDeltaT > 0) { g.globalAlpha *= Math.min(1, HU.spDeltaT * 2); g.font = `700 13px ${FONT}`; g.fillStyle = '#9fd8ff'; g.strokeText('+' + HU.spDelta, sx + 20 + st.length * 10, sy - 6 - (1.4 - HU.spDeltaT) * 6); g.fillText('+' + HU.spDelta, sx + 20 + st.length * 10, sy - 6 - (1.4 - HU.spDeltaT) * 6); g.globalAlpha = clamp(HU.intro * 2, 0, 1); }
    g.restore();
    // --- minimap (top right)
    g.save(); g.translate(-slide, 0); g.globalAlpha = clamp(HU.intro * 2, 0, 1);
    drawMini(W - R - 56 - 184 - 10, Tp + 4);
    g.restore();
    // --- combo
    if (G.combo >= 2) {
      if (G.combo !== HU.lastCombo) { HU.comboPop = 1; HU.lastCombo = G.combo; } HU.comboPop = Math.max(0, HU.comboPop - dt * 5);
      const hot = G.combo >= 20 ? '#ff5a4a' : G.combo >= 10 ? '#ffa13a' : '#ffd24a', pp = 1 + HU.comboPop * 0.35, tilt = -0.06 + Math.sin(G.t * 12) * 0.01 * HU.comboPop;
      g.save(); g.translate(L + 6, Tp + 124); g.rotate(tilt); g.scale(pp, pp); g.textAlign = 'left';
      g.font = `800 32px ${D}`; g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,0.65)'; g.strokeText(String(G.combo), 0, 0); g.fillStyle = hot; g.fillText(String(G.combo), 0, 0);
      const cw2 = g.measureText(String(G.combo)).width; g.font = `700 12px ${FONT}`; g.fillStyle = '#fff'; g.fillText(UI.t('combo'), cw2 + 6, 0);
      const bwid = 96 * clamp(G.comboT / 2.4, 0, 1); const bg = g.createLinearGradient(0, 0, 96, 0); bg.addColorStop(0, hot); bg.addColorStop(1, 'rgba(255,255,255,0.85)'); g.fillStyle = bg; g.fillRect(0, 7, bwid, 3);
      g.restore();
    } else HU.lastCombo = 0;
    // --- boss bar
    const b = G.boss;
    if (b && !b.dead) {
      HU.bossT = Math.min(1, HU.bossT + dt * 1.8); const k = easeOutBack(HU.bossT);
      const bbw = Math.min(480, W - 420) * Math.min(1, k), bx2 = W / 2 - bbw / 2, by2 = Tp + 20;
      const bf = b.hp / b.maxhp; b.ghost = b.ghost === undefined ? 1 : b.ghost; if (b.lastHp2 !== undefined && bf < b.lastHp2 - 0.001) { b.hit = 1; b.holdG = 0.4; } b.lastHp2 = bf;
      if (b.holdG > 0) b.holdG -= dt; else b.ghost += (bf - b.ghost) * Math.min(1, dt * 3); if (b.ghost < bf) b.ghost = bf; b.hit = Math.max(0, (b.hit || 0) - dt * 4);
      g.save(); g.globalAlpha = Math.min(1, HU.bossT * 2); g.textAlign = 'center';
      g.font = `800 17px ${D}`; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,0.75)'; g.lineJoin = 'round'; g.strokeText(UI.t(b.def.name), W / 2, by2 - 6); g.fillStyle = '#f4ead0'; g.fillText(UI.t(b.def.name), W / 2, by2 - 6);
      fancyBar(bx2, by2, bbw, 13, bf, b.ghost, b.rage ? '#ff3b2a' : '#ff7a4a', '#9c1c10', { skew: 12, flash: b.hit * 0.6, ticks: 0, seed: 0.4 });
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(bx2 + bbw * 0.5 + 6, by2, 1.5, 13);
      g.restore();
    } else HU.bossT = 0;
    drawBanner();
  }

  function drawBanner() {
    const bn = G.banner; if (!bn) return;
    const dur = bn.dur || 3, k = bn.t < 0.5 ? bn.t / 0.5 : bn.t > dur - 0.7 ? Math.max(0, (dur - bn.t) / 0.7) : 1;
    g.save(); g.globalAlpha = k; g.textAlign = 'center'; g.lineJoin = 'round';
    const D = DISP();
    if (bn.kind === 'boss') {
      const bh = 54 * k; g.fillStyle = '#000'; g.globalAlpha = 0.8 * k; g.fillRect(0, 0, W, bh); g.fillRect(0, H - bh, W, bh); g.globalAlpha = k;
      g.font = `800 60px ${D}`; g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,0.7)'; g.strokeText(bn.text, W / 2, H * 0.4); g.fillStyle = '#ff6b6b'; g.fillText(bn.text, W / 2, H * 0.4);
      g.font = `600 18px ${FONT}`; g.fillStyle = '#ffd24a'; g.fillText(bn.sub, W / 2, H * 0.4 - 66);
    } else if (bn.kind === 'area') {
      const y = H * (bn.small ? 0.86 : 0.3);
      if (bn.small) { g.font = `600 17px ${D}`; g.fillStyle = 'rgba(255,255,255,0.85)'; g.strokeStyle = 'rgba(0,0,0,0.7)'; g.lineWidth = 4; g.strokeText(bn.text, W / 2, y); g.fillText(bn.text, W / 2, y); }
      else {
        g.font = `600 15px ${FONT}`; g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillText(bn.sub, W / 2, y - 40);
        g.font = `800 50px ${D}`; g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,0.65)'; g.strokeText(bn.text, W / 2, y); g.fillStyle = '#f4f1e6'; g.fillText(bn.text, W / 2, y);
        const lw = 160 * k; g.fillStyle = 'rgba(244,241,230,0.7)'; g.fillRect(W / 2 - lw, y + 16, lw * 2, 1.5);
      }
    } else if (bn.kind === 'item') {
      const y = H * 0.34; g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, y - 70, W, 130);
      glow(W / 2, y - 30, 120, '#ffd24a', 0.4 * k);
      g.font = `600 14px ${FONT}`; g.fillStyle = '#ffd24a'; g.fillText(UI.t('gotItem'), W / 2, y - 44);
      g.font = `800 38px ${D}`; g.fillStyle = '#fff'; g.fillText(bn.text, W / 2, y);
      g.font = `500 16px ${FONT}`; g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillText(bn.sub, W / 2, y + 30);
    } else if (bn.kind === 'died') {
      g.font = `800 64px ${D}`; g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,0.8)'; g.strokeText(bn.text, W / 2, H * 0.5); g.fillStyle = '#d6343c'; g.fillText(bn.text, W / 2, H * 0.5);
    } else if (bn.kind === 'victory' || bn.kind === 'fire') {
      const y = H * 0.4; g.font = `800 ${bn.kind === 'fire' ? 40 : 52}px ${D}`; g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,0.65)'; g.strokeText(bn.text, W / 2, y); g.fillStyle = bn.kind === 'fire' ? '#ffb347' : '#ffd24a'; g.fillText(bn.text, W / 2, y);
      g.font = `600 17px ${FONT}`; g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillText(bn.sub, W / 2, y + 30);
    }
    g.restore();
  }
  // ---------------------------------------------------------------- loop
  let last = 0; const perf = { n: 0, sum: 0, t: 0, good: 0 };
  function frame(ts) {
    requestAnimationFrame(frame);
    const raw = (ts - last) / 1000 || 0.016; const dt = Math.min(0.034, raw); last = ts; G.dt = dt;
    perf.n++; perf.sum += Math.min(raw, 0.2); perf.t += raw;
    if (perf.t >= 1 && G.mode !== 'loading') {
      const avg = perf.sum / perf.n; perf.t = 0; perf.n = 0; perf.sum = 0;
      if (avg > 0.027 && rs > 0.55) { rs = Math.max(0.55, rs - 0.15); resize(); perf.good = 0; }
      else if (avg > 0.036 && Art.quality > 0) { Art.setQuality(0); }
      else if (avg < 0.0185) { if (++perf.good >= 4 && rs < 1) { rs = Math.min(1, rs + 0.1); resize(); perf.good = 0; } } else perf.good = 0;
    }
    try {
      update(dt);
      g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
      const fd = G.fadeT - G.fade; G.fade += clamp(fd, -dt * 3.5, dt * 5);
      if (G.mode === 'loading' || (G.mode === 'trans' && G.fade >= 0.99)) { g.fillStyle = '#05060b'; g.fillRect(0, 0, W, H); if (G.mode === 'trans' && G.p && G.banner) { G.banner.t += dt; drawBanner(); } return; }
      drawWorld(dt);
      if (G.fade > 0.003 && G.mode !== 'menu') { g.fillStyle = `rgba(5,6,11,${G.fade})`; g.fillRect(0, 0, W, H); }
      if ((G.mode === 'play' || G.mode === 'pause' || G.mode === 'end' || G.mode === 'rest' || G.mode === 'trans') && G.p && G.room) drawHUD();
    } catch (err) {
      if (!G.errShown) { G.errShown = true; console.error(err); }
    }
  }

  // ---------------------------------------------------------------- UI wiring
  let settingsReturn = 'menu';
  const ACTIONS = {
    continue() { Sound.init(); continueGame(); },
    newgame() { if (hasSave()) UI.show('confirm'); else newGame(); },
    'newgame-yes'() { newGame(); },
    'newgame-no'() { UI.show('menu'); },
    settings() { settingsReturn = 'menu'; UI.show('settings'); },
    help() { settingsReturn = 'menu'; UI.show('help'); },
    menu() { showMenu(); },
    back() { showMenu(); },
    'back-from-settings'() { if (settingsReturn === 'menu') showMenu(); else UI.show(settingsReturn); },
    'back-from-help'() { if (settingsReturn === 'menu') showMenu(); else UI.show(settingsReturn); },
    'pause-settings'() { settingsReturn = 'pause'; UI.show('settings'); },
    resume, quit() { toMenu(); },
    map() { openMap(); },
    'map-back'() { MAPTRAVEL = false; UI.show(G.mode === 'rest' ? 'rest' : 'pause'); },
    'map-go'() { travelGo(); },
    'rest-offer'() { showRestView('offer'); },
    'rest-travel'() { openTravelMap(); },
    'rest-back'() { showRestView('menu'); },
    'rest-close'() { closeRest(); },
    'end-continue'() { UI.hideAll(); G.mode = 'play'; document.body.classList.add('playing'); document.getElementById('btn-pause').classList.remove('hidden'); G.musicTheme = -1; Sound.startMusic(G.theme); G.musicTheme = G.theme; }
  };
  document.querySelectorAll('[data-action]').forEach(b => b.addEventListener('click', () => { Sound.init(); Sound.play('click'); const f = ACTIONS[b.dataset.action]; if (f) f(); }));
  document.getElementById('btn-pause').addEventListener('pointerdown', e => { e.preventDefault(); pause(); });
  document.getElementById('dialog').addEventListener('pointerdown', () => hideDialog());
  Input.onPause(() => { if (G.mode === 'play') pause(); else if (G.mode === 'pause') resume(); else if (G.mode === 'rest') closeRest(); else if (UI.cur === 'map') { MAPTRAVEL = false; UI.show(G.mode === 'rest' ? 'rest' : 'pause'); } });
  Sprite.init(); Props.init(); Bosses.init(); EnemyArt.init();
  Input.onAny(() => Sound.init());
  window.addEventListener('pointerdown', () => Sound.init(), { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'play') pause(); });
  UI.onLang = () => { if (UI.cur === 'menu') showMenu(); };

  function onBack() {
    if (G.mode === 'play') pause();
    else if (G.mode === 'pause') resume();
    else if (G.mode === 'rest') closeRest();
    else if (UI.cur === 'map') UI.show('pause');
    else if (UI.cur === 'menu') { try { window.Capacitor.Plugins.App.exitApp(); } catch (e) { /* not native */ } }
    else if (UI.cur === 'settings' || UI.cur === 'help') { if (settingsReturn === 'menu') showMenu(); else UI.show(settingsReturn); }
    else if (UI.cur === 'end') toMenu();
    else showMenu();
  }
  try { const A = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App; if (A && A.addListener) A.addListener('backButton', onBack); } catch (e) { /* ignore */ }

  // ---------------------------------------------------------------- boot
  UI.load(); UI.bindSettings(); UI.applyLang(); UI.applySettings(); Input.setup(); resize();
  if (hasSave()) loadWorldSave();
  window.__api = { gotoRoom, pause, resume, toMenu, newGame, continueGame, G, WS: () => WS, World, spawnEnemy, hurtPlayer, hitEnemy, update, saveWorld, interact: () => G.near && doInteract(G.near) };
  (async () => {
    try {
      UI.applyLang(); setProgress(0.02, UI.t('loading'));
      if (document.fonts && document.fonts.load) { try { await Promise.race([Promise.all([document.fonts.load('700 16px Vazirmatn'), document.fonts.load('800 16px "Shippori Mincho"')]), new Promise(r => setTimeout(r, 1500))]); } catch (e) { /* font optional */ } }
      await new Promise(r => setTimeout(r, 30));
      G.building = true;
      await Art.build(0, W, 1, p => setProgress(0.05 + p * 0.95));
      G.theme = 0; G.building = false; G.fade = 0; G.fadeT = 0;
      G.menuP = makePlayer(); G.mode = 'menu'; showMenu(); Sound.startMusic(0);
      requestAnimationFrame(frame);
    } catch (err) { fatal(err); }
  })();
})();
