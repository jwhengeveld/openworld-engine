// Masten en kasten staan nooit op het spoor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { maakSpoorvrij, RUIMTE } from '../../../game/engine/kern/spoorvrij.js';

const lijn = (y, h = 1) => Array.from({ length: 21 }, (_, i) => [i * 5, y, h]).flat();
test('wat vrij staat blijft staan', () => {
  assert.deepEqual(maakSpoorvrij([lijn(0)])(50, 1, 3), [50, 3]);
});
test('een mast op de hartlijn schuift naar de zijkant', () => {
  const [x, z] = maakSpoorvrij([lijn(0)])(52, 1, 0.3);
  assert.ok(Math.abs(x - 52) < 0.01);
  assert.ok(z >= RUIMTE && z < 2);
});
test('bij dubbelspoor komt hij niet op het andere spoor', () => {
  const vrij = maakSpoorvrij([lijn(0), lijn(-2.8)]);
  for (const z of [0, 0.8, 1.4, 2, 2.8]) {
    const [, n] = vrij(40, 1, z);
    assert.ok(Math.abs(n) >= RUIMTE && Math.abs(n - 2.8) >= RUIMTE, `${z} -> ${n}`);
  }
});
test('tussen twee ruime sporen blijft hij in het midden', () => {
  assert.deepEqual(maakSpoorvrij([lijn(0), lijn(-3.4)])(40, 1, 1.7), [40, 1.7]);
});
test('onder een viaduct telt het spoor erboven niet', () => {
  assert.deepEqual(maakSpoorvrij([lijn(0, 8)])(40, 1, 0), [40, 0]);
});
