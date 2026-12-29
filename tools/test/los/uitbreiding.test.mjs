// Uitbreidingen: nakijken van het pakket, aan en uit, de vaste volgorde, een afgevangen fout en wat de haken doorgeven.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { codeAan, kijkLijst } from '../../../game/engine/kern/bron/nakijken.js';
import { bewaakt, haak, vouw } from '../../../game/engine/kern/haken.js';
import { inVolgorde } from '../../../game/spellen/volgorde.js';
import { keurPakket } from '../../pakket/keur.mjs';

const WORTEL = resolve(dirname(fileURLToPath(import.meta.url)), '../../..'),
  regel = pad => ({ pad, grootte: 1, hash: createHash('sha256').update('x').digest('hex') }),
  pak = over => ({
    formaat: 2,
    soort: 'uitbreiding',
    id: 'proef',
    naam: 'Proef',
    versie: '1.0.0',
    maker: 'ik',
    licentie: 'MIT',
    code: { ingang: ['uitbreiding.js'] },
    bestanden: [regel('uitbreiding.js')],
    ...over,
  });

test('nakijken: een uitbreiding heeft code nodig en geen eigen spellen', () => {
  const goed = kijkLijst(pak());
  assert.deepEqual(goed.fouten, []);
  assert.equal(goed.soort, 'uitbreiding');
  assert.ok(kijkLijst(pak({ code: undefined })).fouten.length, 'zonder code');
  const spel = { id: 'a', naam: 'A', ingang: 'uitbreiding.js' };
  assert.ok(kijkLijst(pak({ spellen: [spel] })).fouten.length, 'met een spel erin');
});

test('de voorbeelden zijn goed', async () => {
  for (const n of ['kabouters', 'sportwagens']) {
    const r = await keurPakket(join(WORTEL, 'voorbeelden', n), { wortel: WORTEL });
    assert.deepEqual(r.fouten, [], n);
    assert.equal(r.k.soort, 'uitbreiding');
  }
});

test('aan en uit: de schakelaar van de code is de hele uitbreiding', () => {
  const m = { stempel: 's', codeBinnen: true };
  assert.equal(codeAan(m), true);
  assert.equal(codeAan({ ...m, codeUit: true }), false);
  assert.equal(codeAan({ ...m, codeUit: true }, 'vragen'), false);
});

test('volgorde: stad, dan uitbreidingen, dan spellen, op id', () => {
  const K = (id, soort) => ({ meta: { id, soort } }),
    rij = [K('z-spel', 'spel'), K('b', 'uitbreiding'), K('dorp', 'stad'), K('a', 'uitbreiding'), K('a-spel', 'spel')];
  assert.deepEqual(
    inVolgorde(rij, 'dorp').map(q => q.meta.id),
    ['dorp', 'a', 'b', 'a-spel', 'z-spel']
  );
});

test('een fout in een uitbreiding wordt gemeld en de volgende doet gewoon mee', () => {
  const gemeld = [];
  haak(
    'proefwaarde',
    bewaakt(
      () => {
        throw new Error('stuk');
      },
      e => gemeld.push(e.message)
    )
  );
  haak('proefwaarde', v => v * 2);
  haak('proefwaarde', () => undefined);
  haak('proefwaarde', v => v + 1);
  assert.equal(vouw('proefwaarde', 5), 11);
  assert.deepEqual(gemeld, ['stuk']);
});
