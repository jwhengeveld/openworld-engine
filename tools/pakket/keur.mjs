// Keurt een pakketmap: alles wat het spel nakijkt, en daarnaast wat de maker nog moet weten (schema, licentie, adressen, vergeten bestanden).
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { adressen, invoer, stukjes, wijst } from '../../game/engine/kern/bron/code.js';
import {
  codeFout,
  controlegetal,
  groepVan,
  inhoudFout,
  kijkLijst,
  schoneStad,
} from '../../game/engine/kern/bron/nakijken.js';
import { geldigInhoudPad, samenvoegenStad } from '../../game/engine/kern/bron/stadinhoud.js';
import { inPakket } from './inpakken.mjs';
import { kijkSchema, leesSchema } from './schema.mjs';

const lees = p => JSON.parse(readFileSync(p, 'utf8')),
  NET = new Set(['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'sendBeacon', 'importScripts']);

/** wat er in één codebestand opvalt buiten de invoer om: { fouten, let, diep } */
export function kijkCode(tekst, pad, id, wortel) {
  const fouten = [],
    diep = [],
    eigen = [],
    L = stukjes(tekst),
    let_ = [];
  // bronnen.js van een landpakket is de lijst met open gegevens: daar horen adressen in, alleen met https
  const bronnen = /^land-/.test(id) && pad === 'bronnen.js';
  for (const u of new Set(adressen(tekst)))
    if (!bronnen || !u.startsWith('https://'))
      fouten.push(`${pad} bevat een adres van buiten (${u.slice(0, 80)}). Zet wat je nodig hebt in het pakket`);
  L.forEach((q, i) => {
    if (q.s !== 'woord' || L[i - 1]?.v === '.') return;
    if (NET.has(q.v) && L[i + 1]?.v === '(')
      let_.push(`${pad} gebruikt ${q.v}; gebruik bestand(), bytes() of lees() uit 'openworld'`);
    if ((q.v === 'eval' || q.v === 'Function') && L[i + 1]?.v === '(') let_.push(`${pad} gebruikt ${q.v}()`);
    if (q.v === 'import' && L[i + 1]?.v === '.' && L[i + 2]?.v === 'meta')
      let_.push(`${pad} gebruikt import.meta; dat wijst niet naar je pakket. Gebruik bestand('…')`);
  });
  for (const { naam } of invoer(tekst).uit) {
    const w = wijst(naam, pad, id);
    if (!w.spel) {
      if (w.pakket) eigen.push(w.pakket);
      continue;
    }
    diep.push(w.spel);
    if (!existsSync(join(wortel, 'game', w.spel)))
      fouten.push(`${pad} vraagt ${w.spel}, en dat bestand is er niet in deze versie van de engine`);
  }
  return { fouten, let: [...new Set(let_)], diep, eigen };
}

/** de eerste kring in `kaart` (bestand -> wat het invoert), of null. De code van een pakket draait uit het geheugen; bestanden die elkaar invoeren laden dan niet */
export function kring(kaart) {
  const klaar = new Set();
  const loop = (p, pad) => {
    if (pad.includes(p)) return [...pad.slice(pad.indexOf(p)), p];
    if (klaar.has(p)) return null;
    for (const n of kaart.get(p) || []) {
      const k = loop(n, [...pad, p]);
      if (k) return k;
    }
    klaar.add(p);
    return null;
  };
  for (const p of kaart.keys()) {
    const k = loop(p, []);
    if (k) return k;
  }
  return null;
}

/** Geeft { fouten, let, k }: `k` is wat kijkLijst van het pakket maakt. `wortel` is de map van de engine */
export async function keurPakket(map, { wortel, engine } = {}) {
  map = resolve(map);
  engine ||= lees(join(wortel, 'game/engine/versie.json')).versie;
  const fouten = [],
    let_ = [],
    uit = k => ({ fouten: [...new Set(fouten)], let: [...new Set(let_)], k });
  if (!existsSync(join(map, 'pack.json'))) return (fouten.push(`er staat geen pack.json in ${map}`), uit(null));
  let lijst;
  try {
    lijst = lees(join(map, 'pack.json'));
  } catch (e) {
    return (fouten.push(`pack.json is geen geldige JSON (${e.message})`), uit(null));
  }
  if (lijst.formaat === 2) {
    fouten.push(...kijkSchema(lijst, leesSchema('pack-2')).map(t => `pack.json: ${t}`));
    if (lijst.soort !== 'bundel' && !lijst.bestanden?.length)
      return (
        fouten.push(`de lijst met bestanden is leeg; draai eerst: node tools/compileer.mjs uitgeven ${map}`),
        uit(null)
      );
  }
  const bezet = lees(join(wortel, 'game/steden/steden.json')).steden.map(s => s.id),
    k = kijkLijst(lijst, { engine });
  fouten.push(...k.fouten);
  let_.push(...k.let);
  if (bezet.includes(lijst.id))
    let_.push(
      `"${lijst.id}" hoort al bij het spel zelf. Een speler kan dit pakket daar niet aan toevoegen; kies voor een eigen pakket een andere id`
    );
  if (k.fouten.length) return uit(k);

  if (k.soort === 'bundel') {
    for (const d of k.delen) {
      const q = await keurPakket(join(map, d.map), { wortel, engine });
      fouten.push(...q.fouten.map(t => `${d.map} ${t}`));
      let_.push(...q.let.map(t => `${d.map} ${t}`));
      if (q.k && q.k.soort !== d.soort) fouten.push(`${d.map} is een ${q.k.soort}, in de bundel staat ${d.soort}`);
    }
    return uit(k);
  }

  const paden = new Set([...k.bestanden, ...k.later, ...k.codeBestanden].map(b => b.pad)),
    diep = new Set(),
    kaart = new Map();
  for (const b of [...k.bestanden, ...k.later, ...k.codeBestanden, ...k.nabouw]) {
    const p = join(map, b.pad);
    if (!existsSync(p)) {
      fouten.push(`${b.pad} ontbreekt`);
      continue;
    }
    const d = new Uint8Array(readFileSync(p)),
      groep = groepVan(b.pad);
    if (groep === 'nabouw') {
      if (b.hash !== (await controlegetal(d))) fouten.push(`het controlegetal van ${b.pad} klopt niet`);
      continue;
    }
    const f = groep === 'code' && k.formaat === 2 ? await codeFout(b, d, k.stad.id, paden) : await inhoudFout(b, d);
    if (f) fouten.push(f);
    if (groep !== 'code' || k.formaat !== 2 || b.pad.endsWith('.css')) continue;
    const c = kijkCode(new TextDecoder().decode(d), b.pad, k.stad.id, wortel);
    fouten.push(...c.fouten);
    let_.push(...c.let);
    c.diep.forEach(n => diep.add(n));
    kaart.set(b.pad, c.eigen);
  }
  const rond = kring(kaart);
  if (rond) fouten.push(`${rond.join(' -> ')}: deze bestanden voeren elkaar in; haal het gedeelde deel eruit`);
  if (fouten.some(t => /controlegetal|zo groot als/.test(t)))
    let_.push(`er is na het inpakken iets veranderd; draai opnieuw: node tools/compileer.mjs uitgeven ${map}`);
  if (diep.size)
    let_.push(
      `de code gebruikt ${diep.size} bestand(en) van de engine buiten de ingang 'openworld' om; die kunnen bij een nieuwe versie veranderen. Zet engineMax op de versie waarmee je getest hebt`
    );
  if (k.hal && [...invoer(readFileSync(join(map, k.hal), 'utf8')).uit].some(q => !wijst(q.naam, k.hal, k.stad.id).vast))
    fouten.push(`${k.hal} is de hal: die wordt als eerste geladen en mag alleen three invoeren`);

  if (k.soort === 'stad') {
    let stad;
    try {
      stad = lees(join(map, 'stad.json'));
    } catch {
      return uit(k); // al gemeld door inhoudFout
    }
    if (Array.isArray(stad.inhoud)) {
      const delen = [];
      const gezien = new Set();
      for (const rel of stad.inhoud) {
        if (!geldigInhoudPad(rel)) {
          fouten.push(`stad.json: ongeldig inhoudspad "${rel}" (verwacht inhoud/<naam>.json)`);
          continue;
        }
        if (gezien.has(rel)) {
          fouten.push(`stad.json: inhoudspad "${rel}" staat er dubbel in`);
          continue;
        }
        gezien.add(rel);
        if (!paden.has(rel)) {
          fouten.push(`${rel} staat in stad.inhoud maar niet in pack.json`);
          continue;
        }
        let data;
        try {
          data = lees(join(map, rel));
        } catch (e) {
          fouten.push(`${rel} is geen geldige JSON (${e.message})`);
          continue;
        }
        if (k.formaat === 2) fouten.push(...kijkSchema(data, leesSchema('inhoud')).map(t => `${rel}: ${t}`));
        delen.push({ pad: rel, data });
      }
      const samengevoegd = samenvoegenStad(stad, delen);
      fouten.push(...samengevoegd.fouten);
      stad = samengevoegd.stad;
    }
    if (k.formaat === 2) {
      fouten.push(...kijkSchema(stad, leesSchema('stad')).map(t => `stad.json: ${t}`));
      const losseJs = [...k.codeBestanden].map(b => b.pad).filter(p => !p.includes('/') && /\.m?js$/.test(p));
      if (losseJs.length)
        let_.push(
          `tip: zet losse codebestanden (${losseJs.slice(0, 4).join(', ')}${losseJs.length > 4 ? '…' : ''}) liever in code/ voor een overzichtelijke repository`
        );
      for (const doc of ['AGENTS.md', 'CONTRIBUTING.md'])
        if (!existsSync(join(map, doc)))
          let_.push(`tip: voeg ${doc} toe zodat bijdragers en agents snel kunnen helpen`);
    }
    fouten.push(...schoneStad(stad, k.stad.id).fouten);
    if (![...paden].some(p => /^data\/world\.(json|bin)$/.test(p)))
      fouten.push(
        'de kaart ontbreekt (data/world.json). Maak haar met python3 tools/maak_stad.py en geef de stad uit naar deze map'
      );
    if (stad.versie && stad.versie !== k.stad.versie)
      let_.push(`stad.json is versie ${stad.versie}, pack.json ${k.stad.versie}`);
  }
  if (k.formaat === 2) {
    if (!k.stad.maker) fouten.push('er staat geen maker in pack.json');
    if (!k.stad.licentie)
      fouten.push(
        'er staat geen licentie in pack.json (bijvoorbeeld { "gegevens": "ODbL-1.0", "code": "MIT", "beelden": "CC-BY-4.0" })'
      );
    if (k.soort === 'stad' && !lijst.bronvermelding?.length)
      fouten.push('er staat geen bronvermelding in pack.json: noem waar de kaart vandaan komt');
    if (/jouw-naam|VUL IN/i.test(JSON.stringify(k.manifest)))
      let_.push('in pack.json staat nog tekst uit het sjabloon ("jouw-naam" of "VUL IN")');
    if (!existsSync(join(map, 'LICENSE'))) let_.push('er is geen bestand LICENSE');
    for (const s of k.spellen)
      if (!s.beeld) let_.push(`het spel "${s.id}" heeft geen beeld voor de tegel; het spel toont dan de tekening`);
    const los = inPakket(map).filter(p => !paden.has(p) && !k.nabouw.some(b => b.pad === p));
    if (los.length)
      let_.push(`niet in de lijst: ${los.slice(0, 5).join(', ')}${los.length > 5 ? ` en ${los.length - 5} meer` : ''}`);
  }
  return uit(k);
}
