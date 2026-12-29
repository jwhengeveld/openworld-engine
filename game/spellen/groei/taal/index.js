// De teksten van het logboek; zie docs/TAAL.md
import { maakTaal, taal, getal as cijfers, geld } from '../../../engine/kern/taal/taal.js';
import nl from './nl.js';
export const t = maakTaal('groei', nl, import.meta.url);

/** een naam midden in een zin; in het Duits houden woorden hun hoofdletter */
export const klein = s => (taal() === 'de' ? s : s.toLowerCase());
/** hele getallen met duizendtallen: 1.234 (nl), 1,234 (en) */
export const getal = n => cijfers(Math.floor(n), 0, true);
/** 1,3 km, en 2 km zonder nul erachter */
export const km = m => {
  const v = Math.round(m / 100) / 10;
  return `${cijfers(v, v % 1 ? 1 : 0, true)} km`;
};
/** € 1.234 (nl), €1,234 (en) */
export const euro = n => geld(0).replace('0', () => getal(n));
