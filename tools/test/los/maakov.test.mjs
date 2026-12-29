// Bus en tram in een live stad (engine/maak/ov): wegen op volgorde, knippen, haltes en tijden. Kleine vaste gegevens, geen netwerk.
import './omgeving.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordenen, wegennet, knip, zonder, opLijn, meters, schat, duur } from '../../../game/engine/maak/ov/lijn.js';
import {
  ritten,
  verdeelRitten,
  echteTijden,
  vertrekken,
  geschat,
  nummer,
} from '../../../game/engine/maak/ov/tijden.js';
import { openbaarVervoer, plaatsnaam } from '../../../game/engine/maak/ov.js';

const PT = { a: [0, 0], b: [100, 0], c: [200, 0], d: [300, 0], e: [400, 0], f: [200, 80], g: [300, 80] },
  w = (id, n, een = 0) => ({ id, n: [...n], p: [...n].map(k => PT[k]), een }),
  lang = P => Math.round(meters(P).at(-1));

test('wegen die andersom getekend of verwisseld zijn komen op volgorde', () => {
  const [q, ...rest] = ordenen([w(1, 'ab'), w(2, 'cb'), w(3, 'ed'), w(4, 'cd')]);
  assert.equal(rest.length, 0);
  assert.deepEqual(q.p, [PT.a, PT.b, PT.c, PT.d, PT.e]);
  assert.ok(q.begin);
});
test('een gat gaat over het wegennet, en anders begint een nieuw stuk', () => {
  const W = [w(1, 'ab'), w(2, 'bc'), w(3, 'cd'), w(4, 'de')],
    [q, ...rest] = ordenen([W[0], W[3]], wegennet(W));
  assert.equal(rest.length, 0);
  assert.equal(lang(q.p), 400);
  assert.equal(ordenen([W[0], W[3]], wegennet([W[0], W[3]])).length, 2);
  assert.equal(ordenen([W[0], { id: 9, buiten: true }, W[1]]).length, 2);
});
test('tegen de rijrichting in telt niet als weg', () => {
  const terug = [w(2, 'cb', 1), w(5, 'bf'), w(6, 'fc')],
    pad = wegennet([w(1, 'ab'), ...terug])('b', ['c'], 900);
  assert.equal(Math.round(pad.l), Math.round(Math.hypot(100, 80) + 80));
});
test('over een rotonde rijdt de lijn met de rijrichting mee, alleen het nodige stuk', () => {
  // linksom: zuid, oost, noord, west
  const R = { id: 7, een: 1, n: ['z', 'o', 'n', 'w', 'z'], p: [[0, -10], [10, 0], [0, 10], [-10, 0], [0, -10]] }, // prettier-ignore
    A = { id: 1, een: 0, n: ['x', 'z'], p: [[0, -100], [0, -10]] }, // prettier-ignore
    B = { id: 2, een: 0, n: ['w', 'y'], p: [[-10, 0], [-100, 0]] }; // prettier-ignore
  const heen = ordenen([A, R, B])[0].p,
    terug = ordenen([B, R, A])[0].p;
  assert.deepEqual(heen, [[0, -100], [0, -10], [10, 0], [0, 10], [-10, 0], [-100, 0]]); // prettier-ignore
  assert.deepEqual(terug, [[-100, 0], [-10, 0], [0, -10], [0, -100]]); // prettier-ignore
});
test('knippen gebeurt precies op de rand', () => {
  const L = knip([[-50, 0], [50, 0], [50, 200], [80, 200], [80, 50]], [0, -100, 100, 100]); // prettier-ignore
  assert.equal(L.length, 2);
  assert.deepEqual(L[0], { p: [[0, 0], [50, 0], [50, 100]], begin: false, eind: false }); // prettier-ignore
  assert.deepEqual(L[1], { p: [[80, 100], [80, 50]], begin: false, eind: true }); // prettier-ignore
});
test('een lijn door een gebouw valt in stukken', () => {
  const L = zonder({ p: [[0, 0], [100, 0]], begin: true, eind: true }, x => x > 40 && x < 60); // prettier-ignore
  assert.equal(L.length, 2);
  assert.ok(L[0].begin && !L[0].eind && !L[1].begin && L[1].eind);
});
test('haltes liggen steeds verder op de lijn, wat niet past blijft weg', () => {
  const h = (x, y) => ({ perron: [x, y] }),
    L = opLijn([[0, 0], [400, 0]], [h(50, -4), h(300, -4), h(150, -4), h(380, -4), h(200, 90)]); // prettier-ignore
  assert.equal(L.length, 3);
  assert.ok(L.every((q, i) => !i || q.s > L[i - 1].s));
  assert.ok(L.every(q => q.zij > 0)); // onder een lijn naar het oosten is rechts
});
test('geschatte rijtijden zijn geloofwaardig en lopen op', () => {
  const T = schat([0, 400, 800, 1600], () => 50);
  assert.ok(T.every((q, i) => q[1] >= q[0] && (!i || q[0] > T[i - 1][1])));
  const v = 1600 / T.at(-1)[0];
  assert.ok(v > 3.5 && v < 10, `gemiddeld ${v.toFixed(1)} m/s`);
  assert.ok(schat([0, 400, 800], () => 50, 'bus', 120).at(-1)[0] > schat([0, 400, 800], () => 50).at(-1)[0]);
});
test('tijden uit de bron lezen', () => {
  assert.deepEqual(['00:15', '01:00:00', 'PT15M', '15', '10-20', 'vaak', undefined].map(duur), [900, 3600, 900, 900, 900, 0, 0]); // prettier-ignore
  assert.deepEqual([nummer('T 1', true), nummer('007'), nummer('12a')], ['1', '7', '12A']);
});
test('echte ritten komen bij de goede richting en geven rijtijd en vertrek', () => {
  const v = (id, t, x) => ({ deel: 0, id, lijn: '4', tram: false, naar: '', t, x, y: 0 }),
    R = ritten([
      v('r1', 39600 + 300, 0),
      v('r1', 39600 + 420, 500),
      v('r2', 39600 + 600, 500),
      v('r2', 39600 + 780, 0),
    ]),
    H = [{ x: 0, y: 5 }, { x: 500, y: 5 }], // prettier-ignore
    A = [{ H }, { H: [...H].reverse() }];
  verdeelRitten(A, R.get('bus|4'));
  assert.deepEqual(
    A.map(a => a.echt.length),
    [1, 1]
  );
  const T = echteTijden(A[0].echt, [[0, 0], [60, 75]], [0, 500]); // prettier-ignore
  assert.deepEqual(T, [[0, 0], [120, 120]]); // prettier-ignore
  const Z = vertrekken(A[0].echt, T);
  assert.equal(Z.w.length, 10); // van 9 tot 19 uur, elk uur om vijf over
  assert.ok(Z.w.every(t => t % 3600 === 300));
  assert.equal(Z.z.length, 0);
});
test('een nachtbus rijdt alleen na middernacht', () => {
  assert.ok(geschat('nacht').w.every(t => t < 5 * 3600));
  assert.ok(geschat('stad').w.every(t => t >= 6 * 3600));
});
test('plaatsnamen', () => {
  assert.equal(plaatsnaam('Gent Korenmarkt', 'Gent'), 'Korenmarkt');
  assert.equal(plaatsnaam('Utrecht Centraal', 'Utrecht'), 'Utrecht Centraal');
  assert.equal(plaatsnaam('Zeist, Station', 'Utrecht'), 'Zeist Station');
  assert.equal(plaatsnaam('Utrecht, Neude', 'Utrecht'), 'Neude');
});

// ---- een proefstadje van 1 bij 1 km met één straat, en een lijn die de kaart af rijdt
const la = 0,
  straat = { type: 'way', id: 10, nodes: [1, 2], p: [-700, 0, 700, 0], tags: { highway: 'residential' } },
  stadje = () => ({
    V: { x: -500, z: -500, w: 1000, h: 1000 },
    names: ['', 'Dorpsstraat'],
    ding: {},
    wie: () => null,
    baan: () => false,
    opTop: () => 0,
    op: (x, y) => (Math.abs(y) < 3 ? 1 : Math.abs(y) < 7 ? 5 : 10),
    land: { op: () => la },
    dichtst: (x, y, f, max) => {
      const e = { k: 3, o: 0, n: 1 };
      return f(e) && Math.abs(y) < max ? { e, d: Math.abs(y) } : null;
    },
  }),
  halte = (id, x, name) => ({ type: 'node', id, la: -5, lo: x, tags: { highway: 'bus_stop', name } }),
  lijn = (ref, stops, tags) => ({
    type: 'relation',
    id: ref * 100,
    tags: { type: 'route', route: 'bus', ref: String(ref), from: 'Proefdorp, Kerk', to: 'Verweg, Station', ...tags },
    members: [...stops.map(s => ({ type: 'node', ref: s, role: 'platform' })), { type: 'way', ref: 10, role: '' }],
  }),
  naar = (y, x) => [x, y];
test('een buslijn krijgt haltes op de stoep, een halte bij de rand en geschatte tijden', () => {
  const R = [halte(1, -200, 'Kerk'), halte(2, 100, ''), lijn(5, [1, 2]), lijn(6, [1])],
    u = openbaarVervoer(stadje(), [straat], R, null, 'Proefdorp', naar);
  assert.deepEqual([u.verslag.gevonden, u.verslag.bruikbaar], [2, 1]);
  assert.match(u.verslag.weg.join(), /bus 6 naar Verweg, Station: maar één halte/);
  assert.deepEqual(u.ov.haltes.map(h => h[0]), ['Kerk', 'Dorpsstraat', 'Richting Verweg Station']); // prettier-ignore
  assert.ok(
    u.ov.haltes.every(h => h[2] < -3 && h[2] > -7),
    'op de stoep, rechts van de weg'
  );
  const [, bestemming, h, g] = u.ov.patronen[0];
  assert.equal(bestemming, 'Verweg Station');
  assert.equal(h[0], -1);
  assert.equal(h.at(-2), -1);
  assert.equal(h.at(-1), 1000);
  assert.equal(
    g.filter((_, i) => i % 3 === 0).reduce((a, b) => a + b, 0),
    5000
  ); // van rand tot rand, in decimeters
  assert.ok(u.ov.geschat);
  assert.equal(u.ov.ritten.length % 5, 0);
  assert.equal(u.ov.dagen.length, 7);
  assert.ok(u.ov.tijden[0].every((t, i, T) => !i || t >= T[i - 1]));
  assert.deepEqual(u.bussen, ['5  Verweg Station', 'Geen dienst']);
});
test('met één halte rijdt de bus tot de rand, als er niets beters is', () => {
  const u = openbaarVervoer(stadje(), [straat], [halte(1, 0, 'Kerk'), lijn(5, [1])], null, 'Proefdorp', naar);
  assert.deepEqual(u.ov.haltes.map(h => h[0]), ['Kerk', 'Richting Verweg Station']); // prettier-ignore
});
test('zonder bruikbare lijn komt er niets', () => {
  const u = openbaarVervoer(stadje(), [straat], [halte(1, 400, 'Kerk'), lijn(5, [1])], null, 'Proefdorp', naar);
  assert.equal(u.ov, null);
});
