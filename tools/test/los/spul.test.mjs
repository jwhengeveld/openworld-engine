// Losse voorwerpen: stuiteren dooft uit, niets zakt door de grond, en wat stilligt gaat slapen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { beweeg, bots, steun, omhoog, GEWOON } from '../../../game/engine/leven/spul/natuurkunde.js';

const maak = (s, o = {}) => {
  const v = {
    s: { ...GEWOON, ...s },
    x: 0,
    y: 1,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    q: [0, 0, 0, 1],
    w: [0, 0, 0],
    t: 0,
    stil: 0,
    slaapt: false,
    ...o,
  };
  return v;
};
const wereld = (o = {}) => ({ grond: () => ({ h: 0, c: 5 }), water: g => g.c === 17, muur: () => false, ...o }),
  bal = { vorm: 'bol', maat: [0.11, 0.11, 0.11], kg: 0.43, stuiter: 0.7, rol: 0.5 },
  kliko = { maat: [0.29, 0.53, 0.37], kg: 14 };
/** laat het lopen tot het slaapt; f kijkt bij elke stap mee */
const loop = (o, W, sec = 30, f, dt = 1 / 60) => {
  let t = 0;
  while (t < sec && !o.slaapt) {
    beweeg(o, dt, W);
    f?.(o, t);
    t += dt;
  }
  return t;
};

test('een bal stuitert steeds lager en komt tot rust', () => {
  const o = maak(bal, { y: 2 }),
    toppen = [];
  let vorige = 0;
  loop(o, wereld(), 30, q => {
    if (vorige > 0 && q.vy <= 0) toppen.push(q.y);
    vorige = q.vy;
  });
  assert.ok(o.slaapt, 'slaapt');
  assert.ok(toppen.length >= 3, 'stuitert een paar keer');
  for (let i = 1; i < toppen.length; i++) assert.ok(toppen[i] <= toppen[i - 1] + 1e-6);
  assert.ok(Math.abs(o.y - 0.11) < 0.01, 'ligt op de grond');
});

test('niets komt onder de grond, ook niet bij grote stappen en op een helling', () => {
  const W = wereld({ grond: x => ({ h: Math.sin(x * 0.3) * 0.8, c: 10 }) });
  for (const s of [bal, kliko, { vorm: 'rol', maat: [0.033, 0.06, 0.033], kg: 0.05 }])
    for (const dt of [1 / 120, 1 / 60, 1 / 20]) {
      const o = maak(s, { y: 3, vx: 11, vy: 5, vz: -4, w: [3, 1, -6] });
      loop(
        o,
        W,
        12,
        q => assert.ok(q.y >= W.grond(q.x).h + steun(q) - 1e-6, `${JSON.stringify(s)} zakt weg bij dt ${dt}`),
        dt
      );
    }
});

test('een muur houdt een harde bal tegen', () => {
  // muur op x = 5, dun: een bal van 25 m/s mag er niet doorheen
  const muur = (p, r) => {
      const d = p.x - 5;
      if (Math.abs(d) >= r) return false;
      p.x = 5 + (d > 0 ? r : -r);
      return true;
    },
    o = maak(bal, { vx: 25, vy: 1 });
  loop(o, wereld({ muur }), 20, q => assert.ok(q.x < 5), 1 / 20);
  assert.ok(o.slaapt);
});

test('een kliko valt om van een trap en ligt dan plat, een duwtje overleeft hij', () => {
  const o = maak(kliko, { y: 0.53, vx: 3, vy: 1.6, w: [0, 0, -7] });
  loop(o, wereld());
  assert.ok(o.slaapt && Math.abs(omhoog(o, 1)) < 0.1, 'ligt om');
  assert.ok(Math.abs(o.y - steun(o)) < 0.01);
  const p = maak(kliko, { y: 0.53, vx: 1, w: [0, 0, -1.2] });
  loop(p, wereld());
  assert.ok(p.slaapt && omhoog(p, 1) > 0.99, 'staat nog');
});

test('drijven of zinken', () => {
  const W = wereld({ grond: () => ({ h: -1, c: 17 }) }),
    o = maak(bal, { y: 1, vx: 2 }),
    p = maak({ vorm: 'rol', maat: [0.2, 0.2, 0.2], drijft: false }, { y: 1 });
  loop(o, W);
  assert.ok(o.nat && o.slaapt && o.y > -1.05, 'de bal drijft');
  loop(p, W, 8);
  assert.ok(p.gezonken, 'de rest zinkt');
});

test('een bal tegen een pion: de pion gaat, de impuls blijft', () => {
  const a = maak(bal, { y: 0.11, vx: 9 }),
    b = maak({ kg: 0.9, maat: [0.16, 0.3, 0.16] }, { x: 0.2, y: 0.3 });
  a.y = 0.2;
  const voor = a.vx * a.s.kg;
  assert.ok(bots(a, b) > 8);
  assert.ok(b.vx > 3);
  assert.ok(Math.abs(a.vx * a.s.kg + b.vx * b.s.kg - voor) < 1e-6);
});

// ---- wat vaststaat: een doeltje
await import('./omgeving.mjs');
const { tegenVast } = await import('../../../game/engine/leven/spul/vastspul.js'),
  { SOORTEN } = await import('../../../game/engine/leven/spul/lijst.js'),
  { meldTuinspul } = await import('../../../game/spellen/spul/tuinspul.js');
meldTuinspul();
/** schiet een bal vanaf (x, y, z) in het vlak van het doel, met h als draaiing; geeft waar hij blijft, gezien vanuit het doel */
const schiet = (h, [x, y, z], [vx, vy, vz], sec = 1.2) => {
  const s = SOORTEN.get('doeltje'),
    c = Math.cos(h),
    q = -Math.sin(h),
    d = { s, x: 50, y: s.maat[1], z: -20, thuis: [50, 0, -20, h] },
    b = maak(bal, { x: 50 + x * c - z * q, y, z: -20 + x * q + z * c, vx: vx * c - vz * q, vy, vz: vx * q + vz * c });
  let klap = 0;
  for (let t = 0; t < sec; t += 1 / 60) {
    [b.px, b.py, b.pz] = [b.x, b.y, b.z];
    beweeg(b, 1 / 60, wereld());
    klap = Math.max(klap, tegenVast(b, d));
  }
  const dx = b.x - 50,
    dz = b.z + 20;
  return { x: dx * c + dz * q, z: -dx * q + dz * c, klap };
};
test('een bal gaat het doel in en blijft in het net, hoe het doel ook staat', () => {
  for (const h of [0, 1, 2.5, -2])
    for (const z of [-0.8, 0, 0.8]) {
      const b = schiet(h, [4, 0.3, z], [-9, 1, 0]);
      assert.ok(b.x > -0.45 && b.x < 0.4 && Math.abs(b.z) < 1.2, `bal op ${b.x.toFixed(2)}, ${b.z.toFixed(2)}`);
    }
});
test('paal en lat geven een klap terug, en van achteren kom je er niet in', () => {
  for (const van of [
    [3, 0.4, 1.2],
    [2, 1.5, 0],
  ]) {
    const b = schiet(1, van, [-11, van[1] > 1 ? 1 : 1.2, 0], 0.6);
    assert.ok(b.klap > 3 && b.x > 0.4, `klap ${b.klap}, bal op ${b.x}`);
  }
  assert.ok(schiet(1, [-3, 0.3, 0], [10, 1, 0]).x < -0.3);
  assert.ok(schiet(1, [0, 0.3, -3], [0, 1, 10]).z < -1.1);
});
