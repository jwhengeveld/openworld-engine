#!/usr/bin/env node
// Is elke tunnel en onderdoorgang vrij? Zoekt in de tegels waar je onder een dek door kunt en kijkt of daar vlakken in de ruimte hangen.
//   node --stack-size=8000 tools/test/tunnels.mjs [stad] [--data map] [--grens 8] [--toon 12] [--lijst uit.json]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const A = process.argv.slice(2),
  optie = n => (A.includes(n) ? A[A.indexOf(n) + 1] : null),
  stad = A[0] && !A[0].startsWith('-') ? A[0] : 'nieuwegein',
  GRENS = +(optie('--grens') ?? 8),
  WORTEL = new URL('../../game/', import.meta.url),
  S = JSON.parse(readFileSync(new URL(`steden/${stad}/stad.json`, WORTEL)));
globalThis.STAD = { id: stad, versie: S.versie, gaten: S.gaten || {} };
const { uitpak, tegelUit } = await import(new URL('engine/wereld/tegel.js', WORTEL).href);
const DATA = optie('--data') ? pathToFileURL(optie('--data') + '/') : new URL(`steden/${stad}/data/`, WORTEL);

/** plafond (27) en wegdek met strepen: die horen niet in de ruimte te hangen. Taluds van tegels, gras of ballast horen daar wel */
const HANGT = new Set([1, 3, 4, 26, 27]);
/** zoveel hoogte moet er tussen vloer en dek zitten voor het een doorgang is, en dit dik is het dek */
const DOOR = 2.4,
  DIK = 0.95,
  /** grondsoorten waarover je loopt of rijdt */ WEG = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 14, 15, 26]);
const sleutel = (i, j) => `${i},${j}`,
  VAK = new Map(), // per vierkante meter onder een dek: de hoogte van het dek
  TEGELS = [];
for (const f of readdirSync(new URL('t/', DATA)).filter(f => f.endsWith('.bin'))) {
  const b = await uitpak(new Uint8Array(readFileSync(new URL('t/' + f, DATA))));
  const t = tegelUit(b);
  if (!t.grond) continue;
  TEGELS.push({ ix: t.ix, iy: t.iy, ox: t.ox, oz: t.oz, grond: t.grond, muur: t.muur });
  if (!t.dek) continue;
  for (let j = 1; j <= 250; j++)
    for (let i = 1; i <= 250; i++) {
      const d = t.dek[j * 252 + i];
      if (d > -32000) VAK.set(sleutel(t.ix * 250 + i - 1, -(t.iy + 1) * 250 + j - 1), { d: d / 100, v: [] });
    }
}

// ---- de vlakken die per vierkante meter liggen: hoogte en grondsoort, gemeten in het midden ----
for (const t of TEGELS) {
  const s = new Int16Array(t.grond.v),
    u = new Uint8Array(t.grond.v),
    ix = t.grond.ix;
  for (let k = 0; k < ix.length; k += 3) {
    const [a, b, c] = [ix[k], ix[k + 1], ix[k + 2]].map(q => ({
        x: t.ox + s[q * 8] / 100,
        z: t.oz - s[q * 8 + 1] / 100,
        y: s[q * 8 + 2] / 100,
        cl: u[q * 16 + 15],
      })),
      ux = b.x - a.x,
      uz = b.z - a.z,
      vx = c.x - a.x,
      vz = c.z - a.z,
      det = ux * vz - uz * vx;
    if (Math.abs(det) < 1e-4) continue;
    const ny =
      Math.abs(det) / Math.hypot((b.y - a.y) * vz - uz * (c.y - a.y), det, ux * (c.y - a.y) - (b.y - a.y) * vx);
    if (ny < 0.6 && !(HANGT.has(a.cl) && ny > 0.05)) continue;
    for (let j = Math.floor(Math.min(a.z, b.z, c.z)); j <= Math.max(a.z, b.z, c.z); j++)
      for (let i = Math.floor(Math.min(a.x, b.x, c.x)); i <= Math.max(a.x, b.x, c.x); i++) {
        const q = VAK.get(sleutel(i, j));
        if (!q) continue;
        const px = i + 0.5 - a.x,
          pz = j + 0.5 - a.z,
          l = (px * vz - pz * vx) / det,
          m = (ux * pz - uz * px) / det;
        if (l < 0 || m < 0 || l + m > 1) continue;
        q.v.push({ y: a.y + l * (b.y - a.y) + m * (c.y - a.y), cl: a.cl });
      }
  }
}

// ---- doorgangen: aaneengesloten meters met een begaanbare vloer ruim onder het dek ----
for (const q of VAK.values()) {
  const vloer = q.v.filter(p => WEG.has(p.cl) && p.y < q.d - DOOR).sort((a, b) => a.y - b.y)[0];
  if (vloer) q.vloer = vloer.y;
}
const gezien = new Set(),
  TUNNELS = [];
for (const [k, q] of VAK) {
  if (q.vloer === undefined || gezien.has(k)) continue;
  const groep = [],
    rij = [k];
  gezien.add(k);
  while (rij.length) {
    const c = rij.pop(),
      [i, j] = c.split(',').map(Number);
    groep.push([i, j, VAK.get(c)]);
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const n = sleutel(i + a, j + b),
        r = VAK.get(n);
      if (r && r.vloer !== undefined && !gezien.has(n) && Math.abs(r.vloer - VAK.get(c).vloer) < 0.7) {
        gezien.add(n);
        rij.push(n);
      }
    }
  }
  if (groep.length < 12) continue;
  /* binnen de wanden: ook alle buren zijn doorgang */
  const binnen = groep.filter(([i, j]) =>
    [-1, 0, 1].every(a => [-1, 0, 1].every(b => VAK.get(sleutel(i + a, j + b))?.vloer !== undefined))
  );
  const fout = [];
  for (const [i, j, c] of binnen) {
    const p = c.v.find(p => HANGT.has(p.cl) && p.y > c.vloer + 0.35 && p.y < c.d - DIK - 0.15);
    if (p) fout.push({ x: i + 0.5, z: j + 0.5, y: +p.y.toFixed(2), cl: p.cl, vloer: +c.vloer.toFixed(2), dek: c.d });
  }
  const gem = n => groep.reduce((s, g) => s + g[n], 0) / groep.length;
  TUNNELS.push({ x: Math.round(gem(0)), z: Math.round(gem(1)), m2: groep.length, fout: fout.length, plekken: fout });
}
TUNNELS.sort((a, b) => b.fout - a.fout || b.m2 - a.m2);
const mis = TUNNELS.filter(t => t.fout > GRENS),
  klein = TUNNELS.filter(t => t.fout && t.fout <= GRENS);
console.log(
  `${stad}: ${TUNNELS.length} doorgangen onder een dek, bij ${mis.length} hangt er meer dan ${GRENS} m2 in de ruimte, bij ${klein.length} een randje`
);
for (const t of mis.slice(0, +(optie('--toon') ?? 12))) {
  const tel = {};
  for (const p of t.plekken) tel[p.cl] = (tel[p.cl] || 0) + 1;
  const p = t.plekken[t.plekken.length >> 1];
  console.log(
    `  (${t.x}, ${t.z}) ${t.m2} m2, ${t.fout} m2 fout, soorten ${JSON.stringify(tel)}, bv. (${p.x}, ${p.z}) vloer ${p.vloer} vlak ${p.y} dek ${p.dek}`
  );
}
if (optie('--lijst')) writeFileSync(optie('--lijst'), JSON.stringify(TUNNELS));
process.exit(mis.length ? 1 : 0);
