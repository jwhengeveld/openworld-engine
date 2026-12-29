// Vormen bouwen in code: rompen uit doorsneden, vleugels, buizen. Alles komt samen in één vorm met hoekpuntkleuren.
// Naar jet-model.js uit slop-singapore (MIT, © 2026 Mr.doob). Assen hier: neus +x, omhoog +y, rechts +z.
import * as T from 'three';
export const WIT = [1, 1, 1];
const LEEG = [0.002, 0.002];
/** verzamelt losse vormen met kleur per punt en voegt ze samen tot één geometrie */
export class Bouw {
  constructor() {
    this.L = [];
  }
  /** punten [x, y, z], kleur per punt, driehoeken; zacht = gelijke punten delen hun richting. buiten: punt dat binnenin ligt */
  voeg(P, K, I, { uv, zacht = true, binnen } = {}) {
    const n = P.length,
      N = new Float32Array(n * 3),
      sl = new Map(),
      at = P.map((p, i) => {
        if (!zacht) return i;
        const s = p.map(v => Math.round(v * 2000)).join();
        if (!sl.has(s)) sl.set(s, i);
        return sl.get(s);
      });
    const m = binnen || P.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n, a[2] + p[2] / n], [0, 0, 0]);
    let som = 0;
    const V = [];
    for (let i = 0; i < I.length; i += 3) {
      const [a, b, c] = [P[I[i]], P[I[i + 1]], P[I[i + 2]]],
        u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
        k = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      V.push(k);
      som += k[0] * (a[0] - m[0]) + k[1] * (a[1] - m[1]) + k[2] * (a[2] - m[2]);
    }
    const f = som < 0 ? -1 : 1,
      D = [];
    V.forEach((k, j) => {
      const t = [I[j * 3], I[j * 3 + 1], I[j * 3 + 2]];
      if (f < 0) t.reverse();
      D.push(...t);
      for (const i of t) for (let q = 0; q < 3; q++) N[at[i] * 3 + q] += k[q] * f;
    });
    for (let i = 0; i < n; i++) {
      const j = at[i] * 3;
      if (j !== i * 3) for (let q = 0; q < 3; q++) N[i * 3 + q] = N[j + q];
    }
    for (let i = 0; i < n; i++) {
      const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1;
      for (let q = 0; q < 3; q++) N[i * 3 + q] /= l;
    }
    this.L.push({ P: P.flat(), N, K: K.flat(), U: (uv || P.map(() => LEEG)).flat(), I: D, n });
  }
  /** ringen van punten achter elkaar verbinden; dicht = laatste punt weer aan het eerste */
  romp(R, kl, { dicht = true, uv, binnen } = {}) {
    const n = R[0].length,
      I = [],
      s = dicht ? n : n - 1;
    for (let r = 0; r < R.length - 1; r++)
      for (let k = 0; k < s; k++) {
        const a = r * n + k,
          b = r * n + ((k + 1) % n);
        I.push(a, a + n, b, b, a + n, b + n);
      }
    this.voeg(
      R.flat(),
      R.flatMap((q, r) => q.map(() => (Array.isArray(kl[0]) ? kl[r] : kl))),
      I,
      { uv: uv && R.flat().map(uv), binnen }
    );
  }
  /** een ring dichtmaken; af = een punt aan de binnenkant, zodat de dop naar buiten wijst */
  dop(r, kl, af, uv) {
    const n = r.length,
      m = r.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n, a[2] + p[2] / n], [0, 0, 0]),
      P = [m, ...r],
      I = [];
    for (let k = 0; k < n; k++) I.push(0, 1 + k, 1 + ((k + 1) % n));
    this.voeg(
      P,
      P.map(() => kl),
      I,
      { zacht: false, binnen: af, uv: uv && P.map(uv) }
    );
  }
  /** vleugel of vin: wortel en tip als [[span, voor], [span, achter]], dikte d0 naar d1, plaats(span, koorde, dikte) → punt */
  vleugel({ wortel: w, tip: t, d0, d1, plaats, kl = WIT, uvB, uvO, n = 6, m = 9 }) {
    const B = [],
      O = [];
    for (let i = 0; i <= n; i++) {
      const f = i / n,
        g = (q, j) => w[q][j] + (t[q][j] - w[q][j]) * f,
        d = d0 + (d1 - d0) * f,
        b = [],
        o = [];
      for (let j = 0; j <= m; j++) {
        const c = j / m,
          h = d * Math.sin(Math.PI * Math.min(1, c ** 0.62)),
          s = g(0, 0) + (g(1, 0) - g(0, 0)) * c,
          k = g(0, 1) + (g(1, 1) - g(0, 1)) * c;
        b.push(plaats(s, k, h * 0.62));
        o.push(plaats(s, k, -h * 0.38));
      }
      B.push(b);
      O.push(o);
    }
    const c = B.map((b, i) => b.map((p, j) => p.map((v, q) => (v + O[i][j][q]) / 2)))
      .flat()
      .reduce((a, p, _, L) => a.map((v, q) => v + p[q] / L.length), [0, 0, 0]);
    this.romp(B, kl, { dicht: false, uv: uvB, binnen: c });
    this.romp(O, kl, { dicht: false, uv: uvO || uvB, binnen: c });
    for (const i of [0, n]) this.dop([...B[i], ...O[i].slice(1, -1).reverse()], kl, c, uvB);
  }
  /** ronde stang tussen twee punten */
  buis(p, q, r0, r1, kl, n = 10, dop = true) {
    const d = new T.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(),
      a = new T.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(),
      b = d.clone().cross(a),
      ring = (o, r) =>
        Array.from({ length: n }, (_, k) => {
          const h = (k / n) * 6.28318,
            c = Math.cos(h) * r,
            s = Math.sin(h) * r;
          return [o[0] + a.x * c + b.x * s, o[1] + a.y * c + b.y * s, o[2] + a.z * c + b.z * s];
        }),
      A = ring(p, r0),
      B = ring(q, r1);
    this.romp([A, B], kl);
    if (dop) {
      this.dop(A, kl, q);
      this.dop(B, kl, p);
    }
  }
  /** wiel met de as langs z */
  wiel(x, y, z, r, b, band = [0.045, 0.045, 0.05], velg = [0.7, 0.71, 0.73]) {
    const h = b / 2,
      k = (d, s) => [x, y, z + d * s];
    this.buis(k(-h, 1), k(h, 1), r, r, band, 18, true);
    for (const s of [-1, 1]) this.buis(k(h, s), k(h + 0.012, s), r * 0.55, r * 0.5, velg, 12, true);
  }
  /** alles in één vorm */
  klaar() {
    let v = 0;
    const P = [],
      N = [],
      K = [],
      U = [],
      I = [];
    for (const l of this.L) {
      for (const q of l.P) P.push(q);
      for (const q of l.N) N.push(q);
      for (const q of l.K) K.push(q);
      for (const q of l.U) U.push(q);
      for (const i of l.I) I.push(i + v);
      v += l.n;
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(K, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    g.setIndex(I);
    g.computeBoundingSphere();
    this.L = [];
    return g;
  }
}
/** doorsnede op x: midden (cy, cz), breedte b, hoogte boven en onder het midden, hoekigheid e (2 = ovaal). van/tot in graden: 0 = rechts, 90 = boven */
export function snede(x, cy, b, boven, onder, e = 2, { cz = 0, n = 24, van = 0, tot = 360 } = {}) {
  const heel = tot - van >= 360,
    R = [];
  for (let k = 0; k < (heel ? n : n + 1); k++) {
    const t = ((van + ((tot - van) * k) / n) * Math.PI) / 180,
      c = Math.cos(t),
      s = Math.sin(t),
      m = v => (Math.abs(v) < 1e-9 ? 0 : Math.sign(v) * Math.abs(v) ** (2 / e));
    R.push([x, cy + (s >= 0 ? boven : onder) * m(s), cz + (b / 2) * m(c)]);
  }
  return R;
}
