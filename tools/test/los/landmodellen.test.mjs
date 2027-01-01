// De modellen van een land (modellen/….glb) komen pas binnen als het spel ze nodig heeft, niet bij het toevoegen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { kijkLijst, metaVan } from '../../../game/engine/kern/bron/nakijken.js';
const regel = (pad, grootte) => ({ pad, grootte, sha256: 'a'.repeat(64) }),
  lijst = soort => ({
    ...{
      formaat: 2,
      soort,
      id: soort === 'land' ? 'land-nl' : 'proefstad',
      naam: 'Proef',
      versie: '1.0.0',
      licentie: 'CC BY 4.0',
    },
    bestanden: [
      regel('modellen/treinen/a.glb', 5e6),
      regel('modellen/LICENTIE-a.txt', 10),
      ...(soort === 'stad' ? [regel('stad.json', 10)] : []),
    ],
  });
test('een land: het model staat apart, de licentie gaat gewoon mee', async () => {
  const k = kijkLijst(lijst('land'));
  assert.deepEqual(
    k.later.map(b => b.pad),
    ['modellen/treinen/a.glb']
  );
  assert.deepEqual(
    k.bestanden.map(b => b.pad),
    ['modellen/LICENTIE-a.txt']
  );
  assert.equal(k.totaal, 10);
  assert.equal((await metaVan(k, ['https://x.test/'])).later.length, 1);
});
test('een stad: haar modellen gaan meteen mee', () => {
  const k = kijkLijst(lijst('stad'));
  assert.equal(k.later.length, 0);
  assert.equal(k.bestanden.length, 3);
});
