// Losse toets: de teksten in vier talen kloppen met elkaar, en t() kiest, vult in, telt en valt terug zoals docs/TAAL.md zegt.
import './omgeving.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.document = { documentElement: {}, querySelectorAll: () => [] };
const T = await import('../../../game/engine/kern/taal/taal.js');
const { t } = await import('../../../game/spellen/race/taal/index.js');
await T.taalKlaar();

test('alle talen hebben dezelfde sleutels en invulvelden, niets is leeg of ongebruikt', async () => {
  const { fouten } = await (await import('../../taal/controleer.mjs')).kijkNa();
  assert.deepEqual(fouten, []);
});

test('zonder keuze is het spel Nederlands, ook in een Engelse browser', () => {
  assert.equal(T.taal(), 'nl');
  assert.equal(t('naam'), 'Straatrace');
  assert.equal(t('desc', { n: 1, aantal: 'een' }).includes('een circuit tegen'), true);
  assert.equal(t('desc', { n: 4, aantal: 'vier' }).includes('vier circuits tegen'), true);
  assert.equal(t('verdiend', { e: 40 }), '€ 40 verdiend.');
  assert.equal(T.getal(1.25, 1), '1,3');
  assert.equal(T.getal(12345), '12345');
  assert.equal(T.snelheid(49.7), '50 km/u');
  assert.equal(T.afstand(1290), '1,3 km');
});

test('wisselen gaat zonder opnieuw te laden, en terug', async () => {
  const groep = t.groep('duel').delen;
  assert.equal(await T.zetTaal('en'), true);
  assert.equal(t('naam'), 'Street Race');
  assert.equal(t('verdiend', { e: 40 }), '€40 earned.');
  assert.equal(t('plaats', { nr: 2, rang: T.rang(2) }), '2nd place');
  assert.equal(T.rang(3) + T.rang(4), 'rdth');
  assert.equal(T.getal(1.5, 1), '1.5');
  assert.equal(T.snelheid(50), '50 km/h');
  assert.notEqual(t.groep('duel').delen, groep);
  await T.zetTaal('de');
  assert.equal(T.opsomming(['A', 'B', 'C']), 'A, B und C');
  assert.equal(T.getal(1.5, 1), '1,5');
  await T.zetTaal('fr');
  assert.equal(T.rang(1), 'er');
  assert.equal(await T.zetTaal('xx'), false);
  assert.equal(T.taal(), 'fr');
  await T.zetTaal('nl');
  assert.equal(t.groep('duel').delen, groep);
});

test('wat in een taal ontbreekt komt uit het Nederlands', async () => {
  const eigen = T.maakTaal('proef', { a: 'hallo {wie}', l: ['x'] }, import.meta.url);
  await T.zetTaal('en'); // tools/test/los/en.js bestaat niet
  assert.equal(eigen('a', { wie: 'jij' }), 'hallo jij');
  assert.equal(eigen('a'), 'hallo {wie}');
  assert.deepEqual(eigen.lijst('l'), ['x']);
  assert.equal(eigen('bestaat.niet'), 'bestaat.niet');
  await T.zetTaal('nl');
});
