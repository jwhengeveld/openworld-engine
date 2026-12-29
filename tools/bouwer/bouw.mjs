#!/usr/bin/env node
// Bouwt een release zonder scherm, en beheert de steden van buiten. Uitleg: docs/BOUWEN.md. Met scherm: node tools/bouwer/start.mjs
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { leesBron, Magazijn } from './bronnen.mjs';
import { gereedschap, DOELEN, leesbaar, NAMEN } from './doelen.mjs';
import { spellen, steden } from './kiezen.mjs';
import { bouw, engineVersie, maakKeuze, STAPPEN, TIJDELIJK, UITVOER } from './samenstellen.mjs';

const HULP = `Gebruik:
  node tools/bouwer/bouw.mjs --doel ${DOELEN.join('|')} --steden nieuwegein,ijsselstein [--spellen alle|vrij,race]
       [--standaard <stad>] [--naam "<naam>"] [--uit <map>] [--tijdelijk <map>] [--droog] [--bewaar]
  node tools/bouwer/bouw.mjs --instelling release.json     dezelfde namen als hierboven, in een bestand
  node tools/bouwer/bouw.mjs --lijst                       welke doelen, spellen en steden er zijn
  node tools/bouwer/bouw.mjs --stad-erbij <bron> [--ja]    bron: /pad/naar/map, https://…/pack.json of eigenaar/naam@label:map
  node tools/bouwer/bouw.mjs --stad-weg <stad>`;

const tekst = { type: 'string' },
  ja = { type: 'boolean' };
async function begin() {
  const { values: v } = parseArgs({
    options: {
      doel: tekst,
      steden: tekst,
      spellen: tekst,
      standaard: tekst,
      naam: tekst,
      uit: tekst,
      tijdelijk: tekst,
      instelling: tekst,
      'stad-erbij': tekst,
      'stad-weg': tekst,
      droog: ja,
      bewaar: ja,
      lijst: ja,
      ja,
      help: ja,
    },
  });
  if (v.help || !Object.keys(v).length) return console.log(HULP);
  const I = v.instelling ? JSON.parse(readFileSync(v.instelling, 'utf8')) : {},
    tijdelijk = resolve(v.tijdelijk || I.tijdelijk || TIJDELIJK),
    magazijn = new Magazijn(tijdelijk),
    af = new AbortController();
  for (const s of ['SIGINT', 'SIGTERM']) process.once(s, () => af.abort(new Error('afgebroken')));

  if (v.lijst) return toonLijst(magazijn);
  if (v['stad-weg']) {
    if (!magazijn.lijst().some(s => s.id === v['stad-weg'])) throw new Error('die stad is niet van buiten toegevoegd');
    await magazijn.haalWeg(v['stad-weg']);
    return console.log(`${v['stad-weg']} is weggehaald`);
  }
  if (v['stad-erbij']) return stadErbij(magazijn, v['stad-erbij'], v.ja, af.signal);

  const keuze = maakKeuze({ ...I, ...v }, { magazijn });
  const r = await bouw(keuze, {
    uit: resolve(v.uit || I.uit || UITVOER),
    tijdelijk,
    droog: v.droog,
    bewaar: v.bewaar,
    signaal: af.signal,
    meld: m => {
      if (m.soort === 'stap') console.log(`\n[${m.nr + 1}/${STAPPEN.length}] ${m.naam}`);
      else if (m.soort === 'opdracht') console.log(`  > ${m.tekst}`);
      else if (m.soort === 'regel') console.log('  ' + m.tekst);
      else
        for (const c of m.controles)
          console.log(`  [${c.stand}] ${c.naam}: ${c.tekst}${c.hulp ? `\n         ${c.hulp}` : ''}`);
    },
  });
  if (!r.droog) console.log(`\nKlaar: ${r.resultaten.map(q => `${q.pad} (${leesbaar(q.grootte)})`).join('\n       ')}`);
}

function toonLijst(magazijn) {
  console.log(`Engine ${engineVersie()}\n\nDoelen`);
  for (const d of DOELEN) {
    const mis = gereedschap(d).filter(g => !g.ok);
    console.log(
      `  ${d.padEnd(9)} ${NAMEN[d]}: ${mis.length ? 'kan hier niet. ' + mis.map(g => `${g.tekst}. ${g.hulp}`).join(' ') : 'kan hier'}`
    );
  }
  console.log('\nSpellen');
  for (const s of spellen()) console.log(`  ${s.id.padEnd(11)} ${s.naam}${s.altijd ? ' (gaat altijd mee)' : ''}`);
  console.log('\nSteden');
  for (const s of [...steden(), ...magazijn.lijst()])
    console.log(
      `  ${s.id.padEnd(14)} ${s.naam} ${s.versie}, ${leesbaar(s.grootte)}${s.bron ? `, van buiten: ${s.bron.adres}` : ''}`
    );
}

async function stadErbij(magazijn, invoer, akkoord, signaal) {
  const bron = leesBron(invoer, { map: true });
  if (bron.fout) throw new Error(bron.fout);
  const b = await magazijn.bekijk(bron, { engine: engineVersie(), signaal, meld: t => console.log('  ' + t) });
  if (b.stad) {
    const s = b.stad;
    console.log(
      `\n  naam       ${s.naam} (${s.id})\n  maker      ${s.maker || 'staat er niet bij'}\n  versie     ${s.versie}\n  licentie   ${s.licentie || 'staat er niet bij'}\n  grootte    ${leesbaar(b.totaal)}, ${b.aantal} bestanden\n  bron       ${b.bron}`
    );
  }
  for (const t of b.let) console.log(`  let op     ${t}`);
  if (b.fouten.length) throw new Error(`deze stad komt er niet in: ${b.fouten.slice(0, 8).join('; ')}`);
  if (!akkoord && process.stdin.isTTY) {
    const r = createInterface({ input: process.stdin, output: process.stdout });
    akkoord = /^j/i.test(await r.question('\nToevoegen? (j/n) '));
    r.close();
  }
  if (!akkoord) {
    await magazijn.gooiWeg(b);
    return console.log('\nNiet toegevoegd. Klopt het, geef dan dezelfde opdracht met --ja.');
  }
  console.log(`\n${await magazijn.voegToe(b)} is toegevoegd`);
}

begin().catch(e => {
  console.error(`\nNiet gelukt: ${e.message}`);
  process.exitCode = 1;
});
