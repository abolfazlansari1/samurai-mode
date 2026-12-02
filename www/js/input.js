'use strict';
/* Unified input: floating touch stick, on-screen buttons, keyboard. */
const Input = (() => {
  const ACTS = ['left', 'right', 'jump', 'attack', 'dash', 'block', 'special', 'interact', 'heal'];
  const down = {}, pressedAt = {};
  ACTS.forEach(a => { down[a] = false; pressedAt[a] = 0; });
  let stickX = 0, touchUsed = false, onPause = null, onAny = null;

  function press(a) {
    if (!down[a]) { down[a] = true; pressedAt[a] = performance.now(); }
  }
  function release(a) { down[a] = false; }

  const KEYS = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'jump', KeyW: 'jump', Space: 'jump',
    KeyJ: 'attack', KeyZ: 'attack',
    KeyK: 'dash', KeyX: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash',
    KeyL: 'block', KeyC: 'block', ArrowDown: 'block', KeyS: 'block',
    KeyU: 'special', KeyV: 'special', KeyE: 'interact', KeyQ: 'heal', KeyH: 'heal'
  };
  window.addEventListener('keydown', e => {
    if (onAny) onAny();
    if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat && onPause) onPause(); e.preventDefault(); return; }
    const a = KEYS[e.code];
    if (a) { press(a); e.preventDefault(); }
  });
  window.addEventListener('keyup', e => {
    const a = KEYS[e.code];
    if (a) { release(a); e.preventDefault(); }
  });
  window.addEventListener('blur', clear);

  function clear() {
    ACTS.forEach(a => { down[a] = false; });
    stickX = 0;
    hideStick();
  }

  // ---------- touch stick (left half of the screen)
  let stickId = null, ox = 0, oy = 0, jumpFired = false;
  const zone = () => document.getElementById('stick-zone');
  const ring = () => document.getElementById('stick-ring');
  const knob = () => document.getElementById('stick-knob');
  const RADIUS = 56;
  function hideStick() { const r = ring(); if (r) r.classList.remove('on'); }

  function setupTouch() {
    const z = zone();
    z.addEventListener('pointerdown', e => {
      if (stickId !== null) return;
      stickId = e.pointerId; ox = e.clientX; oy = e.clientY; jumpFired = false;
      z.setPointerCapture(e.pointerId);
      const r = ring(); r.style.left = ox + 'px'; r.style.top = oy + 'px'; r.classList.add('on');
      knob().style.transform = 'translate(-50%,-50%)';
      markTouch(); e.preventDefault();
    });
    z.addEventListener('pointermove', e => {
      if (e.pointerId !== stickId) return;
      const dx = e.clientX - ox, dy = e.clientY - oy;
      let nx = Math.max(-1, Math.min(1, dx / RADIUS));
      stickX = Math.abs(nx) < 0.18 ? 0 : nx;
      const kx = Math.max(-RADIUS, Math.min(RADIUS, dx)), ky = Math.max(-RADIUS, Math.min(RADIUS, dy));
      knob().style.transform = `translate(calc(-50% + ${kx}px), calc(-50% + ${ky}px))`;
      if (dy < -RADIUS * 0.85 && !jumpFired) { jumpFired = true; press('jump'); }
      else if (dy > -RADIUS * 0.45 && jumpFired) { jumpFired = false; release('jump'); }
      e.preventDefault();
    });
    const end = e => {
      if (e.pointerId !== stickId) return;
      stickId = null; stickX = 0; hideStick(); if (jumpFired) { jumpFired = false; release('jump'); }
    };
    z.addEventListener('pointerup', end);
    z.addEventListener('pointercancel', end);

    document.querySelectorAll('#buttons [data-act]').forEach(b => {
      const a = b.dataset.act;
      b.addEventListener('pointerdown', e => {
        b.setPointerCapture(e.pointerId); press(a); b.classList.add('held'); markTouch(); e.preventDefault();
      });
      const up = e => { release(a); b.classList.remove('held'); e.preventDefault(); };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('lostpointercapture', () => { release(a); b.classList.remove('held'); });
    });
    document.addEventListener('contextmenu', e => e.preventDefault());
    ['gesturestart', 'dblclick'].forEach(ev => document.addEventListener(ev, e => e.preventDefault()));
  }
  function markTouch() {
    if (!touchUsed) { touchUsed = true; document.body.classList.add('touch'); }
  }
  if (window.matchMedia && matchMedia('(pointer: coarse)').matches) {
    document.addEventListener('DOMContentLoaded', () => document.body.classList.add('touch'));
  }

  return {
    setup: setupTouch,
    clear,
    axis() {
      let k = (down.right ? 1 : 0) - (down.left ? 1 : 0);
      return k !== 0 ? k : stickX;
    },
    isDown: a => down[a],
    // true if the action was pressed within `ms` and not yet consumed
    buffered(a, ms) { return pressedAt[a] > 0 && performance.now() - pressedAt[a] <= ms; },
    consume(a) { pressedAt[a] = 0; },
    onPause(fn) { onPause = fn; },
    onAny(fn) { onAny = fn; },
    forceTouchUI(v) { document.body.classList.toggle('touch', v); }
  };
})();
