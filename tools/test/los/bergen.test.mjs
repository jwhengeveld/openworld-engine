// De bundel van een stad voor de Switch: alles wat erin gaat moet er ook weer in te vinden zijn, ook de kaart en de spellen die apart liggen.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { inflateSync } from 'node:zlib';

const NAMEN = [
  'basis.bin',
  'grond/-1_0.bin',
  'grond/1_0.bin',
  'leven.bin',
  'plaat/3.bin',
  'rij.bin',
  'rij/tram.bin',
  'spel.bin',
  'vak/0_0.bin',
  'vast.bin',
];
function opgave(map) {
  const b = inflateSync(readFileSync(join(map, 'inhoud.bin')).subarray(8)),
    uit = [];
  let o = 4;
  for (let k = b.readUInt32LE(0); k--;) {
    const n = b.readUInt32LE(o),
      naam = b.toString('utf8', o + 4, o + 4 + n);
    o += 4 + ((n + 4) & ~3);
    uit.push([naam, b.readUInt32LE(o), b.readUInt32LE(o + 4)]);
    o += 8;
  }
  return uit;
}

test('alles in de bundel is op naam te vinden, ook na een tweede versie', () => {
  const map = mkdtempSync(join(tmpdir(), 'bergen-')),
    berg = (uit, ...meer) =>
      execFileSync('node', [
        'tools/switch/opname/bergen.mjs',
        join(map, 'in'),
        '--uit',
        join(map, uit),
        '--stad',
        'nieuwegein',
        ...meer,
      ]),
    leg = (naam, tekst) => (
      mkdirSync(dirname(join(map, 'in', naam)), { recursive: true }),
      writeFileSync(join(map, 'in', naam), tekst)
    );
  try {
    for (const n of NAMEN) leg(n, 'inhoud van ' + n);
    berg('een');
    leg('rij/trein.bin', 'inhoud van rij/trein.bin');
    leg('vak/-1_0.bin', 'inhoud van vak/-1_0.bin');
    berg('twee', '--vorige', join(map, 'een'));
    for (const [uit, n] of [
      ['een', NAMEN.length],
      ['twee', NAMEN.length + 2],
    ]) {
      const L = opgave(join(map, uit)),
        namen = L.map(l => l[0]);
      assert.equal(L.length, n);
      assert.deepEqual(namen, [...namen].sort(), 'de Switch zoekt door te halveren, dus op naam');
      for (const [naam, deel, plek] of L) {
        const b = readFileSync(join(map, uit, `d${deel}.bin`));
        assert.ok(
          b
            .subarray(plek)
            .toString()
            .startsWith('inhoud van ' + naam),
          naam
        );
      }
    }
  } finally {
    rmSync(map, { recursive: true, force: true });
  }
});
