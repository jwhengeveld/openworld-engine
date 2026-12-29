// Zet het spel klaar om te publiceren: losse data gaat samen in een paar grote bestanden, beelden blijven gewone beelden. Gebruik: node tools/pak.mjs <uitmap>
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const SPEL = path.join(path.dirname(fileURLToPath(import.meta.url)), '../game'),
  UIT = path.resolve(process.argv[2]),
  MAX = 30 * 2 ** 20;
const lijst = d =>
  fs
    .readdirSync(path.join(SPEL, d), { withFileTypes: true })
    .flatMap(e => (e.isDirectory() ? lijst(d + '/' + e.name) : [d + '/' + e.name]))
    .sort();
const eerst = new Set(
    /const EERST = \[([^\]]*)\]/
      .exec(fs.readFileSync(path.join(SPEL, 'engine/leven/mens/figuren.js'), 'utf8'))[1]
      .match(/\w+/g)
  ),
  later = f => {
    const m = /\/m_(\w+?)(_[cnm])?\.(bin|webp)$/.exec(f);
    return m && !eerst.has(m[1]);
  };
fs.mkdirSync(UIT + '/pak', { recursive: true });
for (const d of ['css', 'engine', 'spellen', 'steden', 'snd', 'vendor'])
  fs.cpSync(path.join(SPEL, d), path.join(UIT, d), { recursive: true });
for (const f of fs.readdirSync(UIT + '/vendor'))
  if (/^LICENSE[^.]*$/.test(f)) fs.renameSync(`${UIT}/vendor/${f}`, `${UIT}/vendor/${f}.txt`); // herkenbaar als tekst
for (const f of ['main.js', 'spel.js']) fs.copyFileSync(path.join(SPEL, f), path.join(UIT, f));
const beeld = f => /\.(jpe?g|png|webp)$/.test(f),
  los = [...lijst('data'), ...lijst('tex'), ...lijst('steden').filter(f => f.includes('/data/'))];
for (const f of los.filter(beeld)) {
  fs.mkdirSync(path.dirname(path.join(UIT, f)), { recursive: true });
  fs.copyFileSync(path.join(SPEL, f), path.join(UIT, f));
}
const alle = los.filter(f => !beeld(f)),
  index = {},
  pakken = [];
const nieuw = n => (pakken.push({ n, d: [], l: 0 }), pakken.at(-1));
let p = nieuw('a');
for (const f of alle.filter(f => !later(f))) {
  const b = fs.readFileSync(path.join(SPEL, f));
  if (p.l + b.length > MAX) p = nieuw(String.fromCharCode(p.n.charCodeAt(0) + 1));
  index[f] = [p.n, p.l, b.length];
  p.d.push(b);
  p.l += b.length;
}
p = nieuw('later');
for (const f of alle.filter(later)) {
  const b = fs.readFileSync(path.join(SPEL, f));
  index[f] = [p.n, p.l, b.length];
  p.d.push(b);
  p.l += b.length;
}
for (const q of pakken) {
  fs.writeFileSync(`${UIT}/pak/${q.n}.bin`, Buffer.concat(q.d));
  console.log(q.n, q.d.length, (q.l / 2 ** 20).toFixed(1) + ' MB');
}
const html = fs
  .readFileSync(SPEL + '/index.html', 'utf8')
  .replace('<script type="module"', `<script>window.PAK=${JSON.stringify(index)}</script>\n<script type="module"`);
fs.writeFileSync(UIT + '/index.html', html);
