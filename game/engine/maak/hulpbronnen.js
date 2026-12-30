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
/** kader: [zuid, west, noord, oost]. Geeft { gebouwen: [lijst per bron, de beste eerst], bronnen: [wat echt iets leverde] } */
export async function hulpbronnen(kader, lijst = [{ ...OVERTURE, soort: 'gebouwen', haal: overture }]) {
  const uit = await Promise.all(
    lijst.map(async b => {
      try {
        return { b, L: await binnen(b.haal(kader), 15000) };
      } catch (e) {
        console.warn(`${b.naam}: ${e?.message || e}`);
        return null;
      }
    })
  );
  const goed = uit.filter(q => q?.L?.length);
  return {
    gebouwen: goed.filter(q => q.b.soort === 'gebouwen').map(q => q.L),
    bronnen: goed.map(({ b }) => ({ id: b.id, naam: b.naam, licentie: b.licentie })),
  };
}
