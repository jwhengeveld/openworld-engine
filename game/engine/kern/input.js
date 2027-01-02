// Toetsenbord, muis en aanraking, en de stand van de controller erbij (die komt uit invoer/).
import { tweedeVinger } from './invoer/tweedevinger.js';
import { G, clamp } from './core.js';
import { steerCurve } from './invoer/gevoelig.js';
import { rol } from './toetsen.js';
import { eerste } from './haken.js';
import { regels } from './spelregels.js';
import { daad } from './rustig.js';
import { PK, laatLos, stapPad } from './invoer/acties.js';
import { vanSpeler } from './invoer/pad.js';
import { opSplit } from './invoer/samen.js';
import { tril } from './invoer/tril.js';
import { vergrendel } from './invoer/muis.js';
const K = {};
let mx = 0,
  my = 0,
  sens = 0.0022;
const taps = {};
/** meldt functie f aan voor als toets k wordt ingedrukt */
export const on = (k, f) => (taps[k] ||= []).push(f);
/** biedt een toets aan wie zich met de haak 'toets' heeft gemeld (een open kaart, een cabine, een les); true als iemand hem gebruikt */ G.toetsVoor =
  k => !!eerste('toets', k);
export const fire = k => {
  /* de fotostand houdt alle toetsen voor zichzelf */ if (input.vang?.(k)) return;
  if (regels.besturing?.dicht?.has(k) || G.toetsVoor(k)) return;
  (taps[k] || []).forEach(f => f());
};
const vuurPad = k => {
  if (!/^(Space|Shift)/.test(k)) daad();
  fire(k);
};
/** geeft aan of toets k nu ingedrukt is */
export const ingedrukt = k => !!(K[k] || PK[k]);
G.rumble = (sterk, zwak, ms, trekker, p) => tril(sterk, zwak, ms, trekker, p);
const pads = { x: 0, y: 0 }; // beeld draaien met de controller, in radialen
let vorige = 0;
export const input = {
  x: 0,
  y: 0,
  vlieg: { x: 0, neus: 0, gas: 0 },
  run: false,
  duik: false,
  hb: false,
  jump: false,
  down: false,
  fire: false,
  pitchKey: 0,
  aim: false,
  taim: false,
  enabled: false,
  mouseHeld: false,
  /** wie dit zet krijgt elke toets eerst; true: het spel doet er niets mee */ vang: null,
  tx: 0,
  ty: 0,
  tgas: false,
  tbrake: false,
  trun: false,
  thb: false,
  tnit: false,
  tfire: false,
  /** draait de controller nu het beeld? (bovenaf draait het anders alleen met de muisknop) */ padKijkt: false,
  look() {
    const r = { x: mx * sens * G.set.sens + pads.x, y: my * sens * G.set.sens * (G.set.inv ? -1 : 1) + pads.y };
    mx = my = pads.x = pads.y = 0;
    return r;
  },
  poll() {
    const multi = (G.splitCount || 1) >= 2,
      t = performance.now(),
      dt = Math.min(0.1, (t - vorige) / 1000);
    vorige = t;
    const p = stapPad(dt, vuurPad, { snel: G.pl?.v || 0, richt: this.aim });
    if (p.knop) G.wekGeluid?.();
    this.padKijkt = !!(p.kx || p.ky);
    if (this.enabled) {
      pads.x += p.kx;
      pads.y += p.ky;
      if (p.zoom) G.padZoom?.(p.zoom * dt);
    }
    let x = (K.KeyD || (!multi && K.ArrowRight) ? 1 : 0) - (K.KeyA || (!multi && K.ArrowLeft) ? 1 : 0) + p.x,
      y = (K.KeyW || (!multi && K.ArrowUp) ? 1 : 0) - (K.KeyS || (!multi && K.ArrowDown) ? 1 : 0) + p.y + p.gas - p.rem;
    let run = K.ShiftLeft || PK.ShiftLeft || (!multi && K.ShiftRight),
      hb = K.Space || PK.Space || p.op > 0.15;
    {
      const k = steerCurve,
        a = this.enabled ? 1 : 0,
        V = this.vlieg;
      /* vliegen heeft eigen assen: neus en gas los van elkaar */ V.x =
        a * clamp((K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + k(p.sx) + this.tx, -1, 1);
      V.neus =
        a * clamp((K.ArrowUp ? 1 : 0) - (K.ArrowDown ? 1 : 0) + k(p.sy) * (p.invVlieg ? -1 : 1) + this.ty, -1, 1);
      V.gas =
        a *
        clamp((K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0) + p.gas - p.rem + (this.tgas ? 1 : 0) - (this.tbrake ? 1 : 0), -1, 1);
    }
    const pedalY = (this.tgas ? 1 : 0) - (this.tbrake ? 1 : 0);
    if (!this.enabled) {
      x = y = 0;
      run = hb = false;
    }
    this.x = clamp(x + (this.enabled ? this.tx : 0), -1, 1);
    this.y = clamp(y + (this.enabled ? this.ty + pedalY : 0), -1, 1);
    this.run = !!run || (this.enabled && (this.trun || this.tnit));
    if (hb && !this._j) this.jump = true;
    if (!hb && !this.thb) this.jump = false;
    this._j = hb;
    this.hb = !!hb || (this.enabled && this.thb);
    this.down = !!K.KeyC || p.neer > 0.15;
    this.duik = !!(this.enabled && (K.KeyZ || PK.KeyZ));
    /* hoe hard omhoog of omlaag: met de trekkers van een controller precies zo veel als je indrukt */
    this.hoog = this.enabled ? clamp((K.Space || this.thb ? 1 : 0) + p.op - (K.KeyC ? 1 : 0) - p.neer, -1, 1) : 0;
    this.pitchKey = this.enabled && !multi ? (K.ArrowUp ? 1 : 0) - (K.ArrowDown ? 1 : 0) : 0;
    this.fire = !!(
      this.enabled &&
      (K.KeyF || PK.KeyF || (this.locked && this.mouseHeld) || this.tfire || p.vuur > 0.35)
    );
    this.aim = !!(this.enabled && (this.muisAim || this.taim || p.richt > 0.3));
  },
};
/** Lees invoer voor speler 0..3 in lokale splitscreen (toetsenbord + optioneel tot 4 gamepads). */
export function readSplitInput(idx = 0) {
  const gp = vanSpeler(idx);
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
    const q = opSplit(gp, G.splitVaart?.(idx) || 0);
    x += q.x;
    y += q.gas - q.rem;
    drift ||= q.drift;
    item ||= q.item;
    boost ||= q.boost;
    cam ||= q.cam;
  }
  return { x: clamp(x, -1, 1), y: clamp(y, -1, 1), drift, item, boost, cam };
}
/** koppelt toetsenbord, muis, controller en aanraking aan het spel op canvas cv */
export function initInput(cv) {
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
      } else vergrendel(cv);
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
    laatLos();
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
    if (!document.pointerLockElement && !input.vang) vergrendel(cv);
  });
  addEventListener('mouseup', e => {
    if (e.button === 2) zetAim(false);
    else held = input.mouseHeld = false;
  });
  /* ook niet op de knoppen: wie gas ingedrukt houdt kreeg op een tablet steeds het menu van de browser */ addEventListener(
    'contextmenu',
    e => {
      if (!e.target.closest?.('input,textarea,a[href]')) e.preventDefault();
    }
  );
  tweedeVinger(window, b => !!b.closest('#touch'));
  addEventListener('mousemove', e => {
    if (!input.enabled) return;
    if (document.pointerLockElement === cv || held) {
      mx += clamp(e.movementX, -600, 600);
      my += clamp(e.movementY, -600, 600);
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
    if (G.set?.touch === false || globalThis.NG_SWITCH) return; // de Switch heeft altijd knoppen: daar geen knoppen op het scherm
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
  const uiBlock = '#t-pad,#touch,#hud button,#keuze,#weapon-hud,#prompt,#mp-pop,#tuner,#phone,#intro,#menu,#pauze';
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
