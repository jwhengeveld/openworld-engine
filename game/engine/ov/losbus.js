// Bussen als de stand Nu uitstaat: wie bij een bushalte wacht krijgt een bus van een lijn die daar echt stopt, over zijn eigen route.
import { haak } from '../kern/haken.js';
import { STAD } from '../kern/stad.js';
import { G, rand } from '../kern/core.js';
import { live, punt } from '../kern/live.js';
import { cars, moving, cx, cz } from '../leven/actors.js';
import { LijnRoute, losRit, zetBus } from './bussen.js';

/** hoe ver van de halte je kunt staan om hem te laten komen, en uit hoe ver de bus komt aanrijden */
const DICHT = 60,
  /* verder weg haalt aanvoer.js hem achter je rug weer weg */ AANLOOP = [158, 140, 120],
  /** tellen tussen twee bussen bij dezelfde halte */
  PAUZE = 35;
let t = 0,
  rust = 0,
  laatst = null;

/** de haltes van dit traject die op de kaart liggen, ruim genoeg om er te staan: volgnummers in p.h */
export const opKaart = p =>
  (p.op ||= p.h
    .map((h, k) => (h >= 0 && live.haltes[h] && rand(live.haltes[h].x, live.haltes[h].z) > 30 ? k : -1))
    .filter(k => k >= 0));
/** de naam zonder de plaats ervoor, als dat deze stad is */
export const halteNaam = h => (h.n.startsWith(STAD.naam + ', ') ? h.n.slice(STAD.naam.length + 2) : h.n);

/** de dichtstbijzijnde bushalte binnen r meter */
export function busHalte(x, z, r = DICHT) {
  let b = null;
  for (const h of live.haltes) {
    const d = Math.hypot(h.x - x, h.z - z);
    if (d < r && h.p.some(q => q[0].L[2] === 'bus')) [b, r] = [h, d];
  }
  return b;
}
/** is er al een bus voor halte h onderweg, of staat hij er? */
const onderweg = h =>
  moving.some(c => {
    const r = c.rit,
      k = r ? r.p.h.indexOf(h.i) : -1;
    return k >= 0 && (c.halt === k || (c.gehad < k && r.p.d[k] - (c.D ?? r.d) < 320));
  });
/** laat een bus uit de verte aankomen; geeft hem terug, of null als het nu niet kan */
export function roepBus(h) {
  const nacht = G.hour < 5.5,
    K = h.p.filter(([p, k]) => {
      const op = opKaart(p);
      return p.L[2] === 'bus' && nacht === /^N/i.test(p.L[1]) && op.filter(j => j > k).length > 2;
    }),
    /* 's nachts zonder nachtbus: dan toch de gewone */ L = K.length
      ? K
      : h.p.filter(([p, k]) => p.L[2] === 'bus' && opKaart(p).some(j => j > k));
  if (!L.length) return null;
  const n = (Math.random() * L.length) | 0;
  for (let i = 0; i < Math.min(8, L.length); i++) {
    const [p, k] = L[(n + i) % L.length];
    for (const a of AANLOOP) {
      const d = p.d[k] - a;
      if (d < p.s[0] + 4) continue;
      const q = punt(p, d, {});
      if (rand(q.x, q.z) < 25 || Math.hypot(q.x - cx, q.z - cz) < 95) continue;
      const r = losRit(p, d),
        R = new LijnRoute(r, d);
      if (R.p.length < 3) continue;
      const w = R.at(R.s, {});
      let vrij = true;
      cars.near(w.x, w.z, 16, o => {
        if (o.state !== 'park' && Math.hypot(o.x - w.x, o.z - w.z) < 13) vrij = false;
      });
      if (vrij) return zetBus(r, R, w);
    }
  }
  return null;
}
haak('stap', (dt, pl) => {
  if ((t -= dt) > 0) return;
  t = 1;
  rust -= 1;
  if (live.aan || !live.haltes.length || G.geenBurgers || pl.mode !== 'walk' || pl.reis) return;
  const h = busHalte(pl.x, pl.z);
  if (!h || (h === laatst && rust > 0) || onderweg(h)) return;
  if (moving.filter(c => c.rit?.los).length >= (G.zuinig || G.mobile ? 1 : 2)) return;
  if (roepBus(h)) {
    laatst = h;
    rust = PAUZE;
  }
});
