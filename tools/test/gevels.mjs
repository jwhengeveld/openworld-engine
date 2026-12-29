#!/usr/bin/env node
// Kijk je ergens van buiten in een pand?
//   node --stack-size=8000 tools/test/gevels.mjs [stad] [--vak x0,z0,x1,z1] [--grens 10] [--hoogstens 0] [--toon 40]
//        [--lijst uit.json] [--alles] [--data map] [--erbij driehoeken.f32]
// Van elk gevel- en dakvlak vertrekken stralen naar de kant waar een dak boven zit. In een dicht pand raken die altijd weer een
// wand; komt er een buiten uit, dan is daar een lek. Werkt op de tegels zoals het spel ze uitpakt.
//   --grens      vanaf hoeveel lekken bij elkaar een plek meetelt als gat
//   --hoogstens  zoveel gaten mogen er zijn; meer geeft foutcode 1
//   --alles      ook wat bewust open is: winkelpuien, gangen, de koepel, inritten en onderdoorgangen
//   --data       andere tegels dan die van de stad, om voor en na te vergelijken
//   --erbij      driehoeken die het spel zelf neerzet, als losse getallen (x, hoogte, z)
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const A = process.argv.slice(2),
  optie = n => (A.includes(n) ? A[A.indexOf(n) + 1] : null),
  stad = A[0] && !A[0].startsWith('-') ? A[0] : 'nieuwegein',
  VAK = optie('--vak')?.split(',').map(Number),
  WORTEL = new URL('../../game/', import.meta.url),
  S = JSON.parse(readFileSync(new URL(`steden/${stad}/stad.json`, WORTEL)));
globalThis.STAD = { id: stad, versie: S.versie, gaten: S.gaten || {} };
const { uitpak, tegelUit } = await import(new URL('engine/wereld/tegel.js', WORTEL).href);
const DATA = optie('--data') ? pathToFileURL(optie('--data') + '/') : new URL(`steden/${stad}/data/`, WORTEL);

// ---- driehoeken in spelassen (x, hoogte, z) ----
const P = [],
  SO = [], // soort: 0 muur, 1 dak, 2 grond
  RASTER = new Map(); // per tegel de grondklassen (halve meter) en de grondhoogte (2 m)
for (const f of readdirSync(new URL('t/', DATA)).filter(f => f.endsWith('.bin'))) {
  const m = /(-?\d+)_(-?\d+)/.exec(f);
  if (VAK && m) {
    const x = +m[1] * 250,
      z = -(+m[2] + 1) * 250;
    if (x > VAK[2] + 100 || x + 250 < VAK[0] - 100 || z > VAK[3] + 100 || z + 250 < VAK[1] - 100) continue;
  }
  const t = tegelUit(await uitpak(new Uint8Array(readFileSync(new URL('t/' + f, DATA)))));
  if (m) RASTER.set(m[1] + '_' + m[2], [t.klas, t.hoogte]);
  for (const [g, st, pand] of [
    [t.pand, 12, 1],
    [t.grond, 8, 0],
  ]) {
    if (!g) continue;
    const s = new Int16Array(g.v),
      b = new Int8Array(g.v);
    for (let i = 0; i < g.ix.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        const q = g.ix[i + k] * st;
        P.push(t.ox + s[q] / 100, s[q + 2] / 100, t.oz - s[q + 1] / 100);
      }
      const q = g.ix[i] * 24;
      if (pand) {
        SO.push(b[q + 11] ? 1 : 0);
      } else {
        SO.push(2);
      }
    }
  }
}
// wat het spel zelf neerzet (puien, koepel, nagebouwde panden): driehoeken als losse getallen, uit het spel gehaald
if (optie('--erbij')) {
  const b = readFileSync(optie('--erbij')),
    f = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  for (let i = 0; i < f.length; i++) P.push(f[i]);
  for (let i = 0; i < f.length / 9; i++) SO.push(3);
}
const n = SO.length,
  V = new Float64Array(P);
P.length = 0;
// ---- boom van dozen ----
const C = new Float32Array(n * 3),
  I = new Uint32Array(n).map((_, i) => i),
  LO = [],
  LI = []; // knoop: doos; [begin, aantal] of [links, -rechts]
for (let i = 0; i < n * 3; i++) {
  const t = (i / 3) | 0,
    k = i % 3;
  C[i] = (V[t * 9 + k] + V[t * 9 + 3 + k] + V[t * 9 + 6 + k]) / 3;
}
(function bouw(a, b) {
  const q = LI.length / 2,
    d = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9],
    c = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (let i = a; i < b; i++)
    for (let k = 0; k < 3; k++) {
      const t = I[i];
      for (let j = 0; j < 3; j++) {
        const v = V[t * 9 + j * 3 + k];
        if (v < d[k]) d[k] = v;
        if (v > d[k + 3]) d[k + 3] = v;
      }
      const m = C[t * 3 + k];
      if (m < c[k]) c[k] = m;
      if (m > c[k + 3]) c[k + 3] = m;
    }
  LO.push(...d.slice(0, 3).map(v => v - 1e-3), ...d.slice(3).map(v => v + 1e-3));
  LI.push(a, b - a);
  if (b - a <= 4) return q;
  let k = 0;
  for (let j = 1; j < 3; j++) if (c[j + 3] - c[j] > c[k + 3] - c[k]) k = j;
  const mid = (c[k] + c[k + 3]) / 2;
  let i = a,
    j = b - 1;
  while (i <= j)
    if (C[I[i] * 3 + k] < mid) i++;
    else {
      const w = I[i];
      I[i] = I[j];
      I[j--] = w;
    }
  if (i === a || i === b) i = (a + b) >> 1;
  const l = bouw(a, i),
    r = bouw(i, b);
  LI[q * 2] = l;
  LI[q * 2 + 1] = -r;
  return q;
})(0, n);
const D = new Float32Array(LO),
  L = new Int32Array(LI),
  st = new Int32Array(200);
let raakT = 0;
/** eerste driehoek op de straal binnen `ver` meter, of -1; `grond` = telt de grond mee? */
function straal(x, y, z, dx, dy, dz, ver, grond = true) {
  const ix = 1 / dx,
    iy = 1 / dy,
    iz = 1 / dz;
  let best = ver,
    wie = -1,
    s = 1;
  st[0] = 0;
  while (s) {
    const q = st[--s],
      o = q * 6;
    let a = (D[o] - x) * ix,
      b = (D[o + 3] - x) * ix,
      lo = Math.min(a, b),
      hi = Math.max(a, b);
    a = (D[o + 1] - y) * iy;
    b = (D[o + 4] - y) * iy;
    lo = Math.max(lo, Math.min(a, b));
    hi = Math.min(hi, Math.max(a, b));
    a = (D[o + 2] - z) * iz;
    b = (D[o + 5] - z) * iz;
    lo = Math.max(lo, Math.min(a, b));
    hi = Math.min(hi, Math.max(a, b));
    if (hi < Math.max(lo, 0) || lo > best) continue;
    const c = L[q * 2 + 1];
    if (c < 0) {
      st[s++] = -c;
      st[s++] = L[q * 2];
      continue;
    }
    for (let i = L[q * 2], e = i + c; i < e; i++) {
      const t = I[i];
      if (!grond && SO[t] >= 2) continue;
      const v = t * 9,
        e1x = V[v + 3] - V[v],
        e1y = V[v + 4] - V[v + 1],
        e1z = V[v + 5] - V[v + 2],
        e2x = V[v + 6] - V[v],
        e2y = V[v + 7] - V[v + 1],
        e2z = V[v + 8] - V[v + 2],
        px = dy * e2z - dz * e2y,
        py = dz * e2x - dx * e2z,
        pz = dx * e2y - dy * e2x,
        det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-12) continue;
      const f = 1 / det,
        tx = x - V[v],
        ty = y - V[v + 1],
        tz = z - V[v + 2],
        u = (tx * px + ty * py + tz * pz) * f;
      if (u < -1e-6 || u > 1 + 1e-6) continue;
      const qx = ty * e1z - tz * e1y,
        qy = tz * e1x - tx * e1z,
        qz = tx * e1y - ty * e1x,
        w = (dx * qx + dy * qy + dz * qz) * f;
      if (w < -1e-6 || u + w > 1 + 1e-6) continue;
      const d = (e2x * qx + e2y * qy + e2z * qz) * f;
      if (d > 1e-4 && d < best) {
        best = d;
        wie = t;
      }
    }
  }
  raakT = best;
  return wie;
}
// ---- wat open hoort: daar zet het spel zelf een pui, gang, koepel of inrit neer (dezelfde regels als in dichtmuren.py) ----
const WI = existsSync(new URL('winkels.json', DATA)) ? JSON.parse(readFileSync(new URL('winkels.json', DATA))) : {},
  PUI = (WI.puien || []).map(r => [...r.slice(3, 12), r[16]]),
  GANG = Object.values(WI.gangen || {}).map(([p, h, f]) => [p, h, f ?? 1.5]),
  KOEPEL = stad === 'nieuwegein' ? [-184.6, -103.5, 25 + 4.4] : null,
  EIGEN = [...(S.gaten?.eigen || []), ...(S.gaten?.pand || [])];
if (stad === 'nieuwegein')
  GANG.push([
    [
      [-195.4, -102.2],
      [-190.2, -99],
      [-187.4, -92.3],
      [-179.8, -92.3],
      [-178.3, -99.4],
      [-173, -102.4],
    ],
    8.4,
    WI.vloer,
  ]);
/** waarom een plek open is: 'pui', 'gang', 'koepel', 'inrit', of '' als er een gevel hoort */
function reden(x, y, z) {
  for (const [ax, az, bx, bz, nx, nz, d, W, o, vl] of PUI) {
    if (Math.abs(x - ax) > 60 || Math.abs(z - az) > 60 || y > vl + 5.4) continue;
    const w = Math.hypot(bx - ax, bz - az),
      ux = (bx - ax) / w,
      uz = (bz - az) / w,
      mx = (ax + bx) / 2 + (d ? ux * o : 0),
      mz = (az + bz) / 2 + (d ? uz * o : 0),
      a = (x - mx) * ux + (z - mz) * uz,
      b = -((x - mx) * nx + (z - mz) * nz);
    if (Math.abs(a) < Math.max(d ? W : w, w) / 2 + 0.2 && b > -1.2 && b < (d || 1.6) + 0.3) return 'pui';
  }
  for (const [p, h, f] of GANG) {
    if (y > f + h + 1) continue;
    let binnen = false,
      dicht = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [x0, z0] = p[j],
        [x1, z1] = p[i],
        ex = x1 - x0,
        ez = z1 - z0,
        t = Math.min(1, Math.max(0, ((x - x0) * ex + (z - z0) * ez) / (ex * ex + ez * ez || 1)));
      if (z0 > z !== z1 > z && x < (ex * (z - z0)) / ez + x0) binnen = !binnen;
      if (Math.hypot(x - x0 - ex * t, z - z0 - ez * t) < 1) dicht = true;
    }
    if (binnen || dicht) return 'gang';
  }
  if (KOEPEL && Math.hypot(x - KOEPEL[0], z - KOEPEL[1]) < KOEPEL[2] + 1 && z < -106.8 && y < 34) return 'koepel';
  for (const [a, b, c, d, e] of EIGEN)
    if (x > a - 0.6 && x < b + 0.6 && z > c - 0.6 && z < d + 0.6 && y < (e ?? 99) + 0.3) return 'inrit';
  return '';
}
/** loopt hier een straat, pad, spoor of water onder het pand door? Tot 4,6 m blijft dat open (dezelfde regel als in dichtmuren.py) */
function onderdoor(x, y, z) {
  const ix = Math.floor(x / 250),
    iy = Math.floor(-z / 250),
    r = RASTER.get(ix + '_' + iy);
  if (!r?.[0] || !r[1]) return false;
  const w = x - ix * 250,
    n = (iy + 1) * 250 + z,
    kl = r[0][Math.min(499, Math.floor(n * 2)) * 500 + Math.min(499, Math.floor(w * 2))] & 63,
    g = r[1][(Math.floor(n / 2) + 1) * 127 + Math.floor(w / 2) + 1] / 100;
  return ![0, 10, 13, 14, 18].includes(kl) && y < g + 4.6;
}
// ---- lekken zoeken ----
let zaad = 7;
const kans = () => (zaad = (zaad * 16807) % 2147483647) / 2147483647,
  dak = (x, y, z) => straal(x, y, z, 1e-5, 1, 1e-5, 120, false) >= 0,
  LEK = [];
let stralen = 0;
const OPEN = {};
for (let t = 0; t < n; t++) {
  if (SO[t] >= 2) continue;
  const v = t * 9;
  if (VAK && !(V[v] > VAK[0] && V[v] < VAK[2] && V[v + 2] > VAK[1] && V[v + 2] < VAK[3])) continue;
  const a = [V[v + 3] - V[v], V[v + 4] - V[v + 1], V[v + 5] - V[v + 2]],
    b = [V[v + 6] - V[v], V[v + 7] - V[v + 1], V[v + 8] - V[v + 2]],
    c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    l = Math.hypot(...c);
  if (l < 0.1) continue;
  const nx = c[0] / l,
    ny = c[1] / l,
    nz = c[2] / l;
  let m = l / 2 / 2.5;
  m = Math.floor(m) + (kans() < m % 1 ? 1 : 0);
  for (let i = 0; i < Math.min(m, 400); i++) {
    let u = kans(),
      w = kans();
    if (u + w > 1) [u, w] = [1 - u, 1 - w];
    // welke kant de normaal op wijst is in de bron niet te vertrouwen: binnen is waar een dak boven zit
    const kant = SO[t] === 1 ? (ny > 0 ? -1 : 1) : i % 2 ? 1 : -1,
      x = V[v] + a[0] * u + b[0] * w + nx * kant * 0.04,
      y = V[v + 1] + a[1] * u + b[1] * w + ny * kant * 0.04,
      z = V[v + 2] + a[2] * u + b[2] * w + nz * kant * 0.04;
    // een dakrand steekt soms een paar centimeter over de muur: dan sta je buiten, niet binnen
    if (!dak(x, y, z) || (SO[t] === 0 && !dak(x + nx * kant * 0.3, y, z + nz * kant * 0.3))) continue;
    for (let r = 0; r < 5; r++) {
      const h = kans() * 6.2832,
        dy = kans() * 1.6 - 0.8,
        q = Math.sqrt(1 - dy * dy),
        dx = Math.cos(h) * q,
        dz = Math.sin(h) * q;
      if ((dx * nx + dy * ny + dz * nz) * kant < 0.03) continue;
      stralen++;
      const k = straal(x, y, z, dx, dy, dz, 90);
      const d = raakT - 0.05;
      if (k < 0 && dy < -0.02) continue; // naar beneden zonder grond: rand van de kaart
      if (d < 0.1) continue;
      // echt buiten: ook een kwart meter opzij geen dak (een muur die iets buiten de dakrand staat is geen gat)
      const ex = x + dx * d,
        ey = y + dy * d,
        ez = z + dz * d;
      if (
        dak(ex, ey, ez) ||
        dak(ex + 0.25, ey, ez) ||
        dak(ex - 0.25, ey, ez) ||
        dak(ex, ey, ez + 0.25) ||
        dak(ex, ey, ez - 0.25)
      )
        continue;
      let lo = 0,
        hi = d;
      for (let s = Math.min(d, 60); s > 0; s -= 0.4)
        if (dak(x + dx * s, y + dy * s, z + dz * s)) {
          lo = s;
          hi = Math.min(d, s + 0.4);
          break;
        }
      for (let s = 0; s < 5; s++) {
        const e = (lo + hi) / 2;
        if (dak(x + dx * e, y + dy * e, z + dz * e)) lo = e;
        else hi = e;
      }
      const ux = x + dx * lo,
        uy = y + dy * lo,
        uz = z + dz * lo,
        wat =
          reden(ux, uy, uz) ||
          (onderdoor(ux - (dx / q) * 1, uy, uz - (dz / q) * 1) && onderdoor(ux - (dx / q) * 2, uy, uz - (dz / q) * 2)
            ? 'onderdoorgang'
            : '');
      if (wat && !A.includes('--alles')) {
        OPEN[wat] = (OPEN[wat] || 0) + 1;
        continue;
      }
      LEK.push([x + dx * lo, y + dy * lo, z + dz * lo, dx, dy, dz, x, y, z, d]);
    }
  }
}
// ---- lekken bij elkaar: vakken van 1,5 m die elkaar raken ----
const R = new Map(),
  sl = (x, z) => Math.round(x / 1.5) * 100003 + Math.round(z / 1.5);
for (const q of LEK) {
  const k = sl(q[0], q[2]);
  if (!R.has(k)) R.set(k, []);
  R.get(k).push(q);
}
const G = [];
for (const k of [...R.keys()]) {
  if (!R.has(k)) continue;
  const g = [],
    W = [k];
  while (W.length) {
    const c = W.pop(),
      r = R.get(c);
    if (!r) continue;
    R.delete(c);
    g.push(...r);
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) W.push(c + a * 100003 + b);
  }
  const as = i => g.map(q => q[i]).sort((a, b) => a - b),
    p = (a, f) => +a[Math.floor((a.length - 1) * f)].toFixed(1);
  const X = as(0),
    Y = as(1),
    Z = as(2);
  G.push({
    n: g.length,
    x: [p(X, 0), p(X, 0.5), p(X, 1)],
    z: [p(Z, 0), p(Z, 0.5), p(Z, 1)],
    y: [p(Y, 0.05), p(Y, 0.95)],
    zie: g[g.length >> 1].map(v => +v.toFixed(2)),
    r: [3, 4, 5].map(i => +(g.reduce((a, q) => a + q[i], 0) / g.length).toFixed(2)),
  });
}
G.sort((a, b) => b.n - a.n);
const GRENS = +(optie('--grens') ?? 10),
  GAT = G.filter(g => g.n >= GRENS).length;
console.log('bewust open', JSON.stringify(OPEN));
console.log(
  `${stad}: ${n} driehoeken, ${stralen} stralen, ${LEK.length} lekken, ${G.length} plekken, ${GAT} van ${GRENS} of meer`
);
for (const g of G.slice(0, +(optie('--toon') ?? 40))) console.log(JSON.stringify(g));
if (optie('--lijst')) writeFileSync(optie('--lijst'), JSON.stringify(G));
if (!stralen) {
  console.log('geen enkele straal: klopt het vak of de stad wel?');
  process.exitCode = 2;
} else if (optie('--hoogstens') !== null && GAT > +optie('--hoogstens')) process.exitCode = 1;
