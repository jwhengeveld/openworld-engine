// Routes zoeken en volgen op een klein net rond één blok:
//   0 --- 1 --> 2     0 (0,0)   1 (200,0)   2 (400,0)
//   |           |
//   3 --------- 4     3 (0,200)             4 (400,200)
// Tussen 1 en 2 is het eenrichting. Het net gaat als echt spelbestand de engine in.
import { bestanden } from './omgeving.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const { laadNet } = await import('../../../game/engine/kern/netbestand.js');
const { buildNet, net, Route, navigate, nearest, streetAt, CARS, FEET } =
  await import('../../../game/engine/wereld/net.js');
const { PakUit, vlak8, vlak16, vlak24 } = await import('../../../game/engine/maak/pakker.js');

/** de hoekpunten, en in hoeveel stukjes een straat verdeeld is */
const HOEK = [
    [0, 0],
    [200, 0],
    [400, 0],
    [0, 200],
    [400, 200],
  ],
  STAP = 50;
/** [van, naar, straatnaam, eenrichting] */
const WEG = [
    [0, 1, 1, 0],
    [1, 2, 1, 1],
    [0, 3, 2, 0],
    [3, 4, 2, 0],
    [2, 4, 2, 0],
  ],
  WOONSTRAAT = 5;
const weg = [],
  soort = [],
  plek = [],
  hoogte = [],
  ruimte = [];
for (const [a, b, naam, een] of WEG) {
  weg.push(a, b, naam, STAP + 1);
  soort.push(WOONSTRAAT, een);
  for (let i = 0; i <= STAP; i++) {
    const [x, z] = [0, 1].map(k => HOEK[a][k] + ((HOEK[b][k] - HOEK[a][k]) * i) / STAP);
    plek.push(x * 100, -z * 100); // in het bestand: centimeters, noord is plus
    hoogte.push(0);
    ruimte.push(250); // 5 m naast de hartlijn, in vijftigsten
  }
}
const bestand = new PakUit()
  .bij('weg', [vlak16(weg, 4), vlak8(soort, 2)], WEG.length)
  .bij('punt', [vlak24(plek, 2), vlak16(hoogte), vlak8(ruimte)], ruimte.length);
bestanden.set('net.bin', bestand.bytes());
await laadNet();
buildNet({ names: ['', 'Dorpsstraat', 'Kerkstraat'], nodes: HOEK.length });

const lengte = L => L.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - L[i][0], p[1] - L[i][1]), 0);
const bijna = (a, b, speling) => assert.ok(Math.abs(a - b) <= speling, `${a} is geen ${b}`);

test('nearest vindt het punt op de weg, streetAt de straatnaam', () => {
  const q = nearest(100, 12, CARS);
  assert.equal(q.e.i, 0);
  bijna(q.x, 100, 0.01);
  bijna(q.z, 0, 0.01);
  bijna(q.d, 12, 0.01);
  assert.equal(nearest(200, 100, CARS, 30), null, 'midden in het blok is geen weg');
  assert.ok(nearest(100, 12, FEET), 'langs een gewone straat mag je lopen');
  assert.equal(streetAt(100, 5), 'Dorpsstraat');
  assert.equal(streetAt(200, 195), 'Kerkstraat');
});

test('navigate neemt de kortste weg', () => {
  bijna(lengte(navigate(10, 0, 390, 0, CARS)), 380, 5);
  bijna(lengte(navigate(0, 150, 400, 150, CARS)), 500, 5);
});

test('navigate geeft niets terug als er geen weg in de buurt is', () => {
  assert.equal(navigate(-900, -900, 10, 0, CARS), null);
});

test('een route houdt rechts, blijft op de weg en rijdt niet tegen het verkeer in', () => {
  const route = new Route(CARS, 2, 6).start(net.E[0], 1),
    o = {};
  let vorig = null;
  for (let s = 0; s < 1500 && !route.end; s += 2) {
    route.s = s;
    route.extend();
    route.at(s, o);
    assert.ok(nearest(o.x, o.z, CARS, 5), `van de weg af na ${s} m`);
    if (vorig) assert.ok(Math.hypot(o.x - vorig[0], o.z - vorig[1]) < 4, `een sprong na ${s} m`);
    vorig = [o.x, o.z];
    if (s > 20 && s < 150) bijna(o.z, 2, 0.01);
    if (o.x > 220 && o.x < 380 && Math.abs(o.z) < 4) assert.ok(o.dx > 0, `tegen de richting in na ${s} m`);
  }
});
