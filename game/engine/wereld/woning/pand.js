// Van een deur naar een plattegrond: haalt het grondvlak van het pand uit de geladen tegel en verdeelt het in kamers. Pas als iemand aanbelt; er wordt niets vooraf gemaakt.
import { CEL, raster, vulDriehoeken, knip, schoon, veelhoek, celBij } from './omtrek.js';
import { verdeel, binnenmuren } from './kamers.js';
import { loopveld, bereik } from './lopen.js';

/** de dakvlakken van het pand bij deur d als driehoeken [a, b, …] gezien vanuit die deur; t = tegel met t.pand */
export function dakvlak(t, d) {
  const { v, ix } = t.pand,
    S = new Int16Array(v.buffer || v),
    B = new Int8Array(v.buffer || v),
    U = new Uint8Array(v.buffer || v),
    sd = Math.floor(d.pand / 256),
    bk = d.pand % 256,
    tx = d.nz,
    tz = -d.nx,
    uit = [];
  for (let i = 0; i < ix.length; i += 3) {
    const p = ix[i] * 24;
    if (!B[p + 11] || U[p + 22] !== sd || U[p + 23] !== bk) continue;
    const D = [];
    let ver = false;
    for (let k = 0; k < 3; k++) {
      const q = ix[i + k] * 12,
        x = S[q] / 100 + t.ox - d.x,
        z = t.oz - S[q + 1] / 100 - d.z;
      if (Math.abs(x) > 60 || Math.abs(z) > 60) ver = true;
      D.push(x * tx + z * tz, -(x * d.nx + z * d.nz));
    }
    if (!ver) uit.push(D);
  }
  return uit;
}
/** De plattegrond van de woning achter voordeur d. L = alle deuren van de tegel (tegelDeuren).
    Geeft { R raster, rand veelhoek, id, kamers, doorgangen, muren, deuren: [{ a, b, na, nb, d }] } of null */
export function plattegrond(t, d, L) {
  const flat = d.soort === 'flat',
    R = raster(),
    rij = L.some(q => q !== d && q.pand === d.pand && q.kant === 'voor' && Math.hypot(q.x - d.x, q.z - d.z) < 40),
    tx = d.nz,
    tz = -d.nx,
    achter = flat
      ? []
      : L.filter(q => q.kant === 'achter' && q.gebouw === d.gebouw).map(q => ({
          d: q,
          a: (q.x - d.x) * tx + (q.z - d.z) * tz,
          b: -((q.x - d.x) * d.nx + (q.z - d.z) * d.nz),
          na: -(q.nx * tx + q.nz * tz),
          nb: q.nx * d.nx + q.nz * d.nz,
        }));
  vulDriehoeken(R, dakvlak(t, d));
  if (flat) knip(R, -4.75, 4.75, 0, 11.5);
  else if (rij) knip(R, -d.links, d.rechts);
  let n = schoon(R);
  if (n * CEL * CEL < 14) {
    // geen bruikbaar grondvlak: een rechte kamer zo breed als het huis
    const l = Math.max(1, Math.min(5, d.links)),
      r = Math.max(1, Math.min(5, d.rechts)),
      e = Math.max(0, 4 - l - r) / 2,
      D = Math.max(4.5, Math.min(12, d.diep));
    R.cel.fill(0);
    vulDriehoeken(R, [
      [-l - e, 0, r + e, 0, r + e, D],
      [-l - e, 0, r + e, D, -l - e, D],
    ]);
    n = schoon(R);
  }
  if (!n) return null;
  const rand = veelhoek(R);
  if (rand.length < 3) return null;
  const deuren = [{ d, a: 0, b: 0, na: 0, nb: 1 }, ...achter].map(q => opRand(rand, q)).filter(q => q && naast(R, q));
  if (deuren[0]?.d !== d) return null;
  let V = verdeel(
      R,
      d.zaad,
      deuren.slice(1).map(q => [q.a + q.na * 0.6, q.b + q.nb * 0.6]),
      !flat || n * CEL * CEL > 45,
      flat
    ),
    muren = binnenmuren(R, V);
  const buiten = rand.map((p, i) => [...p, ...rand[(i + 1) % rand.length]]),
    af = bereik(R, loopveld(R, [...buiten, ...muren], []), deuren[0].na * 0.6, deuren[0].nb * 0.6);
  if (V.kamers.some(k => !k.cellen.some(c => af[c] >= 0))) {
    // in een heel grillig pand lukt een verdeling soms niet: dan een open ruimte
    const cellen = V.kamers.flatMap(k => k.cellen);
    V = {
      id: R.cel.slice(),
      kamers: [{ ...V.kamers[0], nr: 1, soort: 'alles', cellen, m2: V.m2 }],
      doorgangen: [],
      m2: V.m2,
      dienst: null,
    };
    muren = [];
  }
  return { R, rand, buiten, ...V, muren, deuren };
}
const naast = (R, q) => {
  const c = celBij(R, q.a + q.na * 0.6, q.b + q.nb * 0.6);
  return c >= 0 && R.cel[c] === 1;
};
/** zet een deur precies op de dichtstbijzijnde muur die lang genoeg is en dezelfde kant op kijkt, met de kijkrichting naar binnen */
function opRand(P, q) {
  let best = null,
    bd = 1.6;
  for (let i = 0; i < P.length; i++) {
    const [x0, y0] = P[i],
      [x1, y1] = P[(i + 1) % P.length],
      dx = x1 - x0,
      dy = y1 - y0,
      l = Math.hypot(dx, dy);
    if (l < 1.05) continue;
    const na = -dy / l,
      nb = dx / l;
    if (na * q.na + nb * q.nb < 0.6) continue;
    const u = Math.min(l - 0.52, Math.max(0.52, ((q.a - x0) * dx + (q.b - y0) * dy) / l)),
      a = x0 + (dx / l) * u,
      b = y0 + (dy / l) * u,
      s = Math.hypot(a - q.a, b - q.b);
    if (s < bd) {
      bd = s;
      best = { ...q, a, b, na, nb, muur: i, u };
    }
  }
  return best;
}
