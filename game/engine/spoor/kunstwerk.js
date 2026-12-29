// Bruggen, viaducten en tunnels in de spoorlijn. Wordt per stuk spoor aangeroepen en bouwt alleen het deel dat daarin valt.
import { S } from './vel.js';

const BETON = [0.36, 0.355, 0.34],
  GROEN = [0.15, 0.2, 0.185];
const elke = (a, b, stap, van, f) => {
  for (let s = van + Math.ceil((a - van) / stap - 1e-6) * stap; s < b; s += stap) f(s);
};

/** het stuk van a tot b van brug q; op(s) geeft { p, D, sp, z } */
export function brugdeel(V, q, a, b, op, licht) {
  const L = q.b - q.a,
    groot = L > 280 && !q.perrons?.length,
    dik = L > 60 ? 1.3 : 0.7,
    stap = licht ? 20 : 10;
  for (let s = a; s < b - 0.01; s += stap) {
    const e = Math.min(b, s + stap),
      A = op(s),
      B = op(e),
      ran = Q => [Math.max(...Q.sp) + 2.9, Math.min(...Q.sp) - 2.9],
      [la, ra] = ran(A),
      [lb, rb] = ran(B);
    V.kleur(groot ? GROEN : BETON, S.effen);
    V.vier(A.D(ra, A.z - 0.3), B.D(rb, B.z - 0.3), B.D(lb, B.z - 0.3), A.D(la, A.z - 0.3));
    V.vier(B.D(rb, B.z - 0.3 - dik), A.D(ra, A.z - 0.3 - dik), A.D(la, A.z - 0.3 - dik), B.D(lb, B.z - 0.3 - dik));
    V.vier(A.D(ra, A.z - 0.3 - dik), B.D(rb, B.z - 0.3 - dik), B.D(rb, B.z + 0.25), A.D(ra, A.z + 0.25));
    V.vier(B.D(lb, B.z - 0.3 - dik), A.D(la, A.z - 0.3 - dik), A.D(la, A.z + 0.25), B.D(lb, B.z + 0.25));
    V.vier(B.D(rb + 0.2, B.z - 0.3), A.D(ra + 0.2, A.z - 0.3), A.D(ra, A.z + 0.25), B.D(rb, B.z + 0.25));
    V.vier(A.D(la - 0.2, A.z - 0.3), B.D(lb - 0.2, B.z - 0.3), B.D(lb, B.z + 0.25), A.D(la, A.z + 0.25));
    // leuning, maar niet over een perron
    if (q.perrons?.some(([v, w]) => e > v && s < w)) continue;
    V.kleur([0.3, 0.32, 0.31], S.metaal);
    for (const [u, w] of [
      [la, lb],
      [ra, rb],
    ]) {
      // prettier-ignore
      V.staaf(A.D(u, A.z + 1.15), B.D(w, B.z + 1.15), 0.03);
      V.staaf(A.D(u, A.z + 0.7), B.D(w, B.z + 0.7), 0.02);
      if (!licht) V.staaf(A.D(u, A.z + 0.2), A.D(u, A.z + 1.15), 0.03);
    }
  }
  // pijlers
  const veld = groot ? 62 : 24,
    n = Math.max(1, Math.round(L / veld));
  for (let i = 0; i <= n; i++) {
    const s = q.a + (L * i) / n;
    if (s < a || s >= b) continue;
    const Q = op(s),
      l = Math.max(...Q.sp),
      r = Math.min(...Q.sp),
      eind = !i || i === n,
      w = l - r + (eind ? 7 : 4.6),
      [x, , y] = Q.D((l + r) / 2, 0);
    if (Q.z - 0.3 - dik < 0) continue;
    V.kleur(BETON, S.effen).doos(x, -5, y, groot ? 3.2 : 1.2, Q.z + 4.7 - dik, w, Q.p.h);
  }
  if (!groot) return;
  // ---- het vakwerk over de rivier: wie uit het raam kijkt ziet de schuine staven langskomen
  const van = q.a + L * 0.16,
    tot = q.b - L * 0.16,
    vakken = Math.max(1, Math.round((tot - van) / 120)),
    veldL = (tot - van) / vakken,
    H = 9.5,
    st = veldL / Math.round(veldL / 10);
  V.kleur(GROEN, S.metaal);
  elke(Math.max(a, van), Math.min(b, tot), st, van, s => {
    const w = (((s - van) % veldL) + veldL) % veldL,
      i = Math.round(w / st),
      m = Math.round(veldL / st),
      A = op(s),
      B = op(s + st),
      lv = Q => Math.max(...Q.sp) + 3.05,
      rv = Q => Math.min(...Q.sp) - 3.05,
      begin = i === 0 || i === m,
      eind = i === m - 1;
    for (const f of [lv, rv]) {
      if (begin) V.staaf(A.D(f(A), A.z), B.D(f(B), B.z + H), 0.26);
      else {
        V.staaf(A.D(f(A), A.z), A.D(f(A), A.z + H), 0.13);
        if (eind) V.staaf(A.D(f(A), A.z + H), B.D(f(B), B.z), 0.26);
        else {
          V.staaf(A.D(f(A), A.z + H), B.D(f(B), B.z + H), 0.24);
          V.staaf(i & 1 ? A.D(f(A), A.z + H) : A.D(f(A), A.z), i & 1 ? B.D(f(B), B.z) : B.D(f(B), B.z + H), 0.15);
        }
      }
    }
    if (!begin) {
      V.staaf(A.D(lv(A), A.z + H), A.D(rv(A), A.z + H), 0.16);
      if (!eind && !licht) V.staaf(A.D(lv(A), A.z + H), B.D(rv(B), B.z + H), 0.07);
    }
  });
}
/** een tunnel: twee wanden, een dak met lampen, en gras eroverheen */
export function tunneldeel(V, q, a, b, op, licht) {
  if (q.b - q.a < 25) return;
  for (let s = a; s < b - 0.01; s += 20) {
    const e = Math.min(b, s + 20),
      A = op(s),
      B = op(e),
      l = Q => Math.max(...Q.sp) + 3.4,
      r = Q => Math.min(...Q.sp) - 3.4,
      H = 7.6;
    V.kleur([0.2, 0.2, 0.195], S.effen);
    V.vier(A.D(r(A), A.z - 0.8), B.D(r(B), B.z - 0.8), B.D(r(B), B.z + H), A.D(r(A), A.z + H));
    V.vier(B.D(l(B), B.z - 0.8), A.D(l(A), A.z - 0.8), A.D(l(A), A.z + H), B.D(l(B), B.z + H));
    V.vier(A.D(l(A), A.z - 0.8), B.D(l(B), B.z - 0.8), B.D(l(B), B.z + H), A.D(l(A), A.z + H));
    V.vier(B.D(r(B), B.z - 0.8), A.D(r(A), A.z - 0.8), A.D(r(A), A.z + H), B.D(r(B), B.z + H));
    V.vier(B.D(r(B), B.z + H), A.D(r(A), A.z + H), A.D(l(A), A.z + H), B.D(l(B), B.z + H));
    V.kleur([0.072, 0.098, 0.036], S.gras);
    V.vier(A.D(r(A), A.z + H + 0.3), B.D(r(B), B.z + H + 0.3), B.D(l(B), B.z + H + 0.3), A.D(l(A), A.z + H + 0.3));
    V.vier(A.D(r(A) - 15, -0.3), B.D(r(B) - 15, -0.3), B.D(r(B), B.z + H + 0.3), A.D(r(A), A.z + H + 0.3));
    V.vier(B.D(l(B) + 15, -0.3), A.D(l(A) + 15, -0.3), A.D(l(A), A.z + H + 0.3), B.D(l(B), B.z + H + 0.3));
    if (!licht || Math.round(s / 20) & 1)
      for (const v of [l(A) - 0.1, r(A) + 0.1]) {
        const m = V.aantal,
          [x, , y] = A.D(v, 0);
        V.kleur([1, 0.86, 0.66], S.licht).doos(x, A.z + 3.6, y, 1.3, 0.14, 0.12, A.p.h);
        for (let i = m; i < V.aantal; i++) V.s[i * 3 + 1] = 2.4;
      }
  }
  for (const [s, k] of [
    [q.a, -1],
    [q.b, 1],
  ]) {
    // prettier-ignore
    if (s < a - 0.01 || s > b + 0.01) continue;
    const Q = op(s),
      l = Math.max(...Q.sp) + 3.4,
      r = Math.min(...Q.sp) - 3.4,
      h = Q.z + 7.6;
    V.kleur(BETON, S.effen);
    const vlak = (v0, y0, v1, y1) => {
      const F = [Q.D(v0, y0), Q.D(v1, y0), Q.D(v1, y1), Q.D(v0, y1)];
      V.vier(...(k < 0 ? F.reverse() : F));
    };
    vlak(l, h, r, h + 1);
    for (const [v, w] of [
      [l, 15],
      [r, -15],
    ]) {
      // prettier-ignore
      const F = [Q.D(v, -0.3), Q.D(v + w, -0.3), Q.D(v, h + 1)];
      V.drie(...(w > 0 === k < 0 ? F : F.reverse()));
      V.drie(...(w > 0 === k < 0 ? F : F.reverse()));
    }
  }
}
