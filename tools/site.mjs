#!/usr/bin/env node
// Bouwt de publieke site in dist/: de startpagina's (/ en /en/, en die van de andere steden op /<stad>/ en /<stad>/en/), het spel (/spel/) en de zip (/download/nieuwegein.zip). Alleen Node 22 of nieuwer, geen pakketten.
// node tools/site.mjs            bouwen (een paar seconden)
// node tools/site.mjs --kijk 8300   bouwen en daarna dist bekijken op http://localhost:8300, met de koppen uit vercel.json
// node tools/site.mjs --licht vercel   de lichte starter: de zware bestanden komen uit openbare bronnen (site/bronnen/vercel.json of pages.json, of een eigen bestand)
//      [--uit <map>] waar het komt te staan (dist, of work/licht-<naam> bij --licht)   [--stad-map <map>] een stad uit een andere repository erbij
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { mkdir, open, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join, posix, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import zlib from 'node:zlib';
import { TALEN, tekst } from '../site/teksten.mjs';
import { icoon, pagina, weg } from '../site/pagina.mjs';
import { STADSITES, STARTER } from '../site/steden.mjs';
import { losseSteden } from './losse-steden.mjs';
import { BELEID } from '../game/engine/kern/bron/nakijken.js';
import { onlineVersie } from '../android/lijst.mjs';
import { klein } from './licht/klein.mjs';
import { leesInstelling, maakLicht, maakSw, stadVanBuiten } from './licht.mjs';
import { zonderSteden } from '../android/licht.mjs';

const WORTEL = join(dirname(fileURLToPath(import.meta.url)), '..'),
  SPEL = join(WORTEL, 'game'),
  SITE = join(WORTEL, 'site');
const optie = n => {
  const i = process.argv.indexOf('--' + n);
  return i > 0 ? process.argv[i + 1] || '' : null;
};
const LICHT = optie('licht'),
  UIT = resolve(WORTEL, optie('uit') || (LICHT ? `work/licht-${basename(LICHT, '.json')}` : 'dist'));
if (!UIT.startsWith(resolve(WORTEL, 'work') + '/') && UIT !== join(WORTEL, 'dist') && existsSync(UIT))
  throw new Error(`${UIT} bestaat al; kies een nieuwe map`); // hij wordt eerst leeggemaakt
if (LICHT === '') throw new Error('geef aan welke instelling: --licht vercel of --licht pages');
const BASIS = process.env.SITE_ADRES || 'https://nieuwegein.jwh.app',
  t0 = performance.now();
/** de stad waarmee het spel op de site begint; de teksten van de startpagina en de naam van de zip blijven die uit site/ */
const STAD = process.env.SITE_STAD || 'nieuwegein';
/** alle steden van de site: op <id>.<domein> begint het spel in die stad */
const STEDEN = JSON.parse(await readFile(join(SPEL, 'steden', 'steden.json'), 'utf8'))
  .steden.map(s => s.id)
  .filter(s => /^[a-z0-9-]+$/.test(s));
const deflate = promisify(zlib.deflateRaw),
  hash = b => createHash('sha256').update(b).digest('hex').slice(0, 16);
const zet = async (p, inhoud) => {
  const q = join(UIT, p);
  await mkdir(dirname(q), { recursive: true });
  await writeFile(q, inhoud);
};
/** alle bestanden onder een map, als paden met schuine strepen */
const lijst = async (map, voor = '') =>
  (
    await Promise.all(
      (await readdir(map, { withFileTypes: true })).map(d =>
        d.name.startsWith('.') || d.name === 'Thumbs.db'
          ? []
          : d.isDirectory()
            ? lijst(join(map, d.name), voor + d.name + '/')
            : [voor + d.name]
      )
    )
  )
    .flat()
    .sort();
/** voer f uit voor alle dingen, met een paar tegelijk */
const samen = async (L, f, n = 8) => {
  const uit = new Array(L.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < L.length) {
        const k = i++;
        uit[k] = await f(L[k], k);
      }
    })
  );
  return uit;
};
const mb = (n, taal) =>
  n < 1e6
    ? `${Math.max(1, Math.round(n / 1e3))} kB`
    : `${n < 9.95e6 ? (n / 1e6).toLocaleString(taal, { maximumFractionDigits: 1 }) : Math.round(n / 1e6)} MB`;

/** een zip zonder hulpbibliotheek; elk stuk is { naam, data, modus } en houdt zijn rechten (zoals uitvoerbaar) */
async function zip(pad, stukken, tijd) {
  const AL_KLEIN = /\.(webp|jpe?g|png|woff2|mp3|ogg|mp4|zip|gz|br)$/i,
    d = tijd,
    dos = [
      (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
      ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
    ];
  const klein = await samen(stukken, async s => {
    if (AL_KLEIN.test(s.naam) || s.data.length < 64) return null;
    const k = await deflate(s.data, { level: 6 });
    return k.length < s.data.length * 0.97 ? k : null;
  });
  await mkdir(dirname(pad), { recursive: true });
  const f = await open(pad, 'w'),
    inhoud = [];
  let plek = 0;
  const schrijf = async b => {
    await f.write(b);
    plek += b.length;
  };
  for (const [i, s] of stukken.entries()) {
    const naam = Buffer.from(s.naam),
      data = klein[i] || s.data,
      k = Buffer.alloc(30);
    if (plek > 0xffffffff - data.length) throw new Error('de zip wordt te groot (4 GB)');
    k.writeUInt32LE(0x04034b50, 0);
    k.writeUInt16LE(20, 4);
    k.writeUInt16LE(0x800, 6);
    k.writeUInt16LE(klein[i] ? 8 : 0, 8);
    k.writeUInt16LE(dos[0], 10);
    k.writeUInt16LE(dos[1], 12);
    k.writeUInt32LE(zlib.crc32(s.data), 14);
    k.writeUInt32LE(data.length, 18);
    k.writeUInt32LE(s.data.length, 22);
    k.writeUInt16LE(naam.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE((3 << 8) | 20, 4);
    k.copy(c, 6, 4, 28);
    c.writeUInt32LE((0o100000 | (s.modus || 0o644)) * 65536, 38);
    c.writeUInt32LE(plek, 42);
    inhoud.push(c, naam);
    await schrijf(Buffer.concat([k, naam]));
    await schrijf(data);
  }
  const begin = plek,
    index = Buffer.concat(inhoud),
    slot = Buffer.alloc(22);
  await schrijf(index);
  slot.writeUInt32LE(0x06054b50, 0);
  slot.writeUInt16LE(stukken.length, 8);
  slot.writeUInt16LE(stukken.length, 10);
  slot.writeUInt32LE(index.length, 12);
  slot.writeUInt32LE(begin, 16);
  await schrijf(slot);
  await f.close();
  return plek;
}

async function bouw() {
  await rm(UIT, { recursive: true, force: true });
  await mkdir(UIT, { recursive: true });

  // ---- het spel: alles uit game/, behalve de proefpagina's
  let paden = (await lijst(SPEL)).filter(p => !/^proef[^/]*\.html$/i.test(p));
  // een eigen proefkopie van een stad gaat niet mee
  const los = losseSteden(
    [...new Set(paden.filter(p => /^steden\/[^/]+\//.test(p)).map(p => p.split('/')[1]))],
    JSON.parse(await readFile(join(SPEL, 'steden/steden.json'), 'utf8'))
  );
  paden = paden.filter(p => !los.some(s => p.startsWith(`steden/${s}/`)));
  // de losse modellen en texturen gaan alleen mee als een stad of spel ze echt gebruikt
  const js = await samen(
    paden.filter(p => p.endsWith('.js') && !p.startsWith('lib/') && p !== 'engine/bouw/bibliotheek.js'),
    p => readFile(join(SPEL, p), 'utf8')
  );
  if (!js.some(t => t.includes('bouw/bibliotheek.js') || t.includes('./bibliotheek.js')))
    paden = paden.filter(p => !/^(data|tex)\/bibliotheek\//.test(p));
  if (!paden.includes('index.html')) throw new Error('game/index.html ontbreekt');
  const VERSIE = JSON.parse(await readFile(join(SPEL, 'engine/versie.json'), 'utf8')).versie,
    I = LICHT && (await leesInstelling(LICHT, VERSIE));
  if (I?.pakketcode && !BELEID.includes(I.pakketcode))
    throw new Error(`"pakketcode" in de instelling is ${BELEID.join(', ')}, niet "${I.pakketcode}"`);
  const spel = await samen(paden, async p => ({ pad: p, data: await readFile(join(SPEL, p)) }), 16);
  if (I && optie('stad-map')) {
    const { stad: nieuw, bestanden } = await stadVanBuiten(resolve(optie('stad-map')), I, VERSIE, STEDEN),
      index = spel.find(s => s.pad === 'steden/steden.json'),
      j = JSON.parse(index.data);
    j.steden.push({
      id: nieuw.id,
      naam: nieuw.naam,
      regio: nieuw.regio,
      bron: 'extern',
      versie: nieuw.versie,
      beschrijving: nieuw.beschrijving,
    });
    index.data = Buffer.from(JSON.stringify(j, null, 2));
    spel.push(...bestanden);
    STEDEN.push(nieuw.id);
  }
  const totaal = spel.reduce((n, s) => n + s.data.length, 0);
  const kern = spel.find(s => s.pad === 'engine/kern/laden.js')?.data.toString() || '',
    start = +(/\bprog\s*=\s*\{[^}]*\btotal:\s*([\d.]+(?:e\d+)?)/.exec(kern)?.[1] || 0) || totaal; // hoeveel het spel bij het starten laadt, staat in het spel zelf
  const OFFLINE = existsSync(join(SITE, 'sw.js')),
    kopregels = `<link rel="icon" href="../icoon.svg" type="image/svg+xml">\n<link rel="apple-touch-icon" href="../icoon-180.png">\n<meta name="theme-color" content="#0b3f9e">\n${OFFLINE ? '<link rel="manifest" href="manifest.webmanifest">\n' : ''}<link rel="canonical" href="${BASIS}/spel/">\n`;
  // op de site krijgt het beginscherm van het spel een link terug naar de startpagina; in de zip niet
  const terug =
    I && !I.startpagina
      ? ''
      : `<a id="naar-start" href="../" style="position:fixed;z-index:5;top:max(14px,env(safe-area-inset-top));left:max(16px,env(safe-area-inset-left));display:none;align-items:center;min-height:44px;padding:0 16px;border-radius:6px;background:rgba(6,28,72,.86);color:#fff;font-weight:700;text-decoration:none"><span>${TALEN[0].spel.terug}</span></a>\n<style>body.start #naar-start{display:flex!important}html:not([lang=nl]) #naar-start span{display:none}${TALEN.slice(
          1
        )
          .map(
            (q, i) => `html${i ? `[lang=${q.taal}]` : ':not([lang=nl])'} #naar-start::after{content:"${q.spel.terug}"}`
          )
          .join('')}</style>\n`;
  const { TALEN: ENGINETALEN } = await import(pathToFileURL(join(SITE, 'engine/teksten.mjs')).href);
  // bij de voorpagina van de engine is dat de plek om een andere stad te kiezen: ook het menu in het spel wijst daarheen
  const terugNaar =
    I?.startpagina === 'engine'
      ? TALEN.reduce((h, q, i) => h.replace(q.spel.terug, ENGINETALEN[i].terug), terug)
          .replace('href="../"', 'href="../#steden"')
          .replace(/^/, '<meta name="stadkeuze" content="../#steden">\n')
      : terug;
  // alle onderdelen van het spel meteen aankondigen: anders ontdekt de browser ze pas laag voor laag, met elke keer een ronde over het net
  const JS = new Map(spel.filter(s => s.pad.endsWith('.js')).map(s => [s.pad, s.data.toString()])),
    kaart = JSON.parse(
      /<script type="importmap">([\s\S]*?)<\/script>/.exec(spel.find(s => s.pad === 'index.html').data.toString())[1]
    ).imports,
    delen = new Set(),
    METEEN = /(?:^|[\n;}\s])(?:import|export)\s*(?:[\w$*{][^'"()]*?from\s*)?['"]([^'"]+)['"]/g,
    LATER = /\b(?:import|URL)\(\s*['"]([^'"]+\.js)['"]/g; // import('...') en new Worker(new URL('...'))
  const volg = (p, soorten = [METEEN], delen_ = delen) => {
    if (delen_.has(p) || !JS.has(p)) return;
    delen_.add(p);
    for (const [, n] of soorten.flatMap(s => [...JS.get(p).matchAll(s)])) {
      if (n.startsWith('.')) volg(posix.join(posix.dirname(p), n), soorten, delen_);
      else {
        const k = Object.keys(kaart)
          .filter(k => n === k || (k.endsWith('/') && n.startsWith(k)))
          .sort((a, b) => b.length - a.length)[0];
        if (k) volg(posix.normalize(kaart[k] + n.slice(k.length)), soorten, delen_);
      }
    }
  };
  const stad = JSON.parse(await readFile(join(SPEL, 'steden', STAD, 'stad.json'), 'utf8')),
    stadsCode = [stad.code || 'stad.js', (stad.spellen || []).map(s => s.ingang)]
      .flat(2)
      .map(p => `steden/${STAD}/${p}`);
  for (const p of ['main.js', 'spel.js', ...stadsCode]) volg(p);
  // zonder steden en landen erin: main.js haalt de stad van het adres dan als pakket op (kern/bron/eigenstad.js)
  if (I?.zonderSteden) {
    const index = spel.find(s => s.pad === 'steden/steden.json'),
      { lijst: over, weg } = zonderSteden(JSON.parse(index.data)),
      uit = [...weg.map(id => `steden/${id}/`), 'landen/'];
    index.data = Buffer.from(JSON.stringify(over, null, 2));
    for (let i = spel.length; i--;) if (uit.some(m => spel[i].pad.startsWith(m))) spel.splice(i, 1);
    for (const p of delen) if (uit.some(m => p.startsWith(m))) delen.delete(p);
  }
  const licht = I && maakLicht(spel, I, VERSIE, STAD),
    gegevens = I?.zonderSteden
      ? ''
      : licht
        ? `<link rel="preload" as="fetch" crossorigin href="steden/${STAD}/stad.json">\n`
        : `<link rel="preload" as="fetch" crossorigin href="steden/${STAD}/stad.json">\n<link rel="preload" as="fetch" crossorigin href="${stad.data || `steden/${STAD}/data/`}world.json">\n`;
  const vooraf =
    (licht?.vooraf || '') +
    (STAD === 'nieuwegein' ? '' : `<meta name="stad" content="${STAD}">\n`) +
    `<meta name="steden" content="${[...new Set([...STEDEN, ...STADSITES.map(s => s.id)])].join(',')}">\n` +
    (I?.pakketcode ? `<meta name="pakketcode" content="${I.pakketcode}">\n` : '') +
    (I?.pakketlijst === 'uit' ? '<meta name="pakketlijst" content="uit">\n' : '') +
    [...delen].map(p => `<link rel="modulepreload" href="${p}">\n`).join('') +
    gegevens;
  const metSite = h =>
    h
      .replace(/<\/head>/i, () => kopregels + vooraf + '</head>')
      .replace(/(<body[^>]*>)/i, (_, b) => b + '\n' + terugNaar);
  // in de lichte starter gaat het commentaar uit de code: dat scheelt een kwart van wat een speler van de eigen host haalt
  const online = (licht?.bestanden || spel).map(s =>
    s.pad === 'index.html'
      ? { pad: s.pad, data: Buffer.from(metSite(s.data.toString())) }
      : licht && s.pad.endsWith('.js')
        ? { pad: s.pad, data: Buffer.from(klein(s.data.toString(), s.pad)) }
        : s
  );
  await samen([...new Set(online.map(s => posix.dirname(s.pad)))], d =>
    mkdir(join(UIT, 'spel', d), { recursive: true })
  );
  await samen(online, s => writeFile(join(UIT, 'spel', s.pad), s.data), 16);
  // staat alles hier zelf (pages), dan ook de lijst waarmee de Android-app zich bijwerkt; op de lichte host hoort die niet
  if (I?.reserve) {
    const staat = new Map(online.map(s => [s.pad, s.data]));
    for (const b of onlineVersie(spel, p => staat.get(p))) await zet(b.pad, b.data);
  }
  if (licht) {
    const code = new Set();
    for (const p of ['main.js', 'spel.js', ...stadsCode, `steden/${STAD}/${stad.hal}`]) volg(p, [METEEN, LATER], code);
    // een stad maken kan toch alleen met verbinding: die code hoeft niet mee, tenzij het spel haar bij het begin al invoert
    for (const p of code) if (p.startsWith('engine/maak/') && !delen.has(p)) code.delete(p);
    await zet('spel/sw.js', await maakSw(online, code, STAD));
    if (I.startpagina !== true) await zet('.nojekyll', '');
    console.log(
      `starter: ${online.length} bestanden, ${mb(
        online.reduce((n, s) => n + s.data.length, 0),
        'nl'
      )} op de eigen host; ${mb(licht.elders, 'nl')} ${I.reserve ? 'gaat langs' : 'komt uit'} de bronnen`
    );
  } else await zet('spel/sw.js', await readFile(join(WORTEL, 'tools/licht/sw-weg.js')));

  // ---- de zip: het spel zoals het is, met de startbestanden
  const pakket = await samen(await lijst(join(SITE, 'pakket')), async p => {
    const data = await readFile(join(SITE, 'pakket', p)),
      wijn = /\.(cmd|ps1|txt)$/i.test(p);
    return {
      naam: p,
      data: wijn ? Buffer.from(data.toString().replace(/\r?\n/g, '\r\n')) : data,
      modus: /\.(command|sh|pl)$/.test(p) ? 0o755 : 0o644,
    };
  });
  if (I && I.startpagina === 'engine') {
    // de voorpagina van de engine zelf: uitleg, de uitgewerkte steden, een eigen plaats en waar de code staat, in elke taal een eigen pagina
    const { pagina: voor, BIJLAGEN } = await import(pathToFileURL(join(SITE, 'engine/pagina.mjs')).href);
    const { steden } = JSON.parse(await readFile(join(SPEL, 'steden/steden.json'), 'utf8'));
    for (const [i, q] of ENGINETALEN.entries())
      await zet(`${i ? q.taal + '/' : ''}index.html`, voor({ steden, versie: VERSIE }, q));
    for (const b of BIJLAGEN) await zet('start/' + b, await readFile(join(SITE, 'engine', b)));
    await zet('icoon.svg', icoon());
    // het aanbod (docs/AANBOD.md): de kopie waar het spel op uitwijkt als de repository zelf niet antwoordt
    await zet('aanbod.json', await readFile(join(WORTEL, 'aanbod.json')));
  } else if (I && !I.startpagina)
    await zet(
      'index.html',
      `<!DOCTYPE html>\n<html lang="nl"><meta charset="utf-8"><title>Openworld Engine</title><meta http-equiv="refresh" content="0;url=spel/"><a href="spel/">Naar het spel</a></html>\n`
    );
  const zipMaat = await zip(
    join(UIT, 'download/nieuwegein.zip'),
    [
      ...pakket,
      ...(await Promise.all(
        [
          ['LICENSE', 'LICENSE.txt'],
          ['NOTICE', 'NOTICE.txt'],
        ].map(async ([b, n]) => ({
          naam: n,
          data: Buffer.from((await readFile(join(WORTEL, b), 'utf8')).replace(/\r?\n/g, '\r\n')),
        }))
      )),
      ...spel.map(s => ({ naam: 'spel/' + s.pad, data: s.data })),
    ],
    new Date()
  );

  if (I && I.startpagina !== true) return console.log(`${UIT} klaar; zip ${mb(zipMaat, 'nl')}`);
  if (I?.zip) await rm(join(UIT, 'download'), { recursive: true }); // zip van elders: alleen de grootte was nodig
  const metZip = h => (I?.zip ? h.replaceAll('/download/nieuwegein.zip', I.zip) : h);

  // ---- onderdelen van de pagina, met een kenmerk in de naam zodat de browser ze lang mag bewaren
  const vast = new Map(),
    leg = async (naam, data) => {
      const e = extname(naam),
        n = `/vast/${posix.basename(naam, e)}.${hash(data).slice(0, 8)}${e}`;
      vast.set(naam, n);
      await zet(n, data);
    };
  for (const p of await lijst(join(SITE, 'letters')))
    await leg('letters/' + p, await readFile(join(SITE, 'letters', p)));
  for (const p of await lijst(join(SITE, 'beeld'))) await leg('beeld/' + p, await readFile(join(SITE, 'beeld', p)));
  await leg(
    'stijl.css',
    (await readFile(join(SITE, 'stijl.css'), 'utf8'))
      .replace(/url\((letters\/[^)]+)\)/g, (_, p) => `url(${vast.get(p)})`)
      .replace(/\/\*[\s\S]*?\*\/\n?/g, '')
  );
  await leg('pagina.js', await readFile(join(SITE, 'pagina.js')));
  const plan = JSON.parse(await readFile(join(WORTEL, 'tools/beelden.json'), 'utf8')),
    maten = Object.fromEntries(
      [...plan.beelden, ...STADSITES.flatMap(s => (s.id === 'nieuwegein' ? [] : plan[s.id] || []))].map(b => [
        b.naam,
        b.maat,
      ])
    ),
    /** het adres van een taal onder een map: de eerste taal op de map zelf, de andere in een eigen map */
    taalPad = (map, taal) => (taal === TALEN[0].taal ? map : `${map}${taal}/`);
  /** wat de sjablonen over een stad moeten weten; het adres van de eerste stad is te wisselen met SITE_ADRES */
  const x = (S, t) => {
    const B = STADSITES.find(q => q.id === S.buur),
      alle = S.id === 'nieuwegein' ? plan.beelden : plan[S.id],
      toneel = alle.filter(b => b.nl && vast.has(`beeld/${b.naam}-1920.webp`));
    for (const b of alle)
      if (b.nl && !toneel.includes(b)) console.warn(`let op: geen beeld voor "${b.naam}", het filmblok slaat hem over`);
    return {
      basis: S === STADSITES[0] ? BASIS : S.adres,
      pad: taalPad(S.map, t.taal),
      talen: TALEN.map(q => ({ ...q, pad: taalPad(S.map, q.taal) })),
      spel: S.spel,
      deel: S.deel,
      icoon: S.icoon,
      buur: { ...B, adres: B.adres + taalPad('/', t.taal), spel: B.adres + '/spel/' },
      starter: taalPad(STARTER, t.taal),
      vast: n => {
        if (!vast.has(n)) throw new Error('ontbreekt in site/: ' + n);
        return vast.get(n);
      },
      maten,
      toneel,
      offline: OFFLINE,
      jaar: new Date().getFullYear(),
      groot: { start: mb(start, t.taal), zip: mb(zipMaat, t.taal) },
    };
  };
  for (const S of STADSITES) {
    for (const { taal } of TALEN) {
      const t = tekst(taal, S.id);
      await zet(taalPad(S.map, taal) + 'index.html', metZip(pagina(t, x(S, t))));
    }
    await zet(S.icoon, icoon(false, S.id));
  }
  const thuis = STADSITES[0],
    alleTalen = TALEN.map(({ taal }) => tekst(taal, thuis.id));
  await zet('404.html', weg(alleTalen, x(thuis, alleTalen[0])));
  for (const p of await lijst(join(SITE, 'icoon'))) await zet(p, await readFile(join(SITE, 'icoon', p)));
  await zet('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${BASIS}/sitemap.xml\n`);
  // elke pagina met haar andere taal erbij; de andere steden staan er met hun eigen adres in
  const plekken = STADSITES.flatMap(S => {
    const basis = S === thuis ? BASIS : S.adres,
      talen = TALEN.map(({ taal }) => [taal, basis + taalPad(S.map, taal)]),
      naast = talen.map(([taal, u]) => `<xhtml:link rel="alternate" hreflang="${taal}" href="${u}"/>`).join('');
    return [...talen.map(([, u]) => `<url><loc>${u}</loc>${naast}</url>`), `<url><loc>${basis}/spel/</loc></url>`];
  });
  await zet(
    'sitemap.xml',
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${plekken.join('')}</urlset>\n`
  );

  const alles = await lijst(UIT),
    maat = (await samen(alles, async p => (await stat(join(UIT, p))).size, 16)).reduce((a, b) => a + b, 0);
  console.log(
    `dist klaar in ${((performance.now() - t0) / 1000).toFixed(1)} s: ${alles.length} bestanden, ${mb(maat, 'nl')} (spel ${spel.length} bestanden ${mb(totaal, 'nl')}, zip ${mb(zipMaat, 'nl')}, bij het starten laadt het spel ongeveer ${mb(start, 'nl')})`
  );
}

/** dist bekijken met dezelfde koppen en doorverwijzingen als online */
async function kijk(poort) {
  const V = JSON.parse(await readFile(join(WORTEL, 'vercel.json'), 'utf8')),
    regels = (V.headers || []).map(h => [new RegExp('^' + h.source + '$'), h.headers]);
  const T = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.jpg': 'image/jpeg',
    '.png': 'image/png',
    '.woff2': 'font/woff2',
    '.zip': 'application/zip',
    '.xml': 'application/xml',
    '.txt': 'text/plain; charset=utf-8',
    '.webmanifest': 'application/manifest+json',
  };
  createServer(async (v, a) => {
    const pad = decodeURIComponent(new URL(v.url, 'http://x').pathname),
      koppen = {};
    for (const [r, L] of regels) if (r.test(pad)) for (const h of L) koppen[h.key] = h.value;
    let p = join(UIT, posix.normalize(pad)),
      s = await stat(p).catch(() => null),
      code = 200;
    if (s?.isDirectory()) {
      if (!pad.endsWith('/')) {
        a.writeHead(308, { Location: pad + '/' });
        return a.end();
      }
      p = join(p, 'index.html');
      s = await stat(p).catch(() => null);
    }
    if (!s) {
      p = join(UIT, '404.html');
      s = await stat(p);
      code = 404;
    }
    const data = await readFile(p),
      merk = `"${hash(data)}"`;
    if (v.headers['if-none-match'] === merk) {
      a.writeHead(304, { ...koppen, ETag: merk });
      return a.end();
    }
    a.writeHead(code, {
      'Content-Type': T[extname(p)] || 'application/octet-stream',
      'Content-Length': data.length,
      ETag: merk,
      ...koppen,
    });
    a.end(v.method === 'HEAD' ? undefined : data);
  }).listen(poort, () => console.log(`bekijken: http://localhost:${poort}/`));
}

await bouw();
const k = process.argv.indexOf('--kijk');
if (k > 0) await kijk(+process.argv[k + 1] || 8300);
