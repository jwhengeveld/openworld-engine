// Wat er in de etalage en voor de deur staat.
import { STAD } from '../../kern/stad.js';
import { ground, hash2, addSeg } from '../../kern/core.js';
import { stof, HAL, ZAAK, ZN } from '../shops.js';
import { ZWART } from './puien.js';
import { spant, spantNet, tuig, tekst, poster, blaadjes, BETON, past } from './delen.js';

// ---- wat geen winkel is maar er wel bij hoort: flatgevels rond de Markt, de poort naar de winkelstraat en de gaten tussen de puien in de Passage
/** losse gevelstukken die de kaart niet kent, uit stad.json (gevelstukken): ['flat' | 'poort' | 'gat', x0, z0, x1, z1, …] */
export const FW = [0.6, 0.625, 0.635],
  BIJ = STAD.gevelstukken || [];
export const BIJDOEN = {
  /** betegelde flats: ramen, loggia's en naden zitten in de stof, met diepte */
  flat(M, [, ax, az, bx, bz, y0, y1, so, zaad, begin]) {
    const L = Math.hypot(bx - ax, bz - az),
      g = tuig(M, (ax + bx) / 2, y0, (az + bz) / 2, -(bz - az) / L, (bx - ax) / L),
      b0 = begin ? 3.0125 : L / Math.round(L / (so ? 3.6 : 3.02)),
      ho = y1 - y0 - (so ? 0.55 : 0.42),
      hs = begin === 11 ? 8.2 - y0 : 0,
      ch = (ho - hs) / Math.max(1, Math.round((ho - hs) / 3.05)),
      u = begin * 3.0125,
      K = [so ? [0.66, 0.665, 0.65] : FW, 7];
    g.bord(
      -L / 2,
      L / 2,
      0,
      ho,
      0,
      K,
      [zaad, so, -b0, -ch],
      [
        [u, -hs],
        [u + L, -hs],
        [u + L, ho - hs],
        [u, ho - hs],
      ]
    );
    g.bord(
      -L / 2,
      L / 2,
      ho,
      y1 - y0,
      0,
      K,
      [zaad, 2, -b0, -9],
      [
        [u, 0],
        [u + L, 0],
        [u + L, 0.42],
        [u, 0.42],
      ]
    );
    M.pb.col([0.3, 0.31, 0.32]).mat(0.5, 0.5);
    g.doos(-L / 2 - 0.02, L / 2 + 0.02, y1 - y0, y1 - y0 + 0.09, so ? -2.4 : -0.45, 0.07);
    M.pb.col([0.16, 0.165, 0.17]).mat(0.7);
    g.doos(-L / 2, L / 2, -0.1, 0.0, -0.3, 0.02);
  },
  /** portaal onder de flat */
  poort(M, [, ax, az, bx, bz]) {
    const L = Math.hypot(bx - ax, bz - az),
      x = (ax + bx) / 2,
      z = (az + bz) / 2,
      y = ground(x, z, 4).h,
      g = tuig(M, x, y, z, -1, 0),
      E = L / 2,
      net = spantNet('laag', E, E - 0.55, 4.35, 4.3, 4.95, 0.1, 5.75, 0);
    M.pb.col(BETON).mat(0.66, 2);
    spant(
      M.pb,
      g.at,
      net.K,
      net.V,
      net.R,
      (a, b) => (a < 2 && b < 2 ? 0 : a < 2 || b < 2 ? 0.22 : 0.18),
      -0.28,
      0.26,
      0.11
    );
  },
  /** gat tussen twee puien in de hal */
  gat(M, [, ax, az, bx, bz, soort]) {
    const L = Math.hypot(bx - ax, bz - az),
      g = tuig(M, (ax + bx) / 2, 2.75, (az + bz) / 2, -(bz - az) / L, (bx - ax) / L),
      { pb, bak, bord, doos } = g,
      h = L / 2 + 0.14,
      K = stof('eik'),
      z = Math.abs(ax * 3 + az) | 0;
    bak(-h, h, 0, 3.86, -0.02, 0.035, soort === 'groen' ? K : [[0.3, 0.315, 0.33], 5]);
    pb.col(ZWART).mat(0.45, 0.2);
    doos(-h, h, 0, 0.14, 0, 0.05);
    doos(-h, h, 2.86, 2.95, 0, 0.1);
    bak(-h, h, 2.95, 3.61, 0, 0.12, soort === 'groen' ? K : stof('alu'));
    if (soort === 'groen') {
      bak(-h + 0.16, h - 0.16, 0.42, 2.7, 0.02, 0.09, [[1, 1, 1], 12]);
      blaadjes(g, -h + 0.24, h - 0.24, 0.5, 2.62, 0.1, 210, z);
      bak(-h + 0.1, h - 0.1, 0.36, 0.42, 0, 0.16, K);
      bak(-h + 0.1, h - 0.1, 2.7, 2.76, 0, 0.16, K);
      for (const e of [-h + 0.1, h - 0.16]) bak(e, e + 0.06, 0.36, 2.76, 0, 0.16, K);
    }
    if (soort === 'poster') {
      const m = Math.max(1, Math.floor(L / 1.45));
      for (let k = 0; k < m; k++) poster(g, -h + (L * (k + 0.5)) / m, 1.62, 1.1, 1.62, 0.06, z + k * 3);
    }
    if (soort === 'geld') {
      const c = -h + 1.05;
      bak(c - 0.75, c + 0.75, 0.14, 2.62, 0, 0.16, [[0.86, 0.55, 0.02], 0]);
      pb.col(ZWART).mat(0.3, 0.4);
      doos(c - 0.34, c + 0.34, 1.12, 1.62, 0.16, 0.2);
      pb.col([0.1, 0.35, 0.6]).mat(0.2, 0, 2);
      doos(c - 0.22, c + 0.22, 1.24, 1.54, 0.2, 0.204);
      pb.col([0.55, 0.56, 0.57]).mat(0.3, 0.8);
      doos(c - 0.3, c + 0.3, 0.94, 1.08, 0.16, 0.27);
      doos(c + 0.4, c + 0.52, 1.3, 1.5, 0.16, 0.18);
      doos(c - 0.52, c - 0.4, 1.1, 1.34, 0.16, 0.18);
      tekst(g, 't:geld', c, 2.32, 1.2, 0.3, 0.165, 0.9);
      tekst(g, 't:geld2', c, 1.98, 1.2, 0.11, 0.165, 0.9);
      const d = h - 0.85;
      pb.col([0.23, 0.245, 0.26]).mat(0.5, 0.2);
      doos(d - 0.52, d + 0.52, 0.02, 2.26, 0, 0.05);
      pb.col([0.62, 0.62, 0.63]).mat(0.25, 0.9);
      doos(d - 0.44, d - 0.3, 1.02, 1.05, 0.05, 0.12);
      bord(d - 0.36, d + 0.36, 1.52, 1.8, 0.056, [[0.03, 0.16, 0.34], 5]);
      tekst(g, 't:deur', d, 1.69, 0.62, 0.085, 0.06, 0.3);
      tekst(g, 't:deur2', d, 1.58, 0.56, 0.05, 0.06, 0.3);
    }
    if (soort === 'pakket') {
      const b = 0.52,
        m = Math.floor((L - 0.5) / b),
        c0 = (-m * b) / 2,
        HS = [
          [0.14, 0.44],
          [0.46, 0.76],
          [0.78, 1.24],
          [1.26, 1.56],
          [1.58, 1.88],
          [1.9, 2.34],
        ];
      pb.col([0.055, 0.057, 0.062]).mat(0.4, 0.3);
      doos(c0 - 0.06, -c0 + 0.06, 0.1, 2.44, 0, 0.1);
      for (let k = 0; k < m; k++)
        if (k === m >> 1) {
          pb.col([0.1, 0.11, 0.12]).mat(0.4, 0.3);
          doos(c0 + k * b + 0.01, c0 + (k + 1) * b - 0.01, 0.14, 2.34, 0.1, 0.14);
          pb.col([0.16, 0.42, 0.62]).mat(0.2, 0, 2);
          doos(c0 + k * b + 0.1, c0 + (k + 1) * b - 0.1, 1.18, 1.58, 0.14, 0.144);
        } else
          for (const [a, e] of HS) {
            const o = hash2(k * 7 + z, (a * 100) | 0);
            pb.col(o < 0.72 ? [0.8, 0.27, 0.03] : [0.76, 0.76, 0.74]).mat(0.32, 0.1);
            doos(c0 + k * b + 0.012, c0 + (k + 1) * b - 0.012, a, e, 0.1, 0.125);
            pb.col([0.05, 0.05, 0.055]).mat(0.4);
            doos(
              c0 + (k + 1) * b - 0.07,
              c0 + (k + 1) * b - 0.045,
              (a + e) / 2 - 0.03,
              (a + e) / 2 + 0.03,
              0.125,
              0.132
            );
          }
      tekst(g, 't:pakket', 0, 2.74, 2.2, 0.13, 0.11, 0.9);
      tekst(g, 't:buren', 0, 3.27, Math.min(3.4, L * 0.7), 0.2, 0.125, 0.9);
    }
    if (soort === 'foto') {
      const c = h - 1.35;
      pb.col([0.6, 0.035, 0.03]).mat(0.3, 0.1);
      doos(c - 0.95, c + 0.95, 0, 2.3, 0, 0.62);
      pb.col([0.05, 0.05, 0.055]).mat(0.5);
      doos(c - 0.1, c + 0.7, 0.02, 2.0, 0.6, 0.626);
      bord(c - 0.06, c + 0.66, 0.55, 1.98, 0.632, [[0.05, 0.055, 0.16], 13]);
      bord(c - 0.85, c - 0.22, 1.05, 1.85, 0.628, [[0.8, 0.79, 0.75], 5]);
      for (let k = 0; k < 4; k++) {
        const e = c - 0.69 + (k % 2) * 0.31,
          v = 1.64 - (k >> 1) * 0.38;
        pb.col(
          [
            [0.55, 0.6, 0.66],
            [0.62, 0.56, 0.48],
            [0.5, 0.58, 0.52],
            [0.6, 0.52, 0.55],
          ][k]
        ).mat(0.5);
        doos(e - 0.12, e + 0.12, v - 0.15, v + 0.15, 0.628, 0.632);
        pb.col([0.62, 0.42, 0.32])
          .mat(0.6)
          .at(...g.at(e, v + 0.03, 0.634))
          .sph(0.052, 12, 8);
        pb.col([0.12, 0.13, 0.16]);
        doos(e - 0.09, e + 0.09, v - 0.15, v - 0.05, 0.632, 0.638);
      }
      bord(c - 0.92, c + 0.92, 2.02, 2.27, 0.626, [[0.88, 0.86, 0.82], 6]);
      tekst(g, 't:pasfoto', c - 0.25, 2.145, 0.95, 0.13, 0.63, 0.4);
      bord(c + 0.42, c + 0.88, 2.05, 2.24, 0.63, [[0.6, 0.035, 0.03], 5]);
      tekst(g, 't:lachen', c + 0.65, 2.145, 0.4, 0.07, 0.634, 0.6);
      const m = Math.floor((L - 2.6) / 1.4);
      for (let k = 0; k < m; k++) poster(g, -h + 0.85 + k * 1.4, 1.62, 1.1, 1.62, 0.06, z + k * 5);
      addSeg(
        [
          ...[c - 0.95, c + 0.95].flatMap(d => {
            const q = g.at(d, 0, 0.62);
            return [q[0], q[2]];
          }),
          2.4,
          5.2,
        ],
        'poot' + M.t.k
      );
    }
  },
};
/** gereedschap voor een winkelpui: ruit met inkijk, kozijn en lichtbak erbij */
export const winkel = (M, S) => {
  const g = tuig(M, S.x, S.y, S.z, S.nx, S.nz),
    { i, w } = S,
    { at, doos, bak, pb } = g,
    h2 = w / 2,
    D0 = S.deur - h2,
    bgk = stof(S.bak),
    z_ = ZAAK[ZN[S.zaak]],
    W = S.d > 0 ? S.W : Math.max(w, 8.2),
    m0 = S.d > 0 ? S.o - S.W / 2 : -W / 2,
    m1 = S.d > 0 ? S.o + S.W / 2 : W / 2,
    vrij = S.leeg ? 2 : HAL[S.stijl] || S.stijl === 'west' ? 1 : 0;
  /** ruit met inkijk; is de pui breder dan de zaak, dan komt er een volgende afdeling naast */ g.glas = (
    d0,
    d1,
    v0,
    v1,
    off = 0.055
  ) => {
    const { p, n, u, ix, a, al, az, af } = M;
    for (let k = Math.floor((d0 - m0 + 0.01) / W); m0 + k * W < d1 - 0.01; k++) {
      const e0 = Math.max(d0, m0 + k * W),
        e1 = Math.min(d1, m1 + k * W),
        o = p.length / 3;
      if (e1 - e0 < 0.02) continue;
      for (const [d, v] of [
        [e0, v0],
        [e1, v0],
        [e1, v1],
        [e0, v1],
      ]) {
        p.push(...at(d, v, off));
        n.push(S.nx, 0, S.nz);
        u.push(d + h2 - k * W, v);
        a.push(S.zaak + (S.keer ? 100 : 0), i, w, S.deur);
        al.push(D0 - m0, m1 - D0, vrij, S.dw / 2);
        az.push(...z_[0]);
        af.push(...z_[1]);
      }
      ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
  };
  /** stijlen en regels; bij de deur of open ingang blijft het vrij */ g.kozijn = (H, stap, br, k, plint) => {
    pb.col(k).mat(0.38, 0.1);
    const vakken = (e0, e1) => {
      const m = Math.max(1, Math.round((e1 - e0) / stap));
      if (e1 - e0 < 0.1) return;
      for (let q = 0; q <= m; q++) {
        const d = e0 + ((e1 - e0) * q) / m;
        doos(Math.max(-h2, d - br / 2), Math.min(h2, d + br / 2), 0, H, 0.05, 0.13);
      }
      if (plint) doos(e0, e1, 0, plint, 0.05, 0.125);
    };
    if (S.dw) {
      vakken(-h2, D0 - S.dw / 2);
      vakken(D0 + S.dw / 2, h2);
    } else vakken(-h2, h2);
  };
  /** lichtbak met logo; van dichtbij staan er losse letters op */ g.reclame = (
    d0,
    d1,
    v0,
    v1,
    o0,
    o1,
    k,
    dik = 0.05
  ) => {
    const b = d1 - d0,
      m = S.logo ? Math.max(1, Math.round(b / 11)) : 0;
    if (!m) {
      bak(d0, d1, v0, v1, o0, o1, k);
      return;
    }
    const [H, B] = past(S.logo, (b / m) * 0.84, (v1 - v0) * (k[1] ? 0.92 : 0.74));
    for (let q = 0; q < m; q++) {
      const e0 = d0 + (b * q) / m,
        e1 = d0 + (b * (q + 1)) / m,
        c = (e0 + e1) / 2,
        cv = (v0 + v1) / 2;
      bak(e0, e1, v0, v1, o0, o1, k, [S.logo, c, cv, B / 2, H / 2]);
      if (H > 0.12) g.cl().zet(S.logo, H, (X, Y, o) => at(c + X, cv + Y, o1 + o), g.as, 0.018, 0.018 + dik);
    }
  };
  return Object.assign(g, { S, h2, D0, i, w, bgk, bordK: bgk[1] ? [0.86, 0.86, 0.85] : bgk[0] });
};
