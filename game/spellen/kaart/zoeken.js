// De straten en wijken van de stad om op naam te zoeken (de volgorde van de treffers staat in treffers.js). De grote kaart (kaart.js) en het startscherm (start/plek.js) gebruiken het allebei.
import { STAD, wijkvak } from '../../engine/kern/stad.js';
import { rand } from '../../engine/kern/core.js';
import { START } from '../../engine/speler/player.js';
import { net } from '../../engine/wereld/net.js';
import { KL } from '../scherm/kaartje.js';
import { t } from '../taal/index.js';

const midden = s => s.p[s.p.length >> 1],
  binnen = m => rand(m[0], m[2]) > 60; // dichter bij de rand van het speelgebied word je teruggeduwd

let straatLijst = null,
  gebiedLijst = null;
/** elke straat een keer, met het midden van haar langste stuk binnen het speelgebied: [{ n: naam, s: 'Straat', x, z, buiten }].
 *  buiten: de hele straat ligt erbuiten; op de kaart staat ze wel, beginnen kan er niet */
export function straten() {
  if (straatLijst) return straatLijst;
  const per = new Map();
  for (const s of KL) {
    const n = net.names[s.n],
      o = per.get(n);
    if (o && !o.buiten) continue;
    const m = midden(s),
      buiten = !binnen(m);
    if (!o || !buiten) per.set(n, { n, s: t('zoek.straat'), x: m[0], z: m[2], buiten });
  }
  const L = [...per.values()];
  return KL.length ? (straatLijst = L) : L; // de kaart is er nog niet: later nog eens
}
/** een stad zonder wijken in stad.json: het midden en de vier kanten, gezien vanaf het beginpunt */
function kant(x, z, R) {
  const dx = x - START[0],
    dz = z - START[1];
  if (Math.hypot(dx, dz) < R * 0.4) return t('zoek.midden');
  return Math.abs(dx) > Math.abs(dz)
    ? dx > 0
      ? t('zoek.oost')
      : t('zoek.west')
    : dz > 0
      ? t('zoek.zuid')
      : t('zoek.noord');
}
/** de wijken op naam, elk met een punt op een straat in het midden ervan. De vakken in stad.json lopen soms tot ver buiten de stad: hun eigen midden zegt dus niets */
export function gebieden() {
  if (gebiedLijst) return gebiedLijst;
  const per = new Map(),
    P = KL.map(midden).filter(binnen),
    ver = P.map(m => Math.hypot(m[0] - START[0], m[2] - START[1])).sort((a, b) => a - b),
    R = ver[(ver.length * 0.9) | 0] || 1;
  for (const m of P) {
    const n = STAD.wijken?.length ? wijkvak(STAD.wijken, m[0], m[2]) : kant(m[0], m[2], R);
    if (!n) continue;
    if (!per.has(n)) per.set(n, []);
    per.get(n).push(m);
  }
  const L = [...per].map(([n, M]) => {
    const x = M.reduce((a, m) => a + m[0], 0) / M.length,
      z = M.reduce((a, m) => a + m[2], 0) / M.length,
      d = m => Math.hypot(m[0] - x, m[2] - z),
      b = M.reduce((a, m) => (d(m) < d(a) ? m : a));
    return { n, s: STAD.wijken?.length ? t('zoek.wijk') : t('zoek.gebied'), x: b[0], z: b[2] };
  });
  L.sort((a, b) => a.n.localeCompare(b.n, 'nl'));
  return KL.length ? (gebiedLijst = L) : L;
}
