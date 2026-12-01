'use strict';
/* Text, language, settings persistence, screen switching. */
const UI = (() => {
  const STR = {
    en: {
      play: 'Play', settings: 'Settings', help: 'How to play', back: 'Back', chooseStage: 'Choose a stage',
      sfx: 'Sound effects', music: 'Music', vibration: 'Vibration', gyro: 'Screen shake', ctrlsize: 'Button size',
      difficulty: 'Difficulty', easy: 'Easy', normal: 'Normal', hard: 'Hard', language: 'Language',
      paused: 'Paused', resume: 'Resume', restart: 'Restart stage', quit: 'Main menu', defeated: 'Defeated', retry: 'Try again',
      stageClear: 'Stage clear', next: 'Next stage', gameWon: 'Victory',
      gameWonT: 'The Crimson Shogun has fallen. The land is quiet again, and your name will be remembered.',
      rotate: 'Rotate your phone to landscape',
      hMove: 'Move', hMoveT: 'Drag on the left side of the screen. Push the stick up to jump.',
      hJump: 'Jump', hJumpT: 'Tap Jump. Tap again in the air for a double jump.',
      hAttack: 'Attack', hAttackT: 'Tap Attack for a 3-hit combo. Hold direction + Attack in the air for a dive slash.',
      hBlock: 'Block / Parry', hBlockT: 'Hold Block to guard. Block right as a hit lands for a perfect parry that stuns the enemy.',
      hDash: 'Dash', hDashT: 'Dash through attacks. You are invulnerable for a moment.',
      hSpecial: 'Special', hSpecialT: 'Fill the ki bar by landing hits, then unleash the Crescent Wave.',
      hRed: 'Red flash', hRedT: 'A red glow on an enemy means an unblockable attack is coming. Dash or jump.',
      stage: 'Stage', boss: 'Boss', hp: 'HP', ki: 'KI', combo: 'COMBO',
      time: 'Time', kills: 'Defeated', maxCombo: 'Best combo', damage: 'Damage taken', parries: 'Perfect parries', score: 'Score',
      locked: 'Locked', best: 'Best',
      s1: 'Bamboo Night', s2: 'Burning Village', s3: 'Snow Shrine', s4: 'Crimson Castle',
      b1: 'Ronin Master', b2: 'Oni Warlord', b3: 'Shadow Ninja', b4: 'Crimson Shogun',
      advance: 'Advance', clearWave: 'Defeat them all', bossAppears: 'Boss', perfect: 'Perfect!', parry: 'Parry!', kiReady: 'Special ready'
    },
    fa: {
      play: 'شروع بازی', settings: 'تنظیمات', help: 'راهنما', back: 'بازگشت', chooseStage: 'انتخاب مرحله',
      sfx: 'جلوه‌های صوتی', music: 'موسیقی', vibration: 'لرزش', gyro: 'لرزش صفحه', ctrlsize: 'اندازه دکمه‌ها',
      difficulty: 'درجه سختی', easy: 'آسان', normal: 'متوسط', hard: 'سخت', language: 'زبان',
      paused: 'توقف', resume: 'ادامه', restart: 'شروع مجدد مرحله', quit: 'منوی اصلی', defeated: 'شکست خوردی', retry: 'تلاش دوباره',
      stageClear: 'مرحله تمام شد', next: 'مرحله بعد', gameWon: 'پیروزی',
      gameWonT: 'شوگان سرخ شکست خورد. سرزمین دوباره آرام شد و نام تو به یاد می‌ماند.',
      rotate: 'گوشی را افقی کنید',
      hMove: 'حرکت', hMoveT: 'سمت چپ صفحه را بکشید. دسته را به بالا ببرید تا بپرید.',
      hJump: 'پرش', hJumpT: 'دکمه پرش را بزنید. در هوا دوباره بزنید تا پرش دوم انجام شود.',
      hAttack: 'حمله', hAttackT: 'دکمه حمله برای کمبوی سه‌ضربه‌ای. در هوا جهت پایین + حمله برای ضربه شیرجه‌ای.',
      hBlock: 'دفاع / پری', hBlockT: 'دکمه دفاع را نگه دارید. درست لحظه برخورد ضربه، دفاع کنید تا پری کامل بگیرید و دشمن گیج شود.',
      hDash: 'دَش', hDashT: 'از میان حمله‌ها عبور کنید. برای لحظه‌ای آسیب‌ناپذیرید.',
      hSpecial: 'ویژه', hSpecialT: 'با زدن ضربه نوار کی را پر کنید و موج هلالی را آزاد کنید.',
      hRed: 'درخشش قرمز', hRedT: 'درخشش قرمز روی دشمن یعنی حمله غیرقابل دفاع در راه است. دش بزنید یا بپرید.',
      stage: 'مرحله', boss: 'باس', hp: 'جان', ki: 'کی', combo: 'کمبو',
      time: 'زمان', kills: 'شکست‌خورده', maxCombo: 'بهترین کمبو', damage: 'آسیب دریافتی', parries: 'پری کامل', score: 'امتیاز',
      locked: 'قفل', best: 'رکورد',
      s1: 'شب بامبو', s2: 'روستای در آتش', s3: 'معبد برفی', s4: 'قلعه سرخ',
      b1: 'استاد رونین', b2: 'سرلشکر اونی', b3: 'نینجای سایه', b4: 'شوگان سرخ',
      advance: 'پیش برو', clearWave: 'همه را شکست بده', bossAppears: 'باس', perfect: 'عالی!', parry: 'پری!', kiReady: 'ویژه آماده است'
    }
  };
  const DEFAULTS = { lang: 'en', sfx: 0.8, music: 0.5, vib: true, shake: true, ui: 1, diff: 1, unlocked: 1, best: {} };
  let S = Object.assign({}, DEFAULTS), toastT = 0;

  function load() {
    try { const r = localStorage.getItem('samuraiShadow.v1'); if (r) S = Object.assign({}, DEFAULTS, JSON.parse(r)); } catch (e) { /* storage unavailable */ }
    if (!S.best || typeof S.best !== 'object') S.best = {};
  }
  function save() { try { localStorage.setItem('samuraiShadow.v1', JSON.stringify(S)); } catch (e) { /* ignore */ } }
  const t = k => (STR[S.lang] && STR[S.lang][k]) || STR.en[k] || k;

  function applyLang() {
    document.documentElement.lang = S.lang;
    document.documentElement.dir = S.lang === 'fa' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('#seg-lang button').forEach(b => b.classList.toggle('on', b.dataset.v === S.lang));
  }
  function applySettings() {
    Sound.setVolumes(S.sfx, S.music);
    Sound.setVibrate(S.vib);
    document.documentElement.style.setProperty('--ui', S.ui);
    const q = id => document.getElementById(id);
    q('set-sfx').value = S.sfx; q('set-music').value = S.music; q('set-vib').checked = S.vib;
    q('set-gyro').checked = S.shake; q('set-ui').value = S.ui;
    document.querySelectorAll('#seg-diff button').forEach(b => b.classList.toggle('on', +b.dataset.v === S.diff));
  }

  let cur = 'loading', prev = 'menu';
  function show(name) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('on'));
    const el = document.getElementById('screen-' + name);
    if (el) el.classList.add('on');
    prev = cur; cur = name;
  }
  function hideAll() { document.querySelectorAll('.screen').forEach(s => s.classList.remove('on')); cur = 'none'; }
  function toast(msg, ms) {
    const el = document.getElementById('toast');
    el.textContent = msg; el.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), ms || 1800);
  }

  function bindSettings() {
    const q = id => document.getElementById(id);
    q('set-sfx').addEventListener('input', e => { S.sfx = +e.target.value; applySettings(); save(); });
    q('set-sfx').addEventListener('change', () => Sound.play('hit'));
    q('set-music').addEventListener('input', e => { S.music = +e.target.value; applySettings(); save(); });
    q('set-vib').addEventListener('change', e => { S.vib = e.target.checked; applySettings(); save(); if (S.vib) Sound.vibrate(40); });
    q('set-gyro').addEventListener('change', e => { S.shake = e.target.checked; save(); });
    q('set-ui').addEventListener('input', e => { S.ui = +e.target.value; applySettings(); save(); });
    document.querySelectorAll('#seg-diff button').forEach(b => b.addEventListener('click', () => { S.diff = +b.dataset.v; applySettings(); save(); Sound.play('click'); }));
    document.querySelectorAll('#seg-lang button').forEach(b => b.addEventListener('click', () => { S.lang = b.dataset.v; applyLang(); save(); Sound.play('click'); if (UI.onLang) UI.onLang(); }));
  }

  return {
    S, STR, t, load, save, applyLang, applySettings, bindSettings, show, hideAll, toast,
    get cur() { return cur; }, get prev() { return prev; },
    get state() { return S; }, set state(v) { S = v; }, onLang: null
  };
})();
