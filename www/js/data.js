'use strict';
/* Static game data: palettes, enemy definitions, bosses, stages. */
const Data = (() => {
  const pal = {
    player: { skin: '#d9b08c', cloth: '#e8e4da', trim: '#ffffff', pants: '#1d2a4a', sash: '#2b2b33', hair: '#15110e', scarf: '#c1272d', footwear: '#2a2018' },
    ashigaru: { skin: '#c9a07c', cloth: '#6b4a2b', pants: '#3a2a1e', sash: '#2a2018', hair: '#15110e', hat: '#1b1a1f', hat2: '#d4a53a', armor: '#7a3b22', trim: '#d4a53a', footwear: '#2a2018' },
    ronin: { skin: '#c9a07c', cloth: '#4b5563', pants: '#262c36', sash: '#1d1d22', hair: '#15110e', hat: '#b59a5b', trim: '#cbd5e1' },
    archer: { skin: '#c9a07c', cloth: '#3f6b4a', pants: '#2a3a2e', sash: '#d4a53a', hair: '#15110e', hat: '#8a7a4a', trim: '#e8e4da' },
    oni: { skin: '#b8322e', cloth: '#2a2530', pants: '#3d3548', sash: '#d4a53a', hair: '#15110e', trim: '#d4a53a' },
    ninja: { skin: '#c9a07c', cloth: '#1c1c26', pants: '#15151d', sash: '#7a1428', hair: '#111111', hat: '#1c1c26', eye: '#ff3b3b', trim: '#2a2a38' },
    masterRonin: { skin: '#c9a07c', cloth: '#2c2f3d', pants: '#171a24', sash: '#b3282d', hair: '#e8e4da', hat: '#3a3226', trim: '#d4a53a', pauldron: '#2a2530', armor: '#3a3c4a' },
    oniLord: { skin: '#8f1f2c', cloth: '#1d1830', pants: '#2c2340', sash: '#e8c14a', hair: '#e8e4da', trim: '#e8c14a' },
    shadow: { skin: '#b89a80', cloth: '#12121a', pants: '#0d0d14', sash: '#5a1b8a', hair: '#0a0a0a', hat: '#12121a', eye: '#b56bff', trim: '#3a2a5a' },
    shogun: { skin: '#c9a07c', cloth: '#7a1428', pants: '#2a1018', sash: '#e8c14a', hair: '#15110e', hat: '#2a2530', hat2: '#7a1428', armor: '#3a1220', trim: '#e8c14a', pauldron: '#3a1220', crest: '#e8c14a' }
  };

  const ENEMY = {
    ashigaru: {
      hp: 46, speed: 80, scale: 1.08, pal: 'ashigaru', head: 'jingasa', weapon: 'spear', idle: 'idleSpear', engage: 90, score: 100,
      attacks: [{ id: 'thrust', style: 'thrust', w: 0.62, a: 0.13, f: 0.55, reach: 120, dmg: 11, lunge: 280, range: 118 }]
    },
    ronin: {
      hp: 72, speed: 96, scale: 1.1, pal: 'ronin', head: 'kasa', weapon: 'katana', idle: 'idle', engage: 80, score: 160,
      attacks: [
        { id: 'slash', style: 'slashH', w: 0.42, a: 0.12, f: 0.42, reach: 94, dmg: 13, lunge: 190, range: 92, wt: 3 },
        { id: 'over', style: 'overhead', w: 0.72, a: 0.14, f: 0.6, reach: 98, dmg: 21, lunge: 130, range: 96, unblock: true, wt: 1 }
      ]
    },
    archer: {
      hp: 36, speed: 72, scale: 1.05, pal: 'archer', head: 'kasa', weapon: 'bow', idle: 'idleBow', keep: 380, score: 120, ranged: true,
      attacks: [{ id: 'shoot', kind: 'shoot', style: 'shoot', w: 0.9, a: 0.08, f: 0.7, dmg: 10, range: 560 }]
    },
    oni: {
      hp: 170, speed: 60, scale: 1.5, pal: 'oni', head: 'oni', weapon: 'kanabo', idle: 'idleClub', engage: 110, score: 320, armor: true,
      attacks: [
        { id: 'smash', kind: 'smash', style: 'smash', w: 0.95, a: 0.15, f: 0.95, reach: 130, dmg: 26, range: 120, unblock: true, wt: 2 },
        { id: 'sweep', style: 'sweep', w: 0.58, a: 0.15, f: 0.65, reach: 140, dmg: 16, lunge: 110, range: 128, wt: 3 }
      ]
    },
    ninja: {
      hp: 50, speed: 150, scale: 1.08, pal: 'ninja', head: 'hood', weapon: 'kunai', idle: 'idle', engage: 220, score: 180,
      attacks: [
        { id: 'dash', style: 'dashslash', w: 0.4, a: 0.2, f: 0.5, reach: 86, dmg: 12, lunge: 640, range: 360, wt: 2 },
        { id: 'throw', kind: 'throw', style: 'throw', w: 0.42, a: 0.08, f: 0.5, dmg: 8, range: 480, n: 1, wt: 2 }
      ]
    }
  };

  const BOSS = {
    ronin: {
      name: 'b1', hp: 340, speed: 110, scale: 1.26, pal: 'masterRonin', head: 'kasa', weapon: 'katana', idle: 'idle', engage: 90, score: 1500, boss: true, armor: true,
      attacks: [
        { id: 'slash', style: 'slashH', w: 0.34, a: 0.12, f: 0.4, reach: 108, dmg: 14, lunge: 230, range: 104, wt: 3, chain: 2 },
        { id: 'up', style: 'slashUp', w: 0.4, a: 0.12, f: 0.45, reach: 106, dmg: 16, lunge: 170, range: 100, wt: 2 },
        { id: 'over', style: 'overhead', w: 0.66, a: 0.14, f: 0.62, reach: 112, dmg: 24, lunge: 160, range: 108, unblock: true, wt: 2 },
        { id: 'dash', style: 'dashslash', w: 0.46, a: 0.22, f: 0.55, reach: 96, dmg: 17, lunge: 780, range: 440, unblock: true, wt: 2 }
      ]
    },
    oni: {
      name: 'b2', hp: 520, speed: 70, scale: 1.9, pal: 'oniLord', head: 'oni', weapon: 'kanabo', idle: 'idleClub', engage: 140, score: 2200, boss: true, armor: true,
      attacks: [
        { id: 'smash', kind: 'smash', style: 'smash', w: 0.95, a: 0.16, f: 0.9, reach: 170, dmg: 30, range: 150, unblock: true, wt: 3, shock: true },
        { id: 'sweep', style: 'sweep', w: 0.6, a: 0.16, f: 0.65, reach: 180, dmg: 18, lunge: 140, range: 165, wt: 3 },
        { id: 'charge', style: 'sweep', w: 0.8, a: 0.34, f: 0.8, reach: 150, dmg: 24, lunge: 700, range: 520, unblock: true, wt: 2 }
      ],
      summon: [0.66, 0.33]
    },
    ninja: {
      name: 'b3', hp: 420, speed: 170, scale: 1.14, pal: 'shadow', head: 'hood', weapon: 'kunai', idle: 'idle', engage: 220, score: 2600, boss: true,
      attacks: [
        { id: 'tp', kind: 'tp', style: 'slashH', v: 0.5, w: 0.3, a: 0.12, f: 0.5, reach: 92, dmg: 16, lunge: 120, range: 520, wt: 3 },
        { id: 'fan', kind: 'throw', style: 'throw', w: 0.45, a: 0.08, f: 0.55, dmg: 9, range: 560, n: 3, wt: 2 },
        { id: 'dash', style: 'dashslash', w: 0.34, a: 0.22, f: 0.5, reach: 90, dmg: 15, lunge: 760, range: 460, wt: 2 },
        { id: 'dash2', style: 'dashslash', w: 0.3, a: 0.22, f: 0.45, reach: 90, dmg: 15, lunge: 760, range: 460, wt: 1, unblock: true }
      ]
    },
    shogun: {
      name: 'b4', hp: 680, speed: 96, scale: 1.45, pal: 'shogun', head: 'kabuto', weapon: 'odachi', idle: 'idle', engage: 120, score: 4000, boss: true, armor: true,
      attacks: [
        { id: 'slash', style: 'slashH', w: 0.46, a: 0.14, f: 0.5, reach: 140, dmg: 18, lunge: 210, range: 130, wt: 3, chain: 2 },
        { id: 'over', style: 'overhead', w: 0.74, a: 0.16, f: 0.7, reach: 146, dmg: 28, lunge: 150, range: 136, unblock: true, wt: 2 },
        { id: 'wave', kind: 'wave', style: 'slashUp', w: 0.55, a: 0.14, f: 0.6, dmg: 16, range: 600, wt: 3 },
        { id: 'bolts', kind: 'lightning', style: 'slashUp', w: 0.8, a: 0.1, f: 0.7, dmg: 20, range: 700, wt: 2, phase2: true }
      ],
      summon: [0.5]
    }
  };

  // stage length = world width in px, enc = encounters (x trigger, groups spawn in order)
  const STAGES = [
    {
      name: 's1', boss: 'ronin', len: 4200, par: 150,
      enc: [
        { x: 700, groups: [['ashigaru', 'ashigaru'], ['ronin']] },
        { x: 1500, groups: [['ashigaru', 'archer'], ['ronin', 'ashigaru']] },
        { x: 2400, groups: [['ronin', 'archer', 'ashigaru'], ['ronin']] },
        { x: 3300, boss: 'ronin' }
      ]
    },
    {
      name: 's2', boss: 'oni', len: 4400, par: 180,
      enc: [
        { x: 700, groups: [['ashigaru', 'ronin', 'ashigaru'], ['archer', 'ronin']] },
        { x: 1500, groups: [['oni'], ['ashigaru', 'archer']] },
        { x: 2400, groups: [['ronin', 'ronin', 'archer'], ['ashigaru', 'ashigaru', 'ronin']] },
        { x: 3500, boss: 'oni' }
      ]
    },
    {
      name: 's3', boss: 'ninja', len: 4400, par: 190,
      enc: [
        { x: 700, groups: [['ninja', 'ashigaru'], ['ninja', 'archer']] },
        { x: 1500, groups: [['ronin', 'ninja', 'archer'], ['ninja', 'ninja']] },
        { x: 2400, groups: [['ashigaru', 'ashigaru', 'archer'], ['ronin', 'ninja', 'ronin']] },
        { x: 3500, boss: 'ninja' }
      ]
    },
    {
      name: 's4', boss: 'shogun', len: 4800, par: 240,
      enc: [
        { x: 700, groups: [['ronin', 'ninja', 'archer'], ['oni']] },
        { x: 1600, groups: [['ashigaru', 'ashigaru', 'ninja'], ['ronin', 'archer', 'ronin']] },
        { x: 2600, groups: [['oni', 'archer'], ['ninja', 'ninja', 'ronin']] },
        { x: 3900, boss: 'shogun' }
      ]
    }
  ];

  // characters are drawn larger than the original tuning: scale bodies and melee reach together
  const SC = 1.3;
  for (const grp of [ENEMY, BOSS]) for (const k in grp) {
    const d = grp[k]; d.scale *= SC; d.speed *= 1.1; if (d.engage) d.engage *= SC;
    for (const a of d.attacks) {
      if (a.reach) { a.reach *= SC; if (a.range < 250) a.range *= SC; }
      if (a.lunge) a.lunge *= 1.15;
    }
  }
  return { pal, ENEMY, BOSS, STAGES, SC };
})();
