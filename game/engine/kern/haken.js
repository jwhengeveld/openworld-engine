// Haken: zo doen een stad en de spellen mee zonder dat de engine ze kent. Wie iets aanbiedt roept haak(naam, f) aan, de engine
// roept op het juiste moment roep(naam, …). Welke haken er zijn staat in docs/ENGINE.md.
const H = new Map();
/** f meldt zich aan; geeft een functie terug om weer af te melden. Met `eerst` gaat f voor wie er al was */
export function haak(naam, f, eerst = false) {
  const L = H.get(naam) || H.set(naam, []).get(naam);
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
