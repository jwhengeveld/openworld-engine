#!/usr/bin/env node
// Vindt alle vaste teksten in game/ die een speler te zien krijgt en nog niet via t() lopen.
// node tools/taal/zoek.mjs [deel van een pad] [--lijst] [--json] [--alles]     --lijst: elke tekst met zijn regel; --alles: ook de opschriften in de wereld
// Soorten: vast, invulling, meervoud, canvas (op een textuur of canvas getekend), gegevens (stad.json en andere json), html, css,
// en opschrift (borden, winkels en drukwerk in de wereld: die blijven in de taal van de stad en tellen niet mee als werk).
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { leesTeksten } from './lees.mjs';

export const GAME = join(dirname(fileURLToPath(import.meta.url)), '../../game');

const OVERSLAAN = /^(vendor|data|tex|snd)\/|\/data\/|(^|\/)taal\/|licenties\.txt|\.schema\.json$/,
  // borden, etalages, meubels, verpakkingen: opschriften in de wereld
  OPSCHRIFT =
    /^engine\/(wereld|bouw)\/|^engine\/spoor\/(borden|perronding|stationsbouw|stationshal|dingen|bak|vel|perronbouw)\.js|^engine\/leven\/(wagenlak|ambulak|bouwpakket|schepen|boten|wagenbeeld|kleding)\.js|^steden\/[^/]+\/(inrichting|plaza|plein|hal|molen|garage|lantaarnstede|bakens|gasten|buurt|oud|dak|lift|fort)\.js/,
  // alleen voor de maker of voor onszelf
  TECHNIEK =
    /^engine\/(beeld|effect|geluid)\/|^engine\/maak\/(bronnen|lezers|ov|trein|zoeken)\.js|versie\.json|pijplijn\.json|grens\.json/;

const ZICHTBAAR =
    /(?:toast|say|zeg|bel|melding|titel|kop|prompt|roepUit|toonKeuze|laadFout|halte|confirm|alert|knop|regel|wolk)\(\s*(?:[^()]*,\s*)?$|\b(?:t|d|s|sub|naam|desc|kop|tekst|titel|tip|zin|label|uitleg|knop|wat|eenheid|groot|rechts|uit|placeholder|title|ariaLabel|textContent|innerHTML|innerText|terug|reden)\s*[:=]\s*(?:[^,;{}[\]()'"`]*[?:|&]\s*)?$|aria-label['"],\s*$|fillText\(\s*$/,
  NIET =
    /(?:\bconsole\.\w+|Error|querySelector(?:All)?|getElementById|closest|matches|addEventListener|removeEventListener|createElement(?:NS)?|getContext|import|haak|roep|roepAf|eerste|classList\.\w+|CustomEvent|sfx\.\w+|speel|lus|lees|schrijf|leesObject|wis|sleutel|eigenSleutel|leesOud|setProperty|removeProperty|getItem|setItem|removeItem|includes|startsWith|endsWith|split|replace|replaceAll|join|indexOf|RegExp|fetch|get|has|set|URL|test|cssText|\$)\(\s*(?:[^()]*,\s*)?$|\bfrom\s*$|\bimport\s*$|(?:===?|!==?)\s*$|\bcase\s*$|\b(?:font|fillStyle|strokeStyle|className|cssText|id|type|key|src|href|soort|icoon|tekening|kleur|css|background|filter|transform|transition|animation|pad|url|mode|modus|gezicht|vlag|taal|toets|code)\s*[:=]\s*(?:[^,;{}[\]()'"`]*[?:|&]\s*)?$|\[\s*$(?=x)/,
  CODE =
    /[;{}]\s*(?:\n|$)|=>|\bvec[234]\b|gl_|^\s*[.#[][\w-]|^[a-z0-9_./:#@-]+$|^(?:\d+(?:\.\d+)?(?:px|em|%)?\s*)+\w*$|^(?:https?:|data:|blob:)|rgba?\(|^#[0-9a-f]{3,8}$|^[MmLlHhVvCcSsQqAaZz][\d\s.,-]|\b(?:px|deg|solid|sans-serif|ease|webp|cubic-bezier|translate)\b/;

const letters = /[a-zà-ÿ]{2}/i;

/** de losse zichtbare stukken uit html: tekst tussen de tags en de attributen die een speler leest of hoort */
export function uitHtml(h) {
  const uit = [],
    schoon = h
      // wat uit de catalogus komt telt niet meer mee: de hele inhoud van data-tekst-html, de eerste tekst van data-tekst en de attributen van data-tekst-attr
      .replace(
        /(<(\w+)[^>]*\bdata-tekst-html=[^>]*>)([\s\S]*?)(<\/\2>)/g,
        (_, a, b, c, d) => a + c.replace(/[^\n]/g, ' ') + d
      )
      .replace(/(<[^>]*\bdata-tekst=[^>]*>(?:\s*<[^>]+>)*)([^<]+)/g, (_, a, b) => a + b.replace(/[^\n]/g, ' '))
      .replace(/<[^>]*\bdata-tekst-attr="([^"]*)"[^>]*>/g, (m, q) =>
        q.split(';').reduce((z, p) => z.replace(new RegExp(`(\\s${p.split(':')[0].trim()}=")[^"]*`), '$1'), m)
      )
      .replace(/<!--[\s\S]*?-->/g, m => m.replace(/[^\n]/g, ' '))
      .replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/gi, m => m.replace(/[^\n]/g, ' ')),
    regel = i => schoon.slice(0, i).split('\n').length,
    erbij = (tekst, i) =>
      letters.test(tekst.replace(/\{…\}|&\w+;/g, '')) && uit.push({ tekst: tekst.trim(), regel: regel(i) });
  for (const m of schoon.matchAll(/\b(?:aria-label|aria-description|placeholder|title|alt|content)\s*=\s*"([^"]*)"/g))
    if (
      !/<meta(?![^>]*description)[^>]*$/.test(schoon.slice(Math.max(0, m.index - 200), m.index).replace(/[\s\S]*>/, ''))
    )
      erbij(m[1], m.index);
  for (const m of schoon.matchAll(/(^|>)([^<>]+)(?=<|$)/g)) erbij(m[2], m.index);
  return uit;
}

function soortVan(s, tekst) {
  if (/fillText\(\s*$|\b(?:letters|bordTex|signMesh)\(/.test(s.voor.slice(-60))) return 'canvas';
  if (s.delen?.some(d => /[=!<>]=?=?\s*1\b[^?]*\?\s*''/.test(d))) return 'meervoud';
  return tekst.includes('{…}') || /\{\w+\}/.test(tekst) ? 'invulling' : 'vast';
}

/** alle zichtbare teksten van één js-bestand: [{ regel, soort, tekst }] */
export function uitJs(bron) {
  const uit = [];
  for (const s of leesTeksten(bron)) {
    const v = s.voor.slice(-110).trimEnd(),
      kaal = s.tekst.replace(/\{…\}/g, '');
    if (!letters.test(kaal)) continue;
    if (/(?:^|[^\w$.])(?:t|tn)(?:\.\w+)?\(\s*$/.test(v) || /^\s*:(?!:)/.test(s.na)) continue; // al een sleutel, of de naam van een veld
    if (/<\w+[^>]*>|<\/\w+>/.test(s.tekst)) {
      if (!/<(?:path|svg|g|circle|rect)\b/.test(s.tekst.replace(/<svg[\s\S]*?<\/svg>/g, '')))
        for (const h of uitHtml(s.tekst))
          if (!CODE.test(h.tekst))
            uit.push({ regel: s.regel + h.regel - 1, soort: soortVan(s, h.tekst), tekst: h.tekst });
      continue;
    }
    if (/^(?:Key[A-Z]|Digit\d|Space|Tab|Enter|Escape|Arrow\w+|Shift(?:Left|Right)?)$/.test(s.tekst)) continue; // de naam van een toets
    if (/^[a-z]+$/.test(s.tekst) && /\bt:\s*$|\b(?:toast|say)\([^;]*,\s*$/.test(v)) continue; // de soort van een handeling of een melding
    if (CODE.test(s.tekst.trim()) && !(ZICHTBAAR.test(v) && /^[a-zà-ÿ]{2,}$/.test(s.tekst))) continue;
    if (NIET.test(v) && !/(?:toast|say)\([^()]*$/.test(v)) continue;
    const zin = /[a-zà-ÿ]{2,}[^a-zà-ÿ]*\s+\S*[a-zà-ÿ]/i.test(kaal),
      woord = /^[^a-zà-ÿ]*[A-ZÀ-Þ][a-zà-ÿ'-]+/.test(kaal);
    if (zin || woord || ZICHTBAAR.test(v)) uit.push({ regel: s.regel, soort: soortVan(s, s.tekst), tekst: s.tekst });
  }
  return uit;
}

const VELD = /^(naam|beschrijving|desc|tekst|titel|tip|zin|uitleg|sub|wat|kop|t|d|regio|label|waar)$/;
function uitJson(tekst) {
  const uit = [];
  const loop = (o, k) => {
    if (typeof o === 'string') {
      if (VELD.test(k) && letters.test(o) && !/^[a-z0-9_./:-]+$/.test(o))
        uit.push({ regel: 0, soort: 'gegevens', tekst: o });
    } else if (Array.isArray(o)) o.forEach(q => loop(q, k));
    else if (o && typeof o === 'object') for (const q in o) loop(o[q], q);
  };
  loop(JSON.parse(tekst), '');
  return uit;
}

export function bestanden(map = GAME, voor = '') {
  return readdirSync(map, { withFileTypes: true })
    .flatMap(d =>
      d.name.startsWith('.')
        ? []
        : d.isDirectory()
          ? bestanden(join(map, d.name), `${voor}${d.name}/`)
          : [voor + d.name]
    )
    .filter(p => !OVERSLAAN.test(p) && /\.(js|html|css|json)$/.test(p));
}

/** { pad: [{ regel, soort, tekst }] } voor alles onder game/ */
export function zoek(deel = '') {
  const uit = {};
  for (const p of bestanden()) {
    if (!p.includes(deel) || TECHNIEK.test(p) || !existsSync(join(GAME, p))) continue;
    const b = readFileSync(join(GAME, p), 'utf8');
    let L = p.endsWith('.js')
      ? uitJs(b)
      : p.endsWith('.html')
        ? uitHtml(b).map(h => ({ ...h, soort: 'html' }))
        : p.endsWith('.css')
          ? [...b.matchAll(/content:\s*'([^']*)'/g)]
              .filter(m => letters.test(m[1]))
              .map(m => ({ regel: b.slice(0, m.index).split('\n').length, soort: 'css', tekst: m[1] }))
          : uitJson(b);
    if (OPSCHRIFT.test(p)) L = L.map(q => ({ ...q, soort: 'opschrift' }));
    if (L.length) uit[p] = L;
  }
  return uit;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const A = process.argv.slice(2),
    R = zoek(A.find(a => !a.startsWith('--'))),
    tel = {},
    soort = {};
  if (A.includes('--json')) console.log(JSON.stringify(R, null, 1));
  else {
    for (const [p, L] of Object.entries(R)) {
      const werk = L.filter(q => A.includes('--alles') || q.soort !== 'opschrift');
      for (const q of L) soort[q.soort] = (soort[q.soort] || 0) + 1;
      if (!werk.length) continue;
      const map = p.split('/').slice(0, 2).join('/');
      tel[map] = (tel[map] || 0) + werk.length;
      if (A.includes('--lijst')) {
        console.log(`\n${p} (${werk.length})`);
        for (const q of werk) console.log(`  ${q.regel} ${q.soort[0]} ${JSON.stringify(q.tekst)}`);
      } else console.log(`${String(werk.length).padStart(5)}  ${p}`);
    }
    console.log('\nper map:');
    for (const [m, n] of Object.entries(tel).sort((a, b) => b[1] - a[1])) console.log(`${String(n).padStart(5)}  ${m}`);
    console.log('\nper soort:', JSON.stringify(soort));
  }
}
