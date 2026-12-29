// De humor van de stad: leesteksten, geheimen, nieuws en wat voorbijgangers over je zeggen; zie docs/TAAL.md
import { maakTaal } from '../../../engine/kern/taal/taal.js';
import nl from './nl.js';
export const t = maakTaal('grap', nl, import.meta.url);
