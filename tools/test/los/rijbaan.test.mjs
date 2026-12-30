// Strepen en vangrails op een rijbaan (game/engine/wereld/weg/rijbaan.js), zonder beeld.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rijbaan, stroken } from '../../../game/engine/wereld/weg/rijbaan.js';

const lijn = [[0, 0, 0], [130, 0, 0], [300, 0, 0]]; // prettier-ignore
/** rechte weg langs de x-as; rechts is de kant met de grootste z */
const weg = (li, re) => ({ isWeg: (x, z) => z > -li && z < re, isBerm: (x, z) => z < -li || z > re });

test('het aantal stroken volgt uit de breedte', () => {
  assert.deepEqual([stroken(3.6).n, stroken(7.4, true).n, stroken(11, true), stroken(14.4, true).n], [1, 2, { vlucht: 2.9, n: 2 }, 3]); // prettier-ignore
});
test('snelweg: kantstrepen recht op hun plek, vluchtstrook rechts, rails in de berm', () => {
  const U = rijbaan(lijn, { ...weg(4, 7), snel: true });
  const z = U.strepen.filter(s => !s.deel).map(s => s.punten.map(p => p.z));
  for (const r of z) assert.ok(Math.max(...r) - Math.min(...r) < 0.02, 'een rechte weg geeft een rechte streep');
  const plek = z.map(r => +r[3].toFixed(1)).sort((a, b) => a - b);
  assert.deepEqual(plek, [-3.7, 3.8, 6.7]);
  assert.equal(U.rails.length, 2);
  assert.ok(U.strepen.some(s => s.deel && Math.abs(s.punten[0].z) < 0.2));
});
test('links rijden: de vluchtstrook ligt aan de andere kant', () => {
  const U = rijbaan(lijn, { ...weg(4, 7), snel: true, rechts: false });
  assert.ok(U.strepen.some(s => !s.deel && Math.abs(s.punten[2].z + 0.8) < 0.2));
});
test('twee stukken sluiten naadloos aan', () => {
  const o = { ...weg(4, 7), snel: true },
    a = rijbaan(lijn, { ...o, van: 0, tot: 130 }),
    b = rijbaan(lijn, { ...o, van: 130, tot: 300 });
  const eind = a.strepen.find(s => !s.deel).punten.at(-1),
    begin = b.strepen.find(s => !s.deel).punten[0];
  assert.ok(begin.x <= eind.x && Math.abs(begin.z - eind.z) < 0.02);
  assert.ok(a.rails[0].at(-1).door && b.rails[0][0].door);
});
test('waar het asfalt wegspringt stopt de streep', () => {
  const o = { isWeg: (x, z) => z > -4 && z < (x > 100 && x < 140 ? 15 : 7), isBerm: () => false, snel: true };
  const R = rijbaan(lijn, o).strepen.filter(s => !s.deel);
  for (const { punten: P } of R) assert.ok(Math.abs(P[0].z - P.at(-1).z) < 0.1, 'geen streep dwars over de afslag');
  assert.ok(R.filter(s => s.punten.length > 5).length >= 6);
});
