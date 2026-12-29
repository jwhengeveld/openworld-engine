// Rekenwerk van de engine: hoeken, toeval met een vast begin, versies, de stuurknuppel.
import './omgeving.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const { clamp, lerp, smooth, angDiff, rng, hash2 } = await import('../../../game/engine/kern/staat.js');
const { radialDeadzone, steerCurve } = await import('../../../game/engine/kern/invoer/gevoelig.js');
const { vergelijkVersie } = await import('../../../game/engine/kern/updates.js');
const { weerstand } = await import('../../../game/engine/ov/rijmodel.js');
const bijna = (a, b, speling = 1e-9) => assert.ok(Math.abs(a - b) <= speling, `${a} is geen ${b}`);

test('clamp, lerp en smooth blijven binnen hun grenzen', () => {
  assert.equal(clamp(5, 0, 3), 3);
  assert.equal(clamp(-5, 0, 3), 0);
  assert.equal(lerp(10, 20, 0.25), 12.5);
  assert.equal(smooth(0, 1, -2), 0);
  assert.equal(smooth(0, 1, 9), 1);
  assert.equal(smooth(0, 1, 0.5), 0.5);
});

test('angDiff kiest altijd de kortste draai', () => {
  bijna(angDiff(3, -3), 2 * Math.PI - 6);
  for (let a = -20; a < 20; a += 0.7)
    for (let b = -20; b < 20; b += 0.9) {
      const d = angDiff(a, b);
      assert.ok(Math.abs(d) <= Math.PI + 1e-9);
      bijna(Math.sin(a + d), Math.sin(b));
    }
});

test('hetzelfde begin geeft hetzelfde toeval, een ander begin niet', () => {
  const rij = begin => Array.from({ length: 50 }, rng(begin));
  assert.deepEqual(rij(7), rij(7));
  assert.notDeepEqual(rij(7), rij(8));
  assert.ok(rij(7).every(x => x >= 0 && x < 1));
  assert.equal(hash2(3, -4), hash2(3, -4));
  assert.notEqual(hash2(3, -4), hash2(-4, 3));
});

test('de stuurknuppel: niets in het midden, vol aan de rand', () => {
  assert.deepEqual(radialDeadzone(0.05, 0.05), { x: 0, y: 0 });
  bijna(radialDeadzone(1, 0).x, 1);
  assert.equal(steerCurve(0), 0);
  bijna(steerCurve(1), 1);
  bijna(steerCurve(-0.4), -steerCurve(0.4));
  assert.ok(steerCurve(0.5) < 0.5, 'rond het midden stuurt hij rustiger');
});

test('versienummers vergelijken als getallen, niet als tekst', () => {
  assert.equal(vergelijkVersie('2.10.0', '2.9.9'), 1);
  assert.equal(vergelijkVersie('v1.0', '1.0.0'), 0);
  assert.equal(vergelijkVersie(undefined, '0.0.1'), -1);
});

test('een tram rolt zwaarder als hij harder gaat of een bocht rijdt', () => {
  assert.ok(weerstand(20, 0) > weerstand(5, 0));
  assert.ok(weerstand(5, 0.05) > weerstand(5, 0));
  assert.equal(weerstand(5, 0.05), weerstand(5, -0.05));
});
