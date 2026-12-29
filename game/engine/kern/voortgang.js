// Voortgang en geld van de speler. Blijft in deze browser. De voortgang is per stad, het geld is één portemonnee voor
// alle steden op hetzelfde adres (een ander webadres heeft zijn eigen opslag: daar kan de browser niet bij).
import { G } from './staat.js';
import { STAD } from './stad.js';
import { ui } from './melding.js';
import { schrijf } from './bewaren.js';
const KEY = STAD.id || 'nieuwegein',
  LEEG = () => ({
    found: [],
    art: [],
    euro: 0,
    jobs: 0,
    best: 0,
    best2: 0,
    km: 0,
    fiets: 0,
    haltes: 0,
    perfect: 0,
    trams: 0,
    eggs: [],
    gold: [],
    klus: {},
    speurtocht: {},
  }),
  sv = LEEG();
/** is de bewaarde stand beschadigd, dan komt de reservekopie van de vorige keer terug */ const lees = k => {
  try {
    const o = JSON.parse(localStorage.getItem(k));
    return o && typeof o === 'object' && !Array.isArray(o) ? o : null;
  } catch {
    return null;
  }
};
{
  const o = lees(KEY);
  if (o)
    try {
      localStorage.setItem(KEY + '-reserve', JSON.stringify(o));
    } catch {}
  const q = o || lees(KEY + '-reserve');
  Object.assign(sv, q || (KEY === 'nieuwegein' && lees('nieuwegein-1km')) || {});
  if (!q) sv.art = [];
  for (const k in LEEG())
    if (typeof sv[k] !== typeof LEEG()[k] || Array.isArray(sv[k]) !== Array.isArray(LEEG()[k])) sv[k] = LEEG()[k];
}
const GELD = 'opencity-geld';
{
  let g = null;
  try {
    const v = localStorage.getItem(GELD);
    if (v !== null && isFinite(+v)) g = +v;
    else {
      /* eerste keer: wat er in elke stad al verdiend was komt bij elkaar */
      g = sv.euro;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k === KEY || /-reserve$/.test(k)) continue;
        const o = lees(k);
        if (o && Array.isArray(o.found) && typeof o.euro === 'number' && isFinite(o.euro)) g += o.euro;
      }
    }
  } catch {}
  if (g !== null) sv.euro = g;
}
const bewaarGeld = () => {
  try {
    localStorage.setItem(GELD, String(sv.euro));
  } catch {}
};
export const S = sv;
G.stats = sv;
let dirty = 0;
/** bewaart de voortgang van de speler in de browseropslag */
export const save = () => {
  schrijf(KEY, JSON.stringify(sv));
  bewaarGeld();
};
/* wie het spel sluit verliest ook de laatste seconden niet; een tweede tabblad dat nog op het beginscherm staat schrijft niets */
addEventListener('pagehide', () => G.speelt?.() && save());
/** zet de voortgang terug op leeg en verwijdert de reservekopie */
export const reset = () => {
  Object.assign(sv, LEEG());
  save();
  try {
    localStorage.removeItem(KEY + '-reserve');
  } catch {}
};
/** geld erbij (of eraf) */ export const addMoney = n => {
  sv.euro += n;
  dirty = 1;
  ui.money(sv.euro, n);
};
/** af en toe vanzelf bewaren */ export const bewaarTik = dt => {
  dirty += dt;
  if (dirty > 8) {
    dirty = 0;
    save();
  }
};
/** tijd als 1:05 */ export const fmt = t => `${(t / 60) | 0}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
