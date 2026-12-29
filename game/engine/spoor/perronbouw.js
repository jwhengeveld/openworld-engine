// Perrons met alles erop: tegels met een geleidelijn, een kap op palen, lampen, bankjes, hekken en de naamborden.
// Wordt gebruikt langs de lijn (stukken van honderdtwintig meter) en voor een station in de stad.
import { S } from './vel.js';
import { STAAL, bank, lantaarn, prullenbak, reisbord, abri, kapdeel, bordpoten, plantenbak } from './perronding.js';

const HOOG = 0.76,
  RAND = 1.62;
const TEGEL = [0.3, 0.292, 0.278],
  BETON = [0.34, 0.335, 0.32];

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
  V.kleur(BETON, S.effen);
  /* de plaat steekt een stukje over, met een donkere wand eronder */ const n = v + k * 0.16,
    r = 0.17;
  F(A.D(v, y(A)), B.D(v, y(B)), B.D(v, y(B) - r), A.D(v, y(A) - r));
  F(A.D(v, y(A) - r), B.D(v, y(B) - r), B.D(n, y(B) - r), A.D(n, y(A) - r));
  V.kleur([0.2, 0.195, 0.185], S.effen);
  F(A.D(n, y(A) - r), B.D(n, y(B) - r), B.D(n, B.z - 0.8), A.D(n, A.z - 0.8));
  V.kleur(BETON);
  const diep = Q => (tweeranden ? Q.z - 0.8 : Math.min(-0.3, Q.z - 0.8));
  F(A.D(w, diep(A)), B.D(w, diep(B)), B.D(w, y(B)), A.D(w, y(A)));
}
/** kopse kant van een perron op Q, met een hellinkje naar beneden */
function kop(V, Q, v, k, b, kant) {
  const y = Q.z + HOOG,
    F = [Q.D(v, y), Q.D(v + k * b, y), Q.D(v + k * b, Q.z - 0.6, kant * 7), Q.D(v, Q.z - 0.6, kant * 7)];
  V.kleur(BETON, S.effen).vier(...(k * kant > 0 ? F : F.reverse()));
}
/** kap van s0 tot s1, in stukken van negen meter */
function kap(V, op, s0, s1, v, b, a, e, licht) {
  const st = 9;
  for (let s = s0; s < s1 - 0.1; s += st)
    if (s >= a && s < e) kapdeel(V, op(s), op(s + st), Q => Q.z + HOOG, v, b, st, licht);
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
      const P = Q(s);
      lantaarn(V, P, P.z + HOOG, mv(P) + (r.eiland ? 0 : r.k * 0.9), 0);
    }
    for (let s = s0 + 22; s < s1 - 10; s += 44) {
      if (s < a || s >= b) continue;
      const P = Q(s),
        v = mv(P);
      const y = P.z + HOOG,
        nr = Math.round((s - s0 - 22) / 44),
        buiten = Math.abs(s - q.s) > m + 3;
      /* buiten de kap een wachthuisje, eronder banken */ if (buiten && nr % 2 === 0)
        abri(V, P, y, v + 0.7 * r.k, -4, r.k); // prettier-ignore
      else bank(V, P, y, v + 0.95 * r.k, 2, r.k);
      prullenbak(V, P, y, v + 0.8 * r.k, buiten && nr % 2 === 0 ? -0.9 : 3.6);
      if (nr % 2) reisbord(V, P, y, v + 0.7 * r.k, -2.4);
      else if (buiten && !licht) plantenbak(V, P, y, v + 1.1 * r.k, 17);
      const hoog = bordpoten(V, P, y, v, 7, 2.7);
      for (const e of [1, -1])
        borden.push({ soort: 'naam', tekst: q.naam, p: P.D(v - e * 0.05, hoog, 7), h: P.p.h + (e * Math.PI) / 2, b: 2.7, hg: 0.55 }); // prettier-ignore
      // spoornummer en klok hangen dwars op het spoor, zodat je ze ziet als je over het perron loopt
      for (const f of [0, 1]) {
        const h = P.p.h + f * Math.PI,
          d = f ? 0.05 : -0.05,
          spoor = q.nr?.[r.v(P) > 0 ? 1 : -1];
        if (spoor && +spoor < 12)
          borden.push({ soort: 'spoor', tekst: spoor, p: P.D(v, y + 2.55, 12 + d), h, b: 0.6, hg: 0.6 });
        borden.push({ soort: 'klok', tekst: '', p: P.D(v + r.k * 0.75, y + 2.55, 12 + d), h, b: 0.62, hg: 0.62 });
        borden.push({ soort: 'trein', tekst: '', p: P.D(v + r.k * 0.36, y + 3.0, 12 + d), h, b: 1.45, hg: 0.36 });
      }
      V.kleur(STAAL, S.metaal).doos(...P.D(v + r.k * 0.36, y + 2.8, 12), 0.07, 0.4, 1.5, P.p.h, true);
      V.kleur(STAAL, S.metaal).doos(...P.D(v + r.k * 0.36, y, 12), 0.07, 2.8, 0.09, P.p.h);
    }
  }
}
