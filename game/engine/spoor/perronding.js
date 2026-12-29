// Wat er op een perron staat: lampen, banken, abri's, prullenbakken, dienstregelingborden en de kap.
// Plaatsen gaan via P.D(v, y, u): v dwars op het spoor, y de hoogte, u langs het spoor. y0 is de bovenkant van het perron.
import { S } from './vel.js';

export const STAAL = [0.055, 0.075, 0.1];
const ZILVER = [0.36, 0.38, 0.39],
  HOUT = [0.3, 0.165, 0.075],
  WIT = [0.6, 0.6, 0.57],
  BLAUW = [0.012, 0.045, 0.16],
  GEEL = [0.62, 0.41, 0.02],
  BETON = [0.32, 0.315, 0.3],
  RUIT = [0.3, 0.38, 0.4];

/** een vlak dat licht geeft; sterk is hoeveel */
export function lamp(V, p, l, b, h, sterk, hg = 0.05) {
  const n = V.aantal;
  V.kleur([1, 0.92, 0.78], S.licht).doos(p[0], p[1], p[2], l, hg, b, h, true);
  for (let i = n; i < V.aantal; i++) V.s[i * 3 + 1] = sterk;
}
/** lantaarn: voet, taps toelopende mast en aan weerskanten een platte arm met licht eronder */
export function lantaarn(V, P, y0, v, u, twee = true) {
  const h = P.p.h;
  V.kleur(STAAL, S.metaal)
    .doos(...P.D(v, y0, u), 0.26, 0.05, 0.26, h)
    .doos(...P.D(v, y0, u), 0.15, 1.1, 0.15, h)
    .doos(...P.D(v, y0 + 1.1, u), 0.1, 3.5, 0.1, h);
  for (const k of twee ? [1, -1] : [1]) {
    V.kleur(STAAL, S.metaal).staaf(P.D(v, y0 + 4.42, u), P.D(v + k * 0.5, y0 + 4.62, u), 0.03);
    V.doos(...P.D(v + k * 0.85, y0 + 4.6, u), 0.24, 0.07, 0.86, h, true);
    lamp(V, P.D(v + k * 0.85, y0 + 4.575, u), 0.17, 0.7, h, 1.3, 0.024);
  }
}
/** bank met houten latten op stalen poten; k: naar welke kant de rug wijst */
export function bank(V, P, y0, v, u, k = 1, l = 1.8) {
  const h = P.p.h;
  V.kleur(HOUT, S.effen);
  for (const d of [-0.12, 0.12]) V.doos(...P.D(v + d * k, y0 + 0.43, u), l, 0.045, 0.22, h);
  for (const e of [0.6, 0.78]) V.doos(...P.D(v + k * (0.2 + e * 0.1), y0 + e, u), l, 0.13, 0.04, h);
  V.kleur(STAAL, S.metaal);
  for (const e of [-0.42, 0.42]) {
    V.doos(...P.D(v, y0, u + e * l), 0.06, 0.43, 0.08, h);
    V.doos(...P.D(v, y0 + 0.39, u + e * l), 0.06, 0.05, 0.46, h);
    V.staaf(P.D(v + k * 0.2, y0 + 0.4, u + e * l), P.D(v + k * 0.3, y0 + 0.93, u + e * l), 0.025);
  }
}
export function prullenbak(V, P, y0, v, u) {
  const h = P.p.h;
  V.kleur(ZILVER, S.metaal).doos(...P.D(v, y0 + 0.12, u), 0.42, 0.78, 0.42, h);
  V.kleur(BLAUW, S.effen).doos(...P.D(v, y0 + 0.9, u), 0.46, 0.14, 0.46, h);
  V.kleur([0.02, 0.02, 0.022], S.effen).doos(...P.D(v, y0, u), 0.34, 0.12, 0.34, h);
  for (const k of [1, -1]) V.doos(...P.D(v + k * 0.205, y0 + 0.62, u), 0.26, 0.14, 0.02, h);
}
/** gele borden met de vertrektijden, tussen twee poten */
export function reisbord(V, P, y0, v, u) {
  const h = P.p.h;
  V.kleur(STAAL, S.metaal);
  for (const e of [-0.72, 0.72]) V.doos(...P.D(v, y0, u + e), 0.06, 2.1, 0.06, h);
  V.doos(...P.D(v, y0 + 1.98, u), 1.5, 0.1, 0.12, h, true);
  for (const e of [-0.35, 0.35]) {
    V.kleur(GEEL, S.effen).doos(...P.D(v, y0 + 0.82, u + e), 0.62, 1.1, 0.05, h, true);
    /* de regels tekst: van een afstand donkere streepjes */ V.kleur([0.05, 0.05, 0.05], S.effen);
    for (const k of [1, -1])
      for (let i = 0; i < 7; i++)
        V.doos(...P.D(v + k * 0.027, y0 + 0.94 + i * 0.12, u + e), 0.5 - ((i * 37) % 5) * 0.03, i === 6 ? 0.09 : 0.045, 0.004, h); // prettier-ignore
  }
}
/** wachthuisje: glazen achterwand en zijkanten, een plat dak en een bank erin; k: aan welke kant de achterwand staat */
export function abri(V, P, y0, v, u, k = 1) {
  const h = P.p.h,
    l = 4.6,
    d = 1.5,
    glas = (dv, du, a, b) => {
      V.kleur(RUIT, S.glas).doos(...P.D(v + dv, y0 + 0.22, u + du), a, 1.95, b, h);
      V.kleur(WIT, S.effen).doos(...P.D(v + dv, y0 + 1.36, u + du), a + 0.01, 0.07, b + 0.01, h);
    };
  glas((k * d) / 2, 0, l, 0.03);
  for (const e of [-1, 1]) glas(k * 0.32, (e * l) / 2, 0.03, 0.86);
  V.kleur(STAAL, S.metaal);
  for (const e of [-0.5, -0.17, 0.17, 0.5]) V.doos(...P.D(v + (k * d) / 2, y0, u + e * l), 0.07, 2.4, 0.07, h);
  for (const e of [-0.5, 0.5]) V.doos(...P.D(v - k * 0.12, y0, u + e * l), 0.07, 2.4, 0.07, h);
  V.doos(...P.D(v, y0 + 2.38, u), l + 0.5, 0.16, d + 0.7, h, true);
  V.kleur(ZILVER, S.metaal).doos(...P.D(v, y0 + 2.54, u), l + 0.3, 0.04, d + 0.5, h);
  lamp(V, P.D(v, y0 + 2.36, u), l * 0.7, 0.1, h, 1.4, 0.022);
  bank(V, P, y0, v + k * 0.38, u, k, 2.6);
}
/** kap van perron: dunne liggers op een rij palen, een dak dat naar buiten oploopt, houten onderkant en lichtlijnen */
export function kapdeel(V, A, B, y, v, b, st, licht) {
  const m = b / 2,
    h = A.p.h,
    H = 3.35,
    dak = (v0, h0, v1, h1) => {
      const o = v1 < v0 ? 1 : -1,
        vlak = (p, q, r, s, uv) => (o > 0 ? V.vier(p, q, r, s, uv) : V.vier(s, r, q, p, uv && uv.slice().reverse()));
      V.kleur(ZILVER, S.metaal);
      vlak(A.D(v1, y(A) + h1 + 0.16), A.D(v0, y(A) + h0 + 0.16), B.D(v0, y(B) + h0 + 0.16), B.D(v1, y(B) + h1 + 0.16));
      V.kleur([0.62, 0.55, 0.42], S.effen);
      vlak(B.D(v1, y(B) + h1), B.D(v0, y(B) + h0), A.D(v0, y(A) + h0), A.D(v1, y(A) + h1));
    };
  /* beide helften lopen naar de rand toe een halve meter op */ dak(v, H, v + m, H + 0.42);
  dak(v, H, v - m, H + 0.42);
  for (const k of [1, -1]) {
    const w = v + k * m,
      F = [A.D(w, y(A) + H + 0.34), B.D(w, y(B) + H + 0.34), B.D(w, y(B) + H + 0.66), A.D(w, y(A) + H + 0.66)];
    V.kleur(BLAUW, S.metaal)
      .vier(...F)
      .vier(...F.slice().reverse());
  }
  V.kleur(STAAL, S.metaal);
  if (!licht) V.doos(...A.D(v, y(A), 0), 0.34, 0.06, 0.34, h);
  V.doos(...A.D(v, y(A), 0), 0.2, H, 0.2, h);
  for (const k of [1, -1]) {
    V.staaf(A.D(v, y(A) + H - 0.75), A.D(v + k * m * 0.55, y(A) + H + 0.17), 0.05);
    V.staaf(A.D(v, y(A) + H - 0.06), A.D(v + k * m, y(A) + H + 0.36), 0.06);
    if (!licht) V.staaf(A.D(v + k * m * 0.62, y(A) + H + 0.22), B.D(v + k * m * 0.62, y(B) + H + 0.22), 0.04);
    lamp(V, A.D(v + k * m * 0.42, y(A) + H + 0.1, st / 2), st * 0.62, 0.09, h, 1.7, 0.05);
  }
  V.kleur(STAAL, S.metaal).staaf(A.D(v, y(A) + H - 0.05), B.D(v, y(B) + H - 0.05), 0.07);
}
/** hangbord op twee poten, bijvoorbeeld voor de stationsnaam: geeft de hoogte van het midden terug */
export function bordpoten(V, P, y0, v, u, b) {
  V.kleur(STAAL, S.metaal);
  for (const e of [-1, 1]) V.doos(...P.D(v, y0, u + e * (b / 2 + 0.04)), 0.08, 2.8, 0.08, P.p.h);
  V.doos(...P.D(v, y0 + 2.11, u), b, 0.68, 0.07, P.p.h, true);
  return y0 + 2.45;
}
/** betonnen plantenbak met een lage haag */
export function plantenbak(V, P, y0, v, u) {
  V.kleur(BETON, S.effen).doos(...P.D(v, y0, u), 1.8, 0.5, 0.7, P.p.h);
  V.kleur([0.035, 0.075, 0.02], S.gras).doos(...P.D(v, y0 + 0.42, u), 1.6, 0.5, 0.52, P.p.h);
}
