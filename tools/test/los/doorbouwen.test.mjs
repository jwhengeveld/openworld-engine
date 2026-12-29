// De rest van een live stad (engine/maak/doorbouwen.js): volgorde, voorrang en opdrachten die ontbreken. Zonder kaartgegevens.
import './omgeving.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { doorbouwen, samen } = await import('../../../game/engine/maak/doorbouwen.js');
const { zaken } = await import('../../../game/engine/maak/aankleding.js');

const opdracht = (a, b) => new TextEncoder().encode(JSON.stringify({ o: { a, b, V: {} }, osm: [] }));
const bouwer = (moet, extra = {}) => {
  const klaar = [];
  const B = doorbouwen({
    moet,
    tegelijk: 1,
    hier: L => L,
    lees: async p => opdracht(...p.match(/-?\d+/g).map(Number)),
    maak: async o => (await new Promise(r => setTimeout(r, 5)), { ...o }),
    af: async (a, b) => void klaar.push(`${a}_${b}`),
    ...extra,
  });
  return { B, klaar };
};

test('elk vak wordt één keer gemaakt, ook met een negatief nummer', async () => {
  const { B, klaar } = bouwer([[0, 0], [-1, 2], [3, -4]]); // prettier-ignore
  await B.klaar;
  assert.deepEqual(klaar, ['0_0', '-1_2', '3_-4']);
});

test('waar de speler heen gaat krijgt voorrang', async () => {
  const { B, klaar } = bouwer([[0, 0], [1, 0], [2, 0], [3, 0]]); // prettier-ignore
  B.wil([[3, 0], [2, 0]]); // prettier-ignore
  await B.klaar;
  assert.equal(klaar.length, 4);
  assert.ok(klaar.indexOf('3_0') < klaar.indexOf('1_0'));
  assert.ok(klaar.indexOf('2_0') < klaar.indexOf('1_0'));
});

test('is de opslag vol, dan komt alleen wat vlakbij ligt', async () => {
  const { B, klaar } = bouwer([[0, 0], [1, 0]], { vol: () => true }); // prettier-ignore
  B.wil([[1, 0], [0, 0]], 1); // prettier-ignore
  await new Promise(r => setTimeout(r, 60));
  B.stop();
  assert.deepEqual(klaar, ['1_0']);
});

test('een opdracht die weg is houdt de rest niet op', async () => {
  const { B, klaar } = bouwer([[0, 0], [1, 0]], { lees: async p => (/0_0/.test(p) ? null : opdracht(1, 0)) }); // prettier-ignore
  await B.klaar;
  assert.deepEqual(klaar, ['1_0']);
});

test('twee stukken kaart samen: elk ding één keer, het uitgebreide gaat voor', () => {
  const uit = samen([{ type: 'way', id: 1, v: 'grof' }, { type: 'node', id: 1 }], [{ type: 'way', id: 1, v: 'fijn' }]); // prettier-ignore
  assert.equal(uit.length, 2);
  assert.equal(uit.find(e => e.type === 'way').v, 'fijn');
});

test('een winkel komt aan de straatkant van zijn pand, met zijn naam', () => {
  // een pand van 10 bij 10 m; de straat ligt aan de zuidkant
  const K = {
    muur: [[0, 0, 10, 0, 0, 8], [10, 0, 10, 10, 0, 8], [10, 10, 0, 10, 0, 8], [0, 10, 0, 0, 0, 8]], // prettier-ignore
    wie: (x, y) => x > 0 && x < 10 && y > 0 && y < 10,
    op: (x, y) => (y < 0 ? 2 : 10),
    land: { op: () => 0 },
  };
  const L = zaken(K, [{ id: 5, xy: [5, 3], tags: { shop: 'bakery', name: 'Bakker Jan' } }, { id: 6, xy: [5, 3], tags: { shop: 'vacant', name: 'Leeg' } }], () => true); // prettier-ignore
  assert.equal(L.length, 1);
  assert.equal(L[0][13], 'Bakker Jan');
  assert.equal(L[0][14], 'bakker');
  assert.ok(L[0][8] > 0.99, 'kijkt naar het zuiden');
});

test('na het budget bouwt hij met minder tegelijk door, tot alles er is', async () => {
  let nu = 0,
    meest = 0,
    mag = 3;
  const { B, klaar } = bouwer(
    Array.from({ length: 12 }, (_, i) => [i, 0]),
    {
      tegelijk: 3,
      druk: () => mag,
      maak: async o => {
        meest = Math.max(meest, ++nu);
        await new Promise(r => setTimeout(r, 5));
        nu--;
        return { ...o };
      },
      af: async (a, b) => {
        klaar.push(`${a}_${b}`);
        if (klaar.length === 3) ((mag = 1), (meest = 0));
      },
    }
  );
  await B.klaar;
  assert.equal(klaar.length, 12);
  assert.ok(meest <= 2); // wat al liep mag nog af
});
