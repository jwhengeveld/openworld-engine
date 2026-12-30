// De ingemeten snelweg: knippen per vak, streeppatronen, verdrijvingsvlakken en portalen.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  punten,
  verdeeld,
  streep,
  banen,
  pijl,
  poortBij,
  bordenBij,
  volgHoogte,
  rijbanen,
  Baanrit,
} from '../../../game/engine/wereld/weg/gemeten.js';

const vak = (x, z) => Math.floor(x / 125) * 1000 + Math.floor(z / 125),
  opp = P => Math.abs(P.reduce((a, q, i) => a + P[(i || P.length) - 1][0] * q[1] - q[0] * P[(i || P.length) - 1][1], 0)) / 2; // prettier-ignore

test('stappen worden plekken in meters', () => {
  assert.deepEqual(punten([0, 1, 100, 200, 50, -100], 2), [[1, 2], [1.5, 1]]); // prettier-ignore
});
test('de dwarsrichting staat haaks op de lijn en de lengte klopt', () => {
  const U = verdeeld([[0, 0], [30, 40]]); // prettier-ignore
  assert.ok(Math.abs(U.at(-1).s - 50) < 1e-6);
  for (const q of U) assert.ok(Math.abs(q.nx * 0.6 + q.nz * 0.8) < 1e-6);
});
test('een doorgetrokken streep loopt over de vakgrens door', () => {
  const S = [];
  streep([0, 0, 0, 1000, 30000, 0], vak, (k, s) => S.push([k, s]));
  assert.equal(S.length, 3);
  assert.deepEqual([S[0][1].punten.at(-1).x, S[1][1].punten.at(-1).x], [S[1][1].punten[0].x, S[2][1].punten[0].x]);
  assert.equal(S[0][1].punten[0].door, false);
  assert.equal(S[0][1].punten.at(-1).door, true);
});
test('een deelstreep is drie meter streep en negen meter niets', () => {
  const S = [];
  streep([2, 0, 0, 0, 12000, 0], vak, (k, s) => S.push(s));
  assert.equal(S.length, 10);
  for (const s of S) assert.ok(Math.abs(s.punten[1].x - s.punten[0].x - 3) < 0.01);
  assert.ok(Math.abs(S[1].punten[0].x - 12) < 0.01);
});
test('de banen van een verdrijvingsvlak blijven erbinnen en vullen een kwart', () => {
  const P = [[0, 0], [40, 0], [40, 6], [0, 6]], // prettier-ignore
    B = banen(P);
  for (const b of B) for (const [x, z] of b) assert.ok(x > -1e-6 && x < 40.001 && z > -1e-6 && z < 6.001);
  const deel = B.reduce((a, b) => a + opp(b), 0) / 240;
  assert.ok(deel > 0.2 && deel < 0.3, String(deel));
});
test('een pijl rechtsaf steekt naar rechts uit, een pijl linksaf naar links', () => {
  // graden 90 = naar het noorden (z omlaag); rechts is dan oost (x omhoog)
  const breed = s => pijl([s, 0, 0, 0, 90]).flat().map(q => q[0]); // prettier-ignore
  assert.ok(Math.max(...breed(2)) > 0.9 && Math.min(...breed(2)) > -0.2);
  assert.ok(Math.min(...breed(4)) < -0.9 && Math.max(...breed(4)) < 0.2);
});
test('het portaal dat dwars over de weg staat hoort erbij, een portaal verderop niet', () => {
  const L = [[0, 0, -800, -300, 1600, -300], [0, 0, -800, -9000, 1600, -9000], [0, 0, 0, -1000, 0, 1500]]; // prettier-ignore
  const p = poortBij(L, 0, 0, 1, 0);
  assert.deepEqual([p.li, p.re, p.vooruit, p.half], [-8, 16, 3, false]);
  assert.equal(poortBij(L, 0, 40, 1, 0), null);
});
test('de borden van een portaal staan van links naar rechts, zonder dubbele', () => {
  const L = [[0, 700, 0], [0, 0, 20], [0, 350, -10], [0, 352, 0], [0, 350, 900]]; // prettier-ignore
  assert.deepEqual(bordenBij(L, 0, 0, 1, 0, -2, 9), [0, 3.5, 7]);
});
test('een lijn die van de grond komt blijft onder het viaduct, een lijn over de oprit loopt over het dek', () => {
  const onder = [{ t: 2, d: null }, { t: 2, d: 9 }, { t: 2, d: 9 }, { t: 2, d: null }], // prettier-ignore
    over = [{ t: 8.6, d: null }, { t: 8.7, d: 9 }, { t: 2, d: 9.1 }, { t: 1, d: 9.2 }]; // prettier-ignore
  assert.deepEqual(volgHoogte(onder, false), [2, 2, 2, 2]);
  assert.deepEqual(volgHoogte(over, false), [8.6, 9, 9.1, 9.2]);
  assert.deepEqual(volgHoogte([{ t: 0, d: 13 }], true), [13]);
});
// een rechte baan naar het oosten met twee stroken, die splitst in een vervolg (twee stroken) en een afrit naar rechts (een strook)
const weg = () => {
  const recht = (a, b, x0, n, L) => [0, a, b, n, ...Array.from({ length: n }, (_, i) => [(x0 + i * 20) * 100, 0, 0, L.length, ...L]).flat()], // prettier-ignore
    af = [2, 2, 4, 3, 10000, 500, 0, 1, 0, 12000, 600, 0, 1, 0, 14000, 900, 0, 1, 0],
    B = rijbanen([recht(1, 2, 0, 6, [-18, 18]), recht(2, 3, 100, 6, [-18, 18]), af]),
    uit = new Map([[1, [B[0]]], [2, [B[1], B[2]]]]); // prettier-ignore
  return { B, uit };
};
test('een rit blijft op zijn strook en loopt over de knoop door tot het eind', () => {
  const { B, uit } = weg(),
    r = new Baanrit(uit, B[0], 0, 0, () => 0);
  r.extend(1000);
  assert.ok(r.end);
  for (let s = 0; s < 200; s += 7) {
    const q = r.at(s);
    assert.ok(Math.abs(q.x - s) < 0.3 && Math.abs(q.z + 1.8) < 0.1, `${s}: ${q.x} ${q.z}`);
  }
});
test('van strook wisselen gaat zonder sprong en kan niet van de weg af', () => {
  const { B, uit } = weg(),
    r = new Baanrit(uit, B[0], 0, 0, () => 0);
  r.s = 30;
  const voor = r.at(30);
  assert.equal(r.wissel(-1), false);
  assert.equal(r.wissel(1), true);
  const na = r.at(30);
  assert.ok(Math.hypot(voor.x - na.x, voor.z - na.z) < 0.3);
  r.zij = 0;
  assert.ok(Math.abs(r.at(80).z - 1.8) < 0.2);
});
