// De teksten die de spellen delen (het scherm tijdens het spelen); zie docs/TAAL.md
import { maakTaal } from '../../engine/kern/taal/taal.js';
import nl from './nl.js';
export const t = maakTaal('spellen', nl, import.meta.url);
