// Toetsenbord, muis, gamepad en aanraking.
import { G, clamp } from './core.js';
const K = {}; let mx = 0, my = 0, sens = .0022; export const taps = {}; export const on = (k, f) => (taps[k] ||= []).push(f); const fire = k => (taps[k] || []).forEach(f => f());
// Radiale deadzone & analoge triggers (aangepast van depixeled-chris/gta7 gamepad.ts)
export function radialDeadzone(x, y, dz = .12) { const mag = Math.hypot(x, y); if (mag <= dz) return { x: 0, y: 0 }; const s = Math.min(1, (mag - dz) / (1 - dz)) / mag; return { x: x * s, y: y * s }; }
const triggerVal = (v, dz = .06) => (v > dz ? v : 0);
const pickPad = () => { const L = navigator.getGamepads?.(); if (!L) return null; for (let i = 0; i < L.length; i++) if (L[i]?.connected) return L[i]; return null; };
let lastRumble = 0; G.rumble = (strong = .4, weak = .3, ms = 140) => { const now = performance.now(); if (now - lastRumble < 60) return; const act = pickPad()?.vibrationActuator; if (!act?.playEffect) return; lastRumble = now; act.playEffect('dual-rumble', { startDelay: 0, duration: clamp(ms, 20, 600), strongMagnitude: clamp(strong, 0, 1), weakMagnitude: clamp(weak, 0, 1) })?.catch?.(() => {}); };
export const input = { x: 0, y: 0, run: false, hb: false, jump: false, down: false, fire: false, pitchKey: 0, enabled: false, mouseHeld: false, tx: 0, ty: 0, trun: false, thb: false, tnit: false, tfire: false, look() { const r = { x: mx * sens * G.set.sens, y: my * sens * G.set.sens * (G.set.inv ? -1 : 1) }; mx = my = 0; return r; },
  poll() { const multi = (G.splitCount || 1) >= 2; const g = pickPad(); let x = (K.KeyD || (!multi && K.ArrowRight) ? 1 : 0) - (K.KeyA || (!multi && K.ArrowLeft) ? 1 : 0), y = (K.KeyW || (!multi && K.ArrowUp) ? 1 : 0) - (K.KeyS || (!multi && K.ArrowDown) ? 1 : 0); let run = K.ShiftLeft || (!multi && K.ShiftRight), hb = K.Space; if (g) { const ls = radialDeadzone(g.axes[0] || 0, g.axes[1] || 0), rs = radialDeadzone(g.axes[2] || 0, g.axes[3] || 0); x += ls.x; y -= ls.y; mx += rs.x * 14; my += rs.y * 10; y += triggerVal(g.buttons[7]?.value || 0) - triggerVal(g.buttons[6]?.value || 0); hb ||= g.buttons[0]?.pressed; run ||= g.buttons[10]?.pressed || g.buttons[1]?.pressed; for (const [i, k] of [[3, 'KeyE'], [2, 'KeyV'], [8, 'KeyM'], [9, 'Escape'], [5, 'KeyH'], [4, 'KeyQ'], [12, 'KeyN'], [13, 'KeyK'], [14, 'KeyB'], [15, 'KeyL']]) { const p = g.buttons[i]?.pressed; if (p && !this['g' + i]) fire(k); this['g' + i] = p; } } if (!this.enabled) { x = y = 0; run = hb = false; } this.x = clamp(x + this.tx, -1, 1); this.y = clamp(y + this.ty, -1, 1); this.run = !!run || this.trun || this.tnit; if (hb && !this._j) this.jump = true; if (!hb) this.jump = false; this._j = hb; this.hb = !!hb || this.thb; this.down = !!K.KeyC; this.pitchKey = this.enabled && !multi ? ((K.ArrowUp ? 1 : 0) - (K.ArrowDown ? 1 : 0)) : 0; this.fire = !!(this.enabled && (K.KeyF || (this.locked && this.mouseHeld) || this.tfire)); } };
/** Lees invoer voor speler 0..3 in lokale splitscreen (toetsenbord + optioneel tot 4 gamepads). */
export function readSplitInput(idx = 0) {
  const pads = navigator.getGamepads?.() || [];
  const gp = pads[idx]?.connected ? pads[idx] : null;
  let x = 0, y = 0, drift = false, item = false, boost = false, cam = false;
  if (idx === 0) {
    x = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0) + input.tx;
    y = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0) + input.ty;
    drift = !!(K.Space || input.thb);
    item = !!(K.KeyF || input.tfire);
    boost = !!(K.ShiftLeft || input.tnit);
  } else if (idx === 1) {
    x = (K.ArrowRight ? 1 : 0) - (K.ArrowLeft ? 1 : 0);
    y = (K.ArrowUp ? 1 : 0) - (K.ArrowDown ? 1 : 0);
    drift = !!(K.Slash || K.Period || K.KeyM);
    item = !!(K.ShiftRight || K.Enter);
    boost = !!K.ShiftRight;
  } else if (idx === 2) {
    x = (K.KeyL ? 1 : 0) - (K.KeyJ ? 1 : 0);
    y = (K.KeyI ? 1 : 0) - (K.KeyK ? 1 : 0);
    drift = !!K.KeyN;
    item = !!(K.KeyU || K.KeyO);
    boost = !!K.KeyO;
  } else {
    x = (K.Numpad6 ? 1 : 0) - (K.Numpad4 ? 1 : 0);
    y = (K.Numpad8 ? 1 : 0) - (K.Numpad5 || K.Numpad2 ? 1 : 0);
    drift = !!(K.Numpad0 || K.NumpadDecimal);
    item = !!(K.NumpadAdd || K.NumpadEnter);
    boost = !!K.NumpadEnter;
  }
  if (gp) {
    const ls = radialDeadzone(gp.axes[0] || 0, gp.axes[1] || 0);
    x += ls.x;
    y -= ls.y;
    y += triggerVal(gp.buttons[7]?.value || 0) - triggerVal(gp.buttons[6]?.value || 0);
    if (gp.buttons[0]?.pressed) y = Math.max(y, 1); // A / Kruisje gas
    if (gp.buttons[1]?.pressed) y = Math.min(y, -1); // B / Cirkel rem
    drift ||= !!gp.buttons[5]?.pressed; // RB
    item ||= !!(gp.buttons[4]?.pressed || gp.buttons[2]?.pressed || gp.buttons[3]?.pressed); // LB / X / Y
    boost ||= !!gp.buttons[10]?.pressed; // L3
    cam ||= !!gp.buttons[8]?.pressed;
  }
  return { x: clamp(x, -1, 1), y: clamp(y, -1, 1), drift, item, boost, cam };
}
export function initInput(cv) {
  addEventListener('gamepadconnected', e => { G.padName = e.gamepad?.id || 'Controller'; G.onPad?.(true, G.padName); });
  addEventListener('gamepaddisconnected', () => { G.padName = ''; G.onPad?.(false, ''); });
  addEventListener('keydown', e => { if (e.target.closest?.('input,select')) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); if (!e.repeat) { K[e.code] = 1; fire(e.code); } }); addEventListener('keyup', e => { K[e.code] = 0; }); addEventListener('blur', () => { for (const k in K) K[k] = 0; });
  let held = false; cv.addEventListener('mousedown', e => { if (!input.enabled) return; held = input.mouseHeld = true; if (!document.pointerLockElement) try { cv.requestPointerLock?.()?.catch?.(() => {}); } catch {} }); addEventListener('mouseup', () => { held = input.mouseHeld = false; }); addEventListener('mousemove', e => { if (!input.enabled) return; if (document.pointerLockElement === cv || held) { mx += clamp(e.movementX, -160, 160); my += clamp(e.movementY, -160, 160); } }); document.addEventListener('pointerlockchange', () => { const l = document.pointerLockElement === cv; if (!l && input.locked && input.enabled && !input.keep) fire('unlock'); input.locked = l; input.keep = false; });
  // aanraken: links sturen, rechts rondkijken
  const js = document.getElementById('stick'), kn = js.firstElementChild; let jid = null, lid = null, sx, sy, lx, ly; cv.addEventListener('touchstart', e => { if (!input.enabled) return; e.preventDefault(); for (const t of e.changedTouches) { if (t.clientX < innerWidth * .45 && jid === null) { jid = t.identifier; sx = t.clientX; sy = t.clientY; js.style.cssText = `display:block;left:${sx - 60}px;top:${sy - 60}px`; } else if (lid === null) { lid = t.identifier; lx = t.clientX; ly = t.clientY; } } }, { passive: false });
  cv.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) { if (t.identifier === jid) { let x = (t.clientX - sx) / 52, y = (t.clientY - sy) / 52; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } input.tx = Math.abs(x) < .12 ? 0 : x; input.ty = Math.abs(y) < .12 ? 0 : -y; input.trun = l > 1.5; kn.style.transform = `translate(${x * 40}px,${y * 40}px)`; } else if (t.identifier === lid) { mx += (t.clientX - lx) * 2.4; my += (t.clientY - ly) * 2.4; lx = t.clientX; ly = t.clientY; } } }, { passive: false });
  const end = e => { for (const t of e.changedTouches) { if (t.identifier === jid) { jid = null; input.tx = input.ty = 0; input.trun = false; js.style.display = 'none'; } if (t.identifier === lid) lid = null; } }; cv.addEventListener('touchend', end); cv.addEventListener('touchcancel', end);
  for (const b of document.querySelectorAll('#touch button')) { const k = b.dataset.k; const stopHold = () => { if (k === 'hb') input.thb = false; else if (k === 'ShiftLeft') input.tnit = false; else if (k === 'fire') input.tfire = false; }; b.addEventListener('touchstart', e => { e.preventDefault(); if (k === 'hb') { input.thb = true; input.jump = true; } else if (k === 'ShiftLeft') { input.tnit = true; } else if (k === 'fire') { input.tfire = true; } else fire(k); }, { passive: false }); b.addEventListener('touchend', stopHold); b.addEventListener('touchcancel', stopHold); }
}
