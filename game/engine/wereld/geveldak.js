// Wat er op een dak zit: schoorstenen, dakkapellen, goten, zonnepanelen.
// Draait in de hulpdraad (tegelwerk.js), dus zonder three.js. De maten zijn die van de gevelshader in gevelstijl.js.
import { h11, ANT, PV, ZINK, pick } from './gevelbouw.js';
import { inRuimte, opTri, inTri, randen, grond, TGL } from './gevel.js';

/** zet een compacte 16-bits dakkleur om naar drie lineaire kleurwaarden */
export const dakRGB = c => [
    Math.pow(((c >> 11) & 31) / 31, 2.2),
    Math.pow(((c >> 5) & 63) / 63, 2.2),
    Math.pow((c & 31) / 31, 2.2),
  ],
  /** mengt twee kleuren of lijsten a en b met aandeel k */
  meng = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k),
  /** vloeiende overgang van 0 naar 1 als x van a naar b gaat */
  glad = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
/** groepeert de dakdriehoeken per dakvlak en zet er randen, goten en spullen op */
export function roofCell(b, L) {
  const gr = new Map();
  for (const t of L) {
    const n = t.n,
      d = n[0] * t.p[0][0] + n[1] * t.p[0][1] + n[2] * t.p[0][2],
      k = `${t.bk}|${Math.round(n[0] * 12)}|${Math.round(n[2] * 12)}|${Math.round(d * 2.5)}`;
    let g = gr.get(k);
    if (!g) gr.set(k, (g = { t: [], n, s: t.s, bk: t.bk, ar: 0, d }));
    g.t.push(t.p);
    const [A, B, C] = t.p;
    g.ar += Math.abs((B[0] - A[0]) * (C[2] - A[2]) - (C[0] - A[0]) * (B[2] - A[2])) / 2;
  }
  randen(b, L);
  for (const g of gr.values()) {
    if (g.n[1] < 0.2) continue;
    const flat = g.n[1] > 0.985,
      S = g.bk * 7.3 + Math.round(g.t[0][0][0]) * 0.37 + Math.round(g.t[0][0][2]) * 0.11;
    let e = [1, 0],
      bl = 0;
    for (const p of g.t)
      for (let i = 0; i < 3; i++) {
        const q = p[(i + 1) % 3],
          dx = q[0] - p[i][0],
          dz = q[2] - p[i][2],
          l = Math.hypot(dx, dz);
        if (l > bl) {
          bl = l;
          e = [dx / l, dz / l];
        }
      }
    const y = (x, z) => (g.d - g.n[0] * x - g.n[2] * z) / g.n[1],
      has = (x, z) => g.t.some(p => inTri(p, x, z));
    if (!flat) {
      const hh = Math.hypot(g.n[0], g.n[2]),
        dn = [g.n[0] / hh, g.n[2] / hh],
        a = [-dn[1], 0, dn[0]],
        up = [-dn[0] * g.n[1], hh, -dn[1] * g.n[1]];
      if (g.ar < 9 || g.n[1] > 0.93 || g.s > 5) continue;
      let hi = null;
      for (const p of g.t)
        for (const q of p)
          if (
            !hi ||
            q[1] > hi[1] + 0.02 ||
            (Math.abs(q[1] - hi[1]) < 0.02 && q[0] * a[0] + q[2] * a[2] > hi[0] * a[0] + hi[2] * a[2])
          )
            hi = q;
      if (h11(S) < 0.55 && g.s <= 3 && dn[1] > -0.2) {
        const c = [hi[0] - a[0] * 0.45 + dn[0] * 0.25, hi[1], hi[2] - a[2] * 0.45 + dn[1] * 0.25];
        b.frame([c[0], c[1] - 1, c[2]], a, [0, 1, 0], [dn[0], 0, dn[1]])
          .col(
            pick(
              [
                [0.115, 0.066, 0.05],
                [0.15, 0.078, 0.056],
                [0.095, 0.07, 0.058],
                [0.21, 0.165, 0.115],
              ],
              h11(g.bk * 2.7)
            ),
            0.9
          )
          .box(-0.32, 0.32, 0, 1.75, -0.27, 0.27, true);
        b.col([0.42, 0.41, 0.38], 0.8).box(-0.38, 0.38, 1.75, 1.84, -0.33, 0.33, true);
        b.col([0.17, 0.085, 0.055], 0.8).pipe(-0.14, 0, 1.84, 2.12, 0.1, 8).pipe(0.15, 0, 1.84, 2.06, 0.09, 8);
      }
      // velden met zonnepanelen op het zuiden, dakramen, en af en toe een dakkapel
      const c0 = g.t[0][0],
        o = [c0[0], c0[1], c0[2]],
        tp = (u, v, w = 0) => [
          o[0] + a[0] * u + up[0] * v + g.n[0] * w,
          o[1] + up[1] * v + g.n[1] * w,
          o[2] + a[2] * u + up[2] * v + g.n[2] * w,
        ];
      let u0 = 1e9,
        u1 = -1e9,
        v0 = 1e9,
        v1 = -1e9;
      for (const p of g.t)
        for (const q of p) {
          const x = q[0] - o[0],
            yy = q[1] - o[1],
            z = q[2] - o[2],
            u = x * a[0] + z * a[2],
            v = x * up[0] + yy * up[1] + z * up[2];
          u0 = Math.min(u0, u);
          u1 = Math.max(u1, u);
          v0 = Math.min(v0, v);
          v1 = Math.max(v1, v);
        }
      const ok = (ua, ub, va, vb) =>
        [
          [ua, va],
          [ub, va],
          [ub, vb],
          [ua, vb],
        ].every(([u, v]) => {
          const p = tp(u, v);
          return has(p[0], p[2]);
        });
      b.frame(o, a, up, g.n);
      const r = h11(S + 2),
        south = dn[1] > 0.15;
      let n = 0;
      if (south && r < (g.s === 0 ? 0.1 : g.s === 12 ? 0 : 0.52)) {
        const pw = 1.02,
          ph = 1.7;
        for (let u = u0 + 0.45; u + pw < u1 - 0.3 && n < 24; u += pw + 0.03)
          for (let v = v0 + 0.5; v + ph < v1 - 0.3; v += ph + 0.03) {
            if (h11(S + Math.floor(u / 5.4)) < 0.3 || !ok(u - 0.1, u + pw + 0.1, v - 0.1, v + ph + 0.1)) continue;
            n++;
            b.col([0.42, 0.43, 0.44], 0.38, 0.7).box(u, u + pw, v, v + ph, 0.06, 0.124);
            b.col(PV, 0.24, 0.1)
              .box(u + 0.022, u + pw - 0.022, v + 0.022, v + ph / 2 - 0.008, 0.124, 0.13)
              .box(u + 0.022, u + pw - 0.022, v + ph / 2 + 0.008, v + ph - 0.022, 0.124, 0.13);
          }
      }
      if (!n && r > 0.5)
        for (let u = u0 + 1.2; u + 1 < u1; u += 3.1) {
          const v = v0 + (v1 - v0) * 0.5;
          if (h11(S + u) < 0.45 || !ok(u - 0.15, u + 0.93, v - 0.15, v + 1.25)) continue;
          b.col(ANT, 0.4, 0.3).box(u, u + 0.78, v, v + 1.1, 0, 0.09);
          b.col([0.02, 0.035, 0.05], 0.04, 0.2).box(u + 0.08, u + 0.7, v + 0.08, v + 1.02, 0.09, 0.1);
        }
      continue;
    }
    if (g.ar < 5 || (g.s === 10 && g.ar < 60)) continue;
    const f = [-e[1], e[0]],
      o = g.t[0][0];
    let u0 = 1e9,
      u1 = -1e9,
      v0 = 1e9,
      v1 = -1e9;
    for (const p of g.t)
      for (const q of p) {
        const x = q[0] - o[0],
          z = q[2] - o[2],
          u = x * e[0] + z * e[1],
          v = x * f[0] + z * f[1];
        u0 = Math.min(u0, u);
        u1 = Math.max(u1, u);
        v0 = Math.min(v0, v);
        v1 = Math.max(v1, v);
      }
    const top = (x, z) => {
        let h = -1e9;
        for (const p of g.t) {
          const q = opTri(p, x, z);
          if (q > h) h = q;
        }
        return h;
      },
      ok = (ua, ub, va, vb) => {
        let l = 1e9,
          m = -1e9;
        for (const [u, v] of [
          [ua, va],
          [ub, va],
          [ub, vb],
          [ua, vb],
          [(ua + ub) / 2, (va + vb) / 2],
        ]) {
          const h = top(o[0] + e[0] * u + f[0] * v, o[2] + e[1] * u + f[1] * v);
          if (h < -1e8) return false;
          l = Math.min(l, h);
          m = Math.max(m, h);
        }
        const x = o[0] + (e[0] * (ua + ub)) / 2 + (f[0] * (va + vb)) / 2,
          z = o[2] + (e[1] * (ua + ub)) / 2 + (f[1] * (va + vb)) / 2;
        if (m - l > 0.35 || inRuimte(x, z, l) || (l - grond(x, z) < 3 && daken().some(p => opTri(p, x, z) > l + 2)))
          return false;
        /* een laag vlak onder een ander dak is een vloer (garage, onderdoorgang), geen dak */ b.o[1] = l;
        return true;
      };
    b.frame([o[0], o[1], o[2]], [e[0], 0, e[1]], [0, 1, 0], [f[0], 0, f[1]]);
    if (g.ar < 40) {
      const u = (u0 + u1) / 2,
        v = (v0 + v1) / 2;
      if (h11(S) < 0.4 && ok(u - 0.8, u + 0.8, v - 0.7, v + 0.7)) {
        b.col([0.4, 0.4, 0.39], 0.5).box(u - 0.6, u + 0.6, 0, 0.22, v - 0.5, v + 0.5, true);
        b.col([0.35, 0.42, 0.44], 0.06).box(u - 0.5, u + 0.5, 0.22, 0.33, v - 0.4, v + 0.4, true);
      }
      continue;
    }
    const solar = h11(S + 1) < 0.38,
      st = 4.6;
    let cnt = 0;
    for (let u = u0 + 2; u < u1 - 1; u += st)
      for (let v = v0 + 2; v < v1 - 1; v += st) {
        if (++cnt > 500) break;
        const h = h11(S + cnt * 1.913);
        if (solar && h > 0.12) {
          for (let k = 0; k < 3; k++)
            for (let q = 0; q < 2; q++) {
              const a = u - 1.9 + q * 2.05,
                c = v - 1.8 + k * 1.4;
              if (!ok(a - 0.2, a + 2.2, c - 0.2, c + 1.3)) continue;
              b.col([0.42, 0.43, 0.44], 0.38, 0.7);
              b.hex([
                b.pt(a, 0.1, c + 1.05),
                b.pt(a + 1.95, 0.1, c + 1.05),
                b.pt(a + 1.95, 0.14, c + 1.05),
                b.pt(a, 0.14, c + 1.05),
                b.pt(a, 0.36, c),
                b.pt(a + 1.95, 0.36, c),
                b.pt(a + 1.95, 0.4, c),
                b.pt(a, 0.4, c),
              ]);
              b.col(PV, 0.24, 0.1);
              for (const [e0, e1] of [
                [0.03, 0.97],
                [0.98, 1.92],
              ])
                b.hex([
                  b.pt(a + e0, 0.115, c + 1.025),
                  b.pt(a + e1, 0.115, c + 1.025),
                  b.pt(a + e1, 0.152, c + 1.025),
                  b.pt(a + e0, 0.152, c + 1.025),
                  b.pt(a + e0, 0.37, c + 0.025),
                  b.pt(a + e1, 0.37, c + 0.025),
                  b.pt(a + e1, 0.4025, c + 0.025),
                  b.pt(a + e0, 0.4025, c + 0.025),
                ]);
            }
          continue;
        }
        if (h > 0.62 || !ok(u - 1.4, u + 1.4, v - 1.2, v + 1.2)) continue;
        const big = g.s >= 6;
        if (h < (big ? 0.14 : 0.05)) {
          b.col([0.44, 0.45, 0.45], 0.5, 0.2).box(u - 1.2, u + 1.2, 0.22, 1.55, v - 0.75, v + 0.75, true);
          b.col([0.05, 0.05, 0.05], 0.7)
            .pipe(u - 0.55, v, 1.55, 1.63, 0.42, 14)
            .pipe(u + 0.55, v, 1.55, 1.63, 0.42, 14);
          b.col([0.25, 0.25, 0.25], 0.7);
          for (let k = 0; k < 6; k++) b.box(u - 1.1, u + 1.1, 0.4 + k * 0.18, 0.46 + k * 0.18, v + 0.75, v + 0.765);
          b.box(u - 1.1, u - 0.9, 0, 0.22, v - 0.7, v + 0.7).box(u + 0.9, u + 1.1, 0, 0.22, v - 0.7, v + 0.7);
        } else if (h < (big ? 0.24 : 0.1)) {
          b.col([0.48, 0.49, 0.5], 0.35, 0.7)
            .box(u - 1.4, u + 1.4, 0.3, 0.72, v - 0.2, v + 0.2, true)
            .box(u + 1.0, u + 1.4, 0, 0.3, v - 0.2, v + 0.2);
        } else if (h < 0.36) {
          b.col([0.4, 0.4, 0.39], 0.5).box(u - 0.65, u + 0.65, 0, 0.25, v - 0.65, v + 0.65, true);
          b.col([0.38, 0.46, 0.48], 0.06).hex([
            b.pt(u - 0.55, 0.25, v + 0.55),
            b.pt(u + 0.55, 0.25, v + 0.55),
            b.pt(u + 0.3, 0.48, v + 0.3),
            b.pt(u - 0.3, 0.48, v + 0.3),
            b.pt(u - 0.55, 0.25, v - 0.55),
            b.pt(u + 0.55, 0.25, v - 0.55),
            b.pt(u + 0.3, 0.48, v - 0.3),
            b.pt(u - 0.3, 0.48, v - 0.3),
          ]);
        } else if (h < 0.47) {
          b.col(ZINK, 0.4, 0.5).pipe(u, v, 0, 0.75, 0.11, 9).pipe(u, v, 0.75, 0.9, 0.19, 9);
        } else if (h < 0.485 && g.ar > 150) {
          b.col([0.5, 0.5, 0.5], 0.4, 0.6).pipe(u, v, 0, 5.5, 0.05, 6);
          for (let k = 0; k < 4; k++)
            b.box(u - 0.6 + k * 0.06, u + 0.6 - k * 0.06, 3.6 + k * 0.45, 3.63 + k * 0.45, v - 0.015, v + 0.015, true);
          b.col([0.9, 0.05, 0.02], 0.4, 0, 1).box(u - 0.07, u + 0.07, 5.5, 5.64, v - 0.07, v + 0.07);
        }
      }
  }
}
let DAKEN = null;
/** geeft de driehoeken van de niet te steile daken, eenmalig berekend */
export const daken = () => {
    if (!DAKEN) {
      const D = TGL.dak || [];
      DAKEN = [];
      for (let i = 0; i < D.length; i += 15)
        if (D[i + 10] > 0.2)
          DAKEN.push([
            [D[i], D[i + 1], D[i + 2]],
            [D[i + 3], D[i + 4], D[i + 5]],
            [D[i + 6], D[i + 7], D[i + 8]],
          ]);
    }
    return DAKEN;
  },
  /** wist de onthouden daken zodat ze opnieuw worden berekend */
  dakenOpnieuw = () => {
    DAKEN = null;
  };
