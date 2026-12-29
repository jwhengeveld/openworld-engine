// De regen klinkt buiten vol, onder een dak gedempt met getik, en in een winkel, huis of garage bijna niet.
import test from 'node:test';
import assert from 'node:assert';
import { regenPlek, regenKlank } from '../../../game/engine/geluid/regenklank.js';

test('de plek volgt uit waar de speler is', () => {
  assert.equal(regenPlek({ mode: 'foot' }), 'buiten');
  assert.equal(regenPlek({ mode: 'foot', dak: true }), 'onderdak');
  assert.equal(regenPlek({ mode: 'foot', kamer: true }), 'binnen');
  assert.equal(regenPlek({ mode: 'car', garage: true, dak: true }), 'binnen');
  assert.equal(regenPlek({ mode: 'car' }), 'voertuig');
});

test('hoe meer binnen, hoe minder open regen en hoe doffer', () => {
  const [b, d, k] = ['buiten', 'onderdak', 'binnen'].map(p => regenKlank(p, 1));
  assert.ok(d.open < b.open * 0.2 && k.open < d.open * 0.3);
  assert.ok(d.tik > 0 && k.tik < d.tik * 0.2 && b.tik === 0);
  assert.ok(b.hz > d.hz && d.hz > k.hz);
});

test('zonder regen is het stil; schuilen dempt', () => {
  assert.equal(regenKlank('buiten', 0).open, 0);
  assert.ok(regenKlank('buiten', 1, 1).open < regenKlank('buiten', 1).open * 0.2);
});
