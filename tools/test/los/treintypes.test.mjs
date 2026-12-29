// Kloppen de treintypes: elke bak heeft de lengte uit de tabel, is niet te zwaar, kijkt met zijn vlakken naar buiten en past onder de draad; en krijgt elke dienst een trein?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './omgeving.mjs';

const { reizigersbak } = await import('../../../game/engine/spoor/bak.js');
const { TYPE, SOORT, typesVan, lengte, past, stelVoor } = await import('../../../game/engine/spoor/soorten.js');
const { stelVan } = await import('../../../game/engine/spoor/rooster.js');
const { Spoorkaart } = await import('../../../game/engine/spoor/kaart.js');

const TYPES = [...typesVan('intercity'), ...typesVan('sprinter')];
for (const type of TYPES)
  test(`${TYPE[type].naam}: maat, gewicht en vlakken`, () => {
    for (const kop of [true, false])
      for (const licht of [false, true]) {
        const g = reizigersbak(type, kop, licht),
          p = g.attributes.position.array,
          n = g.attributes.normal.array,
          I = g.index.array,
          L = kop ? TYPE[type].kop : TYPE[type].mid,
          wat = `${type} ${kop ? 'kop' : 'midden'}${licht ? ' licht' : ''}`;
        assert.ok(I.length / 3 < (licht ? 2500 : 15000), `${wat}: ${I.length / 3} driehoeken`);
        let om = 0,
          x0 = 0,
          x1 = 0,
          y1 = 0,
          z1 = 0;
        for (let i = 0; i < p.length; i += 3) {
          assert.ok(Number.isFinite(p[i] + p[i + 1] + p[i + 2] + n[i] + n[i + 1] + n[i + 2]), wat);
          x0 = Math.min(x0, p[i]);
          x1 = Math.max(x1, p[i]);
          y1 = Math.max(y1, p[i + 1]);
          z1 = Math.max(z1, Math.abs(p[i + 2]));
        }
        for (let i = 0; i < I.length; i += 3) {
          const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3],
            u = [0, 1, 2].map(k => p[b + k] - p[a + k]),
            v = [0, 1, 2].map(k => p[c + k] - p[a + k]),
            q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
          if (Math.hypot(...q) > 1e-7 && q[0] * n[a] + q[1] * n[a + 1] + q[2] * n[a + 2] < 0) om++;
        }
        assert.equal(om, 0, `${wat}: ${om} vlakken kijken naar binnen`);
        /* alleen de koppeling steekt voor de neus uit */ assert.ok(Math.abs(x0 + L / 2) < 0.05 && x1 - L / 2 < 0.3 && x1 - L / 2 > -0.05, `${wat}: ${x0} tot ${x1}`); // prettier-ignore
        assert.ok(y1 < 5.55 && z1 < 1.62, `${wat}: ${y1} hoog, ${z1} breed`);
      }
  });
test('de treinen zijn zo lang als de echte', () => {
  for (const [type, n, m] of [
    ['dubbeldekker', 4, 108.6],
    ['dubbeldekker', 6, 162.1],
    ['nieuw', 5, 110],
    ['nieuw', 8, 164.9],
    ['doorloop', 3, 80.6],
    ['doorloop', 4, 107.1],
    ['laagvloer', 3, 59.6],
    ['laagvloer', 4, 75.8],
    ['sprinter', 4, 69.4],
    ['sprinter', 6, 100.5],
  ])
    // prettier-ignore
    assert.ok(Math.abs(lengte(type, n) - m) < 1, `${type} ${n}: ${lengte(type, n)}`);
  assert.equal(past('dubbeldekker', 140), 4);
  assert.equal(past('dubbeldekker', 200), 6);
});
test('elke dienst krijgt een trein die erbij past', () => {
  const K = new Spoorkaart(JSON.parse(readFileSync(new URL('../../../game/data/spoor.json', import.meta.url)))),
    gezien = new Set();
  for (const d of K.diensten) {
    const { type, n } = stelVan(K, d);
    assert.ok(SOORT[TYPE[type].soort] && TYPE[type].n.includes(n), d.lijn);
    if (!/^R/.test(d.lijn)) assert.equal(TYPE[type].soort, d.soort, d.lijn);
    gezien.add(type);
  }
  assert.deepEqual([...gezien].sort(), [...TYPES].sort());
  assert.equal(stelVoor('sprinter', 'RS5', []).type, 'regio');
});
