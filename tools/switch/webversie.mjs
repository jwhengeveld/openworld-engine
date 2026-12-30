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
const kop = `<script>
(() => {
  const P = new URLSearchParams(location.search);
  if (!P.has('plat')) {
    P.set('plat', '');
    for (const [k, v] of Object.entries(${JSON.stringify({ ...STAND, stad })})) if (!P.has(k)) P.set(k, v);
    history.replaceState(null, '', '?' + P);
  }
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
})();
</script>
`,
  blad = path.join(doel, 'index.html'),
  html = readFileSync(blad, 'utf8');
if (!html.includes('<script type="importmap">')) throw new Error('index.html heeft geen importmap meer');
writeFileSync(blad, html.replace('<script type="importmap">', kop + '<script type="importmap">'));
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
