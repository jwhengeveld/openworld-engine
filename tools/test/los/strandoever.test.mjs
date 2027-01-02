// Langs een strand wordt het wandje aan de waterkant een flauw hellende zandbodem; langs gras blijft het staan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// alleen de som uit het bestand, zonder de stad die erbij geladen wordt
const bron = readFileSync(new URL('../../../game/engine/wereld/strandoever.js', import.meta.url), 'utf8').replace(
  /import \{ STAD \}.*\n/,
  'const STAD = {};\n'
);
const { legSchuin } = await import('data:text/javascript,' + encodeURIComponent(bron));
const s16 = v => (v << 16) >> 16,
  punt = (x, y, h, n, stof) => [
    ((x & 65535) | ((y & 65535) << 16)) >>> 0,
    h & 65535,
    ((n[0] & 255) | ((n[1] & 255) << 8) | ((n[2] & 255) << 16)) >>> 0,
    ((stof << 24) | 0x647675) >>> 0,
  ];
const tegel = grond =>
  new Uint32Array([
    ...punt(-200, 0, 530, [0, 0, 127], grond),
    ...punt(-200, 900, 530, [0, 0, 127], grond),
    ...punt(0, 0, 530, [127, 0, 0], 25),
    ...punt(0, 0, 310, [127, 0, 0], 25),
    ...punt(0, 900, 530, [127, 0, 0], 25),
    ...punt(0, 900, 310, [127, 0, 0], 25),
  ]);

test('de onderkant schuift het water in en wordt zand', () => {
  const A = tegel(16);
  assert.equal(
    legSchuin(A, () => 4.97),
    true
  );
  assert.equal(s16(A[3 * 4]), 900); // negen meter het water in
  assert.equal(s16(A[2 * 4]), 0); // de bovenrand blijft liggen
  assert.ok(s16(A[3 * 4 + 1]) < 497 && s16(A[2 * 4 + 1]) === 530);
  for (let i = 2; i < 6; i++) assert.equal(A[i * 4 + 3] >>> 24, 16);
});

test('langs gras, en zonder water in de buurt, blijft de wand staan', () => {
  for (const [grond, peil] of [
    [10, 4.97],
    [16, null],
    [16, 1],
  ]) {
    const A = tegel(grond),
      oud = [...A];
    assert.equal(
      legSchuin(A, () => peil),
      false
    );
    assert.deepEqual([...A], oud);
  }
});
