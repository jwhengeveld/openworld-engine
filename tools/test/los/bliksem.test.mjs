// De bliksem raakt de grond op de juiste plek, hangt aan elkaar en laat het licht maar één keer opkomen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { schicht, gloed, MEESTE } from '../../../game/engine/effect/bliksem.js';
const dobbel = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

test('de stam loopt ononderbroken van de wolk naar de grond, takken blijven boven de grond', () => {
  for (let s = 1; s < 30; s++) {
    const L = schicht([100, 500, -50], [0, 4, 0], dobbel(s * 7919)),
      stam = L.filter(q => q[3] === 0);
    assert.ok(L.length <= MEESTE && L.length > stam.length + 20);
    assert.deepEqual(stam[0][0], [100, 500, -50]);
    assert.deepEqual(stam.at(-1)[1], [0, 4, 0]);
    for (let i = 1; i < stam.length; i++) assert.equal(stam[i][0], stam[i - 1][1]);
    for (const [a, b, k] of L) {
      assert.ok([...a, ...b, k].every(Number.isFinite));
      assert.ok(b[1] >= 4);
    }
  }
});
test('het licht over de stad komt één keer op en zakt daarna alleen maar', () => {
  let top = false,
    oud = 0;
  for (let t = 0; t < 2; t += 0.01) {
    const n = gloed(t).lucht;
    if (n < oud - 1e-9) top = true;
    else if (top) assert.ok(n <= oud + 1e-9, `weer lichter op ${t}`);
    oud = n;
  }
  assert.equal(gloed(3).schicht, 0);
});
