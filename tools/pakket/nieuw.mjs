// Maakt een nieuwe pakketmap uit tools/sjabloon/pakket/: node tools/compileer.mjs nieuw-pakket <map> [--soort land|stad|spel|uitbreiding|bundel] [--stad <id> [--als <nieuwe-id>]]
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { geldigId } from '../../game/engine/kern/bron/nakijken.js';
import { geefUit, werkBij } from '../uitgeven.mjs';
import { alsJson, opVolgorde } from './inpakken.mjs';

const alles = (map, voor = '') =>
    readdirSync(map)
      .filter(n => !n.startsWith('.'))
      .flatMap(n => (statSync(join(map, n)).isDirectory() ? alles(join(map, n), voor + n + '/') : [voor + n])),
  groot = t => t[0].toUpperCase() + t.slice(1).replace(/-/g, ' ');

export function maakPakket({ naar, soort = 'stad', stad = '', als = '', naam = '', maker = 'jouw-naam', wortel }) {
  if (!naar)
    throw new Error(
      'geef de map op: node tools/compileer.mjs nieuw-pakket <map> [--soort land|stad|spel|uitbreiding|bundel] [--stad <id> [--als <nieuwe-id>]]'
    );
  if (!['land', 'stad', 'spel', 'uitbreiding', 'bundel'].includes(soort))
    throw new Error('--soort is land, stad, spel, uitbreiding of bundel');
  if (stad && soort !== 'stad') throw new Error('--stad hoort bij --soort stad');
  const uit = resolve(naar),
    id = als || stad || basename(uit).toLowerCase();
  if (uit.startsWith(resolve(wortel, 'game'))) throw new Error('kies een map buiten game/');
  if (!geldigId(id))
    throw new Error(`"${id}" kan geen id zijn: gebruik voor de map kleine letters, cijfers en streepjes`);
  if (soort === 'land' && !/^land-[a-z]{2}$/.test(id))
    throw new Error('noem de map van een landpakket land- met de landcode erachter, zoals land-be');
  if (existsSync(uit) && readdirSync(uit).some(n => !n.startsWith('.'))) throw new Error(`${uit} is niet leeg`);
  // een deel van een bundel krijgt geen eigen werkstroom en licentie: die staan al in de hoofdmap
  const boven = existsSync(join(uit, '../pack.json'))
      ? JSON.parse(readFileSync(join(uit, '../pack.json'), 'utf8'))
      : null,
    deel = boven?.soort === 'bundel';
  if (deel && soort === 'bundel') throw new Error('een bundel kan geen andere bundel bevatten');
  const S = join(wortel, 'tools/sjabloon/pakket'),
    engine = JSON.parse(readFileSync(join(wortel, 'game/engine/versie.json'), 'utf8')).versie;
  if (stad) geefUit({ id: stad, als, naar: uit, wortel });
  const vorig = stad ? JSON.parse(readFileSync(join(uit, 'pack.json'), 'utf8')) : null,
    V = { ID: id, NAAM: naam || vorig?.naam || groot(id), MAKER: maker, REPO: `${maker}/${id}`, ENGINE: engine },
    vul = t => t.replace(/\{\{([A-Z]+)\}\}/g, (heel, k) => V[k] ?? heel);
  for (const bron of ['gedeeld', soort])
    for (const p of alles(join(S, bron))) {
      if (deel && bron === 'gedeeld') continue;
      const f = join(uit, p.replace(/(^|\/)_/g, '$1.'));
      if (existsSync(f) && p !== 'pack.json') continue; // wat uit de stad zelf komt gaat voor
      let t = vul(readFileSync(join(S, bron, p), 'utf8'));
      if (p === 'pack.json' && vorig) {
        // de gegevens van de stad, met de voorbeelden uit het sjabloon erbij
        const n = JSON.parse(t);
        t = alsJson(
          opVolgorde({
            ...n,
            ...vorig,
            maker: n.maker,
            repository: n.repository,
            licentie: n.licentie,
            code: { ...vorig.code, ingang: [...new Set([...(vorig.code?.ingang || []), ...n.code.ingang])] },
            spellen: [...(vorig.spellen || []), ...n.spellen],
            teksten: vorig.teksten || n.teksten,
            extra: n.extra,
          })
        );
      }
      if (p === 'pack.json' && deel) {
        const { repository, contact, maker: m = undefined } = boven;
        t = alsJson({
          ...JSON.parse(t),
          ...(repository && { repository }),
          ...(contact && { contact }),
          ...(m && { maker: m }),
        });
      }
      mkdirSync(dirname(f), { recursive: true });
      writeFileSync(f, t);
    }
  if (deel) werkBij(join(uit, '..')); // het nieuwe deel staat meteen in de lijst van de bundel
  return { ...werkBij(uit), id, soort };
}
