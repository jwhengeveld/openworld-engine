#!/usr/bin/env node
// De lijst waarmee de Android-app zichzelf bijwerkt: per onderdeel (engine met spellen, en elke stad) alle bestanden met grootte en SHA-256.
// pas-aan.mjs zet hem in de APK (wat er al is), tools/site.mjs --licht pages zet hem online (wat er nieuw is): app/overzicht.json, app/lijst.<hash>.json
// en app/b/<hash> voor de bestanden die online anders zijn dan in het spel. Het overzicht noemt de hash van de lijst, de lijst die van elk bestand:
// zo kan de app nooit een halve of gemengde versie in gebruik nemen.
// node android/lijst.mjs toets [adres] [--alles]    kijkt na het uitbrengen of alles er echt staat (standaard alle code en een greep uit de rest)
// node android/lijst.mjs proef <map> <versie>       maakt van game/ een nagemaakte nieuwere versie om de app mee te testen (zie README.md)
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HIER = dirname(fileURLToPath(import.meta.url));
export const LIJST = 'app-lijst.json';
export const sha256 = b => createHash('sha256').update(b).digest('hex');

/** waar de app kijkt. Vast in de APK: verandert dit, dan is er een nieuwe APK nodig */
export const BRON = {
  overzicht: 'https://jwhengeveld.github.io/openworld-engine/app/overzicht.json',
  spel: 'https://jwhengeveld.github.io/openworld-engine/',
  uitwijk: 'https://raw.githubusercontent.com/jwhengeveld/openworld-engine/v{versie}/game/',
  // steden met een eigen repository: een nieuwere pack.json daar werkt de stad bij zonder nieuwe engine
  steden: {
    nieuwegein: [
      'https://jwhengeveld.github.io/openworld-nl-nieuwegein/',
      'https://raw.githubusercontent.com/jwhengeveld/openworld-nl-nieuwegein/HEAD/',
    ],
    ijsselstein: [
      'https://jwhengeveld.github.io/openworld-ijsselstein/',
      'https://raw.githubusercontent.com/jwhengeveld/openworld-ijsselstein/HEAD/',
    ],
  },
  app: 'https://github.com/jwhengeveld/openworld-engine/releases/latest',
};
/** dezelfde indeling op een eigen adres, voor een proefapp */
const eigenBron = basis => ({
  overzicht: basis + 'app/overzicht.json',
  spel: basis,
  uitwijk: basis + 'v{versie}/game/',
  steden: { nieuwegein: [basis + 'nieuwegein/'], ijsselstein: [basis + 'ijsselstein/'] },
  app: BRON.app,
});
/** de begins van adressen waar de schil iets van mag halen: de host met de eerste map */
export const bronHosts = bron =>
  !bron
    ? []
    : [
        ...new Set(
          [bron.overzicht, bron.spel, bron.uitwijk, ...Object.values(bron.steden).flat()].map(a => {
            const u = new URL(a);
            return u.hostname === 'raw.githubusercontent.com'
              ? `${u.origin}/${u.pathname.split('/')[1]}/`
              : u.origin + '/';
          })
        ),
      ];

/** online gaan deze anders het web op (zonder commentaar, met regels voor de site erin); de app haalt ze daarom uit app/b/ */
export const isLos = pad => /\.js$|^index\.html$/.test(pad);
/** hoort niet bij het spel: van Capacitor, of de lijst zelf */
const NIET = new Set(['cordova.js', 'cordova_plugins.js', LIJST]);

/** maakt de lijst uit [{ pad, data }] */
export function maakLijst(bestanden) {
  const lees = pad => {
      const b = bestanden.find(q => q.pad === pad);
      if (!b) throw new Error(`${pad} ontbreekt`);
      return JSON.parse(b.data);
    },
    engine = lees('engine/versie.json'),
    delen = new Map([
      ['spel', { id: 'spel', soort: 'spel', naam: engine.naam, pad: '', versie: engine.versie, regels: {} }],
    ]);
  // een proefstad (steden.json) is geen los onderdeel maar gaat met de engine mee
  const steden = lees('steden/steden.json'),
    proef = new Set(steden.steden.filter(s => s.proef).map(s => s.id));
  for (const { pad } of bestanden) {
    const id = /^steden\/([^/]+)\/stad\.json$/.exec(pad)?.[1];
    if (!id || proef.has(id)) continue;
    const s = lees(pad);
    delen.set(id, {
      id,
      soort: 'stad',
      naam: s.naam,
      pad: `steden/${id}/`,
      versie: s.versie || '1.0.0',
      engineMin: s.engineMin || '',
      regels: {},
    });
  }
  for (const { pad, data } of [...bestanden].sort((a, b) => (a.pad < b.pad ? -1 : 1))) {
    if (NIET.has(pad)) continue;
    const d = delen.get(/^steden\/([^/]+)\//.exec(pad)?.[1]) || delen.get('spel');
    d.regels[pad.slice(d.pad.length)] = [data.length, sha256(data)];
  }
  return {
    formaat: 1,
    versie: engine.versie,
    schil: engine.schil || 1,
    // de lichte app (licht.mjs): zonder steden, en ze haalt er ook nooit vanzelf een op
    ...(steden.licht && { licht: true }),
    delen: [...delen.values()],
  };
}

async function loop(map, voor = '') {
  const uit = [];
  for (const d of await readdir(join(map, voor), { withFileTypes: true })) {
    if (d.name.startsWith('.') || d.name === 'Thumbs.db' || (!voor && /^proef.*\.html$/i.test(d.name))) continue;
    if (d.isDirectory()) uit.push(...(await loop(map, voor + d.name + '/')));
    else uit.push({ pad: voor + d.name, data: await readFile(join(map, voor + d.name)) });
  }
  return uit;
}
/** de lijst voor in de APK. Een release met een eigen keuze van steden en spellen (release.json van het bouwprogramma) werkt zichzelf niet bij: dan zou de volledige versie hem vervangen */
export async function lijstVanMap(map, eigen = '') {
  const L = await loop(map),
    keuze = L.find(b => b.pad === 'release.json'),
    lijst = maakLijst(L),
    bron = keuze && !JSON.parse(keuze.data).vol ? null : eigen ? eigenBron(eigen) : BRON;
  // de lichte app werkt alleen de engine en de spellen bij; steden komen daar uit het aanbod, als de speler ze kiest
  return { ...lijst, bron: bron && lijst.licht ? { ...bron, steden: {} } : bron };
}

/** wat er online komt te staan, als [{ pad, data }]. `staat(pad)` geeft de bytes die op spel/<pad> staan */
export function onlineVersie(bestanden, staat) {
  const lijst = maakLijst(bestanden),
    data = Buffer.from(JSON.stringify(lijst)),
    hash = sha256(data),
    los = new Map();
  for (const b of bestanden) {
    if (!b.data.length) throw new Error(`${b.pad} is leeg; is er nog iets bezig dat bestand te maken?`);
    if (isLos(b.pad)) los.set(sha256(b.data), b.data);
    else if (!staat(b.pad)?.equals(b.data))
      throw new Error(`${b.pad} staat niet onveranderd online; de app kan hem dan niet vinden`);
  }
  const naam = `lijst.${hash.slice(0, 12)}.json`;
  return [
    ...[...los].map(([h, d]) => ({ pad: `app/b/${h}`, data: d })),
    { pad: 'app/' + naam, data },
    {
      pad: 'app/overzicht.json',
      data: Buffer.from(
        JSON.stringify({
          formaat: 1,
          versie: lijst.versie,
          schil: lijst.schil,
          delen: Object.fromEntries(lijst.delen.map(d => [d.id, d.versie])),
          lijst: naam,
          hash,
          grootte: data.length,
        })
      ),
    },
  ];
}

/** haalt online op wat de app zou ophalen en vergelijkt het */
async function toets(basis, alles) {
  const haal = async p => {
      const r = await fetch(basis + p, { cache: 'no-store', signal: AbortSignal.timeout(60e3) });
      if (!r.ok) throw new Error(`${p}: antwoord ${r.status}`);
      return Buffer.from(await r.arrayBuffer());
    },
    o = JSON.parse(await haal('app/overzicht.json')),
    data = await haal('app/' + o.lijst);
  if (sha256(data) !== o.hash)
    throw new Error('de lijst hoort niet bij het overzicht; wacht een paar minuten en probeer het nog eens');
  const L = JSON.parse(data).delen.flatMap(d => Object.entries(d.regels).map(([p, r]) => [d.pad + p, ...r])),
    rest = L.filter(([p]) => !isLos(p)),
    rij = alles
      ? [...L]
      : [...L.filter(([p]) => isLos(p)), ...rest.filter((_, i) => i % Math.ceil(rest.length / 60) === 0)],
    aantal = rij.length,
    mis = [];
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      for (let r; (r = rij.shift());) {
        const [pad, n, h] = r;
        try {
          const b = await haal(isLos(pad) ? `app/b/${h}` : `spel/${pad}`);
          if (b.length !== n || sha256(b) !== h) throw new Error('een andere versie');
        } catch (e) {
          mis.push(`${pad}: ${e.message}`);
        }
      }
    })
  );
  for (const m of mis) console.log('FOUT ', m);
  console.log(
    mis.length
      ? `${mis.length} van ${aantal} bestanden kloppen niet: de app wacht met bijwerken tot dit goed is`
      : `versie ${o.versie} (schil ${o.schil}) staat er goed: ${aantal} van ${L.length} bestanden nagekeken`
  );
  return mis.length ? 1 : 0;
}

/** een nagemaakte nieuwere versie: hetzelfde spel met een ander versienummer, en met STUK=1 een spel dat niet start */
async function proef(naar, versie) {
  if (!/^\d+\.\d+\.\d+$/.test(versie || '') || existsSync(naar))
    throw new Error('geef een nieuwe map en een versie zoals 9.0.0');
  const L = await loop(join(HIER, '../game')),
    zet = (pad, f) => {
      const b = L.find(q => q.pad === pad);
      b.data = Buffer.from(f(b.data.toString()));
    };
  zet('engine/versie.json', t =>
    JSON.stringify({ ...JSON.parse(t), versie, ...(process.env.SCHIL && { schil: +process.env.SCHIL }) })
  );
  if (process.env.STUK) zet('main.js', () => 'throw new Error("deze proefversie start expres niet");\n');
  const online = new Map(L.map(b => [b.pad, b.data]));
  for (const b of [
    ...L.filter(q => !isLos(q.pad)).map(q => ({ pad: 'spel/' + q.pad, data: q.data })),
    ...onlineVersie(L, p => online.get(p)),
  ]) {
    await mkdir(dirname(join(naar, b.pad)), { recursive: true });
    await writeFile(join(naar, b.pad), b.data);
  }
  console.log(`proefversie ${versie} staat in ${naar}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [, , wat, ...rest] = process.argv,
    [een, twee] = rest.filter(a => !a.startsWith('--'));
  if (wat === 'toets')
    process.exitCode = await toets((een || BRON.spel).replace(/\/?$/, '/'), rest.includes('--alles'));
  else if (wat === 'proef' && een) await proef(een, twee);
  else {
    console.error('Gebruik: node android/lijst.mjs toets [adres] [--alles]  of  proef <map> <versie>');
    process.exitCode = 1;
  }
}
