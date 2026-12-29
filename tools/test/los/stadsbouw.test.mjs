// Een stad bouwen (engine/maak): vlakken, rasters en het pakketformaat. Er worden geen kaartgegevens opgehaald.
import './omgeving.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const M = await import('../../../game/engine/maak/meetkunde.js');
const { verdeel } = await import('../../../game/engine/maak/inrichting.js');
const inpak = await import('../../../game/engine/maak/pakker.js');
const uitpak = await import('../../../game/engine/wereld/tegel/pak.js');

const PLEIN = [0, 0, 10, 0, 10, 10, 0, 10],
  GAT = [4, 4, 4, 6, 6, 6, 6, 4];
const bijna = (a, b, speling = 1e-6) => assert.ok(Math.abs(a - b) <= speling, `${a} is geen ${b}`);

test('oppervlak, omtrek, binnen of buiten en zwaartepunt', () => {
  assert.equal(M.opp(PLEIN), 100);
  assert.deepEqual(M.doos([PLEIN]), [0, 0, 10, 10]);
  assert.equal(M.binnen([PLEIN, GAT], 2, 2), true);
  assert.equal(M.binnen([PLEIN, GAT], 5, 5), false, 'in het gat');
  assert.equal(M.binnen([PLEIN], 11, 5), false);
  const [x, y] = M.zwaar(PLEIN);
  bijna(x, 5);
  bijna(y, 5);
});

test('driehoeken vullen precies het vlak, ook met een gat', () => {
  const som = ({ p, d }) => {
    let s = 0;
    for (let i = 0; i < d.length; i += 3) s += M.opp(d.slice(i, i + 3).flatMap(k => [p[k * 2], p[k * 2 + 1]]));
    return s;
  };
  bijna(som(M.driehoeken([PLEIN])), 100);
  bijna(som(M.driehoeken([PLEIN, GAT])), 96);
});

test('de kleinste rechthoek om een gedraaid huis', () => {
  const draai = (x, y, h = 0.6) => [x * Math.cos(h) - y * Math.sin(h), x * Math.sin(h) + y * Math.cos(h)];
  const r = M.rechthoek([...draai(0, 0), ...draai(12, 0), ...draai(12, 7), ...draai(0, 7)]);
  bijna(r.L, 12);
  bijna(r.B, 7);
});

test('overbodige punten vallen weg, lange stukken worden verdeeld', () => {
  assert.deepEqual(M.dun([0, 0, 5, 0.01, 10, 0, 10, 10], 0.1), [0, 0, 10, 0, 10, 10]);
  const v = verdeel([0, 0, 10, 0], 3);
  for (let i = 2; i < v.length; i += 2) assert.ok(v[i] - v[i - 2] <= 3 + 1e-9);
  bijna(v.at(-2), 10);
});

test('een vlak in een raster zetten, lege plekken vullen en ertussenin aflezen', () => {
  const A = new Uint8Array(100);
  M.vul(A, 10, 10, 0, 10, 1, [[2, 2, 5, 2, 5, 6, 2, 6]], 7); // 3 bij 4 m
  assert.equal(A.filter(v => v === 7).length, 12);
  const B = new Float32Array(64).fill(NaN);
  B[9] = 3;
  M.vulLeeg(B, 8, 8);
  assert.ok(B.every(v => Math.abs(v - 3) < 1e-5));
  bijna(
    new M.Raster(
      Float32Array.from({ length: 16 }, (_, i) => i % 4),
      4,
      4,
      0,
      4,
      1
    ).op(2, 2),
    1.5
  );
});

test('dezelfde plek geeft altijd dezelfde stad', () => {
  const rij = begin => Array.from({ length: 20 }, M.toeval(begin));
  assert.deepEqual(rij(12), rij(12));
  assert.notDeepEqual(rij(12), rij(13));
});

test('wat de stadsbouw inpakt, leest het spel precies terug', () => {
  const n = 40,
    hoog = Int16Array.from({ length: n * 3 }, (_, i) => Math.sin(i) * 32000),
    klein = Uint8Array.from({ length: n * 2 }, (_, i) => (i * 37) & 255);
  const groot = Float64Array.from({ length: n * 2 }, (_, i) => Math.round(Math.cos(i) * 300000)),
    driehoek = Uint16Array.from([0, 1, 2, 1, 2, 3, 0, 3, 4]);
  const uit = new inpak.PakUit({ versie: 1 })
    .bij('hoog', inpak.vlak16(hoog, 3))
    .bij('klein', inpak.vlak8(klein, 2))
    .bij('groot', inpak.vlak24(groot, 2))
    .bij('driehoek', inpak.rij(driehoek));
  const P = new uitpak.Pak(uit.bytes().buffer),
    begin = naam => P.deel(naam)[0],
    leeg = a => new a.constructor(a.length);
  assert.equal(P.h.versie, 1);
  assert.ok(P.heeft('hoog') && !P.heeft('iets anders'));
  const h = leeg(hoog),
    k = leeg(klein),
    g = leeg(groot);
  uitpak.vlak16(P.b, begin('hoog'), n, 3, h);
  uitpak.vlak8(P.b, begin('klein'), n, 2, k);
  uitpak.vlak24(P.b, begin('groot'), n, 2, g);
  assert.deepEqual([h, k, g, uitpak.rij(P.b, begin('driehoek'), driehoek.length)], [hoog, klein, groot, driehoek]);
});
