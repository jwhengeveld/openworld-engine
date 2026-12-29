// De spoorlijn die uit de kaart wordt gemaakt: vloeiend, even lang als op de kaart, en nergens te steil.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Spoorkaart } from '../../../game/engine/spoor/kaart.js';
import { Baan } from '../../../game/engine/spoor/baan.js';
import { Vel } from '../../../game/engine/spoor/vel.js';
import { knipVak } from '../../../game/engine/spoor/land.js';

const K = new Spoorkaart(JSON.parse(readFileSync(new URL('../../../game/data/spoor.json', import.meta.url), 'utf8'))),
  baan = (a, b) => new Baan(K, K.route(K.vind(a).i, K.vind(b).i));

for (const [a, b] of [
  ['Utrecht Centraal', 'Culemborg'],
  ['Utrecht Centraal', 'Amsterdam Centraal'],
  ['Zwolle', 'Groningen'],
  ['Rotterdam Centraal', 'Dordrecht'],
  ['Arnhem Centraal', 'Nijmegen'],
])
  test(`${a} naar ${b} is een vloeiende lijn`, () => {
    const B = baan(a, b),
      p = {},
      q = {};
    assert.ok(Math.abs(B.L / B.bron - 1) < 0.01, `${B.L} tegen ${B.bron}`);
    let draai = 0,
      steil = 0,
      diep = 0,
      stap = 0;
    B.op(0, p);
    for (let s = 1; s < B.L; s += 1) {
      B.op(s, q);
      if (!B.keer.some(k => Math.abs(k - s) < 3)) {
        stap = Math.max(stap, Math.abs(Math.hypot(q.x - p.x, q.y - p.y) - 1));
        draai = Math.max(draai, Math.abs(Math.atan2(Math.sin(q.h - p.h), Math.cos(q.h - p.h))));
        /* naar een tunnel toe mag het steiler */ const h = Math.abs(q.z - p.z);
        if (q.z < 0.85) diep = Math.max(diep, h);
        else steil = Math.max(steil, h);
      }
      Object.assign(p, q);
    }
    assert.ok(stap < 0.05, `sprong van ${stap} m`);
    assert.ok(draai < 0.02, `knik van ${draai} rad per meter`);
    assert.ok(steil < 0.014, `helling ${steil}`);
    assert.ok(diep < 0.027, `helling naar een tunnel ${diep}`);
    for (let i = 1; i < B.stations.length; i++) assert.ok(B.stations[i].s > B.stations[i - 1].s);
  });
test('de Lek bij Culemborg krijgt een hoge brug', () => {
  const B = baan('Utrecht Centraal', 'Culemborg'),
    r = B.bruggen.filter(q => q.b - q.a > 500);
  assert.equal(r.length, 1);
  assert.ok(B.op((r[0].a + r[0].b) / 2).z > 7);
});
test('een kopstation op de route keert de trein om', () => {
  const S = K.stations;
  let n = 0;
  for (const d of K.diensten.slice(0, 200)) {
    const B = new Baan(K, K.overHaltes(d.h), new Set(d.h));
    n += B.keer.length;
    for (const k of B.keer)
      assert.ok(
        B.stations.some(q => Math.abs(q.s - k) < 25),
        S[d.h[0]].n
      );
  }
  assert.ok(n > 0);
});
test('een lange tunnel ligt onder de grond, met een open bak ervoor', () => {
  for (const [a, b, n] of [
    ['Rijswijk', 'Delft Campus', 'Delft'],
    ['Rotterdam Centraal', 'Rotterdam Zuid', 'Rotterdam Blaak'],
    ['Boxtel', 'Eindhoven Strijp-S', 'Best'],
    ['Hoofddorp', 'Amsterdam Zuid', 'Schiphol Airport'],
  ]) {
    // prettier-ignore
    const B = baan(a, b),
      s = B.stations.find(q => q.naam === n).s;
    assert.ok(B.brug(s)?.diep, n);
    /* het dak van de tunnel (6,6 m boven het spoor) blijft onder het maaiveld */
    for (const q of B.bruggen) if (q.diep) for (let i = q.a; i < q.b; i += 10) assert.ok(B.op(i).z < -6.9, `${n}: ${B.op(i).z}`); // prettier-ignore
    for (let i = 0; i < B.L; i += 10) if (B.op(i).z < 0.4) assert.ok(B.brug(i)?.diep || B.bak(i), `${n}: gat op ${i}`);
    for (const o of B.overwegen) assert.ok(B.op(o).z > 0.7, 'een overweg ligt gewoon op de grond');
  }
});
test('waar het spoor de grond in gaat is het land weg, en nergens anders', () => {
  const V = new Vel(),
    vlak = () => {
      let som = 0;
      for (let i = 0; i < V.i.length; i += 3) {
        const [a, b, c] = [0, 1, 2].map(k => V.i[i + k] * 3);
        som +=
          Math.abs((V.p[b] - V.p[a]) * (V.p[c + 2] - V.p[a + 2]) - (V.p[b + 2] - V.p[a + 2]) * (V.p[c] - V.p[a])) / 2;
      }
      return som;
    };
  V.plat({ p: [0, 0, 100, 0, 100, 60, 0, 60], d: [0, 1, 2, 0, 2, 3] }, 0.05);
  assert.ok(Math.abs(vlak() - 6000) < 1);
  V.uitsnijden([10, 20, 30, 40].map(x => [[x, 20], [x + 10, 20], [x + 10, 30], [x, 30]])); // prettier-ignore
  assert.ok(Math.abs(vlak() - 5600) < 1, `${vlak()} m²`);
});
test('een vlak dat over de rand van het kaartvak steekt wordt op de rand afgeknipt', () => {
  const r = knipVak([-300, 100, 200, 100, 200, 300, -300, 300]);
  assert.ok(Math.abs(Math.min(...r.filter((_, i) => !(i & 1))) + 0.05) < 1e-9);
  assert.equal(Math.max(...r.filter((_, i) => !(i & 1))), 200);
  const heel = [10, 10, 20, 10, 20, 20];
  assert.equal(knipVak(heel), heel, 'binnen het vak blijft alles zoals het is');
  assert.equal(knipVak([-300, 0, -200, 0, -200, 50]).length, 0);
});
