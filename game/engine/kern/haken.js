// Haken: zo doen een stad en de spellen mee zonder dat de engine ze kent. Wie iets aanbiedt roept haak(naam, f) aan, de engine
// roept op het juiste moment roep(naam, …). Welke haken er zijn staat in docs/ENGINE.md.
const H = new Map();
let wacht = null; // zolang er code uit een pakket van buiten loopt: wie haar fouten krijgt
/**
 * Draait f terwijl elke haak die zich meldt wordt ingepakt: een fout daarin gaat naar `meld` en houdt het spel niet tegen.
 * Voor code uit een stadspakket van een ander; de eigen steden merken er niets van.
 */
export function bewaakt(f, meld) {
  const g = function (...a) {
    const oud = wacht;
    wacht = meld;
    try {
      const v = f.apply(this, a);
      return typeof v?.then === 'function' ? v.then(null, e => void meld(e)) : v;
    } catch (e) {
      meld(e);
    } finally {
      wacht = oud;
    }
  };
  return g;
}
/** zet de bewaking aan (meld) of uit (null) voor alles wat zich vanaf nu aanmeldt, zoals tijdens het laden van modules */
export const bewaak = meld => void (wacht = meld);
/** f meldt zich aan; geeft een functie terug om weer af te melden. Met `eerst` gaat f voor wie er al was */
export function haak(naam, f, eerst = false) {
  const L = H.get(naam) || H.set(naam, []).get(naam);
  if (wacht) f = bewaakt(f, wacht);
  if (eerst) L.unshift(f);
  else L.push(f);
  return () => {
    const i = L.indexOf(f);
    if (i >= 0) L.splice(i, 1);
  };
}
const stuk = new WeakSet();
/** iedereen langs, op volgorde van aanmelden; een haak die faalt houdt de andere niet tegen en zijn fout komt één keer in de console */
export function roep(naam, ...a) {
  const L = H.get(naam);
  if (L)
    for (const f of L)
      try {
        f(...a);
      } catch (e) {
        if (!stuk.has(f)) {
          stuk.add(f);
          console.error('haak ' + naam, e);
        }
      }
}
/**
 * Geeft een waarde door langs iedereen: elke haak krijgt wat de vorige ervan maakte en mag iets anders teruggeven. Niets teruggeven (of een fout)
 * laat de waarde zoals ze was. Voor wat een uitbreiding aanpast, op volgorde van aanmelden.
 */
export function vouw(naam, waarde, ...a) {
  for (const f of H.get(naam) || [])
    try {
      const v = f(waarde, ...a);
      if (v !== undefined) waarde = v;
    } catch (e) {
      if (!stuk.has(f)) {
        stuk.add(f);
        console.error('haak ' + naam, e);
      }
    }
  return waarde;
}
/** is er iemand die bij deze haak meedoet? */
export const heeftHaak = naam => !!H.get(naam)?.length;
/** hetzelfde, maar elk wacht op de vorige: voor het bouwen tijdens het laden */
export async function roepAf(naam, ...a) {
  for (const f of H.get(naam) || []) await f(...a);
}
/** het eerste antwoord dat iets is */
export function eerste(naam, ...a) {
  const L = H.get(naam);
  if (L)
    for (const f of L) {
      const v = f(...a);
      if (v) return v;
    }
  return null;
}
