// De zinnen van de handelingen in de stad: genoeg variatie, niets leeg of dubbel, en elke gebruikte naam bestaat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { TEKSTEN } from '../../../game/spellen/omgeving/teksten.js';

const map = new URL('../../../game/spellen/omgeving/', import.meta.url);

test('elke handeling heeft minstens acht zinnen, niet leeg en niet dubbel', () => {
  for (const [naam, L] of Object.entries(TEKSTEN)) {
    assert.ok(L.length >= 8, `${naam}: maar ${L.length}`);
    for (const z of L) assert.ok(z.trim().length > 0, `${naam}: lege regel`);
    assert.equal(new Set(L).size, L.length, `${naam}: dubbele regel`);
  }
});

test('elke naam die de code vraagt staat in het tekstbestand', () => {
  for (const f of readdirSync(map).filter(f => f.endsWith('.js'))) {
    const code = readFileSync(new URL(f, map), 'utf8');
    for (const [, naam] of code.matchAll(/B\.(?:zin|zeg)\('(\w+)'\)/g)) assert.ok(TEKSTEN[naam], `${f}: ${naam}`);
  }
});
