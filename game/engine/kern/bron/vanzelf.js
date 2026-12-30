// Pakketten vanzelf bijwerken: landen, steden, spellen en uitbreidingen die op dit apparaat staan. Eens per uur kijkt het spel bij elke bron of er een
// nieuwe versie is. Die wordt opgehaald en doet mee vanaf de volgende start (installCityPack met `straks`). Werkt op elk platform gelijk.
//
// Code van iemand die niet in het goedgekeurde aanbod staat gaat nooit vanzelf mee: dan melden we alleen dat er iets nieuws is.
import { leesAdres } from './adres.js';

const SLEUTEL = 'opencity-vanzelf',
  UUR = 3600e3,
  /** op een krappe verbinding (mobiel, databesparing) alleen kleine pakketten */
  KLEIN = 5e6;

/** staat precies dit pakket, van dit adres, in het aanbod? */
export const isGoed = (m, aanbod) =>
  aanbod.some(q => q.id === m.id && leesAdres(q.pakket).some(basis => basis + 'pack.json' === m.updateUrl));
/** alle regels van het aanbod achter elkaar */
export const alleRegels = a => ['landen', 'steden', 'spellen', 'uitbreidingen'].flatMap(k => a?.[k] || []);
/** mag dit pakket zonder vragen bijgewerkt worden? */
export const magVanzelf = (m, aanbod, zuinig = false) =>
  (!m.stempel || isGoed(m, aanbod)) && !(zuinig && (m.bytes || 0) > KLEIN);

/** is het tijd om weer te kijken? Zo ja, dan telt de klok vanaf nu */
export function aanDeBeurt(opslag = globalThis.localStorage, nu = Date.now()) {
  try {
    const t = +opslag.getItem(SLEUTEL) || 0;
    if (nu >= t && nu - t < UUR) return false;
    opslag.setItem(SLEUTEL, String(nu));
  } catch {}
  return true;
}
/** zit de speler op een verbinding waar we zuinig mee moeten zijn? */
export const isZuinig = (v = globalThis.navigator?.connection) => !!(v?.saveData || v?.type === 'cellular');

/**
 * Kijkt alle pakketten na. `check(m)` geeft { nieuw, versie }, `haal(m)` zet de nieuwe versie klaar, `straks` is wat er al klaarstaat.
 * Geeft { klaar: [{ id, naam, versie }], wacht: [{ id, naam, versie }] }: `wacht` is nieuw maar vraagt een klik. Eén pakket dat niet lukt houdt de rest niet tegen.
 */
export async function werkPakkettenBij({ pakketten, aanbod, straks = [], zuinig = false, check, haal }) {
  const uit = { klaar: [], wacht: [] },
    al = new Map(straks.map(s => [s.id, s.versie]));
  for (const m of pakketten) {
    const u = await check(m);
    if (!u?.nieuw || al.get(m.id) === u.versie) continue;
    const d = { id: m.id, naam: m.naam, versie: u.versie };
    if (!magVanzelf(m, aanbod, zuinig)) uit.wacht.push(d);
    else
      try {
        await haal(m);
        uit.klaar.push(d);
      } catch (e) {
        console.warn('[bijwerken]', m.id, e?.message || e);
      }
  }
  return uit;
}
