// De bronnen die OpenStreetMap aanvullen buiten Nederland: eerst wat het land zelf heeft (een landpakket, game/landen/<code>/bronnen.js), dan Overture.
// Elke bron heeft een korte tijdslimiet en mag wegvallen: dan gaat de bouw door met wat er is.
import { overture } from './overture.js';
export const OVERTURE = {
  id: 'overture',
  naam: 'Overture Maps',
  licentie: '© OpenStreetMap-bijdragers, Overture Maps Foundation (ODbL)',
};
/** een belofte met een grens op de tijd */
export const binnen = (p, ms) => {
  let klok;
  return Promise.race([p, new Promise((_, nee) => (klok = setTimeout(() => nee(Error('te traag')), ms)))]).finally(() =>
    clearTimeout(klok)
  );
};
/** wat een landpakket van de engine krijgt */
const HULP = {
  json: async adres => {
    const r = await fetch(adres, { signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw Error('antwoord ' + r.status);
    return r.json();
  },
};
const raakt = (g, [z, w, n, o]) => !g || (z < g[2] && n > g[0] && w < g[3] && o > g[1]);
/** de bronnen van het land op `adres` die dit kader raken; zonder landpakket niets */
export async function vanLand(adres, kader) {
  if (!adres) return [];
  try {
    return (await import(adres)).bronnen.filter(b => raakt(b.gebied, kader));
  } catch {
    return [];
  }
}
/** kader: [zuid, west, noord, oost]; landUrl: adres van bronnen.js van het land. Geeft { gebouwen: [lijst per bron, de beste eerst], bomen: [...], bronnen: [wat echt iets leverde] } */
export async function hulpbronnen(kader, landUrl, lijst) {
  lijst ??= [...(await vanLand(landUrl, kader)), { ...OVERTURE, soort: 'gebouwen', haal: overture }];
  const uit = await Promise.all(
    lijst.map(async b => {
      try {
        return { b, L: await binnen(b.haal(kader, HULP), 15000) };
      } catch (e) {
        console.warn(`${b.naam}: ${e?.message || e}`);
        return null;
      }
    })
  );
  const goed = uit.filter(q => q?.L?.length);
  return {
    gebouwen: goed.filter(q => q.b.soort === 'gebouwen').map(q => q.L),
    bomen: goed.filter(q => q.b.soort === 'bomen').flatMap(q => q.L),
    bronnen: goed.map(({ b }) => ({ id: b.id, naam: b.naam, licentie: b.licentie })),
  };
}
