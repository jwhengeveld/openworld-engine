// Panden zijn dicht: een steekproef met stralen (zie ../gevels.mjs) in het centrum van elke stad die op de schijf staat.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const pad = q => fileURLToPath(new URL(q, import.meta.url));
for (const [stad, vak] of [
  ['nieuwegein', '-450,-300,150,250'],
  ['ijsselstein', '-300,-300,300,300'],
])
  test(
    `${stad}: nergens ontbreekt een gevel`,
    { skip: !existsSync(pad(`../../../game/steden/${stad}/data/t`)) },
    () => {
      const r = spawnSync(
        process.execPath,
        [
          '--no-warnings',
          '--stack-size=8000',
          pad('../gevels.mjs'),
          stad,
          '--vak',
          vak,
          '--grens',
          '20',
          '--hoogstens',
          '0',
          '--toon',
          '5',
        ],
        { encoding: 'utf8' }
      );
      assert.equal(r.status, 0, `draai tools/dichtmuren.py ${stad}\n${r.stdout}${r.stderr}`);
    }
  );
