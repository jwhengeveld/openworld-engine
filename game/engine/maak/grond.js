// De grond: vlakken met een klasse (straat, stoep, gras, water) worden per tegel op een fijn raster gezet, daarna worden de grenzen weer opgezocht en op de echte lijnen van de kaart gelegd.
// Zo sluiten alle vlakken altijd op elkaar aan, ook waar de kaart gaten of dubbele stukken heeft. Per blok van 12,5 m, zodat de grond de hoogte volgt.
import { vul, dun, opp, doos, binnen, rechthoek, driehoeken, vulLeeg, glad, Raster, rang } from './meetkunde.js';
import { Net3 } from './pakker.js';
export const RIJ = new Set([1, 2, 3, 4, 7, 8, 9, 19, 26]),
  ZAK = new Float32Array(32);
for (const [c, o] of [
  [1, -0.1],
  [2, -0.1],
  [3, -0.07],
  [4, -0.07],
  [7, -0.08],
  [8, -0.08],
  [9, -0.03],
  [19, -0.05],
  [26, -0.1],
  [10, 0.02],
  [11, 0.03],
  [12, 0.03],
])
  ZAK[c] = o;
/** kleur per klasse als er geen luchtfoto is */ export const KLEUR = {
  1: [104, 104, 106],
  2: [142, 122, 110],
  3: [138, 92, 82],
  4: [146, 108, 94],
  5: [152, 150, 144],
  6: [122, 122, 122],
  7: [118, 116, 114],
  8: [128, 130, 104],
  9: [146, 140, 132],
  10: [96, 112, 70],
  11: [82, 98, 58],
  12: [66, 82, 48],
  13: [116, 120, 86],
  14: [158, 152, 144],
  15: [140, 138, 134],
  16: [188, 174, 142],
  17: [70, 88, 84],
  19: [120, 112, 104],
  20: [150, 148, 144],
  21: [150, 148, 144],
  22: [120, 96, 84],
  23: [92, 104, 66],
};
const kleur0 = k => KLEUR[k] || [128, 128, 128],
  CEL = 0.25,
  N = 1000,
  B = 50;

const naamVlak = v => v.id + '|' + v.k + '|' + v.n;
/** kleur (uit de luchtfoto, zonder schaduw en witte auto's) en richting van elk vlak */
export function kleurVlakken(K, r) {
  // een vlak dat over meer kaartbladen loopt komt in stukken binnen: het krijgt overal dezelfde kleur en richting
  const eerste = new Map();
  for (const v of K.vl) if (v.id) (eerste.get(naamVlak(v)) || eerste.set(naamVlak(v), []).get(naamVlak(v))).push(v);
  const zelfde = [...eerste.values()].filter(l => l.length > 1),
    volgt = new Set(zelfde.flatMap(l => l.slice(1))),
    ringen = new Map(zelfde.map(l => [l[0], l.flatMap(v => v.R)]));
  for (const v of K.vl) {
    if (volgt.has(v)) continue;
    const R = ringen.get(v) || v.R;
    v.d ??= doos(v.R);
    v.kl ??= kleur0(v.k);
    if (v.k === 17 || v.k === 18 || v.vast) {
      v.ho = 0;
      continue;
    }
    const q = rechthoek(v.R[0]);
    v.ho = q ? Math.round((((Math.atan2(q.u[1], q.u[0]) + Math.PI) % Math.PI) / Math.PI) * 127) : 0;
    if (!K.foto) continue;
    const L = [],
      [a, b, c, d] = R === v.R ? v.d : doos(R);
    for (let i = 0; i < 90 && L.length < 40; i++) {
      const x = a + r() * (c - a),
        y = b + r() * (d - b);
      if (binnen(R, x, y)) {
        const p = K.foto(x, y);
        if (p) L.push(p);
      }
    }
    if (L.length < 4) continue;
    L.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]);
    const M = L.slice((L.length * 0.4) | 0, Math.max((L.length * 0.88) | 0, ((L.length * 0.4) | 0) + 1));
    v.kl = [0, 1, 2].map(i => Math.round(M.reduce((s, p) => s + p[i], 0) / M.length));
  }
  for (const l of zelfde)
    for (const v of l.slice(1)) {
      v.d ??= doos(v.R);
      v.kl = l[0].kl;
      v.ho = l[0].ho;
    }
}

/** klassen op 0,5 m over het hele gebied: K.kl (maaiveld, met gebouwen als 18) en K.top (bruggen en viaducten) */
export function klassen(K) {
  const { V } = K,
    w = V.w * 2,
    h = V.h * 2;
  K.W2 = w;
  K.H2 = h;
  K.kl = new Uint8Array(w * h);
  K.top = new Uint8Array(w * h);
  K.vl.sort((a, b) => a.n - b.n);
  for (const v of K.vl) {
    v.d ??= doos(v.R);
    vul(v.n > 0 ? K.top : K.kl, w, h, V.x, -V.z, 0.5, v.R, v.k, v.d);
  }
  dicht(K.kl, w, h, 30, 10);
  K.op = (x, y) => {
    const c = ((x - V.x) * 2) | 0,
      r = ((-V.z - y) * 2) | 0;
    return x < V.x || y > -V.z || c >= w || r >= h ? 0 : K.kl[r * w + c];
  };
  K.opTop = (x, y) => {
    const c = ((x - V.x) * 2) | 0,
      r = ((-V.z - y) * 2) | 0;
    return x < V.x || y > -V.z || c >= w || r >= h ? 0 : K.top[r * w + c];
  };
}
/** kieren (0) krijgen wat ernaast ligt */
function dicht(A, w, h, n, rest) {
  let L = [];
  for (let i = 0; i < A.length; i++) if (!A[i]) L.push(i);
  for (let k = 0; k < n && L.length; k++) {
    const M = [],
      Z = [];
    for (const i of L) {
      const x = i % w,
        v = (x && A[i - 1]) || (x < w - 1 && A[i + 1]) || (i >= w && A[i - w]) || (i < A.length - w && A[i + w]);
      if (v && v !== 18 && v !== 17) Z.push(i, v);
      else M.push(i);
    }
    if (!Z.length) break;
    for (let j = 0; j < Z.length; j += 2) A[Z[j]] = Z[j + 1];
    L = M;
  }
  for (const i of L) A[i] = rest;
}

/** hoogtes op 1 m: K.land (zonder gebouwen, vloeiend), K.peil (waterspiegel, NaN op het droge), K.dek (bruggen, NaN ernaast) */
export function hoogtes(K, dtm, dsm, pad) {
  const { V } = K,
    w = V.w + 2 * pad,
    h = V.h + 2 * pad,
    x0 = V.x - pad,
    y1 = -V.z + pad,
    R = A => new Raster(A, w, h, x0, y1, 1),
    klas = (K_, i) => {
      const x = (i % w) - pad,
        y = ((i / w) | 0) - pad;
      return x < 0 || y < 0 || x >= V.w || y >= V.h ? 0 : K_[(y * 2 + 1) * K.W2 + x * 2 + 1];
    };
  const land = Float32Array.from(dtm),
    n = w * h,
    nat = new Uint8Array(n),
    dk = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const c = klas(K.kl, i);
    if (c === 17) nat[i] = 1;
    if (c === 17 || c === 18) land[i] = NaN;
    if (klas(K.top, i)) dk[i] = 1;
  }
  vulLeeg(land, w, h);
  K.land = R(glad(land, w, h, 1, 2));
  const L = K.land.A;
  // waterpeil: elk aaneengesloten water ligt vlak
  const peil = new Float32Array(n).fill(NaN);
  const C_ = plassen(nat, w, h);
  for (const C of C_) {
    const v = [],
      o = [];
    for (const i of C) {
      const z = dsm ? dsm[i] : NaN;
      if (z === z) v.push(z);
      for (const j of [i - 1, i + 1, i - w, i + w]) if (j >= 0 && j < n && !nat[j]) o.push(L[j]);
    }
    const p =
      v.length > 20
        ? Math.min(rang(v, 0.04), o.length ? rang(o, 0.1) - 0.15 : 1e9)
        : (o.length ? rang(o, 0.05) : L[C[0]]) - (dsm ? 0.3 : 0.7);
    for (const i of C) peil[i] = p;
  }
  naadPeil(K, C_, nat, dsm, L, peil, w, h, x0, y1);
  const P0 = peil.slice();
  K.peilen = P0;
  vulLeeg(peil, w, h);
  K.peil = R(peil);
  // brugdek: het oppervlaktemodel zonder auto's; onder boomkronen volgt een klein bruggetje de oevers
  const dek = new Float32Array(n).fill(NaN);
  let er = false;
  for (const C of plassen(dk, w, h)) {
    er = true;
    const v = [];
    if (dsm)
      for (const i of C) {
        const z = dsm[i] - L[i];
        if (z === z) v.push(z);
      }
    const p = [0.1, 0.25, 0.5, 0.75].map(q => rang(v, q)),
      hoog = (v.length > 12 && p[2] > 1.2 && p[3] - p[1] < 1.9) || (C.length > 400 && v.length > C.length * 0.5);
    if (hoog)
      for (const i of C) {
        const q = [];
        for (let a = -3; a < 4; a++)
          for (let b = -3; b < 4; b++) {
            const j = i + a * w + b;
            if (dk[j] && dsm[j] === dsm[j]) q.push(dsm[j]);
          }
        dek[i] = q.length ? rang(q, 0.25) : L[i] + p[2];
      }
    else {
      const o = new Map();
      for (const i of C)
        for (const j of [i - 2, i + 2, i - 2 * w, i + 2 * w]) if (j >= 0 && j < n && !dk[j] && !nat[j]) o.set(j, L[j]);
      const z = [...o.values()],
        m = z.length ? rang(z, 0.75) : L[C[0]];
      for (const i of C) dek[i] = m + 0.12;
    }
    // waar het dek op de gewone weg aansluit liggen ze even hoog
    for (const i of C) {
      let q = 0,
        k = 0;
      for (const j of [i - 1, i + 1, i - w, i + w])
        if (j >= 0 && j < n && !dk[j] && RIJ.has(klas(K.kl, j)) && Math.abs(L[j] - dek[i]) < 0.9) {
          q += L[j];
          k++;
        }
      if (k) {
        dek[i] = q / k;
        dk[i] = 2;
      }
    }
  }
  if (er) {
    const D = dek.slice();
    for (let i = 0; i < n; i++)
      if (dk[i] === 2)
        for (let a = -4; a < 5; a++)
          for (let b = -4; b < 5; b++) {
            const j = i + a * w + b;
            if (dk[j] === 1 && Math.abs(D[j] - D[i]) < 1) D[j] = NaN;
          }
    vulLeeg(D, w, h);
    K.dekVol = R(glad(D, w, h, 2, 2));
    for (let i = 0; i < n; i++) if (dk[i]) dek[i] = K.dekVol.A[i];
  }
  K.dek = er ? R(dek) : null;
  K.pad = pad;
}
/** Een stad wordt in vakken gemaakt, en elk vak meet zijn eigen waterpeil. Op de naad (K.naad: { x: [...], y: [...] }) meten beide buren daarom hetzelfde stukje water, en loopt het peil daar vloeiend naartoe */
function naadPeil(K, plas, nat, dsm, land, peil, w, h, x0, y1) {
  if (!K.naad || !(K.naad.x.length || K.naad.y.length)) return;
  const BIJ = 25,
    VER = 120,
    A = [];
  for (const staand of [true, false])
    for (const lijn of staand ? K.naad.x : K.naad.y) {
      const v = Math.round(staand ? lijn - x0 : y1 - lijn), // eerste vakje voorbij de naad
        n = staand ? h : w,
        at = (i, d) => (staand ? i * w + v + d : (v + d) * w + i);
      if (v < BIJ || v >= (staand ? w : h) - BIJ) continue;
      for (let i = 0; i < n; i++) {
        if (!nat[at(i, 0)] || !nat[at(i, -1)]) continue;
        let j = i;
        while (j + 1 < n && nat[at(j + 1, 0)] && nat[at(j + 1, -1)]) j++;
        const S = [],
          O = [];
        for (let q = i; q <= j; q++)
          for (let d = -BIJ; d < BIJ; d++) {
            const k = at(q, d);
            if (nat[k]) {
              if (dsm && dsm[k] === dsm[k]) S.push(dsm[k]);
            } else if (nat[at(q, d + 1)] || nat[at(q, d - 1)]) O.push(land[k]);
          }
        const e =
          S.length > 12
            ? Math.min(rang(S, 0.04), O.length ? rang(O, 0.1) - 0.15 : 1e9)
            : O.length
              ? rang(O, 0.05) - 0.3
              : NaN;
        if (e === e) A.push({ staand, v, i, j, e, k: at(i, 0) });
        i = j;
      }
    }
  if (!A.length) return;
  const bij = new Map(A.map(a => [a.k, a]));
  for (const C of plas) {
    const L = C.filter(i => bij.has(i)).map(i => bij.get(i));
    if (!L.length) continue;
    for (const i of C) {
      const c = i % w,
        r = (i / w) | 0;
      let t = 0,
        s = 0;
      for (const a of L) {
        const u = a.staand ? c + 0.5 - a.v : r + 0.5 - a.v,
          q = a.staand ? r : c,
          d = Math.hypot(u, Math.max(a.i - q, 0, q - a.j));
        if (d < VER) {
          const g = (1 - d / VER) ** 2 / (0.02 + (d / VER) ** 2);
          t += g;
          s += g * a.e;
        }
      }
      if (t) peil[i] = (peil[i] + s) / (1 + t);
    }
  }
}
function plassen(M, w, h) {
  const uit = [],
    Z = new Uint8Array(M.length);
  for (let s = 0; s < M.length; s++) {
    if (!M[s] || Z[s]) continue;
    const C = [s];
    Z[s] = 1;
    for (let k = 0; k < C.length; k++) {
      const i = C[k],
        x = i % w;
      if (x && M[i - 1] && !Z[i - 1]) Z[C[C.push(i - 1) - 1]] = 1;
      if (x < w - 1 && M[i + 1] && !Z[i + 1]) Z[C[C.push(i + 1) - 1]] = 1;
      if (i >= w && M[i - w] && !Z[i - w]) Z[C[C.push(i - w) - 1]] = 1;
      if (i < M.length - w && M[i + w] && !Z[i + w]) Z[C[C.push(i + w) - 1]] = 1;
    }
    uit.push(C);
  }
  return uit;
}

/** één tegel: grond, water en brugdek als driehoeken; leuningen komen in K.hek */
export function grondTegel(K, ix, iy) {
  const X0 = ix * 250,
    Y1 = (iy + 1) * 250,
    ox = X0 + 125,
    oy = Y1 - 125,
    G = new Net3(16),
    W = new Net3(8),
    raakt = v => v.d[0] < X0 + 250 && v.d[2] > X0 && v.d[1] < Y1 && v.d[3] > Y1 - 250,
    L = K.vl.filter(v => raakt(v)),
    id = new Uint16Array(N * N),
    T = { G, W };
  const rest = { k: 10, kl: kleur0(10), ho: 0 };
  L.unshift(null);
  // stukken van één vlak uit verschillende kaartbladen zijn hier weer één: op de naad ligt in het echt geen grens
  const EEN = new Map(),
    nr = i => {
      const v = L[i];
      if (!v.id) return i;
      const n = naamVlak(v);
      if (!EEN.has(n)) EEN.set(n, i);
      return EEN.get(n);
    };
  let top = 0;
  for (let i = 1; i < L.length; i++)
    if (L[i].n > 0) top++;
    else vul(id, N, N, X0, Y1, CEL, L[i].R, nr(i), L[i].d);
  L.push(rest);
  {
    let q = [];
    for (let i = 0; i < id.length; i++) if (!id[i]) q.push(i);
    for (let n = 0; n < 40 && q.length; n++) {
      const M = [],
        Z = [];
      for (const i of q) {
        const x = i % N,
          a = [x ? id[i - 1] : 0, x < N - 1 ? id[i + 1] : 0, i >= N ? id[i - N] : 0, i < N * N - N ? id[i + N] : 0];
        const v = a.find(v => v && L[v].k !== 18 && L[v].k !== 17);
        if (v) Z.push(i, v);
        else M.push(i);
      }
      if (!Z.length) break;
      for (let j = 0; j < Z.length; j += 2) id[Z[j]] = Z[j + 1];
      q = M;
    }
    for (const i of q) id[i] = L.length - 1;
  }
  const s = G.s,
    i8 = G.i8,
    u8 = G.u8,
    punt = (x, y, z, n0, n1, n2, ho, c, k) => {
      s[0] = Math.round((x - ox) * 100);
      s[1] = Math.round((y - oy) * 100);
      s[2] = Math.round(z * 100);
      s[3] = 0;
      i8[8] = Math.round(n0 * 127);
      i8[9] = Math.round(n1 * 127);
      i8[10] = Math.round(n2 * 127);
      i8[11] = ho;
      u8[12] = c[0];
      u8[13] = c[1];
      u8[14] = c[2];
      u8[15] = k;
      G.zet();
    };
  const vier = (a, b, za, zb, zc, zd, c, d, n, kl, k) => {
    punt(a[0], a[1], za, ...n, 0, kl, k);
    punt(b[0], b[1], zb, ...n, 0, kl, k);
    punt(c[0], c[1], zc, ...n, 0, kl, k);
    punt(a[0], a[1], za, ...n, 0, kl, k);
    punt(c[0], c[1], zc, ...n, 0, kl, k);
    punt(d[0], d[1], zd, ...n, 0, kl, k);
  };
  const RAND = [150, 148, 143],
    OEVER = [92, 84, 72],
    BRUG = [156, 154, 149];
  const laag = (id, bov, L) => {
    const Z = bov ? K.dekVol : K.land,
      E = lijnen(L, X0, Y1, bov),
      nrm = (x, y) => {
        const e = 1.5,
          a = -(Z.op(x + e, y) - Z.op(x - e, y)) / (2 * e),
          b = -(Z.op(x, y + e) - Z.op(x, y - e)) / (2 * e),
          l = Math.hypot(a, b, 1);
        return [a / l, b / l, 1 / l];
      };
    const vlak = (R, v) => {
      const k = v.k === 18 ? 5 : v.k,
        zak = v.k === 18 ? 0.06 : 0;
      if (!R.length) return;
      const { p, d } =
        R.length === 1 && R[0].length === 8 && R.recht ? { p: R[0], d: [0, 1, 2, 0, 2, 3] } : driehoeken(R);
      if (k === 17 && !bov) {
        for (const i of d) {
          W.k.fill(0);
          W.s[0] = Math.round((p[i * 2] - ox) * 100);
          W.s[1] = Math.round((p[i * 2 + 1] - oy) * 100);
          W.s[2] = Math.round(K.peil.op(p[i * 2], p[i * 2 + 1]) * 100);
          W.zet();
        }
        return;
      }
      const z = [],
        n = [];
      for (let i = 0; i < p.length; i += 2) {
        z.push(Z.op(p[i], p[i + 1]));
        n.push(nrm(p[i], p[i + 1]));
      }
      for (const i of d) punt(p[i * 2], p[i * 2 + 1], z[i] + ZAK[k] - zak, ...n[i], v.ho, v.kl, k);
      if (bov)
        for (let i = d.length - 1; i >= 0; i--) {
          const q = d[i];
          punt(p[q * 2], p[q * 2 + 1], z[q] - 0.95, 0, 0, -1, 0, BRUG, 27);
        }
    };
    const zij = (P, v, o) => {
      // P: punten langs de rand, het vlak links; o = wat er rechts ligt
      const a = v.k,
        b = o ? o.k : 0;
      if (a === 18 || (a === 17 && !bov) || (o && b === 18)) return;
      const rand = o && RIJ.has(b) && !RIJ.has(a),
        band = !bov && [10, 11, 12, 13, 16].includes(a) && [5, 6, 14, 15].includes(b),
        nat = !bov && b === 17,
        los = bov && !o;
      if (!rand && !band && !nat && !los) return;
      for (let i = 0; i + 3 < P.length; i += 2) {
        const p = [P[i], P[i + 1]],
          q = [P[i + 2], P[i + 3]],
          dx = q[0] - p[0],
          dy = q[1] - p[1],
          l = Math.hypot(dx, dy);
        if (l < 0.02) continue;
        const n = [dy / l, -dx / l, 0],
          za = Z.op(...p),
          zb = Z.op(...q),
          in_ = d => [
            [p[0] - n[0] * d, p[1] - n[1] * d],
            [q[0] - n[0] * d, q[1] - n[1] * d],
          ];
        if (rand) {
          const e = ZAK[a] + 0.012 + Math.max(0, -ZAK[a]),
            D = a === 20 ? 0.55 : 0.2,
            [pi, qi] = in_(0.13);
          vier(p, q, za + e - D, zb + e - D, zb + e, za + e, q, p, n, RAND, 24);
          vier(p, q, za + e, zb + e, zb + e, za + e, qi, pi, [0, 0, 1], RAND, 24);
        } else if (band) {
          const e = Math.max(ZAK[a], ZAK[b]) + 0.014,
            [pi, qi] = in_(0.085);
          vier(p, q, za + e, zb + e, zb + e, za + e, qi, pi, [0, 0, 1], RAND, 24);
        } else if (nat) vier(p, q, za - 2.2, zb - 2.2, zb + ZAK[a], za + ZAK[a], q, p, n, OEVER, 25);
        else {
          const m = [(p[0] + q[0]) / 2 + n[0] * 0.8, (p[1] + q[1]) / 2 + n[1] * 0.8],
            w = K.op(...m) === 17,
            val = (za + zb) / 2 - K.land.op(...m),
            op = Math.abs(val) < 0.6 && !w ? -0.25 : 0.06;
          vier(p, q, za - 1, zb - 1, zb + op, za + op, q, p, n, BRUG, 27);
          if ((val > 1.2 || w) && !K.opTop(...m)) {
            const [pi, qi] = in_(0.15);
            K.hek.push([...pi, za, ...qi, zb, 1.05, 5]);
          }
        }
      }
    };
    omtrek(id, L, X0, Y1, E, vlak, zij);
  };
  laag(id, false, L);
  if (top) {
    id.fill(0);
    for (let i = 1; i < L.length - 1; i++) if (L[i].n > 0) vul(id, N, N, X0, Y1, CEL, L[i].R, nr(i), L[i].d);
    laag(id, true, L);
  }
  T.punt = punt;
  return T;
}
/** de lijnen van de kaart in vakken van 2 m, om grenzen op te leggen */
function lijnen(L, X0, Y1, bov) {
  const E = [],
    M = new Map(),
    zet = (c, r, e) => {
      const k = r * 200 + c,
        l = M.get(k);
      if (l) l.push(e);
      else M.set(k, [e]);
    };
  for (const v of L) {
    if (!v?.R || v.n > 0 !== bov) continue;
    for (const r of v.R)
      for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) {
        const a = r[j] - X0,
          b = Y1 - r[j + 1],
          c = r[i] - X0,
          d = Y1 - r[i + 1];
        if (Math.max(a, c) < -1 || Math.min(a, c) > 251 || Math.max(b, d) < -1 || Math.min(b, d) > 251) continue;
        const e = E.length;
        E.push(a, b, c, d);
        const l = Math.hypot(c - a, d - b),
          m = Math.max(1, Math.ceil(l / 1.5));
        let vo = -1;
        for (let q = 0; q <= m; q++) {
          const x = a + ((c - a) * q) / m,
            y = b + ((d - b) * q) / m;
          if (x < -2 || y < -2 || x > 252 || y > 252) continue;
          const cc = ((x + 4) / 2) | 0,
            rr = ((y + 4) / 2) | 0,
            k = rr * 200 + cc;
          if (k !== vo) {
            vo = k;
            zet(cc, rr, e);
          }
        }
      }
  }
  const buurt = (x, y, f) => {
    const c = (x + 4) / 2,
      r = (y + 4) / 2;
    for (let j = (r - 0.25) | 0; j <= ((r + 0.25) | 0); j++)
      for (let i = (c - 0.25) | 0; i <= ((c + 0.25) | 0); i++) {
        const l = M.get(j * 200 + i);
        if (l) for (const e of l) f(E[e], E[e + 1], E[e + 2], E[e + 3]);
      }
  };
  /** x, y in meters vanaf de noordwesthoek; vx/vy: op de rand van een blok, dus alleen langs die rand schuiven */
  return (x, y, vx, vy) => {
    if (vx && vy) return [x, y];
    let b = 0.32,
      ux = x,
      uy = y;
    if (vx || vy) {
      buurt(x, y, (a, p, c, q) => {
        if (vx) {
          if (a === c || (a - x) * (c - x) > 0) return;
          const t = p + ((q - p) * (x - a)) / (c - a),
            d = Math.abs(t - y);
          if (d < b) {
            b = d;
            uy = t;
          }
        } else {
          if (p === q || (p - y) * (q - y) > 0) return;
          const t = a + ((c - a) * (y - p)) / (q - p),
            d = Math.abs(t - x);
          if (d < b) {
            b = d;
            ux = t;
          }
        }
      });
      return [ux, uy];
    }
    buurt(x, y, (a, p, c, q) => {
      const d = Math.hypot(a - x, p - y),
        e = Math.hypot(c - x, q - y);
      if (d < b) {
        b = d;
        ux = a;
        uy = p;
      }
      if (e < b) {
        b = e;
        ux = c;
        uy = q;
      }
    });
    if (b < 0.32) return [ux, uy];
    buurt(x, y, (a, p, c, q) => {
      const dx = c - a,
        dy = q - p,
        l = dx * dx + dy * dy;
      if (l < 1e-6) return;
      const t = ((x - a) * dx + (y - p) * dy) / l;
      if (t < 0 || t > 1) return;
      const d = Math.hypot(a + dx * t - x, p + dy * t - y);
      if (d < b) {
        b = d;
        ux = a + dx * t;
        uy = p + dy * t;
      }
    });
    return [ux, uy];
  };
}
const VX = [1, 0, -1, 0],
  VY = [0, -1, 0, 1],
  S1 = B + 1;
/** grenzen tussen de nummers in id opzoeken, per blok van B x B vakjes; vlak(ringen, v) per gebied, zij(punten, v, buur) per stuk rand */
function omtrek(id, L, X0, Y1, op, vlak, zij) {
  const zien = new Uint8Array(S1 * S1 * 4),
    D = new Int32Array((B + 2) * (B + 2));
  for (let br = 0; br < N; br += B)
    for (let bc = 0; bc < N; bc += B) {
      const e = id[br * N + bc];
      let een = true;
      for (let r = 0; r < B; r++) {
        const o = (br + r) * N + bc;
        for (let c = 0; c < B; c++) {
          const v = id[o + c];
          D[(r + 1) * (B + 2) + c + 1] = v;
          if (v !== e) een = false;
        }
      }
      const wx = bc * CEL,
        wy = br * CEL,
        m = B * CEL;
      if (een) {
        if (e) {
          const R = [[X0 + wx, Y1 - wy - m, X0 + wx + m, Y1 - wy - m, X0 + wx + m, Y1 - wy, X0 + wx, Y1 - wy]];
          R.recht = true;
          vlak(R, L[e]);
        }
        continue;
      }
      for (let i = 0; i < B + 2; i++) D[i] = D[(B + 1) * (B + 2) + i] = D[i * (B + 2)] = D[i * (B + 2) + B + 1] = -1;
      zien.fill(0);
      // vakje links en rechts van de stap vanaf hoekpunt (x, y) in richting d (0 oost, 1 noord, 2 west, 3 zuid)
      const cel = (x, y) => D[(y + 1) * (B + 2) + x + 1],
        li = (x, y, d) => (d === 0 ? cel(x, y - 1) : d === 1 ? cel(x - 1, y - 1) : d === 2 ? cel(x - 1, y) : cel(x, y)),
        re = (x, y, d) => (d === 0 ? cel(x, y) : d === 1 ? cel(x, y - 1) : d === 2 ? cel(x - 1, y - 1) : cel(x - 1, y));
      const knoop = (x, y) => {
        if (!(x % B) && !(y % B)) return true; // de hoek van het blok: anders snijdt het vereenvoudigen hem af en valt een smalle strook langs de rand weg
        const a = cel(x - 1, y - 1),
          b = cel(x, y - 1),
          c = cel(x - 1, y),
          d = cel(x, y);
        return new Set([a, b, c, d]).size > 2 || (a === d && b === c && a !== b);
      };
      const per = new Map();
      for (let y0 = 0; y0 <= B; y0++)
        for (let x0 = 0; x0 <= B; x0++)
          for (let d0 = 0; d0 < 4; d0++) {
            if (zien[(y0 * S1 + x0) * 4 + d0]) continue;
            const v = li(x0, y0, d0);
            if (v <= 0 || re(x0, y0, d0) === v) continue;
            let x = x0,
              y = y0,
              d = d0;
            const P = [],
              O = [];
            do {
              zien[(y * S1 + x) * 4 + d] = 1;
              P.push(y * S1 + x);
              O.push(re(x, y, d));
              x += VX[d];
              y += VY[d];
              const a = (d + 1) & 3,
                b = (d + 3) & 3;
              if (li(x, y, a) === v && re(x, y, a) !== v) d = a;
              else if (!(li(x, y, d) === v && re(x, y, d) !== v)) d = b;
            } while (!(x === x0 && y === y0 && d === d0));
            // in stukken tussen knooppunten; elk stuk wordt van beide kanten op dezelfde manier vereenvoudigd
            const n = P.length,
              kn = [];
            for (let i = 0; i < n; i++) if (knoop(P[i] % S1, (P[i] / S1) | 0)) kn.push(i);
            const ring = [];
            const stuk = (Q, o, rond) => {
              const k = Q.length - 1;
              let om = false;
              if (rond) {
                let m = 0;
                for (let i = 1; i < k; i++) if (Q[i] < Q[m]) m = i;
                Q = [...Q.slice(m, k), ...Q.slice(0, m), Q[m]];
                om = Q[1] > Q[k - 1];
              } else om = Q[0] > Q[k] || (Q[0] === Q[k] && Q[1] > Q[k - 1]);
              if (om) Q.reverse();
              const q = [];
              for (const i of Q) q.push(i % S1, (i / S1) | 0);
              const t = dun(q, 1.06, Q[0] === Q[k]),
                u = [];
              for (let i = 0; i < t.length; i += 2) {
                const [a, b] = op(
                  wx + t[i] * CEL,
                  wy + t[i + 1] * CEL,
                  t[i] === 0 || t[i] === B,
                  t[i + 1] === 0 || t[i + 1] === B
                );
                u.push(X0 + a, Y1 - b);
              }
              if (om) {
                const w = [];
                for (let i = u.length - 2; i >= 0; i -= 2) w.push(u[i], u[i + 1]);
                u.length = 0;
                for (const z of w) u.push(z);
              }
              if (o >= 0) zij(u, L[v], o ? L[o] : null);
              for (let i = 0; i < u.length - 2; i++) ring.push(u[i]);
            };
            if (!kn.length) stuk([...P, P[0]], O[0], true);
            else
              for (let i = 0; i < kn.length; i++) {
                const a = kn[i],
                  b = kn[(i + 1) % kn.length],
                  Q = [P[a]];
                let j = a;
                do {
                  j = (j + 1) % n;
                  Q.push(P[j]);
                } while (j !== b);
                stuk(Q, O[a], false);
              }
            if (ring.length > 5) {
              const l = per.get(v);
              if (l) l.push(ring);
              else per.set(v, [ring]);
            }
          }
      for (const [v, R] of per) {
        const G = [],
          U = [];
        for (const r of R) {
          const a = opp(r);
          if (a > 0.004) U.push([r]);
          else if (a < -0.004) G.push(r);
        }
        if (U.length === 1) U[0].push(...G);
        else
          for (const g of G) {
            const u = U.find(u => binnen([u[0]], (g[0] + g[2]) / 2, (g[1] + g[3]) / 2));
            if (u) u.push(g);
          }
        for (const u of U) vlak(u, L[v]);
      }
    }
}
/** witte strepen: rechthoek van a naar b, breedte w, op de rijbaan van tegel T */
export function streep(K, T, a, b, w, bov, kl = [232, 232, 228], z = 0.012) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    l = Math.hypot(dx, dy);
  if (l < 0.05) return;
  const nx = ((-dy / l) * w) / 2,
    ny = ((dx / l) * w) / 2,
    Z = bov && K.dekVol ? K.dekVol : K.land,
    P = [
      [a[0] - nx, a[1] - ny],
      [b[0] - nx, b[1] - ny],
      [b[0] + nx, b[1] + ny],
      [a[0] + nx, a[1] + ny],
    ];
  for (const i of [0, 1, 2, 0, 2, 3]) T.punt(P[i][0], P[i][1], Z.op(...P[i]) - 0.1 + z, 0, 0, 1, 0, kl, 26);
}
