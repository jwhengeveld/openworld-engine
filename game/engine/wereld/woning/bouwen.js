// Een woning bouwen: plattegrond, schil en meubels, in stapjes zodat het spel ondertussen doorloopt. Er wordt niets vooraf gemaakt: pas als iemand aanbelt.
import { maakGeo } from '../kamer/vormen.js';
import { gereedschap } from '../kamer/gereedschap.js';
import { meubels } from '../kamer/meubels.js';
import { kleding } from '../kamer/kleding.js';
import { spullen } from '../kamer/spullen.js';
import { huisraad } from '../kamer/huisraad.js';
import { plattegrond } from './pand.js';
import { stijlVan } from './stijl.js';
import { schil, HOOG } from './schil.js';
import { inrichten } from './inrichten.js';
import { loopveld } from './lopen.js';

/** Verschuift een plattegrond zodat a = 0 het midden van het huis is en b = 0 de voorste muur: zo rekenen het licht en de camera van een binnenruimte */
export function centreer(P) {
  let a0 = 99,
    a1 = -99,
    b0 = 99,
    b1 = -99;
  for (const [a, b] of P.rand) {
    a0 = Math.min(a0, a);
    a1 = Math.max(a1, a);
    b0 = Math.min(b0, b);
    b1 = Math.max(b1, b);
  }
  const da = -(a0 + a1) / 2,
    db = -b0;
  P.rand = P.rand.map(([a, b]) => [a + da, b + db]);
  const lijn = ([a, b, c, d]) => [a + da, b + db, c + da, d + db];
  P.buiten = P.buiten.map(lijn);
  P.muren = P.muren.map(lijn);
  P.deuren = P.deuren.map(q => ({ ...q, a: q.a + da, b: q.b + db }));
  P.doorgangen = P.doorgangen.map(g =>
    g.dwars ? { ...g, lijn: g.lijn + db, mid: g.mid + da } : { ...g, lijn: g.lijn + da, mid: g.mid + db }
  );
  if (P.dienst) {
    const q = P.dienst;
    P.dienst = { ...q, a0: q.a0 + da, a1: q.a1 + da, b0: q.b0 + db, b1: q.b1 + db };
  }
  P.R = { ...P.R, a0: P.R.a0 + da, b0: P.R.b0 + db };
  return { ...P, W: a1 - a0, D: b1 - b0, da, db };
}
/** Bouwt de woning achter voordeur d; elke yield is een moment om adem te halen. L = deuren van de tegel t, vrij(x, z) = is het daar buiten open?, licht = telefoon.
    Geeft { K (voor maakGroep), S (de voorgevel, voor binnen.js), P (plattegrond), st (stijl), veld (loopveld) } of null */
export function* bouwWoning(t, d, L, vrij, licht) {
  const P0 = plattegrond(t, d, L);
  if (!P0) return null;
  yield;
  const P = centreer(P0),
    st = stijlVan(d),
    tx = d.nz,
    tz = -d.nx,
    S = {
      woning: true,
      i: d.zaad % 9973,
      name: '',
      kind: 'woning',
      sub: 'woning',
      accent: hex(st.accent),
      wand: st.wand,
      bak: st.accent,
      meubels: st.oud ? 'h' : 'w',
      logo: null,
      x: d.x - tx * P.da + d.nx * P.db,
      z: d.z - tz * P.da + d.nz * P.db,
      y: d.y,
      tx,
      tz,
      nx: d.nx,
      nz: d.nz,
    },
    K = { S, W: P.W, D: P.D, da: 0, dw: 1, op: [-P.W / 2, P.W / 2], hg: 2.95, echt: false, licht };
  const kamer = gereedschap(K);
  kamer.H = HOOG;
  for (const deel of [meubels, kleding, spullen, huisraad]) Object.assign(kamer, deel(kamer));
  K.lamp = [Math.max(1, Math.round(P.W / 3.2)), Math.max(1, Math.round(P.D / 3.2)), 2.55, 1];
  K.warm = st.leeg ? [1, 0.95, 0.88] : [1, 0.86, 0.68];
  const buiten = (a, b, na, nb) => {
    const x = a - na * 1.1,
      y = b - nb * 1.1;
    return vrij(S.x + tx * x - d.nx * y, S.z + tz * x - d.nz * y);
  };
  const ramen = schil(kamer, P, st, null, buiten);
  kamer.spoel();
  yield;
  yield* inrichten(kamer, P, st, ramen);
  kamer.spoel();
  yield;
  if (kamer.b.p.length) K.geo.push(maakGeo(kamer.b));
  K.punten = K.geo.reduce((n, g) => n + g.attributes.position.count, 0);
  return { K, S, P, st, d, veld: loopveld(P.R, [...P.buiten, ...P.muren], K.box) };
}
const hex = h => [0, 2, 4].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
