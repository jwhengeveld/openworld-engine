// Maakt switch/romfs/spullen.bin: de modellen, figuren, platen en letters van de webversie, klaar voor de videokaart van de Switch.
// CHROME=<programma> node tools/switch/spullen.mjs [--adres http://localhost:8080/]
// Opbouw: 'NGS1', dan blokken van [naam 16 bytes][lengte u32][inhoud]; alles samen met gzip ingepakt. Lezen: switch/source/spullen.c
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { openSpel } from './chrome.mjs';
import { stapel } from './plaat.mjs';

const HIER = path.dirname(fileURLToPath(import.meta.url)),
  WORTEL = path.join(HIER, '../..'),
  A = process.argv.slice(2),
  eigen = A.includes('--adres') ? A[A.indexOf('--adres') + 1] : null,
  adres = eigen || 'http://localhost:8391/',
  server = eigen ? null : spawn(process.execPath, [path.join(WORTEL, 'tools/serve.mjs'), '8391'], { stdio: 'ignore' });

const spel = await openSpel(`${adres}?q=laag&gl`);
try {
  await spel.klaar('!!window.ready');
  console.log(await spel.doe(fs.readFileSync(path.join(HIER, 'bladzij.js'), 'utf8')));
  const haal = async wat =>
    Buffer.from(
      await spel.doe(`(() => { const a = ${wat}, u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); })()`), // prettier-ignore
      'base64'
    );
  const B = [Buffer.from('NGS1')],
    blok = (naam, ...D) => {
      const k = Buffer.alloc(20),
        d = Buffer.concat(D);
      k.write(naam, 0, 15, 'latin1');
      k.writeUInt32LE(d.length, 16);
      B.push(k, d);
    },
    u32 = (...n) => Buffer.from(Uint32Array.from(n).buffer),
    f32 = (...n) => Buffer.from(Float32Array.from(n).buffer);
  const namen = JSON.parse(await spel.doe('JSON.stringify(Object.keys(UIT.platen))')),
    platen = {};
  for (const n of namen) platen[n] = { ...JSON.parse(await spel.doe(`JSON.stringify([UIT.platen.${n}.w, UIT.platen.${n}.h].reduce((o, v, i) => ((o['wh'[i]] = v), o), {}))`)), px: await haal(`UIT.platen.${n}.px`) }; // prettier-ignore
  const maakStapel = (naam, L, alfa, rand) => {
    const { w, h } = platen[L[0]],
      s = stapel(L.map(n => platen[n].px), w, h, alfa, rand); // prettier-ignore
    blok(naam, u32(alfa ? 3 : 1, w, h, L.length, s.mips), s.data);
    console.log(naam, L.length, `${w}x${h}`, (s.data.length / 1e6).toFixed(1) + ' MB');
  };
  // grond en gevels in één stapel. De gewone lagen krijgen alfa 255 en een gemiddelde van precies een kwart (lineair), zodat de kleur van de stad de baas blijft
  const lay = JSON.parse(await spel.doe('JSON.stringify(UIT.LAY)')).map(n => 'stof_' + n),
    gevels = namen.filter(n => /^(gevel|plint)_/.test(n)).sort((a, b) => a.split('_')[1] - b.split('_')[1] || a.localeCompare(b));
  for (const n of [...lay, ...gevels]) {
    const p = platen[n].px;
    let s = 0, m = 0; // prettier-ignore
    for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 200) ((s += (0.21 * p[i] ** 2 + 0.72 * p[i + 1] ** 2 + 0.07 * p[i + 2] ** 2) / 65025), m++);
    const f = Math.sqrt(0.25 / (s / m));
    for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 200) for (let k = 0; k < 3; k++) p[i + k] = Math.min(255, p[i + k] * f);
  }
  maakStapel('stof', [...lay, ...gevels], true);
  maakStapel('boom', ['boom'], true, true);
  const wagens = namen.filter(n => n.startsWith('wagen_')),
    mensen = namen.filter(n => n.startsWith('mens_'));
  maakStapel('wagens', wagens, true);
  maakStapel('mensen', mensen, true);
  // modellen: 24 bytes per punt (plek f32x3, richting i8x3, soort u8, plaat u16x2, kleur u8x4)
  for (const n of JSON.parse(await spel.doe('JSON.stringify(Object.keys(UIT.modellen))'))) {
    const q = `UIT.modellen.${n}`,
      [p, N, u, k, c, i] = await Promise.all(['p', 'n', 'u', 'k', 'c', 'i'].map(v => haal(`${q}.${v}`))),
      nv = c.length, ni = i.length / 4, V = Buffer.alloc(nv * 24), I = Buffer.alloc(ni * 2); // prettier-ignore
    for (let j = 0; j < nv; j++) {
      p.copy(V, j * 24, j * 12, j * 12 + 12);
      N.copy(V, j * 24 + 12, j * 3, j * 3 + 3);
      V[j * 24 + 15] = c[j];
      u.copy(V, j * 24 + 16, j * 4, j * 4 + 4);
      k.copy(V, j * 24 + 20, j * 4, j * 4 + 4);
    }
    // de draairichting kan omgeklapt zijn door het draaien van het model; de volgorde blijft die van de bron
    for (let j = 0; j < ni; j++) I.writeUInt16LE(i.readUInt32LE(j * 4), j * 2);
    if (n.startsWith('mens_')) {
      const S = await haal(`${q}.beelden`), Q = await haal(`${q}.normalen`), nb = S.length / nv / 8, W = Buffer.alloc(nv * nb * 12); // prettier-ignore
      for (let j = 0; j < nv * nb; j++) (S.copy(W, j * 12, j * 8, j * 8 + 8), Q.copy(W, j * 12 + 8, j * 4, j * 4 + 4));
      const naam = n.split('_')[1],
        laag = mensen.indexOf('mens_' + naam), t = +(await spel.doe(`UIT.mensen.${naam}.periode`)); // prettier-ignore
      blok(n, u32(2, nv, ni, nb, laag), f32(t), V, I, ni & 1 ? Buffer.alloc(2) : Buffer.alloc(0), W);
    } else blok(n, u32(1, nv, ni, 0, n.startsWith('auto_') ? wagens.indexOf('wagen_' + n.split('_')[1]) : 0), f32(0), V, I, ni & 1 ? Buffer.alloc(2) : Buffer.alloc(0)); // prettier-ignore
  }
  const L = JSON.parse(await spel.doe('JSON.stringify([UIT.letters.L, UIT.letters.kap, UIT.letters.basis, UIT.letters.B])'));
  blok('letters', u32(L[0].length, L[3]), f32(L[1], L[2]), f32(...L[0].flat()), await haal('UIT.letters.a'));
  const uit = path.join(WORTEL, 'switch/romfs/spullen.bin'),
    d = zlib.gzipSync(Buffer.concat(B), { level: 9 });
  fs.writeFileSync(uit, d);
  console.log(`${path.relative(WORTEL, uit)}: ${(d.length / 1e6).toFixed(1)} MB, uitgepakt ${(Buffer.concat(B).length / 1e6).toFixed(1)} MB; gevels: ${gevels.join(' ')}`); // prettier-ignore
} finally {
  spel.stop();
  server?.kill();
}
