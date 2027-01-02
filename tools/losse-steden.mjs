#!/usr/bin/env node
// Welke mappen in game/steden/ staan niet in steden.json? Zo'n map is een eigen proefkopie op deze computer en hoort niet in een release.
// node tools/losse-steden.mjs    een naam per regel; android/build-local.sh en desktop/build-local*.sh laten ze weg
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const MAP = new URL('../game/steden/', import.meta.url);

/** de mappen die niet in de lijst staan */
export const losseSteden = (mappen, lijst) => {
  const mee = new Set(lijst.steden.map(s => s.id));
  return mappen.filter(m => !mee.has(m)).sort();
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const mappen = readdirSync(MAP, { withFileTypes: true })
    .filter(d => d.isDirectory())
    .map(d => d.name);
  for (const m of losseSteden(mappen, JSON.parse(readFileSync(new URL('steden.json', MAP), 'utf8')))) console.log(m);
}
