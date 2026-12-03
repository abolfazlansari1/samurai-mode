/* Samurai Shadow: painted ground-plane props (torii, lanterns, trees, bamboo, rocks, banners) cut from the art sheet.
   Pure decoration: drawn behind every fighter and object, never part of collision or gameplay. */
const Props = (() => {
  const M = typeof PropsManifest !== 'undefined' ? PropsManifest : null;
  let img = null, tinted = null, ready = false, key = '', list = [];
  const GY = 440;
  // [name, height in logical px, weight]
  const SETS = [
    [['bamboo', 190, 3], ['sakura', 215, 1.4], ['greentree', 175, 1.2], ['lantern_a', 120, 2], ['lantern_s', 100, 1.5], ['rock_a', 95, 1.5], ['rock_b', 105, 1.5], ['torii', 215, 0.7], ['rubble_a', 34, 1.5], ['post_a', 80, 1]],
    [['lantern_a', 125, 2], ['lantern_b', 125, 2], ['banner_red', 150, 1.6], ['fence', 78, 1.4], ['redtree', 190, 1.1], ['rubble_b', 40, 1.5], ['rubble_c', 44, 1.5], ['rock_c', 90, 1], ['temple', 150, 0.5]],
    [['torii', 220, 1], ['lantern_s', 105, 2], ['lantern_a', 125, 1.4], ['rock_a', 100, 2], ['rock_c', 95, 1.5], ['sakura', 205, 0.8], ['post_b', 82, 1], ['rubble_a', 36, 1.5], ['banner_dark', 155, 0.8]],
    [['banner_dark', 170, 2], ['banner_red', 150, 1.4], ['torii', 220, 0.9], ['rubble_b', 44, 2], ['rubble_c', 50, 2], ['rock_b', 110, 1.4], ['post_b', 90, 1.3], ['lantern_b', 125, 1.2]]
  ];
  const TINT = ['rgba(14,22,36,0.38)', 'rgba(36,18,24,0.34)', 'rgba(18,26,48,0.42)', 'rgba(30,12,34,0.42)'];

  function init() {
    if (!M) return;
    img = new Image();
    img.onload = () => { ready = true; };
    img.onerror = () => { console.warn('[Props] atlas failed - props skipped'); };
    img.src = M.atlas;
  }
  function tint(ti) {
    tinted = tinted || {};
    if (tinted[ti]) return tinted[ti];
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = TINT[ti] || TINT[0]; x.fillRect(0, 0, c.width, c.height);
    return (tinted[ti] = c);
  }
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function build(len, ti) {
    const set = SETS[ti % SETS.length], R = rng(len * 31 + ti * 977 + 7), tot = set.reduce((a, s) => a + s[2], 0);
    list = [];
    let x = 120 + R() * 200;
    while (x < len - 60) {
      let r = R() * tot, pick = set[0];
      for (const s of set) { if ((r -= s[2]) <= 0) { pick = s; break; } }
      const far = R() < 0.4, k = far ? 0.72 : 1;
      list.push({ n: pick[0], x, h: pick[1] * k * (0.9 + R() * 0.2), far, flip: R() < 0.5, dy: far ? -2 : 7 + R() * 6 });
      x += (pick[1] > 150 ? 330 : 230) + R() * 380;
    }
    list.sort((a, b) => (b.far ? 1 : 0) - (a.far ? 1 : 0));
  }
  // called inside the world transform (translate(-cam)); cam/W only used for culling
  function draw(g, cam, W, len, ti) {
    if (!ready || !M) return;
    const k = len + ':' + ti;
    if (k !== key) { key = k; build(len || 4000, ti | 0); }
    const src = tint(ti | 0), it = M.items;
    for (const p of list) {
      const s = it[p.n]; if (!s) continue;
      const h = p.h, w = s.w / s.h * h;
      if (p.x + w < cam - 40 || p.x - w > cam + W + 40) continue;
      g.save(); g.globalAlpha = p.far ? 0.72 : 0.94;
      g.translate(p.x, GY + p.dy);
      if (p.flip && !/torii|banner|temple/.test(p.n)) g.scale(-1, 1);
      g.drawImage(src, s.x, s.y, s.w, s.h, -w / 2, -h, w, h);
      g.restore();
    }
  }
  return { init, draw, get ready() { return ready; } };
})();
