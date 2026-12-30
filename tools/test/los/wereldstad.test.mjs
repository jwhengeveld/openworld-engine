// Een wereldstad (Berlijn, Boston) mag niet vastlopen: zoeken over een groot wegennet, overwegen, een traag vak en onderdelen van gebouwen.
import './omgeving.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { wegennet } from '../../../game/engine/maak/ov/lijn.js';
import { overwegen } from '../../../game/engine/maak/trein.js';
import { opTijd } from '../../../game/engine/maak/optijd.js';
import { gebouwen, meter } from '../../../game/engine/maak/gebouwen.js';

test('zoeken over een groot wegennet is snel, ook als het doel niet te halen is', () => {
  const n = 250, // 62.500 kruispunten
    W = [];
  for (let i = 0; i < n; i++) {
    W.push({ n: [...Array(n)].map((_, j) => `${i},${j}`), p: [...Array(n)].map((_, j) => [j * 10, i * 10]), een: 0 });
    W.push({ n: [...Array(n)].map((_, j) => `${j},${i}`), p: [...Array(n)].map((_, j) => [i * 10, j * 10]), een: 0 });
  }
  const net = wegennet(W),
    t = Date.now();
  assert.equal(net('0,0', ['weg'], 1e5), null);
  assert.equal(net('0,0', ['0,30'], 450).l, 300);
  assert.ok(Date.now() - t < 20000);
});
test('overwegen: ook met heel veel spoor en wegen snel en op de goede plek', () => {
  const r = [],
    edges = [];
  for (let x = 0; x <= 100000; x += 20) r.push(x, 0, 0);
  for (let i = 0; i < 3000; i++) edges.push({ k: 5, p: [i * 5 + 2, -10, 0, i * 5 + 2, 10, 0] });
  const t = Date.now(),
    uit = overwegen({ edges }, [{ r }]);
  assert.ok(Date.now() - t < 20000);
  assert.ok(uit.length > 100);
  assert.equal(uit[0][1], 0);
});
test('een traag of mislukt vak houdt het begin niet tegen', async () => {
  let keer = 0;
  const uit = await opTijd(3, i => (i === 0 ? (keer++ ? Promise.resolve('a') : Promise.reject(Error('druk'))) : i === 1 ? new Promise(() => {}) : Promise.reject(Error('stuk'))), { tot: 50, na: 50 }); // prettier-ignore
  assert.deepEqual(uit, ['a', null, null]);
});
test('onderdelen vervangen de omtrek die ze vullen, losse onderdelen doen niet mee', () => {
  const vak = (id, x, y, m, tags) => ({ id, type: 'way', tags, p: [x, y, x + m, y, x + m, y + m, x, y + m, x, y] }),
    L = gebouwen([vak(1, 0, 0, 20, { building: 'yes' }), vak(2, 0, 0, 18, { 'building:part': 'yes', height: '80' }), vak(3, 100, 100, 5, { 'building:part': 'yes' })]); // prettier-ignore
  assert.deepEqual(L.map(q => q.e.id), [2]); // prettier-ignore
  assert.ok(Math.abs(meter("10'") - 3.048) < 1e-9);
});
