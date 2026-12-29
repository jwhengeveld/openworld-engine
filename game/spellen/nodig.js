// Wat een spel uit een pakket van een stad vraagt (`nodig` in pack.json), en of deze stad dat heeft.
import { opsomming } from '../engine/kern/taal/taal.js';
import { t } from './taal/index.js';
const NAMEN = {
  water: W => W.vaar?.length,
  spoor: W => W.rails?.length,
  trein: W => W.treinen?.length,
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
    for (const [k, f] of Object.entries(NAMEN)) if (nodig[k] && !f(W)) mis.push(t('nodig.' + k));
  }
  if (nodig.ov && !stad.ov) mis.push(t('nodig.ov'));
  const v = stad.venster,
    km2 = v ? (v.w * v.h) / 1e6 : 0;
  if (nodig.oppervlak > km2) mis.push(t('nodig.oppervlak', { n: nodig.oppervlak }));
  for (const l of [nodig.lagen].flat()) if (l && !stad.lagen?.includes(l)) mis.push(t('nodig.laag', { l }));
  for (const k of [nodig.stad].flat()) if (k && !vol(stad[k])) mis.push(t('nodig.veld', { k }));
  return mis.length ? t('nodig.kanNiet', { stad: stad.naam, wat: opsomming(mis) }) : '';
}
