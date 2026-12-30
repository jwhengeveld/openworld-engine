// Losse toets: de teksten in alle talen kloppen met elkaar, en t() kiest, vult in, telt en valt terug zoals docs/TAAL.md zegt.
import './omgeving.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.document = { documentElement: {}, querySelectorAll: () => [] };
const T = await import('../../../game/engine/kern/taal/taal.js');
const { t } = await import('../../../game/spellen/race/taal/index.js');
await T.taalKlaar();

test('Nederlands en Engels zijn compleet, met dezelfde invulvelden, niets is leeg of ongebruikt', async () => {
  const { fouten } = await (await import('../../taal/controleer.mjs')).kijkNa();
  assert.deepEqual(fouten, []);
});

test('zonder keuze volgt het spel de browser, met alleen talen die compleet zijn', async () => {
  const echt = Object.getOwnPropertyDescriptor(globalThis, 'navigator'),
    met = async (...languages) => {
      Object.defineProperty(globalThis, 'navigator', { value: { languages }, configurable: true });
      await T.taalKlaar();
      return T.taal();
    };
  assert.deepEqual(T.KLAAR, ['nl', 'en']);
  assert.equal(await met('nl-NL', 'en'), 'nl');
  assert.equal(await met('en-GB', 'nl'), 'en');
  assert.equal(await met('de-DE', 'nl'), 'nl'); // Duits is er nog niet: de volgende taal die hij leest
  assert.equal(await met('pl', 'de'), 'en');
  assert.equal(await met(), 'nl');
  Object.defineProperty(globalThis, 'navigator', echt || { value: undefined, configurable: true });
});

test('een bewaarde taal die nog niet af is telt niet mee', async () => {
  const oud = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'),
    echt = Object.getOwnPropertyDescriptor(globalThis, 'navigator'),
    met = async keuze => {
      Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => keuze }, configurable: true });
      await T.taalKlaar();
      return T.taal();
    };
  Object.defineProperty(globalThis, 'navigator', { value: { languages: ['nl'] }, configurable: true });
  assert.equal(await met('fr'), 'nl');
  assert.equal(await met('en'), 'en');
  assert.equal(await met(null), 'nl');
  Object.defineProperty(globalThis, 'localStorage', oud || { value: undefined, configurable: true });
  Object.defineProperty(globalThis, 'navigator', echt || { value: undefined, configurable: true });
});

test('geen Frans of Duits in de Nederlandse en Engelse teksten, en geen geweld in gewone spellen', async () => {
  const { readdirSync, existsSync } = await import('node:fs'),
    spel = new URL('../../../game/', import.meta.url),
    lees = async (map, c) =>
      existsSync(new URL(`${map}/${c}.js`, spel))
        ? T.plat((await import(new URL(`${map}/${c}.js`, spel))).default)
        : {},
    mappen = readdirSync(spel, { recursive: true }).filter(p => /(^|\/)taal$/.test(p) && existsSync(new URL(`${p}/nl.js`, spel))), // prettier-ignore
    vreemd = /\b(soleil|nuages|avec|une|pour|vous|dans|und|nicht|ist|eine|für|sonnig|bewölkt)\b/i,
    ruw = /\b(kill\w*|guns?|murder\w*|bullets?|blood\w*|shoot the \w+|corpses?|bombs?)\b/i,
    // deze woorden zijn in twee talen echt hetzelfde
    gelijk = new Set(['Wolken', 'Regen', 'Sirene', 'Auto', 'Driften', 'Drift', '{nr}{rang} place', 'version {v}']),
    fout = [];
  assert.ok(mappen.length > 20);
  for (const map of mappen) {
    const [nl, en, de, fr] = await Promise.all(['nl', 'en', 'de', 'fr'].map(c => lees(map, c)));
    for (const [c, L] of Object.entries({ nl, en }))
      for (const [k, v] of Object.entries(L)) {
        const tekst = JSON.stringify(v);
        if (vreemd.test(tekst)) fout.push(`${map} ${c} ${k}: ${tekst}`);
        // precies het woord uit een andere taal, terwijl het woord in de andere complete taal wel anders is
        for (const [ander, A] of Object.entries({ de, fr }))
          if (typeof v === 'string' && !gelijk.has(v) && A[k] === v && v !== (c === 'nl' ? en : nl)[k]) fout.push(`${map} ${c} ${k} is ${ander}: ${v}`); // prettier-ignore
        if (c === 'en' && !/spellen\/(zombie|gta|actie)\//.test(map) && ruw.test(tekst)) fout.push(`${map} ruw ${k}: ${tekst}`); // prettier-ignore
      }
  }
  assert.deepEqual(fout, []);
});

test('getallen, geld en meervoud in het Nederlands', async () => {
  await T.zetTaal('nl');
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

test('een taal die nog niet af is leent van het Engels', async () => {
  const { t: spel } = await import('../../../game/spellen/taal/index.js');
  const { default: en } = await import('../../../game/spellen/taal/en.js');
  await T.zetTaal('de');
  assert.equal(spel('tuner.soort.realistisch'), en.tuner['soort.realistisch'] ?? en.tuner.soort.realistisch);
  await T.zetTaal('nl');
});
