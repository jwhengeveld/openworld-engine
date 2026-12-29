// De teksten van het voorbeeldspel; zie docs/TAAL.md
import { maakTaal } from '../../../engine/kern/taal/taal.js';
import nl from './nl.js';
export const t = maakTaal('voorbeeld', nl, import.meta.url);
