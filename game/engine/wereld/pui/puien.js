// De puien zelf: in de winkelhal, aan de straat, bij een plein en in een oud pand.
import { STAD } from '../../kern/stad.js';
import { hash2, clamp, lerp, addSeg } from '../../kern/core.js';
import { heeftLogo, ratio } from '../../bouw/logo.js';
import { HAL, stof, licht, vakIn } from '../shops.js';
import {
  tekst,
  uithang,
  kaartwand,
  kaartmolen,
  past,
  blaadjes,
  krimp,
  vier,
  spant,
  spantNet,
  poster,
  scherm,
  DOEK,
  BETON,
} from './delen.js';

export const MAHONIE = [0.2, 0.06, 0.028],
  ZWART = [0.02, 0.021, 0.024],
  LIJST = [
    [0.035, 0.037, 0.04],
    [0.035, 0.037, 0.04],
    [0.42, 0.42, 0.41],
    [0.16, 0.1, 0.06],
    [0.055, 0.085, 0.07],
  ],
  /** waar als de winkel een straatpui of marktstijl heeft */
  isStraat = S => S.stijl === 'straat' || S.stijl === 'markt';
/** maten van een pui per stijl: hoogte van het glas, onder- en bovenkant van de lichtbak, hoe ver die uitsteekt */
export const puiMaat = S =>
  HAL[S.stijl]
    ? S.stijl === 'ah'
      ? [2.75, 2.93, 3.55, 0.1]
      : [2.75, 2.95, 3.61, 0.1]
    : S.stijl === 'west'
      ? [2.75, 2.95, 3.61, 0.12]
      : S.stijl === 'straat' || S.stijl === 'markt'
        ? [2.52, 0, 0, 0]
        : S.stijl === 'raad' || S.stijl === 'zuid' || S.stijl === 'plein'
          ? [2.95, 3.05, 3.8, 0.16]
          : [3.12, 3.12, 3.86, 0.24];
/** pui in het winkelcentrum: hoge ruiten in antraciet, open ingang, geborsteld aluminium lichtbak met een glanzend zwarte band eronder */
export function halPui(S, g) {
  const { at, doos, bak, bord, quad, pb, glas, kozijn, h2, D0, i, w, bgk, bordK } = g,
    [HG, B0, B1] = puiMaat(S),
    ca = S.nr === 68,
    u = ca ? 1.22 : 0,
    uit = u + (ca ? 0.1 : 0.17),
    GL = [[0, 0, 0], 4];
  glas(-h2, h2, 0, HG);
  kozijn(HG, 2.15, 0.07, S.lijst, 0.1);
  pb.col(S.lijst).mat(0.38, 0.1);
  doos(-h2, h2, HG - 0.05, B0, 0, 0.135);
  if (S.dw) {
    pb.col([0.5, 0.51, 0.52]).mat(0.35, 0.85);
    doos(D0 - S.dw / 2, D0 + S.dw / 2, 0, 0.007, 0.02, 0.13);
  }
  if (ca) {
    const W = [0.8, 0.79, 0.76];
    pb.col(W).mat(0.7);
    doos(-h2, h2, B0, 3.86, 0, 0.03);
    doos(-h2 - 0.05, -h2, 0, 3.86, -0.05, uit - 0.01);
    for (const [a, b] of [
      [B1 + 0.19, B1],
      [B0, B0 - 0.09],
    ]) {
      pb.col(ZWART).mat(0.35, 0.3);
      doos(-h2, h2 + 0.1, b, a, u + 0.02, uit + 0.02);
    }
    quad(
      [at(h2, B0, u), at(-h2, B0, u), at(-h2, B1, u), at(h2, B1, u)],
      [-g.nx, 0, -g.nz],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      [W, 5]
    );
    pb.col([1, 0.95, 0.86]).mat(0.4, 0, 2);
    for (let d = -h2 + 1; d < h2; d += 1.9) doos(d - 0.07, d + 0.07, 3.8, 3.812, 0.55, 0.69);
  } else {
    bak(-h2, h2, 2.6, B0, 0, uit - 0.025, GL);
    pb.col(S.lijst).mat(0.38, 0.1);
    doos(-h2, h2, B1, B1 + 0.19, 0, uit - 0.02);
  }
  pb.col([1, 0.93, 0.82]).mat(0.4, 0, 2);
  for (let d = -h2 + 0.5; d < h2 - 0.2; d += 1.15) doos(d - 0.05, d + 0.05, HG - 0.056, HG - 0.05, 0.04, 0.12);
  // lichtbak: de hele band in huiskleur, of bij brede zaken een gekleurd vak in het aluminium
  const a = -h2 + (ca ? 0 : 0.02),
    b = h2 + (ca ? 0.1 : -0.02);
  if (!bgk[1] && w > 7.5 && S.logo && licht(bgk[0]) > 0.02) {
    const B = clamp(w * 0.36, 3.4, 6.2);
    bak(a, b, B0, B1, u, uit, stof('alu'));
    g.reclame(-B / 2, B / 2, B0 + 0.015, B1 - 0.015, uit - 0.01, uit + 0.035, bgk);
  } else g.reclame(a, b, B0, B1, u, uit, bgk);
  if (S.logo && w > 2) uithang(g, S, -h2 + 0.34, 2.88, 0.74, 0.74, uit + 0.2, bordK, uit - 0.02);
  if (S.dw && !S.leeg && hash2(i, 61) < 0.5) {
    pb.col([0.6, 0.61, 0.62]).mat(0.3, 0.85);
    for (const e of [-1, 1])
      doos(D0 + e * (S.dw / 2 - 0.12) - 0.02, D0 + e * (S.dw / 2 - 0.12) + 0.02, 0, 1.5, -0.62, -0.26);
  }
  if (S.merk === 'primera' || S.merk === 'benjamin') {
    const pr = S.merk === 'primera',
      kop = pr ? 't:kaarten' : 't:snoep',
      kk = pr ? [0.17, 0.03, 0.26] : [0.7, 0.03, 0.24],
      vr = S.dw / 2 + 0.12;
    let k = 0;
    for (const [p, q] of [
      [-h2 + 0.1, D0 - vr],
      [D0 + vr, h2 - 0.1],
    ]) {
      const m = Math.max(1, Math.round((q - p) / 1.05));
      if (q - p > 0.5)
        for (let e = 0; e < m; e++)
          kaartwand(
            g,
            p + ((q - p) * e) / m + 0.015,
            p + ((q - p) * (e + 1)) / m - 0.015,
            0.22,
            1.7 - (e % 2) * 0.185,
            0.5,
            kop,
            kk
          );
      for (let e = 0.55 + hash2(i, k) * 0.3; e < q - p - 0.3; e += 0.95 + hash2(i, k) * 0.4)
        if (hash2(i, ++k + 7) < 0.8) kaartmolen(g, p + e, 1.12 + hash2(k, i) * 0.22, hash2(k, 3) * 1.5, kop, kk);
    }
  }
  if (S.merk === 'thepoint') {
    const c = D0 > 0 ? -h2 + 1.02 : h2 - 1.02;
    bak(c - 0.82, c + 0.82, 0, 2.95, 0, 0.17, [[0.036, 0.047, 0.058], 5]);
    const rij = (id, v, h) => {
      if (heeftLogo(id)) {
        const B = h * ratio(id);
        tekst(g, id, c - 0.66 + B / 2, v, B + 0.01, h, 0.175, 0.5);
      }
    };
    rij('t:hart1', 2.46, 0.15);
    rij('t:hart2', 2.27, 0.15);
    for (let k = 1; k < 8; k++) rij('t:h' + k, 2.1 - k * 0.155, 0.092);
  }
}
/** De Ruilfabriek boven Starbucks: het kozijn en de donkere band staan in plaza.js, hier de ruit, de warme lampen en de witte letters */
export function ruilPui(S, g) {
  const { at, doos, bak, pb, glas, h2 } = g,
    m = Math.max(1, Math.round(S.w / 1.85)),
    b = S.w / m;
  glas(-h2, h2, 0.02, 3.12, 0.0);
  pb.col([1, 0.74, 0.44]).mat(0.4, 0, 2);
  for (let q = 0; q < m; q++)
    for (const e of [0.3, 0.7])
      pb.at(...at(-h2 + b * (q + e), 2.62 + 0.18 * hash2(q, e * 10), 0.035)).sph(0.045, 10, 8);
  if (S.d > 0) {
    const c = -0.81,
      [H] = past(S.id, 2.25, 0.3),
      B = H * ratio(S.id),
      H2 = H * 0.98,
      B2 = H2 * ratio('t:ruil2'),
      W = B + B2 + 0.2,
      a = [1, 0.97, 0.9];
    g.cl().zet(S.id, H, (X, Y, o) => at(c - W / 2 + B / 2 + X, 3.72 + Y, o), g.as, 0.02, 0.05, 1.1);
    g.cl().zet('t:ruil2', H2, (X, Y, o) => at(c + W / 2 - B2 / 2 + X, 3.72 + Y, o), g.as, 0.02, 0.05, 1.1);
  }
}
/** foodcourt: licht eiken portaal, luifelrand met verlichte nissen, planten en een klein wit lichtbakje */
export function eikPui(S, g) {
  const { at, doos, bord, bak, pb, glas, h2, D0, i, w, bgk } = g,
    K = stof('eik'),
    P = 0.44,
    O = 0.5,
    WIT = [0.8, 0.79, 0.75],
    r = k => hash2(i * 5 + 1, k),
    duck = S.merk === 'ducktruck';
  glas(-h2 + P, h2 - P, 0, 2.72);
  pb.col(ZWART).mat(0.4, 0.2);
  doos(-h2 + P, h2 - P, 2.6, 2.74, 0.0, 0.14);
  for (const e of [-1, 1]) {
    const q = e * (h2 - P);
    doos(q - 0.04, q + 0.04, 0, 2.7, 0.0, 0.14);
  }
  if (!duck) for (const d of [D0 - S.dw / 2, D0 + S.dw / 2]) doos(d - 0.035, d + 0.035, 0, 2.62, 0.05, 0.13);
  pb.col([0.045, 0.045, 0.047]).mat(0.6);
  doos(-h2 + P, h2 - P, 0, 0.006, 0.02, O);
  for (const e of [-1, 1]) {
    const a = e < 0 ? -h2 : h2 - P,
      b = a + P;
    bak(a, b, 0.34, 2.74, 0, O, [K[0], 18]);
    bord(e < 0 ? a : b - 0.3, e < 0 ? a + 0.3 : b, 0.34, 2.74, O + 0.005, [WIT, 14]);
    pb.col(ZWART).mat(0.45, 0.1);
    doos(a - 0.004, b + 0.004, 0, 0.34, 0, O + 0.014);
  }
  bak(-h2, h2, 2.74, 2.9, 0, O + 0.05, K);
  bak(-h2, h2, 3.56, 3.64, 0, O + 0.05, K);
  bord(-h2, h2, 2.9, 3.56, 0.15, K);
  pb.col(ZWART).mat(0.45, 0.2);
  doos(-h2, h2, 3.64, 3.845, 0, O - 0.04);
  pb.col([1, 0.93, 0.82]).mat(0.4, 0, 2);
  for (let d = -h2 + 0.8; d < h2 - 0.5; d += 1.2) doos(d - 0.045, d + 0.045, 2.733, 2.739, 0.24, 0.33);
  const L =
      w > 8.5
        ? ['doek', 'plant', 'schap', 'bord', 'plant', 'schap', 'doek']
        : r(1) < 0.5
          ? ['doek', 'schap', 'bord', 'plant', 'doek']
          : ['plant', 'doek', 'bord', 'schap', 'doek'],
    bb = 1.72,
    st = (w - bb) / (L.length - 1);
  let d = -h2;
  L.forEach((s, k) => {
    const a = d + 0.02,
      b = (d += s === 'bord' ? bb : st) - 0.02;
    if (k < L.length - 1) bak(d - 0.02, d + 0.02, 2.9, 3.56, 0.15, O + 0.03, K);
    if (s === 'doek') bord(a, b, 2.9, 3.56, 0.33, [[0.125, 0.175, 0.135], 13]);
    else if (s === 'plant') {
      bord(a, b, 2.9, 3.56, 0.2, [[1, 1, 1], 12]);
      blaadjes(g, a + 0.06, b - 0.06, 2.94, 3.5, 0.22, 42, i * 7 + k);
    } else if (s === 'bord') {
      pb.col(ZWART).mat(0.35, 0.3);
      doos(a, b, 2.915, 3.545, 0.15, O + 0.02);
      const [H, B] = S.logo ? past(S.logo, (b - a) * 0.78, 0.4) : [0, 0];
      bord(
        a + 0.035,
        b - 0.035,
        2.95,
        3.51,
        O + 0.026,
        [[0.9, 0.89, 0.86], 6],
        S.logo ? [S.logo, (a + b) / 2, 3.23, B / 2, H / 2] : null
      );
    } else {
      bak(a, b, 3.215, 3.235, 0.16, 0.46, K);
      for (const [v, z] of [
        [2.9, 0],
        [3.235, 40],
      ])
        for (let e = a + 0.1, n = 0; e < b - 0.08; n++) {
          const q = hash2(i + k * 9 + z, n),
            bd = 0.1 + q * 0.09,
            hg = 0.13 + hash2(n + z, i) * 0.13;
          if (hash2(n, i + z) < 0.82) {
            const kl = [S.accent, [0.55, 0.42, 0.26], [0.72, 0.7, 0.64], [0.05, 0.12, 0.08], [0.6, 0.2, 0.06]][
              (n + k + (z ? 2 : 0)) % 5
            ];
            if (q < 0.42) {
              pb.col(kl).mat(0.35, 0.1);
              pb.at(...at(e + bd / 2, v + hg / 2, 0.32)).cyl(bd * 0.42, bd * 0.46, hg, 14);
              pb.col([0.7, 0.68, 0.6])
                .mat(0.3, 0.6)
                .at(...at(e + bd / 2, v + hg + 0.008, 0.32))
                .cyl(bd * 0.36, bd * 0.36, 0.018, 14);
            } else {
              pb.col(kl).mat(0.6);
              doos(e, e + bd, v, v + hg, 0.25, 0.39);
            }
          }
          e += bd + 0.035;
        }
      pb.col([1, 0.9, 0.74]).mat(0.4, 0, 2);
      doos(a + 0.05, b - 0.05, 3.548, 3.556, 0.3, 0.34);
    }
  });
  if (duck) {
    const p0 = -h2 + P + 0.04,
      p1 = h2 - P - 0.04;
    bak(p0, p1, 2.02, 2.62, 0.06, 0.11, [[1, 1, 1], 12]);
    blaadjes(g, p0 + 0.1, p1 - 0.1, 2.06, 2.58, 0.12, 90, i);
    if (heeftLogo('t:duck')) {
      const [H, B] = past('t:duck', (p1 - p0) * 0.62, 0.4),
        c = p1 - B / 2 - 0.25;
      g.cl().zet('t:duck', H, (X, Y, o) => at(c + X, 2.4 + Y, 0.24 + o), g.as, 0, 0.03, 3.4);
      pb.col([0.02, 0.02, 0.022]).mat(0.5);
      doos(c - 0.62, c + 0.62, 2.045, 2.17, 0.21, 0.235);
      tekst(g, 't:burgers', c, 2.107, 1.12, 0.075, 0.239, 1);
    }
    for (const e of [p0 + 0.45, p0 + 0.95]) {
      pb.col([1, 0.36, 0.06])
        .mat(0.4, 0, 2)
        .bar(...at(e, 2.12, 0.2), ...at(e, 2.52, 0.2), 0.012, 8);
    }
    for (const [a, b] of [
      [p0, D0 - S.dw / 2],
      [D0 + S.dw / 2, p1],
    ])
      if (b - a > 0.4) {
        bak(a, b, 0, 1.0, 0.02, 0.16, [[0.8, 0.8, 0.77], 10]);
        bak(a, b, 1.0, 1.045, 0.0, 0.22, K);
      }
  }
  const kl =
    { ducktruck: [0.018, 0.05, 0.032], rousseau: [0.7, 0.085, 0.045], kippie: [0.95, 0.6, 0.03] }[S.merk] ||
    (bgk[1] ? [0.86, 0.86, 0.84] : bgk[0]);
  if (S.logo) uithang(g, S, -h2 + 0.3, 2.92, 0.8, 0.8, O + 0.24, kl, O + 0.02);
}
/** bouwt stap voor stap de gevel van een winkel aan de straat */
export function* straatPui(S, g, M) {
  const { at, doos, bord, quad, pb, h2, D0, i, w, bgk, bordK, as, N } = g,
    { x, z, tx, tz, nx, nz, kind } = S,
    cafe = kind === 'cafe' || kind === 'eten',
    hud = S.nr === 110;
  for (const { q, c, E, a } of vakIn(S)) {
    yield;
    const bx = x + tx * c,
      r = k => hash2(i * 9 + k, q * 5 + 2),
      pl = bx < -140.4,
      brug = !pl && bx < -125.2,
      hoog = !pl && !brug && bx > -105.9 && bx < -60.3,
      p = a + 0.21,
      soort = brug || hud ? 'laag' : pl ? 'vlak' : E > 2.75 ? 'rijk' : 'vlak';
    const h1 = hud ? 3.95 : brug ? 4.2 : hoog ? 6 + r(1) * 0.25 : pl ? 4.95 + r(1) * 0.25 : 4.5 + r(1) * 0.3,
      hb = h1 + (r(2) - 0.5) * 0.36,
      ha = Math.max(h1, hb) + (hud ? 0.35 : 0.5 + r(3) * 0.2),
      xa = (r(4) - 0.5) * E * 0.5,
      top = hud ? 4.72 : brug ? 5.65 : hoog ? 9.95 + r(5) * 0.5 : pl ? 7.75 + r(5) * 0.45 : 8.25 + r(5) * 0.5,
      xt = (r(6) - 0.5) * E * 0.9,
      at_ = (d, v, o) => at(c + d, v, o),
      net = spantNet(soort, E, p, h1, hb, ha, xa, top, xt);
    pb.col(BETON).mat(0.66, 2);
    const J = spant(
      pb,
      at_,
      net.K,
      net.V,
      net.R,
      (m, k) => (m < 2 && k < 2 ? 0 : m < 2 || k < 2 ? 0.21 : Math.max(m, k) < 9 ? 0.165 : 0.135),
      -0.02,
      0.4,
      0.11
    )[0];
    // achter het spant: strekmetaal bij de poten, planken of donkere rand erboven
    const T = hud ? 4.68 : brug ? 5.7 : hoog ? 9.38 : pl ? 5.72 : 7.55,
      ST = [[0.085, 0.092, 0.1], 8],
      ln = (A, B, v) => lerp(A[0], B[0], clamp((v - A[1]) / (B[1] - A[1] || 1), 0, 1)),
      a0 = ln(J[0], J[6], 2.86),
      a1 = ln(J[1], J[2], 2.86);
    if (pl || hud) bord(c - E, c + E, 2.6, T, 0.008, ST);
    else bord(c - E, c + E, 2.6, T, 0.008, [[1, 1, 1], 9]);
    for (const [e0, e1] of [
      [-E, a0 + 0.02],
      [a1 - 0.02, E],
    ])
      bord(c + e0, c + e1, 0, 2.62, 0.02, ST);
    if (!pl && !hud)
      for (const [e0, e1] of [
        [-E, -E + 0.92],
        [E - 0.92, E],
      ])
        bord(c + e0, c + e1, 2.6, h1 + 0.75, 0.022, ST);
    pb.col([0.055, 0.057, 0.062]).mat(0.45, 0.5);
    doos(c - E, c + E, T, T + 0.07, -0.2, 0.06);
    if (!pl && !brug && !hoog && !hud)
      quad(
        [at(c + E, 4.6, -0.16), at(c - E, 4.6, -0.16), at(c - E, T, -0.16), at(c + E, T, -0.16)],
        [-nx, 0, -nz],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        [[0.1, 0.1, 0.105], 5]
      );
    // vijfhoekige ruit in een mahonie lijst
    const U_ = [[a0, 2.86], [a1, 2.86], ...J.slice(2).filter(e => e[1] > 2.9)],
      B1 = krimp(U_, () => 0.115),
      m = U_.length;
    pb.col(MAHONIE).mat(0.36, 4.05);
    for (let e = 0; e < m; e++) {
      const f = (e + 1) % m;
      if (!e) pb.mat(0.36, 6.05);
      else pb.mat(0.36, 4.05);
      vier(pb, at_(...U_[e], 0.2), at_(...U_[f], 0.2), at_(...B1[f], 0.2), at_(...B1[e], 0.2));
      vier(pb, at_(...B1[e], 0.2), at_(...B1[f], 0.2), at_(...B1[f], 0.075), at_(...B1[e], 0.075));
    }
    const breed = v => {
        let l = -9,
          h = 9;
        for (let e = 0; e < m; e++) {
          const A = B1[e],
            B = B1[(e + 1) % m];
          if ((A[1] - v) * (B[1] - v) >= 0) continue;
          const d = lerp(A[0], B[0], (v - A[1]) / (B[1] - A[1]));
          if (d < 0) l = Math.max(l, d);
          else h = Math.min(h, d);
        }
        return [l, h];
      },
      rond = S.logo && ratio(S.logo) < 1.7,
      vh = hoog ? 4.42 : Math.min(h1, hb) - 0.1,
      vc = 2.98 + (vh - 2.98) * (rond ? 0.56 : 0.48),
      [l0, l1] = breed(vc),
      [LH, LB] = S.logo
        ? past(S.logo, (l1 - l0) * (rond ? 0.5 : 0.74), rond ? (vh - 2.98) * 0.8 : Math.min(1.05, (vh - 2.98) * 0.62))
        : [0, 0],
      lc = (l0 + l1) / 2;
    quad(
      B1.map(([d, v]) => at_(d, v, 0.08)),
      N,
      B1,
      [[0, 0, 0], 4],
      S.logo ? [S.logo, lc, vc, LB / 2, LH / 2] : null
    );
    if (S.logo && (bgk[1] || licht(bgk[0]) < 0.85))
      g.cl().zet(S.logo, LH, (X, Y, o) => at_(lc + X, vc + Y, 0.085 + o), as, 0, 0.04, 0.8);
    if (hoog) {
      const [k0, k1] = breed(4.6);
      pb.col(MAHONIE).mat(0.36, 6.05);
      doos(c + k0 - 0.02, c + k1 + 0.02, 4.54, 4.67, 0.06, 0.19);
      if (S.logo && r(7) < 0.75) {
        const [m0, m1] = breed(5.2),
          kl = bgk[1] || licht(bgk[0]) > 0.7 ? S.accent : bgk[0];
        bord(c + Math.max(k0, m0) + 0.03, c + Math.min(k1, m1) - 0.03, 4.68, 5.22, 0.086, [kl, 5]);
        const [H, B] = past(S.logo, (m1 - m0) * 0.6, 0.34);
        if (r(8) < 0.6) poster(g, c + (r(9) - 0.5) * 1.2, 5.24 + 0.32, 1.5, 0.6, 0.088, i + q, 0);
      }
    }
    // de winkelpui tussen de poten
    g.glas(c + a0, c + a1, 0, 2.5);
    const open = D0 > c + a0 && D0 < c + a1,
      dd = S.dw / 2,
      stuk = open
        ? [
            [c + a0 + 0.1, D0 - dd - 0.09],
            [D0 + dd + 0.09, c + a1 - 0.1],
          ]
        : [[c + a0 + 0.1, c + a1 - 0.1]];
    pb.col(MAHONIE).mat(0.36, 4.05);
    doos(c + a0, c + a0 + 0.11, 0, 2.5, 0.04, 0.2);
    doos(c + a1 - 0.11, c + a1, 0, 2.5, 0.04, 0.2);
    for (const [e0, e1] of stuk) {
      const L = e1 - e0;
      if (L < 0.15) continue;
      const k = Math.max(1, Math.round(L / 1.5));
      pb.mat(0.36, 4.05);
      for (let e = 1; e < k; e++) doos(e0 + (L * e) / k - 0.04, e0 + (L * e) / k + 0.04, 0.15, 2.5, 0.04, 0.16);
      pb.mat(0.36, 6.05);
      doos(e0, e1, 0, 0.16, 0.04, 0.16);
    }
    if (open) {
      pb.mat(0.36, 4.05);
      for (const e of [-1, 1]) {
        doos(D0 + e * (dd + 0.045) - 0.05, D0 + e * (dd + 0.045) + 0.05, 0, 2.5, 0.04, 0.2);
        doos(D0 + e * (dd - 0.04) - 0.04, D0 + e * (dd - 0.04) + 0.04, 0.02, 2.18, 0.05, 0.11);
        doos(D0 + e * 0.045 - 0.04, D0 + e * 0.045 + 0.04, 0.02, 2.18, 0.05, 0.11);
      }
      pb.mat(0.36, 6.05);
      doos(D0 - dd, D0 + dd, 2.18, 2.26, 0.04, 0.15);
      for (const e of [-1, 1])
        for (const [v0, v1] of [
          [0.02, 0.16],
          [2.08, 2.18],
        ])
          doos(D0 + (e < 0 ? -dd : 0.005), D0 + (e < 0 ? -0.005 : dd), v0, v1, 0.05, 0.108);
      pb.col([0.62, 0.62, 0.63]).mat(0.25, 0.9);
      for (const e of [-0.11, 0.11]) {
        doos(D0 + e - 0.012, D0 + e + 0.012, 0.8, 1.55, 0.15, 0.174);
        for (const v of [0.9, 1.45]) doos(D0 + e - 0.008, D0 + e + 0.008, v - 0.008, v + 0.008, 0.1, 0.16);
      }
      pb.col([0.2, 0.2, 0.205]).mat(0.8);
      doos(D0 - dd, D0 + dd, -0.02, 0.012, 0.02, 0.5);
    }
    pb.col(MAHONIE).mat(0.36, 6.05);
    doos(c + a0, c + a1, 2.46, 2.57, 0.05, 0.17);
    doos(c + a0 - 0.03, c + a1 + 0.03, 2.57, 2.87, 0, 0.25);
    pb.col([0.1, 0.1, 0.105]).mat(0.5, 0.4);
    doos(c + a0 - 0.03, c + a1 + 0.03, 2.87, 2.892, 0, 0.285);
    // lampen, uithangbord, zonnescherm
    pb.col([0.024, 0.025, 0.028]).mat(0.4, 0.3);
    if (!pl && !brug && (q + i) % 2) {
      doos(c - E - 0.055, c - E + 0.055, 5.0, 5.075, 0.05, 1.55);
      pb.col([1, 0.93, 0.82]).mat(0.4, 0, 1);
      doos(c - E - 0.035, c - E + 0.035, 4.992, 5.0, 0.7, 1.5);
    } else {
      doos(c - E - 0.05, c - E + 0.05, 2.62, 3.22, 0.02, 0.1);
      pb.col([1, 0.86, 0.66]).mat(0.4, 0, 1);
      doos(c - E - 0.032, c - E + 0.032, 2.68, 3.16, 0.1, 0.125);
    }
    if (S.logo && !hud) uithang(g, S, c - E + 0.3, 2.95, 1.1, 0.54, 0.6, bordK, 0.4, 0.075);
    if (cafe && S.logo)
      scherm(
        g,
        c + a0 - 0.02,
        c + a1 + 0.02,
        2.8,
        1.95,
        DOEK[S.merk] || (licht(S.accent) > 0.02 ? S.accent : [0.1, 0.2, 0.12]),
        't:' + S.merk
      );
    if (M.kerst)
      for (let e = 1; e < m; e++) {
        const A = B1[e],
          B = B1[(e + 1) % m],
          l = Math.hypot(B[0] - A[0], B[1] - A[1]),
          k = Math.max(1, Math.round(l / 0.28));
        for (let f = 0; f < k; f++) M.lampje(at_(lerp(A[0], B[0], f / k), lerp(A[1], B[1], f / k), 0.24));
      }
    if (nz > 0 && !pl && !brug && q % 2 === 0) {
      const v = 5.35,
        kb = M.kb;
      kb.col([0.05, 0.05, 0.05])
        .mat(0.6)
        .bar(...at_(0, v + 0.35, 0.45), ...at_(0, v + 0.35, 5.75), 0.006, 4);
      for (let e = 0; e < 3; e++) {
        const u = 1.4 + e * 1.65,
          P = at_(0, v - 0.06 - 0.1 * hash2(e, i), u);
        kb.col([0.05, 0.05, 0.05])
          .mat(0.6)
          .bar(P[0], P[1] + 0.25, P[2], P[0], v + S.y + 0.35, P[2], 0.006, 4);
        kb.col((e + q + i) % 2 ? [0.45, 0.012, 0.012] : [0.55, 0.3, 0.05])
          .mat(0.35, 0.5)
          .at(...P)
          .sph(0.27, 18, 12);
      }
    }
    for (const e of [-1, 1]) {
      const Q = (d, o) => {
          const v = at_(e * p + d, 0, o);
          return [v[0], v[2]];
        },
        P = [Q(-0.22, 0.03), Q(-0.22, 0.5), Q(0.22, 0.5), Q(0.22, 0.03)];
      for (let f = 0; f < 3; f++) addSeg([...P[f], ...P[f + 1], S.y - 0.3, S.y + 3], 'poot' + i);
    }
  }
}
/** Raadstede, Zuid, Plein en de buurtwinkels: pui met plint, stijlen en lichtbak */
export function gewoonPui(S, g) {
  const { at, doos, bord, pb, glas, kozijn, h2, D0, i, w, bgk, bordK } = g,
    { kind } = S,
    [HG, B0, B1, BD] = puiMaat(S),
    raad = S.stijl !== 'wijk',
    fr = Math.min(HG, S.top - 0.02);
  glas(-h2, h2, 0, fr);
  kozijn(fr, 1.9, 0.07, S.lijst, S.stijl === 'wijk' ? 0.32 : 0.14);
  pb.col(S.lijst).mat(0.38, 0.1);
  if (S.dw) {
    for (const e of [-1, 1]) doos(D0 + e * 0.64 - 0.035, D0 + e * 0.64 + 0.035, 0, fr, 0.05, 0.15);
    doos(D0 - 0.02, D0 + 0.02, 0.02, 2.38, 0.05, 0.11);
  }
  doos(-h2, h2, 2.365, 2.435, 0.05, 0.13);
  doos(-h2, h2, fr - 0.1, fr, 0.05, 0.14);
  if (S.dw) {
    pb.col([0.62, 0.62, 0.63]).mat(0.25, 0.9);
    for (const s of [-0.1, 0.1]) doos(D0 + s - 0.013, D0 + s + 0.013, 0.85, 1.45, 0.13, 0.155);
    pb.col([0.022, 0.022, 0.024]).mat(0.95);
    doos(D0 - 0.75, D0 + 0.75, -0.01, 0.012, 0.15, 1.0);
  }
  const zonwering =
    !raad && ['bakker', 'cafe', 'eten', 'bloemen', 'winkel', 'kleding'].includes(kind) && hash2(i, 82) < 0.42;
  if (zonwering) scherm(g, -h2 + 0.05, h2 - 0.05, 3.05, 1.15, licht(bgk[0]) > 0.6 ? S.accent : bgk[0]);
  const b0 = raad ? B0 : Math.min(B0, S.top),
    b1 = b0 + (B1 - B0);
  g.reclame(-h2 - (raad ? 0 : 0.04), h2 + (raad ? 0 : 0.04), b0, b1, 0, BD, bgk);
  if (raad) {
    pb.col([0.045, 0.047, 0.052]).mat(0.6, 0.2);
    doos(-h2, h2, b1, b1 + 0.14, 0, 0.12);
    doos(-h2, h2, fr, B0, 0, 0.13);
  }
  if (!raad && hash2(i, 84) < 0.4)
    for (let k = 0, m = Math.max(2, Math.round(w / 2.2)); k < m; k++) {
      const d = -h2 + ((k + 0.5) * w) / m,
        A = at(d, b1 + 0.02, 0.06),
        B = at(d, b1 + 0.22, 0.34),
        C = at(d, b1 + 0.16, 0.58);
      pb.col([0.05, 0.05, 0.055])
        .mat(0.4, 0.5)
        .bar(...A, ...B, 0.014, 6)
        .bar(...B, ...C, 0.014, 6);
      pb.at(...C, 0, 0, 0).cyl(0.03, 0.085, 0.12, 12);
      pb.col([1, 0.82, 0.56]).mat(0.3, 0, 1);
      pb.at(C[0], C[1] - 0.058, C[2]).cyl(0.07, 0.07, 0.008, 12);
    }
  if (raad ? w > 3 : hash2(i, 31) < 0.7)
    uithang(g, S, h2 - 0.25, 2.62, raad ? 0.74 : 0.64, raad ? 0.74 : 0.64, 0.36, bordK);
}
/** soort gevel rond het stadhuisplein: eerste regel uit stad.json [x0, z0, x1, z1, soort, nx0, nx1, nz0, nz1] waar de winkel en zijn kijkrichting in vallen */
export const raadSoort = S =>
  S.stijl !== 'raad'
    ? ''
    : (STAD.raadgevels || []).find(
        v =>
          S.x > v[0] &&
          S.z > v[1] &&
          S.x < v[2] &&
          S.z < v[3] &&
          S.nx > v[5] &&
          S.nx < v[6] &&
          S.nz > v[7] &&
          S.nz < v[8]
      )?.[4] || '';
/** Raadstede: twee lagen glas met lamellen (west), donker gemetselde penanten (noord) of zandsteen met etalages op de verdieping (H&M, MediaMarkt) */
export function raadPui(S, g, soort) {
  const { at, doos, bak, bord, pb, glas, kozijn, h2, D0, i, w, bgk, bordK } = g,
    HG = 2.95,
    ZW = [0.028, 0.029, 0.032],
    GL = [[0, 0, 0], 4],
    r = k => hash2(i * 3 + 7, k),
    dw = S.dw / 2,
    kl = bgk[1] ? S.accent : bgk[0],
    poster_ = (a, b, v0, v1, o, k) => {
      const c = hash2(i + k, 5),
        K = c < 0.5 ? kl : c < 0.75 ? S.accent : [0.72, 0.7, 0.66],
        [H, B] = S.logo ? past(S.logo, (b - a) * 0.62, (v1 - v0) * 0.4) : [0, 0];
      bord(a, b, v0, v1, o, [K, c < 0.3 ? 6 : 5], S.logo ? [S.logo, (a + b) / 2, (v0 + v1) / 2, B / 2, H / 2] : null);
    };
  glas(-h2, h2, 0, HG);
  kozijn(HG, 1.55, 0.055, ZW, 0.12);
  pb.col(ZW).mat(0.38, 0.15);
  if (S.dw) {
    for (const e of [-1, 1]) doos(D0 + e * 0.64 - 0.03, D0 + e * 0.64 + 0.03, 0, HG, 0.05, 0.14);
    doos(D0 - 0.02, D0 + 0.02, 0.02, 2.38, 0.05, 0.11);
  }
  doos(-h2, h2, 2.375, 2.43, 0.05, 0.125);
  if (S.dw) {
    pb.col([0.62, 0.62, 0.63]).mat(0.25, 0.9);
    for (const s of [-0.1, 0.1]) doos(D0 + s - 0.013, D0 + s + 0.013, 0.85, 1.45, 0.125, 0.15);
    pb.col([0.022, 0.022, 0.024]).mat(0.95);
    doos(D0 - 0.75, D0 + 0.75, -0.01, 0.012, 0.15, 1.0);
  }
  const naam = (v0, v1, o0, o1, deel, max) => {
    const B = Math.min(w - 0.5, clamp(w * deel, 2.3, max)),
      c = clamp(D0 || 0, -h2 + B / 2 + 0.2, h2 - B / 2 - 0.2);
    if (S.logo || !bgk[1])
      g.reclame(c - B / 2, c + B / 2, v0, v1, o0, o1, bgk[1] && soort !== 'glas' ? [[0.8, 0.79, 0.76], 6] : bgk);
  };
  if (soort === 'glas') {
    const T0 = 5.86,
      m = Math.max(1, Math.round(w / 1.55)),
      st = w / m;
    bak(-h2, h2, HG, 3.64, 0, 0.115, GL);
    bak(-h2, h2, 3.64, T0, 0, 0.07, GL);
    pb.col(ZW).mat(0.38, 0.15);
    for (let q = 0; q <= m; q++) {
      const d = clamp(-h2 + q * st, -h2 + 0.03, h2 - 0.03);
      doos(d - 0.03, d + 0.03, HG, T0, 0.05, 0.14);
    }
    doos(-h2, h2, HG, HG + 0.07, 0, 0.15);
    doos(-h2, h2, 3.6, 3.68, 0, 0.15);
    doos(-h2, h2, 5.02, 5.07, 0.05, 0.13);
    pb.col([0.36, 0.375, 0.39]).mat(0.35, 0.7);
    doos(-h2 - 0.02, h2 + 0.02, T0, T0 + 0.13, -0.4, 0.2);
    for (let q = 0; q < m; q++)
      if (hash2(i * 7, q) < 0.3 && w > 5) {
        const a = -h2 + q * st + 0.05;
        poster_(a, a + st - 0.1, 3.7, T0 - 0.02, 0.078, q >> 1);
      }
    if (w > 6.5)
      for (const e of w > 14 ? [-1, 1] : [D0 > 0 ? -1 : 1]) {
        const a = e < 0 ? -h2 : h2 - 1.05;
        if (a + 1.05 < D0 - dw - 0.1 || a > D0 + dw + 0.1) {
          bak(a, a + 1.05, 0, T0, 0.02, 0.19, [[0.105, 0.11, 0.118], 11]);
        }
      }
    naam(HG + 0.08, 3.59, 0.11, 0.17, 0.42, 5.2);
  } else if (soort === 'steen') {
    const rood = S.z < -101.5 && S.x < -40,
      A = [rood ? [0.4, 0.095, 0.04] : [0.08, 0.03, 0.023], 15],
      L = [rood ? [0.62, 0.37, 0.05] : [0.26, 0.145, 0.095], 15],
      m = Math.max(1, Math.round(w / 5.4));
    bak(-h2, h2, HG, 3.7, 0, 0.13, [[0.03, 0.032, 0.036], 5]);
    bak(-h2, h2, 3.7, 4.46, 0, 0.2, A);
    bak(-h2, h2, 4.02, 4.16, 0.02, 0.212, L);
    for (let q = 0; q <= m; q++) {
      let d = clamp(-h2 + (w * q) / m, -h2 + 0.36, h2 - 0.36);
      if (q && q < m && Math.abs(d - D0) < dw + 0.45) d = D0 + (d < D0 ? -1 : 1) * (dw + 0.5);
      bak(d - 0.36, d + 0.36, 0, 4.46, 0, 0.27, A);
      for (let v = 0.55; v < 4.3; v += 0.74) bak(d - 0.362, d + 0.362, v, v + 0.2, 0.01, 0.278, L);
    }
    pb.col([0.4, 0.395, 0.375]).mat(0.7);
    doos(-h2 - 0.01, h2 + 0.01, 4.46, 4.57, -0.05, 0.33);
    naam(HG + 0.09, 3.63, 0.12, 0.18, 0.44, 5);
  } else {
    const A = [[0.52, 0.385, 0.245], 15],
      m = Math.max(1, Math.round(w / 4.7)),
      st = w / m,
      mm = S.merk === 'mediamarkt',
      T0 = 6.55;
    bak(-h2, h2, HG, 3.72, 0, 0.13, [[0.03, 0.032, 0.036], 5]);
    bak(-h2, h2, 3.72, 4.22, 0, 0.18, A);
    bak(-h2, h2, T0, 7.22, 0, 0.18, A);
    for (let q = 0; q <= m; q++) {
      let d = clamp(-h2 + (w * q) / m, -h2 + 0.42, h2 - 0.42),
        vol = 1;
      if (q && q < m && Math.abs(d - D0) < dw + 0.5) vol = 0;
      bak(d - 0.42, d + 0.42, vol ? 0 : 3.72, 7.22, 0, 0.3, A);
      if (vol) {
        pb.col([0.3, 0.3, 0.29]).mat(0.7);
        doos(d - 0.44, d + 0.44, 0, 0.42, 0, 0.33);
      }
    }
    for (let q = 0; q < m; q++) {
      const a = -h2 + q * st + (q ? 0.44 : 0.86),
        b = -h2 + (q + 1) * st - (q < m - 1 ? 0.44 : 0.86);
      if (b - a < 0.6) continue;
      bak(a, b, 4.22, T0, 0, 0.05, GL);
      pb.col(ZW).mat(0.4, 0.15);
      for (const d of [a, (a + b) / 2, b]) doos(d - 0.03, d + 0.03, 4.22, T0, 0.04, 0.12);
      doos(a, b, 4.22, 4.3, 0.04, 0.13);
      doos(a, b, T0 - 0.07, T0, 0.04, 0.12);
      if (hash2(i * 11, q) < 0.62)
        for (const [c, e] of hash2(q, i) < 0.5
          ? [[a, b]]
          : [
              [a, (a + b) / 2],
              [(a + b) / 2, b],
            ])
          poster_(c + 0.06, e - 0.06, 4.34, T0 - 0.1, 0.062, q + c);
    }
    pb.col([0.5, 0.49, 0.46]).mat(0.7);
    doos(-h2 - 0.01, h2 + 0.01, 7.22, 7.34, -0.05, 0.38);
    naam(HG + 0.09, 3.65, 0.12, 0.18, 0.46, 5.6);
    if (mm && S.logo) {
      const B = Math.min(w - 1, 11),
        [H, B2] = past(S.logo, B * 0.86, 0.95);
      bak(-B / 2, B / 2, 7.55, 8.85, 0, 0.22, [[0.03, 0.031, 0.036], 5]);
      g.cl().zet(S.logo, H, (X, Y, o) => at(X, 8.2 + Y, 0.22 + o), g.as, 0.04, 0.1, 1.4);
    }
  }
  if (S.merk === 'newyorker') {
    const A = [[0.08, 0.03, 0.023], 15];
    for (const e of [-1, 1])
      bak(e < 0 ? -h2 - 0.02 : h2 - 0.42, e < 0 ? -h2 + 0.42 : h2 + 0.02, 0, 4.46, -1.1, 0.26, A);
    pb.col([0.3, 0.3, 0.29]).mat(0.8);
    doos(-h2, h2, 4.4, 4.56, -1.15, 0.1);
  }
  if (w > 3)
    uithang(
      g,
      S,
      (D0 > 0 ? -1 : 1) * (h2 - 0.5),
      2.62,
      0.72,
      0.72,
      soort === 'glas' ? 0.34 : 0.4,
      bordK,
      soort === 'glas' ? 0.19 : 0.29
    );
}
