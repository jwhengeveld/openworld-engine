// Zoekpatronen met \p{…} worden voor de Switch uitgeschreven en vinden daarna nog hetzelfde (tools/switch/tekens.js).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { reeksen, soortenIn, zonderTabellen } from '../../switch/tekens.js';

const WORTEL = join(import.meta.dirname, '../../..'),
  T = { L: reeksen('L'), M: reeksen('M'), N: reeksen('N'), C: reeksen('C') },
  patroon = t => (0, eval)(zonderTabellen(t, T)); // eigen vaste tekst uit deze test

test('hetzelfde resultaat als met taaltabellen', () => {
  const proef = 'Één café, Ærø 12½ – Łódź! Привет 東京 🚋\u0007\u200b e\u0301 a_b-c';
  for (const [t, echt] of [
    ['/[^\\p{L}\\p{N} ]/gu', /[^\p{L}\p{N} ]/gu],
    ['/\\p{C}/gu', /\p{C}/gu],
    ['/\\p{M}/gu', /\p{M}/gu],
    ['/[^\\p{L}]+/gu', /[^\p{L}]+/gu],
  ])
    assert.equal(proef.replace(patroon(t), '|'), proef.replace(echt, '|'), t);
});
test('een regel uitleg blijft staan, een onbekende soort geeft een fout', () => {
  assert.equal(zonderTabellen('// de \\p{L} van letters', T), '// de \\p{L} van letters');
  assert.throws(() => zonderTabellen('x = /\\p{Emoji}/u', T), /Emoji/);
});
test('in de code van het spel blijft geen \\p{ over', () => {
  const lijst = execFileSync('git', ['ls-files', 'game/*.js'], { cwd: WORTEL, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().split('\n'); // prettier-ignore
  for (const f of lijst) {
    const t = readFileSync(join(WORTEL, f), 'utf8');
    if (!t.includes('\\p{')) continue;
    assert.deepEqual(soortenIn(zonderTabellen(t, Object.fromEntries(soortenIn(t).map(s => [s, reeksen(s)])))), [], f);
  }
});
