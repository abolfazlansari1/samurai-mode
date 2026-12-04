'use strict';
/* Text, language, settings persistence, screen switching. */
const UI = (() => {
  const STR = {
    en: {
      loading: 'Loading', loadFail: 'Could not start the game', reload: 'Reload',
      play: 'Play', settings: 'Settings', help: 'How to play', back: 'Back', chooseStage: 'Choose a stage',
      sfx: 'Sound effects', music: 'Music', vibration: 'Vibration', gyro: 'Screen shake', ctrlsize: 'Button size',
      difficulty: 'Difficulty', easy: 'Easy', normal: 'Normal', hard: 'Hard', language: 'Language',
      paused: 'Paused', resume: 'Resume', restart: 'Restart stage', quit: 'Main menu', defeated: 'Defeated', retry: 'Try again',
      stageClear: 'Stage clear', next: 'Next stage', gameWon: 'Victory',
      gameWonT: 'The Crimson Shogun has fallen. The land is quiet again. You can keep exploring and find what you missed.',
      rotate: 'Rotate your phone to landscape',
      hMove: 'Move', hMoveT: 'Drag on the left side of the screen. Push the stick up to jump.',
      hJump: 'Jump', hJumpT: 'Tap Jump. After you find the Crane Feather, tap again in the air for a double jump.',
      hAttack: 'Attack', hAttackT: 'Tap Attack for a 3-hit combo. Hold direction + Attack in the air for a dive slash.',
      hBlock: 'Block / Parry', hBlockT: 'Hold Block to guard. Block right as a hit lands for a perfect parry that stuns the enemy.',
      hDash: 'Dash', hDashT: 'Dash through attacks. You are invulnerable for a moment. A mid-air dash needs the Wind Scarf.',
      hSpecial: 'Special', hSpecialT: 'Fill the ki bar by landing hits, then unleash the Crescent Wave.',
      hRed: 'Red flash', hRedT: 'A red glow on an enemy means an unblockable attack is coming. Dash or jump.',
      continue: 'Continue', newGame: 'New game', confirmNew: 'Start over? Your saved progress will be erased.', yes: 'Erase and start', no: 'Cancel',
      bonfire: 'Bonfire', paintedArt: 'Painted character art', darkCoat: 'Dark-coat character', debugArt: 'Character debug overlay', offerHint: 'Spend spirit to grow stronger', travelHint: 'Walk the flame to another bonfire', pickFire: 'Choose a lit bonfire', offerings: 'Offerings', travel: 'Travel', leave: 'Leave', map: 'Map', keepExploring: 'Keep exploring',
      foesNear: 'Enemies are too close to rest', fireLit: 'Bonfire lit', lightFire: 'Light', rest: 'Rest', open: 'Open', read: 'Read', enter: 'Enter',
      youDied: 'You died', felled: 'Defeated', gotItem: 'Obtained', sealed: 'A seal blocks the way', noSpirit: 'Not enough spirit', maxed: 'Max',
      spirit: 'Spirit', lostBack: 'Lost spirit recovered', explored: 'Explored', shards: 'Heart shards', deaths: 'Deaths',
      hHeal: 'Gourd', hHealT: 'Tap the gourd button to heal. Charges refill at bonfires.',
      hRest: 'Bonfires', hRestT: 'Stand next to a bonfire and tap the action button to rest. Resting heals, refills gourds and saves, but enemies return. If you die you wake at the last bonfire and drop your spirit; reach the spot to recover it.',
      r_a1: 'Torii Road', r_a2: 'Whispering Grove', r_as: 'Hollow Well', r_a3: 'Mossy Shrine', r_a4: "Ronin's Court",
      r_b1: 'Ember Gate', r_b2: 'Ash Streets', r_b3: 'Watchtower Hill', r_bs: 'Smoldering Cellar', r_b4: "Warlord's Yard",
      r_c1: 'Frozen Steps', r_c2: 'Wind Pass', r_cs: 'Ice Cave', r_c3: 'Silent Shrine', r_c4: 'Shadow Hall',
      r_d1: 'Castle Gate', r_d2: 'Banner Hall', r_ds: 'Hidden Armory', r_d3: 'Inner Keep', r_d4: 'Throne Room',
      u_vit: 'Vitality', ud_vit: '+15 max health', u_blade: 'Sharpened blade', ud_blade: '+12% damage', u_focus: 'Ki focus', ud_focus: '+20% ki from hits', u_gourd: 'Spirit gourd', ud_gourd: '+1 healing charge',
      i_shard: 'Heart shard', d_shard: '+10 max health', i_flask: 'Gourd charge', d_flask: '+1 healing charge, refilled at bonfires',
      i_dj: 'Crane feather', d_dj: 'Jump again in mid-air. Reach the high ledges.', i_ad: 'Wind scarf', d_ad: 'Dash in mid-air once per jump. Cross wide gaps.', i_whet: "Oni's whetstone", d_whet: '+15% damage',
      tt_t1: 'Beyond the torii the road remembers every footstep. Light the fires and the dark will not follow you home.',
      tt_t2: 'Someone climbed here before you and left a feather in the stones. They did not come back.',
      tt_t3: 'The shrine keeper kept the bonfire alive for a hundred years. Rest. The road ahead is not kind.',
      tt_t4: 'The village burned for three nights. The oni warlord laughs at the bell that no longer rings.',
      tt_t5: 'Hot stone, closed doors. What the fire could not take, the warlord hid below.',
      tt_t6: 'The wind here learns your name, then forgets it. Only a scarf of wind can follow it across.',
      tt_t7: 'Silence is the shadow ninja’s oldest blade. Listen for what you cannot hear.',
      tt_t8: 'The shogun’s armory holds weapons for a war that never ended.',
      tt_t9: 'Beyond this door sits the Crimson Shogun. He has waited for you since the first torii.',
      stage: 'Stage', boss: 'Boss', hp: 'HP', ki: 'KI', combo: 'COMBO',
      time: 'Time', kills: 'Defeated', maxCombo: 'Best combo', damage: 'Damage taken', parries: 'Perfect parries', score: 'Score',
      locked: 'Locked', best: 'Best',
      s1: 'Bamboo Night', s2: 'Burning Village', s3: 'Snow Shrine', s4: 'Crimson Castle',
      b1: 'Ronin Master', b2: 'Oni Warlord', b3: 'Shadow Ninja', b4: 'Crimson Shogun',
      advance: 'Advance', clearWave: 'Defeat them all', bossAppears: 'Boss', perfect: 'Perfect!', parry: 'Parry!', kiReady: 'Special ready'
    },
    fa: {
      loading: 'در حال بارگذاری', loadFail: 'اجرای بازی ممکن نشد', reload: 'بارگذاری مجدد',
      play: 'شروع بازی', settings: 'تنظیمات', help: 'راهنما', back: 'بازگشت', chooseStage: 'انتخاب مرحله',
      sfx: 'جلوه‌های صوتی', music: 'موسیقی', vibration: 'لرزش', gyro: 'لرزش صفحه', ctrlsize: 'اندازه دکمه‌ها',
      difficulty: 'درجه سختی', easy: 'آسان', normal: 'متوسط', hard: 'سخت', language: 'زبان',
      paused: 'توقف', resume: 'ادامه', restart: 'شروع مجدد مرحله', quit: 'منوی اصلی', defeated: 'شکست خوردی', retry: 'تلاش دوباره',
      stageClear: 'مرحله تمام شد', next: 'مرحله بعد', gameWon: 'پیروزی',
      gameWonT: 'شوگان سرخ شکست خورد. سرزمین دوباره آرام شد. می‌توانید به گشت‌وگذار ادامه دهید و آنچه را جا گذاشته‌اید پیدا کنید.',
      rotate: 'گوشی را افقی کنید',
      hMove: 'حرکت', hMoveT: 'سمت چپ صفحه را بکشید. دسته را به بالا ببرید تا بپرید.',
      hJump: 'پرش', hJumpT: 'دکمه پرش را بزنید. بعد از یافتن پر درنا، در هوا دوباره بزنید تا پرش دوم انجام شود.',
      hAttack: 'حمله', hAttackT: 'دکمه حمله برای کمبوی سه‌ضربه‌ای. در هوا جهت پایین + حمله برای ضربه شیرجه‌ای.',
      hBlock: 'دفاع / پری', hBlockT: 'دکمه دفاع را نگه دارید. درست لحظه برخورد ضربه، دفاع کنید تا پری کامل بگیرید و دشمن گیج شود.',
      hDash: 'دَش', hDashT: 'از میان حمله‌ها عبور کنید. برای لحظه‌ای آسیب‌ناپذیرید. دَش در هوا به شال باد نیاز دارد.',
      hSpecial: 'ویژه', hSpecialT: 'با زدن ضربه نوار کی را پر کنید و موج هلالی را آزاد کنید.',
      hRed: 'درخشش قرمز', hRedT: 'درخشش قرمز روی دشمن یعنی حمله غیرقابل دفاع در راه است. دش بزنید یا بپرید.',
      continue: 'ادامه', newGame: 'بازی جدید', confirmNew: 'از اول شروع شود؟ پیشرفت ذخیره‌شده پاک می‌شود.', yes: 'پاک کن و شروع کن', no: 'انصراف',
      bonfire: 'آتش اردو', paintedArt: 'گرافیک نقاشی‌شدهٔ شخصیت', darkCoat: 'شخصیت با ردای تیره', debugArt: 'نمایش اطلاعات اشکال شخصیت', offerHint: 'روح را خرج قوی‌تر شدن کن', travelHint: 'از میان شعله به آتش دیگر برو', pickFire: 'یک آتش روشن را انتخاب کن', offerings: 'تقدیمی‌ها', travel: 'سفر سریع', leave: 'خروج', map: 'نقشه', keepExploring: 'ادامه‌ی گشت‌وگذار',
      foesNear: 'دشمن نزدیک است، نمی‌شود استراحت کرد', fireLit: 'آتش روشن شد', lightFire: 'روشن کن', rest: 'استراحت', open: 'باز کن', read: 'بخوان', enter: 'ورود',
      youDied: 'مُردی', felled: 'شکست خورد', gotItem: 'دریافت شد', sealed: 'یک مُهر راه را بسته است', noSpirit: 'روح کافی نداری', maxed: 'حداکثر',
      spirit: 'روح', lostBack: 'روح از دست‌رفته برگشت', explored: 'کاوش‌شده', shards: 'تکه‌های قلب', deaths: 'مرگ‌ها',
      hHeal: 'کدو', hHealT: 'دکمه‌ی کدو را بزنید تا جان بگیرید. شارژها در آتش اردو پر می‌شوند.',
      hRest: 'آتش اردو', hRestT: 'کنار آتش اردو بایستید و دکمه‌ی عمل را بزنید. استراحت جان را پر و ذخیره می‌کند، اما دشمنان برمی‌گردند. اگر بمیرید در آخرین آتش بیدار می‌شوید و ارواحتان جا می‌ماند؛ به همان نقطه برسید تا پس بگیرید.',
      r_a1: 'جاده‌ی توری', r_a2: 'بیشه‌ی نجواها', r_as: 'چاه تهی', r_a3: 'معبد خزه‌بسته', r_a4: 'حیاط رونین',
      r_b1: 'دروازه‌ی اخگر', r_b2: 'کوچه‌های خاکستر', r_b3: 'تپه‌ی دیده‌بانی', r_bs: 'زیرزمین دودزده', r_b4: 'میدان سرلشکر',
      r_c1: 'پله‌های یخ‌زده', r_c2: 'گذرگاه باد', r_cs: 'غار یخ', r_c3: 'معبد خاموش', r_c4: 'تالار سایه',
      r_d1: 'دروازه‌ی قلعه', r_d2: 'تالار پرچم‌ها', r_ds: 'اسلحه‌خانه‌ی پنهان', r_d3: 'برج درونی', r_d4: 'تالار تخت',
      u_vit: 'جان‌افزایی', ud_vit: '+۱۵ جان بیشینه', u_blade: 'تیغ تیزتر', ud_blade: '+۱۲٪ آسیب', u_focus: 'تمرکز کی', ud_focus: '+۲۰٪ کی از ضربه‌ها', u_gourd: 'کدوی روح', ud_gourd: '+۱ شارژ شفا',
      i_shard: 'تکه‌ی قلب', d_shard: '+۱۰ جان بیشینه', i_flask: 'شارژ کدو', d_flask: '+۱ شارژ شفا، در آتش اردو پر می‌شود',
      i_dj: 'پَر درنا', d_dj: 'در هوا دوباره بپرید. به لبه‌های بلند برسید.', i_ad: 'شال باد', d_ad: 'در هوا یک بار دَش بزنید. از شکاف‌های پهن رد شوید.', i_whet: 'سنگ سمباده‌ی اونی', d_whet: '+۱۵٪ آسیب',
      tt_t1: 'آن‌سوی توری، جاده هر قدم را به یاد دارد. آتش‌ها را روشن کن تا تاریکی تا خانه دنبالت نیاید.',
      tt_t2: 'کسی پیش از تو اینجا بالا آمد و پَری میان سنگ‌ها جا گذاشت. هرگز برنگشت.',
      tt_t3: 'نگهبان معبد صد سال آتش را زنده نگه داشت. استراحت کن. راه پیش‌رو مهربان نیست.',
      tt_t4: 'روستا سه شب سوخت. سرلشکر اونی به زنگی که دیگر نمی‌نوازد می‌خندد.',
      tt_t5: 'سنگ داغ و درهای بسته. آنچه آتش نبرد، سرلشکر زیر زمین پنهان کرد.',
      tt_t6: 'باد اینجا نامت را یاد می‌گیرد و فراموشش می‌کند. فقط شالی از باد می‌تواند از آن بگذرد.',
      tt_t7: 'سکوت قدیمی‌ترین تیغ نینجای سایه است. به آنچه نمی‌شنوی گوش بده.',
      tt_t8: 'اسلحه‌خانه‌ی شوگان سلاح جنگی را نگه می‌دارد که هرگز تمام نشد.',
      tt_t9: 'آن‌سوی این در شوگان سرخ نشسته است. از اولین توری منتظر تو بوده.',
      stage: 'مرحله', boss: 'باس', hp: 'جان', ki: 'کی', combo: 'کمبو',
      time: 'زمان', kills: 'شکست‌خورده', maxCombo: 'بهترین کمبو', damage: 'آسیب دریافتی', parries: 'پری کامل', score: 'امتیاز',
      locked: 'قفل', best: 'رکورد',
      s1: 'شب بامبو', s2: 'روستای در آتش', s3: 'معبد برفی', s4: 'قلعه سرخ',
      b1: 'استاد رونین', b2: 'سرلشکر اونی', b3: 'نینجای سایه', b4: 'شوگان سرخ',
      advance: 'پیش برو', clearWave: 'همه را شکست بده', bossAppears: 'باس', perfect: 'عالی!', parry: 'پری!', kiReady: 'ویژه آماده است'
    }
  };
  const DEFAULTS = { lang: 'en', sfx: 0.8, music: 0.5, vib: true, shake: true, ui: 1, charArt: true, diff: 1, unlocked: 1, best: {} };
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
    q('set-sfx').value = S.sfx; q('set-music').value = S.music; q('set-vib').checked = S.vib; q('set-art').checked = S.charArt !== false; q('set-char4').checked = S.charSet !== 'old'; q('set-dbg').checked = !!(window.Sprite && Sprite.debug);
    q('set-gyro').checked = S.shake; q('set-ui').value = S.ui;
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
    q('set-art').addEventListener('change', e => { S.charArt = e.target.checked; save(); });
    q('set-char4').addEventListener('change', e => { S.charSet = e.target.checked ? 'new' : 'old'; save(); });
    q('set-dbg').addEventListener('change', e => { if (window.Sprite) Sprite.debug = e.target.checked; });
    q('set-vib').addEventListener('change', e => { S.vib = e.target.checked; applySettings(); save(); if (S.vib) Sound.vibrate(40); });
    q('set-gyro').addEventListener('change', e => { S.shake = e.target.checked; save(); });
    q('set-ui').addEventListener('input', e => { S.ui = +e.target.value; applySettings(); save(); });
    document.querySelectorAll('#seg-lang button').forEach(b => b.addEventListener('click', () => { S.lang = b.dataset.v; applyLang(); save(); Sound.play('click'); if (UI.onLang) UI.onLang(); }));
  }

  return {
    S, STR, t, load, save, applyLang, applySettings, bindSettings, show, hideAll, toast,
    get cur() { return cur; }, get prev() { return prev; },
    get state() { return S; }, set state(v) { S = v; }, onLang: null
  };
})();
