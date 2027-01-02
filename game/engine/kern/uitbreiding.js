// Wat een uitbreiding kan veranderen, in elk spel en elke stad: hoe mensen eruitzien en welke wagens rijden en geparkeerd staan. Niet meer dan
// dat: hiermee zijn geen wapens of spellen toe te voegen. Aanmelden gebeurt tijdens het laden, vóór de stad gebouwd wordt.
import { haak } from './haken.js';

/**
 * f(uiterlijk, mens) wordt één keer per figuur gevraagd. `uiterlijk` is { maat: 1, op: [] }: maal `maat` om iemand groter of kleiner te maken
 * (0.3 tot 1.6), en zet in `op` wat hij draagt: { geo, bot: 'hoofd' | 'rug' | 'bekken', plek: [x, y, z] }. `geo` is een vorm met hoekpuntkleuren
 * (GB), één keer gemaakt. `mens` is { rol, kind, vrouw, speler }.
 */
export const mensen = f => haak('mens', (u, m) => void f(u, m));
/**
 * f(kans, wagen) geeft de nieuwe kans waarmee een wagen rijdt en geparkeerd staat; 0 is nooit. `wagen` is { id, klasse, sport, groot }, met
 * klasse 'hatch', 'estate', 'suv', 'van', 'motor' of 'big'. Wagens die een spel zelf neerzet (politie, rijles) blijven zoals het spel wil.
 */
export const verkeer = f => haak('wagen', f);
