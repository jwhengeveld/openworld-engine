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
/** wanden van de open bak waarin het spoor naar een tunnel afdaalt, van a tot b; op(s).w = [links, rechts] */
export function bakdeel(V, a, b, op) {
  for (let s = a; s < b - 0.01; s += 10) {
    const A = op(s),
      B = op(Math.min(b, s + 10)),
      R = 1.05;
    V.kleur([0.2, 0.185, 0.17], S.effen);
    V.vier(A.D(A.w[1], A.z - 0.27), B.D(B.w[1], B.z - 0.27), B.D(B.w[0], B.z - 0.27), A.D(A.w[0], A.z - 0.27));
    V.kleur(BETON, S.effen);
    for (const [k, i] of [
      [1, 0],
      [-1, 1],
    ]) {
      const F = (p, q, r, t) => (k > 0 ? V.vier(q, p, t, r) : V.vier(p, q, r, t)),
        [u, w] = [A.w[i], B.w[i]];
      F(B.D(w, B.z - 0.8), A.D(u, A.z - 0.8), A.D(u, R), B.D(w, R));
      F(A.D(u + k * 0.35, -0.4), B.D(w + k * 0.35, -0.4), B.D(w + k * 0.35, R), A.D(u + k * 0.35, R));
      F(B.D(w, R), A.D(u, R), A.D(u + k * 0.35, R), B.D(w + k * 0.35, R));
    }
  }
}
/** een tunnel onder de grond: vloer, twee wanden, een plafond met lampen, en een betonnen rand boven de mond */
function dieptunnel(V, q, a, b, op, licht) {
  const H = 6.6;
  for (let s = a; s < b - 0.01; s += 10) {
    const e = Math.min(b, s + 10),
      A = op(s),
      B = op(e);
    V.kleur([0.17, 0.16, 0.15], S.effen);
    V.vier(A.D(A.w[1], A.z - 0.27), B.D(B.w[1], B.z - 0.27), B.D(B.w[0], B.z - 0.27), A.D(A.w[0], A.z - 0.27));
    /* bij een perron lichte tegels op de wand, met een gekleurde band */
    const st = A.st || B.st,
      band = (y0, y1, kl) => {
        V.kleur(kl, S.effen);
        V.vier(B.D(B.w[1], B.z + y0), A.D(A.w[1], A.z + y0), A.D(A.w[1], A.z + y1), B.D(B.w[1], B.z + y1));
        V.vier(A.D(A.w[0], A.z + y0), B.D(B.w[0], B.z + y0), B.D(B.w[0], B.z + y1), A.D(A.w[0], A.z + y1));
      };
    if (st) {
      band(-0.8, 3.6, [0.52, 0.51, 0.47]);
      band(3.6, 4.1, [0.05, 0.22, 0.22]);
      band(4.1, H, [0.42, 0.415, 0.39]);
    } else band(-0.8, H, [0.24, 0.238, 0.23]);
    V.kleur(st ? [0.4, 0.4, 0.38] : [0.2, 0.2, 0.195], S.effen);
    V.vier(B.D(B.w[1], B.z + H), A.D(A.w[1], A.z + H), A.D(A.w[0], A.z + H), B.D(B.w[0], B.z + H));
    const nr = Math.floor(s / 10),
      lamp = (v, y, l, br) => {
        const m = V.aantal,
          [x, , z] = A.D(v, 0);
        V.kleur([1, 0.9, 0.74], S.licht).doos(x, A.z + y, z, l, 0.1, br, A.p.h, true);
        for (let i = m; i < V.aantal; i++) V.s[i * 3 + 1] = st ? 1.9 : 2.2;
      };
    if (st) for (const v of st) lamp(v, H - 0.16, 5, 0.3);
    else if (nr % (licht ? 4 : 2) === 0) for (const k of [0, 1]) lamp(A.w[k] + (k ? 0.1 : -0.1), 3.6, 1.3, 0.12);
  }
  for (const [s, k] of [
    [q.a, -1],
    [q.b, 1],
  ]) {
    if (s < a - 0.01 || s > b + 0.01) continue;
    const Q = op(s),
      [l, r] = Q.w,
      F = (y0, y1, u, om) => {
        const L = [Q.D(l, y0, u), Q.D(r, y0, u), Q.D(r, y1, u), Q.D(l, y1, u)];
        V.kleur(BETON, S.effen).vier(...(k < 0 !== om ? L.reverse() : L));
      };
    F(Q.z + H, 1.05, 0, false);
    F(-0.4, 1.05, -k * 0.4, true);
    const T = [Q.D(l, 1.05), Q.D(r, 1.05), Q.D(r, 1.05, -k * 0.4), Q.D(l, 1.05, -k * 0.4)];
    V.vier(...(k < 0 ? T : T.reverse()));
  }
}
/** een korte onderdoorgang: twee wanden, een dak met lampen, en gras eroverheen. Een lange tunnel ligt onder de grond */
export function tunneldeel(V, q, a, b, op, licht) {
  if (q.diep) return dieptunnel(V, q, a, b, op, licht);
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
