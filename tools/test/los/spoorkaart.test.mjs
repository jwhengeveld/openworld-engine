// De spoorkaart van Nederland: afstanden, volgorde van stations, reistijden en vertrekken.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { Spoorkaart } from '../../../game/engine/spoor/kaart.js';

const pad = new URL('../../../game/data/spoor.json', import.meta.url),
  K = new Spoorkaart(JSON.parse(readFileSync(pad, 'utf8'))),
  st = n => K.vind(n).i,
  namen = r => r.via.map(i => K.stations[i].n),
  route = (a, b) => K.route(st(a), st(b));

test('de kaart is compleet en klein', () => {
  assert.ok(K.stations.length > 380 && K.stations.length < 430, `${K.stations.length} stations`);
  assert.ok(K.km > 2300 && K.km < 3200, `${K.km} km`);
  assert.ok(gzipSync(readFileSync(pad)).length < 500e3 && statSync(pad).size < 1e6);
  /* elk station hangt aan het net */
  const gezien = new Set([st('Utrecht Centraal')]),
    rij = [...gezien];
  while (rij.length)
    for (const e of K.buur[rij.pop()])
      if (!gezien.has(e.naar)) {
        gezien.add(e.naar);
        rij.push(e.naar);
      }
  assert.ok(gezien.size > K.stations.length - 3, `${K.stations.length - gezien.size} stations liggen los`);
});
test('Utrecht Centraal naar Culemborg', () => {
  const r = route('Utrecht Centraal', 'Culemborg');
  assert.ok(r.m > 16500 && r.m < 20000, `${r.m} m`);
  assert.deepEqual(namen(r).slice(0, 2), ['Utrecht Centraal', 'Utrecht Vaartsche Rijn']);
  const n = namen(r);
  assert.ok(n.indexOf('Houten') > 0 && n.indexOf('Houten') < n.indexOf('Houten Castellum'));
  assert.equal(n.at(-1), 'Culemborg');
});
test('Utrecht naar Amsterdam en Zwolle naar Groningen', () => {
  const a = route('Utrecht Centraal', 'Amsterdam Centraal');
  assert.ok(a.m > 34000 && a.m < 42000, `${a.m} m`);
  const n = namen(a);
  assert.ok(n.indexOf('Breukelen') < n.indexOf('Abcoude') && n.indexOf('Abcoude') < n.indexOf('Amsterdam Amstel'));
  const g = route('Zwolle', 'Groningen');
  assert.ok(g.m > 98000 && g.m < 110000, `${g.m} m`);
  const z = namen(g);
  for (const [p, q] of [
    ['Meppel', 'Hoogeveen'],
    ['Hoogeveen', 'Beilen'],
    ['Beilen', 'Assen'],
    ['Assen', 'Haren'],
  ])
    assert.ok(z.indexOf(p) > 0 && z.indexOf(p) < z.indexOf(q), `${p} voor ${q}`);
});
test('elk lijnstuk sluit aan op zijn stations', () => {
  for (const [k, l] of K.lijnen.entries()) {
    const p = K.lijn(k),
      a = K.stations[l.a],
      b = K.stations[l.b];
    assert.ok(Math.hypot(p[0] - a.x, p[1] - a.y) < 400, a.n);
    assert.ok(Math.hypot(p.at(-2) - b.x, p.at(-1) - b.y) < 400, b.n);
    const o = K.lijn(k, true);
    assert.equal(o[0], p.at(-2));
  }
});
test('reistijden en vertrekken kloppen ongeveer', () => {
  const R = K.rechtstreeks(st('Culemborg')),
    u = R.get(st('Utrecht Centraal'));
  assert.ok(u && u.min >= 14 && u.min <= 25, `${u?.min} minuten`);
  assert.ok(u.keer > 30);
  const V = K.vertrekken(st('Culemborg'), 9 * 60, 6);
  assert.equal(V.length, 6);
  assert.ok(V[0].w <= 30 && V.every((v, i) => !i || v.w >= V[i - 1].w));
});
test('overdag kun je binnen een half uur weg', () => {
  for (const [a, b, soort] of [
    ['Culemborg', 'Geldermalsen', 'sprinter'],
    ['Utrecht Centraal', 'Amsterdam Centraal', 'intercity'],
    ['Zwolle', 'Groningen', 'intercity'],
    ['Maastricht', 'Eindhoven Centraal', 'intercity'],
  ])
    for (const uur of [9, 13, 17]) {
      const r = K.trein(st(a), st(b), soort, uur * 60);
      assert.ok(r && r.wacht <= 31, `${a} om ${uur} uur: ${r?.wacht} minuten wachten`);
      assert.equal(r.d.h[r.j], st(b));
    }
});
test('een reis met overstap', () => {
  const r = K.reis(st('Culemborg'), st('Groningen'));
  assert.ok(r && r.length >= 2 && r.length <= 3);
  assert.equal(r[0].d.h[r[0].j], r[1].d.h[r[1].i]);
  assert.ok(K.overHaltes(r[0].d.h.slice(r[0].i, r[0].j + 1)).m > 15000);
});
test('elke dienst heeft een weg over het net', () => {
  for (const d of K.diensten) {
    const r = K.overHaltes(d.h);
    assert.ok(r, d.lijn);
    assert.equal(r.via.length, r.stukken.length + 1);
  }
});
test('Utrecht Maliebaan is te bereiken: de trein keert onderweg om', () => {
  const D = K.diensten.filter(d => d.h.includes(st('Utrecht Maliebaan')));
  assert.ok(D.length >= 2);
  for (const d of D) {
    const r = K.overHaltes(d.h),
      k = r.via.filter(i => K.keerpunt(i));
    assert.equal(k.length, 1);
    assert.ok(r.m > 8000 && r.m < 10000, `${r.m} m`);
    assert.ok(!d.h.some(i => K.keerpunt(i)), 'het keerpunt is geen halte');
  }
  const m = K.stations[st('Utrecht Maliebaan')];
  assert.ok(!K.rond(m.x, m.y, 5000).some(q => K.keerpunt(q.s.i)));
});
