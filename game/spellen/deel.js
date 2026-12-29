// Wat meer dan één spel nodig heeft: tijd en afstand opschrijven, de sterkte van de muzieklagen, en de keuze of er politie op straat rijdt.
/** een aantal als woord, voor teksten die uit de gegevens van een stad komen */ export const telwoord = n =>
  tekst2.lijst('deel.getallen')[n] || String(n);
import { G } from '../engine/kern/core.js';
import { IN_APP } from '../engine/kern/cache.js';
import { ENGINE_INFO } from '../engine/kern/updates.js';
import { STAD, STAD_ID } from '../engine/kern/stad.js';
import { komma, getal } from '../engine/kern/taal/taal.js';
import { setPolitieEnabled } from './actie/politie.js';
import { t as tekst2 } from './taal/index.js';
/** 83 → 1:23; met d erbij ook tienden */ export const klok = (t, d) => {
  const v = Math.max(0, t);
  return `${(v / 60) | 0}:${String(Math.floor(v % 60)).padStart(2, '0')}${d ? komma() + Math.floor((v * 10) % 10) : ''}`;
};
/** meters als tekst: 240 m of 1,3 km */ export const ver = d =>
  d == null ? '' : d < 1000 ? `${Math.round(d / 10) * 10} m` : `${getal(d / 1000, 1)} km`;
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
  kop: tekst2('start.politie'),
  opties: [
    { t: tekst2('start.aan'), aan: !!G.politieEnabled, blijf: 1, f: () => setPolitieEnabled(true, true) },
    { t: tekst2('start.uit'), aan: !G.politieEnabled, blijf: 1, f: () => setPolitieEnabled(false, true) },
  ],
});
/** een link naar dit spel in deze stad. In een app geldt het openbare adres (zoals bij de uitnodiging voor samen spelen).
    Wat achter # staat gaat nooit naar een server */
export function spelLink(spel, na) {
  const u = new URL((IN_APP && (STAD.adres || ENGINE_INFO.adres)) || location.href);
  u.search = '';
  u.hash = na;
  if (!(IN_APP && STAD.adres)) u.searchParams.set('stad', STAD_ID);
  u.searchParams.set('mode', spel);
  return u.href;
}
/** delen met het venster van het apparaat, en anders kopiëren. Geeft 'gedeeld', 'gekopieerd', 'gestopt' of '' (lukte niet) */
export async function deelLink(url, tekst) {
  if (navigator.share)
    try {
      await navigator.share({ text: tekst, url });
      return 'gedeeld';
    } catch (e) {
      if (e?.name === 'AbortError') return 'gestopt';
    }
  try {
    await navigator.clipboard.writeText(url);
    return 'gekopieerd';
  } catch {
    return '';
  }
}
