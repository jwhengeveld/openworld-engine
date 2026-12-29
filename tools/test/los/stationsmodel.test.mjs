// Elk station krijgt een model uit zijn gegevens: een soort die past, geen kapotte getallen, en niets dat over het eigen spoor staat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Spoorkaart } from '../../../game/engine/spoor/kaart.js';
import { Baan } from '../../../game/engine/spoor/baan.js';
import { Sporen, bouwStuk, STUK, dwars } from '../../../game/engine/spoor/strook.js';
import { Vel } from '../../../game/engine/spoor/vel.js';
import { meetEmplacement } from '../../../game/engine/spoor/emplacement.js';
import { stationsoort, spoornummer } from '../../../game/engine/spoor/stationsoort.js';
import { stationsgebouw } from '../../../game/engine/spoor/stationsbouw.js';

const K = new Spoorkaart(JSON.parse(readFileSync(new URL('../../../game/data/spoor.json', import.meta.url), 'utf8'))),
  st = n => K.vind(n).i,
  rit = i => {
    /* een korte rit van dit station naar zijn buur */ const b = K.route(i, K.buur[i][0].naar),
      baan = new Baan(K, b, new Set([i])),
      lijst = baan.stations.map((q, j) => ({ s: q.s, i: j, naam: q.naam, groot: K.stations[q.i].t, half: 90, soort: stationsoort(K, q.i), nr: { 1: '2', '-1': '1' } })); // prettier-ignore
    const sporen = new Sporen(baan, lijst);
    lijst.forEach((q, j) => (q.plan = meetEmplacement(K.emplacement(baan.stations[j].i), baan, q.s, sporen, q)));
    return { baan, sporen };
  };

test('de soorten passen bij de grootte', () => {
  const T = {};
  for (let i = 0; i < K.stations.length; i++) {
    if (K.keerpunt(i)) continue;
    const s = stationsoort(K, i);
    (T[s.maat] ||= []).push(K.stations[i].n);
    assert.ok(s.lang > 40 && s.lang < 1000, `${K.stations[i].n}: perron van ${s.lang} m`);
  }
  assert.deepEqual(Object.keys(T).sort(), ['dorp', 'halte', 'knoop', 'stad']);
  for (const [m, a, b] of [['knoop', 10, 50], ['stad', 30, 150], ['dorp', 80, 260], ['halte', 20, 200]]) assert.ok(T[m].length >= a && T[m].length <= b, `${m}: ${T[m].length}`); // prettier-ignore
  console.log(
    Object.entries(T)
      .map(([m, l]) => `${m} ${l.length}`)
      .join(', ')
  );
});
test('de tien grootste hebben elk een eigen vorm', () => {
  const N = ['Utrecht Centraal', 'Amsterdam Centraal', 'Rotterdam Centraal', 'Den Haag Centraal', 'Eindhoven Centraal', 'Zwolle', 'Arnhem Centraal', 'Groningen', 'Maastricht', 'Leiden Centraal']; // prettier-ignore
  assert.equal(new Set(N.map(n => stationsoort(K, st(n)).hal)).size, 10);
  assert.ok(stationsoort(K, st('Den Haag Centraal')).kop, 'Den Haag Centraal is een kopstation');
  assert.ok(!stationsoort(K, st('Culemborg')).kop, 'bij Culemborg rijdt de trein door');
});
test('elk station is te bouwen, heel en niet op het eigen spoor', () => {
  let meest = 0,
    los = 0;
  for (let i = 0; i < K.stations.length; i++) {
    /* zonder spoor in de kaart is er ook geen rit */ if (!K.buur[i].length) {
      console.log('los:', K.stations[i].n, K.stations[i].t);
      los++;
      continue;
    }
    const { baan, sporen } = rit(i),
      q = sporen.st[0],
      V = new Vel(),
      B = [],
      op = s => {
        const p = baan.op(s);
        return { p, D: dwars(p, 0, 0), sp: sporen.op(s), z: p.z };
      };
    stationsgebouw(V, q, op, B, false, false);
    const naam = K.stations[i].n;
    assert.ok(V.aantal > 0 && V.p.every(Number.isFinite), naam);
    assert.ok(V.n.every(Number.isFinite) && V.i.every(k => k < V.aantal), naam);
    assert.ok(
      B.every(b => b.p.every(Number.isFinite)),
      naam
    );
    meest = Math.max(meest, V.aantal);
    /* het profiel van de trein (1,55 m breed aan elke kant, tot 4,6 m hoog) blijft vrij, rond het midden waar de lijn recht is */
    const o = op(q.s);
    for (let k = 0; k < V.p.length; k += 3) {
      const dx = V.p[k] - o.p.x,
        dy = -V.p[k + 2] - o.p.y,
        u = dx * Math.cos(o.p.h) + dy * Math.sin(o.p.h),
        v = -dx * Math.sin(o.p.h) + dy * Math.cos(o.p.h);
      if (Math.abs(u) < 12 && V.p[k + 1] > o.z + 0.1 && V.p[k + 1] < o.z + 4.6) assert.ok(Math.abs(v) > 1.55, `${naam}: iets op ${v.toFixed(2)} m van het spoor, u ${u.toFixed(1)}, hoogte ${(V.p[k + 1] - o.z).toFixed(2)}, soort ${V.s[k]}, brug ${JSON.stringify(baan.brug(q.s))}, h ${(baan.op(q.s-12).h-baan.op(q.s+12).h).toFixed(3)}, sp ${o.sp}, kant ${q.kant}`); // prettier-ignore
    }
  }
  assert.ok(los < 3, `${los} zonder spoor`);
  assert.ok(meest < 120000, `${meest} hoekpunten`);
  console.log('zwaarste station:', meest, 'hoekpunten');
});
test('een stuk spoor met station bouwt als geheel, ook licht', () => {
  for (const n of ['Utrecht Centraal', 'Culemborg', 'Delft', 'Groningen'])
    for (const licht of [false, true]) {
      const { baan, sporen } = rit(st(n)),
        u = bouwStuk(Math.floor(sporen.st[0].s / STUK), { baan, sporen, licht, overweg: () => ({ dh: 0, b: 5.4 }) });
      assert.ok(u.vel.p.every(Number.isFinite), n);
    }
});
test('de andere sporen en perrons liggen naast het eigen spoor', () => {
  const E = rit(st('Utrecht Centraal')).sporen.st[0].plan;
  assert.ok(E.perrons.length >= 6, `${E.perrons.length} perrons`);
  assert.ok(E.sporen.length > 30, `${E.sporen.length} stukken spoor`);
  assert.ok(E.sporen.flat().every(([, v]) => Math.abs(v) > 1.9));
});
test('het spoornummer komt van de kaart', () => {
  const i = st('Culemborg'),
    s = K.stations[i];
  let N = new Set();
  for (let a = 0; a < 6.3; a += 0.1) for (const r of [2, 5, 9]) N.add(spoornummer(K, i, s.x + Math.cos(a) * r, s.y + Math.sin(a) * r)); // prettier-ignore
  assert.ok(N.has('1') || N.has('2'), [...N].join());
});
