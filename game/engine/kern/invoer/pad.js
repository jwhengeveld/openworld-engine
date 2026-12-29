// De controllers die nu vastzitten: wie is er, wat wordt er ingedrukt, welke gebruikte de speler het laatst en wie speelt met welke.
// Werkt zonder de rest van de engine, zodat ook het laadscherm en het scherm om iets toe te voegen met een controller te bedienen zijn.
import { herken, leesPad, opschriftSoort } from './padtabel.js';
import { radialDeadzone } from './gevoelig.js';

const OPSLAG = 'opencity-pad';
/** wat de speler zelf kan instellen, per soort controller */
export const STEL0 = { dz: 0.12, gev: 1, kijk: 1, inv: false, invVlieg: false, tril: 1 };
let bewaard = {};
try {
  bewaard = JSON.parse(localStorage.getItem(OPSLAG) || '{}') || {};
} catch {}
/** instellingen van deze soort ('switch', 'xbox', 'ps', 'conL', 'conR'); eigen = knoppen die de speler ruilde, per manier van bewegen */
export const stelVan = soort => ({ ...STEL0, ...bewaard[soort] });
export function zetStel(soort, wat) {
  bewaard[soort] = { ...bewaard[soort], ...wat };
  schrijf();
}
export function wisStel(soort) {
  delete bewaard[soort];
  schrijf();
}
/** telt op bij elke verandering, zodat een afgeleide indeling weet dat hij verouderd is */
export let stelNr = 0;
function schrijf() {
  stelNr++;
  try {
    localStorage.setItem(OPSLAG, JSON.stringify(bewaard));
  } catch {}
}

const P = new Map(); // index van de browser -> controller
let laatst = null,
  gelezen = -1;
const luister = [];
/** f(wat, pad): 'erbij', 'weg' (met .wasActief), 'druk' (eerste knop na rust) of 'soort' (toetsen, controller of aanraken) */
export const bijPad = f => void luister.push(f);
const meld = (wat, p) => luister.forEach(f => f(wat, p));

/** leest alle controllers, hooguit één keer per beeld. Knoppen die een menu al gebruikte (slik) tellen pas weer na loslaten */
export function lees(nu = performance.now()) {
  if (nu - gelezen < 3 && nu >= gelezen) return P;
  gelezen = nu;
  let L = [];
  try {
    L = navigator.getGamepads?.() || [];
  } catch {} // geweigerd binnen een vreemde pagina
  const er = new Set();
  for (const g of L) {
    if (!g?.connected || g.buttons.length < 4) continue;
    er.add(g.index);
    let p = P.get(g.index);
    if (!p || p.id !== g.id) {
      const h = herken(g.id, g.mapping, g.buttons.length, g.axes.length);
      p = {
        nr: g.index,
        id: g.id,
        ...h,
        op: opschriftSoort(h.soort, h.los),
        k: {},
        lx: 0,
        ly: 0,
        rx: 0,
        ry: 0,
        slik: new Set(),
        t: 0,
      };
      P.set(g.index, p);
      p.g = g;
      Object.assign(p, leesPad(g, p.tabel));
      for (const q in p.k) p.slik.add(q); // wat al ingedrukt was toen hij erbij kwam, telt niet
      meld('erbij', p);
      continue;
    }
    p.g = g;
    const rust = !Object.values(p.k).some(v => v > 0.4);
    Object.assign(p, leesPad(g, p.tabel));
    for (const q of p.slik) if (!(p.k[q] > 0.25)) p.slik.delete(q);
    const druk = Object.values(p.k).some(v => v > 0.4);
    if (druk || Math.hypot(p.lx, p.ly) > 0.45 || Math.hypot(p.rx, p.ry) > 0.45) {
      p.t = nu;
      if (laatst !== p) laatst = p;
      zetApparaat('pad');
      if (druk && rust) meld('druk', p);
    }
  }
  for (const [i, p] of P)
    if (!er.has(i)) {
      P.delete(i);
      p.wasActief = laatst === p && apparaat === 'pad';
      if (laatst === p) laatst = null;
      speler.forEach((q, n) => q === p && (speler[n] = null));
      meld('weg', p);
    }
  return P;
}
/** de controller die het laatst is aangeraakt, of de eerste die er is */
export function actief() {
  lees();
  return laatst || P.values().next().value || null;
}
export const alle = () => [...lees().values()];
/** de waarde (0..1) van knop `plek`, zonder wat een menu nog vasthoudt */
export const waarde = (p, plek) => (p.slik.has(plek) ? 0 : p.k[plek] || 0);
/** beide sticks met de dode zone van de speler eraf, voor een scherm dat er zelf iets mee doet */
export const sticks = p => {
  const dz = Math.max(0.15, stelVan(p.op).dz);
  return { l: radialDeadzone(p.lx, p.ly, dz), r: radialDeadzone(p.rx, p.ry, dz) };
};
/** alles wat nu ingedrukt is telt niet meer mee tot het is losgelaten */
export function slik(p = null) {
  for (const q of p ? [p] : P.values()) for (const k in q.k) if (q.k[k] > 0.1) q.slik.add(k);
}

/** van wie is de controller nu? vol: een menu ligt open en het spel krijgt niets; half: een paneel naast het spel heeft het kruisje, en als
 *  er iets is aangewezen (aan) ook bevestigen en terug. focus.js zet het, acties.js houdt zich eraan */
export const menuStand = { vol: false, half: false, aan: false };

// ---- waar speelt de speler nu mee?
/** 'toets', 'pad' of 'raak' */
export let apparaat = 'toets';
export function zetApparaat(s) {
  if (s === apparaat) return;
  apparaat = s;
  document.body?.classList.toggle('pad', s === 'pad');
  meld('soort', laatst);
}
let muis = 0;
export function begin() {
  if (begin.klaar) return;
  begin.klaar = true;
  addEventListener(
    'keydown',
    e => e.isTrusted && /^(Key|Arrow|Digit|Space|Enter|Tab|Shift|Escape)/.test(e.code) && zetApparaat('toets'),
    true
  );
  addEventListener('pointerdown', e => e.isTrusted && zetApparaat(e.pointerType === 'touch' ? 'raak' : 'toets'), true);
  addEventListener(
    'mousemove',
    e => {
      if (apparaat !== 'pad' || !e.isTrusted) return;
      muis = muis * 0.9 + Math.hypot(e.movementX, e.movementY);
      if (muis > 60) {
        muis = 0;
        zetApparaat('toets');
      }
    },
    { passive: true }
  );
  addEventListener('gamepadconnected', () => lees(performance.now() + 4));
  addEventListener('gamepaddisconnected', () => lees(performance.now() + 4));
  /* terug uit een ander venster: wat daar ingedrukt was, telt hier niet */
  const weer = () => {
    lees(performance.now() + 4);
    slik();
  };
  addEventListener('focus', weer);
  document.addEventListener('visibilitychange', () => document.hidden || weer());
}

// ---- samen op één scherm: speler n heeft controller speler[n]
export const speler = [];
let mee = 1;
/** verdeelt de controllers over n spelers: wie er al een had houdt hem, de rest op volgorde */
export function verdeel(n) {
  mee = n;
  for (let i = 0; i < speler.length; i++) if (i >= n || !P.has(speler[i]?.nr)) speler[i] = null;
  speler.length = n;
  for (const p of alle()) {
    if (p.eruit || speler.includes(p)) continue;
    const i = [...speler].findIndex(q => !q);
    if (i < 0) break;
    speler[i] = p;
  }
}
/** de controller van speler i, of null */
export function vanSpeler(i) {
  lees();
  if (mee <= i || speler.length <= i) verdeel(i + 1);
  else if (!speler[i] && P.size > speler.filter(Boolean).length) verdeel(mee);
  return speler[i] || null;
}
/**
 * L en R samen vasthouden (bij een losse Joy-Con SL en SR): deze controller stapt in of uit.
 * Geeft { p, speler, uit } als er iets veranderde, { p, vol: true } als alle plaatsen bezet zijn.
 */
export function instappen(n, dt) {
  if (mee !== n) verdeel(n);
  for (const p of alle()) {
    if (!(p.k.L > 0.5 && p.k.R > 0.5)) {
      p.houd = 0;
      continue;
    }
    if (p.houd < 0) continue;
    if ((p.houd = (p.houd || 0) + dt) < 0.9) continue;
    p.houd = -1;
    const i = speler.indexOf(p);
    if (i >= 0) {
      speler[i] = null;
      p.eruit = true;
      return { p, speler: i, uit: true };
    }
    p.eruit = false;
    const vrij = [...speler].findIndex(q => !q);
    if (vrij < 0) return { p, vol: true };
    speler[vrij] = p;
    return { p, speler: vrij };
  }
  return null;
}
