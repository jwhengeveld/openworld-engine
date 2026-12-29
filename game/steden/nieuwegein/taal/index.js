// De teksten van Nieuwegein; zie docs/TAAL.md
import { maakTaal } from '../../../engine/kern/taal/taal.js';
import nl from './nl.js';
export const t = maakTaal('nieuwegein', nl, import.meta.url);
