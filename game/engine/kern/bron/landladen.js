// Haalt het land van een stad op: uit het spel zelf (landen/<code>/), of uit een toegevoegd landpakket.
import { landInStad, landPakket, landVan } from './landkeuze.js';
import { laadCode, pakketMeta } from './pakket.js';

const WORTEL = new URL('../../../', import.meta.url).href;
let lijst = null;
/** de landen die bij het spel zitten */
export const landenHier = () =>
  (lijst ||= fetch(WORTEL + 'landen/landen.json')
    .then(r => (r.ok ? r.json() : { landen: [] }))
    .then(j => j.landen)
    .catch(() => []));

/** het adres van een bestand van een land, om in te voeren: het toegevoegde pakket gaat voor wat er bij het spel zit. Null als het land er niet is */
async function landAdres(code, bestand = 'land.js') {
  const id = landPakket(code);
  if (await pakketMeta(id).catch(() => null)) {
    try {
      const K = await laadCode(id, () => 'export {};'),
        a = K?.adres?.(bestand);
      if (a) return a;
    } catch (e) {
      console.error(`landpakket ${id}:`, e); // dan het land dat bij het spel zit
    }
  }
  return (await landenHier()).includes(code) ? `${WORTEL}landen/${code}/${bestand}` : null;
}

/** het land van deze stad, of niets; cijfers die ook de hulpdraden nodig hebben komen in `stad` zelf te staan */
export async function laadLand(stad) {
  const code = landVan(stad),
    adres = code && (await landAdres(code));
  if (!adres) return null;
  const land = (await import(adres)).default;
  landInStad(stad, land);
  return land;
}
