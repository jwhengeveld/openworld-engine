// De teksten van de handelingen in de stad; zie docs/TAAL.md
import { maakTaal } from '../../../engine/kern/taal/taal.js';
import nl from './nl.js';
export const t = maakTaal('omgeving', nl, import.meta.url);
