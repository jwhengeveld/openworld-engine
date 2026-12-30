// De lezer voor Overture Maps (engine/maak/overture.js): het tegelnummer, de mappen en de velden van een vectortegel; en het aanvullen van gebouwen. Zonder netwerk.
import './omgeving.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { tegelNummer, leesMap, leesTegel, uitTegel } from '../../../game/engine/maak/overture.js';
import { aanvullen } from '../../../game/engine/maak/aanvullen.js';

const getal = v => (v < 128 ? [v] : [(v % 128) | 128, ...getal(Math.floor(v / 128))]),
  veld = (nr, b) => [...getal(nr * 8 + 2), ...getal(b.length), ...b],
  tekst = s => [...new TextEncoder().encode(s)],
  zig = v => (v < 0 ? -v * 2 - 1 : v * 2),
  double = v => [...new Uint8Array(new Float64Array([v]).buffer)];
/** een tegel met één vierkant gebouw van 100 bij 100 punten */
const tegel = () => {
  const vorm = [9, zig(10), zig(10), 26, zig(100), 0, 0, zig(100), zig(-100), 0, 15].flatMap(getal),
    pand = [...veld(2, [0, 0, 1, 1]), 24, 3, ...veld(4, vorm)],
    laag = [
      ...veld(1, tekst('building')),
      ...veld(2, pand),
      ...veld(3, tekst('height')),
      ...veld(3, tekst('roof_shape')),
      ...veld(4, [25, ...double(12.5)]),
      ...veld(4, veld(1, tekst('gabled'))),
      ...[40, ...getal(4096)],
    ];
  return new Uint8Array(veld(3, laag));
};
test('tegelnummers volgen de Hilbertkromme van PMTiles', () => {
  assert.deepEqual([tegelNummer(0, 0, 0), tegelNummer(1, 0, 0), tegelNummer(1, 0, 1), tegelNummer(1, 1, 1), tegelNummer(1, 1, 0), tegelNummer(2, 0, 0)], [0, 1, 2, 3, 4, 5]); // prettier-ignore
});
test('een map: nummers lopen op, plek 0 sluit aan op de vorige', () => {
  const E = leesMap(new Uint8Array([2, 5, 3, 1, 1, 10, 20, 101, 0]));
  assert.deepEqual(E, [{ id: 5, aantal: 1, lengte: 10, plek: 100 }, { id: 8, aantal: 1, lengte: 20, plek: 110 }]); // prettier-ignore
});
test('velden en omtrek uit een vectortegel', () => {
  const { L } = leesTegel(tegel());
  assert.deepEqual(L[0].tags, { height: 12.5, roof_shape: 'gabled' });
  assert.deepEqual(L[0].ringen, [[10, 10, 110, 10, 110, 110, 10, 110]]);
  const [g] = uitTegel(tegel(), 8802, 5373);
  assert.equal(g.hoogte, 12.5);
  assert.equal(g.ring.length, 4);
  assert.ok(g.lat > 52.4 && g.lat < 52.6 && g.lon > 13.3 && g.lon < 13.5);
});
test('aanvullen: de kaart gaat voor, en alleen een vrij gebouw komt erbij', () => {
  const naar = (la, lo) => [lo, la],
    ring = (x, y, m) => [x, y, x + m, y, x + m, y + m, x, y + m],
    paren = r => [0, 2, 4, 6].map(i => [r[i], r[i + 1]]),
    L = [{ e: { id: 1 }, t: { building: 'yes', 'building:levels': '3' }, R: [ring(0, 0, 20)] }, { e: { id: 2 }, t: { building: 'yes' }, R: [ring(50, 0, 20)] }], // prettier-ignore
    uit = aanvullen(L, [{ lat: 10, lon: 10, hoogte: 40, dakvorm: 'flat' }, { lat: 10, lon: 60, hoogte: 9 }, { lat: 105, lon: 105, hoogte: 7, ring: paren(ring(100, 100, 10)) }, { lat: 5, lon: 5, ring: paren(ring(2, 2, 8)) }], naar); // prettier-ignore
  assert.equal(uit.length, 3);
  assert.equal(uit[0].t.height, undefined);
  assert.equal(uit[0].t['roof:shape'], 'flat');
  assert.equal(uit[1].t.height, '9');
  assert.equal(uit[2].t.height, '7');
});
