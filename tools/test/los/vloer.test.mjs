// Onder elke loopplek in Cityplaza hoort een vloer te liggen: de ondervloer vangt alles op wat de gepolijste steen niet bedekt.
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import dak, { ONDERVLOER } from '../../../game/steden/nieuwegein/dak.js';

const { vlakken, gaten, y } = ONDERVLOER,
  in_ = (r, x, z) => x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3],
  gedekt = (x, z) => vlakken.some(v => in_(v, x, z));

test('de ondervloer ligt net onder de winkelvloer', () => assert.ok(y < 2.75 && y > 2.5));

test('waar je in de passage loopt, en acht meter eromheen, ligt een vloer', () => {
  const mis = [];
  for (let x = -320; x <= -64; x += 1)
    for (let z = -195; z <= -75; z += 1) {
      if (!dak.voet([x, 0, z])) continue;
      for (const [a, b] of [
        [0, 0],
        [8, 0],
        [-8, 0],
        [0, 8],
        [0, -8],
      ]) {
        const px = x + a,
          pz = z + b;
        // de punt van de zuidvleugel en de westpunt liggen al buiten het gebouw
        if (px < -322 || px > -62 || pz < -195 || pz > -75) continue;
        if (!gedekt(px, pz)) mis.push([px, pz]);
      }
    }
  assert.deepStrictEqual(mis.slice(0, 10), []);
});

test('alleen de kelder en de lift zijn open', () => {
  assert.strictEqual(gaten.length, 2);
  for (const g of gaten) assert.ok((g[2] - g[0]) * (g[3] - g[1]) < 340);
});

test('de vlakken overlappen niet (anders flikkeren ze)', () => {
  for (const [i, a] of vlakken.entries())
    for (const b of vlakken.slice(i + 1))
      assert.ok(
        Math.min(a[2], b[2]) <= Math.max(a[0], b[0]) || Math.min(a[3], b[3]) <= Math.max(a[1], b[1]),
        `${a} en ${b}`
      );
});

test('plaza.js tekent de ondervloer en de gepolijste steen', () => {
  const bron = fs.readFileSync(new URL('../../../game/steden/nieuwegein/plaza.js', import.meta.url), 'utf8');
  assert.match(bron, /ONDERVLOER\.vlakken/);
  assert.match(bron, /new T\.Mesh\(q, vloerM\)/);
});
