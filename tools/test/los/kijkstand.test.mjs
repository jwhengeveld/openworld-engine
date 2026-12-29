import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STANDEN,
  begrensKijk,
  beeldhoek,
  loopRichting,
  optrek,
  rustigTempo,
  standVan,
  volgendeStand,
} from '../../../game/engine/speler/kijkstand.js';
import { kijkTempo, radialDeadzone } from '../../../game/engine/kern/invoer/gevoelig.js';

const bijna = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is niet ${b}`);

test('vooruit is waar je kijkt, opzij staat daar haaks op', () => {
  for (const yaw of [0, 1.3, -2.8]) {
    const v = loopRichting(0, 1, yaw),
      r = loopRichting(1, 0, yaw);
    bijna(v.x, -Math.sin(yaw));
    bijna(v.z, -Math.cos(yaw));
    bijna(v.x * r.x + v.z * r.z, 0);
    bijna(r.x, Math.cos(yaw));
    const s = loopRichting(1, 1, yaw);
    bijna(Math.hypot(s.x, s.z), 1);
  }
});

test('de camerawissel komt overal langs; gewapend zonder eigen lijf', () => {
  let s = 'achter';
  const gezien = [];
  for (let i = 0; i < STANDEN.length; i++) gezien.push((s = volgendeStand(s)));
  assert.deepEqual(new Set(gezien), new Set(STANDEN));
  assert.equal(volgendeStand('breed', true), 'achter');
  assert.equal(standVan(true, undefined, 'schouder'), 'ogen');
  assert.equal(standVan(false, 'lijf', 'schouder'), 'schouder');
});

test('beeldhoek en kijken omhoog en omlaag zijn begrensd', () => {
  assert.equal(beeldhoek(undefined, 'ogen'), 74);
  assert.equal(beeldhoek(200, 'ogen'), 100);
  assert.equal(beeldhoek(74, 'breed'), 92);
  assert.equal(begrensKijk(3), 1.2);
  assert.equal(begrensKijk(-3), -1.35);
});

test('uit eigen ogen trek je sneller op en sta je sneller stil dan erachter', () => {
  const dt = 1 / 60;
  assert.ok(optrek(dt, true) > optrek(dt, false) * 1.8);
  assert.ok(optrek(dt, true, true) > optrek(dt, true));
});

test('dode zone en kromme van de kijkstick', () => {
  assert.deepEqual(radialDeadzone(0.08, 0.05, 0.12), { x: 0, y: 0 });
  assert.ok(kijkTempo(0.5, 0).x < kijkTempo(1, 0).x * 0.4);
});

test('de rijcamera volgt de snelheid traag: gas los en vast schommelt nauwelijks', () => {
  const dt = 1 / 60;
  let v = 20,
    k = 20,
    laag = Infinity,
    hoog = -Infinity;
  for (let i = 0; i < 1200; i++) {
    v += (i % 120 < 72 ? 8 : -12) * dt;
    const was = k;
    k = rustigTempo(k, v, dt);
    assert.ok(Math.abs(k - was) <= 2 * dt + 1e-12);
    if (i > 600) {
      laag = Math.min(laag, k);
      hoog = Math.max(hoog, k);
    }
  }
  assert.ok(hoog - laag < 1.5, String(hoog - laag));
});
