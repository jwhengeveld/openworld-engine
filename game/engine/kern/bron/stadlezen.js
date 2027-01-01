// Leest een hele stad: stad.json met de losse delen uit inhoud/ erbij. Eén plek, zodat nergens een deel vergeten wordt.
import { cityPackGet } from '../cache.js';
import { laadStadInhoud } from './stadinhoud.js';

const tekst = b => JSON.parse(new TextDecoder().decode(b));

/** een stad uit een opgehaald pakket, of null als hij er niet staat */
export async function stadUitPakket(id) {
  const b = await cityPackGet(id, 'stad.json');
  return (
    b &&
    laadStadInhoud(tekst(b), async pad => {
      const d = await cityPackGet(id, pad);
      return d ? tekst(d) : null;
    })
  );
}

/** een stad van een adres (de map waar stad.json in staat), of null als hij er niet is */
export async function stadVanAdres(map, hoe = {}) {
  const haal = pad =>
      fetch(map + pad, { signal: AbortSignal.timeout?.(30000), ...hoe }).then(r => (r.ok ? r.json() : null)),
    stad = await haal('stad.json');
  return stad && laadStadInhoud(stad, haal);
}
