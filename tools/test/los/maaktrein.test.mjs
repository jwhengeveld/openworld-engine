// Treinen op een zelfgemaakte plek: losse stukken spoor worden één lijn, met het perron en de overweg op de goede plaats.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { treinen, grind, perrongrond } from '../../../game/engine/maak/trein.js';
import { Raster } from '../../../game/engine/maak/meetkunde.js';

const rail = p => ({ p, tags: { railway: 'rail', usage: 'main' } }),
  V = { x: -500, z: -500, w: 1000, h: 1000 },
  osm = [
    rail([-600, 0, -50, 0]),
    rail([200, 0, -50, 0]) /* andersom getekend */,
    rail([200, 0, 600, 0]),
    rail([-600, 4, 600, 4]),
    { p: [-50, 0, 0, -40, 100, -60], tags: { railway: 'rail', service: 'yard' } },
  ],
  rails = [0, 4].map(y => Array.from({ length: 200 }, (_, i) => [-495 + i * 5, y, 1]).flat()),
  kaart = {
    stations: [{ i: 0, n: 'Proefdorp', x: 100000, y: 400000 }],
    emplacement: () => ({
      perrons: [{ p: [-80, -1.7, 80, -1.7, 80, -6, -80, -6].map((v, i) => v + (i & 1 ? 4e5 : 1e5)) }],
    }),
  },
  K = () => ({
    V,
    edges: [{ k: 3, p: [150, -100, 1, 150, 0, 1, 150, 100, 1] }],
    W2: 2000,
    H2: 2000,
    kl: new Uint8Array(4e6).fill(10),
  });

test('twee doorgaande sporen, rechts rijdend, met een perron en één overweg', () => {
  const u = treinen(K(), osm, rails, kaart, [100000, 400000]);
  assert.equal(u.treinen.length, 2);
  for (const t of u.treinen) assert.ok(t.r.length / 3 > 190, 'loopt van rand tot rand');
  const op = y => u.treinen.find(t => t.r[1] === y),
    oost = t => t.r.at(-3) > t.r[0];
  assert.ok(oost(op(0)) && !oost(op(4)), 'het spoor van de andere kant op ligt links');
  const [p] = op(0).p;
  assert.equal(p[0], 'Proefdorp');
  assert.equal(p[3], 1, 'perron rechts');
  assert.ok(Math.abs(p[2] - p[1] - 160) < 12);
  assert.equal(op(4).p.length, 0);
  assert.equal(u.overwegen.length, 1);
  assert.ok(Math.abs(u.overwegen[0][0] - 150) < 1 && Math.abs(u.overwegen[0][1] - 2) < 1);
});
test('grind onder de rails en tegels op het perron, het water blijft water', () => {
  const k = K(),
    vak = (x, y) => (((-V.z - y) * 2) | 0) * 2000 + (((x - V.x) * 2) | 0);
  k.kl[vak(300, 0)] = 17;
  grind(k, osm, kaart, [100000, 400000]);
  assert.equal(k.kl[vak(-200, 0)], 19);
  assert.equal(k.kl[vak(0, -4)], 20);
  assert.equal(k.kl[vak(300, 0)], 17);
  assert.equal(k.kl[vak(300, 200)], 10);
  /* en als vlak, want zo wordt de grond getekend */ k.vl = [];
  k.kl.fill(10);
  k.kl[vak(300, 0)] = 17;
  grind(k, osm, kaart, [100000, 400000]);
  assert.ok(
    k.vl.length > 100 && k.vl.every(v => v.k === 19 && v.R[0].length >= 6 && v.R.flat().every(Number.isFinite))
  );
});
test('de grond steekt niet door het perron, en blijft ernaast zoals hij was', () => {
  const k = K(),
    w = 1040,
    A = new Float32Array(w * w);
  /* een perron van 0,9 meter hoog in de gemeten hoogte, met het spoor op 2 meter */ for (let r = 0; r < w; r++)
    for (let c = 0; c < w; c++) {
      const y = 520 - r - 0.5;
      A[r * w + c] = y > -9 && y < -1.5 ? 2.9 : 2;
    }
  k.land = new Raster(A, w, w, -520, 520, 1);
  grind(k, osm, kaart, [100000, 400000]);
  assert.ok(perrongrond(k, osm) > 400);
  assert.ok(k.land.op(0, -4) <= 2.3, `${k.land.op(0, -4)}`);
  assert.ok(Math.abs(k.land.op(300, -4) - 2.9) < 0.01);
});
