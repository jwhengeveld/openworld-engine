// Tunnels en onderdoorgangen zijn vrij: geen plafond of wegdek dwars door de buis (zie ../tunnels.mjs), in elke stad op de schijf.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const pad = q => fileURLToPath(new URL(q, import.meta.url));
for (const stad of ['nieuwegein', 'ijsselstein'])
  test(`${stad}: niets hangt in een tunnel`, { skip: !existsSync(pad(`../../../game/steden/${stad}/data/t`)) }, () => {
    const r = spawnSync(process.execPath, ['--no-warnings', '--stack-size=8000', pad('../tunnels.mjs'), stad], {
      encoding: 'utf8',
    });
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
  });
