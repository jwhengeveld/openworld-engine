// Rijdt de trein zijn rit uit: stopt hij op elk station op de goede plek, blijft hij onder de snelheid en komt hij op tijd aan?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Spoorkaart } from '../../../game/engine/spoor/kaart.js';
import { Baan } from '../../../game/engine/spoor/baan.js';
import { Loop } from '../../../game/engine/spoor/loop.js';

const K = new Spoorkaart(JSON.parse(readFileSync(new URL('../../../game/data/spoor.json', import.meta.url))));
const rit = (H, soort, zelf) => {
  const I = H.map(n => K.vind(n).i),
    w = K.overHaltes(I),
    B = new Baan(K, w, new Set(I));
  return new Loop(B, B.stations.map(q => ({ s: q.s, half: 100, naam: q.naam })), soort, zelf); // prettier-ignore
};
const rijd = (L, f = () => ({})) => {
  let hard = 0,
    stops = 0,
    ruw = 0;
  for (let i = 0; i < 4e5 && L.bij !== L.haltes.length - 1; i++) {
    L.stap(1 / 30, f(L));
    hard = Math.max(hard, L.v - L.mag);
    ruw = Math.max(ruw, -L.a);
    for (const g of L.gebeurt.splice(0)) if (g.wat === 'aan') stops++;
  }
  return { hard, stops, ruw };
};
test('een stoptrein stopt overal en komt op tijd aan', () => {
  const L = rit(['Utrecht Centraal', 'Houten', 'Culemborg', 'Geldermalsen'], 'sprinter'),
    r = rijd(L);
  assert.equal(r.stops, 3);
  assert.ok(Math.abs(L.s - L.haltes.at(-1).kop) < 0.7, 'staat ' + (L.s - L.haltes.at(-1).kop));
  assert.ok(r.hard < 1.2, 'te hard: ' + r.hard);
  assert.ok(r.ruw < 1.1, 'geremd met ' + r.ruw);
  assert.ok(Math.abs(L.t - L.haltes.at(-1).aan) < 60, `aan ${L.t} plan ${L.haltes.at(-1).aan}`);
});
test('op een kopstation keert de trein om en rijdt hij verder', () => {
  const k = K.diensten.find(d => {
      const w = K.overHaltes(d.h);
      return w && w.m < 90000 && new Baan(K, w, new Set(d.h)).keer.length;
    }),
    w = K.overHaltes(k.h),
    B = new Baan(K, w, new Set(k.h)),
    L = new Loop(B, B.stations.map(q => ({ s: q.s, half: 100, naam: q.naam })), k.soort); // prettier-ignore
  assert.ok(L.haltes.some(h => h.keer != null));
  rijd(L);
  assert.equal(L.bij, L.haltes.length - 1);
});
test('doorspoelen brengt je vlak voor de volgende halte', () => {
  const L = rit(['Amersfoort Centraal', 'Zwolle'], 'intercity');
  L.door();
  assert.ok(L.volgende.kop - L.s <= 751);
  rijd(L);
  assert.equal(L.bij, 1);
});
test('zelf rijden: wie de geoefende snelheid volgt krijgt een hoge score', () => {
  const L = rit(['Utrecht Centraal', 'Houten', 'Culemborg'], 'sprinter', true);
  rijd(L, q => {
    if (q.bij >= 0) {
      if (q.open && q.groen) q.deur();
      return { hendel: q.open ? -1 : 0.5 };
    }
    const r = q.volgende.kop - q.s;
    if (q.v < 0.1 && r < 6) return (q.deur(), {});
    const d = r < 40 ? Math.max(0.5, q.doel()) : q.doel();
    return { hendel: r < 1.2 ? -0.7 : q.v > d ? -0.55 : q.v < d - 1 ? 0.8 : 0 };
  });
  L.stap(0.03);
  const u = L.dienst.uitslag();
  assert.ok(u.score > 80, JSON.stringify(u));
});
