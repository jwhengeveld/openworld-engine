// Muren waar je tegenaan loopt, en het raster waarin auto's en palen staan.
import './omgeving.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const { addSeg, wegSeg, collide, rayWalls, Hash } = await import('../../../game/engine/kern/botsing.js');

test('een muur houdt je tegen, tot hij is weggehaald', () => {
  addSeg([1, -5, 1, 5, 0, 3], 'huis'); // van (1,-5) naar (1,5), 3 m hoog
  const p = { x: 1.2, z: 0 };
  assert.equal(collide(p, 0.5, 0), true);
  assert.ok(Math.abs(p.x - 1.5) < 1e-6, 'tegen de muur aan geduwd');
  assert.equal(collide({ x: 1.2, z: 0 }, 0.5, 10), false, 'erboven kun je langs');
  assert.ok(Math.abs(rayWalls(-3, 1, 0, 5, 1, 0) - 0.5) < 0.05, 'de camera ziet hem halverwege');
  wegSeg('huis');
  assert.equal(collide({ x: 1.2, z: 0 }, 0.5, 0), false);
  assert.equal(rayWalls(-3, 1, 0, 5, 1, 0), 1);
});

test('het raster vindt wat dichtbij is, ook na verplaatsen', () => {
  const raster = new Hash(10),
    a = { x: 5, z: 5 },
    b = { x: 300, z: -40 };
  const bij = () => {
    const L = [];
    raster.near(6, 6, 8, o => {
      L.push(o);
    });
    return L;
  };
  raster.add(a);
  raster.add(b);
  assert.deepEqual(bij(), [a]);
  Object.assign(b, { x: 8, z: 4 });
  raster.move(b);
  raster.del(a);
  assert.deepEqual(bij(), [b]);
});
