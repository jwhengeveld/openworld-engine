// Het land bij een stad, het kenteken als shader, en of elk land in game/landen klopt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { landVan, landInStad } from '../../../game/engine/kern/bron/landkeuze.js';
import { kentekenGlsl, VEL } from '../../../game/engine/leven/kenteken.js';

const MAP = new URL('../../../game/landen/', import.meta.url),
  LIJST = JSON.parse(readFileSync(new URL('landen.json', MAP))).landen;

test('het land van een stad', () => {
  assert.equal(landVan({ land: 'DE', regio: 'Utrecht, NL' }), 'de');
  assert.equal(landVan({ regio: 'Utrecht, NL' }), 'nl');
  assert.equal(landVan({}), 'nl'); // steden van voor de landpakketten
  assert.equal(landVan({ bron: 'osm' }), '');
  assert.equal(landVan({ land: '../x' }), '');
});
test('wat de stad zelf zegt gaat voor het land', () => {
  const s = landInStad({ rijdt: 'links' }, { rijdt: 'rechts', automix: { soorten: {} } });
  assert.equal(s.rijdt, 'links');
  assert.ok(s.automix);
});
test('elke map in game/landen staat in landen.json', () => {
  const mappen = readdirSync(MAP, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name); // prettier-ignore
  assert.deepEqual([...LIJST].sort(), mappen.sort());
});
for (const code of LIJST)
  test(`land ${code} klopt`, async () => {
    const L = (await import(new URL(`${code}/land.js`, MAP))).default;
    assert.equal(L.id, code);
    assert.ok(['links', 'rechts'].includes(L.rijdt));
    for (const k of [
      L.kenteken.vlak,
      L.kenteken.letter,
      L.lichten.paal,
      L.lichten.kast,
      L.naambord.vlak,
      L.naambord.letter,
    ])
      assert.match(k, /^#[0-9a-f]{6}$/);
    for (const p of L.kenteken.patronen) assert.match(p, /^[LDo -]{3,10}$/);
    for (const c of L.kenteken.strook || '') assert.ok(VEL.includes(c), `letter ${c} staat niet op het vel`);
    const g = kentekenGlsl(L.kenteken);
    assert.equal(g.split('(').length, g.split(')').length);
    assert.doesNotMatch(g, /NaN|undefined/);
  });
