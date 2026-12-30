// De bronnen van een landpakket (game/landen/<code>/bronnen.js) en de plek waar de engine ze gebruikt. Zonder netwerk: hulp.json geeft een klein nagemaakt antwoord.
import './omgeving.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { hulpbronnen, vanLand } from '../../../game/engine/maak/hulpbronnen.js';
import { bronnen as fr } from '../../../game/landen/fr/bronnen.js';

const adres = code => new URL(`../../../game/landen/${code}/bronnen.js`, import.meta.url).href,
  vierkant = [[4.83, 45.76], [4.84, 45.76], [4.84, 45.77], [4.83, 45.77], [4.83, 45.76]]; // prettier-ignore

test('alleen bronnen die het gebied raken, en zonder landpakket niets', async () => {
  assert.deepEqual((await vanLand(adres('us'), [40.75, -73.99, 40.76, -73.98])).map(b => b.id), ['nyc-gebouwen', 'nyc-bomen']); // prettier-ignore
  assert.deepEqual(await vanLand(adres('xx'), [0, 0, 1, 1]), []);
  assert.deepEqual(await vanLand(undefined, [0, 0, 1, 1]), []);
});
test('een gebouw uit BD TOPO, en een bron die uitvalt houdt niets tegen', async () => {
  const hulp = { json: async () => ({ features: [{ geometry: { type: 'MultiPolygon', coordinates: [[vierkant]] }, properties: { hauteur: 18 } }] }) }, // prettier-ignore
    [g] = await fr[0].haal([45.76, 4.83, 45.77, 4.84], hulp);
  assert.equal(g.hoogte, 18);
  assert.equal(g.ring.length, 4);
  assert.ok(Math.abs(g.lat - 45.765) < 1e-9);
  const stuk = { id: 'a', naam: 'stuk', soort: 'gebouwen', haal: () => Promise.reject(Error('weg')) },
    goed = { id: 'b', naam: 'goed', licentie: 'x', soort: 'bomen', haal: async () => [{ lat: 1, lon: 2 }] },
    uit = await hulpbronnen([0, 0, 1, 1], null, [stuk, goed]);
  assert.equal(uit.gebouwen.length, 0);
  assert.equal(uit.bomen.length, 1);
  assert.deepEqual(uit.bronnen.map(b => b.id), ['b']); // prettier-ignore
});
