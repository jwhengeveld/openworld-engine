// Voortgang en geld van de speler. Blijft in deze browser, per stad.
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
export const S = sv;
G.stats = sv;
let dirty = 0;
/** bewaart de voortgang van de speler in de browseropslag */
export const save = () => {
  schrijf(KEY, JSON.stringify(sv));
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
