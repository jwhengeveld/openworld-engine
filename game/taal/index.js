// De vaste teksten van index.html (data-tekst="pagina:…"). Het Nederlands staat in de pagina zelf en hoeft dus niet mee.
import { maakTaal } from '../engine/kern/taal/taal.js';
export const t = maakTaal('pagina', {}, import.meta.url);
