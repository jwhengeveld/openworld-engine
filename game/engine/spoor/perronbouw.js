// Perrons met alles erop: tegels met een geleidelijn, een kap op palen, lampen, bankjes, hekken en de naamborden.
// Wordt gebruikt langs de lijn (stukken van honderdtwintig meter) en voor een station in de stad.
import { S } from './vel.js';

const HOOG = 0.76,
  RAND = 1.62;
const TEGEL = [0.27, 0.265, 0.255],
  STAAL = [0.13, 0.17, 0.18],
  HOUT = [0.3, 0.17, 0.08];

/** Eén recht stukje perron tussen A en B; van v (de rand langs het spoor) naar buiten over `b` meter, k is de kant */
export function vloer(V, A, B, v, k, b, tweeranden) {
  const w = v + k * b,
    y = Q => Q.z + HOOG,
    F = (p, q, r, s, uv) => (k < 0 ? V.vier(p, q, r, s, uv) : V.vier(s, r, q, p, uv && [uv[3], uv[2], uv[1], uv[0]])),
    half = tweeranden ? b / 2 : b;
  V.kleur(TEGEL, S.perron);
  const vlak = (v0, v1, u0, u1) => F(A.D(v1, y(A)), B.D(v1, y(B)), B.D(v0, y(B)), A.D(v0, y(A)), [[u1, A.s], [u1, B.s], [u0, B.s], [u0, A.s]]); // prettier-ignore
  vlak(v, v + k * half, 0, half);
  if (tweeranden) vlak(w - k * half, w, half, 0);
  V.kleur([0.33, 0.33, 0.32], S.effen);
  F(A.D(v, y(A)), B.D(v, y(B)), B.D(v, B.z - 0.8), A.D(v, A.z - 0.8));
  const diep = Q => (tweeranden ? Q.z - 0.8 : Math.min(-0.3, Q.z - 0.8));
  F(A.D(w, diep(A)), B.D(w, diep(B)), B.D(w, y(B)), A.D(w, y(A)));
}
/** kopse kant van een perron op Q, met een hellinkje naar beneden */
function kop(V, Q, v, k, b, kant) {
  const y = Q.z + HOOG,
    F = [Q.D(v, y), Q.D(v + k * b, y), Q.D(v + k * b, Q.z - 0.6, kant * 7), Q.D(v, Q.z - 0.6, kant * 7)];
  V.kleur([0.33, 0.33, 0.32], S.effen).vier(...(k * kant > 0 ? F : F.reverse()));
}
/** kap van `lang` meter rond het midden: palen, een licht oplopend dak en lampen eronder */
function kap(V, op, s0, s1, v, b, a, e, licht) {
  const stap = 9;
  for (let s = s0; s < s1 - 0.1; s += stap) {
    if (s < a || s >= e) continue;
    const A = op(s),
      B = op(s + stap),
      y = Q => Q.z + HOOG + 3.3,
      m = b / 2;
    V.kleur([0.34, 0.36, 0.36], S.metaal);
    const dak = (v0, y0, v1, y1) => {
      V.vier(A.D(v1, y(A) + y1), B.D(v1, y(B) + y1), B.D(v0, y(B) + y0), A.D(v0, y(A) + y0));
      V.vier(
        B.D(v1, y(B) + y1 - 0.12),
        A.D(v1, y(A) + y1 - 0.12),
        A.D(v0, y(A) + y0 - 0.12),
        B.D(v0, y(B) + y0 - 0.12)
      );
    };
    dak(v + m, 0.45, v, 0);
    dak(v, 0, v - m, 0.45);
    for (const w of [m, -m]) {
      const f = [A.D(v + w, y(A) + 0.2), B.D(v + w, y(B) + 0.2), B.D(v + w, y(B) + 0.5), A.D(v + w, y(A) + 0.5)];
      V.kleur(STAAL, S.metaal).vier(...f);
      V.vier(...f.reverse());
    }
    V.kleur(STAAL, S.metaal);
    const [x, , z] = A.D(v, 0);
    V.doos(x, A.z + HOOG, z, 0.18, 3.3, 0.18, A.p.h);
    V.staaf(A.D(v, y(A) - 0.9), A.D(v + m * 0.8, y(A) + 0.25), 0.05);
    V.staaf(A.D(v, y(A) - 0.9), A.D(v - m * 0.8, y(A) + 0.25), 0.05);
    if (!licht || Math.round(s / stap) & 1) {
      const n = V.aantal,
        [lx, , lz] = A.D(v, 0, stap / 2);
      V.kleur([1, 0.9, 0.74], S.licht).doos(lx, y(A) - 0.14, lz, 1.4, 0.07, 0.2, A.p.h);
      for (let i = n; i < V.aantal; i++) V.s[i * 3 + 1] = 1.6;
    }
  }
}
function bank(V, Q, v, u) {
  const y = Q.z + HOOG,
    [x, , z] = Q.D(v, 0, u);
  V.kleur(HOUT, S.effen).doos(x, y + 0.42, z, 1.8, 0.07, 0.46, Q.p.h);
  V.doos(...Q.D(v + 0.22, y + 0.6, u), 1.8, 0.4, 0.06, Q.p.h);
  V.kleur(STAAL, S.metaal);
  for (const e of [-0.75, 0.75]) V.doos(...Q.D(v, y, u + e), 0.07, 0.42, 0.4, Q.p.h);
}
/** alles van station q (strook.js: Sporen) dat tussen a en b ligt */
export function perrondeel(V, q, a, b, op, borden, licht) {
  const s0 = q.s - q.half,
    s1 = q.s + q.half,
    Q = s => Object.assign(op(s), { s }),
    rij = [];
  rij.push({ k: q.kant, v: () => q.kant * RAND, b: q.eiland ? 6 : 5, eiland: q.eiland });
  if (q.over) rij.push({ k: 1, v: P => Math.max(...P.sp) + RAND, b: 4.6 });
  for (const r of rij) {
    const st = 10;
    for (let s = s0; s < s1 - 0.1; s += st) {
      if (s < a || s >= b) continue;
      const A = Q(s),
        B = Q(Math.min(s1, s + st));
      vloer(V, A, B, r.v(A), r.k, r.b, r.eiland);
      if (!r.eiland) {
        // hek aan de achterkant
        const w = Z => r.v(Z) + r.k * (r.b - 0.15);
        V.kleur(STAAL, S.metaal);
        for (const h of [0.55, 1.1]) V.staaf(A.D(w(A), A.z + HOOG + h), B.D(w(B), B.z + HOOG + h), 0.025);
        for (let u = 0; u < 10; u += licht ? 5 : 2.5)
          V.staaf(A.D(w(A), A.z + HOOG, u), A.D(w(A), A.z + HOOG + 1.1, u), 0.02);
      }
    }
    for (const [s, k] of [
      [s0, -1],
      [s1, 1],
    ])
      // prettier-ignore
      if (s >= a && s < b) {
        const P = Q(s);
        kop(V, P, r.v(P), r.k, r.b, k);
      }
    /* onder een grote kap (stationsbouw.js) is geen perronkap nodig */ const m =
        q.onder || q.soort?.kap ? 0 : Math.min(q.soort?.dak ?? 18, q.half * 0.8),
      mv = P => r.v(P) + r.k * r.b * 0.5;
    const P0 = Q(q.s),
      v0 = mv(P0);
    if (m) kap(V, s => Q(s), q.s - m, q.s + m, v0, r.b * 0.86, a, b, licht);
    for (let s = s0 + 14; s < s1; s += 28) {
      if (s < a || s >= b || Math.abs(s - q.s) < m) continue;
      /* onder de grond hangen de lampen aan het plafond (kunstwerk.js) */ if (q.onder) break;
      const P = Q(s),
        [x, , z] = P.D(mv(P), 0),
        y = P.z + HOOG;
      V.kleur(STAAL, S.metaal).doos(x, y, z, 0.12, 4.4, 0.12, P.p.h);
      const n = V.aantal;
      V.kleur([1, 0.9, 0.74], S.licht).doos(x, y + 4.4, z, 0.3, 0.1, 1.5, P.p.h);
      for (let i = n; i < V.aantal; i++) V.s[i * 3 + 1] = 1.3;
    }
    for (let s = s0 + 22; s < s1 - 10; s += 44) {
      if (s < a || s >= b) continue;
      const P = Q(s),
        v = mv(P);
      bank(V, P, v + 0.9 * r.k, 2);
      const y = P.z + HOOG;
      V.kleur(STAAL, S.metaal);
      for (const e of [-1, 1]) V.doos(...P.D(v, y, e * 1.35 + 7), 0.08, 2.75, 0.08, P.p.h);
      for (const e of [1, -1])
        borden.push({ soort: 'naam', tekst: q.naam, p: P.D(v - e * 0.05, y + 2.45, 7), h: P.p.h + (e * Math.PI) / 2, b: 2.7, hg: 0.55 }); // prettier-ignore
      // spoornummer en klok hangen dwars op het spoor, zodat je ze ziet als je over het perron loopt
      for (const f of [0, 1]) {
        const h = P.p.h + f * Math.PI,
          d = f ? 0.05 : -0.05,
          nr = q.nr?.[r.v(P) > 0 ? 1 : -1];
        if (nr && +nr < 12) borden.push({ soort: 'spoor', tekst: nr, p: P.D(v, y + 2.55, 12 + d), h, b: 0.6, hg: 0.6 });
        borden.push({ soort: 'klok', tekst: '', p: P.D(v + r.k * 0.75, y + 2.55, 12 + d), h, b: 0.62, hg: 0.62 });
      }
      V.kleur(STAAL, S.metaal).doos(...P.D(v + r.k * 0.36, y, 12), 0.07, 2.9, 0.09, P.p.h);
    }
  }
}
