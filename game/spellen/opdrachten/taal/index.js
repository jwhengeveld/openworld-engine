// De teksten van de opdrachten in het vrije spel; zie docs/TAAL.md
import { maakTaal, taal } from '../../../engine/kern/taal/taal.js';
import nl from './nl.js';
export const t = maakTaal('opdrachten', nl, import.meta.url);

/** met een hoofdletter vooraan een zin */
export const hoofd = s => s[0].toUpperCase() + s.slice(1);
/** midden in een zin. In het Engels blijven namen en aanspreekvormen met een hoofdletter staan */
export const klein = s =>
  taal() === 'nl' ? s.toLowerCase() : /^(Mr|Mrs|Ms|I)\b/.test(s) ? s : s[0].toLowerCase() + s.slice(1);
/** een titel midden in een zin: in het Engels blijft het een titel met hoofdletters */
export const inZin = s => (taal() === 'en' ? s : klein(s));
