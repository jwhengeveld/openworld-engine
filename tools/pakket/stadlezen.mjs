// Leest stad.json in een map en voegt eventuele modulaire deelbestanden (stad.inhoud -> inhoud/*.json) direct samen.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { geldigInhoudPad, samenvoegenStad } from '../../game/engine/kern/bron/stadinhoud.js';

export function leesStadUitMap(map) {
  const stad = JSON.parse(readFileSync(join(map, 'stad.json'), 'utf8'));
  if (!Array.isArray(stad.inhoud) || !stad.inhoud.length) return stad;
  const delen = [];
  for (const pad of stad.inhoud) {
    if (!geldigInhoudPad(pad)) throw new Error(`Ongeldig inhoudspad in ${join(map, 'stad.json')}: ${pad}`);
    const p = join(map, pad);
    if (!existsSync(p)) throw new Error(`Inhoudsbestand ontbreekt: ${p}`);
    delen.push({ pad, data: JSON.parse(readFileSync(p, 'utf8')) });
  }
  const { stad: vol, fouten } = samenvoegenStad(stad, delen);
  if (fouten.length) throw new Error(fouten.join('; '));
  return vol;
}
