#!/usr/bin/env node
// Kijkt de teksten na: elke sleutel in alle talen, dezelfde invulvelden, niets leeg of onvertaald, niets ongebruikt, en niet veel langer dan het Nederlands.
// node tools/taal/controleer.mjs [--vast]     --vast: laat ook zien hoeveel zichtbare tekst nog niet via t() loopt, per bestand
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { pathToFileURL } from 'node:url';
import { TALEN, plat } from '../../game/engine/kern/taal/taal.js';
import { GAME, zoek } from './zoek.mjs';
import { leesTeksten } from './lees.mjs';

/** hetzelfde woord in meer talen: mag gelijk zijn aan het Nederlands */
const GELIJK = /^(naam|auto|start|finish|ov\.(tram|bus)|nitro|driften)$|^knop\.|^(vlucht|weer)\.|^telefoon$/;
/** deze staan op een knop met een vaste maat: hooguit zoveel tekens */
const KNOP = [[/^knop\./, 7]];

const alle = (map = GAME, voor = '') =>
  readdirSync(map, { withFileTypes: true }).flatMap(d =>
    d.isDirectory()
      ? /^(vendor|data|tex|snd)$/.test(d.name)
        ? []
        : alle(join(map, d.name), `${voor}${d.name}/`)
      : [voor + d.name]
  );
const stukken = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : [v]),
  velden = s => [...new Set([...String(s).matchAll(/\{(\w+)(?::\w+)?\}/g)].map(m => m[1]))].sort().join();

/** { fouten, let: waarschuwingen, tel: sleutels per map } */
export async function kijkNa() {
  const P = alle(),
    fouten = [],
    let_ = [],
    tel = {};
  const mappen = P.filter(p => /(^|\/)taal\/index\.js$/.test(p)).map(p => posix.dirname(p));
  // welke sleutels vraagt de code? t kan in een bestand ook anders heten
  const vraag = Object.fromEntries(mappen.map(m => [m, { vast: new Set(), begin: new Set(), mogelijk: new Set() }]));
  for (const p of P.filter(p => p.endsWith('.js') && !/\/taal\//.test(p))) {
    const b = readFileSync(join(GAME, p), 'utf8');
    for (const m of b.matchAll(/import\s*\{\s*t(?:\s+as\s+(\w+))?\s*\}\s*from\s*'([^']*taal\/index\.js)'/g)) {
      const map = posix.dirname(posix.join(posix.dirname(p), m[2])),
        q = vraag[map],
        naam = m[1] || 't';
      if (!q) {
        fouten.push(`${p}: ${map}/index.js bestaat niet`);
        continue;
      }
      const roep = new RegExp(`(?:^|[^\\w$.])${naam}(\\.lijst|\\.groep|\\.heeft)?\\(((?:[^()]|\\([^()]*\\))*)$`);
      // staat er ergens t(sleutel) met een naam, dan telt elke tekst in dit bestand die een sleutel is als gebruikt
      const metNaam = new RegExp(`(?:^|[^\\w$.])${naam}\\(\\s*[a-z_$][\\w$.]*\\s*[,)]`, 'i').test(b);
      for (const s of leesTeksten(b)) {
        if (metNaam) q.mogelijk.add(s.tekst);
        const r = roep.exec(s.voor);
        if (!r || /,/.test(r[2].replace(/\{[^}]*\}|\([^()]*\)/g, ''))) continue;
        const na = b.slice(s.tot).trimStart();
        if (/^(===|!==|\?(?!\?))/.test(na)) continue; // hoort bij de voorwaarde
        if (r[1] === '.groep') q.begin.add(s.tekst + '.');
        else if (s.soort === 'sjabloon') q.begin.add(s.tekst.split('{…}')[0]);
        else if (na.startsWith('+')) q.begin.add(s.tekst);
        else q.vast.add(s.tekst + '\0' + p + ':' + s.regel);
      }
    }
  }
  const html = readFileSync(join(GAME, 'index.html'), 'utf8');
  for (const m of html.matchAll(/data-tekst(?:-html)?="([^"]+)"|data-tekst-attr="([^"]+)"/g))
    for (const s of m[1] ? [m[1]] : m[2].split(';').map(q => q.slice(q.indexOf(':') + 1).trim())) {
      const [naam, k] = s.includes(':') ? s.split(':') : ['engine', s],
        map = mappen.find(
          q => q === (naam === 'engine' ? 'engine/taal' : naam === 'spellen' ? 'spellen/taal' : `spellen/${naam}/taal`)
        );
      if (map) vraag[map].vast.add(k + '\0index.html');
      else fouten.push(`index.html: onbekend onderdeel in data-tekst="${s}"`);
    }

  for (const map of mappen) {
    const cat = {};
    for (const c of Object.keys(TALEN))
      try {
        cat[c] = plat((await import(pathToFileURL(join(GAME, map, c + '.js')).href)).default);
      } catch (e) {
        fouten.push(`${map}/${c}.js: ${e.message}`);
      }
    const nl = cat.nl;
    if (!nl) continue;
    tel[map] = Object.values(nl).reduce((n, v) => n + (Array.isArray(v) ? v.length : 1), 0);
    for (const [c, w] of Object.entries(cat)) {
      const zeg = (k, z) => fouten.push(`${map}/${c}.js: ${k} ${z}`);
      for (const k in w) if (!(k in nl)) zeg(k, 'bestaat niet in nl.js');
      for (const k in nl) {
        if (!(k in w)) {
          zeg(k, 'ontbreekt');
          continue;
        }
        const v = w[k];
        if (Array.isArray(v) !== Array.isArray(nl[k])) zeg(k, 'is hier wel en daar geen lijst');
        if (!stukken(v).length || stukken(v).some(s => typeof s !== 'string' || !s.trim())) zeg(k, 'is leeg');
        // een lijst mag per taal anders zijn, maar geen veld gebruiken dat niemand invult
        const mag = new Set(stukken(nl[k]).flatMap(s => velden(s).split(',')));
        for (const s of stukken(v)) {
          if (Array.isArray(v)) {
            for (const f of velden(s).split(','))
              if (f && !mag.has(f)) zeg(k, `gebruikt {${f}}, dat bestaat daar niet`);
          } else if (velden(s) !== velden(stukken(nl[k]).at(-1))) zeg(k, `heeft andere invulvelden: "${s}"`);
          if (/[“”"]\s*$|^\s|\s$/.test(s) && /^\s|\s$/.test(s)) zeg(k, 'begint of eindigt met een spatie');
          if (c === 'fr' && /[^\s\u00a0\u202f?!][?!;]|[a-zà-ÿ]:(\s|$)/.test(s))
            zeg(k, `mist een spatie voor ? ! ; of :  "${s}"`);
        }
        if (c === 'nl') continue;
        if (
          !GELIJK.test(k) &&
          JSON.stringify(v) === JSON.stringify(nl[k]) &&
          /[a-z]{3}/i.test(stukken(v)[0].replace(/\{[^}]*\}/g, ''))
        )
          let_.push(`${map}/${c}.js: ${k} is hetzelfde als in het Nederlands ("${stukken(v)[0]}")`);
        if (!Array.isArray(v)) {
          const a = Math.max(...stukken(nl[k]).map(s => s.length)),
            b = Math.max(...stukken(v).map(s => s.length)),
            max = KNOP.find(([r]) => r.test(k))?.[1];
          if (max ? b > max : a < 40 ? b > a * 1.7 + 8 : b > a * 1.4)
            let_.push(`${map}/${c}.js: ${k} is lang (${b} tegen ${a} tekens): "${stukken(v).at(-1)}"`);
        }
      }
    }
    const { vast, begin, mogelijk } = vraag[map],
      gebruikt = new Set([...vast].map(q => q.split('\0')[0]));
    for (const q of vast) {
      const [k, waar] = q.split('\0');
      if (!(k in nl)) fouten.push(`${waar} vraagt "${k}", dat staat niet in ${map}/nl.js`);
    }
    for (const k in nl)
      if (!gebruikt.has(k) && !mogelijk.has(k) && ![...begin].some(b => k.startsWith(b)))
        fouten.push(`${map}/nl.js: ${k} wordt nergens gebruikt`);
  }
  return { fouten, let: let_, tel };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const { fouten, let: L, tel } = await kijkNa();
  for (const f of fouten) console.log('FOUT  ' + f);
  for (const f of L) console.log('let op  ' + f);
  const om = Object.values(tel).reduce((a, b) => a + b, 0),
    R = Object.entries(zoek()).map(([p, q]) => [p, q.filter(s => s.soort !== 'opschrift').length]),
    nog = R.reduce((a, q) => a + q[1], 0);
  if (process.argv.includes('--vast'))
    for (const [p, n] of R.sort((a, b) => b[1] - a[1])) if (n) console.log(`${String(n).padStart(5)}  ${p}`);
  console.log(
    `${om} teksten in ${Object.keys(TALEN).length} talen (${Object.entries(tel)
      .map(([m, n]) => `${m} ${n}`)
      .join(', ')}); nog ongeveer ${nog} vast in de code`
  );
  console.log(fouten.length ? `${fouten.length} fouten in de teksten` : 'teksten in orde');
  process.exitCode = fouten.length ? 1 : 0;
}
