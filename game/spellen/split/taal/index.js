// De teksten van samen op één scherm; zie docs/TAAL.md
import { maakTaal } from '../../../engine/kern/taal/taal.js';
import nl from './nl.js';
export const t = maakTaal('split', nl, import.meta.url);
