// Pakt het echte spel in als app voor Brewser, een programma dat webapps op de Switch draait (https://github.com/natureglass/Brewser, MPL-2.0).
// node tools/switch/webversie.mjs --uit <nieuwe map> [--met nieuwegein,land-nl]   alles voor de SD-kaart; met de pakketten er al bij
// node tools/switch/webversie.mjs --uit <nieuwe map> --lijst                      alleen wat er bij de release komt: web-lijst.json en de losse bestanden
// Het spel zelf blijft gelijk; alleen index.html krijgt een kop die de lichte stand kiest, de videodriver ontziet (?plat, zie game/engine/beeld/platgl.js)
// en een fout op het scherm zet, want op de Switch is geen console te zien. Steden en landen zitten er niet in: die komen uit hun eigen pakket.
// Het startscherm (switch/source/web.c) haalt met web-lijst.json op wat er nieuw is: gewone bestanden uit de repository, en wat hier gemaakt is (los)
// bij de release.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { zonderSteden } from '../../android/licht.mjs';
import { klarePlaten } from './platen.mjs';
import { voorBrewser } from './css.js';
import { maakTabellen } from './taal.js';
import { reeksen, soortenIn, zonderTabellen } from './tekens.js';

const WORTEL = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'),
  A = process.argv.slice(2),
  arg = (n, d) => (A.includes(n) ? A[A.indexOf(n) + 1] : d),
  uit = arg('--uit'),
  met = arg('--met', '').split(',').filter(Boolean),
  ID = 'com.jwh.openworld',
  LIJST = 'web-lijst.json',
  STAND = { q: 'zuinig', snel: '', droog: '' },
  // de versie van de Switch-uitgave: zo komt ook een verandering in de kop of in sd.js bij de spelers aan
  versie = readFileSync(path.join(WORTEL, 'switch/VERSIE'), 'utf8').trim();
if (!uit || existsSync(uit)) throw new Error('geef met --uit een map die nog niet bestaat');
const doel = path.join(uit, 'switch/brewser/apps', ID),
  bron = path.join(WORTEL, 'game');
cpSync(bron, doel, {
  recursive: true,
  filter: p => {
    if (/^(\._|\.DS_Store)/.test(path.basename(p))) return false;
    const r = path.relative(bron, p).split(path.sep);
    return r[0] !== 'landen' && (r[0] !== 'steden' || r.length < 3) && !(r[0] === 'steden' && r[1] && r[1] !== 'steden.json');
  },
});
const steden = path.join(doel, 'steden/steden.json');
writeFileSync(steden, JSON.stringify({ ...zonderSteden(JSON.parse(readFileSync(steden, 'utf8'))).lijst, steden: [] }) + '\n');
cpSync(path.join(WORTEL, 'tools/switch/sd.js'), path.join(doel, 'sd.js'));
cpSync(path.join(WORTEL, 'tools/switch/pagina.js'), path.join(doel, 'pagina.js'));
cpSync(path.join(WORTEL, 'tools/switch/css.js'), path.join(doel, 'brewsercss.js'));
cpSync(path.join(WORTEL, 'tools/switch/tekens.js'), path.join(doel, 'brewsertekens.js'));
cpSync(path.join(WORTEL, 'tools/switch/taal.js'), path.join(doel, 'brewsertaal.js'));
cpSync(path.join(WORTEL, 'tools/switch/groepen.js'), path.join(doel, 'brewsergroepen.js'));
cpSync(path.join(WORTEL, 'tools/switch/standboek.js'), path.join(doel, 'brewserstandboek.js'));
cpSync(path.join(WORTEL, 'tools/switch/letters'), path.join(doel, 'vendor'), { recursive: true, filter: b => !path.basename(b).startsWith('._') });
cpSync(path.join(WORTEL, 'tools/switch/opmaak.css'), path.join(doel, 'opmaak.css'));
// platen die het spel hier kleiner wil dan ze zijn, staan al op maat klaar
for (const [naam, plaat] of klarePlaten()) cpSync(plaat, path.join(doel, naam));
// de css: vertaald naar wat Brewser kent (css.js)
const heeft = new Map();
(function door(m) {
  for (const e of readdirSync(m, { withFileTypes: true })) {
    const p = path.join(m, e.name);
    if (e.isDirectory()) door(p);
    else if (e.name.endsWith('.css')) {
      const r = voorBrewser(readFileSync(p, 'utf8').replace(/@font-face\s*\{[^}]*\}/g, '')); // de letters zet de kop hieronder klaar
      writeFileSync(p, r.css);
      for (const h of r.heeft) heeft.set(h.klas + h.basis, h);
    }
  }
})(doel);
/** Op de Switch verandert history.replaceState het adres niet en doen location.reload() en location.href = … niets. Het spel krijgt daarom een eigen
 *  adres-object (NG_PLEK). Naar een ander adres gaan loopt via het startscherm: het spel schrijft in wens.json wat het wil openen, start het
 *  startscherm, en dat opent het spel meteen opnieuw. Lukt dat niet, dan komt er een link over het hele scherm; een tik daarop werkt altijd.
 *  import.meta.url en workers zijn er ook niet zeker: het eerste wordt bij het inpakken een vast adres, het tweede gaat uit (kern/platen.js kan zonder). */
const kop = `<script>
(() => {
  const thuis = new URL('./', document.baseURI || location.href).href,
    begin = new URL(location.href && location.href !== 'about:blank' ? location.href : thuis + 'index.html'),
    P = begin.searchParams;
  globalThis.NG_HIER = thuis;
  globalThis.NG_SWITCH = true;
  globalThis.NG_HEEFT = ${JSON.stringify([...heeft.values()])};
  // Brewser verwacht bij setProperty altijd tekst; een getal breekt het laden af
  const stijl = Object.getPrototypeOf(document.createElement('i').style),
    zetStijl = stijl.setProperty;
  if (zetStijl) stijl.setProperty = function (n, w) { return zetStijl.call(this, n, w == null ? '' : String(w)); };
  try { globalThis.Worker = undefined; } catch (e) {}
  // een canvas of plaatje uit de pagina op een los canvas tekenen kan er alleen met het beeld dat erachter zit
  const doek = Object.getPrototypeOf(new OffscreenCanvas(1, 1).getContext('2d')),
    beeldVan = b => b?.getOffscreen?.() || b?.getLoadedImage?.() || b;
  for (const n of ['drawImage', 'createPattern']) {
    const eerst = doek[n];
    if (eerst) doek[n] = function (b, ...r) { return eerst.call(this, beeldVan(b), ...r); };
  }
  const map = decodeURIComponent(thuis).replace(/^brewser:\\/\\//i, 'sdmc:/switch/brewser/'),
    lees = p => new TextDecoder().decode(Switch.readFileSync(map + p));
  globalThis.NG_MAP = map;
  // de letters van het spel, als ttf: woff2 leest Brewser niet, en per letter kent hij maar één dikte
  for (const [naam, b] of [['Overpass', 'overpass'], ['Sofia', 'sofia-900i'], ['Caveat Brush', 'caveatbrush']])
    try {
      const d = Switch.readFileSync(map + 'vendor/' + b + '.ttf');
      globalThis.fonts.add(new FontFace(naam, d));
    } catch (e) { console.error('[openworld] letter ' + naam + ': ' + e.message); }
  let start = {};
  try { start = JSON.parse(lees('start.json')); } catch (e) {}
  globalThis.NG_START = { pakketten: [], ...start, versie: ${JSON.stringify(versie)} };
  if (!P.has('plat')) {
    if (start.stad) P.set('stad', start.stad);
    for (const [k, v] of new URLSearchParams(start.zoek || '')) P.set(k, v);
    P.set('plat', '');
    for (const [k, v] of Object.entries(${JSON.stringify(STAND)})) if (!P.has(k)) P.set(k, v);
  }
  // tijdens het laden staat meteen de gekozen stad op het bord, niet die uit de pagina
  try {
    const naam = JSON.parse(lees('steden/' + P.get('stad').replace(/[^a-z0-9-]/g, '') + '/stad.json')).naam;
    if (naam) for (const e of document.querySelectorAll('#laden h1, #kies .plaats')) e.textContent = naam;
  } catch (e) { console.error('[openworld] naam van de stad: ' + e.message); }
  let nu = begin;
  // Terug naar het startscherm; met u om daarna meteen dat te openen. Even wachten: het spel bewaart vlak ervoor nog van alles.
  const naarStart = u => {
    if (!start.terug || !globalThis.Switch?.Application) return false;
    try {
      if (u) {
        const Q = new URLSearchParams(u.search);
        for (const k of ['plat', 'stad', ...Object.keys(${JSON.stringify(STAND)})]) Q.delete(k);
        const zoek = Q.size || [...Q].length ? '?' + Q : '';
        Switch.writeFileSync(map + 'wens.json', JSON.stringify({ stad: u.searchParams.get('stad') || start.stad, zoek }));
      }
      const app = new Switch.Application(start.terug);
      setTimeout(() => { try { app.launch(); } catch (e) { meld('' + e.message); } }, 500);
      return true;
    } catch (e) {
      console.error('[openworld] startscherm: ' + e.message);
      return false;
    }
  };
  globalThis.NG_NAAR_START = () => naarStart() || globalThis.Switch?.exit?.();
  const ga = naar => {
    const u = new URL(naar, nu.href);
    // een andere stad of een ander pakket kiezen doe je in het startscherm zelf
    if (naarStart(u.searchParams.has('begin') || u.searchParams.has('pakket') || u.searchParams.has('plek') ? null : u)) return;
    for (const k of ['plat', ...Object.keys(${JSON.stringify(STAND)})]) if (!u.searchParams.has(k)) u.searchParams.set(k, P.get(k) || '');
    const a = document.createElement('a');
    a.id = 'ng-verder';
    a.setAttribute('href', u.href);
    a.textContent = 'Tik op het scherm om verder te gaan';
    a.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:99998;background:#16232b;color:#fff;font:26px sans-serif;text-align:center;line-height:100vh;text-decoration:none';
    document.getElementById('ng-verder')?.remove();
    document.body.appendChild(a);
  };
  const L = { assign: ga, replace: ga, reload: () => ga(nu.href), toString: () => nu.href };
  for (const k of ['origin', 'protocol', 'host', 'hostname', 'port', 'pathname']) Object.defineProperty(L, k, { get: () => nu[k] });
  for (const k of ['href', 'search', 'hash']) Object.defineProperty(L, k, { get: () => nu[k], set: v => { const u = new URL(nu.href); if (k === 'href') return ga(v); u[k] = v; ga(u.href); } });
  globalThis.NG_PLEK = L;
  const schrijf = (_, __, u) => { if (u != null) nu = new URL(u, nu.href); };
  try { history.replaceState = schrijf; history.pushState = schrijf; } catch (e) {}
  let n = 0;
  const meld = t => {
    console.error('[openworld] ' + t);
    if (n++ > 5) return;
    const d = document.createElement('div');
    d.textContent = t;
    d.style.cssText = 'position:fixed;left:0;right:0;top:' + (n - 1) * 44 + 'px;z-index:99999;background:#7a1410;color:#fff;font:16px sans-serif;padding:10px 14px';
    (document.body || document.documentElement).appendChild(d);
  };
  addEventListener('error', e => meld(e.message + ' ' + (e.filename || '').split('/').pop() + ':' + e.lineno));
  addEventListener('unhandledrejection', e => meld('' + (e.reason?.stack || e.reason)));
  // een module die niet laadt meldt Brewser alleen in een debugregel; dan bleef het scherm leeg zonder uitleg
  const M = globalThis.nxjsPageModules;
  if (!M) meld('Deze versie van Brewser kan het spel niet laden. Werk Brewser bij via het startscherm.');
  else
    try {
      const eerst = M.run;
      M.run = async function (...a) {
        try {
          return await eerst.apply(this, a);
        } catch (e) {
          meld('Het spel start niet: ' + (e?.stack || e));
          throw e;
        }
      };
    } catch (e) { console.error('[openworld] run: ' + e.message); }
  // alle modules in een keer klaarzetten: Brewser haalt er zelf hoogstens 512 op en kent geen import() met een naam die pas later bekend is
  if (M && globalThis.Switch) {
    try {
      const A = JSON.parse(lees('modules.json'));
      const { tekens, landen, accenten } = A._tabellen;
      Object.assign(globalThis, { NG_TEKENS: tekens, NG_LANDEN: landen, NG_ACCENTEN: accenten });
      delete A._tabellen;
      for (const k in A) M.setSource(new URL(k, thuis).href, A[k]);
      let n = 0;
      globalThis.NG_MODULE = t => {
        const u = new URL('pakketcode/' + n++ + '.js', thuis).href;
        M.setSource(u, globalThis.NG_SCHOON ? globalThis.NG_SCHOON(t) : t);
        return u;
      };
    } catch (e) {
      meld('modules klaarzetten: ' + e.message);
    }
  }
})();
</script>
`,
  blad = path.join(doel, 'index.html'),
  html = readFileSync(blad, 'utf8');
if (!html.includes('<script type="importmap">')) throw new Error('index.html heeft geen importmap meer');
writeFileSync(blad, html.replace('<script type="importmap">', '<link rel="stylesheet" href="opmaak.css">\n' + kop + '<script type="importmap">'));
/** past één module aan op de Switch: vaste adressen in plaats van import.meta.url, en het eigen adres-object in plaats van location */
export function pasAan(bron, pad) {
  let t = bron.replaceAll('import.meta.url', `(globalThis.NG_HIER+${JSON.stringify(pad)})`);
  t = t.replace(/\b(?:globalThis|window)\.location\b/g, 'globalThis.NG_PLEK');
  return /(?<![.\w'"-])location(?=[.\s);,])/.test(t.replace(/\/\/.*|\/\*[^]*?\*\//g, '')) && !/['"]location['"]/.test(t)
    ? 'const location = globalThis.NG_PLEK;' + t
    : t;
}
const modules = {},
  tabel = {}; // de soorten tekens voor \p{…}: die uit het spel, en de gewone voor code uit een pakket
for (const s of ['L', 'Lu', 'Ll', 'M', 'N', 'Nd', 'P', 'S', 'Z', 'C']) tabel[s] = reeksen(s);
(function door(m) {
  for (const e of readdirSync(m, { withFileTypes: true })) {
    const p = path.join(m, e.name),
      r = path.relative(doel, p).split(path.sep).join('/');
    if (e.isDirectory()) door(p);
    else if (e.name.endsWith('.js')) {
      let oud = readFileSync(p, 'utf8');
      if (r !== 'brewsertekens.js') {
        for (const s of soortenIn(oud)) tabel[s] ||= reeksen(s);
        oud = zonderTabellen(oud, tabel);
      }
      const t = r.startsWith('vendor/') ? oud : pasAan(oud, r);
      modules[r] = r === 'main.js' ? "import './sd.js';\n" + t : t;
      // op de kaart staat alleen het begin als los bestand; de rest komt uit modules.json
      if (r === 'main.js') writeFileSync(p, modules[r]);
      else rmSync(p);
    }
  }
})(doel);
writeFileSync(path.join(doel, 'modules.json'), JSON.stringify({ ...modules, _tabellen: { tekens: tabel, ...maakTabellen() } }));
writeFileSync(
  path.join(doel, 'manifest.json'),
  JSON.stringify(
    {
      id: ID,
      name: 'Openworld Engine',
      version: versie,
      summary: 'Een echte stad om in rond te lopen, te rijden en te spelen.',
      description: '<p>Een echte stad om in rond te lopen, te rijden en te spelen.</p>',
      entry: 'index.html',
      categories: ['Games'],
      permissions: ['network', 'storage', 'device_info'], // device_info: ons eigen startscherm weer openen
      compatibility: ['switch', 'web'],
      allowed_origins: ['https://jwhengeveld.github.io', 'https://raw.githubusercontent.com'],
      // Alle knoppen horen bij het spel. Leeg laten betekent in Brewser 'zoals het was' (− instellingen, + afsluiten, L terug, A klikken met de muis);
      // daarom gaat elke actie naar HOME, een knop die er niets doet.
      buttonMapping: Object.fromEntries(
        'back forward reload addressBar home bookmark settings exit leftClick rightClick middleClick scrollUp scrollDown scrollLeft scrollRight'
          .split(' ')
          .map(k => [k, 'HOME'])
      ),
      fullscreen: true,
      hideMouseDocked: true,
      hideMouseUndocked: true,
    },
    null,
    2
  ) + '\n'
);
// ---- de lijst voor het startscherm
const bestanden = [],
  los = path.join(uit, 'release'),
  sha = b => createHash('sha256').update(b).digest('hex');
if (A.includes('--lijst')) mkdirSync(los, { recursive: true });
(function door(m) {
  for (const e of readdirSync(m, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const p = path.join(m, e.name),
      pad = path.relative(doel, p).split(path.sep).join('/');
    if (e.isDirectory()) {
      if (readdirSync(p).length) door(p);
      else rmSync(p, { recursive: true });
      continue;
    }
    const b = readFileSync(p),
      o = path.join(bron, pad),
      zelfde = existsSync(o) && readFileSync(o).equals(b),
      naam = 'web-' + pad.replaceAll('/', '-');
    if (!/^[\w./-]+$/.test(pad) || pad.length > 150) throw new Error(`deze naam kan het startscherm niet aan: ${pad}`);
    bestanden.push({ pad, grootte: b.length, hash: sha(b), ...(!zelfde && { los: naam }) });
    if (!zelfde && A.includes('--lijst')) writeFileSync(path.join(los, naam), b);
  }
})(doel);
const lijst = JSON.stringify({ formaat: 1, id: 'webspel', versie, bestanden }) + '\n';
writeFileSync(path.join(A.includes('--lijst') ? los : doel, LIJST), lijst);
if (A.includes('--lijst')) rmSync(path.join(uit, 'switch'), { recursive: true });
// ---- pakketten die er al bij zitten, zoals het startscherm ze neerzet
for (const id of met) {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`vreemde id: ${id}`);
  const m = path.join(doel, 'steden', id),
    aanbod = JSON.parse(readFileSync(path.join(WORTEL, 'aanbod.json'), 'utf8')).pakketten.find(p => p.id === id);
  if (!aanbod) throw new Error(`${id} staat niet in aanbod.json`);
  execFileSync(process.execPath, [path.join(WORTEL, 'tools/compileer.mjs'), 'uitgeven', id, m], { stdio: ['ignore', 'ignore', 'inherit'] });
  const P = JSON.parse(readFileSync(path.join(m, 'pack.json'), 'utf8')),
    er = new Set([...P.bestanden.map(b => b.pad), 'pack.json']);
  (function schoon(n) {
    for (const e of readdirSync(n, { withFileTypes: true })) {
      const p = path.join(n, e.name);
      if (e.isDirectory()) schoon(p);
      else if (!er.has(path.relative(m, p).split(path.sep).join('/'))) rmSync(p);
    }
  })(m);
  writeFileSync(path.join(m, 'bron.txt'), `https://raw.githubusercontent.com/${aanbod.pakket}/HEAD/`);
}
const bytes = bestanden.reduce((n, b) => n + b.grootte, 0);
console.log(`${ID} ${versie}: ${bestanden.length} bestanden, ${(bytes / 1e6).toFixed(0)} MB, waarvan ${bestanden.filter(b => b.los).length} los${met.length ? ', met ' + met.join(' en ') : ''}`);
