import { haak } from '../../engine/kern/haken.js';
import { t } from './taal/index.js';
// Wat klanten en de baas zeggen in Bezorgen: kort, vriendelijk en droog. Per soort gehusseld, zodat je niet steeds hetzelfde hoort.
const Z = {
  get krant() {
    return t.lijst('zin.krant');
  },
  get mis() {
    return t.lijst('zin.mis');
  },
  get iemand() {
    return t.lijst('zin.iemand');
  },
  get pak() {
    return t.lijst('zin.pak');
  },
  get breek() {
    return t.lijst('zin.breek');
  },
  get stuk() {
    return t.lijst('zin.stuk');
  },
  get heet() {
    return t.lijst('zin.heet');
  },
  get lauw() {
    return t.lijst('zin.lauw');
  },
  get koud() {
    return t.lijst('zin.koud');
  },
  get park() {
    return t.lijst('zin.park');
  },
  get scheef() {
    return t.lijst('zin.scheef');
  },
  get nat() {
    return t.lijst('zin.nat');
  },
  get hond() {
    return t.lijst('zin.hond');
  },
};
const rest = {};
haak('taal', () => Object.keys(rest).forEach(s => delete rest[s]));
/** een zin van deze soort, pas weer dezelfde als ze allemaal geweest zijn */
export function zin(s) {
  const L = rest[s]?.length ? rest[s] : (rest[s] = [...Z[s]]);
  return L.splice((Math.random() * L.length) | 0, 1)[0];
}
export const GERECHT = () => t.lijst('zin.gerecht');
export const DIENSTNAAM = {
  get krant() {
    return t('krant.krantenwijk');
  },
  get pakket() {
    return t('pakket.pakketten');
  },
  get maaltijd() {
    return t('maaltijd.maaltijden');
  },
};
