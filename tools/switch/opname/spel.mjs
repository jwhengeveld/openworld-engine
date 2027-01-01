// Schrijft spel.bin voor de Switch: de kaart als plaatje, de straten, plekken, bus- en tramlijnen, races en kartbanen van een stad.
// Los te draaien voor een stad die al ingepakt is: node tools/switch/opname/spel.mjs <ingepakt> --stad <id> --net <net.json van de opname>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deflateSync, inflateSync } from 'node:zlib';
import { Schrijf } from './schrijf.mjs';

const STEDEN = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../game/steden'),
  VORM = 1,
  hex = t => [1, 3, 5].map(i => parseInt(t.slice(i, i + 2), 16)),
  GRAS = hex('#dde2d6'),
  /** kleur per soort grond (CLS in game/engine/kern/ondergrond.js), in de tinten van game/spellen/kaart/kaart.js */
  KLEUR = Object.fromEntries(
    Object.entries({
      1: '#ffffff', 2: '#ffffff', 3: '#f6efe4', 4: '#efece4', 5: '#efece4', 6: '#e9e6de', 7: '#f0cdbf', 8: '#f0cdbf', 9: '#f3f0e8',
      10: '#cfe0b9', 11: '#bfd4a6', 12: '#abc795', 13: '#dfe5cf', 14: '#c4dcae', 15: '#efece4', 16: '#ece0bd', 17: '#a5cbe6', 18: '#c9beb0', 19: '#b9b7b2', 20: '#d8d4c8', 21: '#e9e6de', 22: '#b9d59a', 23: '#cfe0b9',
    }).map(([k, v]) => [k, hex(v)])
  ); // prettier-ignore

/** leest één rij uit een bestand dat met Schrijf.rij gemaakt is */
function lezer(bestand) {
  const b = inflateSync(fs.readFileSync(bestand).subarray(8));
  let o = 0;
  const u32 = () => ((o += 4), b.readUInt32LE(o - 4));
  return {
    u32,
    rij() {
      const n = u32(),
        st = u32(),
        u = Buffer.alloc(n * st);
      for (let s = 0, i = o; s < st; s++) for (let k = 0; k < n; k++) u[k * st + s] = b[i++];
      o += (n * st + 3) & ~3;
      return u;
    },
  };
}
/** het plaatje: per beeldpunt het gemiddelde van de grond eronder, in 5-6-5 bits */
function plaatje(map, geb) {
  const m = Math.max(1.5, Math.ceil((Math.max(geb.w, geb.h) / 2048) * 4) / 4),
    B = Math.ceil(geb.w / m),
    H = Math.ceil(geb.h / m),
    som = new Float32Array(B * H * 4);
  for (const f of fs.readdirSync(path.join(map, 'grond'))) {
    const q = /^(-?\d+)_(-?\d+)\.bin$/.exec(f);
    if (!q) continue;
    const L = lezer(path.join(map, 'grond', f)),
      R = [];
    for (let i = 0; i < 4; i++) R.push(L.u32() ? L.rij() : null);
    const [, , klas, top] = R;
    if (!klas) continue;
    const x0 = +q[1] * 250 - geb.x,
      z0 = -(+q[2] + 1) * 250 - geb.z;
    for (let r = 0; r < 500; r++) {
      const j = Math.floor((z0 + (r + 0.5) / 2) / m);
      if (j < 0 || j >= H) continue;
      for (let c = 0; c < 500; c++) {
        const i = Math.floor((x0 + (c + 0.5) / 2) / m);
        if (i < 0 || i >= B) continue;
        const v = KLEUR[(top && top[r * 500 + c]) || klas[r * 500 + c]] || GRAS,
          k = (j * B + i) * 4;
        som[k] += v[0];
        som[k + 1] += v[1];
        som[k + 2] += v[2];
        som[k + 3]++;
      }
    }
  }
  const uit = new Uint16Array(B * H);
  for (let i = 0; i < uit.length; i++) {
    const n = som[i * 4 + 3],
      [r, g, b] = n ? [0, 1, 2].map(k => som[i * 4 + k] / n) : GRAS;
    uit[i] = (Math.round((r * 31) / 255) << 11) | (Math.round((g * 63) / 255) << 5) | Math.round((b * 31) / 255);
  }
  return { m, B, H, uit };
}
const midden = p => {
  const d = [0];
  for (let i = 1; i < p.length; i++) d.push(d[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2]));
  const h = d.at(-1) / 2,
    i = Math.max(1, d.findIndex(v => v >= h)),
    t = (h - d[i - 1]) / (d[i] - d[i - 1] || 1);
  return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][2] + (p[i][2] - p[i - 1][2]) * t];
};
/** waar langs lijn P (x, y, z, s) een plek ligt */
const langs = (P, x, z) => P.reduce((b, p) => (Math.hypot(p[0] - x, p[2] - z) < b[0] ? [Math.hypot(p[0] - x, p[2] - z), p[3]] : b), [1e9, 0]);

/** borden: de bestemmingen uit rij.json, per lijn heen en terug; niet elke stad heeft ze in world.json staan */
function lijnen(id, geb, bord) {
  const lees = n => {
      const f = path.join(STEDEN, id, 'data', n);
      return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
    },
    ov = lees('ov.json'),
    W = lees('world.json'),
    uit = [],
    binnen = (x, z) => x > geb.x + 25 && z > geb.z + 25 && x < geb.x + geb.w - 25 && z < geb.z + geb.h - 25;
  // trams rijden over hun eigen spoor, met de hoogte erbij
  (W?.lijnen || []).forEach((l, nr) =>
    l.r.forEach((r, kant) => {
      const P = [];
      let s = 0;
      for (let i = 0; i < r.length; i += 3) {
        const x = r[i],
          z = -r[i + 1];
        if (P.length) s += Math.hypot(x - P.at(-1)[0], z - P.at(-1)[2]);
        P.push([x, r[i + 2], z, s]);
      }
      const H = (W.haltes || [])
        .map(([n, x, y]) => [n, ...langs(P, x, -y)])
        .filter(h => h[1] < 45 && h[2] >= 0)
        .map(h => [h[0], h[2]])
        .sort((a, b) => a[1] - b[1]);
      if (H.length > 1) uit.push({ nr: l.n, naar: l.naar?.[kant] || bord[nr * 2 + kant] || '', soort: 1, kleur: 0xd8001a, P, H });
    })
  );
  // bussen: per lijn en bestemming de rit met de meeste haltes hier
  const beste = new Map();
  for (const [l, naar, h, q] of ov?.patronen || []) {
    const L = ov.lijnen[l];
    if (L[2] !== 'bus') continue;
    const P = [];
    let x = 0,
      z = 0,
      s = 0;
    for (let i = 0; i < q.length; i += 3) {
      x += q[i];
      z -= q[i + 1];
      s += q[i + 2];
      P.push([x / 10, 0, z / 10, s]);
    }
    const H = [];
    for (let i = 0; i < h.length; i += 2) {
      const o = ov.haltes[h[i]];
      if (o && binnen(o[1], -o[2])) H.push([o[0], h[i + 1]]);
    }
    if (H.length < 3) continue;
    const a = H[0][1] - 60,
      b = H.at(-1)[1] + 25,
      R = P.filter(p => p[3] >= a && p[3] <= b);
    if (R.length < 8 || !R.every(p => binnen(p[0], p[2]))) continue;
    const k = `${L[1]}|${naar}`;
    if (!beste.has(k) || beste.get(k).H.length < H.length)
      beste.set(k, { nr: L[1], naar, soort: 0, kleur: parseInt(L[4], 16), P: R.map(p => [p[0], 0, p[2], p[3] - R[0][3]]), H: H.map(o => [o[0], o[1] - R[0][3]]) });
  }
  uit.push(...[...beste.values()].sort((a, b) => b.H.length - a.H.length).slice(0, 24));
  return uit;
}

/** wat er op de trams staat, uit rij.json */
export const borden = R => (R?.tram?.spoor || []).map(s => s.naar);
import { leesStadUitMap } from '../../pakket/stadlezen.mjs';
/** map = de ingepakte stad (met grond/), net = net.json van de opname, id = de stad */
export function schrijfSpel(map, net, id, bord = []) {
  const S = id ? leesStadUitMap(path.join(STEDEN, id)) : {},
    w = new Schrijf(),
    k = plaatje(map, net.geb);
  w.u32(VORM, k.B, k.H).f32(net.geb.x, net.geb.z, k.m).rij(k.uit, 2);
  // straten: de plek is het midden van het langste stuk waar je met de auto mag komen
  const lang = new Map();
  for (const e of net.E) {
    let l = 0;
    for (let i = 1; i < e.p.length; i++) l += Math.hypot(e.p[i][0] - e.p[i - 1][0], e.p[i][2] - e.p[i - 1][2]);
    if (!net.namen[e.n] || +e.k > 6 || (lang.get(e.n)?.l || 0) >= l) continue;
    lang.set(e.n, { l, p: midden(e.p) });
  }
  w.u32(net.namen.length);
  net.namen.forEach((n, i) => w.tekst(n || '').f32(...(lang.get(i)?.p || [1e9, 1e9])));
  w.rij(Uint16Array.from(net.E, e => (net.namen[e.n] ? e.n : 65535)), 2);
  const P = S.plekken || [];
  w.u32(P.length);
  for (const p of P) w.tekst(p[1]).f32(p[2], p[3]);
  const Z = S.ziekenhuis;
  w.tekst(Z?.naam || '').f32(Z ? (Z.dx ?? Z.x) : 1e9, Z ? (Z.dz ?? Z.z) : 1e9);
  const L = id ? lijnen(id, net.geb, bord) : [];
  w.u32(L.length);
  for (const l of L) {
    w.tekst(l.nr).tekst(l.naar).u32(l.soort, l.kleur, l.P.length);
    w.rij(Float32Array.from(l.P.flat()), 16).u32(l.H.length);
    for (const [n, s] of l.H) w.tekst(n).f32(s);
  }
  w.u32((S.races || []).length);
  for (const r of S.races || []) w.tekst(r.naam).u32(r.rondes, r.wp.length).f32(...r.wp.flat());
  w.u32((S.kartbanen || []).length);
  for (const b of S.kartbanen || []) {
    const p = b.p.split(' ').map(q => q.split(',').map(v => v / 10));
    w.tekst(b.naam).tekst(b.tekst || '').u32(b.ronden, p.length).f32(...p.flat());
  }
  const kaal = w.klaar(),
    kop = Buffer.alloc(8);
  kop.write('OWL1');
  kop.writeUInt32LE(kaal.length, 4);
  const u = Buffer.concat([kop, deflateSync(kaal, { level: 9 })]);
  fs.writeFileSync(path.join(map, 'spel.bin'), u);
  return `kaart ${k.B}x${k.H} op ${k.m} m, ${lang.size} straten, ${P.length} plekken, ${L.length} lijnen, ${(S.races || []).length} races, ${(S.kartbanen || []).length} kartbanen, ${(u.length / 1e6).toFixed(2)} MB`;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const A = process.argv.slice(2),
    optie = n => (A.includes(n) ? A[A.indexOf(n) + 1] : undefined);
  if (!A[0] || !optie('--net')) throw new Error('spel.mjs <ingepakt> --stad <id> --net <net.json> [--rij <rij.json>]');
  const lees = n => optie(n) && JSON.parse(fs.readFileSync(optie(n), 'utf8'));
  console.log(schrijfSpel(A[0], lees('--net'), optie('--stad'), borden(lees('--rij'))));
}
