// Wat meer dan één spel nodig heeft: tijd en afstand opschrijven, de sterkte van de muzieklagen, en de keuze of er politie op straat rijdt.
/** een aantal als woord, voor teksten die uit de gegevens van een stad komen */ export const telwoord = n =>
  [
    'nul',
    'een',
    'twee',
    'drie',
    'vier',
    'vijf',
    'zes',
    'zeven',
    'acht',
    'negen',
    'tien',
    'elf',
    'twaalf',
    'dertien',
    'veertien',
    'vijftien',
  ][n] || String(n);
import { G } from '../engine/kern/core.js';
import { setPolitieEnabled } from './actie/politie.js';
/** 83 → 1:23; met d erbij ook tienden */ export const klok = (t, d) => {
  const v = Math.max(0, t);
  return `${(v / 60) | 0}:${String(Math.floor(v % 60)).padStart(2, '0')}${d ? ',' + Math.floor((v * 10) % 10) : ''}`;
};
/** meters als tekst: 240 m of 1,3 km */ export const ver = d =>
  d == null ? '' : d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`;
/** straat en afstand achter elkaar */ export const plek = (st, d) =>
  [st, d > 0 ? ver(d) : ''].filter(Boolean).join(', ');
/** de drie lagen van een nummer: basis, spanning, climax (elk 0 tot 1) */ export const LAAG = (a, b = 0, c = 0) => [
  a,
  b,
  c,
];
/** v tussen a en b, als 0 tot 1 */ export const dicht = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));
/** keuze voor de la (toets I): rijdt er politie rond die je achternazit? */
export const politieKeus = () => ({
  kop: 'Politie op straat',
  opties: [
    { t: 'Aan', aan: !!G.politieEnabled, blijf: 1, f: () => setPolitieEnabled(true, true) },
    { t: 'Uit', aan: !G.politieEnabled, blijf: 1, f: () => setPolitieEnabled(false, true) },
  ],
});
