// De spoorlijn die uit de kaart wordt gemaakt: vloeiend, even lang als op de kaart, en nergens te steil.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Spoorkaart } from '../../../game/engine/spoor/kaart.js';
import { Baan } from '../../../game/engine/spoor/baan.js';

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
      stap = 0;
    B.op(0, p);
    for (let s = 1; s < B.L; s += 1) {
      B.op(s, q);
      if (!B.keer.some(k => Math.abs(k - s) < 3)) {
        stap = Math.max(stap, Math.abs(Math.hypot(q.x - p.x, q.y - p.y) - 1));
        draai = Math.max(draai, Math.abs(Math.atan2(Math.sin(q.h - p.h), Math.cos(q.h - p.h))));
        steil = Math.max(steil, Math.abs(q.z - p.z));
      }
      Object.assign(p, q);
    }
    assert.ok(stap < 0.05, `sprong van ${stap} m`);
    assert.ok(draai < 0.02, `knik van ${draai} rad per meter`);
    assert.ok(steil < 0.014, `helling ${steil}`);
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
