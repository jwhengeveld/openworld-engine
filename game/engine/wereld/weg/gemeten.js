// De ingemeten snelweg (data/snelweg.json, gemaakt met tools/bronnen/snelweg_rws.py) in stukken knippen die getekend kunnen worden. Zonder beeld, dus los te proeven.

/** meters tussen twee punten van een streep of rail */
const STAP = 4,
  /** per streepsoort: breedte, meters streep en meters niets */ STREEP = [
    { breed: 0.2 },
    { breed: 0.12 },
    { breed: 0.15, aan: 3, uit: 9 },
    { breed: 0.45, aan: 1, uit: 3 },
    { breed: 0.15, aan: 0.3, uit: 2.7 },
    { breed: 0.45 },
    { breed: 0.5, tand: true },
  ];
/** rijtje [kop…, x, z, dx, dz, …] in centimeters -> punten [x, z] in meters */
export function punten(r, kop) {
  const L = [];
  let x = 0,
    z = 0;
  for (let i = kop; i < r.length; i += 2) {
    x += r[i];
    z += r[i + 1];
    L.push([x / 100, z / 100]);
  }
  return L;
}
/** punten om de stap meter langs de lijn, met de dwarsrichting (nx, nz) en de afstand s vanaf het begin */
export function verdeeld(L, stap = STAP) {
  const S = [0];
  for (let i = 1; i < L.length; i++) S.push(S[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]));
  const lang = S.at(-1);
  if (lang < 0.05) return [];
  const n = Math.max(1, Math.round(lang / stap)),
    U = [];
  for (let k = 0, i = 1; k <= n; k++) {
    const s = (lang * k) / n;
    while (i < L.length - 1 && S[i] < s) i++;
    const l = S[i] - S[i - 1] || 1,
      t = (s - S[i - 1]) / l,
      [ax, az] = L[i - 1],
      [bx, bz] = L[i];
    U.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t, s, nx: 0, nz: 0 });
  }
  U.forEach((q, i) => {
    const a = U[Math.max(0, i - 1)],
      b = U[Math.min(U.length - 1, i + 1)],
      l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    q.nx = -(b.z - a.z) / l;
    q.nz = (b.x - a.x) / l;
  });
  return U;
}
/** punt op s meter langs de verdeelde lijn U */
const opS = (U, s) => {
  const f = Math.max(0, Math.min(U.length - 1.0001, (s / U.at(-1).s) * (U.length - 1))),
    i = Math.floor(f),
    t = f - i,
    a = U[i],
    b = U[i + 1];
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, nx: a.nx, nz: a.nz, s };
};
/** knipt een lijn waar hij van vak wisselt; roept zet(vak, punten) aan. Aansluitende stukken delen een punt, en een los eind krijgt open: true */
export function perVak(U, vak, zet) {
  let nu = null,
    S = [];
  const klaar = () => S.length > 1 && zet(nu, S);
  U.forEach((q, i) => {
    const k = vak(q.x, q.z);
    if (nu !== null && k !== nu) {
      S.push({ ...q, door: true });
      klaar();
      S = [{ ...q, door: true }];
    } else S.push({ ...q, door: i > 0 && i < U.length - 1 });
    nu = k;
  });
  klaar();
}
/** een streep als stukken { breed, punten } per vak; U = de verdeelde lijn */
export function streep(r, vak, zet, U = verdeeld(punten(r, 2))) {
  const v = STREEP[r[0]] || STREEP[1];
  if (!U.length) return;
  if (!v.aan && !v.tand) return perVak(U, vak, (k, p) => zet(k, { breed: v.breed, niveau: r[1], punten: p }));
  const lang = U.at(-1).s,
    ronde = v.tand ? 0.75 : v.aan + v.uit;
  for (let s = 0; s < lang; s += ronde) {
    const a = opS(U, s),
      b = opS(U, Math.min(lang, s + (v.tand ? 0.5 : v.aan)));
    if (b.s - s > 0.15) zet(vak(a.x, a.z), { breed: v.breed, niveau: r[1], punten: [a, b], tand: v.tand });
  }
}
// ---- vlakken
/** het deel van de veelhoek P waar (x, z)·(ax, az) ≥ d */
function helft(P, ax, az, d) {
  const U = [];
  P.forEach((q, i) => {
    const v = P[(i || P.length) - 1],
      a = v[0] * ax + v[1] * az - d,
      b = q[0] * ax + q[1] * az - d;
    if (a >= 0 !== b >= 0) U.push([v[0] + ((q[0] - v[0]) * a) / (a - b), v[1] + ((q[1] - v[1]) * a) / (a - b)]);
    if (b >= 0) U.push(q);
  });
  return U;
}
/** schuine banen over een verdrijvingsvlak: elke `ronde` meter een baan van `breed` meter */
export function banen(P, breed = 0.6, ronde = 2.4) {
  let l = 0,
    hx = 1,
    hz = 0;
  P.forEach((q, i) => {
    const v = P[(i || P.length) - 1],
      d = Math.hypot(q[0] - v[0], q[1] - v[1]);
    if (d > l) [l, hx, hz] = [d, (q[0] - v[0]) / d, (q[1] - v[1]) / d];
  });
  const ax = (hx - hz) * Math.SQRT1_2,
    az = (hx + hz) * Math.SQRT1_2,
    D = P.map(q => q[0] * ax + q[1] * az),
    U = [];
  for (let d = Math.min(...D) + ronde / 2; d < Math.max(...D); d += ronde) {
    const b = helft(helft(P, ax, az, d), -ax, -az, -(d + breed));
    if (b.length > 2) U.push(b);
  }
  return U;
}
/** pijl op de weg: soort = som van 1 rechtdoor, 2 rechtsaf, 4 linksaf; graden tegen de klok in vanaf het oosten. Geeft veelhoeken [x, z] */
export function pijl([soort, , cx, cz, graden], lang = 7.5) {
  const a = (graden * Math.PI) / 180,
    dx = Math.cos(a),
    dz = -Math.sin(a),
    U = [],
    vorm = L => U.push(L.map(([u, v]) => [cx / 100 + dx * v - dz * u, cz / 100 + dz * v + dx * u]));
  const h = lang / 2,
    kop = soort & 1 ? h - 2.4 : h - 2.2;
  vorm([[-0.075, -h], [0.075, -h], [0.075, kop], [-0.075, kop]]); // prettier-ignore
  if (soort & 1) vorm([[-0.38, kop], [0.38, kop], [0, h]]); // prettier-ignore
  for (const [b, k] of [
    [2, 1],
    [4, -1],
  ])
    if (soort & b) {
      const y = soort & 1 ? -0.6 : kop;
      vorm([[-0.075 * k, y - 0.5], [-0.075 * k, y], [0.55 * k, y + 1.1], [0.55 * k, y + 0.55]]); // prettier-ignore
      vorm([[0.5 * k, y - 0.15], [0.5 * k, y + 1.75], [1.05 * k, y + 1.35]]); // prettier-ignore
    }
  return U;
}
/** het ingemeten portaal dat bij een matrixportaal hoort: begin en eind als meters opzij van (x, z) in richting (rx, rz), of null */
export function poortBij(L, x, z, rx, rz) {
  let best = null,
    bd = 9;
  for (const [half, niveau, ax, az, bx, bz] of L) {
    const l = Math.hypot(bx - ax, bz - az) || 1;
    if (Math.abs(((bx - ax) * rx + (bz - az) * rz) / l) < 0.9) continue;
    const u = (ax / 100 - x) * rx + (az / 100 - z) * rz,
      v = (bx / 100 - x) * rx + (bz / 100 - z) * rz,
      li = Math.min(u, v),
      re = Math.max(u, v),
      m = ((ax + bx) / 200 - x) * -rz + ((az + bz) / 200 - z) * rx,
      d = Math.abs(m) + Math.max(0, li, -re) * 4;
    if (d < bd) {
      bd = d;
      best = { li, re, vooruit: -m, half: !!half, niveau };
    }
  }
  return best;
}
/** de ingemeten matrixborden [niveau, x, z] op dit portaal: meters opzij van (x, z), van links naar rechts */
export const bordenBij = (L, x, z, rx, rz, li, re) =>
  L.map(([, a, b]) => [(a / 100 - x) * rx + (b / 100 - z) * rz, (a / 100 - x) * -rz + (b / 100 - z) * rx])
    .filter(([u, v]) => Math.abs(v) < 2.5 && u > li - 1 && u < re + 1)
    .map(q => q[0])
    .sort((a, b) => a - b)
    .filter((u, i, A) => !i || u - A[i - 1] > 1);
/** Loopt een lijn over het viaduct of eronderdoor? Per punt twee vloeren { t: grond, d: dek of null }; de lijn volgt steeds de vloer die het best aansluit op waar hij vandaan komt.
 *  Met `op` hoort de lijn op het dek, waar er een is. Ligt er nergens een stuk los van een dek, dan beslist `los`. Geeft de hoogte per punt */
export function volgHoogte(V, op, los = op) {
  const U = V.map(v => (op || v.d === null || Math.abs(v.d - v.t) < 0.6 ? (v.d ?? v.t) : null)),
    vul = (i, h) => (U[i] = Math.abs(V[i].d - h) < Math.abs(V[i].t - h) ? V[i].d : V[i].t);
  if (U.every(h => h === null)) return V.map(v => (los ? v.d : v.t));
  for (let i = 1; i < U.length; i++) if (U[i] === null && U[i - 1] !== null) vul(i, U[i - 1]);
  for (let i = U.length - 2; i >= 0; i--) if (U[i] === null) vul(i, U[i + 1]);
  return U;
}
// ---- rijbanen
/** de rijbanen uit het bestand: { soort, a, b, p } met p = [{ x, z, n, L }]: om de twintig meter een punt, en de rijstroken als meters rechts ervan */
export const rijbanen = B =>
  B.map(r => {
    const p = [];
    for (let i = 4, k = 0; k < r[3]; k++) {
      const n = r[i + 3];
      p.push({ x: r[i] / 100, z: r[i + 1] / 100, n: r[i + 2], L: r.slice(i + 4, i + 4 + n).map(q => q / 10) });
      i += 4 + n;
    }
    p.forEach((q, i) => {
      const v = p[Math.max(0, i - 1)],
        w = p[Math.min(p.length - 1, i + 1)],
        l = Math.hypot(w.x - v.x, w.z - v.z) || 1;
      q.dx = (w.x - v.x) / l;
      q.dz = (w.z - v.z) / l;
    });
    return { soort: r[0], a: r[1], b: r[2], p };
  });
/** waar rijstrook i van punt q ligt */
export const strookPunt = (q, i) => ({ x: q.x - q.dz * q.L[i], z: q.z + q.dx * q.L[i] });

/** Een rit over de rijbanen: volgt een rijstrook, kiest op een splitsing een kant die in het verlengde ligt, en is op te vragen per meter.
 *  uit = knoop -> rijbanen die daar beginnen. at(s) geeft plek en richting; ver geeft aan hoe ver hij vooruit bekend moet zijn */
export class Baanrit {
  constructor(uit, baan, k, i, loot = Math.random) {
    Object.assign(this, { uit, loot, p: [], s: 0, idx: 0, zij: 0, end: false });
    this.zet(baan, k, i, 0);
    this.extend();
    this.s = 0;
  }
  zet(b, k, i, s) {
    const q = b.p[k];
    this.p.push({ ...strookPunt(q, i), s, b, k, i, dx: q.dx, dz: q.dz });
  }
  /** welke rijstrook van punt q ligt het best in het verlengde van punt l: [afstand, nummer] */
  past(l, q) {
    const u = (q.x - l.x) * l.dx + (q.z - l.z) * l.dz;
    let best = [1e9, 0];
    q.L.forEach((_, i) => {
      const w = strookPunt(q, i),
        d = Math.abs((w.x - l.x) * -l.dz + (w.z - l.z) * l.dx - ((q.dx * -l.dz + q.dz * l.dx) * u) / 2);
      if (d < best[0]) best = [d, i];
    });
    return best;
  }
  volgende() {
    const l = this.p.at(-1);
    let b = l.b,
      k = l.k + 1;
    if (k >= b.p.length) {
      const K = (this.uit.get(b.b) || [])
        .filter(q => q.p.length > 1)
        .map(q => [q, ...this.past(l, q.p[1]), Math.abs(q.p[0].dx * l.dx + q.p[0].dz * l.dz)]);
      let goed = K.filter(q => q[1] < 2.4);
      if (!goed.length) goed = K.sort((a, c) => a[1] - c[1]).slice(0, 1).filter(q => q[1] < 9); // prettier-ignore
      if (!goed.length) return false;
      b = goed[Math.min(goed.length - 1, Math.floor(this.loot() * goed.length))][0];
      k = 1;
    }
    // schuift de strook hier opzij (een splitsing of een nieuwe strook), neem er dan een langer stuk voor
    const d = this.past(l, b.p[k])[0];
    if (d > 0.6) k = Math.min(b.p.length - 1, k + (d > 1.8 ? 3 : d > 1.1 ? 2 : 1));
    const q = b.p[k],
      i = this.past(l, q)[1],
      w = strookPunt(q, i);
    this.zet(b, k, i, l.s + Math.max(0.1, Math.hypot(w.x - l.x, w.z - l.z)));
    return true;
  }
  extend(ver = 160) {
    while (!this.end && this.p.at(-1).s < this.s + ver) if (!this.volgende()) this.end = true;
  }
  trim() {
    while (this.p.length > 4 && this.p[2].s < this.s - 25) this.p.shift();
  }
  /** naar de strook links (-1) of rechts (+1); false als die er niet is */
  wissel(d) {
    const j = this.p.findIndex(q => q.s > this.s + 1),
      q = this.p[j];
    if (j < 1 || !(q.i + d >= 0 && q.i + d < q.b.p[q.k].L.length)) return false;
    const v = this.p[j - 1],
      i0 = v.i + d,
      was = this.at(this.s);
    if (i0 >= 0 && i0 < v.b.p[v.k].L.length) Object.assign(v, strookPunt(v.b.p[v.k], i0), { i: i0 });
    this.p.length = j + 1;
    Object.assign(q, strookPunt(q.b.p[q.k], q.i + d), { i: q.i + d });
    this.end = false;
    this.extend();
    const nu = this.at(this.s);
    this.zij += (was.x - nu.x) * -nu.dz + (was.z - nu.z) * nu.dx;
    return true;
  }
  at(s, o = {}) {
    const P = this.p;
    let i = Math.max(0, Math.min(P.length - 2, this.idx));
    while (i > 0 && P[i].s > s) i--;
    while (i < P.length - 2 && P[i + 1].s < s) i++;
    this.idx = i;
    const a = P[i],
      b = P[Math.min(P.length - 1, i + 1)],
      l = b.s - a.s || 1,
      t = (s - a.s) / l,
      t2 = t * t,
      t3 = t2 * t,
      // vloeiend door de punten: de richting in elk punt is die van de weg
      h0 = 2 * t3 - 3 * t2 + 1,
      h1 = t3 - 2 * t2 + t,
      h2 = -2 * t3 + 3 * t2,
      h3 = t3 - t2,
      buiten = t < 0 || t > 1;
    o.x = buiten ? a.x + (b.x - a.x) * t : a.x * h0 + a.dx * l * h1 + b.x * h2 + b.dx * l * h3;
    o.z = buiten ? a.z + (b.z - a.z) * t : a.z * h0 + a.dz * l * h1 + b.z * h2 + b.dz * l * h3;
    o.dx = a.dx + (b.dx - a.dx) * Math.max(0, Math.min(1, t));
    o.dz = a.dz + (b.dz - a.dz) * Math.max(0, Math.min(1, t));
    o.x -= o.dz * this.zij;
    o.z += o.dx * this.zij;
    o.q = b;
    return o;
  }
}
