// De beginplek van het startscherm: waarde en plek, de knoppen, "zelfde als vorige keer", en de volgorde van het zoeken.
import './omgeving.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { beginBij, plekVan, plekWaarde, kiesPlek, vorigePlek, vul, schoon, lijstVan } =
  await import('../../../game/spellen/start/keuzes.js');
const { zoekIn, kaal } = await import('../../../game/spellen/kaart/treffers.js');

test('een plek gaat heen en weer als tekst, en iets anders wordt geen plek', () => {
  const v = plekWaarde({ n: "Burg. 't Hart-straat", x: 12.34, z: -5 });
  assert.deepEqual(plekVan(v), { n: "Burg. 't Hart-straat", x: 12.3, z: -5 });
  for (const q of ['', undefined, null, 3, 'Straat', 'Straat|1', 'Straat|a|2', '|1|2']) assert.equal(plekVan(q), null);
});

test('de gewone plek staat vooraan en is de standaard; de gekozen plek en die van vorige keer staan ernaast', () => {
  const q = beginBij('voet'),
    a = 'Kerkweg|1|2',
    b = 'Dorpsweg|3|4';
  assert.deepEqual(schoon(vul([q], null)), {});
  vorigePlek(a);
  kiesPlek(b);
  assert.deepEqual(
    lijstVan(q, {}).map(o => o.t),
    ['Gewone plek', 'Dorpsweg', 'Kerkweg']
  );
  assert.equal(vul([q], { vanaf: a }).vanaf, a);
  assert.equal(vul([q], { vanaf: 'Weg uit een andere stad' }).vanaf, '');
  kiesPlek(a);
  assert.equal(lijstVan(q, {}).length, 2);
});

test('zoeken: begin van de naam eerst, dan begin van een woord, dan ergens erin; accenten tellen niet', () => {
  const L = ['Oude Kerkweg', 'Nijkerkerstraat', 'Kerkweg', 'Één Laan'].map((n, i) => ({ n, x: i, z: 0 }));
  assert.deepEqual(
    zoekIn(L, ' KERK ', [0, 0]).map(o => o.n),
    ['Kerkweg', 'Oude Kerkweg', 'Nijkerkerstraat']
  );
  assert.equal(zoekIn(L, 'een', [0, 0])[0].n, 'Één Laan');
  assert.equal(zoekIn(L, '  ', [0, 0]).length, 0);
  assert.equal(kaal("'t Veér"), 't veer');
});
