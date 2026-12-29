// De keuzes die meer spellen delen, en het rekenwerk eraan voor het startscherm (start.js): bewaren, lezen en altijd een geldige waarde.
import { sleutel } from '../../engine/kern/stad.js';

// ---- keuzes die meer spellen delen
export const WIE = {
  sleutel: 'wie',
  naam: 'Speel als',
  sfeer: true,
  onthoud: false,
  std: () => document.querySelector('#s-wie [aria-pressed=true]')?.dataset.w || 'man',
  opties: [
    { w: 'man', t: 'Man' },
    { w: 'vrouw', t: 'Vrouw' },
  ],
};
export const politie = std => ({
  sleutel: 'politie',
  naam: 'Politie op straat',
  sfeer: true,
  std,
  opties: [
    { w: 'uit', t: 'Uit' },
    { w: 'aan', t: 'Aan' },
  ],
});
export const UUR = {
  sleutel: 'uur',
  naam: 'Tijd',
  sfeer: true,
  opties: [
    { w: '', t: 'Zoals het spel' },
    { w: 8, t: 'Ochtend' },
    { w: 13, t: 'Middag' },
    { w: 19.8, t: 'Avond' },
    { w: 23, t: 'Nacht' },
  ],
};
export const WEER = {
  sleutel: 'weer',
  naam: 'Weer',
  sfeer: true,
  opties: [
    { w: '', t: 'Zoals het spel' },
    { w: 'helder', t: 'Zon' },
    { w: 'wolken', t: 'Wolken' },
    { w: 'regen', t: 'Regen' },
  ],
};

export const lees = id => {
  try {
    const v = JSON.parse(localStorage.getItem(sleutel('start-' + id)));
    return v && typeof v === 'object' ? v : null;
  } catch {
    return null;
  }
};
export const bewaar = (id, v) => {
  try {
    localStorage.setItem(sleutel('start-' + id), JSON.stringify(v));
  } catch {}
};
export const lijstVan = (q, w) => (typeof q.opties === 'function' ? q.opties(w) : q.opties) || [];
const stdVan = (q, L) => {
  const s = typeof q.std === 'function' ? q.std() : q.std;
  return L.some(o => o.w === s && !o.uit) ? s : (L.find(o => !o.uit)?.w ?? '');
};
/** elke instelling een geldige waarde: een bewaarde keuze die in deze stad (of nu) niet meer kan valt terug op de gewone */
export function vul(items, keus) {
  const w = {};
  for (const q of items) {
    if (q.toon && !q.toon(w)) continue;
    const L = lijstVan(q, w),
      v = keus?.[q.sleutel];
    w[q.sleutel] = v !== undefined && L.some(o => o.w === v && !o.uit) ? v : stdVan(q, L);
  }
  return w;
}
export const schoon = w => Object.fromEntries(Object.entries(w).filter(([, v]) => v !== ''));
