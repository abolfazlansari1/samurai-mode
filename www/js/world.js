'use strict';
/* The connected world: rooms, exits, bonfires, secrets, abilities, upgrades and the save-game shape.
   Rooms are horizontal strips. Exits on the left/right edges link rooms; "doors" are interactive entrances
   (used for secret rooms). Region order: Bamboo Night -> Burning Village -> Snow Shrine -> Crimson Castle. */
const World = (() => {
  // pat  : [type, x]            free-roaming enemies (respawn on rest / death)
  // arena: {x, groups}          locks the room until cleared (reset on rest)
  // boss : {type, x, dir}       one-time boss fight, seals the next region until beaten
  // plats: {x, w, y}            one-way ledges (y = height above the ground)
  // chest: {x, y, id, r}        r = {k:'spirit'|'shard'|'flask'|'abil', n|a}
  // tabs : {x, t}               lore tablets (text key)
  // doors: {x, y, to, at, aty}  interactive doors
  // exits: {L:{to,need}, R:{to,need}}
  const rooms = {
    // ------------------------------------------------ Region 1: Bamboo Night
    a1: { reg: 0, theme: 0, len: 2800, map: [0, 4], fire: 520, spawn: 150,
      pat: [['ashigaru', 1250], ['ashigaru', 1750]],
      arenas: [{ x: 2200, groups: [['ashigaru', 'ashigaru'], ['ronin']] }],
      plats: [{ x: 880, w: 250, y: 125 }, { x: 1950, w: 240, y: 285 }],
      chests: [{ x: 1000, y: 125, id: 'c_a1a', r: { k: 'spirit', n: 90 } }, { x: 2070, y: 285, id: 'c_a1b', r: { k: 'shard' } }],
      tabs: [{ x: 330, t: 't1' }], exits: { R: { to: 'a2' } } },
    a2: { reg: 0, theme: 0, len: 3600, map: [1, 4],
      pat: [['ashigaru', 900], ['archer', 1500], ['ronin', 2300]],
      arenas: [{ x: 1900, groups: [['ashigaru', 'archer'], ['ronin', 'ashigaru']] }],
      plats: [{ x: 640, w: 240, y: 125 }, { x: 2800, w: 280, y: 290 }],
      chests: [{ x: 740, y: 125, id: 'c_a2', r: { k: 'spirit', n: 110 } }],
      doors: [{ x: 2960, y: 290, to: 'as', at: 150, aty: 0 }],
      exits: { L: { to: 'a1' }, R: { to: 'a3' } } },
    as: { reg: 0, theme: 0, len: 1500, map: [1, 5], secret: true,
      pat: [['ronin', 950]],
      chests: [{ x: 1250, id: 'c_as', r: { k: 'shard' } }],
      tabs: [{ x: 600, t: 't2' }],
      doors: [{ x: 150, y: 0, to: 'a2', at: 2960, aty: 290 }], exits: {} },
    a3: { reg: 0, theme: 0, len: 2400, map: [2, 4], fire: 720,
      pat: [['ashigaru', 1450], ['archer', 1900]],
      plats: [{ x: 1250, w: 220, y: 135 }],
      chests: [{ x: 1340, y: 135, id: 'c_a3', r: { k: 'spirit', n: 200 } }],
      tabs: [{ x: 1000, t: 't3' }], exits: { L: { to: 'a2' }, R: { to: 'a4' } } },
    a4: { reg: 0, theme: 0, len: 1600, map: [3, 4], boss: { type: 'ronin', x: 520 },
      exits: { L: { to: 'a3' }, R: { to: 'b1', need: 'ronin' } } },

    // ------------------------------------------------ Region 2: Burning Village
    b1: { reg: 1, theme: 1, len: 2400, map: [4, 4], fire: 560,
      pat: [['ashigaru', 1250], ['ronin', 1750]],
      plats: [{ x: 1000, w: 240, y: 130 }],
      tabs: [{ x: 360, t: 't4' }], exits: { L: { to: 'a4' }, R: { to: 'b2' } } },
    b2: { reg: 1, theme: 1, len: 3800, map: [5, 4],
      pat: [['ashigaru', 2000], ['archer', 2450], ['oni', 3050]],
      arenas: [{ x: 1350, groups: [['ashigaru', 'ronin', 'ashigaru'], ['archer', 'ronin']] }],
      plats: [{ x: 780, w: 300, y: 150 }, { x: 2650, w: 260, y: 140 }],
      chests: [{ x: 900, y: 150, id: 'c_b2a', r: { k: 'spirit', n: 260 } }, { x: 2760, y: 140, id: 'c_b2b', r: { k: 'spirit', n: 300 } }],
      exits: { L: { to: 'b1' }, R: { to: 'b3' } } },
    b3: { reg: 1, theme: 1, len: 3000, map: [6, 4], fire: 560,
      pat: [['ronin', 1300], ['archer', 1800], ['ronin', 2300]],
      plats: [{ x: 1950, w: 260, y: 290 }],
      doors: [{ x: 2110, y: 290, to: 'bs', at: 150, aty: 0 }],
      exits: { L: { to: 'b2' }, R: { to: 'b4' } } },
    bs: { reg: 1, theme: 1, len: 1500, map: [6, 5], secret: true,
      pat: [['oni', 950]],
      chests: [{ x: 1260, id: 'c_bs', r: { k: 'flask' } }],
      tabs: [{ x: 600, t: 't5' }],
      doors: [{ x: 150, y: 0, to: 'b3', at: 2110, aty: 290 }], exits: {} },
    b4: { reg: 1, theme: 1, len: 1600, map: [7, 4], boss: { type: 'oni', x: 520 },
      exits: { L: { to: 'b3' }, R: { to: 'c1', need: 'oni' } } },

    // ------------------------------------------------ Region 3: Snow Shrine (travelling west)
    c1: { reg: 2, theme: 2, len: 2400, map: [7, 3], fire: 1850,
      pat: [['ashigaru', 1300], ['ninja', 800]],
      plats: [{ x: 1300, w: 240, y: 130 }],
      chests: [{ x: 1400, y: 130, id: 'c_c1', r: { k: 'spirit', n: 320 } }],
      exits: { R: { to: 'b4' }, L: { to: 'c2' } } },
    c2: { reg: 2, theme: 2, len: 3600, map: [6, 3],
      pat: [['ronin', 2900], ['archer', 2100], ['ninja', 800]],
      arenas: [{ x: 2400, groups: [['ninja', 'archer', 'ashigaru'], ['ronin', 'ninja']] }],
      plats: [{ x: 1250, w: 220, y: 285 }, { x: 1870, w: 220, y: 285 }],
      doors: [{ x: 2010, y: 285, to: 'cs', at: 150, aty: 0, need: 'ad' }],
      exits: { R: { to: 'c1' }, L: { to: 'c3' } } },
    cs: { reg: 2, theme: 2, len: 1500, map: [6, 2], secret: true,
      pat: [['ninja', 900], ['ninja', 1100]],
      chests: [{ x: 1260, id: 'c_cs', r: { k: 'shard' } }],
      tabs: [{ x: 600, t: 't6' }],
      doors: [{ x: 150, y: 0, to: 'c2', at: 2010, aty: 285 }], exits: {} },
    c3: { reg: 2, theme: 2, len: 2600, map: [5, 3], fire: 1700,
      pat: [['ninja', 1000], ['ronin', 600], ['archer', 1250]],
      tabs: [{ x: 1900, t: 't7' }],
      exits: { R: { to: 'c2' }, L: { to: 'c4' } } },
    c4: { reg: 2, theme: 2, len: 1600, map: [4, 3], boss: { type: 'ninja', x: 1080, dir: -1 },
      exits: { R: { to: 'c3' }, L: { to: 'd1', need: 'ninja' } } },

    // ------------------------------------------------ Region 4: Crimson Castle
    d1: { reg: 3, theme: 3, len: 2600, map: [4, 1], fire: 560,
      pat: [['ronin', 1200], ['archer', 1650], ['ninja', 2000]],
      plats: [{ x: 900, w: 240, y: 130 }],
      exits: { L: { to: 'c4' }, R: { to: 'd2' } } },
    d2: { reg: 3, theme: 3, len: 3800, map: [5, 1],
      pat: [['ronin', 1950], ['archer', 2450], ['oni', 3150]],
      arenas: [{ x: 1250, groups: [['oni', 'archer'], ['ninja', 'ninja', 'ronin']] }],
      plats: [{ x: 700, w: 240, y: 130 }, { x: 2480, w: 220, y: 290 }, { x: 3100, w: 220, y: 290 }],
      chests: [{ x: 790, y: 130, id: 'c_d2', r: { k: 'spirit', n: 400 } }],
      doors: [{ x: 3240, y: 290, to: 'ds', at: 150, aty: 0, need: 'ad' }],
      exits: { L: { to: 'd1' }, R: { to: 'd3' } } },
    ds: { reg: 3, theme: 3, len: 1500, map: [5, 0], secret: true,
      pat: [['oni', 1000]],
      chests: [{ x: 1250, id: 'c_ds', r: { k: 'shard' } }, { x: 1120, id: 'c_ds2', r: { k: 'spirit', n: 700 } }],
      tabs: [{ x: 600, t: 't8' }],
      doors: [{ x: 150, y: 0, to: 'd2', at: 3240, aty: 290 }], exits: {} },
    d3: { reg: 3, theme: 3, len: 2600, map: [6, 1], fire: 760,
      pat: [['ninja', 1500], ['ronin', 1900], ['archer', 2200]],
      plats: [{ x: 1300, w: 240, y: 135 }],
      chests: [{ x: 1400, y: 135, id: 'c_d3', r: { k: 'spirit', n: 450 } }],
      tabs: [{ x: 1050, t: 't9' }], exits: { L: { to: 'd2' }, R: { to: 'd4' } } },
    d4: { reg: 3, theme: 3, len: 1700, map: [7, 1], boss: { type: 'shogun', x: 560 },
      exits: { L: { to: 'd3' } } }
  };

  // ---- post-process: mirror region C so every region flows left -> right, enlarge rooms, add roaming enemies
  (function build() {
    const mirror = id => {
      const R = rooms[id], L = R.len, mx = x => L - x;
      if (R.fire !== undefined) R.fire = mx(R.fire);
      if (R.pat) R.pat = R.pat.map(p => [p[0], mx(p[1])]);
      if (R.arenas) R.arenas.forEach(a => { a.x = mx(a.x); });
      if (R.plats) R.plats.forEach(p => { p.x = mx(p.x) - p.w; });
      if (R.chests) R.chests.forEach(c => { c.x = mx(c.x); });
      if (R.tabs) R.tabs.forEach(t => { t.x = mx(t.x); });
      if (R.doors) R.doors.forEach(d => { d.x = mx(d.x); });
      if (R.boss) { R.boss.x = mx(R.boss.x); delete R.boss.dir; }
      const e = R.exits; R.exits = { L: e.R, R: e.L }; if (!R.exits.L) delete R.exits.L; if (!R.exits.R) delete R.exits.R;
    };
    const c2len = rooms.c2.len;
    ['c1', 'c2', 'c3', 'c4'].forEach(mirror);
    rooms.cs.doors[0].at = c2len - rooms.cs.doors[0].at;
    const typesBy = [['ashigaru', 'archer', 'ronin'], ['ashigaru', 'ronin', 'archer'], ['ninja', 'archer', 'ronin'], ['ronin', 'ninja', 'archer', 'oni']];
    Object.keys(rooms).forEach(id => {
      const R = rooms[id], boss = !!R.boss, S = boss ? 1.2 : R.secret ? 1.3 : 1.55, L0 = R.len;
      const sx = x => Math.round(x * S);
      R.len = Math.round(L0 * S);
      if (R.fire !== undefined) R.fire = sx(R.fire);
      if (R.spawn !== undefined) R.spawn = sx(R.spawn);
      if (R.pat) R.pat = R.pat.map(p => [p[0], sx(p[1])]);
      if (R.arenas) R.arenas.forEach(a => { a.x = sx(a.x); });
      if (R.plats) R.plats.forEach(p => { p.x = sx(p.x); p.w = Math.round(p.w * 1.1); });
      if (R.chests) R.chests.forEach(c => { c.x = sx(c.x); });
      if (R.tabs) R.tabs.forEach(t => { t.x = sx(t.x); });
      if (R.doors) R.doors.forEach(d => { d.x = d.x <= 200 ? d.x : sx(d.x); d.at = d.at <= 200 ? d.at : sx(d.at); });
      if (R.boss) R.boss.x = sx(R.boss.x);
      if (!boss && !R.secret) {
        // fill the longer room with extra roamers away from fire / arenas
        const pool = typesBy[R.reg], pat = R.pat || (R.pat = []);
        const ok = x => (R.fire === undefined || Math.abs(x - R.fire) > 420) && x > 700 && x < R.len - 500 && !(R.arenas || []).some(a => Math.abs(a.x - x) < 500) && !pat.some(p => Math.abs(p[1] - x) < 380);
        const n = L0 > 3000 ? 2 : 1;
        for (let i = 1; i <= n; i++) { const x = Math.round(R.len * i / (n + 1)); for (const dx of [0, 250, -250, 500, -500]) if (ok(x + dx)) { pat.push([pool[(id.charCodeAt(1) + i) % pool.length], x + dx]); break; } }
      }
    });
  })();

  const BOSS_REWARD = { ronin: { k: 'abil', a: 'dj' }, oni: { k: 'abil', a: 'whet' }, ninja: { k: 'abil', a: 'ad' }, shogun: { k: 'end' } };
  const UPGRADES = {
    vit: { cost: [200, 350, 550, 800, 1100] },
    blade: { cost: [300, 500, 800, 1200, 1700] },
    focus: { cost: [250, 450, 750] },
    gourd: { cost: [400, 800, 1400] }
  };
  const REGION_NAMES = ['s1', 's2', 's3', 's4'];

  function fresh() {
    return {
      v: 2, room: 'a1', bf: 'a1', lit: {}, abil: {}, boss: {}, chest: {}, tab: {}, vis: { a1: 1 },
      spirit: 0, up: { vit: 0, blade: 0, focus: 0, gourd: 0 }, shards: 0, flask: 3, lost: null,
      deaths: 0, kills: 0, time: 0, ended: false, dead: {}, cleared: {}
    };
  }
  const maxHp = w => 100 + 15 * w.up.vit + 10 * w.shards;
  const maxFlask = w => 3 + w.up.gourd;
  const dmgMul = w => 1 + 0.12 * w.up.blade + (w.abil.whet ? 0.15 : 0);
  const kiMul = w => 1 + 0.2 * w.up.focus;
  const sealed = (r, side, w) => { const e = rooms[r].exits[side]; return !!(e && e.need && !w.boss[e.need] && !w.abil[e.need]); };

  // which side of room `to` connects back to room `from` (where the player arrives)
  function arrivalSide(from, to) {
    const e = rooms[to].exits;
    for (const s of ['L', 'R']) if (e[s] && e[s].to === from) return s;
    return 'L';
  }
  // percentage of rooms discovered
  function explored(w) { const keys = Object.keys(rooms); return Math.round(100 * keys.filter(k => w.vis[k]).length / keys.length); }

  return { rooms, BOSS_REWARD, UPGRADES, REGION_NAMES, fresh, maxHp, maxFlask, dmgMul, kiMul, sealed, arrivalSide, explored };
})();
