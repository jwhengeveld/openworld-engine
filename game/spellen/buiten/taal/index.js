// De teksten van buiten spelen; zie docs/TAAL.md
import { maakTaal } from '../../../engine/kern/taal/taal.js';
import nl from './nl.js';
export const t = maakTaal('buiten', nl, import.meta.url);
