// Weet welke spellen en steden er zijn, en rekent uit welke bestanden een keuze nodig heeft. Leest alleen; niets wordt gewijzigd.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

export const WORTEL = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const lees = p => readFileSync(p, 'utf8'),
  json = p => JSON.parse(lees(p));

/** alle bestanden onder een map, als [{ pad, grootte }] met schuine strepen. Verborgen bestanden en koppelingen tellen niet mee */
export function bestanden(map, voor = '') {
  const uit = [];
  for (const d of readdirSync(map, { withFileTypes: true })) {
    if (d.name.startsWith('.') || d.name === 'Thumbs.db') continue;
    if (d.isDirectory()) uit.push(...bestanden(join(map, d.name), voor + d.name + '/'));
    else if (d.isFile()) uit.push({ pad: voor + d.name, grootte: statSync(join(map, d.name)).size });
  }
  return uit.sort((a, b) => (a.pad < b.pad ? -1 : 1));
}

/** spellen die gewoon altijd meegaan: rondlopen is de basis waar elk spel op terugvalt */
export const ALTIJD = ['vrij'];

/** alle spellen uit lijst.js, met hun naam en wat ze van een stad vragen */
export function spellen(wortel = WORTEL) {
  const S = join(wortel, 'game/spellen');
  return [...lees(join(S, 'lijst.js')).matchAll(/^import (\w+) from '\.\/([a-z0-9-]+)\/spel\.js';$/gm)].map(
    ([, naam, map]) => {
      const spel = { id: map, invoer: naam, naam: map, altijd: ALTIJD.includes(map), compleet: true };
      const f = join(S, map, 'spel.js');
      if (!existsSync(f)) return { ...spel, compleet: false, reden: 'spel.js ontbreekt' };
      const t = lees(f),
        vanaf = t.slice(Math.max(0, t.search(new RegExp(`\\n  id: '${map}'`)))),
        veld = n => new RegExp(`\\n  ${n}: (['\`])(.*?)\\1`).exec(vanaf)?.[2];
      spel.geheim = /\n  geheim: true/.test(vanaf);
      spel.naam = spel.geheim ? 'Geheime modus' : veld('naam') || map;
      spel.heeft = veld('heeft') || null;
      if (map === 'zombie') spel.volwassen = true;
      if (map === 'voorbeeld') spel.voorbeeld = true;
      if (/\n  css: true/.test(vanaf) && !existsSync(join(S, map, 'spel.css')))
        return { ...spel, compleet: false, reden: 'spel.css ontbreekt' };
      return spel;
    }
  );
}

/** alle steden die bij het project horen, met hun gegevens uit stad.json */
export function steden(wortel = WORTEL) {
  const D = join(wortel, 'game/steden');
  return json(join(D, 'steden.json'))
    .steden.filter(s => /^[a-z0-9-]+$/.test(s.id))
    .map(regel => stadUit(join(D, regel.id), regel, wortel));
}

/** één stad uit een map; `regel` is haar regel voor steden.json */
export function stadUit(map, regel, wortel = WORTEL, bron = null) {
  const uit = { id: regel.id, naam: regel.naam, versie: regel.versie, proef: !!regel.proef, regel, map, bron, let: [] };
  try {
    const stad = json(join(map, 'stad.json'));
    // een stad kan de kaart van een andere stad lenen: die map moet dan ook mee
    const leent = !bron && /^steden\/([a-z0-9-]+)\/data\/$/.exec(stad.data || '')?.[1];
    Object.assign(uit, {
      stad,
      engineMin: stad.engineMin || '2.0.0',
      leent: leent && leent !== regel.id ? leent : null,
    });
    uit.bestanden = bestanden(map).filter(
      b => b.pad !== 'pack.json' && b.pad !== 'pijplijn.json' && !(bron && /\.m?js$/i.test(b.pad))
    );
    if (uit.leent) uit.geleend = bestanden(join(wortel, 'game', stad.data));
    uit.grootte = [...uit.bestanden, ...(uit.geleend || [])].reduce((n, b) => n + b.grootte, 0);
    const lijst = existsSync(join(map, 'pack.json')) ? json(join(map, 'pack.json')).bestanden : null;
    if (lijst) {
      const L = new Map(lijst.map(b => [b.pad, b.grootte]));
      if (L.size !== uit.bestanden.length || uit.bestanden.some(b => L.get(b.pad) !== b.grootte))
        uit.let.push(`de bestandenlijst van ${uit.naam} loopt achter; de release krijgt een nieuwe`);
    }
    if (!uit.leent && !uit.bestanden.some(b => b.pad.startsWith('data/'))) uit.fout = 'de kaartgegevens ontbreken';
  } catch (e) {
    uit.fout = `stad.json is niet te lezen (${e.message})`;
    uit.bestanden = [];
    uit.grootte = 0;
  }
  return uit;
}

/** de paden die een stuk JavaScript met een vaste naam invoert of ophaalt, zonder wat in commentaar staat */
export function invoeren(tekst) {
  const t = tekst.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''),
    uit = new Set();
  for (const re of [
    /(?:^|[\n;}\s])(?:import|export)\s*(?:[\w$*{][^'"()]*?from\s*)?['"](\.[^'"]+)['"]/g,
    /\bimport\(\s*['"](\.[^'"]+)['"]\s*\)/g,
    /\bnew URL\(\s*['"](\.[^'"]+)['"]\s*,\s*import\.meta\.url/g,
  ])
    for (const m of t.matchAll(re)) if (!m[1].endsWith('/')) uit.add(m[1]);
  return [...uit];
}

/** maakt van lijst.js een versie met alleen de gekozen spellen. De verdeler (modes.js) rekent op het zombiespel en de geheime modus: daarvoor blijft een lege plek over */
export function herschrijfLijst(tekst, alle, gekozen) {
  const weg = alle.filter(s => !gekozen.has(s.id));
  if (!weg.length) return tekst;
  const begin = tekst.indexOf('export const SPELLEN = ['),
    eind = tekst.indexOf('\n  ],', begin);
  if (begin < 0 || eind < 0) throw new Error('lijst.js heeft een andere vorm dan de bouwer kent');
  let kop = tekst.slice(0, begin),
    rij = tekst.slice(begin, eind),
    rest = tekst.slice(eind);
  for (const s of weg) {
    kop = kop.replace(`import ${s.invoer} from './${s.id}/spel.js';\n`, '');
    const oud = rij;
    rij = rij.replace(
      new RegExp(`\\n    (?:${s.invoer}|\\.\\.\\.\\([^\\n]*\\[${s.invoer}\\][^\\n]*\\)),`),
      s.geheim ? `\n    nietHier('${s.id}', true),` : ''
    );
    if (rij === oud) throw new Error(`lijst.js: de regel van ${s.id} is niet gevonden`);
  }
  const leeg = weg.filter(s => s.geheim || s.volwassen);
  if (leeg.length) {
    const plek = kop.lastIndexOf('/** alle spellen'),
      hier = plek < 0 ? kop.length : plek;
    kop =
      kop.slice(0, hier) +
      `/** een lege plek voor een spel dat niet in deze release zit */\nconst nietHier = (id, geheim = false) => ({\n  id,\n  geheim,\n  naam: 'Niet in deze versie',\n  desc: 'Dit onderdeel zit niet in deze versie.',\n  kanNiet: () => 'Dit onderdeel zit niet in deze versie.',\n  start() {},\n});\n` +
      kop.slice(hier);
  }
  const los = leeg.filter(s => !s.geheim);
  if (los.length) {
    const plek = 'export const GAME_MODES = [];';
    if (!rest.includes(plek)) throw new Error('lijst.js heeft een andere vorm dan de bouwer kent');
    rest = rest.replace(plek, los.map(s => `SPEL['${s.id}'] = nietHier('${s.id}');\n`).join('') + plek);
  }
  return kop + rij + rest;
}

/**
 * Welke bestanden horen bij deze keuze? Geeft { bestanden: [{ naar, van, grootte }], gebleven } met paden onder game/.
 * Bestanden van een weggelaten spel blijven staan als iets anders ze nog invoert: zo is er nooit een kapotte invoer.
 */
export function maakPlan({ spellen: gekozen, steden: S, wortel = WORTEL }) {
  const G = join(wortel, 'game'),
    alleSpellen = spellen(wortel),
    kies = new Set(gekozen),
    weg = alleSpellen.filter(s => !kies.has(s.id)).map(s => `spellen/${s.id}/`),
    mee = new Map(),
    wacht = new Map(); // bestanden van weggelaten spellen: alleen mee als ze nodig blijken
  for (const d of readdirSync(G, { withFileTypes: true })) {
    if (d.name.startsWith('.') || d.name === 'steden' || /^proef.*\.html$/i.test(d.name)) continue;
    const L = d.isDirectory()
      ? bestanden(join(G, d.name), d.name + '/')
      : [{ pad: d.name, grootte: statSync(join(G, d.name)).size }];
    for (const b of L)
      (weg.some(w => b.pad.startsWith(w)) ? wacht : mee).set(b.pad, {
        naar: b.pad,
        van: join(G, b.pad),
        grootte: b.grootte,
      });
  }
  for (const s of S) {
    for (const b of s.bestanden) {
      const naar = `steden/${s.id}/${b.pad}`;
      mee.set(naar, { naar, van: join(s.map, b.pad), grootte: b.grootte });
    }
    for (const b of s.geleend || []) {
      const naar = s.stad.data + b.pad;
      mee.set(naar, { naar, van: join(G, naar), grootte: b.grootte });
    }
  }
  const rij = [...mee.keys()].filter(p => p.endsWith('.js') && !p.startsWith('vendor/')),
    gebleven = [];
  let bieb = false;
  for (let p; (p = rij.pop());) {
    let t = lees(mee.get(p).van);
    if (p === 'spellen/lijst.js') t = herschrijfLijst(t, alleSpellen, kies);
    if (p !== 'engine/bouw/bibliotheek.js' && /\bbibliotheek\.js\b/.test(t)) bieb = true;
    for (const q of invoeren(t)) {
      const doel = posix.join(posix.dirname(p), q);
      if (!wacht.has(doel)) continue;
      mee.set(doel, wacht.get(doel));
      wacht.delete(doel);
      gebleven.push(doel);
      if (doel.endsWith('.js')) rij.push(doel);
    }
  }
  // de losse modellen en texturen gaan alleen mee als iets ze echt gebruikt, net als op de site
  if (!bieb) for (const p of mee.keys()) if (/^(data|tex)\/bibliotheek\//.test(p)) mee.delete(p);
  const uit = [...mee.values()];
  return { bestanden: uit, gebleven, grootte: uit.reduce((n, b) => n + b.grootte, 0) };
}
