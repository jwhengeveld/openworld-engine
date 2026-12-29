// Toetsenbord, muis, gamepad en aanraking.
import { G, clamp } from './core.js';
import { rol } from './toetsen.js';
import { eerste } from './haken.js';
import { regels } from './spelregels.js';
const K = {};
let mx = 0,
  my = 0,
  sens = 0.0022;
const taps = {};
/** meldt functie f aan voor als toets k wordt ingedrukt */
export const on = (k, f) => (taps[k] ||= []).push(f);
/** biedt een toets aan wie zich met de haak 'toets' heeft gemeld (een open kaart, een cabine, een les); true als iemand hem gebruikt */ G.toetsVoor =
  k => !!eerste('toets', k);
const fire = k => {
  if (regels.besturing?.dicht?.has(k) || G.toetsVoor(k)) return;
  (taps[k] || []).forEach(f => f());
};
/** geeft aan of toets k nu ingedrukt is */
export const ingedrukt = k => !!K[k];
// Radiale deadzone, en stuurcurve (aangepast van depixeled-chris, MIT; zie licenties.txt bij 'bediening met een controller')
/** negeert kleine uitslag van een stick binnen dz en schaalt de rest */
export function radialDeadzone(x, y, dz = 0.12) {
  const mag = Math.hypot(x, y);
  if (mag <= dz) return { x: 0, y: 0 };
  const s = Math.min(1, (mag - dz) / (1 - dz)) / mag;
  return { x: x * s, y: y * s };
}
/** maakt sturen rond het midden rustiger en bij volle uitslag sterker */
export const steerCurve = x => 0.35 * x + 0.65 * x * x * x;
let padGuardUntil = 0;
const triggerVal = (v, dz = 0.06) => (performance.now() < padGuardUntil ? 0 : v > dz ? v : 0);
const pickPad = () => {
  const L = navigator.getGamepads?.();
  if (!L) return null;
  for (let i = 0; i < L.length; i++) if (L[i]?.connected) return L[i];
  return null;
};
let lastRumble = 0;
G.rumble = (strong = 0.4, weak = 0.3, ms = 140) => {
  const now = performance.now();
  if (now - lastRumble < 60) return;
  const act = pickPad()?.vibrationActuator;
  if (!act?.playEffect) return;
  lastRumble = now;
  act
    .playEffect('dual-rumble', {
      startDelay: 0,
      duration: clamp(ms, 20, 600),
      strongMagnitude: clamp(strong, 0, 1),
      weakMagnitude: clamp(weak, 0, 1),
    })
    ?.catch?.(() => {});
};
/** controllerknoppen die een toets nadoen; knop 1 (B) is in het spel rennen en telt alleen in het menu */ const KNOPPEN =
    [
      [3, 'KeyE'],
      [2, 'KeyV'],
      [8, 'KeyM'],
      [9, 'Escape'],
      [5, 'KeyH'],
      [4, 'KeyQ'],
      [12, 'KeyN'],
      [13, 'KeyK'],
      [14, 'KeyB'],
      [15, 'KeyL'],
      [1, null],
    ],
  MENUKNOPPEN = { 1: 'Escape', 8: 'KeyM', 9: 'Escape' };
/** een toets per druk; spel en menu delen de stand van de knoppen, zodat Start niet meteen weer dicht- of opendoet */ function padKnoppen(
  o,
  g,
  menu
) {
  const k = g.buttons.some(b => b.pressed);
  if (k && !o.knop) G.wekGeluid?.();
  o.knop = k;
  for (const [i, spel] of KNOPPEN) {
    const p = !!g.buttons[i]?.pressed,
      t = menu ? MENUKNOPPEN[i] : spel;
    if (p && !o['g' + i] && t) fire(t);
    o['g' + i] = p;
  }
}
export const input = {
  x: 0,
  y: 0,
  vlieg: { x: 0, neus: 0, gas: 0 },
  run: false,
  hb: false,
  jump: false,
  down: false,
  fire: false,
  pitchKey: 0,
  aim: false,
  taim: false,
  enabled: false,
  mouseHeld: false,
  tx: 0,
  ty: 0,
  tgas: false,
  tbrake: false,
  trun: false,
  thb: false,
  tnit: false,
  tfire: false,
  look() {
    const r = { x: mx * sens * G.set.sens, y: my * sens * G.set.sens * (G.set.inv ? -1 : 1) };
    mx = my = 0;
    return r;
  },
  /** met het menu open staat het spel stil: alleen de knoppen lezen om het te sluiten */ menuPad() {
    const g = pickPad();
    if (g) padKnoppen(this, g, true);
  },
  poll() {
    const multi = (G.splitCount || 1) >= 2;
    const g = pickPad();
    let x = (K.KeyD || (!multi && K.ArrowRight) ? 1 : 0) - (K.KeyA || (!multi && K.ArrowLeft) ? 1 : 0),
      y = (K.KeyW || (!multi && K.ArrowUp) ? 1 : 0) - (K.KeyS || (!multi && K.ArrowDown) ? 1 : 0);
    let run = K.ShiftLeft || (!multi && K.ShiftRight),
      hb = K.Space;
    if (g) {
      const ls = radialDeadzone(g.axes[0] || 0, g.axes[1] || 0),
        rs = radialDeadzone(g.axes[2] || 0, g.axes[3] || 0);
      x += G.pl?.mode === 'car' ? steerCurve(ls.x) : ls.x;
      /* rond het midden fijner sturen */ y -= ls.y;
      mx += rs.x * 14;
      my += rs.y * 10;
      if (!G.padVuur?.()) y += triggerVal(g.buttons[7]?.value || 0) - triggerVal(g.buttons[6]?.value || 0);
      hb ||= g.buttons[0]?.pressed;
      run ||= g.buttons[10]?.pressed || g.buttons[1]?.pressed;
      padKnoppen(this, g);
    }
    {
      const p = g ? radialDeadzone(g.axes[0] || 0, g.axes[1] || 0) : { x: 0, y: 0 },
        k = steerCurve,
        a = this.enabled ? 1 : 0,
        V = this.vlieg;
      /* vliegen heeft eigen assen: neus en gas los van elkaar */ V.x =
        a * clamp((K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + k(p.x) + this.tx, -1, 1);
      V.neus = a * clamp((K.ArrowUp ? 1 : 0) - (K.ArrowDown ? 1 : 0) - k(p.y) + this.ty, -1, 1);
      V.gas =
        a *
        clamp(
          (K.KeyW ? 1 : 0) -
            (K.KeyS ? 1 : 0) +
            (g ? triggerVal(g.buttons[7]?.value || 0) - triggerVal(g.buttons[6]?.value || 0) : 0) +
            (this.tgas ? 1 : 0) -
            (this.tbrake ? 1 : 0),
          -1,
          1
        );
    }
    const pedalY = (this.tgas ? 1 : 0) - (this.tbrake ? 1 : 0);
    if (!this.enabled) {
      x = y = 0;
      run = hb = false;
      padGuardUntil = performance.now() + 250;
    }
    this.x = clamp(x + (this.enabled ? this.tx : 0), -1, 1);
    this.y = clamp(y + (this.enabled ? this.ty + pedalY : 0), -1, 1);
    this.run = !!run || (this.enabled && (this.trun || this.tnit));
    if (hb && !this._j) this.jump = true;
    if (!hb && !this.thb) this.jump = false;
    this._j = hb;
    this.hb = !!hb || (this.enabled && this.thb);
    this.down = !!K.KeyC;
    this.pitchKey = this.enabled && !multi ? (K.ArrowUp ? 1 : 0) - (K.ArrowDown ? 1 : 0) : 0;
    this.fire = !!(
      this.enabled &&
      (K.KeyF || (this.locked && this.mouseHeld) || this.tfire || (G.padVuur?.() && (g?.buttons[7]?.value || 0) > 0.4))
    );
    this.aim = !!(this.enabled && (this.muisAim || this.taim || (G.padVuur?.() && (g?.buttons[6]?.value || 0) > 0.3)));
  },
};
/** Lees invoer voor speler 0..3 in lokale splitscreen (toetsenbord + optioneel tot 4 gamepads). */
export function readSplitInput(idx = 0) {
  const pads = navigator.getGamepads?.() || [];
  const gp = pads[idx]?.connected ? pads[idx] : null;
  let x = 0,
    y = 0,
    drift = false,
    item = false,
    boost = false,
    cam = false;
  if (idx === 0) {
    const al = (G.splitCount || 1) < 2; // alleen: dan zijn de pijltjes ook van speler 1
    x = (K.KeyD || (al && K.ArrowRight) ? 1 : 0) - (K.KeyA || (al && K.ArrowLeft) ? 1 : 0) + input.tx;
    y =
      (K.KeyW || (al && K.ArrowUp) ? 1 : 0) -
      (K.KeyS || (al && K.ArrowDown) ? 1 : 0) +
      input.ty +
      (input.tgas ? 1 : 0) -
      (input.tbrake ? 1 : 0);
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
/** koppelt toetsenbord, muis, controller en aanraking aan het spel op canvas cv */
export function initInput(cv) {
  addEventListener('gamepadconnected', e => {
    G.padName = e.gamepad?.id || 'Controller';
    padGuardUntil = performance.now() + 250;
    G.onPad?.(true, G.padName);
  });
  addEventListener('gamepaddisconnected', () => {
    G.padName = '';
    G.onPad?.(false, '');
  });
  addEventListener('keydown', e => {
    if (e.target.closest?.('input,select')) return;
    /* volledig scherm vanuit het spel: F11 of Alt + Enter */
    if (e.code === 'F11' || (e.altKey && (e.code === 'Enter' || e.code === 'NumpadEnter'))) {
      e.preventDefault();
      if (!e.repeat) fire('volledig');
      return;
    }
    /* Alt: de aanwijzer los of weer vast, zonder dat het menu opengaat */
    if (e.code === 'AltLeft' || e.code === 'AltRight') {
      e.preventDefault();
      if (e.repeat || !input.enabled) return;
      if (document.pointerLockElement === cv) {
        input.keep = true;
        document.exitPointerLock();
      } else
        try {
          cv.requestPointerLock?.()?.catch?.(() => {});
        } catch {}
      return;
    }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      const c = rol(e.code);
      K[c] = 1;
      fire(c);
    }
  });
  addEventListener('keyup', e => {
    if (e.code === 'AltLeft' || e.code === 'AltRight')
      e.preventDefault(); /* anders springt in Windows de menubalk aan */
    K[rol(e.code)] = 0;
  });
  addEventListener('blur', () => {
    for (const k in K) K[k] = 0;
  });
  let held = false;
  const zetAim = v => {
    input.muisAim = v;
  };
  cv.addEventListener('mousedown', e => {
    if (!input.enabled) return;
    if (e.button === 2) {
      zetAim(true);
      if (document.pointerLockElement) return;
    } else held = input.mouseHeld = true;
    if (!document.pointerLockElement)
      try {
        cv.requestPointerLock?.()?.catch?.(() => {});
      } catch {}
  });
  addEventListener('mouseup', e => {
    if (e.button === 2) zetAim(false);
    else held = input.mouseHeld = false;
  });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('mousemove', e => {
    if (!input.enabled) return;
    if (document.pointerLockElement === cv || held) {
      mx += clamp(e.movementX, -160, 160);
      my += clamp(e.movementY, -160, 160);
    }
  });
  document.addEventListener('pointerlockchange', () => {
    const l = document.pointerLockElement === cv;
    if (!l && input.locked && input.enabled && !input.keep) fire('unlock');
    input.locked = l;
    input.keep = false;
  });
  // auto-activeer tablet-/aanraakbesturing zodra een echt aanraakscherm wordt gebruikt
  const enableTouchUI = () => {
    if (G.set?.touch === false) return;
    if (!document.body.classList.contains('touch')) {
      G.mobile = true;
      document.body.classList.add('touch');
      const st = document.getElementById('s-touch');
      if (st) st.checked = true;
    }
  };
  addEventListener(
    'pointerdown',
    e => {
      if (e.pointerType === 'touch') enableTouchUI();
    },
    { passive: true, capture: true }
  );
  // wie met toetsen gaat spelen, krijgt de aanraakknoppen weer uit beeld
  addEventListener(
    'keydown',
    e => {
      if (
        e.isTrusted &&
        G.set?.touch !== true &&
        /^(Arrow|Key|Shift|Space)/.test(e.code) &&
        !e.target.closest?.('input,select')
      )
        document.body.classList.remove('touch');
    },
    { capture: true }
  );
  addEventListener('touchstart', enableTouchUI, { passive: true, capture: true });
  // aanraken op het canvas: alleen rondkijken (niet over knoppen/joystick)
  const uiBlock = '#t-pad,#touch,#hud button,#keuze,#weapon-hud,#prompt,#mp-pop,#tuner,#phone,#intro,#menu';
  let lid = null,
    lx = 0,
    ly = 0;
  cv.addEventListener(
    'touchstart',
    e => {
      if (!input.enabled) return;
      for (const t of e.changedTouches) {
        if (t.target?.closest?.(uiBlock)) continue;
        if (lid === null) {
          e.preventDefault();
          lid = t.identifier;
          lx = t.clientX;
          ly = t.clientY;
        }
      }
    },
    { passive: false }
  );
  cv.addEventListener(
    'touchmove',
    e => {
      if (lid === null) return;
      for (const t of e.changedTouches) {
        if (t.identifier === lid) {
          e.preventDefault();
          mx += (t.clientX - lx) * 2.4;
          my += (t.clientY - ly) * 2.4;
          lx = t.clientX;
          ly = t.clientY;
        }
      }
    },
    { passive: false }
  );
  const endLook = e => {
    for (const t of e.changedTouches) if (t.identifier === lid) lid = null;
  };
  cv.addEventListener('touchend', endLook);
  cv.addEventListener('touchcancel', endLook);
  // zichtbare virtuele joystick linksonder (#t-pad) via Pointer Events
  const pad = document.getElementById('t-pad'),
    knob = document.getElementById('t-knob');
  if (pad && knob) {
    let pid = null;
    const movePad = e => {
      const r = pad.getBoundingClientRect(),
        cx = r.left + r.width / 2,
        cy = r.top + r.height / 2,
        maxR = r.width * 0.36;
      let dx = (e.clientX - cx) / maxR,
        dy = (e.clientY - cy) / maxR;
      const l = Math.hypot(dx, dy);
      if (l > 1) {
        dx /= l;
        dy /= l;
      }
      input.tx = Math.abs(dx) < 0.1 ? 0 : dx;
      input.ty = Math.abs(dy) < 0.1 ? 0 : -dy;
      input.trun = l > 0.86;
      knob.style.transform = `translate(${dx * maxR}px,${dy * maxR}px)`;
    };
    const resetPad = () => {
      pid = null;
      input.tx = input.ty = 0;
      input.trun = false;
      knob.style.transform = 'translate(0px,0px)';
    };
    pad.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      enableTouchUI();
      pid = e.pointerId;
      try {
        pad.setPointerCapture(pid);
      } catch {}
      movePad(e);
    });
    pad.addEventListener('pointermove', e => {
      if (e.pointerId === pid) {
        e.preventDefault();
        e.stopPropagation();
        movePad(e);
      }
    });
    pad.addEventListener('pointerup', e => {
      if (e.pointerId === pid) {
        e.stopPropagation();
        resetPad();
      }
    });
    pad.addEventListener('pointercancel', e => {
      if (e.pointerId === pid) resetPad();
    });
    pad.addEventListener('lostpointercapture', () => {
      if (pid !== null) resetPad();
    });
  }
  // alle rechter aanraakknoppen via Pointer Events (werkt op iPad, Android-tablet én muis-test)
  const setHold = (k, onVal) => {
    if (k === 'gas') input.tgas = onVal;
    else if (k === 'brake') input.tbrake = onVal;
    else if (k === 'hb') {
      input.thb = onVal;
      if (onVal) input.jump = true;
    } else if (k === 'ShiftLeft') input.tnit = onVal;
    else if (k === 'fire') input.tfire = onVal;
    else if (k === 'aim') input.taim = onVal;
  };
  for (const b of document.querySelectorAll('#touch button')) {
    const k = b.dataset.k,
      hold = b.dataset.hold === '1';
    const release = () => {
      b.classList.remove('on');
      if (hold) setHold(k, false);
    };
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      b.classList.add('on');
      if (hold) {
        try {
          b.setPointerCapture(e.pointerId);
        } catch {}
        setHold(k, true);
      } else fire(k);
    });
    b.addEventListener('pointerup', e => {
      e.stopPropagation();
      release();
    });
    b.addEventListener('pointercancel', release);
    b.addEventListener('lostpointercapture', release);
    b.addEventListener('touchend', e => {
      if (e.cancelable) e.preventDefault();
    }); // anders komt de klik op wat er intussen onder de vinger ligt, zoals een spel in het menu
  }
  // #prompt direct aanklik-/tikbaar maken voor E-acties
  const pr = document.getElementById('prompt');
  if (pr) {
    pr.addEventListener('pointerdown', e => {
      e.stopPropagation();
    });
    pr.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      if (input.enabled) fire('KeyE');
    });
  }
}
