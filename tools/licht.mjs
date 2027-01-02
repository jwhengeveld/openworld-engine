#!/usr/bin/env node
// De lichte starter: verdeelt het spel in wat op de eigen host blijft en wat uit openbare bronnen komt (site/bronnen/*.json). Hoort bij tools/site.mjs --licht.
// node tools/licht.mjs toets <map van de starter>   vraagt van elk deel een paar bestanden aan elke bron en vergelijkt ze (doe dit voor je hem online zet)
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, isAbsolute, join, posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { bronAdres } from '../game/engine/kern/bron/bronnen.js';
import { codeFout, inhoudFout, kijkLijst, schoneStad } from '../game/engine/kern/bron/nakijken.js';

const HIER = dirname(fileURLToPath(import.meta.url)),
  WORTEL = join(HIER, '..');
const hash = b => createHash('sha256').update(b).digest('hex').slice(0, 16);

/** wat van elders komt: gedeelde plaatjes, geluid en modellen, en de kaartgegevens van elke stad. Wat in <img> of in de opmaak staat (tex/spel, tex/laden, url(...)) haalt de browser zelf op en blijft dus bij de pagina */
const ENGINE = ['tex/', 'snd/', 'data/'],
  STAD = /^(steden\/[a-z0-9-]+\/)data\//;
const deelVan = (p, opmaak) =>
  STAD.exec(p)?.[1] ??
  (ENGINE.some(m => p.startsWith(m)) && !/^tex\/(spel|laden)\//.test(p) && !opmaak.has(p) ? '' : null);

/** leest site/bronnen/<naam>.json, of een eigen bestand */
export async function leesInstelling(naam, versie) {
  const p = naam.endsWith('.json')
    ? isAbsolute(naam)
      ? naam
      : join(process.cwd(), naam)
    : join(WORTEL, 'site/bronnen', naam + '.json');
  if (!existsSync(p)) throw new Error(`geen instelling voor de lichte starter: ${p}`);
  return JSON.parse((await readFile(p, 'utf8')).replaceAll('{versie}', versie));
}

/**
 * Alle bestanden van een stad uit een andere repository (een pakketmap, formaat 1 of 2), nagekeken. Code gaat alleen mee als de id in `vertrouwd`
 * staat; die draait dan van de eigen host, als bij een stad van het spel zelf. Zonder kan de speler de stad altijd nog zelf toevoegen.
 */
export async function stadVanBuiten(map, I, engine, bezet) {
  const lijst = JSON.parse(await readFile(join(map, 'pack.json'), 'utf8')),
    k = kijkLijst(lijst, { engine, bezet });
  if (k.fouten.length) throw new Error(`${map}: ${k.fouten.join('; ')}`);
  if (k.soort !== 'stad') throw new Error(`${map} is een ${k.soort}, geen stad; een spel voegt de speler zelf toe`);
  const { id } = k.stad,
    code = (I.vertrouwd || []).includes(id),
    paden = new Set([...k.code, ...k.bestanden.map(b => b.pad)]),
    uit = [];
  if (!I.delen?.[`steden/${id}/`]) throw new Error(`zet in de instelling bij "delen" waar steden/${id}/ staat`);
  for (const b of lijst.bestanden) {
    const isCode = k.code.includes(b.pad);
    if ((isCode && !code) || k.nabouw.some(n => n.pad === b.pad)) continue;
    const data = await readFile(join(map, b.pad)),
      regel = { ...b, hash: String(b.sha256 || b.hash).toLowerCase() },
      f = isCode
        ? await codeFout(regel, new Uint8Array(data), id, paden)
        : await inhoudFout(regel, new Uint8Array(data));
    if (f) throw new Error(`${map}: ${f}`);
    uit.push({ pad: `steden/${id}/${b.pad}`, data });
  }
  // wat de engine van een stad van het spel uit stad.json leest, staat bij een pakket in pack.json
  const s = uit.find(b => b.pad.endsWith('/stad.json')),
    oud = JSON.parse(s.data),
    { stad } = schoneStad(oud, id);
  if (code && k.formaat === 2)
    Object.assign(stad, { code: k.ingang, spellen: k.spellen, teksten: k.teksten }, k.hal && { hal: k.hal });
  else if (code) Object.assign(stad, oud.code && { code: oud.code }, oud.hal && { hal: oud.hal });
  s.data = Buffer.from(JSON.stringify(stad));
  return { stad: k.stad, bestanden: uit };
}

/**
 * Verdeelt de bestanden van het spel. Geeft { bestanden, vooraf, deel }: wat er op de eigen host komt (met bronnen.json en de lijsten),
 * de regels voor in <head>, en hoeveel er elders vandaan komt.
 */
export function maakLicht(spel, I, versie, stad) {
  const delen = new Map(),
    eigen = [],
    opmaak = new Set(
      spel
        .filter(s => s.pad.endsWith('.css'))
        .flatMap(s =>
          [...s.data.toString().matchAll(/url\(['"]?(\.[^'")]+)/g)].map(m => posix.join(posix.dirname(s.pad), m[1]))
        )
    );
  for (const s of spel) {
    const d = deelVan(s.pad, opmaak);
    if (d === null) {
      eigen.push(s);
      continue;
    }
    if (!delen.has(d)) delen.set(d, []);
    delen.get(d).push(s);
    if (I.reserve) eigen.push(s);
  }
  const uit = [],
    lijsten = [];
  let elders = 0;
  for (const [pad, L] of delen) {
    const data = Buffer.from(
        JSON.stringify(Object.fromEntries(L.map(s => [s.pad.slice(pad.length), [s.data.length, hash(s.data)]])))
      ),
      h = hash(data),
      lijst = `bron/${pad ? pad.split('/')[1] : 'engine'}.${h.slice(0, 8)}.json`,
      bronnen = I.delen?.[pad] || I.standaard;
    for (const b of bronnen) if (!I.bronnen[b]) throw new Error(`onbekende bron "${b}" voor ${pad || 'de engine'}`);
    elders += L.reduce((n, s) => n + s.data.length, 0);
    uit.push({ pad: lijst, data });
    lijsten.push({ pad, mappen: pad ? ['data/'] : ENGINE, lijst, hash: h, bronnen });
  }
  const config = { formaat: 1, versie, wacht: I.wacht, bronnen: I.bronnen, delen: lijsten };
  uit.push({ pad: 'bronnen.json', data: Buffer.from(JSON.stringify(config)) });
  const nodig = lijsten.filter(d => !d.pad || d.pad === `steden/${stad}/`),
    hosts = new Set(
      nodig
        .map(d => I.bronnen[d.bronnen[0]])
        .filter(b => b.soort !== 'eigen')
        .map(b => new URL(bronAdres(b)).origin)
    ),
    haal = p => `<link rel="preload" as="fetch" crossorigin href="${p}">\n`;
  return {
    bestanden: [...eigen, ...uit],
    vooraf:
      `<meta name="bronnen" content="bronnen.json">\n` +
      [...hosts].map(h => `<link rel="preconnect" crossorigin href="${h}">\n`).join('') +
      haal('bronnen.json') +
      nodig.map(d => haal(d.lijst)).join(''),
    elders,
  };
}

/** de code die de starter bewaart: alles wat via import(...) nog bij kan komen hoort er ook bij */
export async function maakSw(bestanden, code, stad) {
  const mee = p =>
      code.has(p) ||
      /^(index\.html|bronnen\.json|.*\.css|engine\/versie\.json|steden\/steden\.json|steden\/[^/]+\/stad\.json|vendor\/.*\.woff2|tex\/start\.jpg|tex\/spel\/.*-klein\.webp)$/.test(
        p
      ) ||
      p.startsWith('bron/engine.') ||
      p.startsWith(`bron/${stad}.`),
    lijst = Object.fromEntries(bestanden.filter(s => mee(s.pad)).map(s => [s.pad, hash(s.data)])),
    // de catalogi van de andere talen (*/taal/en.js): die haalt de starter pas als iemand zo speelt
    talen = Object.fromEntries(
      bestanden.filter(s => /(^|\/)taal\/(?!nl\.)[a-z]{2}\.js$/.test(s.pad)).map(s => [s.pad, hash(s.data)])
    ),
    tekst = JSON.stringify(lijst),
    taalTekst = JSON.stringify(talen);
  return (await readFile(join(HIER, 'licht/sw.js'), 'utf8'))
    .replace('__VERSIE__', hash(tekst + taalTekst).slice(0, 10))
    .replace('__LIJST__', () => tekst)
    .replace('__TALEN__', () => taalTekst);
}

/** vraagt van elk deel de kleinste, de grootste en een middelste aan elke bron */
async function toets(map) {
  const spel = existsSync(join(map, 'spel/bronnen.json')) ? join(map, 'spel') : map,
    j = JSON.parse(await readFile(join(spel, 'bronnen.json'), 'utf8'));
  let mis = 0;
  for (const d of j.delen) {
    const L = Object.entries(JSON.parse(await readFile(join(spel, d.lijst), 'utf8'))).sort((a, b) => a[1][0] - b[1][0]),
      proef = [...new Set([L[0], L[L.length >> 1], L.at(-1)])];
    for (const naam of d.bronnen) {
      const b = j.bronnen[naam];
      if (b.soort === 'eigen') continue;
      for (const [p, [n, h]] of proef) {
        const url = bronAdres(b) + (d.pad + p).slice((b.wortel || '').length);
        let uitslag;
        try {
          const r = await fetch(url, {
              headers: { origin: 'https://voorbeeld.nl' },
              signal: AbortSignal.timeout(60e3),
            }),
            data = Buffer.from(await r.arrayBuffer());
          uitslag = !r.ok
            ? `antwoord ${r.status}`
            : r.headers.get('access-control-allow-origin') !== '*'
              ? 'mag niet vanaf een andere pagina (CORS)'
              : hash(data) !== h
                ? `een andere versie (${data.length} in plaats van ${n} bytes)`
                : '';
        } catch (e) {
          uitslag = e.message;
        }
        if (uitslag) mis++;
        console.log(`${uitslag ? 'FOUT' : 'goed'}  ${naam}  ${d.pad + p}${uitslag ? '  ' + uitslag : ''}`);
      }
    }
  }
  console.log(
    mis ? `${mis} bestanden kloppen niet: zet eerst de bronnen goed` : 'alle bronnen hebben de goede bestanden'
  );
  process.exitCode = mis ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [, , wat, map] = process.argv;
  if (wat === 'toets' && map) await toets(map);
  else {
    console.error('Gebruik: node tools/licht.mjs toets <map van de starter>');
    process.exitCode = 1;
  }
}
