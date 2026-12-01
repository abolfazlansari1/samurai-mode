'use strict';
/* Procedural audio: all sound effects and music are synthesized, no asset files. */
const Sound = (() => {
  let ctx = null, master, sfxBus, musBus, echoIn, noiseBuf;
  const vol = { sfx: 0.8, music: 0.5 };
  let musicOn = false, theme = 0, intensity = 0, step = 0, nextT = 0, timer = null;
  let vibrateOn = true;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = vol.sfx; sfxBus.connect(master);
    musBus = ctx.createGain(); musBus.gain.value = vol.music * 0.55; musBus.connect(master);
    // echo for music
    echoIn = ctx.createGain();
    const dl = ctx.createDelay(1); dl.delayTime.value = 0.34;
    const fb = ctx.createGain(); fb.gain.value = 0.36;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
    echoIn.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(musBus);
    const len = ctx.sampleRate * 1.5;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    if (musicOn) startScheduler();
  }

  function env(g, t, a, peak, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function tone(o) {
    if (!ctx) return;
    const t = ctx.currentTime + (o.delay || 0);
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f0, t);
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
    env(g, t, o.attack || 0.004, o.gain || 0.3, o.dur);
    osc.connect(g); g.connect(o.bus || sfxBus);
    if (o.echo) g.connect(echoIn);
    osc.start(t); osc.stop(t + o.dur + 0.05);
  }
  function noise(o) {
    if (!ctx) return;
    const t = ctx.currentTime + (o.delay || 0);
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = o.type || 'lowpass';
    f.frequency.setValueAtTime(o.f0, t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
    f.Q.value = o.q || 1;
    const g = ctx.createGain();
    env(g, t, o.attack || 0.004, o.gain || 0.3, o.dur);
    src.connect(f); f.connect(g); g.connect(o.bus || sfxBus);
    src.start(t, Math.random()); src.stop(t + o.dur + 0.05);
  }

  const fx = {
    slash() { noise({ type: 'bandpass', f0: 2600, f1: 600, q: 1.2, dur: 0.17, gain: 0.32 }); tone({ type: 'sawtooth', f0: 900, f1: 280, dur: 0.12, gain: 0.05 }); },
    hit() { noise({ type: 'lowpass', f0: 2200, f1: 180, dur: 0.14, gain: 0.5 }); tone({ f0: 150, f1: 50, dur: 0.16, gain: 0.55 }); },
    heavy() { noise({ type: 'lowpass', f0: 2600, f1: 120, dur: 0.24, gain: 0.7 }); tone({ f0: 110, f1: 38, dur: 0.3, gain: 0.8 }); tone({ type: 'square', f0: 420, f1: 120, dur: 0.1, gain: 0.08 }); },
    block() { noise({ type: 'highpass', f0: 3000, dur: 0.08, gain: 0.25 }); tone({ type: 'square', f0: 900, f1: 600, dur: 0.1, gain: 0.1 }); tone({ f0: 160, f1: 80, dur: 0.1, gain: 0.35 }); },
    parry() { tone({ type: 'triangle', f0: 1900, f1: 1600, dur: 0.45, gain: 0.32 }); tone({ type: 'square', f0: 2900, dur: 0.18, gain: 0.08 }); tone({ type: 'sine', f0: 3800, dur: 0.3, gain: 0.1 }); noise({ type: 'highpass', f0: 4000, dur: 0.12, gain: 0.25 }); },
    jump() { noise({ type: 'bandpass', f0: 400, f1: 1300, q: 0.8, dur: 0.14, gain: 0.12 }); },
    land() { noise({ type: 'lowpass', f0: 500, f1: 90, dur: 0.12, gain: 0.25 }); },
    hurt() { tone({ type: 'sawtooth', f0: 320, f1: 90, dur: 0.32, gain: 0.22 }); noise({ type: 'lowpass', f0: 1500, f1: 200, dur: 0.2, gain: 0.35 }); },
    dash() { noise({ type: 'bandpass', f0: 1200, f1: 3400, q: 0.9, dur: 0.22, gain: 0.2 }); },
    special() { tone({ type: 'sawtooth', f0: 180, f1: 1300, dur: 0.55, gain: 0.16 }); noise({ type: 'bandpass', f0: 500, f1: 4000, q: 0.7, dur: 0.6, gain: 0.3 }); tone({ f0: 90, f1: 40, dur: 0.7, gain: 0.7, delay: 0.3 }); },
    pickup() { tone({ f0: 660, dur: 0.18, gain: 0.2 }); tone({ f0: 990, dur: 0.28, gain: 0.2, delay: 0.09 }); },
    click() { tone({ type: 'square', f0: 620, f1: 480, dur: 0.05, gain: 0.08 }); },
    die() { noise({ type: 'lowpass', f0: 1800, f1: 100, dur: 0.5, gain: 0.5 }); tone({ f0: 220, f1: 40, dur: 0.6, gain: 0.5 }); },
    bow() { tone({ type: 'triangle', f0: 340, f1: 140, dur: 0.12, gain: 0.25 }); noise({ type: 'highpass', f0: 2500, dur: 0.1, gain: 0.15 }); },
    shuriken() { noise({ type: 'highpass', f0: 4200, f1: 2200, dur: 0.1, gain: 0.18 }); },
    gong() { tone({ f0: 82, f1: 60, dur: 1.6, gain: 0.6 }); tone({ type: 'triangle', f0: 233, dur: 1.8, gain: 0.14 }); tone({ type: 'sine', f0: 466, dur: 1.4, gain: 0.07 }); },
    roar() { tone({ type: 'sawtooth', f0: 110, f1: 55, dur: 0.9, gain: 0.3 }); noise({ type: 'bandpass', f0: 300, f1: 160, q: 2, dur: 0.9, gain: 0.45 }); },
    thunder() { noise({ type: 'lowpass', f0: 900, f1: 60, dur: 2.2, gain: 0.7, attack: 0.05 }); },
    warn() { tone({ type: 'square', f0: 1050, dur: 0.07, gain: 0.07 }); tone({ type: 'square', f0: 1050, dur: 0.07, gain: 0.07, delay: 0.1 }); },
    shock() { tone({ f0: 70, f1: 35, dur: 0.5, gain: 0.7 }); noise({ type: 'lowpass', f0: 700, f1: 80, dur: 0.4, gain: 0.5 }); },
    tp() { noise({ type: 'bandpass', f0: 2000, f1: 300, q: 2, dur: 0.25, gain: 0.2 }); }
  };

  // ---------------- music ----------------
  const BPM = [74, 82, 66, 88];
  const ROOT = [40, 38, 43, 36];            // E2, D2, G2, C2
  const IN_SCALE = [0, 1, 5, 7, 8];          // Japanese "in" scale degrees
  const midi = n => 440 * Math.pow(2, (n - 69) / 12);
  function scaleNote(root, idx) {
    const oct = Math.floor(idx / 5), deg = ((idx % 5) + 5) % 5;
    return root + 24 + oct * 12 + IN_SCALE[deg];
  }
  let walk = 4;
  function playStep(s, t) {
    const root = ROOT[theme];
    const sixteenth = 60 / BPM[theme] / 4;
    const pos = s % 32;
    if (pos === 0) {
      const dur = sixteenth * 32;
      [root, root + 7].forEach((n, i) => {
        const osc = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
        osc.type = 'sawtooth'; osc.frequency.value = midi(n) * (i ? 1.003 : 1);
        f.type = 'lowpass'; f.frequency.value = 380;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.09, t + dur * 0.3);
        g.gain.linearRampToValueAtTime(0.0001, t + dur);
        osc.connect(f); f.connect(g); g.connect(musBus);
        osc.start(t); osc.stop(t + dur + 0.1);
      });
    }
    // koto-like plucks
    const density = intensity === 0 ? 0.28 : 0.42;
    if (pos % 2 === 0 && Math.random() < density) {
      walk += [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)];
      walk = Math.max(0, Math.min(9, walk));
      const n = scaleNote(root, walk);
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = midi(n);
      const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = midi(n) * 2;
      const g2 = ctx.createGain(); g2.gain.value = 0.25;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.22, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
      o.connect(g); o2.connect(g2); g2.connect(g); g.connect(musBus); g.connect(echoIn);
      o.start(t); o.stop(t + 1.1); o2.start(t); o2.stop(t + 1.1);
    }
    // taiko
    if (intensity >= 1) {
      const hits = intensity >= 2 ? [0, 6, 8, 12, 14, 16, 22, 24, 26, 28, 30, 31] : [0, 8, 16, 24, 28];
      if (hits.includes(pos)) {
        const big = pos === 0 || pos === 16;
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(big ? 110 : 150, t);
        o.frequency.exponentialRampToValueAtTime(big ? 42 : 60, t + 0.18);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(big ? 0.55 : 0.32, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
        o.connect(g); g.connect(musBus);
        o.start(t); o.stop(t + 0.4);
        if (big) {
          const src = ctx.createBufferSource(); src.buffer = noiseBuf;
          const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600;
          const ng = ctx.createGain(); env(ng, t, 0.004, 0.18, 0.12);
          src.connect(f); f.connect(ng); ng.connect(musBus); src.start(t, Math.random()); src.stop(t + 0.15);
        }
      }
    }
  }
  function schedule() {
    if (!ctx || !musicOn) return;
    const sixteenth = 60 / BPM[theme] / 4;
    while (nextT < ctx.currentTime + 0.2) {
      playStep(step, nextT);
      nextT += sixteenth; step++;
    }
  }
  function startScheduler() {
    if (!ctx || timer) return;
    nextT = ctx.currentTime + 0.08; step = 0;
    timer = setInterval(schedule, 40);
  }
  function stopScheduler() { if (timer) { clearInterval(timer); timer = null; } }

  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else ctx.resume();
  });

  return {
    init,
    play(name) { if (ctx && fx[name]) { try { fx[name](); } catch (e) { /* ignore */ } } },
    startMusic(t) { theme = t; musicOn = true; intensity = 0; if (ctx) { stopScheduler(); startScheduler(); } },
    stopMusic() { musicOn = false; stopScheduler(); },
    setIntensity(i) { intensity = i; },
    setVolumes(s, m) {
      vol.sfx = s; vol.music = m;
      if (ctx) { sfxBus.gain.value = s; musBus.gain.value = m * 0.55; }
    },
    setVibrate(v) { vibrateOn = v; },
    vibrate(ms) { if (vibrateOn && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* ignore */ } } },
    suspend() { if (ctx) ctx.suspend(); },
    resume() { if (ctx) ctx.resume(); }
  };
})();
