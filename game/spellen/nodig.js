// Wat een spel uit een pakket van een stad vraagt (`nodig` in pack.json), en of deze stad dat heeft.
const NAMEN = {
  water: ['vaarwater', W => W.vaar?.length],
  spoor: ['sporen', W => W.rails?.length],
  trein: ['een spoorlijn met treinen', W => W.treinen?.length],
};
const vol = v => (Array.isArray(v) ? v.length > 0 : !!v);

/**
 * Geeft de reden waarom een spel hier niet kan, of '' als het kan. nodig: { water, spoor, trein, ov: true, oppervlak: km²,
 * lagen: [namen uit stad.json, lagen], stad: [velden van stad.json die gevuld moeten zijn] }. `wereld` haalt world.json op als dat nodig is.
 * Een wens die deze versie niet kent telt niet mee.
 */
export async function nietHier(nodig, stad, wereld) {
  if (!nodig) return '';
  const mis = [];
  if (Object.keys(NAMEN).some(k => nodig[k])) {
    const W = (await wereld()) || {};
    for (const [k, [naam, f]] of Object.entries(NAMEN)) if (nodig[k] && !f(W)) mis.push(naam);
  }
  if (nodig.ov && !stad.ov) mis.push('bus- of tramlijnen');
  const v = stad.venster,
    km2 = v ? (v.w * v.h) / 1e6 : 0;
  if (nodig.oppervlak > km2) mis.push(`een gebied van ${nodig.oppervlak} km²`);
  for (const l of [nodig.lagen].flat()) if (l && !stad.lagen?.includes(l)) mis.push(`de laag "${l}"`);
  for (const k of [nodig.stad].flat()) if (k && !vol(stad[k])) mis.push(`"${k}" in de gegevens van de stad`);
  return mis.length ? `Kan niet in ${stad.naam}. Het spel vraagt ${mis.join(' en ')}.` : '';
}
