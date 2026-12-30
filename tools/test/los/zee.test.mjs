// Een stad aan zee die in de browser gebouwd wordt: wat is water en wat is land?
import test from 'node:test';
import assert from 'node:assert/strict';
import { inZee } from '../../../game/engine/maak/bouw.js';
import { zee } from '../../../game/engine/maak/vlakken.js';

/** oppervlak van de zee, in vierkante meters */
const maat = z => (z?.R || []).reduce((n, r) => n + (r[2] - r[0]) * (r[5] - r[1]), 0),
  V = { x: 0, z: -200, w: 200, h: 200 };

test('een hoek in de kustlijn: de kant klopt, ook als het hoekpunt het dichtst bij is', () => {
  const kaap = [[0, 0, 100, 0, 90, 10, 0, 100]]; // van een kust ligt het water rechts
  assert.equal(inZee(kaap, 300, -5), true);
  assert.equal(inZee(kaap, 20, 20), false);
  assert.equal(inZee([], 0, 0), false);
});

test('zee is het deel rechts van de kust, en een smalle inham zet het land niet onder water', () => {
  const recht = [200, 100, 0, 100]; // naar het westen: het water ligt in het noorden
  assert.ok(Math.abs(maat(zee({ V }, [recht])) - 100 * 200) < 500);
  const inham = [200, 100, 101, 100, 101, 60, 99.5, 60, 99.5, 100, 0, 100];
  assert.ok(Math.abs(maat(zee({ V }, [inham])) - 100 * 200) < 700);
  assert.equal(zee({ V }, []), null);
});
