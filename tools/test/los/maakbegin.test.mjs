// Een zelfgebouwde stad: je begint in een stuk dat al gemaakt is, ook als het midden nog moet komen.
import './omgeving.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { plekken } = await import('../../../game/engine/maak/plekken.js');

const weg = (a, b, x, y) => ({ a, b, k: 5, p: [[x, -y], [x + 20, -y]], q: [x, y, x + 20, y] }), // prettier-ignore
  kaart = af => ({
    V: { x: -1250, z: -1250, w: 2500, h: 2500 },
    edges: [weg(0, 1, 5, 30), weg(1, 2, 5, -60)],
    wie: () => 0,
    opTop: () => false,
    op: () => 0,
    ...(af ? { af } : {}),
  });

test('het beginpunt ligt in een stuk stad dat er al is', () => {
  const kaal = plekken(kaart(), 'Proef', null, 1),
    half = plekken(kaart((x, y) => y < 0), 'Proef', null, 1); // prettier-ignore
  assert.deepEqual(kaal.start, [5, -30]);
  assert.deepEqual(half.start, [5, 60]);
  assert.ok(half.startWeg[1] > 0);
});
test('is er nog niets klaar, dan begin je gewoon zo dicht mogelijk bij het midden', () => {
  assert.deepEqual(plekken(kaart(() => false), 'Proef', null, 1).start, [5, -30]); // prettier-ignore
});
