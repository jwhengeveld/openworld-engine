// Een release krijgt alleen de steden uit steden.json mee, niet de proefkopieën op de computer van de maker.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { losseSteden } from '../../losse-steden.mjs';

test('mappen die niet in steden.json staan gaan niet mee', () => {
  const lijst = { steden: [{ id: 'nieuwegein' }, { id: 'kaal' }] };
  assert.deepEqual(losseSteden(['utrecht', 'kaal', 'nieuwegein', 'ede'], lijst), ['ede', 'utrecht']);
  assert.deepEqual(losseSteden(['nieuwegein', 'kaal'], lijst), []);
});

test('de bouwscripts en de site laten ze weg', () => {
  for (const f of ['android/build-local.sh', 'desktop/build-local.sh', 'desktop/build-local-win.sh', 'tools/site.mjs'])
    assert.match(readFileSync(new URL('../../../' + f, import.meta.url), 'utf8'), /losse-steden\.mjs/, f);
});
