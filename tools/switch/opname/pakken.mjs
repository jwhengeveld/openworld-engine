#!/usr/bin/env node
// Maakt van een opname (opnemen.mjs) de bestanden die de lichte stand van de Switch leest: basis.bin, plaat/, vak/ en grond/. De vorm staat in
// switch/source/pak.h. node tools/switch/opname/pakken.mjs <opname> --uit <map> [--naam IJsselstein] [--stad ijsselstein] [--los <opname van
// lucht, voertuigen en mensen>] [--dag <opname met mooier weer>]
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { deflate, inflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { grondsoort, rijbanen } from './rijbaan.mjs';
import { Schrijf } from './schrijf.mjs';
import { schrijfRij } from './rij.mjs';
import { borden, schrijfSpel } from './spel.mjs';
import { leesStadUitMap } from '../../pakket/stadlezen.mjs';

const STEDEN = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../game/steden'),
  A = process.argv.slice(2),
  O = {},
  los = [];
for (let i = 0; i < A.length; i++) A[i].startsWith('--') ? (O[A[i].slice(2)] = A[++i]) : los.push(A[i]);
if (!los[0] || !O.uit) {
  console.error('node tools/switch/opname/pakken.mjs <opname> --uit <map> [--naam Stad]');
  process.exit(2);
}
const IN = path.resolve(los[0]),
  UIT = path.resolve(O.uit),
  CEL = 125, // een vak; vier vakken zijn een tegel
  VER = /^(ver|verg|water|imp)#/,
  regels = (f, map = IN) => fs.readFileSync(path.join(map, f), 'utf8').split('\n').filter(Boolean).map(r => JSON.parse(r)),
  LOS = O.los && path.resolve(O.los),
  DAG = O.dag && path.resolve(O.dag), // het licht en het weer van een andere opname
  waar = new Map();
for (const map of [LOS, DAG, IN].filter(Boolean)) {
  const berg = fs.openSync(path.join(map, 'berg.bin'));
  for (const q of regels('berg.jsonl', map)) waar.set(q.s + '/' + q.id, { ...q, berg });
}
const RIJ = fs.existsSync(path.join(IN, 'rij.json')) && JSON.parse(fs.readFileSync(path.join(IN, 'rij.json'), 'utf8'));
const haal = (s, id) => {
    const q = waar.get(s + '/' + id);
    if (!q) return null;
    const b = Buffer.alloc(q.n);
    fs.readSync(q.berg, b, 0, q.n, q.van);
    return inflateSync(b);
  },
  alle = s => [...waar.values()].filter(q => q.s === s);
for (const m of ['', 'vak', 'plaat', 'grond', 'rij', ...(LOS ? ['wagen', 'mens'] : [])]) fs.mkdirSync(path.join(UIT, m), { recursive: true });
let tot = 0;
const bezig = new Set(),
  pak = promisify(deflate);
/** OWL1, de maat na het uitpakken, en dan alles in één keer ingepakt. Het inpakken loopt op andere kernen; wacht af en toe met `rust` */
function bewaar(naam, w) {
  const b = Buffer.from(w.klaar()),
    k = Buffer.alloc(8),
    maat = { n: 0 };
  k.write('OWL1');
  k.writeUInt32LE(b.length, 4);
  const p = pak(b, { level: 9 }).then(d => {
    const u = Buffer.concat([k, d]);
    fs.writeFileSync(path.join(UIT, naam), u);
    tot += maat.n = u.length;
    bezig.delete(p);
  });
  bezig.add(p);
  return maat;
}
const rust = async n => {
  while (bezig.size > n) await Promise.race(bezig);
};
/** nummers uitdelen, op volgorde van binnenkomst */
const nummers = () => {
  const m = new Map(),
    f = (k, v) => {
      if (!m.has(k)) m.set(k, { nr: m.size, v });
      return m.get(k).nr;
    };
  f.rij = () => [...m.values()].map(q => q.v);
  return f;
};

// ---- platen
const VORM = { 35907: 0, 32856: 1, 33321: 2, 33323: 3, 33325: 4, 34842: 5 },
  F = new Float32Array(1),
  FU = new Uint32Array(F.buffer);
/** halve precisie (5 bits macht) met m bits achter de komma; zonder teken */
const klein = (v, m) => {
  if (!(v > 0)) return 0;
  F[0] = Math.min(v, 65000);
  const e = ((FU[0] >>> 23) & 255) - 112,
    f = FU[0] & 0x7fffff;
  if (e <= 0) return e < -m ? 0 : (f | 0x800000) >>> (24 - m - e);
  return (e << m) | (f >>> (23 - m));
};
const half = v => (v < 0 ? 0x8000 | klein(-v, 10) : klein(v, 10));
const plaatNr = nummers();
function schrijfPlaat(id, nr) {
  if (id === 'houding') {
    // botten: vier halve getallen per beeldpunt, zonder overvloeien
    const b = haal('los', id),
      f = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)),
      w = new Schrijf();
    w.u32(LU.mensen.bot, LU.mensen.rijen, 0, 6, 9728, 9728, 33071, 33071, 0);
    return bewaar(`plaat/${nr}.bin`, w.rij(Uint16Array.from(f, half), 8));
  }
  const q = waar.get('plaat/' + id),
    k = q.kop,
    b = haal('plaat', id),
    n = k.w * k.h * Math.max(1, k.d),
    vorm = VORM[k.vorm] ?? (k.srgb ? 0 : 1),
    w = new Schrijf();
  w.u32(k.w).u32(k.h).u32(k.d).u32(vorm).u32(k.min).u32(k.mag).u32(k.s).u32(k.t).u32(k.mip);
  if (vorm < 2) w.rij(b, 4);
  else {
    const f = k.drijf ? new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) : b;
    if (vorm === 2) w.rij(Uint8Array.from({ length: n }, (_, i) => f[i * 4]), 1);
    else if (vorm === 3) w.rij(Uint8Array.from({ length: n * 2 }, (_, i) => f[(i >> 1) * 4 + (i & 1)]), 2);
    else if (vorm === 4) w.rij(Uint16Array.from({ length: n }, (_, i) => half(f[i * 4])), 2);
    else w.rij(Uint32Array.from({ length: n }, (_, i) => (klein(f[i * 4], 6) | (klein(f[i * 4 + 1], 6) << 11) | (klein(f[i * 4 + 2], 5) << 22)) >>> 0), 4); // R11G11B10F
  }
  return bewaar(`plaat/${nr}.bin`, w);
}

// ---- programma's en stoffen
const progNr = nummers(),
  stofNr = nummers(),
  SOORT = { Uint8: 0x1401, Int8: 0x1400, Uint16: 0x1403, Int16: 0x1402, Uint32: 0x1405, Int32: 0x1404, Float32: 0x1406 },
  stofVan = d => {
    const w = d.w,
      p = Object.entries(d.p).map(([n, id]) => [n, id === 'masker' ? -1 : id === null ? -2 : plaatNr(id, id)]),
      s = { prog: progNr(d.prog, d.prog), kant: d.kant, meng: d.meng, diep: d.diep, schrijf: d.schrijf, off: d.off, orde: d.orde, w, p };
    return stofNr(JSON.stringify(s), s);
  };

// ---- vormen: elk stuk krijgt zijn eigen hoekpunten, alleen die het gebruikt
const RONDE = { position: 1024, normal: 128, color: 256, aRM: 256 };
function nummersVan(d) {
  if (d.stuk) return d.stuk;
  if (!d.ix) return null;
  const b = haal('rij', d.ix.rij),
    R = d.ix.b === 4 ? Uint32Array : Uint16Array;
  return new R(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)).subarray(d.van, d.van + d.n);
}
// waar een hoekpunt staat: gewoon, of in hele centimeters in gehele getallen zoals de grond en de huizen (engine/wereld/grond.js)
const PLEK = {
    positionFloat32: (v, o) => [v.getFloat32(o, true), v.getFloat32(o + 4, true), v.getFloat32(o + 8, true)],
    aPUint32: (v, o) => [v.getInt16(o, true) / 100, v.getInt16(o + 4, true) / 100, -v.getInt16(o + 2, true) / 100],
  },
  plekVan = d => d.A.find(a => a.rij && !a.stuk && PLEK[a.naam + a.soort]);
/**
 * Knipt een groot ding in stukken van één vak, naar het midden van elke driehoek. Wat ver weg ligt hoeft dan niet geladen of getekend te worden.
 * De volgorde binnen een stuk blijft, dus de maten (tot) kloppen nog.
 */
function knip(d) {
  const a = plekVan(d),
    b = haal('rij', a.rij),
    v = new DataView(b.buffer, b.byteOffset, b.byteLength),
    lees = PLEK[a.naam + a.soort],
    ix = nummersVan(d) || Uint32Array.from({ length: d.n }, (_, i) => i + d.van),
    M = d.M,
    K = new Map();
  for (let i = 0; i + 2 < ix.length; i += 3) {
    let x = 0,
      z = 0;
    const P = [];
    for (let q = 0; q < 3; q++) {
      const o = ix[i + q] * a.stap + a.van,
        [X, Y, Z] = lees(v, o);
      P.push([X, Y, Z]);
      x += (M[0] * X + M[4] * Y + M[8] * Z + M[12]) / 3;
      z += (M[2] * X + M[6] * Y + M[10] * Z + M[14]) / 3;
    }
    const k = `${Math.floor(x / CEL)}_${Math.floor(-z / CEL)}`;
    let s = K.get(k);
    if (!s) K.set(k, (s = { L: [], tot: d.tot && Array(12).fill(0), a: [1e9, 1e9, 1e9], b: [-1e9, -1e9, -1e9] }));
    s.L.push(ix[i], ix[i + 1], ix[i + 2]);
    if (s.tot) for (let c = 0; c < 12; c++) if (i < d.tot[c]) s.tot[c] += 3;
    for (const p of P) for (let c = 0; c < 3; c++) (s.a[c] = Math.min(s.a[c], p[c])), (s.b[c] = Math.max(s.b[c], p[c]));
  }
  return [...K].map(([k, s]) => {
    const m = s.a.map((q, i) => (q + s.b[i]) / 2);
    return [k, { ...d, stuk: Uint32Array.from(s.L), van: 0, n: s.L.length, tot: s.tot, bol: [...m, Math.hypot(...s.b.map((q, i) => q - m[i]))] }];
  });
}
function vorm(w, d) {
  let ix = nummersVan(d);
  // gegevens die in dezelfde rij zitten blijven bij elkaar
  const S = new Map();
  for (const a of d.A) {
    if (!a.rij) continue;
    const k = `${a.rij}|${a.stap}|${a.stuk}`;
    if (!S.has(k)) S.set(k, { a, L: [] });
    S.get(k).L.push(a);
  }
  let n = 0,
    oud = null;
  if (ix) {
    const naar = new Map();
    oud = [];
    ix = Uint32Array.from(ix, i => {
      let q = naar.get(i);
      if (q === undefined) (naar.set(i, (q = oud.length)), oud.push(i));
      return q;
    });
    n = oud.length;
  } else {
    oud = Array.from({ length: d.n }, (_, i) => i + d.van);
    n = d.n;
  }
  w.u32(n).u32(d.n).u32(d.stuks).u32(d.lijn).u32(ix ? (n > 65535 ? 4 : 2) : 0);
  w.u32(S.size);
  for (const { a, L } of S.values()) {
    const b = haal('rij', a.rij),
      st = a.stap,
      keer = a.stuk ? d.stuks : n,
      u = Buffer.alloc(keer * st);
    for (let i = 0; i < keer; i++) b.copy(u, i * st, (a.stuk ? i : oud[i]) * st, (a.stuk ? i : oud[i]) * st + st);
    if (a.soort === 'Float32') {
      const f = new Float32Array(u.buffer, u.byteOffset, u.length / 4),
        r = (L.length === 1 && RONDE[a.naam]) || 4096;
      for (let i = 0; i < f.length; i++) f[i] = Math.round(f[i] * r) / r;
    }
    w.u32(a.stuk).u32(L.length);
    for (const q of L) w.u32(q.plek).u32(SOORT[q.soort]).u32(q.n).u32(q.norm).u32(q.heel).u32(q.van);
    w.rij(u, st);
  }
  if (ix) w.rij(n > 65535 ? ix : Uint16Array.from(ix), n > 65535 ? 4 : 2);
}
function schrijfDing(w, d) {
  w.u32(stofVan(d)).f32(...d.M, ...(d.bol || [0, 0, 0, 1e6]), d.R ?? 1e6, d.hoog);
  w.i32(d.knip, d.tegel ? d.tegel[0] : 1e6, d.tegel ? d.tegel[1] : 0);
  w.u32(...(d.tot || Array(12).fill(d.n)));
  vorm(w, d);
}

// ---- de opname lezen
const ver = new Map();
let plekken = 0;
for (const p of regels('plekken.jsonl')) {
  plekken++;
  for (const [id, a] of p.zien) ver.set(id, Math.max(ver.get(id) || 0, a));
}
const D = new Map();
for (const q of alle('ding')) {
  if (!ver.has(q.id)) continue;
  const d = JSON.parse(haal('ding', q.id)),
    k = `${d.sleutel}|${d.M.map(v => v.toFixed(2))}|${d.bol?.map(v => v.toFixed(1))}`,
    o = D.get(k);
  d.R = ver.get(q.id) < 150 ? ver.get(q.id) + 15 : 1e6;
  if (typeof d.tegel === 'number') d.tegel = [d.tegel, 0];
  if (o) o.R = Math.max(o.R, d.R);
  else D.set(k, d);
}
const vast = [],
  vakken = new Map();
for (const d of D.values()) {
  const b = d.bol || [0, 0, 0, 1e6],
    M = d.M,
    x = M[0] * b[0] + M[4] * b[1] + M[8] * b[2] + M[12],
    z = M[2] * b[0] + M[6] * b[1] + M[10] * b[2] + M[14];
  const straal = b[3] * Math.hypot(M[0], M[1], M[2]),
    zet = (k, q) => (vakken.has(k) || vakken.set(k, []), vakken.get(k).push(q));
  if (VER.test(d.sleutel)) vast.push(d);
  else if (straal > 75 && !d.stuks && !d.lijn && plekVan(d)) for (const [k, q] of knip(d)) zet(k, q);
  else if (straal > 150) vast.push(d);
  else zet(`${Math.floor(x / CEL)}_${Math.floor(-z / CEL)}`, d);
}
const maat = [];
for (const [k, L] of [['vast', vast], ...vakken]) {
  const w = new Schrijf();
  w.u32(L.length);
  for (const d of L) schrijfDing(w, d);
  maat.push([bewaar(k === 'vast' ? 'vast.bin' : `vak/${k}.bin`, w), k, L.length]);
  await rust(6);
}
// ---- de grond per tegel
for (const { id } of alle('hoogte')) {
  const w = new Schrijf(),
    leeg = Buffer.alloc(0);
  for (const [s, st] of [['hoogte', 2], ['dek', 2], ['klas', 1], ['top', 1], ['muur', 4]]) {
    const b = haal(s, id) || leeg;
    w.u32(b.length);
    if (b.length) w.rij(b, st);
  }
  bewaar(`grond/${id}.bin`, w);
  await rust(6);
}
// ---- lucht, voertuigen en mensen: per model een bestand, want de meeste zijn niet tegelijk nodig
const LU = LOS && JSON.parse(fs.readFileSync(path.join(LOS, 'los.json'), 'utf8'));
if (LU) {
  const w = new Schrijf(),
    plek = (d, n) => d.A.find(a => a.naam === n)?.plek ?? 99,
    laag = (u, d, P) => {
      u.u32(stofVan(d), ...P.map(n => plek(d, n)));
      vorm(u, { ...d, stuks: 0 });
    };
  const L = [];
  for (const [s, soort] of [['vrij0', 0], ['vrij43', 1], ['vrij59', 2]]) {
    const d = LU.lucht.find(q => q.sleutel === s);
    if (d) L.push([soort, d]);
  }
  w.u32(L.length);
  for (const [soort, d] of L) {
    if (soort === 2) d.A = d.A.filter(a => !a.stuk || (delete a.rij, true));
    w.u32(soort, plek(d, 'aC'), plek(d, 'aD'));
    schrijfDing(w, d);
  }
  w.u32(LU.wagens.length);
  LU.wagens.forEach((q, i) => {
    const u = new Schrijf();
    w.tekst(q.n).tekst(q.soort).u32(q.sport, q.groot);
    w.f32(q.deel, q.L, q.B, q.H, q.wr, q.voor, q.achter, q.w, ...q.oog.slice(0, 3));
    for (const k of q.K) {
      u.u32(k.L.length);
      for (const l of k.L) laag(u.u32(+l.glas), l.d, ['iM0', 'iKl', 'iS', 'iD']);
    }
    bewaar(`wagen/${i}.bin`, u);
  });
  const H = Object.keys(LU.mensen.uit[0].van);
  w.u32(H.length);
  w.u32(LU.mensen.uit.length);
  LU.mensen.uit.forEach((f, i) => {
    const u = new Schrijf();
    w.tekst(f.n).tekst(f.rol).u32(f.vrouw, f.kind, f.jas, f.broek).f32(f.kans);
    for (const h of H) w.u32(f.van[h]).f32(f.pas[h]);
    for (const q of LU.wagens) w.i32(f.stuur[q.n] ?? -1);
    for (const d of f.L) laag(u, { ...d, p: { ...d.p, tB: 'houding' } }, ['iM0', 'iR', 'iT']);
    bewaar(`mens/${i}.bin`, u);
  });
  bewaar('leven.bin', w);
}
// ---- wat overal nodig is
{
  const w = new Schrijf(),
    dag = JSON.parse(fs.readFileSync(path.join(DAG || IN, 'dag.json'), 'utf8')),
    net = JSON.parse(fs.readFileSync(path.join(IN, 'net.json'), 'utf8')),
    M = alle('veel').map(q => ({ ...q.kop, F: haal('veel', q.id) })),
    P = Object.entries(dag.p).filter(q => q[1]).map(([n, id]) => [n, plaatNr(id, id)]);
  for (const m of M) m.stof = stofVan(m.d);
  rijbanen(net, grondsoort(UIT));
  // trams en karts komen er als laatste bij: dan houden alle andere stoffen en platen hun nummer
  if (RIJ)
    schrijfRij(RIJ, { bewaar, schrijfDing, laag: (u, d, P) => (u.u32(stofVan(d), ...P.map(n => d.A.find(a => a.naam === n)?.plek ?? 99)), vorm(u, { ...d, stuks: 0 })) });
  w.tekst(O.naam || path.basename(UIT));
  w.f32(net.geb.x, net.geb.z, net.geb.w, net.geb.h);
  const T = [...new Set([...vakken.keys()].map(k => k.split('_').map(v => Math.floor(v / 2)).join('_')))].map(k => k.split('_').map(Number));
  w.i32(Math.floor(net.geb.x / 250), Math.floor(-(net.geb.z + net.geb.h) / 250), Math.round(net.geb.w / 250), Math.round(net.geb.h / 250));
  w.u32(T.length);
  for (const t of T) w.i32(...t);
  w.u32(vakken.size);
  for (const k of vakken.keys()) w.i32(...k.split('_').map(Number));
  const U = Object.entries(dag.w);
  w.u32(U.length);
  for (const [n, v] of U) w.tekst(n).u32(v.length).f32(...v);
  w.u32(P.length);
  for (const [n, nr] of P) w.tekst(n).u32(nr);
  const G = progNr.rij().map(id => JSON.parse(haal('programma', id)));
  w.u32(G.length);
  for (const g of G) {
    w.tekst(g.sleutel.split('|')[0]).tekst(g.vs).tekst(g.fs).u32(g.A.length);
    for (const [n, plek] of g.A) w.tekst(n).u32(plek);
    w.u32(g.U.length);
    for (const [n, s] of g.U) w.tekst(n).u32(/SAMPLER/.test(s) ? (/CUBE/.test(s) ? 3 : /ARRAY/.test(s) ? 2 : 1) : 0);
  }
  const S = stofNr.rij();
  w.u32(S.length);
  for (const s of S) {
    w.u32(s.prog, s.kant, s.meng, s.diep, s.schrijf).i32(s.orde).f32(...(s.off || [0, 0]));
    const W = Object.entries(s.w).filter(q => q[1]?.length);
    w.u32(W.length);
    for (const [n, v] of W) w.tekst(n).u32(v.length).f32(...v);
    w.u32(s.p.length);
    for (const [n, nr] of s.p) w.tekst(n).i32(nr);
  }
  w.u32(M.length);
  for (const m of M) {
    const plek = n => m.d.A.find(a => a.naam === n)?.plek ?? 99,
      s = m.d.sleutel,
      boom = /^(bark|leaf)/.test(s);
    // bomen heten naar de afstand waarop de platte boom het overneemt; een struik of haag eerder
    w.u32(m.stof, plek('iM0'), plek('iKl'), boom ? (/#1[24]$/.test(s) ? 2 : 1) : 0).f32(m.R, ...(m.d.bol || [0, 0, 0, 1]));
    w.u32(...(m.d.tot || Array(12).fill(m.d.n)));
    vorm(w, { ...m.d, stuks: 0 });
    const f = new Float32Array(m.F.buffer.slice(m.F.byteOffset, m.F.byteOffset + m.F.length));
    for (let i = 0; i < f.length; i++) f[i] = Math.round(f[i] * 1024) / 1024;
    w.u32(m.n).rij(f, 76);
  }
  // wegen: soort, richting en de punten
  const KS = [...new Set(net.E.map(e => String(e.k)))].sort();
  w.u32(KS.length);
  for (const k of KS) w.tekst(k);
  w.u32(net.E.length);
  for (const e of net.E) {
    w.u32(e.a, e.b, KS.indexOf(String(e.k))).i32(+e.o || 0).u32(e.p.length);
    for (const p of e.p) w.f32(p[0], p[1], p[2], p[3] || 0);
  }
  // waar je begint: te voet en in de auto
  const S0 = O.stad ? leesStadUitMap(path.join(STEDEN, O.stad)) : {},
    sw = S0.startWeg || S0.start || [0, 0];
  w.f32(...(S0.start || sw).slice(0, 2), ...sw.slice(0, 2));
  maat.push([bewaar('basis.bin', w), 'basis', S.length]);
}
const platen = [];
for (const [nr, id] of plaatNr.rij().entries()) {
  platen.push([schrijfPlaat(id, nr)]);
  await rust(6);
}
await rust(0);
// de kaart, de straten en waar de spellen beginnen
if (O.stad) console.log(schrijfSpel(UIT, JSON.parse(fs.readFileSync(path.join(IN, 'net.json'), 'utf8')), O.stad, borden(RIJ)));
maat.sort((a, b) => b[0].n - a[0].n);
console.log(`${plekken} plekken, ${D.size} dingen, ${vakken.size} vakken, ${platen.length} platen, ${progNr.rij().length} programma's, ${stofNr.rij().length} stoffen, samen ${(tot / 1e6).toFixed(1)} MB (platen ${(platen.reduce((a, p) => a + p[0].n, 0) / 1e6).toFixed(1)})`);
console.log(maat.slice(0, 8).map(q => `${q[1]} ${(q[0].n / 1e6).toFixed(2)} MB (${q[2]})`).join(', '));
