// Taxi, vuurwerk, drift, garage en de nieuwsbalk; zie docs/TAAL.md
import { maakTaal } from '../../../engine/kern/taal/taal.js';
import nl from './nl.js';
export const t = maakTaal('extra', nl, import.meta.url);
