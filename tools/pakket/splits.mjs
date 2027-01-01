// Splitst een monolithische stad.json in een pakketmap naar de modulaire structuur inhoud/*.json.
// Bestaande inhoud/*.json worden alleen overschreven voor de sleutels die in stad.json zelf staan.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { INH_GROEPEN, INHOUD_SCHEMA, geldigInhoudPad } from '../../game/engine/kern/bron/stadinhoud.js';

const STAD_SCHEMA = 'https://raw.githubusercontent.com/jwhengeveld/openworld-engine/main/docs/schema/stad.schema.json';

/** compacte leesbare JSON: één regel per sleutel, overzichtelijk bij lange lijsten */
export function schrijfCompactJson(pad, obj) {
  const regels = Object.entries(obj).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`);
  writeFileSync(pad, '{\n' + regels.join(',\n') + '\n}\n', 'utf8');
}

/**
 * Splitst `<map>/stad.json` in `inhoud/{plekken,wijken,spellen,ov,gaten,sfeer}.json` en zet `stad.inhoud`.
 * Geeft { geschreven, inhoud, overgebleven } terug.
 */
export function splitsStad(map) {
  const uit = resolve(map);
  const stadPad = join(uit, 'stad.json');
  if (!existsSync(stadPad)) throw new Error(`er staat geen stad.json in ${uit}`);
  const stad = JSON.parse(readFileSync(stadPad, 'utf8'));

  const inhoudDir = join(uit, 'inhoud');
  const bestaand = Array.isArray(stad.inhoud) ? stad.inhoud.filter(geldigInhoudPad) : [];
  const inhoudSet = new Set(bestaand);
  const veldNaarBestand = new Map();
  for (const [bestand, velden] of Object.entries(INH_GROEPEN)) {
    for (const v of velden) veldNaarBestand.set(v, bestand);
  }

  const perBestand = new Map();
  const kern = {};
  if (stad.$schema) kern.$schema = stad.$schema;
  else kern.$schema = STAD_SCHEMA;

  for (const [k, v] of Object.entries(stad)) {
    if (k === '$schema' || k === 'inhoud') continue;
    const doel = veldNaarBestand.get(k);
    if (!doel) {
      kern[k] = v;
      continue;
    }
    if (!perBestand.has(doel)) perBestand.set(doel, {});
    perBestand.get(doel)[k] = v;
  }

  const geschreven = [];
  if (perBestand.size) mkdirSync(inhoudDir, { recursive: true });
  for (const [rel, nieuweVelden] of perBestand.entries()) {
    const abs = join(uit, rel);
    let data = { $schema: INHOUD_SCHEMA };
    if (existsSync(abs)) {
      const oud = JSON.parse(readFileSync(abs, 'utf8'));
      data = { $schema: INHOUD_SCHEMA, ...oud };
    }
    for (const [k, v] of Object.entries(nieuweVelden)) {
      if (k === 'gaten' && data.gaten && typeof data.gaten === 'object' && typeof v === 'object') {
        data.gaten = { ...data.gaten, ...v };
      } else {
        data[k] = v;
      }
    }
    schrijfCompactJson(abs, data);
    inhoudSet.add(rel);
    geschreven.push(rel);
  }

  const volgorde = Object.keys(INH_GROEPEN);
  const inhoud = [...inhoudSet].sort((a, b) => {
    const ia = volgorde.indexOf(a);
    const ib = volgorde.indexOf(b);
    return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || a.localeCompare(b);
  });
  if (inhoud.length) kern.inhoud = inhoud;
  schrijfCompactJson(stadPad, kern);

  return { geschreven, inhoud, overgebleven: Object.keys(kern).filter(k => k !== '$schema' && k !== 'inhoud') };
}
