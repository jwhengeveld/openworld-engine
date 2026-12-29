// De treinen in de stad zijn die van het vertrekbord: op de goede minuut, op het goede spoor en de goede kant op.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Spoorkaart } from '../../../game/engine/spoor/kaart.js';
import { roosterVan, treinenLangs, uitrichting } from '../../../game/engine/spoor/rooster.js';

const K = new Spoorkaart(JSON.parse(readFileSync(new URL('../../../game/data/spoor.json', import.meta.url), 'utf8'))),
  st = n => K.vind(n),
  /* twee sporen door een station, in de richting van de lijn naar `naar`, met aan elk een perron */ stad = (
    n,
    naar
  ) => {
    const s = st(n),
      e = K.route(s.i, st(naar).i).stukken[0],
      [dx, dy] = uitrichting(K, e),
      rij = (k, om) => {
        const r = [];
        for (let u = -500; u <= 500; u += 5) {
          const q = om ? -u : u;
          r.push(dx * q - dy * k, dy * q + dx * k, 1);
        }
        return { r, p: [[n, 400, 600, 1, 1.72, 5]] };
      };
    return { S: [{ i: s.i }], sporen: [rij(-2, false), rij(2, true)], rd: [s.x, s.y] };
  };

test('Culemborg: elke trein van het bord heeft een spoor, naar de kant waar hij heen gaat', () => {
  const { S, sporen, rd } = stad('Culemborg', 'Houten Castellum'),
    R = roosterVan(K, S, sporen, rd),
    stopt = ti => R.get(ti).filter(q => !q.door);
  assert.equal(R.size, 2);
  assert.ok(stopt(0).length > 20 && stopt(1).length > 20, `${stopt(0).length} en ${stopt(1).length}`);
  /* alles wat tussen negen en elf op het bord staat rijdt ook echt, op dezelfde minuut */
  for (const q of K.vertrekken(S[0].i, 540, 99).filter(q => q.w < 120)) {
    const noord = q.via.concat(q.naar).includes(st('Houten').i) || q.d.h[q.i + 1] === st('Houten Castellum').i;
    assert.ok(
      stopt(noord ? 0 : 1).some(o => o.m === q.m),
      `${q.m} naar ${K.stations[q.naar].n}`
    );
  }
  assert.ok(
    R.get(0).some(q => q.door && q.ic),
    'intercity’s rijden voorbij'
  );
  assert.ok(R.get(0).every(q => q.m >= 0 && q.m < 1440));
});
test('een trein die voorbijrijdt komt langs tussen zijn twee haltes in', () => {
  const L = treinenLangs(K, st('Houten').i).filter(q => q.door);
  assert.ok(L.length > 40, `${L.length}`);
  assert.ok(L.every(q => Math.abs(Math.hypot(...q.h) - 1) < 1e-6 && !q.d.h.includes(st('Houten').i)));
});
test('zonder treinen geen rooster', () => {
  assert.equal(roosterVan(K, [], [], [0, 0]), null);
});
