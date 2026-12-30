// Het begin in vier stappen: de korte lijst met spellen loopt gelijk met lijst.js, en het pakket van een land.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OVERZICHT, pastBij } from '../../../game/spellen/overzicht.js';
import { kijkLijst } from '../../../game/engine/kern/bron/nakijken.js';
import { kijkAanbod } from '../../../game/engine/kern/bron/aanbod.js';
import { geefUit } from '../../uitgeven.mjs';
import { keurPakket } from '../../pakket/keur.mjs';

const WORTEL = fileURLToPath(new URL('../../../', import.meta.url)),
  lees = p => readFileSync(join(WORTEL, p), 'utf8');

test('het overzicht heeft dezelfde spellen als lijst.js, in dezelfde volgorde', () => {
  const [, rij] = /export const SPELLEN = \[([\s\S]*?)\.\.\./.exec(lees('game/spellen/lijst.js')),
    ids = rij.match(/\w+/g);
  assert.deepEqual(OVERZICHT.map(s => s.id), ids); // prettier-ignore
  for (const s of OVERZICHT) {
    const code = lees(`game/spellen/${s.id}/spel.js`);
    assert.equal(/^ {2}heeft: '(\w+)'/m.exec(code)?.[1], s.heeft, s.id);
    assert.match(
      code,
      new RegExp(`^ {2}get naam\\(\\) \\{\\s+return \\w+\\('${s.naam.replace('.', '\\.')}'[,)]`, 'm'),
      s.id
    );
  }
});
test('een spel past alleen bij een stad die heeft wat het nodig heeft', () => {
  assert.equal(pastBij({ heeft: 'races' }, { races: [] }), false);
  assert.equal(pastBij({ heeft: 'races' }, { races: [1] }), true);
  assert.equal(pastBij({ heeft: 'races' }, null), true);
  assert.equal(pastBij({}, {}), true);
});
test('Nederland als pakket: uitgeven, nakijken, en de id en ingang liggen vast', async () => {
  const uit = join(mkdtempSync(join(tmpdir(), 'land-')), 'openworld-nl');
  try {
    geefUit({ id: 'land-nl', naar: uit, wortel: WORTEL });
    const { fouten, k } = await keurPakket(uit, { wortel: WORTEL });
    assert.deepEqual(fouten.filter(f => !/engine/i.test(f)), []); // prettier-ignore
    assert.equal(k.soort, 'land');
    const p = JSON.parse(readFileSync(join(uit, 'pack.json'), 'utf8'));
    assert.ok(kijkLijst({ ...p, id: 'nederland' }).fouten.length);
    assert.ok(kijkLijst({ ...p, code: { ingang: ['borden.js'] } }).fouten.length);
  } finally {
    rmSync(join(uit, '..'), { recursive: true, force: true });
  }
});
test('landen in het aanbod', () => {
  const k = kijkAanbod({ formaat: 1, pakketten: [{ soort: 'land', id: 'land-nl', naam: 'Nederland', pakket: 'a/openworld-nl' }] }); // prettier-ignore
  assert.equal(k.landen[0].id, 'land-nl');
});
test('het kinderslot: wat 18+ is staat pas in beeld als het eraf is', async () => {
  const { isVolwassen, magZien, zetSlot } = await import('../../../game/engine/kern/slot.js'),
    k = kijkAanbod({ formaat: 1, pakketten: [{ soort: 'uitbreiding', id: 'eng', naam: 'Eng', pakket: 'a/eng', volwassen: true }, { soort: 'uitbreiding', id: 'lief', naam: 'Lief', pakket: 'a/lief' }] }); // prettier-ignore
  assert.deepEqual(k.uitbreidingen.filter(magZien).map(q => q.id), ['lief']); // prettier-ignore
  assert.ok(isVolwassen({ leeftijd: { min: 18 } }));
  assert.ok(!isVolwassen({ leeftijd: { min: 12 } }));
  assert.deepEqual(OVERZICHT.filter(s => !magZien(s)).map(s => s.id), ['zombie', 'gta']); // prettier-ignore
  zetSlot(true);
  assert.equal(k.uitbreidingen.filter(magZien).length, 2);
  zetSlot(false);
  assert.equal(k.uitbreidingen.filter(magZien).length, 1);
});
