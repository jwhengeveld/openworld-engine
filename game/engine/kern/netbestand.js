// Het netbestand van een stad: het wegennet en de plekken van straatmeubilair en naamborden.
import { vlak16, vlak8, vlak24 } from '../wereld/tegel.js';
import { pak } from './laden.js';
import { maakSpoorvrij } from './spoorvrij.js';
import { STAD } from './stad.js';

// losse voorwerpen en het wegennet
let NP = null;
const plk = new Map();
/** wat in de kaartgegevens op het spoor staat schuift opzij; de wereld geeft de rails door voordat er iets geplaatst wordt */
let vrij = (x, h, z) => [x, z];
export const houdSpoorVrij = lijnen => {
  vrij = maakSpoorvrij(lijnen);
  plk.clear();
};
/** laadt het netbestand van de stad met wegennet en straatmeubilair */
export const laadNet = async () => (NP = await pak('net'));
/** plekken van een soort straatmeubilair: [x, y, z, richting, 1] per stuk */
export function plekken(n) {
  let a = plk.get(n);
  if (a) return a;
  if (!NP.heeft('i_' + n)) return new Float32Array(0);
  const q = NP.punten('i_' + n),
    m = q.length / 4;
  a = new Float32Array(m * 5);
  for (let i = 0; i < m; i++) {
    const [x, z] = vrij(q[i * 4], q[i * 4 + 2], q[i * 4 + 1]);
    a[i * 5] = x;
    a[i * 5 + 1] = q[i * 4 + 2];
    a[i * 5 + 2] = z;
    a[i * 5 + 3] = q[i * 4 + 3];
    a[i * 5 + 4] = 1;
  }
  plk.set(n, a);
  return a;
}
/** staat dit ding uit de kaart waar de stad zelf iets gebouwd heeft? gaten.dingen in stad.json: per soort vakken [x0, x1, z0, z1] */
const inEigen = (n, x, z) => STAD.gaten?.dingen?.[n]?.some(v => x > v[0] && x < v[1] && z > v[2] && z < v[3]);
/** roept f aan voor elk stuk straatmeubilair van soort n met plek en richting */
export const elk = (n, f) => {
  const a = plekken(n);
  for (let i = 0; i < a.length; i += 5) if (!inEigen(n, a[i], a[i + 2])) f(a[i], a[i + 1], a[i + 2], a[i + 3], i / 5);
};
const straks = new Map();
/** als elk, en ook voor wat er later bij komt met een vak van een live stad. Geeft f een functie terug, dan haalt die het ding weer weg */
export const elkOok = (n, f) => {
  elk(n, f);
  straks.has(n) ? straks.get(n).push(f) : straks.set(n, [f]);
};
/** de voorwerpen uit het pakket P van een vak neerzetten; zaad = begin van de telling. Geeft een functie die ze weer weghaalt */
export function* plekkenBij(P, zaad) {
  const weg = [];
  for (const [n, F] of straks) {
    if (!P.heeft('i_' + n)) continue;
    const q = P.punten('i_' + n);
    for (let i = 0; i < q.length; i += 4) {
      const [x, z] = vrij(q[i], q[i + 2], q[i + 1]);
      if (inEigen(n, x, z)) continue;
      for (const f of F) {
        const w = f(x, q[i + 2], z, q[i + 3], zaad + i / 4);
        if (typeof w === 'function') weg.push(w);
      }
      if (i % 400 === 0) yield;
    }
  }
  return () => {
    for (const w of weg) w();
  };
}
/** welk naambord hoort bij welke plek, in het net of in een vak */
export function bordNr(P = NP) {
  if (!P.heeft('i_naam')) return new Int16Array(0);
  /* een kaart zonder naamborden */ P.punten('i_naam');
  const n = P.h.s.i_naam[2],
    a = new Int16Array(n);
  vlak16(P.b, P.na, n, 1, a);
  return a;
}
/** pakt het wegennet uit tot wegen, soorten, punten en ruimte naast de weg */
export const wegen = () => {
  const [o0, , n] = NP.deel('weg'),
    k = new Uint8Array(n * 2);
  let a = new Uint16Array(n * 4),
    o = vlak16(NP.b, o0, n, 4, a);
  if (NP.h.groot) {
    // een heel grote stad heeft meer dan 65.536 kruispunten: de rest van het getal staat erachter
    const h = new Uint16Array(n * 4),
      l = a;
    o = vlak16(NP.b, o, n, 4, h);
    a = Uint32Array.from(l, (v, i) => v + h[i] * 65536);
  }
  vlak8(NP.b, o, n, 2, k);
  const [p0, , m] = NP.deel('punt'),
    P = new Float32Array(m * 3),
    z = new Int16Array(m),
    r = new Uint8Array(m);
  vlak8(NP.b, vlak16(NP.b, vlak24(NP.b, p0, m, 2, P, 0, 3, 0.01), m, 1, z), m, 1, r);
  for (let i = 0; i < m; i++) {
    P[i * 3 + 1] = -P[i * 3 + 1];
    P[i * 3 + 2] = z[i] / 100;
  }
  return { a, k, P, r };
};
