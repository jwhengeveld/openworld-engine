// Uitstappen in een andere stad: staat die al klaar dan laden we die, anders maakt de browser hem zelf rond het station. Tijdens de rit bouwen we hem alvast.
import { G } from '../../engine/kern/core.js';
import { STAD_ID } from '../../engine/kern/stad.js';
import { ui } from '../../engine/kern/melding.js';
import { vanRd } from '../../engine/maak/bronnen.js';
import { bouwStil, leesPlek } from '../../engine/maak/live.js';
import { t } from './taal/index.js';

const SLEUTEL = 'trein-aankomst';
/** een stad kan overal waar een station ligt */
export const kanNaar = s => !!s;
const adres = s => {
  const [la, lo] = vanRd(s.x, s.y);
  return { plek: `${la.toFixed(4)},${lo.toFixed(4)}`, km: '1', naam: s.n };
};
let steden = null;
/** ligt het station in een stad die al klaar is? */
async function vaste(s) {
  steden ||= (async () => {
    const uit = [],
      j = await fetch('steden/steden.json').then(r => r.json());
    for (const q of j.steden || []) {
      if (q.proef || !/^[a-z0-9-]+$/.test(q.id)) continue;
      const S = await fetch(`steden/${q.id}/stad.json`).then(r => r.json()).catch(() => null); // prettier-ignore
      if (S?.rd && S.venster) uit.push({ id: q.id, rd: S.rd, v: S.venster });
    }
    return uit;
  })().catch(() => []);
  return (await steden).find(({ rd, v }) => {
    const x = s.x - rd[0],
      z = rd[1] - s.y;
    return x > v.x + 60 && x < v.x + v.w - 60 && z > v.z + 60 && z < v.z + v.h - 60;
  });
}
/** bouwt de stad van aankomst alvast in een hulpdraad; op een telefoon niet, die heeft zijn kracht nodig voor de rit */
let bezig = '';
export async function vooruit(s) {
  if (G.q?.simpel || bezig === s.c || (await vaste(s))) return;
  bezig = s.c;
  bouwStil(leesPlek(new URLSearchParams(adres(s)))).catch(() => {});
}
export async function gaNaar(s, van) {
  ui.toast(t('trein.jeStaptUit', { station: s.n }), 'uit');
  const v = await vaste(s),
    u = new URL(location.href);
  try {
    sessionStorage.setItem(SLEUTEL, JSON.stringify({ c: s.c, n: s.n, van: van?.n, om: Date.now(), uur: G.hour }));
  } catch {}
  for (const k of ['stad', 'stadUrl', 'plek', 'naam', 'km', 'opnieuw', 'kamer', 'room', 'mode'])
    u.searchParams.delete(k);
  if (v) u.searchParams.set('stad', v.id);
  else for (const [k, x] of Object.entries(adres(s))) u.searchParams.set(k, x);
  if (v?.id === STAD_ID) return;
  location.assign(u);
}
/** komen we net met de trein aan? { c: stationscode, n, van, uur }; eenmalig */
export function aangekomen() {
  let o = null;
  try {
    o = JSON.parse(sessionStorage.getItem(SLEUTEL));
    sessionStorage.removeItem(SLEUTEL);
  } catch {}
  return o && Date.now() - o.om < 9e5 ? o : null;
}
