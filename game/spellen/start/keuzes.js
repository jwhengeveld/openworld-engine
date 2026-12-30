// De keuzes die meer spellen delen, en het rekenwerk eraan voor het startscherm (start.js): bewaren, lezen en altijd een geldige waarde.
import { DROOG } from '../../engine/beeld/sky.js';
import { sleutel } from '../../engine/kern/stad.js';
import { t } from '../taal/index.js';

// ---- keuzes die meer spellen delen
export const WIE = {
  sleutel: 'wie',
  get naam() {
    return t('start.wie');
  },
  sfeer: true,
  onthoud: false,
  std: () => document.querySelector('#s-wie [aria-pressed=true]')?.dataset.w || 'man',
  opties: [
    {
      w: 'man',
      get t() {
        return t('start.man');
      },
    },
    {
      w: 'vrouw',
      get t() {
        return t('start.vrouw');
      },
    },
  ],
};
export const politie = std => ({
  sleutel: 'politie',
  naam: t('start.politie'),
  sfeer: true,
  std,
  opties: [
    { w: 'uit', t: t('start.uit') },
    { w: 'aan', t: t('start.aan') },
  ],
});
export const UUR = {
  sleutel: 'uur',
  get naam() {
    return t('start.tijd');
  },
  sfeer: true,
  opties: [
    {
      w: '',
      get t() {
        return t('start.zoalsSpel');
      },
    },
    {
      w: 8,
      get t() {
        return t('start.ochtend');
      },
    },
    {
      w: 13,
      get t() {
        return t('start.middag');
      },
    },
    {
      w: 19.8,
      get t() {
        return t('start.avond');
      },
    },
    {
      w: 23,
      get t() {
        return t('start.nacht');
      },
    },
  ],
};
export const WEER = {
  sleutel: 'weer',
  get naam() {
    return t('start.weer');
  },
  sfeer: true,
  opties: [
    {
      w: '',
      get t() {
        return t('start.zoalsSpel');
      },
    },
    {
      w: 'helder',
      get t() {
        return t('start.zon');
      },
    },
    {
      w: 'wolken',
      get t() {
        return t('start.wolken');
      },
    },
    {
      w: 'regen',
      get t() {
        return t('start.regen');
      },
    },
  ].filter(o => !DROOG || o.w !== 'regen'),
};

// ---- waar je begint. De waarde is 'naam|x|z', of leeg voor de gewone plek van het spel; plekVan() maakt er weer een plek van
let gekozen = '', // de laatste keuze in deze stad, van welk spel ook
  vorige = ''; // wat er de vorige keer bij dit spel stond
try {
  gekozen = localStorage.getItem(sleutel('beginplek')) || '';
} catch {}
export const plekVan = v => {
  const [n, x, z] = typeof v === 'string' ? v.split('|') : [];
  return n && x && z && Number.isFinite(+x) && Number.isFinite(+z) ? { n, x: +x, z: +z } : null;
};
export const plekWaarde = o => `${o.n}|${Math.round(o.x * 10) / 10}|${Math.round(o.z * 10) / 10}`;
export const kiesPlek = v => {
  gekozen = v;
};
/** het startscherm van een spel gaat open: `v` is de plek van de vorige keer */
export const vorigePlek = v => {
  vorige = v || '';
};
/** een spel laat de speler de straat of wijk kiezen waar het begint: zet beginBij('voet') in `instellingen`.
 *  hoe  'voet': de speler staat er al op de stoep als start() komt; 'weg': startWeg() geeft de weg daar; 'zelf': alleen beginPlek() (allebei uit engine/wereld/net.js)
 *  o    { naam, gewoon: tekst op de knop voor de gewone plek (of een functie), toon(waarden) } */
export const beginBij = (hoe, { naam = t('start.beginnen'), gewoon = t('start.gewoon'), toon } = {}) => ({
  sleutel: 'vanaf',
  naam,
  hoe,
  toon,
  std: '',
  zoek: true,
  opties: () => [
    { w: '', t: typeof gewoon === 'function' ? gewoon() : gewoon },
    ...[...new Set([gekozen, vorige])].flatMap(w => {
      const p = plekVan(w);
      return p ? [{ w, t: p.n, kaart: { punten: [[p.x, p.z]] } }] : [];
    }),
  ],
});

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
    if (v.vanaf) localStorage.setItem(sleutel('beginplek'), v.vanaf);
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
