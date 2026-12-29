// De teksten van de engine zelf in de taal van de speler; zie docs/TAAL.md
import { maakTaal } from '../kern/taal/taal.js';
import nl from './nl.js';
export const t = maakTaal('engine', nl, import.meta.url);
