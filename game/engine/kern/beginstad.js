// Een spel zonder steden erin (de lichte app): onthoudt waar de speler het laatst speelde en zegt wat er moet gebeuren als de gewone stad er niet is.
// Alleen rekenwerk en één regel opslag; het keuzescherm zelf staat in spellen/scherm/kiesstad.js.
const SLEUTEL = 'opencity-begin',
  MEE = ['stad', 'plek', 'naam', 'km'];

/** het deel van het adres dat zegt welke stad of plek er speelt, als tekst om te bewaren ('' als er niets te onthouden is) */
export function beginVan(P) {
  const uit = new URLSearchParams();
  if (P.get('plek')) for (const k of MEE.slice(1)) P.get(k) && uit.set(k, P.get(k).slice(0, 80));
  else if (/^[a-z0-9-]{1,40}$/.test(P.get('stad') || '')) uit.set('stad', P.get('stad'));
  return uit.toString();
}

/**
 * De gewone stad is er niet. Wat nu? 'fout': er is om een bepaalde stad gevraagd, dat blijft een melding. { naar }: terug naar waar de speler
 * het laatst speelde. 'kiezen': het keuzescherm. `vraag` is ?stad=, `anders` of het adres iets anders vroeg (?stadUrl=, ?plek=).
 */
export function zonderStad({ vraag = '', anders = false, bewaard = '' }) {
  if (vraag || anders) return 'fout';
  const P = new URLSearchParams(bewaard || ''),
    schoon = beginVan(P);
  return schoon && schoon === P.toString() ? { naar: schoon } : 'kiezen';
}

const kast = () => {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
};
/** wat er bewaard is, of '' */
export const leesBegin = (opslag = kast()) => {
  try {
    return opslag?.getItem(SLEUTEL) || '';
  } catch {
    return '';
  }
};
/** onthoudt de stad of plek van dit adres; zonder stad of plek in het adres blijft staan wat er stond */
export function onthoudBegin(P, opslag = kast()) {
  const v = beginVan(P);
  try {
    if (v) opslag?.setItem(SLEUTEL, v);
  } catch {}
}
/** de onthouden stad is weg: vergeet haar, anders komt de speler er steeds weer op uit */
export function vergeetBegin(P, opslag = kast()) {
  try {
    if (!P || leesBegin(opslag) === beginVan(P)) opslag?.removeItem(SLEUTEL);
  } catch {}
}
