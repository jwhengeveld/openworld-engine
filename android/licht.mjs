#!/usr/bin/env node
// Maakt van een kopie van game/ de inhoud van de lichte app: alles blijft, behalve de steden en landen. Een proefstad (steden.json, "proef") is klein en
// blijft erin. De speler kiest bij de eerste start een stad uit het aanbod (aanbod.json), die het spel dan zelf ophaalt en bewaart.
// node android/licht.mjs <map>    de map is een kopie; game/ zelf verandert nooit
import { readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** steden.json zonder de steden die eruit gaan: { lijst, weg: [id] } */
export function zonderSteden(lijst) {
  const blijft = lijst.steden.filter(s => s.proef);
  return {
    lijst: { ...lijst, licht: true, steden: blijft },
    weg: lijst.steden.filter(s => !s.proef).map(s => s.id),
  };
}

/** haalt de steden uit de map en geeft hun id's */
export async function maakLicht(map) {
  if (resolve(map) === resolve(fileURLToPath(new URL('../game', import.meta.url))))
    throw new Error('dat is game/ zelf; geef een kopie');
  const p = join(map, 'steden/steden.json'),
    { lijst, weg } = zonderSteden(JSON.parse(await readFile(p, 'utf8')));
  for (const id of weg) {
    if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`vreemde id in steden.json: ${id}`);
    await rm(join(map, 'steden', id), { recursive: true, force: true });
  }
  await writeFile(p, JSON.stringify(lijst, null, 2) + '\n');
  await rm(join(map, 'landen'), { recursive: true, force: true });
  return weg;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  if (!process.argv[2]) {
    console.error('Gebruik: node android/licht.mjs <kopie van game/>');
    process.exitCode = 1;
  } else console.log(`[licht] zonder ${(await maakLicht(process.argv[2])).join(', ')}`);
}
