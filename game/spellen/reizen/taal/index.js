// De teksten van het meerijden met bus en tram; zie docs/TAAL.md
import { maakTaal } from '../../../engine/kern/taal/taal.js';
import nl from './nl.js';
export const t = maakTaal('reizen', nl, import.meta.url);
