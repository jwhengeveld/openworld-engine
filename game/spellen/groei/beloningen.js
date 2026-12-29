// Wat je vrijspeelt: lak voor je auto, een kleur fiets, kleren, een andere bel en toeter, en een naambordje.
// { id, bij: niveau, of prest: id van een prestatie }. Kleuren zijn licht (lineair), zoals de lak in het spel.
import { t } from './taal/index.js';

const soort = id => ({
  id,
  get naam() {
    return t(`loonsoort.${id}.naam`);
  },
  get uitleg() {
    return t(`loonsoort.${id}.uitleg`);
  },
});
export const SOORTEN = ['lak', 'fiets', 'kleding', 'bel', 'toeter', 'titel'].map(soort);
const std = { id: 'standaard', bij: 1 };
const LIJST = {
  lak: [
    std,
    { id: 'tompouce', bij: 2, kleur: [0.82, 0.2, 0.34] },
    { id: 'boter', bij: 4, kleur: [0.95, 0.66, 0.02] },
    { id: 'drop', bij: 6, kleur: [0.015, 0.015, 0.018] },
    { id: 'polder', bij: 9, kleur: [0.03, 0.22, 0.55] },
    { id: 'dijk', bij: 13, kleur: [0.04, 0.26, 0.1] },
    { id: 'sinaas', bij: 18, kleur: [0.95, 0.27, 0.01] },
    { id: 'goud', bij: 25, kleur: [0.72, 0.46, 0.08] },
    { id: 'deuk', prest: 'sloop', kleur: [0.16, 0.17, 0.18] },
    { id: 'brandweerrood', prest: 'brand-eerste', kleur: [0.6, 0.01, 0.015] },
  ],
  fiets: [
    std,
    { id: 'tomaat', bij: 3, kleur: [0.62, 0.025, 0.015] },
    { id: 'mint', bij: 5, kleur: [0.22, 0.72, 0.5] },
    { id: 'oranje', bij: 8, kleur: [0.95, 0.24, 0.01] },
    { id: 'hemel', bij: 12, kleur: [0.2, 0.5, 0.85] },
    { id: 'roze', prest: 'eend-een', kleur: [0.85, 0.3, 0.5] },
  ],
  kleding: [
    std,
    { id: 'regenjas', bij: 3, t1: [0.82, 0.55, 0.01], t2: [0.02, 0.03, 0.07] },
    { id: 'boswachter', bij: 7, t1: [0.05, 0.11, 0.025], t2: [0.1, 0.06, 0.025] },
    { id: 'nacht', bij: 11, t1: [0.008, 0.02, 0.09], t2: [0.012, 0.012, 0.02] },
    { id: 'feest', bij: 15, t1: [0.95, 0.22, 0.005], t2: [0.75, 0.75, 0.75] },
    { id: 'burgemeester', bij: 20, t1: [0.035, 0.037, 0.042], t2: [0.025, 0.027, 0.032] },
    { id: 'fluor', prest: 'opdracht-veel', t1: [0.62, 0.85, 0.01], t2: [0.02, 0.025, 0.05] },
  ],
  bel: [
    std,
    { id: 'piep', bij: 5, geluid: 'piep' },
    { id: 'gong', bij: 10, geluid: 'gong' },
    { id: 'kwak', prest: 'eend-veel', geluid: 'kwak' },
  ],
  toeter: [
    std,
    { id: 'piep', bij: 4, geluid: 'piep' },
    { id: 'gong', bij: 14, geluid: 'gong' },
    { id: 'gak', prest: 'gans', geluid: 'gak' },
    { id: 'kwak', prest: 'eend-veel', geluid: 'kwak' },
  ],
  titel: [
    std,
    { id: 'buur', bij: 3 },
    { id: 'stoep', bij: 5 },
    { id: 'rotonde', bij: 8 },
    { id: 'wijk', bij: 12 },
    { id: 'gids', bij: 16 },
    { id: 'ereburger', bij: 25 },
    { id: 'bord', bij: 30 },
    { id: 'kwak', prest: 'eend-veel' },
    { id: 'nacht', prest: 'nachtbraker' },
    { id: 'tijd', prest: 'ov-optijd' },
    { id: 'blus', prest: 'brand-perfect' },
  ],
};
/** per soort alles wat er is, met de naam uit taal/ bij loon.<soort>.<id> */
export const BELONINGEN = Object.fromEntries(
  Object.entries(LIJST).map(([soort, L]) => [
    soort,
    L.map(b => ({
      ...b,
      get naam() {
        return t(`loon.${soort}.${b.id}`);
      },
    })),
  ])
);
