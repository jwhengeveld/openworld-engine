// De cabine bedienen: knoppen en hendels aanwijzen, indrukken en laten bewegen.
// Tafel, hendel en schermen zijn overgenomen en aangepast uit Ratikka van Emilia (github.com/emiliarepo/ratikka: vehicles/artic/cab.ts, dashboard.ts en vehicles/desk).
import * as T from 'three';
import { G, clamp } from '../kern/core.js';
import { input } from '../kern/input.js';
import { NAAM } from './cabinebouw.js';
export { Bak, maakBediening } from './cabinebouw.js';
export { tramTafel, eend } from './tramtafel.js';
export { WIT, GROEN, GRIJS, AMBER, INKT, tekenvel, meter } from './meters.js';

/** werklicht in de cabine: 0 of 1 */
export const cabLicht = { value: 0 };
export const ZIJ = [-1, 1];
// ================= schermen
/** wat het spel over de vertrektijd op het scherm wil hebben, zoals 'VERTREK 09:34'; leeg is de gewone kop */
export const cabPlan = { t: '' };
// ================= aanwijzen en bedienen
const straal = new T.Raycaster(),
  punt = new T.Vector2();
let actief = null,
  wijst = null,
  houdt = null,
  muisX = -1,
  muisY = -1,
  druk = null,
  camera = null,
  tip = null;
const licht = new Map();
/** stand van de rijhendel van -1 (vol remmen) tot 1 (vol rijden); blijft staan waar je hem loslaat */
export const cab = {
  hendel: 0,
  /** de noodrem op het scherm wordt ingedrukt */ nood: false,
  get houdt() {
    return houdt;
  },
  get wijst() {
    return wijst;
  },
  get aan() {
    return !!actief;
  },
};
/** zet een bediening aan (of null); f(naam) wordt aangeroepen als er een knop wordt ingedrukt */
export function gebruik(B, f) {
  if (actief === B) return;
  if (actief) {
    actief.groep.visible = false;
    wijst = houdt = null;
    licht.clear();
    verf(1);
  }
  actief = B;
  druk = f;
  cab.hendel = 0;
  if (B) B.groep.visible = true;
  else label(null);
}
const zoek = (x, y) => {
  if (!actief || !camera) return null;
  punt.set(x, y);
  straal.setFromCamera(punt, G.R.cam);
  /* niet de hulpcamera van de speler: die heeft een vierkant beeld */ straal.far = 2.6;
  actief.groep.updateMatrixWorld();
  const r = straal.intersectObjects(actief.doel, false)[0];
  return r?.object.userData.actie || null;
};
const muis = () =>
  input.locked ? [0, 0] : muisX < 0 ? null : [(muisX / innerWidth) * 2 - 1, 1 - (muisY / innerHeight) * 2];
/** laat knop n in de cabine heel even oplichten */
export function indrukken(n) {
  if (!n) return;
  licht.set(n, G.time + 0.16);
}
function neem(n) {
  houdt = n;
  if (n !== 'hendel') {
    indrukken(n);
    if (!['power', 'brake', 'emergency'].includes(n)) druk?.(n);
  }
}
function label(n) {
  tip ||= document.getElementById('cabtip');
  if (!tip) return;
  const t = (n && NAAM[n]) || '';
  if (tip.textContent !== t) tip.textContent = t;
  tip.hidden = !t;
  document.body.classList.toggle('cabwijs', !!n);
  if (t && !input.locked) {
    tip.style.left = muisX + 'px';
    tip.style.top = muisY + 'px';
  } else {
    tip.style.left = '50%';
    tip.style.top = '50%';
  }
}
function verf(dt) {
  if (!actief) return;
  for (const [n, m] of actief.knop) {
    const aan = licht.has(n) || houdt === n,
      d = aan ? 1 : wijst === n ? 0.55 : 0,
      u = m.userData;
    if (u.stand !== d) {
      u.stand = d;
      const c = m.geometry.attributes.color,
        a = c.array;
      for (let i = 0; i < a.length; i++) a[i] = u.kleur[i] * (1 + d * 0.8) + d * 0.02;
      c.needsUpdate = true;
    }
    if (n !== 'hendel' && n !== 'stuur' && actief.druk) {
      u.in = clamp((u.in || 0) + (aan ? dt : -dt) * 14, 0, 1);
      m.position.copy(actief.druk).multiplyScalar(u.in);
    }
  }
}
let klaar = false;
/** koppelt eenmalig muis en aanraking aan de knoppen en hendel */
export function initCabine() {
  if (klaar) return;
  klaar = true;
  addEventListener(
    'mousemove',
    e => {
      muisX = e.clientX;
      muisY = e.clientY;
      if (houdt === 'hendel') {
        cab.hendel = clamp(cab.hendel - e.movementY / clamp(innerHeight * 0.16, 60, 150), -1, 1);
      }
    },
    true
  );
  addEventListener(
    'pointerdown',
    e => {
      if (!actief || !input.enabled || e.button || e.target.tagName !== 'CANVAS') return;
      if (e.pointerType === 'touch') {
        const n = zoek((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
        if (n) {
          neem(n);
          if (n === 'hendel') raakY = e.clientY;
        }
        return;
      }
    },
    true
  );
  let raakY = 0;
  addEventListener(
    'pointermove',
    e => {
      if (e.pointerType === 'touch' && houdt === 'hendel') {
        cab.hendel = clamp(cab.hendel + (raakY - e.clientY) / 90, -1, 1);
        raakY = e.clientY;
      }
    },
    true
  );
  for (const n of ['pointerup', 'pointercancel'])
    addEventListener(
      n,
      e => {
        if (e.pointerType === 'touch') los();
      },
      true
    );
  addEventListener(
    'mousedown',
    e => {
      if (!actief || !input.enabled || e.button || e.target.tagName !== 'CANVAS') return;
      muisX = e.clientX;
      muisY = e.clientY;
      const p = muis(),
        n = p && zoek(...p);
      if (!n) return;
      neem(n);
      e.stopImmediatePropagation();
      e.preventDefault();
    },
    true
  );
  addEventListener('mouseup', los, true);
  addEventListener('blur', los);
}
const los = () => {
  if (houdt === 'hendel' && Math.abs(cab.hendel) < 0.09) cab.hendel = 0;
  houdt = null;
};
/** houdt de speler iets vast, dan draait het beeld niet mee */
G.cabGrijp = () => !!houdt;
/** kijkt de speler nu naar een tafel met knoppen, met de muis vast in het beeld? */
G.cabZicht = () => !!camera && input.locked;
/** elk beeld, na de camera */
export function stapCabine(dt, cam, mag = true) {
  if (!actief) return;
  camera = cam;
  /* achter het stuur: niet verder omlaag of omhoog dan een zittende bestuurder, anders kijk je langs de tafel */ if (
    mag &&
    G.pl
  )
    G.pl.pitch = clamp(G.pl.pitch, -0.85, 0.7);
  for (const [n, t] of licht) if (t < G.time) licht.delete(n);
  mag &&= input.enabled;
  if (!mag) {
    camera = null;
    houdt = null;
  }
  if (!houdt) {
    const p = mag && muis();
    wijst = p ? zoek(...p) : null;
  } else wijst = houdt;
  label(wijst);
  verf(dt);
}
