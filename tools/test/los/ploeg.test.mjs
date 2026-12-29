// Start een hulpdraad niet (webweergave op Android), dan mag het maken van een stad daar niet op stuklopen.
import test from 'node:test';
import assert from 'node:assert/strict';

test('ploeg: start geen enkele hulpdraad, dan gaat het werk naar de eigen draad in plaats van te mislukken', async () => {
  globalThis.navigator ??= { hardwareConcurrency: 8 };
  let gestart = 0;
  globalThis.Worker = class {
    constructor() {
      gestart++;
      setTimeout(() => this.onerror?.({ message: '' }), 0);
    }
    postMessage() {}
    terminate() {}
  };
  const { ploeg } = await import('../../../game/engine/maak/vakken.js');
  const P = ploeg({ klaar: 'proef', draden: 3, elk: 2, mb: 10 });
  // een opdracht die vak.js meteen afwijst is genoeg: het gaat erom dat hij in deze draad bij vak.js aankomt
  const uit = await Promise.allSettled([P.maak(null, [], () => {}), P.maak(null, [], () => {})]);
  assert.ok(gestart >= 1);
  for (const u of uit) assert.notEqual(String(u.reason?.message), 'een hulpdraad start niet');
  P.stop();
});
