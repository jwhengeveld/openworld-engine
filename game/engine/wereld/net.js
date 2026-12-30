// Wegennet (OpenStreetMap via Overture): routes voor verkeer en voetgangers, navigatie, straatnamen en verkeerslichten.
import { STAD, ZIJ } from '../kern/stad.js';
import { G, clamp, angDiff, Hash, wegen, plekken } from '../kern/core.js';
import { vlak16, vlak8 } from './tegel.js';
import { inVakken } from './vakken.js';
/** geeft aan of auto's op wegsoort k mogen rijden */
export const CARS = k => k <= 6,
  /** geeft aan of fietsers op wegsoort k mogen rijden */
  BIKES = k => k === 7 || (k >= 3 && k <= 6),
  /** geeft aan of voetgangers op wegsoort k mogen lopen */
  FEET = k => k >= 8 || k === 4 || k === 5;
let PN = null; // alle punten van het net op een rij, alleen in een stad met vakken
export const net = { E: [], out: [], cells: new Map(), names: [], pos: [] };
const VMAX = [17, 14, 13, 9.5, 8, 4.5, 5];
const CC = 25,
  CO = 2000,
  ck = (x, z) => (Math.floor(x / CC) + CO) * 10000 + Math.floor(z / CC) + CO;
/** onder een dak wordt alleen gelopen */
const binnen = STAD.hal?.voet || (() => false);
/** bouwt het routenetwerk met wegen, knooppunten en zoekvakjes */
export function buildNet(W) {
  const { a: A, k: K, P, r: R } = wegen(),
    m = A.length / 4;
  let o = 0;
  const dak = [];
  if (inVakken) PN = new Array(P.length / 3);
  net.names = W.names;
  net.E = new Array(m);
  net.out = Array.from({ length: W.nodes }, () => []);
  for (let i = 0; i < m; i++) {
    const n = A[i * 4 + 3],
      p = new Array(n);
    let L = 0;
    for (let k = 0; k < n; k++, o += 3) {
      const q = (p[k] = [P[o], P[o + 2], P[o + 1], R[o / 3] / 50]);
      if (PN) PN[o / 3] = q;
      /* laatste: ruimte naast de hartlijn */ if (k) L += Math.hypot(q[0] - p[k - 1][0], q[2] - p[k - 1][2]);
    }
    const e = (net.E[i] = {
      i,
      a: A[i * 4],
      b: A[i * 4 + 1],
      k: K[i * 2] < 8 && p.some(binnen) ? (dak.push(A[i * 4], A[i * 4 + 1]), 9) : K[i * 2],
      o: K[i * 2 + 1],
      n: A[i * 4 + 2],
      p,
      L,
    });
    net.out[e.a].push([e, 1]);
    net.out[e.b].push([e, -1]);
    net.pos[e.a] = p[0];
    net.pos[e.b] = p[n - 1];
    for (let k = 0; k < n - 1; k++) {
      const c = ck((p[k][0] + p[k + 1][0]) / 2, (p[k][2] + p[k + 1][2]) / 2);
      let l = net.cells.get(c);
      if (!l) net.cells.set(c, (l = []));
      l.push([e, k]);
    }
  }
  // korte stukjes rijweg die daardoor nergens meer op uitkomen, zijn ook voor voetgangers
  for (const n0 of new Set(dak)) {
    const S = new Set([n0]),
      st = [n0],
      D = new Set();
    let L = 0;
    while (st.length && L < 200)
      for (const [e] of net.out[st.pop()])
        if (CARS(e.k) && !D.has(e)) {
          D.add(e);
          L += e.L;
          for (const q of [e.a, e.b])
            if (!S.has(q)) {
              S.add(q);
              st.push(q);
            }
        }
    if (L < 200) for (const e of D) e.k = 9;
  }
  // een rijweg die onder een dak doodloopt en daar al omhoogkruipt, houdt een stukje eerder op: anders rijdt het verkeer het dak op. Keren mag er
  for (const n0 of new Set(dak)) {
    const C = net.out[n0].filter(q => CARS(q[0].k));
    if (C.length !== 1) continue;
    const [e, d] = C[0],
      P = e.p,
      i = d > 0 ? 0 : P.length - 1,
      j = i + d,
      u = Math.hypot(P[i][0] - P[j][0], P[i][2] - P[j][2]) || 1;
    if (P.length < 3) continue;
    e.o = 0;
    if (Math.abs(P[i][1] - P[j][1]) > 0.5) {
      const f = Math.min(1, 0.6 / u);
      P[i] = [P[j][0] + (P[i][0] - P[j][0]) * f, P[j][1], P[j][2] + (P[i][2] - P[j][2]) * f, P[j][3]];
      e.L -= u - u * f;
    }
  }
}
/** hoogte en ruimte van het net bijwerken met wat een vak precies weet: tot dan is de hoogte een schatting uit de grove kaart */
export function* netBij(P) {
  if (!PN || !P.heeft('net')) return;
  const [o0, , n] = P.deel('net'),
    I = new Uint16Array(n * 2),
    Z = new Int16Array(n),
    R = new Uint8Array(n);
  vlak8(P.b, vlak16(P.b, vlak16(P.b, o0, n, 2, I), n, 1, Z), n, 1, R);
  for (let i = 0; i < n; i++) {
    const q = PN[I[i * 2] + I[i * 2 + 1] * 65536];
    if (q) {
      q[1] = Z[i] / 100;
      q[3] = R[i] / 50;
    }
    if (i % 3000 === 2999) yield;
  }
}
/** roept f aan voor wegstukjes in de vakjes rond x, z binnen straal r */
export function nearSegs(x, z, r, f) {
  const n = Math.ceil(r / CC),
    i0 = Math.floor(x / CC),
    j0 = Math.floor(z / CC);
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      const l = net.cells.get((i0 + i + CO) * 10000 + j0 + j + CO);
      if (l) for (const s of l) f(s[0], s[1]);
    }
}
/** dichtstbijzijnde punt op het net */
export function nearest(x, z, ok, r = 60) {
  let best = null,
    bd = r;
  nearSegs(x, z, r, (e, k) => {
    if (!ok(e.k, e)) return;
    const a = e.p[k],
      b = e.p[k + 1],
      dx = b[0] - a[0],
      dz = b[2] - a[2],
      t = clamp(((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1), 0, 1),
      px = a[0] + dx * t,
      pz = a[2] + dz * t,
      d = Math.hypot(px - x, pz - z);
    if (d < bd) {
      bd = d;
      best = { e, k, t, x: px, z: pz, y: a[1] + (b[1] - a[1]) * t, d, h: Math.atan2(-dz, dx) };
    }
  });
  return best;
}
/** naam van de dichtstbijzijnde straat bij x, z, of leeg */
export function streetAt(x, z) {
  const q = nearest(x, z, (k, e) => !!net.names[e.n], 45);
  return q ? net.names[q.e.n] : '';
}

/** doorlopende route: hartlijnen verschoven naar de eigen rijstrook, met afgeronde bochten */
export class Route {
  constructor(ok, off, corner) {
    this.ok = ok;
    this.off = off;
    this.corner = corner;
    this.p = [];
    this.idx = 0;
    this.end = false;
  }
  start(e, dir, frac = 0) {
    this.e = e;
    this.dir = dir;
    this.push(this.line(e, dir));
    this.len = this.p[this.p.length - 1].s;
    this.s0 = this.len * frac;
    this.extend();
    return this;
  }
  offset(e) {
    return typeof this.off === 'function' ? this.off(e) : this.off;
  }
  line(e, dir) {
    const P = dir > 0 ? e.p : [...e.p].reverse(),
      O = this.offset(e) * ZIJ,
      r = [],
      n = P.length;
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(0, i - 1)],
        b = P[Math.min(n - 1, i + 1)],
        // is de rijstrook ingemeten (leven/snelverkeer.js) of getekend (weg/belijning.js), dan daarop rijden
        o = e.strook && dir > 0 ? e.strook[i] : clamp(O, -P[i][3], P[i][3]);
      let dx = b[0] - a[0],
        dz = b[2] - a[2];
      const L = Math.hypot(dx, dz) || 1;
      dx /= L;
      dz /= L;
      r.push({
        x: P[i][0] - dz * o,
        y: P[i][1],
        z: P[i][2] + dx * o,
        dx,
        dz,
        k: e.k,
        vmax: e.vmax,
        e,
        end: i === n - 1 ? (dir > 0 ? e.b : e.a) : -1,
      });
    }
    return r;
  }
  push(L) {
    for (const q of L) {
      const l = this.p[this.p.length - 1];
      if (l) {
        const d = Math.hypot(q.x - l.x, q.z - l.z);
        if (d < 0.05) {
          if (q.end >= 0) l.end = q.end;
          continue;
        }
        q.s = l.s + d;
      } else q.s = 0;
      q.v = q.vmax > 0 ? q.vmax : (VMAX[q.k] ?? 5);
      this.p.push(q);
    }
    for (let i = Math.max(1, this.p.length - L.length - 2); i < this.p.length - 1; i++) {
      const a = this.p[i - 1],
        b = this.p[i],
        c = this.p[i + 1],
        t = Math.abs(angDiff(Math.atan2(b.z - a.z, b.x - a.x), Math.atan2(c.z - b.z, c.x - b.x))),
        R = (c.s - a.s) / 2 / Math.max(t, 0.001);
      b.v = Math.min(b.vmax > 0 ? b.vmax : (VMAX[b.k] ?? 5), Math.max(2.2, Math.sqrt(2.4 * R)));
    }
  }
  next() {
    const node = this.dir > 0 ? this.e.b : this.e.a,
      l = this.p[this.p.length - 1],
      c = [];
    let sum = 0;
    for (const [e, d] of net.out[node]) {
      if (e === this.e && net.out[node].length > 1) continue;
      if (!this.ok(e.k, e)) continue;
      if (e.o && d < 0 && this.oneway !== false) continue;
      if (e === this.e) continue;
      const a = d > 0 ? e.p[0] : e.p[e.p.length - 1],
        b = d > 0 ? e.p[1] : e.p[e.p.length - 2],
        L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1,
        cs = ((b[0] - a[0]) * l.dx + (b[2] - a[2]) * l.dz) / L;
      let w = cs < -0.75 ? 0.02 : 0.5 + Math.max(0, cs) * 2.2;
      if (this.weight) w *= this.weight(e, a);
      sum += w;
      c.push([w, e, d]);
    }
    let r = Math.random() * sum;
    for (const q of c) if ((r -= q[0]) <= 0) return q;
    return null;
  }
  extend() {
    let stil = 0,
      eind = -1;
    while (!this.end && this.p[this.p.length - 1].s - (this.s ?? this.s0) < 70) {
      const nu = this.p[this.p.length - 1].s;
      if (nu < eind + 0.2 && ++stil > 12) {
        this.end = true;
        break;
      }
      eind = Math.max(eind, nu);
      let n = this.next();
      if (!n) {
        if (this.turn === false || (this.e.o && this.oneway !== false)) {
          this.end = true;
          break;
        }
        n = [1, this.e, -this.dir];
      }
      const L = this.line(n[1], n[2]),
        node = this.p[this.p.length - 1],
        cut = Math.min(this.corner, n[1].L * 0.3, this.e.L * 0.3);
      const sE = node.s;
      while (this.p.length > 2 && sE - this.p[this.p.length - 1].s < cut) this.p.pop();
      let acc = 0;
      while (L.length > 2 && acc < cut) {
        acc += Math.hypot(L[1].x - L[0].x, L[1].z - L[0].z);
        L.shift();
      }
      const A = this.p[this.p.length - 1],
        B = L[0],
        cr = A.dx * B.dz - A.dz * B.dx;
      let cx = (node.x + (A.x + B.x) / 2) / 2,
        cz = (node.z + (A.z + B.z) / 2) / 2;
      if (Math.abs(cr) > 0.15) {
        const t = ((B.x - A.x) * B.dz - (B.z - A.z) * B.dx) / cr;
        if (t > 0 && t < 16) {
          cx = A.x + A.dx * t;
          cz = A.z + A.dz * t;
        }
      }
      const D = Math.hypot(B.x - A.x, B.z - A.z),
        m = clamp(Math.round(D / 1.6), 1, 8),
        mid = [];
      for (let i = 1; i < m; i++) {
        const t = i / m,
          u = 1 - t;
        mid.push({
          x: u * u * A.x + 2 * u * t * cx + t * t * B.x,
          y: A.y + (B.y - A.y) * t,
          z: u * u * A.z + 2 * u * t * cz + t * t * B.z,
          dx: B.dx,
          dz: B.dz,
          k: n[1].k,
          e: n[1],
          end: -1,
        });
      }
      this.e = n[1];
      this.dir = n[2];
      this.push([...mid, ...L]);
    }
  }
  trim(s) {
    let n = 0;
    while (n < this.p.length - 3 && this.p[n + 1].s < s - 12) n++;
    if (n > 12) {
      this.p.splice(0, n);
      this.idx = Math.max(0, this.idx - n);
    }
  }
  at(s, o = {}) {
    const P = this.p;
    let i = clamp(this.idx, 0, P.length - 2);
    while (i > 0 && P[i].s > s) i--;
    while (i < P.length - 2 && P[i + 1].s < s) i++;
    this.idx = i;
    const a = P[i],
      b = P[i + 1],
      t = (s - a.s) / (b.s - a.s || 1);
    o.x = a.x + (b.x - a.x) * t;
    o.y = a.y + (b.y - a.y) * t;
    o.z = a.z + (b.z - a.z) * t;
    o.v = Math.min(a.v, b.v);
    o.q = a;
    o.dx = (b.x - a.x) / (b.s - a.s || 1);
    o.dz = (b.z - a.z) / (b.s - a.s || 1);
    return o;
  }
}
/** kortste route (A*) tussen twee plekken; geeft punten [x,z] */
export function navigate(x0, z0, x1, z1, ok) {
  const A = nearest(x0, z0, ok, 150),
    B = nearest(x1, z1, ok, 150);
  if (!A || !B) return null;
  const N = net.out.length,
    D = new Float64Array(N).fill(1e9),
    F = new Int32Array(N).fill(-1),
    Fe = new Array(N),
    done = new Uint8Array(N),
    H = [];
  const push = (d, n) => {
      H.push([d, n]);
      let i = H.length - 1;
      while (i) {
        const j = (i - 1) >> 1;
        if (H[j][0] <= H[i][0]) break;
        [H[i], H[j]] = [H[j], H[i]];
        i = j;
      }
    },
    pop = () => {
      const r = H[0],
        l = H.pop();
      if (H.length) {
        H[0] = l;
        let i = 0;
        for (;;) {
          let c = 2 * i + 1;
          if (c >= H.length) break;
          if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++;
          if (H[i][0] <= H[c][0]) break;
          [H[i], H[c]] = [H[c], H[i]];
          i = c;
        }
      }
      return r;
    };
  const h = n => Math.hypot(net.pos[n][0] - x1, net.pos[n][2] - z1);
  const along = (q, end) => {
    let s = 0;
    const e = q.e;
    for (let k = end ? q.k + 1 : 0; end ? k < e.p.length - 1 : k < q.k; k++)
      s += Math.hypot(e.p[k + 1][0] - e.p[k][0], e.p[k + 1][2] - e.p[k][2]);
    const c = e.p[end ? q.k + 1 : q.k];
    return s + Math.hypot(c[0] - q.x, c[2] - q.z);
  };
  /** de knikken in de weg tussen een plek q halverwege en het eind (of het begin) ervan */ const stuk = (q, eind) =>
    eind ? q.e.p.slice(q.k + 1) : q.e.p.slice(0, q.k + 1).reverse();
  if (A.e === B.e) {
    const voor =
      B.k > A.k ||
      (B.k === A.k &&
        Math.hypot(B.x - A.e.p[A.k][0], B.z - A.e.p[A.k][2]) >= Math.hypot(A.x - A.e.p[A.k][0], A.z - A.e.p[A.k][2]));
    if (voor || !A.e.o)
      return [
        [A.x, A.z],
        ...(voor ? A.e.p.slice(A.k + 1, B.k + 1) : A.e.p.slice(B.k + 1, A.k + 1).reverse()).map(q => [q[0], q[2]]),
        [B.x, B.z],
      ];
  }
  D[A.e.b] = along(A, true);
  push(D[A.e.b] + h(A.e.b), A.e.b);
  if (!A.e.o) {
    D[A.e.a] = along(A, false);
    push(D[A.e.a] + h(A.e.a), A.e.a);
  }
  const Bt = new Map();
  Bt.set(B.e.a, along(B, false));
  if (!B.e.o) Bt.set(B.e.b, along(B, true));
  let best = 1e9,
    bn = -1;
  while (H.length) {
    const [f, n] = pop();
    if (f >= best) break;
    if (done[n]) continue;
    done[n] = 1;
    if (Bt.has(n) && D[n] + Bt.get(n) < best) {
      best = D[n] + Bt.get(n);
      bn = n;
    }
    for (const [e, d] of net.out[n]) {
      if (!ok(e.k, e) || (e.o && d < 0)) continue;
      const m = d > 0 ? e.b : e.a,
        nd = D[n] + e.L * (e.k === 6 ? 1.6 : 1);
      if (nd < D[m]) {
        D[m] = nd;
        F[m] = n;
        Fe[m] = [e, d];
        push(nd + h(m), m);
      }
    }
  }
  if (bn < 0) return null;
  const S = [];
  let n0 = bn;
  for (; Fe[n0]; n0 = F[n0]) S.push(Fe[n0]);
  S.reverse();
  const P = [[A.x, A.z]],
    bij = L => {
      for (const q of L) {
        const l = P[P.length - 1];
        if (Math.hypot(l[0] - q[0], l[1] - q[2]) > 0.5) P.push([q[0], q[2]]);
      }
    };
  bij(stuk(A, n0 === A.e.b));
  for (const [e, d] of S) bij(d > 0 ? e.p : [...e.p].reverse());
  bij(stuk(B, bn === B.e.b && !(B.e.a === B.e.b)).reverse());
  P.push([B.x, B.z]);
  P.len = best;
  return P;
}

// ---- verkeerslichten: per kruispunt twee richtingen om de beurt
export const lights = { cl: [], hash: new Hash(60) };
/** groepeert verkeerslichten tot kruispunten en bepaalt per licht de richtinggroep */
export function buildLights(Q = plekken('verkeerslicht')) {
  const L = [];
  for (let i = 0; i < Q.length; i += 5) L.push({ x: Q[i], y: Q[i + 1], z: Q[i + 2], h: Q[i + 3], c: -1 });
  let n = lights.n || 0;
  for (const a of L) {
    if (a.c >= 0) continue;
    const S = [a];
    a.c = n;
    const M = [];
    while (S.length) {
      const q = S.pop();
      M.push(q);
      for (const b of L)
        if (b.c < 0 && Math.hypot(b.x - q.x, b.z - q.z) < 24) {
          b.c = n;
          S.push(b);
        }
    }
    const x = M.reduce((s, q) => s + q.x, 0) / M.length,
      z = M.reduce((s, q) => s + q.z, 0) / M.length,
      r = Math.min(26, Math.max(...M.map(q => Math.hypot(q.x - x, q.z - z))));
    let ax = 0,
      bk = 99;
    nearSegs(x, z, r + 15, (e, k) => {
      if (e.k < bk) {
        bk = e.k;
        ax = Math.atan2(e.p[k + 1][2] - e.p[k][2], e.p[k + 1][0] - e.p[k][0]);
      }
    });
    const c = { x, z, r, ax, g: n & 1, na: 0, f: 2, t: (n * 7.3) % 20, q: [-99, -99], i: n, x0: x };
    if (M.length >= 3 && r > 5) {
      lights.cl.push(c);
      lights.hash.add(c);
    }
    M.forEach(q => {
      const w = nearest(q.x, q.z, CARS, 14);
      q.g = w ? grp(-w.h, ax) : 0;
    });
    n++;
  }
  lights.n = n;
  return L;
}
const grp = (a, ax) => {
  const d = Math.abs(angDiff(a, ax)) % Math.PI;
  return d < Math.PI / 4 || d > Math.PI * 0.75 ? 0 : 1;
};
// Verkeerslichten regelen zichzelf, zoals in het echt: wie er staat krijgt groen, en de tram en de bus gaan voor. c.g = richting met groen, c.f = 2 groen, 1 oranje, 0 alles rood, c.q = laatste keer dat er iemand aankwam, c.ov = tram of bus op komst
/** stand voor richting g: 0 rood, 1 oranje, 2 groen */
export const phase = (c, g) => (c.g === g ? c.f : 0);
/** meldt verkeer met richting dx, dz bij kruispunt c en geeft de lichtstand */
export const signal = (c, dx, dz) => {
  const g = grp(Math.atan2(dz, dx), c.ax);
  c.q[g] = G.time;
  return phase(c, g);
};
/** vraagt groen voor een voertuig bij kruispunten tot r meter vooruit */
export const voorrang = (x, z, dx, dz, r = 95) =>
  lights.hash.near(x, z, r, c => {
    const a = c.x - x,
      b = c.z - z,
      f = a * dx + b * dz;
    if (f > -c.r - 4 && f < r && Math.abs(a * dz - b * dx) < c.r + 5) {
      c.ov = grp(Math.atan2(dz, dx), c.ax);
      c.ovT = G.time;
    }
  });
/** schakelt de verkeerslichten op basis van tijd, wachtend verkeer en voorrang */
export function updateLights(dt) {
  const T = G.time;
  for (const c of lights.cl) {
    c.t += dt;
    if (c.f === 1) {
      if (c.t > 2.6) {
        c.f = 0;
        c.t = 0;
      }
      continue;
    }
    if (c.f === 0) {
      if (c.t > 1.6) {
        c.g = c.na;
        c.f = 2;
        c.t = 0;
      }
      continue;
    }
    const o = 1 - c.g,
      ov = c.ov !== undefined && T - c.ovT < 1.2 ? c.ov : -1,
      vraag = T - c.q[o] < 1.5,
      eigen = T - c.q[c.g] < 2.2;
    if (ov === c.g && c.t < 50) continue;
    if (ov === o ? c.t > 4 : c.t > 6 && (vraag ? !eigen || c.t > 22 + (c.i % 5) * 2 : c.t > 40 + (c.i % 7) * 5)) {
      c.na = o;
      c.f = 1;
      c.t = 0;
    }
  }
}
/** een zelf gekozen beginplek { x, z } voor het spel dat nu begint; null = de gewone plek van de stad */
let begin = null;
export const zetBegin = q => {
  begin = q || null;
};
export const beginPlek = () => begin;
/** waar je met een auto begint: de weg bij de gekozen beginplek, en anders bij het startpunt van de stad */
export const startWeg = () => {
  const q = begin && nearest(begin.x, begin.z, CARS, 1500);
  if (q) return q;
  const [x, z] = STAD.startWeg || [0, 0];
  return nearest(x, z, CARS, 400) || { x, z, h: 0 };
};
