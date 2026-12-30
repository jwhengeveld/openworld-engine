// Het rekenwerk van Spinnenmodus: de lijn rekt niet, er komt vanzelf geen energie bij, en 30 of 120 beelden per seconde geven dezelfde baan.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../../../game/spellen/daklijn/beweging.js';
import { beste } from '../../../game/spellen/daklijn/kies.js';
import { maakRoute, richttijd, sterren } from '../../../game/spellen/daklijn/route.js';

const vlak = { vloer: () => 0, muur: () => false, binnen: () => false };
const niets = { mx: 0, mz: 0, ren: false, spring: false, springVast: false };
/** een huis van x = 10 tot 20, 12 m hoog, met de gevel als muur op x = 10 */
const huis = {
  vloer: (x, z, y) => (x >= 10 && x <= 20 && y >= 10.9 ? 12 : 0),
  muur(p, r, y, h, n) {
    if (y + 0.35 > 12 || y + h < 0 || Math.abs(p.x - 10) >= r) return false;
    const kant = p.x < 10 ? -1 : 1;
    p.x = 10 + kant * r;
    n.x = kant;
    n.z = 0;
    return true;
  },
  binnen: () => false,
};
function hang() {
  const s = B.nieuw(0, 15, 0);
  s.fase = 'lucht';
  s.vz = 4;
  B.vast(s, { x: 14, y: 30, z: 0 }, 0);
  return s;
}

test('de lijn wordt nooit langer dan zijn lengte, ook niet met inkorten en sturen', () => {
  const s = hang();
  for (let i = 0; i < 600; i++) {
    B.stap(s, { ...niets, mx: 1, springVast: i > 200 && i < 300 }, vlak, 1 / 60);
    const d = Math.hypot(s.x - s.anker.x, s.y + B.HART - s.anker.y, s.z - s.anker.z);
    assert.ok(d <= s.L + 1e-6, `stap ${i}: ${d} > ${s.L}`);
  }
});

test('zonder iets te doen komt er geen energie bij', () => {
  const s = hang();
  const energie = () => (s.vx ** 2 + s.vy ** 2 + s.vz ** 2) / 2 + B.G9 * s.y;
  while (s.L > s.wil) B.stap(s, niets, vlak, 1 / 60); // eerst het vanzelf inkorten
  let was = energie();
  for (let i = 0; i < 1200; i++) {
    B.stap(s, niets, vlak, 1 / 60);
    assert.ok(energie() <= was + 1e-6, `stap ${i}: ${energie()} > ${was}`);
    was = energie();
  }
});

test('dezelfde baan bij 30 en 120 beelden per seconde', () => {
  const loop = hz => {
    const s = hang();
    for (let i = 0; i < hz * 3; i++) {
      const t = i / hz;
      if (t >= 2 && s.fase === 'lijn') B.losLaten(s);
      B.stap(s, { ...niets, mz: t < 1 ? 1 : 0 }, vlak, 1 / hz);
    }
    return s;
  };
  const a = loop(30),
    b = loop(120);
  for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz']) assert.ok(Math.abs(a[k] - b[k]) < 1e-6, `${k}: ${a[k]} / ${b[k]}`);
});

test('tegen de gevel op en over de dakrand, zonder er doorheen te gaan', () => {
  const s = B.nieuw(8, 0, 0);
  for (let i = 0; i < 600 && !(s.fase === 'grond' && s.y > 11); i++) {
    B.stap(s, { ...niets, mx: 1 }, huis, 1 / 60);
    if (s.y < 10.9) assert.ok(s.x < 10, `in het huis: x ${s.x} y ${s.y}`);
  }
  assert.equal(s.y, 12);
  assert.ok(s.x > 10);
});

test('afzetten van de gevel gaat ervandaan', () => {
  const s = B.nieuw(8, 0, 0);
  for (let i = 0; i < 40; i++) B.stap(s, { ...niets, mx: 1 }, huis, 1 / 60);
  assert.equal(s.fase, 'muur');
  B.stap(s, { ...niets, spring: true }, huis, 1 / 60);
  assert.equal(s.fase, 'lucht');
  assert.ok(s.vx < -5 && s.vy > 5);
});

test('een harde val wordt een rol, nooit onder de grond', () => {
  const s = B.nieuw(0, 40, 0);
  s.fase = 'lucht';
  s.vx = 5;
  let rol = false;
  for (let i = 0; i < 300; i++) {
    B.stap(s, niets, vlak, 1 / 60);
    assert.ok(s.y >= 0);
    rol ||= s.gebeurd === 'rol';
  }
  assert.ok(rol);
  assert.equal(s.fase, 'grond');
});

test('de lijn kiest een punt vooruit en boven je, en niets als er niets is', () => {
  const L = [
    { x: -15, y: 12, z: 0, soort: 'rand' },
    { x: 14, y: 12, z: 0, soort: 'rand' },
    { x: 14, y: 1, z: 0, soort: 'rand' },
    { x: 90, y: 30, z: 0, soort: 'rand' },
  ];
  assert.equal(
    beste(L, 4, 0, 0, 0, 1, 0, 0, 48, () => true),
    L[1]
  );
  assert.equal(
    beste(L, 4, 0, 0, 0, 1, 0, 0, 48, () => false),
    null
  );
  assert.equal(
    beste(L, 0, 0, 0, 0, 1, 0, 0, 48, () => true),
    null
  );
});

test('route van dak naar dak, en de sterren', () => {
  let z = 7;
  const kans = () => (z = (z * 16807) % 2147483647) / 2147483647;
  const route = maakRoute(0, 0, () => ({ h: 9, op: 9 }), 5, kans);
  assert.equal(route.length, 5);
  assert.equal(maakRoute(0, 0, () => null, 5, kans).length, 0);
  const r = richttijd(0, 0, route);
  assert.deepEqual([sterren(r - 1, r), sterren(r * 1.2, r), sterren(r * 2, r)], [3, 2, 1]);
});
