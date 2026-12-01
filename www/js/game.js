'use strict';
/* Samurai Shadow: core game loop, player, enemies, bosses, projectiles, HUD, flow. */
(() => {
  const H = 540, GY = 440;
  const cv = document.getElementById('game');
  const g = cv.getContext('2d');
  let W = 960, scale = 1, dpr = 1;
  const DIFF = [{ dmg: 0.7, hp: 0.8, w: 1.2, tok: 1 }, { dmg: 1, hp: 1, w: 1, tok: 2 }, { dmg: 1.35, hp: 1.2, w: 0.85, tok: 3 }];
  const diff = () => DIFF[UI.S.diff] || DIFF[1];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const sign = v => v < 0 ? -1 : 1;
  const FONT = '"Vazirmatn", system-ui, sans-serif';

  // ---------------------------------------------------------------- state
  const G = {
    mode: 'loading', stage: 0, theme: 0, t: 0, cam: 0, camY: 0, shake: 0, freeze: 0, slow: 0, slowT: 0, flash: 0,
    p: null, en: [], pr: [], parts: [], pick: [], fl: [], arcs: [], lock: null, enc: null, encIdx: 0, advance: 0,
    kills: 0, combo: 0, comboT: 0, maxCombo: 0, dmgTaken: 0, parries: 0, score: 0, time: 0,
    overT: 0, clearT: 0, banner: null, boss: null, menuCam: 0, len: 4000, building: false, insets: { l: 0, r: 0, t: 0, b: 0 }, hintT: 0
  };
  window.__G = G;

  // ---------------------------------------------------------------- sizing
  function readInsets() {
    const s = getComputedStyle(document.getElementById('safe-probe'));
    G.insets = { l: parseFloat(s.paddingLeft) || 0, r: parseFloat(s.paddingRight) || 0, t: parseFloat(s.paddingTop) || 0, b: parseFloat(s.paddingBottom) || 0 };
  }
  function resize() {
    const cw = window.innerWidth, ch = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    scale = ch / H;
    W = clamp(cw / scale, 700, 1280);
    const wpx = Math.round(W * scale);
    cv.style.width = wpx + 'px'; cv.style.height = ch + 'px';
    cv.style.left = Math.round((cw - wpx) / 2) + 'px'; cv.style.right = 'auto';
    cv.width = Math.round(wpx * dpr); cv.height = Math.round(ch * dpr);
    readInsets();
  }
  let rsT = 0;
  function onResize() {
    resize();
    clearTimeout(rsT);
    rsT = setTimeout(() => { if (G.mode !== 'loading' && !G.building) Art.build(G.theme, W, dpr > 1.5 ? 1.25 : 1); }, 300);
  }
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
    G.arcs.push({ x: f.x + f.face * 18 * f.scale, y: f.y - 72 * f.scale, face: f.face, style, col, r: (big ? 96 : 78) * f.scale, life: 0.2, max: 0.2 });
  }
  function addShake(v) { if (UI.S.shake) G.shake = Math.min(14, Math.max(G.shake, v)); }

  // ---------------------------------------------------------------- player
  function makePlayer() {
    return {
      x: 140, y: GY, vx: 0, vy: 0, face: 1, scale: 1.1, onGround: true, hp: 100, maxhp: 100, ghost: 100, ki: 0,
      pal: Data.pal.player, head: 'topknot', weapon: 'katana', scarfCol: '#c1272d', pose: Rig.POSE.idle, animT: 0,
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
    const reach = p.air ? 104 : (p.combo === 2 ? 122 : 104);
    const a = p.x - p.face * 8, b = p.x + p.face * reach;
    return { x1: Math.min(a, b), x2: Math.max(a, b), y1: p.y - 150 * p.scale, y2: p.y + (p.air ? 28 : 8) };
  }
  function enemyHurtbox(e) {
    const w = 26 * e.scale + 6;
    return { x1: e.x - w, x2: e.x + w, y1: e.y - 125 * e.scale, y2: e.y + 2 };
  }
  const overlap = (a, b) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
  const playerHurtbox = p => ({ x1: p.x - 18, x2: p.x + 18, y1: p.y - 118, y2: p.y });

  function updatePlayer(dt) {
    const p = G.p;
    p.animT += dt; p.inv -= dt; p.dashCd -= dt; p.coyote -= dt; p.comboRst -= dt;
    p.alpha = p.inv > 0 && p.st !== 'dash' ? (Math.floor(G.t * 22) % 2 ? 0.45 : 1) : 1;
    if (p.dead) { p.stT += dt; p.pose = Rig.mix(p.pose, Rig.POSE.dead, 1 - Math.exp(-dt * 10)); p.vx *= 0.9; moveBodyY(p, dt); p.x += p.vx * dt; return; }
    const ax = Input.axis();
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
      p.dashT -= dt; p.vx = p.dashDir * 760; p.vy = 0;
      p.pose = Rig.mix(p.pose, Rig.POSE.dash, 1 - Math.exp(-dt * 30));
      p.x += p.vx * dt; boundPlayer(p);
      if (Math.random() < 0.7) G.parts.push({ k: 'ghost', x: p.x, y: p.y, face: p.face, life: 0.22, max: 0.22, pose: p.pose, sc: p.scale });
      if (p.dashT <= 0) { p.st = 'idle'; p.vx = p.dashDir * 200; }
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

    const speed = p.blocking ? 55 : 255;
    const target = ax * speed;
    p.vx += (target - p.vx) * Math.min(1, dt * (p.onGround ? 16 : 7));
    if (Math.abs(ax) > 0.1 && !p.blocking) p.face = sign(ax);

    // jump
    if (Input.buffered('jump', 130) && !p.blocking) {
      if (p.onGround || p.coyote > 0) { p.vy = -850; p.onGround = false; p.jumps = 1; p.coyote = 0; Input.consume('jump'); Sound.play('jump'); dust(p.x, p.y, 5); }
      else if (p.jumps < 2) { p.vy = -760; p.jumps = 2; Input.consume('jump'); Sound.play('jump'); ring(p.x, p.y - 20, '#ffffff', 40, 0.2); }
    }
    // dash
    if (Input.buffered('dash', 130) && p.dashCd <= 0 && (p.onGround || p.airDash)) {
      p.st = 'dash'; p.dashT = 0.2; p.inv = Math.max(p.inv, 0.3); p.dashCd = 0.55; p.dashDir = Math.abs(ax) > 0.1 ? sign(ax) : p.face; p.face = p.dashDir;
      if (!p.onGround) p.airDash = false;
      p.blocking = false; Input.consume('dash'); Sound.play('dash'); dust(p.x, p.y, 6, -p.dashDir); return;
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
      p.runPh += Math.abs(p.vx) * dt * 0.048;
      target2 = Rig.runPose(p.runPh, 0.16 + Math.abs(p.vx) / 255 * 0.16, false);
      p.stepT -= dt; if (p.stepT <= 0) { p.stepT = 0.2; dust(p.x - p.face * 8, p.y, 1, -p.face); }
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
  function moveBodyY(o, dt) {
    o.vy += 2300 * dt; if (o.vy > 1300) o.vy = 1300;
    o.y += o.vy * dt;
    if (o.y >= GY) { o.y = GY; if (!o.onGround && o.vy > 380 && !o.dead) { Sound.play('land'); dust(o.x, GY, 5); } o.vy = 0; o.onGround = true; if (o.jumps !== undefined) { o.jumps = 0; o.airDash = true; } }
    else { if (o.onGround) o.coyote = 0.09; o.onGround = false; }
  }
  function physics(p, dt) { moveBodyY(p, dt); p.x += p.vx * dt; boundPlayer(p); }

  function updatePlayerAttack(p, dt, ax) {
    p.stT += dt;
    const i = p.combo, air = p.air;
    const wD = air ? 0.06 : ATK_W[i], aD = air ? 0.1 : ATK_A[i], fD = air ? 0.2 : ATK_F[i];
    const style = air ? 'air' : ATK_STYLE[i];
    if (p.phase === 'w' && p.stT >= wD) {
      p.phase = 'a'; p.stT = 0; Sound.play(i === 2 && !air ? 'slash' : 'slash');
      p.vx = p.face * (air ? 200 : (i === 2 ? 420 : 280));
      slashArc(p, air ? 'air' : style, '#e9f4ff', i === 2 && !air);
    } else if (p.phase === 'a' && p.stT >= aD) { p.phase = 'f'; p.stT = 0; }
    else if (p.phase === 'f' && p.stT >= fD) { p.st = 'idle'; p.comboRst = 0.28; p.vx *= 0.4; return; }

    const u = p.phase === 'w' ? p.stT / wD : p.phase === 'a' ? p.stT / aD : p.stT / fD;
    p.pose = Rig.attackPose(style, p.phase, Math.min(1, u));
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
      if (Input.buffered('dash', 130) && p.dashCd <= 0 && (p.onGround || p.airDash)) {
        p.st = 'dash'; p.dashT = 0.2; p.inv = Math.max(p.inv, 0.3); p.dashCd = 0.55; p.dashDir = Math.abs(ax) > 0.1 ? sign(ax) : p.face; p.face = p.dashDir;
        if (!p.onGround) p.airDash = false; Input.consume('dash'); Sound.play('dash'); p.shine = false; return;
      }
      if (Input.buffered('jump', 130) && p.onGround) { p.vy = -850; p.onGround = false; p.jumps = 1; Input.consume('jump'); Sound.play('jump'); p.st = 'idle'; return; }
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
        G.pr.push({ k: 'wave', own: 'p', x: p.x + p.face * 40, y: p.y, vx: p.face * 780, w: 46, h: 160, dmg: 58, life: 1.3, pierce: true, hit: new Set(), face: p.face });
        addShake(9); G.slow = 0.12; G.slowT = 0.25; Sound.play('heavy'); G.flash = 0.35;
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
    const stunBonus = e.st === 'stun' ? 1.6 : 1;
    e.hp -= dmg * stunBonus; e.flash = 0.14;
    p.ki = Math.min(100, p.ki + (heavy ? 9 : 6));
    if (p.ki >= 100 && !document.body.classList.contains('ki-full')) { document.body.classList.add('ki-full'); Sound.play('pickup'); UI.toast(UI.t('kiReady'), 1200); }
    G.combo++; G.comboT = 2.4; G.maxCombo = Math.max(G.maxCombo, G.combo); G.score += Math.round(dmg * 2 + G.combo * 2);
    const hx = e.x - dirx * 14, hy = e.y - 70 * e.scale;
    spark(hx, hy, heavy ? 16 : 9, heavy ? '#ffe9a8' : '#ffffff', heavy ? 420 : 300, 0.3);
    ring(hx, hy, '#ffffff', heavy ? 70 : 44, 0.22);
    Sound.play(heavy ? 'heavy' : 'hit'); Sound.vibrate(heavy ? 35 : 18);
    G.freeze = heavy ? 0.1 : 0.055; addShake(heavy ? 7 : 3.5);
    floater(e.x, e.y - 130 * e.scale, String(Math.round(dmg * stunBonus)), heavy ? '#ffd24a' : '#ffffff', heavy ? 24 : 18);
    if (e.hp <= 0) { killEnemy(e, dirx); return; }
    const kbScale = e.boss ? 0.12 : e.def.armor ? 0.35 : 1;
    e.vx = dirx * (heavy ? 420 : 230) * kbScale;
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
    e.dead = true; e.st = 'dead'; e.deadT = 0; e.vx = dirx * 180; e.vy = -180; e.onGround = false; e.tele = 0; e.alpha = 1; e.ghosted = false;
    G.kills++; G.score += e.def.score || 100;
    Sound.play('die'); spirit(e.x, e.y); ring(e.x, e.y - 60 * e.scale, '#ffffff', 90, 0.35);
    if (!e.boss && Math.random() < 0.16) G.pick.push({ x: e.x, y: GY, kind: 'hp', t: 0 });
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
    p.vx = dirx * (kb || 300); p.vy = -280; p.onGround = false;
    Sound.play('hurt'); Sound.vibrate(70); G.freeze = 0.08; addShake(8);
    spark(p.x, p.y - 70, 10, '#ff6b6b', 300, 0.35);
    G.flashRed = 0.35;
    if (p.hp <= 0) {
      p.hp = 0; p.dead = true; p.st = 'dead'; p.stT = 0; p.vx = dirx * 260; p.vy = -420; p.onGround = false; G.overT = 0; Sound.play('die'); Sound.stopMusic();
      G.slow = 0.3; G.slowT = 1.2;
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
      hideWeapon: false, nocked: false, draw: 0, hitDone: false, chain: 0, trail: [], trailOn: false, shine: false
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
    if (e.st === 'dead') {
      e.deadT += dt; e.vx *= Math.pow(0.1, dt);
      moveBodyY(e, dt); e.x += e.vx * dt;
      e.pose = Rig.mix(e.pose, Rig.POSE.dead, 1 - Math.exp(-dt * 12));
      e.rot = -Math.min(1.45, e.deadT * 5) * 1.0; e.alpha = clamp(1.6 - e.deadT, 0, 1); e.hideWeapon = e.deadT > 0.4;
      return;
    }
    if (e.boss && !e.entered && G.lock && e.x < G.lock.r - 60) e.entered = true;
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
    e.face = sign(dx);
    let want = 0, moving = false;
    if (d.ranged) {
      if (ad < d.keep - 70) want = -e.face * spd; else if (ad > d.keep + 90) want = e.face * spd;
    } else {
      const eng = d.engage || 90;
      const slotFull = !e.boss && meleeTokensUsed() >= diff().tok;
      if (slotFull) {
        const hold = 190 + (e.strafe > 0 ? 40 : 0);
        if (ad < hold - 20) want = -e.face * spd * 0.6; else if (ad > hold + 40) want = e.face * spd * 0.8;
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
      target = Rig.runPose(back ? -e.runPh : e.runPh, 0.14 + Math.abs(e.vx) / 200 * 0.1, e.weapon === 'bow');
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
          e.cd = (e.boss ? rnd(0.45, 1.1) : rnd(0.9, 1.9)) * (e.rage ? 0.7 : 1) * (UI.S.diff === 0 ? 1.25 : UI.S.diff === 2 ? 0.8 : 1);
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
      G.pr.push({ k: 'arrow', own: 'e', x: hx, y: hy, vx: e.face * 560, vy: aim * 560, dmg: a.dmg, life: 2.2 });
    } else if (a.kind === 'throw') {
      const n = a.n || 1;
      for (let i = 0; i < n; i++) {
        const off = (i - (n - 1) / 2) * 0.2;
        G.pr.push({ k: 'shuriken', own: 'e', x: hx, y: hy, vx: e.face * 580 * Math.cos(off), vy: 580 * Math.sin(off) + (p.y - 70 - hy) * 0.35, dmg: a.dmg, life: 2, rot: 0 });
      }
    } else if (a.kind === 'wave') {
      G.pr.push({ k: 'wave', own: 'e', x: e.x + e.face * 60, y: GY, vx: e.face * 470, w: 40, h: 92, dmg: a.dmg, life: 1.9, pierce: false, hit: new Set(), face: e.face });
      slashArc(e, 'slashUp', '#ff5a6e', true);
    } else if (a.kind === 'smash') {
      const sx = e.x + e.face * a.reach * 0.85;
      Sound.play('shock'); addShake(e.boss ? 9 : 5); dust(sx, GY, 10); spark(sx, GY - 10, 12, '#ffd9a0', 300, 0.35); ring(sx, GY - 6, '#ffd9a0', 90, 0.3);
      if (a.shock || e.boss) {
        G.pr.push({ k: 'shock', own: 'e', x: sx, y: GY, vx: e.face * 460, w: 46, h: 34, dmg: Math.round(a.dmg * 0.6), life: 1.1, face: e.face });
        G.pr.push({ k: 'shock', own: 'e', x: sx, y: GY, vx: -e.face * 460, w: 46, h: 34, dmg: Math.round(a.dmg * 0.6), life: 0.5, face: -e.face });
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
      o.x += o.vx * dt; if (o.vy) o.y += o.vy * dt;
      if (o.k === 'shuriken') o.rot = (o.rot || 0) + dt * 22;
      if (o.k === 'shock' && Math.random() < 0.5) dust(o.x, GY, 1, -o.face);
      if (o.own === 'e') {
        if (o.pierce === false && o.hitDone) continue;
        const hb = playerHurtbox(p);
        let box;
        if (o.k === 'arrow') box = { x1: o.x - 20, x2: o.x + 20, y1: o.y - 5, y2: o.y + 5 };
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

  // ---------------------------------------------------------------- encounters
  function startEnc() {
    const s = Data.STAGES[G.stage], def = s.enc[G.encIdx];
    G.enc = { def, gi: 0, boss: !!def.boss };
    const lx = clamp(G.p.x - 210, 0, G.len - W);
    G.lock = { l: lx, r: lx + W - 210, vr: lx + W };
    Sound.setIntensity(def.boss ? 2 : 1);
    if (def.boss) {
      const bd = Data.BOSS[def.boss];
      const b = spawnEnemy(def.boss, G.lock.vr, true); b.cd = 2.2; G.boss = b;
      b.x = G.lock.vr + 80; b.vx = -200;
      G.banner = { text: UI.t(bd.name), sub: UI.t('boss'), t: 0 };
      Sound.play('gong');
    } else spawnGroup();
  }
  function spawnGroup() {
    const e = G.enc, grp = e.def.groups[e.gi]; e.gi++;
    grp.forEach((t, i) => {
      const side = (i + e.gi) % 2 ? 1 : -1;
      const x = side > 0 ? G.lock.vr + 70 + i * 60 : G.lock.l - 70 - i * 60;
      const m = spawnEnemy(t, x, false); m.cd = rnd(0.8, 2.2);
    });
  }
  function updateEncounters(dt) {
    const s = Data.STAGES[G.stage], p = G.p;
    if (!G.enc && G.encIdx < s.enc.length && p.x >= s.enc[G.encIdx].x) startEnc();
    if (G.enc && !G.enc.boss) {
      const alive = G.en.filter(e => !e.dead).length;
      if (G.enc.gi < G.enc.def.groups.length && alive <= 1) spawnGroup();
      else if (G.enc.gi >= G.enc.def.groups.length && alive === 0) {
        G.enc = null; G.lock = null; G.encIdx++; G.advance = 4; Sound.setIntensity(0);
        if (G.encIdx === s.enc.length - 1) { G.pick.push({ x: p.x + 160, y: GY, kind: 'hp', t: 0 }, { x: p.x + 230, y: GY, kind: 'hp', t: 0 }); }
      }
    }
    if (G.advance > 0) G.advance -= dt;
  }

  // ---------------------------------------------------------------- stage flow
  function startStage(idx) {
    if (G.building) return;
    G.building = true; G.mode = 'loading'; UI.show('loading');
    document.body.classList.remove('playing', 'ki-full');
    document.getElementById('btn-pause').classList.add('hidden');
    setTimeout(() => {
      G.stage = idx; G.theme = idx; Art.build(idx, W, dpr > 1.5 ? 1.25 : 1);
      Object.assign(G, { t: 0, cam: 0, camY: 0, shake: 0, freeze: 0, slow: 0, slowT: 0, flash: 0, flashRed: 0, p: makePlayer(), en: [], pr: [], parts: [], pick: [], fl: [], arcs: [], lock: null, enc: null, encIdx: 0,
        advance: 2, kills: 0, combo: 0, comboT: 0, maxCombo: 0, dmgTaken: 0, parries: 0, score: 0, time: 0, overT: 0, clearT: 0, winT: 0, boss: null, bossDead: false, len: Data.STAGES[idx].len });
      G.banner = { text: UI.t('s' + (idx + 1)), sub: UI.t('stage') + ' ' + (idx + 1), t: 0, stage: true };
      Input.clear(); Sound.startMusic(idx); Sound.setIntensity(0);
      UI.hideAll(); document.body.classList.add('playing'); document.getElementById('btn-pause').classList.remove('hidden');
      G.mode = 'play'; G.building = false;
      if (!UI.S.seen) { UI.S.seen = true; UI.save(); UI.toast(UI.t('hMoveT'), 3600); }
    }, 40);
  }
  function stageClear() {
    G.mode = 'clear'; Input.clear();
    document.body.classList.remove('playing'); document.getElementById('btn-pause').classList.add('hidden');
    const s = Data.STAGES[G.stage];
    const pts = 100 - G.dmgTaken * 0.35 - Math.max(0, G.time - s.par) / 5 + G.parries * 2.5 + Math.min(10, G.maxCombo * 0.5);
    const grade = pts >= 88 ? 'S' : pts >= 72 ? 'A' : pts >= 52 ? 'B' : 'C';
    const total = Math.round(G.score + Math.max(0, 200 - G.time) * 4);
    const rank = { S: 4, A: 3, B: 2, C: 1 };
    const prev = UI.S.best[G.stage];
    if (!prev || total > prev.score) UI.S.best[G.stage] = { grade: prev && rank[prev.grade] > rank[grade] ? prev.grade : grade, score: total };
    else if (rank[grade] > rank[prev.grade]) prev.grade = grade;
    UI.S.unlocked = Math.max(UI.S.unlocked || 1, Math.min(4, G.stage + 2)); UI.save();
    const mm = Math.floor(G.time / 60), ss = String(Math.floor(G.time % 60)).padStart(2, '0');
    document.getElementById('clear-grade').textContent = grade;
    document.getElementById('clear-stats').innerHTML = [
      [UI.t('time'), mm + ':' + ss], [UI.t('kills'), G.kills], [UI.t('maxCombo'), G.maxCombo], [UI.t('parries'), G.parries], [UI.t('damage'), Math.round(G.dmgTaken)], [UI.t('score'), total]
    ].map(r => `<span>${r[0]}</span><span>${r[1]}</span>`).join('');
    document.getElementById('btn-next').style.display = G.stage >= 3 ? 'none' : '';
    Sound.stopMusic();
    if (G.stage >= 3) { G.mode = 'end'; UI.show('end'); } else UI.show('clear');
  }
  function gameOver() {
    G.mode = 'over'; Input.clear();
    document.body.classList.remove('playing'); document.getElementById('btn-pause').classList.add('hidden');
    document.getElementById('over-stats').innerHTML = [[UI.t('kills'), G.kills], [UI.t('maxCombo'), G.maxCombo], [UI.t('score'), G.score]].map(r => `<span>${r[0]}</span><span>${r[1]}</span>`).join('');
    UI.show('over');
  }
  function pause() {
    if (G.mode !== 'play') return;
    G.mode = 'pause'; Input.clear(); document.body.classList.remove('playing'); Sound.stopMusic(); UI.show('pause');
  }
  function resume() {
    if (G.mode !== 'pause') return;
    UI.hideAll(); G.mode = 'play'; document.body.classList.add('playing'); Sound.startMusic(G.theme); Sound.setIntensity(G.enc ? (G.enc.boss ? 2 : 1) : 0);
  }
  function toMenu() {
    G.mode = 'menu'; Input.clear(); Sound.stopMusic(); document.body.classList.remove('playing', 'ki-full'); document.getElementById('btn-pause').classList.add('hidden');
    if (G.theme !== 0 || G.building) { G.building = true; setTimeout(() => { Art.build(0, W, 1); G.theme = 0; G.building = false; }, 30); }
    G.menuP = makePlayer(); G.menuP.x = 0;
    UI.show('menu'); Sound.startMusic(0);
  }

  // ---------------------------------------------------------------- main update
  function update(dt) {
    G.t += dt;
    if (G.mode === 'play') {
      if (G.freeze > 0) { G.freeze -= dt; updateFx(dt); return; }
      if (G.slowT > 0) { G.slowT -= dt; dt *= G.slow; }
      G.time += dt;
      updatePlayer(dt);
      updateEncounters(dt);
      for (const e of G.en) updateEnemy(e, dt);
      G.en = G.en.filter(e => !(e.dead && e.deadT > 1.6));
      updateProjectiles(dt); updatePickups(dt);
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
      G.camY += ((p.y < GY ? (p.y - GY) * -0.08 : 0) - G.camY) * Math.min(1, dt * 5);
      if (p.dead) { G.overT += dt / Math.max(0.3, G.slowT > 0 ? G.slow : 1); if (G.overT > 1.5) gameOver(); }
      if (G.bossDead) { G.clearT += dt / Math.max(0.2, G.slowT > 0 ? G.slow : 1); if (G.clearT > 3) { G.bossDead = false; G.p.st = 'win'; G.winT = 0; } }
      if (G.p.st === 'win') { G.winT += dt; if (G.winT > 1) { G.winT = -1e9; stageClear(); return; } }
      Art.update(dt, W);
      updateFx(dt);
    } else if (G.mode === 'menu' || G.mode === 'pause' || G.mode === 'over' || G.mode === 'clear' || G.mode === 'end') {
      if (G.mode === 'menu') { G.menuCam += dt * 28; Art.update(dt, W); updateFx(dt); const mp = G.menuP; if (mp) { mp.animT += dt; mp.pose = Object.assign({}, Rig.POSE.idle, { lean: Rig.POSE.idle.lean + Math.sin(mp.animT * 2.4) * 0.03 }); } }
    }
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 30);
    if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 1.8);
    if (G.flashRed > 0) G.flashRed = Math.max(0, G.flashRed - dt * 1.8);
    if (G.banner) { G.banner.t += dt; if (G.banner.t > 3) G.banner = null; }
  }

  function updateFx(dt) {
    for (const k of G.parts) {
      k.life -= dt;
      if (k.k === 'spark' || k.k === 'dust' || k.k === 'spirit') {
        k.x += k.vx * dt; k.y += k.vy * dt; if (k.grav) k.vy += k.grav * dt;
        if (k.k === 'dust') { k.vx *= Math.pow(0.1, dt); }
      }
    }
    G.parts = G.parts.filter(k => k.life > 0);
    for (const f of G.fl) { f.life -= dt; f.y += f.vy * dt; f.vy *= Math.pow(0.15, dt); }
    G.fl = G.fl.filter(f => f.life > 0);
    for (const a of G.arcs) a.life -= dt;
    G.arcs = G.arcs.filter(a => a.life > 0);
    if (G.parts.length > 400) G.parts.splice(0, G.parts.length - 400);
  }

  // ---------------------------------------------------------------- rendering
  function drawFighter(f, T, dt) {
    // shadow
    const air = Math.max(0, (GY - f.y));
    g.fillStyle = `rgba(0,0,0,${0.35 * (1 - Math.min(0.7, air / 220)) * (f.alpha === undefined ? 1 : f.alpha)})`;
    g.beginPath(); g.ellipse(f.x, GY + 2, 30 * f.scale * (1 - air / 600), 7 * f.scale, 0, 0, 7); g.fill();
    if (f.alpha !== undefined && f.alpha <= 0.02) return;
    Rig.draw(g, f, dt, T.rim, T.amb);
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
      if (f.trailOn) f.trail.push({ x: wx, y: wy, life: 0.16 });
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
        g.save(); g.translate(o.x, o.y); g.rotate(Math.atan2(o.vy, o.vx));
        g.strokeStyle = '#d8c9a0'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-24, 0); g.lineTo(10, 0); g.stroke();
        g.fillStyle = '#e8eef4'; g.beginPath(); g.moveTo(10, -3.4); g.lineTo(20, 0); g.lineTo(10, 3.4); g.fill();
        g.strokeStyle = '#b3282d'; g.lineWidth = 2; g.beginPath(); g.moveTo(-24, 0); g.lineTo(-30, -4); g.moveTo(-24, 0); g.lineTo(-30, 4); g.stroke();
        if (o.own === 'p') { g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(190,230,255,0.7)'; g.lineWidth = 5; g.beginPath(); g.moveTo(-30, 0); g.lineTo(18, 0); g.stroke(); }
        g.restore();
      } else if (o.k === 'shuriken') {
        g.save(); g.translate(o.x, o.y); g.rotate(o.rot || 0);
        g.fillStyle = '#c9ced6'; g.beginPath();
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.lineTo(Math.cos(a) * 12, Math.sin(a) * 12); g.lineTo(Math.cos(a + 0.785) * 3.5, Math.sin(a + 0.785) * 3.5); }
        g.closePath(); g.fill(); g.fillStyle = '#1a1a22'; g.beginPath(); g.arc(0, 0, 2, 0, 7); g.fill();
        if (o.own === 'p') { g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(190,230,255,0.7)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 12, 0, 7); g.stroke(); }
        g.restore();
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

  function drawLightning(T) { /* handled in projectiles */ }

  function drawWorld(dt) {
    const T = Art.theme();
    const cam = G.mode === 'menu' ? G.menuCam : G.cam;
    const sx = G.shake ? rnd(-1, 1) * G.shake : 0, sy = G.shake ? rnd(-1, 1) * G.shake * 0.6 : 0;
    g.save(); g.translate(sx, sy);
    Art.draw(g, cam, G.camY, W, G.t);
    g.save(); g.translate(-cam, G.camY * 0.9);
    // pickups, enemies, player
    drawPickups();
    const list = G.en.slice().sort((a, b) => (a.dead ? -1 : 0) - (b.dead ? -1 : 0));
    for (const e of list) {
      drawFighter(e, T, dt);
    }
    if (G.mode === 'menu') {
      const mp = G.menuP; if (mp) { mp.x = cam + W * 0.72; mp.y = GY; mp.face = -1; drawFighter(mp, T, dt); }
    } else if (G.p) {
      for (const k of G.parts) if (k.k === 'ghost') {
        const a = k.life / k.max; g.save(); g.globalAlpha = a * 0.4;
        Rig.draw(g, { x: k.x, y: k.y, face: k.face, scale: k.sc, pal: G.p.pal, head: 'topknot', weapon: 'katana', pose: k.pose, onGround: true, trail: [] }, 0, '#9ad0ff', null);
        g.restore();
      }
      drawFighter(G.p, T, dt);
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
  function bar(x, y, w, h, frac, ghost, c1, c2, skew) {
    const sk = skew || 10;
    const shape = ww => { g.beginPath(); g.moveTo(x + sk, y); g.lineTo(x + ww + sk, y); g.lineTo(x + ww, y + h); g.lineTo(x, y + h); g.closePath(); };
    g.fillStyle = 'rgba(0,0,0,0.55)'; shape(w); g.fill();
    if (ghost > frac) { g.fillStyle = 'rgba(255,255,255,0.75)'; shape(w * clamp(ghost, 0, 1)); g.fill(); }
    const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, c1); gr.addColorStop(1, c2);
    g.fillStyle = gr; shape(w * clamp(frac, 0, 1)); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 1.5; shape(w); g.stroke();
  }
  function drawHUD() {
    const p = G.p, I = G.insets, sc = scale;
    const L = Math.max(18, I.l / sc + 12), R = Math.max(18, I.r / sc + 12), Tp = Math.max(12, I.t / sc + 8);
    const rtl = UI.S.lang === 'fa';
    g.save();
    // player
    const hf = p.hp / p.maxhp; p.ghost = p.ghost > p.hp ? Math.max(p.hp, p.ghost - 0.5) : p.hp;
    const px = rtl ? W - L - 270 : L;
    bar(px, Tp, 270, 16, hf, p.ghost / p.maxhp, '#ff5a5f', '#b3191f');
    const kf = p.ki / 100, full = p.ki >= 100;
    bar(px, Tp + 22, 190, 9, kf, 0, full ? '#ffe27a' : '#7ec8ff', full ? '#e0a21a' : '#2d79c7', 7);
    if (full) { g.globalAlpha = 0.5 + 0.5 * Math.sin(G.t * 8); g.fillStyle = '#ffe27a'; g.font = `700 12px ${FONT}`; g.textAlign = rtl ? 'right' : 'left'; g.fillText(UI.t('kiReady'), rtl ? px + 270 : px + 200, Tp + 31); g.globalAlpha = 1; }
    // combo
    if (G.combo >= 2) {
      const pop = 1 + Math.max(0, G.comboT - 2.2) * 2.5;
      g.save(); g.translate(rtl ? W - L : L, Tp + 80); g.scale(pop, pop); g.textAlign = rtl ? 'right' : 'left';
      g.font = `800 34px ${FONT}`; g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,0.6)'; g.strokeText(String(G.combo), 0, 0); g.fillStyle = '#ffd24a'; g.fillText(String(G.combo), 0, 0);
      g.font = `700 13px ${FONT}`; g.fillStyle = '#fff'; g.fillText(UI.t('combo'), rtl ? -(String(G.combo).length * 22 + 8) : String(G.combo).length * 22 + 8, 0);
      const bw = 90 * clamp(G.comboT / 2.4, 0, 1); g.fillStyle = 'rgba(255,210,74,0.8)'; g.fillRect(rtl ? -bw : 0, 8, bw, 3);
      g.restore();
    }
    // boss bar
    const b = G.boss;
    if (b && !b.dead) {
      const bw = Math.min(460, W - 340), bx = W / 2 - bw / 2, by = Tp + 6;
      b.ghost = b.ghost === undefined ? 1 : b.ghost; const bf = b.hp / b.maxhp; b.ghost += (bf - b.ghost) * 0.06; if (b.ghost < bf) b.ghost = bf;
      bar(bx, by + 16, bw, 12, bf, b.ghost, '#ff6b4a', '#a32016', 12);
      g.textAlign = 'center'; g.font = `800 15px ${FONT}`; g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 3; g.strokeText(UI.t(b.def.name), W / 2, by + 11); g.fillText(UI.t(b.def.name), W / 2, by + 11);
    }
    // advance arrow
    if (G.advance > 0 && !G.lock && G.encIdx < Data.STAGES[G.stage].enc.length) {
      const a = 0.5 + 0.5 * Math.sin(G.t * 6);
      g.globalAlpha = a; g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 18px ${FONT}`;
      g.fillText(UI.t('advance'), W - R - 70, H * 0.42 - 22);
      g.beginPath(); g.moveTo(W - R - 100, H * 0.42 - 8); g.lineTo(W - R - 48, H * 0.42 - 8); g.lineTo(W - R - 48, H * 0.42 - 20); g.lineTo(W - R - 26, H * 0.42 + 2); g.lineTo(W - R - 48, H * 0.42 + 24); g.lineTo(W - R - 48, H * 0.42 + 12); g.lineTo(W - R - 100, H * 0.42 + 12); g.closePath(); g.fill();
      g.globalAlpha = 1;
    }
    // banner
    const bn = G.banner;
    if (bn) {
      const k = bn.t < 0.4 ? bn.t / 0.4 : bn.t > 2.5 ? Math.max(0, (3 - bn.t) / 0.5) : 1;
      g.globalAlpha = k;
      if (!bn.stage) { const bh = 54 * k; g.fillStyle = '#000'; g.globalAlpha = 0.8 * k; g.fillRect(0, 0, W, bh); g.fillRect(0, H - bh, W, bh); g.globalAlpha = k; }
      g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,0.7)';
      g.font = `800 ${bn.stage ? 46 : 60}px ${FONT}`;
      g.strokeText(bn.text, W / 2, H * 0.36); g.fillStyle = bn.stage ? '#fff' : '#ff6b6b'; g.fillText(bn.text, W / 2, H * 0.36);
      g.font = `600 18px ${FONT}`; g.fillStyle = '#ffd24a'; g.strokeText(bn.sub, W / 2, H * 0.36 - (bn.stage ? 54 : 66)); g.fillText(bn.sub, W / 2, H * 0.36 - (bn.stage ? 54 : 66));
      g.globalAlpha = 1;
    }
    g.restore();
  }

  // ---------------------------------------------------------------- loop
  let last = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.034, (ts - last) / 1000 || 0.016); last = ts;
    try {
      update(dt);
      g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
      if (G.mode === 'loading') { g.fillStyle = '#090b13'; g.fillRect(0, 0, W, H); return; }
      drawWorld(dt);
      if (G.mode === 'play' || G.mode === 'pause' || G.mode === 'over' || G.mode === 'clear' || G.mode === 'end') { if (G.p) drawHUD(); }
    } catch (err) {
      if (!G.errShown) { G.errShown = true; console.error(err); }
    }
  }

  // ---------------------------------------------------------------- UI wiring
  function buildStageCards() {
    const grid = document.getElementById('stage-grid'); grid.innerHTML = '';
    Data.STAGES.forEach((s, i) => {
      const th = Art.THEMES[i], b = document.createElement('button'), locked = i + 1 > (UI.S.unlocked || 1);
      b.className = 'card' + (locked ? ' locked' : '');
      b.style.background = `linear-gradient(180deg, ${th.sky[0]}, ${th.sky[1]} 45%, ${th.sky[2]} 75%, ${th.sky[3]})`;
      const best = UI.S.best[i];
      b.innerHTML = `<div class="num">${i + 1}</div><div class="nm">${UI.t('s' + (i + 1))}</div><div class="bs">${UI.t('boss')}: ${UI.t('b' + (i + 1))}</div><div class="bs">${locked ? UI.t('locked') : best ? UI.t('best') + ': ' + best.grade : ''}</div>`;
      if (!locked) b.addEventListener('click', () => { Sound.play('click'); startStage(i); });
      grid.appendChild(b);
    });
  }

  let settingsReturn = 'menu';
  const ACTIONS = {
    play() { buildStageCards(); UI.show('stages'); },
    settings() { settingsReturn = 'menu'; UI.show('settings'); },
    help() { settingsReturn = 'menu'; UI.show('help'); },
    menu() { UI.show('menu'); },
    back() { UI.show('menu'); },
    'back-from-settings'() { UI.show(settingsReturn); },
    'back-from-help'() { UI.show(settingsReturn); },
    'pause-settings'() { settingsReturn = 'pause'; UI.show('settings'); },
    resume, restart() { startStage(G.stage); }, retry() { startStage(G.stage); },
    quit() { toMenu(); },
    next() { startStage(Math.min(3, G.stage + 1)); }
  };
  document.querySelectorAll('[data-action]').forEach(b => b.addEventListener('click', () => { Sound.init(); Sound.play('click'); const f = ACTIONS[b.dataset.action]; if (f) f(); }));
  document.getElementById('btn-pause').addEventListener('pointerdown', e => { e.preventDefault(); pause(); });
  Input.onPause(() => { if (G.mode === 'play') pause(); else if (G.mode === 'pause') resume(); });
  Input.onAny(() => Sound.init());
  window.addEventListener('pointerdown', () => Sound.init(), { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'play') pause(); });
  UI.onLang = () => { if (UI.cur === 'stages') buildStageCards(); };

  function onBack() {
    if (G.mode === 'play') pause();
    else if (G.mode === 'pause') resume();
    else if (UI.cur === 'menu') { try { window.Capacitor.Plugins.App.exitApp(); } catch (e) { /* not native */ } }
    else if (UI.cur === 'settings' || UI.cur === 'help') UI.show(settingsReturn);
    else if (UI.cur === 'over' || UI.cur === 'clear' || UI.cur === 'end') toMenu();
    else UI.show('menu');
  }
  try { const A = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App; if (A && A.addListener) A.addListener('backButton', onBack); } catch (e) { /* ignore */ }

  // ---------------------------------------------------------------- boot
  UI.load(); UI.bindSettings(); UI.applyLang(); UI.applySettings(); Input.setup(); resize();
  window.__api = { startStage, pause, resume, toMenu, G, spawnEnemy, hurtPlayer, hitEnemy, update, stageClear };
  requestAnimationFrame(() => setTimeout(() => {
    G.building = true; Art.build(0, W, dpr > 1.5 ? 1.25 : 1); G.theme = 0; G.building = false;
    G.menuP = makePlayer(); G.mode = 'menu'; UI.show('menu'); requestAnimationFrame(frame);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { UI.applyLang(); });
  }, 30));
})();
