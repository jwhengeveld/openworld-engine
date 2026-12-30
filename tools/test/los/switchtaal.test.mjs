// Getallen, datums, meervoud en sorteren op de Switch geven hetzelfde als een browser met taaltabellen (tools/switch/taal.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as eigen from '../../switch/taal.js';

const TALEN = ['nl', 'en-GB', 'de', 'fr'],
  zelfde = (soort, opties, waarden, doe) => {
    for (const t of TALEN)
      for (const o of opties)
        for (const w of waarden)
          assert.equal(doe(new eigen[soort](t, o), w), doe(new Intl[soort](t, o), w), `${soort} ${t} ${JSON.stringify(o)} ${w}`); // prettier-ignore
  };
test('getallen, meervoud en opsommingen', () => {
  const getallen = [0, 0.05, 1, 1.25, 2, 3, 11, 12, 13, 21, 22, 23, 101, 1234.5, -3.4, 1234567];
  zelfde('NumberFormat', [0, 1, 2].flatMap(d => [true, false].map(useGrouping => ({ minimumFractionDigits: d, maximumFractionDigits: d, useGrouping }))), getallen.filter(n => n !== 1.25 && n !== 1234.5), (f, w) => f.format(w)); // prettier-ignore
  zelfde('PluralRules', [{}, { type: 'ordinal' }], getallen.filter(Number.isInteger).filter(n => n < 1e6), (f, w) => f.select(w)); // prettier-ignore
  zelfde('ListFormat', [{ type: 'conjunction' }, { type: 'disjunction' }], [[], ['a'], ['a', 'b'], ['a', 'b', 'c']], (f, w) => f.format(w)); // prettier-ignore
});
test('datums, en de klok van Nederland door de zomertijd heen', () => {
  const dagen = [];
  for (let m = 0; m < 12; m++) dagen.push(Date.UTC(2026, m, 1 + m * 2, 13, 5, 9));
  zelfde('DateTimeFormat', [{ day: 'numeric', month: 'long', timeZone: 'UTC' }, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }], dagen, (f, w) => f.format(w)); // prettier-ignore
  const o = { timeZone: 'Europe/Amsterdam', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }, // prettier-ignore
    delen = (f, w) => JSON.stringify(Object.fromEntries(f.formatToParts(w).filter(p => p.type !== 'literal').map(p => [p.type, +p.value]).sort())); // prettier-ignore
  for (const j of [2026, 2027]) for (const m of [2, 9]) for (let u = 0; u < 24 * 31; u += 1) dagen.push(Date.UTC(j, m, 1, u)); // prettier-ignore
  zelfde('DateTimeFormat', [o], dagen, delen);
  assert.throws(() => new eigen.DateTimeFormat('nl', { timeZone: 'Mars/Basis' }), RangeError);
});
test('landnamen, accenten en volgorde', () => {
  const { landen, accenten } = eigen.maakTabellen(),
    normalize = eigen.maakNormalize(accenten);
  assert.equal(landen.nl.DE, 'Duitsland');
  assert.equal(landen.fr.NL, 'Pays-Bas');
  for (const s of ['Zürich', 'Łódź', 'café ’s-Gravenhage', 'Tiếng Việt', 'IJsselstein'])
    for (const v of ['NFD', 'NFC']) {
      assert.equal(normalize.call(s, v), s.normalize(v));
      assert.equal(normalize.call(s.normalize('NFD'), v), s.normalize(v));
    }
  const L = ['Zeist', 'Éde', 'Ede', 'ameland', 'Utrecht 10', 'Utrecht 9', 'Breda'];
  assert.deepEqual([...L].sort((a, b) => eigen.vergelijk(a, b, { numeric: true })), [...L].sort((a, b) => a.localeCompare(b, 'nl', { numeric: true }))); // prettier-ignore
});
