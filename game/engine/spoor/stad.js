// Het station in de stad: perrons waar je op kunt lopen, kappen, lampen, vertrekborden en een zuil met de naam en een klok aan de straatkant.
// Het spoor, de treinen, de naamborden en de overwegen staan er al (ov/trein.js); dit bouwt eromheen wat er nog mist, op de echte plek.
import * as T from 'three';
import { G, ground, overdekt, cls } from '../kern/core.js';
import { haak } from '../kern/haken.js';
import { STAD } from '../kern/stad.js';
import { GB, propMat } from '../bouw/geo.js';
import { nearest, CARS } from '../wereld/net.js';
import { pl, place } from '../speler/player.js';
import { treinen, zetRooster, PERRONHOOG } from '../ov/trein.js';
import { tekenvel } from '../ov/meters.js';
import { laadSpoorkaart } from './kaart.js';
import { klok } from './rit.js';
import { roosterVan } from './rooster.js';
import { spoornummer, stationsoort } from './stationsoort.js';
import { t as tekst } from '../taal/index.js';

/** hoogte van het perron boven de spoorstaven: de bankjes en naamborden van ov/trein.js staan hierop */
const HOOG = PERRONHOOG,
  STAP = 4,
  HELLING = 9;
const TEGEL = [0.3, 0.295, 0.285],
  RAND = [0.5, 0.5, 0.48],
  STAAL = [0.13, 0.17, 0.18];
let kaart = null;
/** de stations van deze stad: { i, n, plekken: [{ x, y, z, h, spoor, s }], vel } */
export const stations = [];

/** een spoor uit world.json als punten met de afgelegde weg erbij */
function baan(r) {
  const P = [];
  let s = 0;
  for (let i = 0; i < r.length; i += 3) {
    const q = { x: r[i], y: r[i + 2], z: -r[i + 1] },
      o = P.at(-1);
    if (o) s += Math.hypot(q.x - o.x, q.z - o.z);
    q.s = s;
    P.push(q);
  }
  let j = 0;
  /** punt op s meter, v meter naar rechts */
  return (s, v = 0, y = 0) => {
    if (P[j].s > s) j = 0;
    while (j < P.length - 2 && P[j + 1].s < s) j++;
    const a = P[j],
      b = P[j + 1],
      l = b.s - a.s || 1,
      t = (s - a.s) / l,
      dx = (b.x - a.x) / l,
      dz = (b.z - a.z) / l;
    return {
      x: a.x + (b.x - a.x) * t - dz * v,
      y: a.y + (b.y - a.y) * t + y,
      z: a.z + (b.z - a.z) * t + dx * v,
      dx,
      dz,
    };
  };
}
const vier = (b, a, c, d, e, n) => {
  const o = b.p.length / 3;
  for (const q of [a, c, d, e]) {
    b.p.push(q.x, q.y, q.z);
    b.n.push(...n);
    b.c.push(...b.cc);
    b.r.push(...b.rm);
    b.a.push(b.part);
  }
  /* de goede kant boven, welke kant het perron ook ligt */ const ux = c.x - a.x,
    uy = c.y - a.y,
    uz = c.z - a.z,
    vx = e.x - a.x,
    vy = e.y - a.y,
    vz = e.z - a.z,
    k = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2];
  b.i.push(...(k > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map(i => i + o));
};
/** de vloer van één perronrand, met een helling aan beide einden; w0 tot w1 vanaf het spoor aan kant k */
function vloer(b, op, a, e, k, w0, w1) {
  const plat = (s0, s1, h0, h1) => {
      const m = op((s0 + s1) / 2, (k * (w0 + w1)) / 2, HOOG),
        l = (s1 - s0) / 2 + 0.12,
        w = (w1 - w0) / 2 + 0.05,
        p = { x: m.x, z: m.z, c: m.dx, s: m.dz, l, w, h: m.y + h0, r2: l * l + w * w };
      if (h1 !== h0) p.sl = h1 - h0;
      G.plats.push(p);
    },
    stuk = (s0, s1, h0, h1) => {
      const P = (s, v, h) => op(s, k * v, HOOG + h),
        A = op(s0),
        n = [A.dz * k, 0, -A.dx * k];
      b.col(TEGEL).mat(0.85);
      vier(b, P(s0, w0 + 0.14, h0), P(s1, w0 + 0.14, h1), P(s1, w1, h1), P(s0, w1, h0), [0, 1, 0]);
      b.col(RAND).mat(0.7);
      vier(b, P(s0, w0, h0), P(s1, w0, h1), P(s1, w0 + 0.14, h1), P(s0, w0 + 0.14, h0), [0, 1, 0]);
      vier(b, P(s0, w0, h0), P(s1, w0, h1), P(s1, w0, -1.1), P(s0, w0, -1.1), n);
      b.col([0.4, 0.4, 0.38]);
      vier(b, P(s0, w1, h0), P(s1, w1, h1), P(s1, w1, -1.3), P(s0, w1, -1.3), n.map(v => -v)); // prettier-ignore
      if (h0 === h1) {
        b.col([0.7, 0.7, 0.67]);
        for (const [u, d] of [[0.75, 0.08], [0.95, 0.08], [1.15, 0.08]]) // prettier-ignore
          vier(b, P(s0, w0 + u, 0.006), P(s1, w0 + u, 0.006), P(s1, w0 + u + d, 0.006), P(s0, w0 + u + d, 0.006), [0, 1, 0]); // prettier-ignore
      }
    };
  const n = Math.max(1, Math.round((e - a) / STAP));
  for (let i = 0; i < n; i++) {
    const s0 = a + ((e - a) * i) / n,
      s1 = a + ((e - a) * (i + 1)) / n;
    stuk(s0, s1, 0, 0);
    plat(s0, s1, 0, 0);
  }
  const laag = -HOOG - 0.1;
  stuk(a - HELLING, a, laag, 0);
  plat(a - HELLING, a, laag, 0);
  stuk(e, e + HELLING, 0, laag);
  plat(e, e + HELLING, 0, laag);
}
/** een trapje van de straat naar het perron, op s meter langs het spoor: vijf treden van drie meter breed met een leuning */
function trapje(b, op, s, k, w1) {
  const D = 1.7,
    m = op(s, k * (w1 + D / 2)),
    v = op(s, k * (w1 + D + 0.4)),
    g = ground(v.x, v.z).h,
    hg = m.y + HOOG - g;
  /* niet in het water, in een gebouw of naar een plek die veel lager ligt */
  if (hg < 0.3 || hg > 1.5 || cls(v.x, v.z) === 17 || cls(v.x, v.z) === 18 || overdekt(v.x, v.z, v.y + 1)) return false;
  /* de as van dit vlak loopt van de straat naar het perron toe */
  G.plats.push({
    x: m.x,
    z: m.z,
    c: m.dz * k,
    s: -m.dx * k,
    l: D / 2 + 0.05,
    w: 1.5,
    h: g,
    sl: hg,
    r2: (D / 2 + 1.6) ** 2,
  });
  const h = Math.atan2(-m.dz, m.dx),
    n = 5;
  b.col([0.44, 0.44, 0.42]).mat(0.8);
  for (let i = 0; i < n; i++) {
    const q = op(s, k * (w1 + ((n - 1 - i + 0.5) * D) / n)),
      y = (hg * (i + 1)) / n;
    b.at(q.x, g + y / 2 - 0.15, q.z, 0, h, 0).box(3, y + 0.3, D / n + 0.01);
  }
  b.col(STAAL).mat(0.45, 0.5);
  for (const u of [-1.5, 1.5]) {
    const p = op(s + u, k * (w1 + 0.05)),
      q = op(s + u, k * (w1 + D));
    b.at().bar(p.x, p.y + HOOG + 0.95, p.z, q.x, g + 1.05, q.z, 0.03);
    b.bar(p.x, p.y + HOOG, p.z, p.x, p.y + HOOG + 0.95, p.z, 0.03).bar(q.x, g, q.z, q.x, g + 1.05, q.z, 0.03);
  }
  return true;
}
/** kap met palen en lampen boven het midden van het perron */
function kap(b, licht, op, a, e, v, br) {
  const st = 8;
  for (let s = a; s < e - 1; s += st) {
    const A = op(s, v, HOOG),
      M = op(s + st / 2, v, HOOG);
    if (overdekt(M.x, M.z, M.y + 1)) continue; /* onder een gebouw of een viaduct is al een dak */
    const h = Math.atan2(-M.dz, M.dx);
    b.col(STAAL).mat(0.45, 0.5);
    b.at(A.x, A.y + 1.65, A.z, 0, h, 0).box(0.2, 3.3, 0.2);
    for (const k of [1, -1]) {
      const q = op(s, v + k * br * 0.36, HOOG + 3.42);
      b.at().bar(A.x, A.y + 2.6, A.z, q.x, q.y, q.z, 0.05);
      const d = op(s + st / 2, v + (k * br) / 4, HOOG + 3.52);
      b.col([0.42, 0.45, 0.45]).mat(0.5, 0.2);
      b.at(d.x, d.y, d.z, 0, h, 0).box(st + 0.06, 0.1, br / 2 + 0.06);
      b.col(STAAL).mat(0.45, 0.5);
      const r = op(s + st / 2, v + (k * br) / 2, HOOG + 3.6);
      b.at(r.x, r.y, r.z, 0, h, 0).box(st + 0.06, 0.26, 0.08);
    }
    licht.col([1, 0.92, 0.78]).mat(0.4, 0, 1);
    licht.at(M.x, M.y + 3.38, M.z, 0, h, 0).box(2.2, 0.06, 0.16);
  }
}
function lantaarn(b, licht, q) {
  const h = Math.atan2(-q.dz, q.dx);
  b.col(STAAL).mat(0.45, 0.5);
  b.at(q.x, q.y + 2.2, q.z).cyl(0.05, 0.07, 4.4, 8);
  licht.col([1, 0.92, 0.78]).mat(0.4, 0, 1);
  licht.at(q.x, q.y + 4.42, q.z, 0, h, 0).box(0.26, 0.08, 1.3);
}
/** vlak waarop het vertrekbord staat, aan twee kanten te lezen; (fx, fz) wijst langs het bord */
function schermvlak(P, x, y, z, fx, fz, b, hg) {
  for (const f of [1, -1]) {
    const o = P.v.length / 3,
      nx = -fz * f,
      nz = fx * f;
    for (const [p, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      // prettier-ignore
      P.v.push(x + fx * p * f * (b / 2) + nx * 0.07, y + (v * hg) / 2, z + fz * p * f * (b / 2) + nz * 0.07);
      P.u.push((p + 1) / 2, (v + 1) / 2);
    }
    P.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
}
/** de zuil aan de straatkant: naam, klok en het vertrekbord */
function zuil(b, S, x, z, fx, fz) {
  const y = ground(x, z).h,
    h = Math.atan2(-fz, fx),
    A = (lx, ly, lz) => b.at(x + fx * lx - fz * lz, y + ly, z + fz * lx + fx * lz, 0, h, 0);
  b.col(STAAL).mat(0.4, 0.4);
  for (const e of [-1.5, 1.5]) A(e, 2.35, 0).box(0.16, 4.7, 0.16);
  b.col([0.01, 0.04, 0.15]).mat(0.5);
  A(0, 4.25, 0).box(3.9, 0.86, 0.16);
  b.col([0.04, 0.05, 0.055]);
  A(0, 2.55, 0).box(2.75, 1.5, 0.12);
  // klok: een schijf aan twee kanten, de wijzers draaien mee
  b.col(STAAL);
  A(0, 5.35, 0).rbox(1.2, 1.2, 0.2, 0.1, 2);
  b.col([0.9, 0.9, 0.86]).mat(0.4, 0, 1);
  A(0, 5.35, 0).rbox(1.06, 1.06, 0.23, 0.08, 2);
  b.col([0.03, 0.03, 0.03]).mat(0.6);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    A(Math.sin(a) * 0.42, 5.35 + Math.cos(a) * 0.42, 0).box(0.05, 0.05, 0.25);
  }
  S.zuil = { x, y, z, fx, fz, h };
}
/** fietsen in rekken naast de zuil, waar geen straat of gebouw is */
function fietsen(b, S, n) {
  const { x, z, fx, fz } = S.zuil;
  for (let i = 0; i < n; i++) {
    const u = 4 + (i >> 1) * 0.6,
      k = i & 1 ? 1 : -1,
      px = x + fx * u * k,
      pz = z + fz * u * k,
      r = nearest(px, pz, CARS, 12);
    if ((i * 7) % 5 === 0 || (r && Math.hypot(r.x - px, r.z - pz) < 5) || overdekt(px, pz, ground(px, pz).h + 1))
      continue;
    const y = ground(px, pz).h,
      P = (d, h) => [px - fz * d, y + h, pz + fx * d];
    b.col([[0.04, 0.04, 0.045], [0.05, 0.08, 0.2], [0.22, 0.04, 0.03], [0.3, 0.3, 0.3]][(i * 5) & 3]).mat(0.5, 0.3); // prettier-ignore
    const a = Math.atan2(-fx, -fz);
    for (const d of [-0.52, 0.52]) b.at(...P(d, 0.34), 0, a, 0).tor(0.31, 0.025, 5, 14);
    b.at();
    for (const [d, h, e, j] of [[-0.52, 0.34, -0.2, 0.85], [-0.2, 0.85, 0.38, 0.82], [0.52, 0.34, 0.36, 1.05], [-0.1, 0.36, 0.38, 0.82], [-0.1, 0.36, -0.25, 0.98]]) b.bar(...P(d, h), ...P(e, j), 0.022); // prettier-ignore
    b.at(...P(-0.25, 1), 0, a, 0).box(0.26, 0.06, 0.12);
  }
}
/** alle spoornummers op één plaat; geeft de functie die een bord erbij zet */
function nummers(scene) {
  const v = tekenvel(1024, 256),
    P = { v: [], u: [], i: [] },
    vak = new Map();
  return {
    bord(q, nr) {
      if (!vak.has(nr)) {
        if (vak.size > 31) return;
        const i = vak.size,
          x = (i % 8) * 128,
          y = (i >> 3) * 64;
        vak.set(nr, [x, y]);
        v.vlak(x, y, 128, 64, '#0a2a63');
        v.tekst('spoor', x + 10, y + 26, 17, '#c9d9d6', 60);
        v.tekst(nr, x + 116, y + 50, 50, '#ffffff', 60, 'right');
      }
      const [x, y] = vak.get(nr),
        n = P.u.length;
      schermvlak(P, q.x, q.y + 2.75, q.z, -q.dz, q.dx, 1.1, 0.55);
      for (let i = n; i < P.u.length; i += 2) {
        P.u[i] = (x + 2 + P.u[i] * 124) / 1024;
        P.u[i + 1] = 1 - (y + 2 + (1 - P.u[i + 1]) * 60) / 256;
      }
    },
    klaar() {
      if (!P.v.length) return;
      v.map.needsUpdate = true;
      vorm(P, v.mat, scene);
    },
  };
}
function wijzers(S, scene) {
  const { x, y, z, h, fx, fz } = S.zuil;
  S.wijzer = [
    [0.27, 0.06],
    [0.42, 0.04],
  ].flatMap(([l, d]) =>
    [1, -1].map(k => {
      const b = new GB().col([0.02, 0.02, 0.02]).mat(0.5);
      b.at(0, l / 2 - 0.04, 0).box(d, l, 0.02);
      const m = new T.Mesh(b.build(), propMat());
      m.position.set(x - fz * 0.135 * k, y + 5.35, z + fx * 0.135 * k);
      m.rotation.order = 'YXZ';
      m.rotation.y = h + (k < 0 ? Math.PI : 0);
      scene.add(m);
      return { m, uur: l < 0.3 };
    })
  );
}
function teken(S) {
  const v = S.vel,
    m = G.hour * 60;
  v.vlak(0, 0, 768, 420, '#0a2a63');
  v.vlak(0, 0, 768, 74, '#f4f6f8');
  v.tekst('Vertrek', 24, 52, 40, '#0a2a63', 300);
  v.tekst(klok(m), 744, 52, 42, '#0a2a63', 200, 'right', true);
  const L = kaart.vertrekken(S.i, m, 7);
  if (!L.length) v.tekst('Voorlopig rijdt hier geen trein', 24, 130, 34, '#ffffff', 720);
  L.forEach((q, i) => {
    const y = 122 + i * 44;
    v.tekst(klok(q.m), 24, y, 32, '#ffffff', 110, 'left', true);
    v.tekst(kaart.stations[q.naar].n, 160, y, 32, '#ffffff', 380);
    v.tekst(q.d.soort === 'intercity' ? 'Intercity' : 'Sprinter', 744, y, 26, '#b9c9e4', 170, 'right');
  });
  v.map.needsUpdate = true;
}
function naambord(namen) {
  const n = namen.length,
    v = tekenvel(1024, 200 * n);
  namen.forEach((t, i) => {
    v.vlak(0, i * 200, 1024, 200, '#0a2a63');
    v.c.textBaseline = 'middle';
    v.tekst('Station', 512, i * 200 + 48, 48, '#c9d9d6', 900, 'center');
    v.tekst(t, 512, i * 200 + 128, 96, '#ffffff', 960, 'center');
    v.c.textBaseline = 'alphabetic';
  });
  return v;
}
const vorm = (P, mat, scene) => {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P.v, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(P.u, 2));
  g.setIndex(P.i);
  g.computeVertexNormals();
  scene.add(new T.Mesh(g, mat));
};

async function bouw(scene, W) {
  stations.length = 0;
  if (!STAD.rd || !W.treinen?.some(t => t.p?.length)) return;
  kaart = await laadSpoorkaart().catch(() => null);
  if (!kaart) return;
  const { x, z, w, h } = STAD.venster,
    L = kaart.stations.filter(s => {
      const a = s.x - STAD.rd[0],
        b = STAD.rd[1] - s.y;
      return a > x && a < x + w && b > z && b < z + h;
    });
  if (!L.length) return;
  const b = new GB(),
    licht = new GB(),
    SP = new Map(),
    kappen = [],
    NR = nummers(scene);
  for (const [ti, t] of W.treinen.entries()) {
    const op = baan(t.r);
    for (const [, a, e, k, w0, w1] of t.p) {
      const m = op((a + e) / 2, (k * (w0 + w1)) / 2),
        s = L.map(s => ({ s, d: Math.hypot(s.x - STAD.rd[0] - m.x, STAD.rd[1] - s.y - m.z) })).sort((p, q) => p.d - q.d)[0]; // prettier-ignore
      if (s.d > 600) continue;
      let S = stations.find(q => q.i === s.s.i);
      if (!S) stations.push((S = { i: s.s.i, n: s.s.n, plekken: [] }));
      /* ligt aan de andere kant van dit perron ook een spoor, dan bouwt elk de helft */
      const over = W.treinen.some((o, oi) => {
        if (oi === ti) return false;
        const p = op((a + e) / 2, k * (w1 + 1.72));
        for (let i = 0; i < o.r.length; i += 3) if (Math.hypot(o.r[i] - p.x, -o.r[i + 1] - p.z) < 3.4) return true;
        return false;
      });
      const dicht = [...S.plekken].some(q => Math.hypot(q.mx - m.x, q.mz - m.z) < 2.5 && q.zelfde === k + ':' + ti);
      if (dicht) continue;
      vloer(b, op, a, e, k, w0, over ? (w0 + w1) / 2 + 0.05 : w1);
      if (!over) for (const u of [0.5, 0.18, 0.82]) trapje(b, op, a + (e - a) * u, k, w1);
      const c = op((a + e) / 2, k * (w0 + 1.5), HOOG);
      S.plekken.push({ x: c.x, y: c.y, z: c.z, h: Math.atan2(-c.dz, c.dx), mx: m.x, mz: m.z, over, k, w0, w1, a, e, op, ti, breed: w1 - w0, zelfde: k + ':' + ti }); // prettier-ignore
      const nr = spoornummer(kaart, s.s.i, STAD.rd[0] + c.x, STAD.rd[1] - c.z),
        nq = op((a + e) / 2 - 11, k * (w0 + 1.3), HOOG);
      if (nr) {
        NR.bord(nq, nr);
        b.col(STAAL).mat(0.4, 0.4);
        const rz = Math.atan2(-nq.dz, nq.dx);
        b.at(nq.x, nq.y + 2.75, nq.z, 0, rz, 0).box(0.12, 0.62, 1.18);
        b.at(nq.x, nq.y + 3.25, nq.z).box(0.05, 0.5, 0.05);
      }
      if (kappen.some(q => Math.hypot(q.x - m.x, q.z - m.z) < 5)) continue;
      kappen.push(m);
      const br = Math.min(6.5, (w1 - w0) * 0.86),
        v = k * (over ? (w0 + w1) / 2 : Math.max(w0 + br / 2 + 0.2, (w0 + w1) / 2)),
        l = Math.max(12, Math.min((e - a) * 0.42, stationsoort(kaart, s.s.i).dak));
      kap(b, licht, op, (a + e) / 2 - l, (a + e) / 2 + l, v, br);
      for (let u = a + 10; u < e - 6; u += 26)
        if (Math.abs(u - (a + e) / 2) > l + 4) lantaarn(b, licht, op(u, v, HOOG));
      // een vertrekbord onder de kap
      (SP.get(S) || SP.set(S, []).get(S)).push(op((a + e) / 2 + 9, v, HOOG));
    }
  }
  if (!stations.length) return;
  /* de treinen die je ziet zijn die van het bord */ const R = roosterVan(kaart, stations, W.treinen, STAD.rd);
  if (R) zetRooster(R);
  const namen = naambord(stations.map(s => s.n)),
    NP = { v: [], u: [], i: [] };
  stations.forEach((S, i) => {
    S.vel = tekenvel(768, 420);
    const P = { v: [], u: [], i: [] };
    for (const q of SP.get(S) || []) {
      b.col(STAAL).mat(0.4, 0.4);
      b.at(q.x, q.y + 2.62, q.z, 0, Math.atan2(-q.dx, -q.dz), 0).box(2.1, 1.16, 0.12);
      for (const e of [-0.8, 0.8]) b.at(q.x - q.dz * e, q.y + 3.3, q.z + q.dx * e).cyl(0.02, 0.02, 0.4, 6);
      schermvlak(P, q.x, q.y + 2.62, q.z, -q.dz, q.dx, 2.0, 1.09);
    }
    // ---- de zuil: aan de kant waar de straat het dichtst bij is
    const best = S.plekken
      .filter(p => !p.over)
      .map(p => {
        const o = p.op((p.a + p.e) / 2, p.k * (p.w1 + 5)),
          r = nearest(o.x, o.z, CARS, 160);
        return { p, o, d: r ? Math.hypot(r.x - o.x, r.z - o.z) : 999 };
      })
      .sort((p, q) => p.d - q.d)[0];
    if (best) {
      const { o } = best;
      zuil(b, S, o.x, o.z, o.dx, o.dz);
      schermvlak(P, o.x, S.zuil.y + 2.55, o.z, o.dx, o.dz, 2.6, 1.42);
      const n = NP.u.length;
      schermvlak(NP, o.x, S.zuil.y + 4.25, o.z, o.dx, o.dz, 3.7, 0.72);
      for (let k = n; k < NP.u.length; k += 2) {
        /* het vak van dit station op de gezamenlijke plaat */ const N = stations.length;
        NP.u[k + 1] = 1 - (i + 1 - NP.u[k + 1]) / N;
      }
      for (let k = n * 1.5; k < NP.v.length; k += 12)
        for (let j = 0; j < 4; j++) {
          const f = k === n * 1.5 ? 1 : -1; // een centimeter voor het bord uit
          NP.v[k + j * 3] += -o.dz * f * 0.02;
          NP.v[k + j * 3 + 2] += o.dx * f * 0.02;
        }
      wijzers(S, scene);
      fietsen(b, S, stationsoort(kaart, S.i).fietsen);
    }
    teken(S);
    vorm(P, S.vel.mat, scene);
  });
  NR.klaar();
  if (NP.v.length) vorm(NP, namen.mat, scene);
  for (const [g, s] of [
    [b, true],
    [licht, false],
  ]) {
    // prettier-ignore
    if (!g.p.length) continue;
    const m = new T.Mesh(g.build(), propMat());
    m.castShadow = s;
    m.receiveShadow = true;
    scene.add(m);
  }
}
let t = 0,
  min = -1;
function stap(dt) {
  if (!stations.length || (t -= dt) > 0) return;
  t = 0.5;
  const m = Math.floor(G.hour * 60);
  if (m === min) return;
  min = m;
  for (const S of stations) {
    if (S.wijzer)
      for (const { m: q, uur } of S.wijzer) q.rotation.z = -((uur ? G.hour / 12 : G.hour) % 1) * Math.PI * 2;
    const d = Math.min(...S.plekken.map(p => Math.hypot(p.x - pl.x, p.z - pl.z)));
    if (d < 260) teken(S);
    else min = -1;
  }
}
/** op welk perron sta je? { S, p } of null */
export function perronBij({ x, y, z }) {
  for (const S of stations)
    for (const p of S.plekken) {
      const c = (p.a + p.e) / 2,
        m = p.op(c),
        u = (x - m.x) * m.dx + (z - m.z) * m.dz;
      if (Math.abs(u) > (p.e - p.a) / 2 + 40) continue;
      /* een perron kan in een bocht liggen: zoek de plek op het spoor zelf */ let s = c + u;
      for (let i = 0; i < 3; i++) {
        const q = p.op(Math.max(p.a, Math.min(p.e, s)));
        s += (x - q.x) * q.dx + (z - q.z) * q.dz - (s - Math.max(p.a, Math.min(p.e, s)));
      }
      if (s < p.a || s > p.e) continue;
      const q = p.op(s),
        v = ((x - q.x) * -q.dz + (z - q.z) * q.dx) * p.k;
      if (v > p.w0 - 0.4 && v < p.w1 + 0.4 && Math.abs(y - q.y - HOOG) < 1) return { S, p, s };
    }
  return null;
}
/** plek op het perron van station i; met zet gaat de speler daar staan */
G.stationPlek = (i, zet) => {
  const p = stations.find(s => s.i === i)?.plekken[0];
  if (!p) return null;
  if (zet) {
    place(p.x, p.z, p.h);
    pl.y = p.y;
  }
  return p;
};
haak('bouw', bouw);
haak('stap', stap);
haak('ding', q => {
  if (!stations.length || q.mode !== 'walk' || !G.treinReis) return null;
  const o = perronBij(q);
  if (!o) return null;
  const er = treinen.some(t => t.i === o.p.ti && Math.abs(t.v) < 0.2 && t.s > o.s - 4 && t.s - t.lang < o.s + 4);
  return {
    t: 'ding',
    o: { go: () => G.treinReis(o.S.i) },
    txt: er ? tekst('rit.instappen') : tekst('rit.vanaf', { stad: o.S.n }),
  };
});
