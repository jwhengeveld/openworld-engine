// Pakt het echte spel in als app voor Brewser, een programma dat webapps op de Switch draait (https://github.com/natureglass/Brewser, los te installeren).
// node tools/switch/webversie.mjs --uit <nieuwe map> [--stad nieuwegein]
// Zet daarna de map `switch` uit de uitvoer op de SD-kaart. Het spel zelf blijft gelijk; alleen index.html krijgt een kop die de lichte stand kiest,
// de videodriver ontziet (?plat, zie game/engine/beeld/platgl.js) en een fout op het scherm zet, want op de Switch is geen console te zien.
import { cpSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WORTEL = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'),
  A = process.argv.slice(2),
  arg = (n, d) => (A.includes(n) ? A[A.indexOf(n) + 1] : d),
  uit = arg('--uit'),
  stad = arg('--stad', 'nieuwegein'),
  ID = 'com.jwh.openworld',
  STAND = { q: 'zuinig', droog: '' };
if (!uit || existsSync(uit)) throw new Error('geef met --uit een map die nog niet bestaat');
if (!existsSync(path.join(WORTEL, 'game/steden', stad))) throw new Error(`de stad ${stad} staat niet in game/steden`);
const doel = path.join(uit, 'switch/brewser/apps', ID),
  steden = path.join(WORTEL, 'game/steden');
cpSync(path.join(WORTEL, 'game'), doel, {
  recursive: true,
  filter: p => {
    if (/^(\._|\.DS_Store)/.test(path.basename(p))) return false;
    const r = path.relative(steden, p); // van de steden gaat alleen de gekozen mee
    return r.startsWith('..') || !r || r.split(path.sep)[0] === stad || !statSync(path.join(steden, r.split(path.sep)[0])).isDirectory(); // prettier-ignore
  },
});
/** Op de Switch verandert history.replaceState het adres niet en doen location.reload() en location.href = … niets. Het spel krijgt daarom een eigen
 *  adres-object (NG_PLEK); naar een ander adres gaan kan daar alleen met een echte tik op een link, dus die komt over het hele scherm.
 *  import.meta.url en workers zijn er ook niet zeker: het eerste wordt bij het inpakken een vast adres, het tweede gaat uit (kern/platen.js kan zonder). */
const kop = `<script>
(() => {
  const thuis = new URL('./', document.baseURI || location.href).href,
    begin = new URL(location.href && location.href !== 'about:blank' ? location.href : thuis + 'index.html'),
    P = begin.searchParams;
  globalThis.NG_HIER = thuis;
  globalThis.NG_SWITCH = true;
  try { globalThis.Worker = undefined; } catch (e) {}
  if (!P.has('plat')) {
    P.set('plat', '');
    for (const [k, v] of Object.entries(${JSON.stringify(STAND)})) if (!P.has(k)) P.set(k, v);
    if (!P.has('stad')) P.set('stad', ${JSON.stringify(stad)});
  }
  let nu = begin;
  const ga = naar => {
    const u = new URL(naar, nu.href);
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
  // alle modules in een keer klaarzetten: Brewser haalt er zelf hoogstens 512 op en kent geen import() met een naam die pas later bekend is
  const M = globalThis.nxjsPageModules;
  if (M && globalThis.Switch) {
    try {
      const pad = decodeURIComponent(thuis).replace(/^brewser:\\/\\//i, 'sdmc:/switch/brewser/') + 'modules.json',
        A = JSON.parse(new TextDecoder().decode(Switch.readFileSync(pad)));
      for (const k in A) M.setSource(new URL(k, thuis).href, A[k]);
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
writeFileSync(blad, html.replace('<script type="importmap">', kop + '<script type="importmap">'));
/** past één module aan op de Switch: vaste adressen in plaats van import.meta.url, en het eigen adres-object in plaats van location */
export function pasAan(bron, pad) {
  let t = bron.replaceAll('import.meta.url', `(globalThis.NG_HIER+${JSON.stringify(pad)})`);
  t = t.replace(/\b(?:globalThis|window)\.location\b/g, 'globalThis.NG_PLEK');
  return /(?<![.\w'"-])location(?=[.\s);,])/.test(t.replace(/\/\/.*|\/\*[^]*?\*\//g, '')) && !/['"]location['"]/.test(t)
    ? 'const location = globalThis.NG_PLEK;' + t
    : t;
}
const modules = {};
(function door(m) {
  for (const e of readdirSync(m, { withFileTypes: true })) {
    const p = path.join(m, e.name),
      r = path.relative(doel, p).split(path.sep).join('/');
    if (e.isDirectory()) door(p);
    else if (e.name.endsWith('.js')) {
      const oud = readFileSync(p, 'utf8'),
        t = r.startsWith('vendor/') ? oud : pasAan(oud, r);
      if (t !== oud) writeFileSync(p, t);
      modules[r] = t;
    }
  }
})(doel);
writeFileSync(path.join(doel, 'modules.json'), JSON.stringify(modules));
const { versie } = JSON.parse(readFileSync(path.join(WORTEL, 'game/engine/versie.json'), 'utf8'));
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
      permissions: [],
      compatibility: ['switch', 'web'],
      allowed_origins: ['https://jwhengeveld.github.io', 'https://raw.githubusercontent.com'],
      exitGame: 'PLUS',
      fullscreen: true,
      hideMouseDocked: true,
      hideMouseUndocked: true,
    },
    null,
    2
  ) + '\n'
);
let bytes = 0,
  aantal = 0;
const tel = m => {
  for (const e of readdirSync(m, { withFileTypes: true })) {
    if (e.isDirectory()) tel(path.join(m, e.name));
    else ((bytes += statSync(path.join(m, e.name)).size), aantal++);
  }
};
tel(doel);
console.log(`${ID} ${versie} met ${stad}: ${aantal} bestanden, ${(bytes / 1e6).toFixed(0)} MB in ${doel}`);
