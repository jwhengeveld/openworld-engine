// Maakt in een lege tijdelijke map de eigen kopie waaruit gebouwd wordt: alleen de gekozen spellen en steden, en wat het doel nodig heeft.
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs';
import { mkdir, readFile, readdir, readlink, symlink, writeFile } from 'node:fs/promises';
import { dirname, join, posix } from 'node:path';
import { bestanden, herschrijfLijst, invoeren, maakPlan, spellen, WORTEL } from './kiezen.mjs';

/** voert f uit voor alle dingen, met een paar tegelijk. Stopt bij een fout of als het signaal afgaat, maar wacht dan tot alles wat liep echt klaar is */
export async function samen(L, f, signaal, n = 12) {
  let i = 0,
    fout = null;
  await Promise.all(
    Array.from({ length: Math.min(n, L.length) }, async () => {
      while (i < L.length && !fout) {
        try {
          signaal?.throwIfAborted();
          await f(L[i++]);
        } catch (e) {
          fout ||= e;
        }
      }
    })
  );
  if (fout) throw fout;
}

const mappen = async (paden, basis) => {
  for (const d of new Set(paden.map(p => dirname(p)))) await mkdir(join(basis, d), { recursive: true });
};

/** kopieert een map van het project mee, zonder verborgen bestanden en zonder wat `over` overslaat. Koppelingen binnen node_modules blijven koppelingen */
export async function kopieerMap(van, naar, { over = () => false, signaal } = {}) {
  await mkdir(naar, { recursive: true });
  const rij = [''],
    alles = [];
  for (let d; (d = rij.pop()) !== undefined;) {
    if (d) await mkdir(join(naar, d), { recursive: true });
    for (const e of await readdir(join(van, d), { withFileTypes: true })) {
      const p = posix.join(d, e.name);
      if (e.name.startsWith('._') || e.name === '.DS_Store' || over(p)) continue;
      if (e.isDirectory()) rij.push(p);
      else alles.push([p, e.isSymbolicLink()]);
    }
  }
  await samen(
    alles,
    async ([p, koppeling]) => {
      if (koppeling) return symlink(await readlink(join(van, p)), join(naar, p));
      await writeFile(join(naar, p), await readFile(join(van, p)), { mode: lstatSync(join(van, p)).mode & 0o777 });
    },
    signaal
  );
  return alles.length;
}

/** pack.json van een stad, met verse controlegetallen, in dezelfde vorm als tools/maak_stad.py pack */
async function verpak(map, s) {
  const L = [];
  for (const b of bestanden(map).filter(b => b.pad !== 'pack.json'))
    L.push({
      ...b,
      hash: createHash('sha256')
        .update(await readFile(join(map, b.pad)))
        .digest('hex')
        .slice(0, 16),
    });
  const { stad } = s;
  const lijst = {
    id: s.id,
    naam: stad.naam,
    regio: stad.regio || '',
    bron: stad.bron || 'nl',
    versie: stad.versie || s.versie || '1.0.0',
    engineMin: s.engineMin,
    ...(s.bron ? { maker: s.bron.maker, licentie: s.bron.licentie } : {}),
    aantalBestanden: L.length,
    totaalBytes: L.reduce((n, b) => n + b.grootte, 0),
    bestanden: L,
  };
  await writeFile(join(map, 'pack.json'), JSON.stringify(lijst, null, 2) + '\n');
}

/** steden.json voor deze release: de standaardstad vooraan, want Android en het beginscherm kijken naar de eerste */
export const stedenLijst = (S, standaard) => ({
  versie: 1,
  standaard,
  steden: [...S]
    .sort((a, b) => (b.id === standaard) - (a.id === standaard))
    .map(s => ({
      ...s.regel,
      id: s.id,
      naam: s.naam,
      regio: s.regel.regio || s.stad.regio || '',
      bron: s.regel.bron || s.stad.bron || 'nl',
      versie: s.versie,
      standaard: s.id === standaard,
    })),
});

/** zet de standaardstad en de lijst met steden in index.html, op dezelfde manier als tools/site.mjs */
export const metStad = (html, S, standaard) =>
  html
    .replace(/<meta name="(stad|steden)"[^>]*>\n?/g, '')
    .replace(
      /<\/head>/i,
      () =>
        `<meta name="stad" content="${standaard}">\n<meta name="steden" content="${S.map(s => s.id).join(',')}">\n</head>`
    );

/** maakt game/ in de kopie. Geeft het plan terug */
export async function kopieerSpel({ naar, keuze, plan, wortel = WORTEL, signaal, meld = () => {} }) {
  plan ||= maakPlan({ spellen: keuze.spellen, steden: keuze.steden, wortel });
  const G = join(naar, 'game');
  await mappen(
    plan.bestanden.map(b => b.naar),
    G
  );
  let klaar = 0;
  await samen(
    plan.bestanden,
    async b => {
      await writeFile(join(G, b.naar), await readFile(b.van));
      if (++klaar % 200 === 0) meld(`${klaar} van ${plan.bestanden.length} bestanden`);
    },
    signaal,
    16
  );
  const wijzig = async (p, f) => writeFile(join(G, p), f(await readFile(join(G, p), 'utf8')));
  await wijzig('spellen/lijst.js', t => herschrijfLijst(t, spellen(wortel), new Set(keuze.spellen)));
  await wijzig('index.html', t => metStad(t, keuze.steden, keuze.standaard));
  await writeFile(
    join(G, 'steden/steden.json'),
    JSON.stringify(stedenLijst(keuze.steden, keuze.standaard), null, 2) + '\n'
  );
  for (const s of keuze.steden) await verpak(join(G, 'steden', s.id), s);
  await writeFile(
    join(G, 'release.json'),
    JSON.stringify(
      {
        naam: keuze.naam,
        versie: keuze.versie,
        doel: keuze.doel,
        ...(keuze.vol && { vol: true }),
        standaard: keuze.standaard,
        steden: keuze.steden.map(s => ({
          id: s.id,
          naam: s.naam,
          versie: s.versie,
          ...(s.bron ? { bron: s.bron.adres } : {}),
        })),
        spellen: keuze.spellen,
      },
      null,
      2
    ) + '\n'
  );
  return plan;
}

/** kijkt of game/ in de kopie heel is; geeft een lijst fouten */
export function kijkKopie(G, keuze) {
  const fouten = [];
  for (const { pad } of bestanden(G)) {
    if (!pad.endsWith('.js') || pad.startsWith('vendor/')) continue;
    for (const q of invoeren(readFileSync(join(G, pad), 'utf8')))
      if (!existsSync(join(G, posix.dirname(pad), q))) fouten.push(`${pad} mist ${q}`);
  }
  const S = JSON.parse(readFileSync(join(G, 'steden/steden.json'), 'utf8'));
  if (S.steden.length !== keuze.steden.length || !S.steden[0]?.standaard)
    fouten.push('steden.json klopt niet met de keuze');
  for (const { id } of S.steden) {
    const map = join(G, 'steden', id),
      stad = existsSync(join(map, 'stad.json')) && JSON.parse(readFileSync(join(map, 'stad.json'), 'utf8'));
    if (!stad) fouten.push(`stad.json van ${id} ontbreekt`);
    else {
      for (const k of ['code', 'hal'])
        if (stad[k] && !existsSync(join(map, stad[k]))) fouten.push(`${id} mist ${stad[k]}`);
      const data = join(G, stad.data || `steden/${id}/data/`);
      if (!existsSync(data) || !readdirSync(data).length) fouten.push(`de kaart van ${id} ontbreekt`);
    }
  }
  return fouten;
}
