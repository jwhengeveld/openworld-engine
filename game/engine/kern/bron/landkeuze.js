// Welk land hoort bij een stad, en wat er uit het landpakket in de stad zelf terechtkomt. Zonder invoer uit het spel, ook te gebruiken in programma's.
import { streekEnLand } from './stadlijst.js';

/** de landcode in kleine letters: uit `land` in stad.json, anders uit de streek ("Utrecht, NL"). Een oude Nederlandse stad heeft geen van beide */
export function landVan(stad) {
  const code = String(
    stad?.land || streekEnLand(stad?.regio || '').land || (stad?.bron === 'osm' ? '' : 'nl')
  ).toLowerCase();
  return /^[a-z]{2}$/.test(code) ? code : '';
}
/** de id van het pakket van een land: 'nl' -> 'land-nl' */
export const landPakket = code => `land-${code}`;
/** landcijfers die ook een hulpdraad nodig heeft gaan met de stad mee; wat de stad zelf zegt gaat voor */
export function landInStad(stad, land) {
  for (const k of ['automix', 'rijdt']) if (stad[k] == null && land?.[k] != null) stad[k] = land[k];
  return stad;
}
