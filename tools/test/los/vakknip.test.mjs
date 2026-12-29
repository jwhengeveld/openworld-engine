// Toetst het knippen van een groot model in vakken (lichte stand): er mag geen driehoek verdwijnen en grote onderdelen staan vooraan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SOORTEN, bol, vakknip } from '../../../game/engine/beeld/vakknip.js';

/** n losse vierkantjes langs de x-as, om en om 8 m en 10 cm groot */
const model = n => {
  const p = [],
    I = [];
  for (let i = 0; i < n; i++) {
    const m = i % 2 ? 0.1 : 8,
      o = i * 4;
    p.push(i * 10, 0, 0, i * 10 + m, 0, 0, i * 10 + m, m, 0, i * 10, m, 0);
    I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  return [new Uint32Array(I), new Float32Array(p)];
};
test('alle driehoeken komen precies een keer terug', () => {
  const [I, p] = model(40),
    L = vakknip(I, p, 3, 0, 40, 200, 0),
    drie = a => Array.from({ length: a.length / 3 }, (_, i) => a.slice(i * 3, i * 3 + 3).join());
  assert.ok(L.length > 5);
  assert.deepEqual(L.flatMap(v => drie([...v.I])).sort(), drie([...I]).sort());
});
test('grote onderdelen vooraan, en tot loopt op tot de hele lijst', () => {
  const [I, p] = model(10),
    [v] = vakknip(I, p, 3, 0, 1e6, 0, 0);
  assert.equal(v.tot[SOORTEN - 1], I.length);
  for (let s = 1; s < SOORTEN; s++) assert.ok(v.tot[s] >= v.tot[s - 1]);
  assert.ok([...v.I.slice(0, 30)].every(k => ((k / 4) | 0) % 2 === 0));
  assert.deepEqual(v.b.slice(0, 3), [0, 0, 0]);
});
test('de bol past om alle punten', () => {
  const [, p] = model(10),
    [x, y, z, r] = bol(p);
  for (let i = 0; i < p.length; i += 3) assert.ok(Math.hypot(p[i] - x, p[i + 1] - y, p[i + 2] - z) <= r + 1e-3);
});
