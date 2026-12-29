// De teksten van de stad zonder regels; zie docs/TAAL.md
import { maakTaal } from '../../../engine/kern/taal/taal.js';
import nl from './nl.js';
export const t = maakTaal('gta', nl, import.meta.url);
