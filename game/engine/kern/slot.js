// De stand van het kinderslot. Dicht is gewoon: dan zijn spellen en extra's voor 18 jaar en ouder nergens te zien en draait hun code niet. Open gaat het
// alleen via de poort (scherm/poort.js), en het blijft open tot de speler het sluit of het spel afsluit: opnieuw laden telt niet als afsluiten,
// want van stad of extra's wisselen laadt het spel opnieuw. Geen invoer, zodat elk scherm en elke toets dit kan vragen.
const SLEUTEL = 'opencity-slot';
let open = false;
try {
  open = globalThis.sessionStorage?.getItem(SLEUTEL) === 'open';
} catch {}

/** zijn de dingen voor volwassenen vrij? */
export const slotOpen = () => open;
/** zet de stand en meldt hem met ng-poort */
export function zetSlot(aan) {
  open = !!aan;
  try {
    if (open) sessionStorage.setItem(SLEUTEL, 'open');
    else sessionStorage.removeItem(SLEUTEL);
  } catch {}
  meldSlot();
}
export const meldSlot = () => globalThis.dispatchEvent?.(new CustomEvent('ng-poort', { detail: open }));

/** is dit iets voor 18 jaar en ouder? Een regel uit het aanbod, een pakket op het apparaat of een spel daaruit */
export const isVolwassen = d => !!d?.volwassen || Number(d?.leeftijd?.min) >= 18;
/** mag dit nu gezien en gebruikt worden? */
export const magZien = d => open || !isVolwassen(d);
