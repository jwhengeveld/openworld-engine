// Schrijven in de opslag van de browser zonder dat het spel eronder lijdt: vol of geweigerd geeft één melding, geen fout.
import { G } from './staat.js';
import { ui } from './melding.js';

let gemeld = false;
/** bewaart tekst t onder naam k; false als het niet lukt (dan speelt het spel gewoon door en hoort de speler het één keer) */
export function schrijf(k, t) {
  try {
    localStorage.setItem(k, t);
    return true;
  } catch {
    if (!gemeld && G.speelt?.()) {
      gemeld = true;
      ui.toast('Bewaren lukt hier niet. Je kunt gewoon spelen, maar je voortgang blijft niet staan', 'bewaren');
    }
    return false;
  }
}
/** de bewaarde tekst onder naam k, of null */
export function lees(k) {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
/** een bewaard voorwerp onder naam k; null als het er niet is of beschadigd is */
export function leesObject(k) {
  try {
    const o = JSON.parse(lees(k));
    return o && typeof o === 'object' && !Array.isArray(o) ? o : null;
  } catch {
    return null;
  }
}
export function wis(k) {
  try {
    localStorage.removeItem(k);
  } catch {}
}
/** vlak voor opnieuw laden, als de opslag net vervangen is: wat nu nog in het geheugen zit mag er niet meer overheen */
export function opSlot() {
  try {
    const P = Object.getPrototypeOf(localStorage);
    P.setItem = P.removeItem = P.clear = () => {};
  } catch {}
}

let gevraagd = false;
/** vraagt de browser de opslag niet zomaar op te ruimen. Firefox laat de speler dan iets kiezen: daar alleen na een klik op Bewaren */
export async function houdVast(klik = false) {
  if (gevraagd || (!klik && /firefox/i.test(navigator.userAgent))) return;
  gevraagd = true;
  try {
    const s = navigator.storage;
    if (s?.persist && !(await s.persisted())) await s.persist();
  } catch {}
}
