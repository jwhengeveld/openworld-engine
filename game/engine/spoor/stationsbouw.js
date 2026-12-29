// Het station langs de lijn: gebouw, voorplein, fietsenstalling, grote kap, loopbrug of trappen met een lift. Alles volgt uit stationsoort.js.
// Maten: u langs het spoor vanaf het midden, w van het spoor af de stad in, y omhoog vanaf het land.
import { S } from './vel.js';
import { breedte, doorsnede, emplacement } from './emplacement.js';
import { HAL, MAAT, Raam } from './stationshal.js';

const WIT = [0.62, 0.6, 0.55],
  STAAL = [0.13, 0.17, 0.18],
  LICHT = [0.42, 0.45, 0.46],
  RUIT = [0.16, 0.24, 0.27],
  HOOG = 0.76,
  RAND = 1.62;

/** waar het gebouw staat: aan kant k (1 links), vanaf v0 meter van het eigen spoor, met de ruimte voor het plein erbij */
export function gebouwplek(q, sp) {
  const st = q.soort,
    [lang, diep, hoog] = MAAT[st?.hal || ''],
    E = breedte(q.plan, Math.max(lang, 18) / 2 + 9) /* het gebouw komt aan de kant met de minste sporen */,
    k = E[0] || E[1] ? (E[1] <= -E[0] ? 1 : -1) : q.over || q.kant > 0 ? 1 : -1,
    rand = k > 0 ? Math.max(0, ...sp) : Math.min(0, ...sp),
    perron = q.kant === k && !q.eiland ? 5 : q.over && k > 0 ? 4.6 : 0;
  /* boven een tunnel is de grond vrij: het gebouw staat meteen naast de trappen */ if (q.onder)
    return { k, v0: 9, lang, diep, hoog, plein: 24 };
  return {
    k,
    v0: Math.max(Math.abs(rand) + RAND + perron + 1.4, Math.abs(E[k > 0 ? 1 : 0]) + 1.6),
    lang,
    diep,
    hoog,
    plein: st?.maat === 'halte' ? 9 : 24,
  };
}
/** voorplein met tegels, banken, bomenbakken en de fietsen */
function plein(R, q, licht) {
  const l = Math.max(18, R.lang + 14),
    d = R.plein,
    m = R.pt(0, R.diep, -9),
    H = [R.pt(-l / 2, R.diep - 0.5, 0.08), R.pt(l / 2, R.diep - 0.5, 0.08), R.pt(l / 2, R.diep + d, 0.08), R.pt(-l / 2, R.diep + d, 0.08)]; // prettier-ignore
  R.V.kleur([0.25, 0.235, 0.22], S.perron);
  /* u vanaf 2, dan tekent het tegelpatroon geen perronrand */ R.vlak(H, m, [[2, 0], [2 + l, 0], [2 + l, d], [2, d]]); // prettier-ignore
  const n = licht ? Math.min(12, q.soort.fietsen) : q.soort.fietsen,
    per = Math.ceil(n / 2),
    u0 = -l / 2 + 3;
  for (let i = 0; i < n; i++) {
    const u = u0 + (i % per) * 0.55,
      w = R.diep + d - 3 - Math.floor(i / per) * 2.6;
    if (u > l / 2 - 2 || ((i * 7919 + q.soort.zaad * 1e4) | 0) % 5 === 0) continue;
    R.V.kleur([[0.04, 0.04, 0.045], [0.05, 0.08, 0.2], [0.22, 0.04, 0.03], [0.3, 0.3, 0.3]][(i * 5) & 3], S.metaal); // prettier-ignore
    for (const e of [-0.52, 0.52]) R.V.doos(...R.pt(u, w + e, 0.1), 0.05, 0.62, 0.62, R.h);
    R.V.staaf(R.pt(u, w - 0.5, 0.42), R.pt(u, w + 0.2, 0.85), 0.03);
    R.V.staaf(R.pt(u, w + 0.5, 0.42), R.pt(u, w + 0.42, 1.08), 0.03);
    R.V.staaf(R.pt(u, w - 0.1, 0.45), R.pt(u, w - 0.22, 0.98), 0.03);
  }
  /* dak boven de fietsen */ const lb = Math.min(l - 4, per * 0.55 + 1);
  R.blok(u0 + lb / 2 - 0.5, R.diep + d - 4.3, lb, 5.4, 2.45, 0.12, LICHT, S.metaal);
  for (const e of [0, lb - 1]) R.blok(u0 + e, R.diep + d - 4.3, 0.1, 0.1, 0, 2.45, STAAL, S.metaal);
  if (R.lang)
    for (const u of [-0.28, -0.14, 0.14, 0.28]) {
      R.blok(u * l, R.diep + d * 0.5, 2.2, 2.2, 0, 0.6, LICHT);
      R.blok(u * l, R.diep + d * 0.5, 1.8, 1.8, 0.5, 0.8, [0.035, 0.07, 0.02], S.gras);
    }
}
/** grote kap over alle sporen: bij een breed station meer bogen naast elkaar, met de palen op de perrons */
function grotekap(V, q, op, licht) {
  const L = Math.min(q.half * 0.8, 130),
    st = licht ? 20 : 10,
    soort = q.soort.kap,
    O = op(q.s),
    E = breedte(q.plan, L),
    a = Math.min(E[0], ...O.sp.map(v => v - 8.5)),
    b = Math.max(E[1], ...O.sp.map(v => v + 8.5)),
    grens = [a];
  for (const v of perronmiddens(q, O).sort((x, y) => x - y)) if (v - grens.at(-1) > 24 && b - v > 24) grens.push(v);
  grens.push(b);
  for (let g = 1; g < grens.length; g++) {
    const v0 = grens[g - 1],
      w = grens[g] - v0,
      n = licht ? 8 : 14,
      P = s => {
        const A = op(s);
        return Array.from({ length: n + 1 }, (_, i) => {
          const f = i / n,
            y = soort === 'boog' ? 5.6 + Math.sin(f * Math.PI) ** 0.7 * Math.min(14, 3 + w * 0.3) : soort === 'golf' ? 9.8 + Math.sin(s / 11) * 0.8 + Math.sin(f * Math.PI * 2 + s / 40) * 0.6 : 9.4 + Math.sin(f * Math.PI) * 0.7; // prettier-ignore
          return A.D(v0 + w * f, A.z + y);
        });
      };
    for (let s = q.s - L; s < q.s + L - 0.1; s += st) {
      const A = P(s),
        B = P(s + st);
      for (let i = 0; i < n; i++) {
        const dicht = soort === 'golf' || (soort === 'boog' && (i < 2 || i > n - 3));
        V.kleur(dicht ? WIT : [0.3, 0.38, 0.4], dicht ? S.effen : S.glas);
        const H = [A[i], B[i], B[i + 1], A[i + 1]],
          uv = [[s, i * 2], [s + st, i * 2], [s + st, i * 2 + 2], [s, i * 2 + 2]]; // prettier-ignore
        V.vier(...H, uv).vier(H[3], H[2], H[1], H[0], [uv[3], uv[2], uv[1], uv[0]]);
        V.kleur(STAAL, S.metaal).staaf(A[i], A[i + 1], 0.09);
      }
      const Q = op(s);
      V.staaf(Q.D(grens[g], Q.z - 0.5), A[n], 0.16);
      if (g === 1) V.staaf(Q.D(v0, Q.z - 0.5), A[0], 0.16);
    }
  }
}
/** trapgat met glazen hek en een lift, midden op een perron */
function trapgat(V, P, v, u) {
  const y = P.z + HOOG,
    B = (du, dv, l, hg, b, kl, soort, y0 = 0) => {
      const [x, , z] = P.D(v + dv, 0, u + du);
      V.kleur(kl, soort).doos(x, y + y0, z, l, hg, b, P.p.h);
    };
  B(0, 0, 8, 0.02, 1.9, [0.012, 0.012, 0.014], S.effen);
  for (const e of [-1, 1]) B(0, e, 8, 1.1, 0.06, RUIT, S.glas);
  B(4, 0, 0.06, 1.1, 2, RUIT, S.glas);
  B(8, 0, 2.1, 2.9, 1.9, RUIT, S.glas);
  B(8, 0, 2.3, 0.25, 2.1, LICHT, S.metaal, 2.9);
  B(8, 0, 0.12, 2.9, 2, STAAL, S.metaal);
}
/** van een perron in een tunnel naar de straat: een trap, een lift en een glazen huisje erboven */
function uitgang(V, P, v, licht) {
  const h = P.p.h,
    y0 = P.z + HOOG,
    n = licht ? 8 : 24,
    l = 13,
    d = (u, dv, y, a, hg, b, kl, soort) => V.kleur(kl, soort).doos(...P.D(v + dv, y, u), a, hg, b, h, true);
  for (let i = 0; i < n; i++) d(-8 + ((i + 0.5) * l) / n, -0.2, y0 + ((5.9 - 0.3) * (i + 0.4)) / n - 0.1, l / n + 0.02, 0.22, 1.9, [0.32, 0.32, 0.31], S.effen); // prettier-ignore
  for (const e of [-1.2, 0.8]) {
    V.kleur(STAAL, S.metaal).staaf(P.D(v + e, y0 + 1, -8), P.D(v + e, y0 + 6.6, 5), 0.04);
    V.staaf(P.D(v + e, y0, -8), P.D(v + e, y0 + 5.6, 5), 0.08);
  }
  d(8.5, 0, y0, 2.1, 5.84, 1.9, RUIT, S.glas);
  d(4, 0, 0.05, 15, 2.8, 3.4, RUIT, S.glas);
  d(4, 0, 2.85, 16, 0.25, 4.2, LICHT, S.metaal);
  for (const u of [-3.4, 1.5, 6.5, 11.4])
    for (const e of [-1.74, 1.74]) d(u, e, 0.05, 0.14, 2.8, 0.14, STAAL, S.metaal);
}
/** loopbrug over het spoor, met een trap en een lift naar elk perron */
function loopbrug(V, P, vs, u, licht) {
  const y = P.z + 7.9,
    a = Math.min(...vs) - 1.2,
    b = Math.max(...vs) + 1.2,
    h = P.p.h,
    m = P.D((a + b) / 2, 0, u);
  V.kleur([0.36, 0.37, 0.36], S.metaal).doos(m[0], y, m[2], 2.6, 0.35, b - a, h, true);
  for (const e of [-1.3, 1.3])
    V.kleur(STAAL, S.metaal).doos(...P.D((a + b) / 2, y + 0.35, u + e), 0.06, 1.15, b - a, h);
  for (const v of vs) {
    const top = [v, y + 0.2],
      n = licht ? 7 : 20,
      l = 13;
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      V.kleur([0.3, 0.3, 0.29], S.effen).doos(...P.D(v, P.z + HOOG + (y - P.z - HOOG) * (1 - f) - 0.1, u + 1.3 + f * l), l / n + 0.02, 0.3, 1.7, h); // prettier-ignore
    }
    for (const e of [-0.85, 0.85]) {
      V.kleur(STAAL, S.metaal).staaf(P.D(v + e, top[1] + 1, u + 1.3), P.D(v + e, P.z + HOOG + 1, u + 1.3 + l), 0.04);
      V.staaf(P.D(v + e, top[1], u + 1.3), P.D(v + e, P.z + HOOG, u + 1.3 + l), 0.09);
    }
    V.kleur(RUIT, S.glas).doos(...P.D(v, P.z + HOOG, u - 2.5), 2.1, y - P.z + 1.9, 2, h);
    V.kleur(LICHT, S.metaal).doos(...P.D(v, y + 2.6, u - 2.5), 2.4, 0.25, 2.3, h);
  }
}
/** perrons van station q: midden, dwars op het spoor */
const perronmiddens = (q, P) => [
  q.kant * (RAND + (q.eiland ? 3 : 2.7)),
  ...(q.over ? [Math.max(...P.sp) + RAND + 2.5] : []),
  ...(q.plan?.perrons || []).flatMap(p => {
    const d = doorsnede(p, q.s - 4) || doorsnede(p, q.s + 20);
    return d && d[1] - d[0] > 3 ? [(d[0] + d[1]) / 2] : [];
  }),
];
/** alles van station q behalve de perrons zelf; één keer, in het stuk waar het midden ligt */
export function stationsgebouw(V, q, op, borden, licht, tunnel) {
  const P = op(q.s),
    st = q.soort;
  if (!st) return;
  const plek = gebouwplek(q, P.sp),
    R = new Raam(V, P, plek);
  if (tunnel) {
    /* onder de grond: boven staan het gebouw met zijn plein en de glazen uitgangen van de trappen */ HAL[st.hal]?.(
      R,
      q,
      borden
    );
    const vs = perronmiddens(q, P);
    for (const v of vs) uitgang(V, P, v, licht);
    return plein(R, q, licht);
  }
  if (P.z > 4 && st.hal) {
    /* hoog spoor: van het plein met een trappenhuis omhoog */ R.blok(0, 2.6, 9, 4.4, 0, P.z + 4, RUIT, S.glas);
    R.blok(0, 2.6, 10, 5.4, P.z + 4, 0.4, LICHT, S.metaal);
  }
  if (q.plan) emplacement(V, q.plan, q, op, borden, licht);
  HAL[st.hal]?.(R, q, borden);
  plein(R, q, licht);
  if (st.kap) grotekap(V, q, op, licht);
  const vs = perronmiddens(q, P),
    dak = st.kap ? 0 : st.dak;
  if (st.over === 'brug' && vs.length > 1 && q.half > dak + 26) loopbrug(V, P, vs, dak + 6, licht);
  else if (st.over !== 'pad') for (const v of vs) trapgat(V, P, v + (Math.abs(v) < 8 ? Math.sign(v) * 0.6 : 0), -4);
}
