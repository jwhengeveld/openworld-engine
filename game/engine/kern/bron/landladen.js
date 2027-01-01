// Haalt het land van een stad op: uit het spel zelf (landen/<code>/), of uit een toegevoegd landpakket.
// Dit draait voordat het land bekend is: haal hier nooit ../land.js binnen (ook niet via een ander bestand), anders krijgt elke stad een neutraal land.
import { landInStad, landPakket, landVan } from './landkeuze.js';
import { laadCode, pakketAdres, pakketBytes, pakketLijst, pakketMeta } from './pakket.js';
import { cityPackPut } from '../cache.js';
import { inhoudFout } from './nakijken.js';
import { haalAanbod } from './aanbod.js';

const WORTEL = new URL('../../../', import.meta.url).href;
let lijst = null;
const json = p => fetch(WORTEL + p).then(r => (r.ok ? r.json() : {}));
/** de landen die bij het spel zitten. De lichte app (steden.json, "licht") heeft geen land in zich: dat haalt de speler op */
export const landenHier = () =>
  (lijst ||= json('steden/steden.json')
    .then(s => (s.licht ? {} : json('landen/landen.json')))
    .then(l => l.landen || [])
    .catch(() => []));

/** alle landen die hier klaarstaan, als codes: bij het spel en toegevoegd */
export async function landenKlaar() {
  const er = (await pakketLijst().catch(() => [])).filter(m => m.soort === 'land').map(m => m.id.slice(5));
  return [...new Set([...(await landenHier()), ...er])];
}

/** staat het land hier nog niet maar wel in het aanbod, dan haalt dit het op. Een landpakket is klein; lukt het niet, dan gaat het spel zonder verder */
export async function haalLandErbij(code) {
  if (!code || (await landenKlaar()).includes(code)) return;
  const q = (await haalAanbod()).landen.find(l => l.id === landPakket(code));
  if (q) await (await import('../updates.js')).installCityPack(q.pakket);
}

/** het adres van een bestand van een land, om in te voeren: het toegevoegde pakket gaat voor wat er bij het spel zit. Null als het land er niet is */
export async function landAdres(code, bestand = 'land.js') {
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

/** een adres voor een bestand van een land. De modellen (modellen/….glb) komen pas hier binnen, bij het eerste gebruik, en blijven daarna op het apparaat */
export async function landBestand(code, pad) {
  const c = (code || '').toLowerCase();
  if (!c || !pad) return null;
  const id = landPakket(c);
  const meta = await pakketMeta(id).catch(() => null);
  if (meta) {
    const later = meta.later?.find(b => b.pad === pad);
    if (later && !(await pakketBytes(id, pad))) {
      const { haalBestand } = await import('./ophalen.js');
      await cityPackPut(id, pad, await haalBestand(meta.bases, later, inhoudFout));
    }
    const u = await pakketAdres(id, pad).catch(() => null);
    if (u) return u;
  }
  return (await landenHier()).includes(c) ? `${WORTEL}landen/${c}/${pad}` : null;
}

/** het land van deze stad, of niets; cijfers die ook de hulpdraden nodig hebben komen in `stad` zelf te staan */
export async function laadLand(stad) {
  const code = landVan(stad);
  await haalLandErbij(code).catch(e => console.warn('[land]', e?.message || e));
  const adres = code && (await landAdres(code));
  if (!adres) return null;
  const land = (await import(adres)).default;
  landInStad(stad, land);
  return land;
}
