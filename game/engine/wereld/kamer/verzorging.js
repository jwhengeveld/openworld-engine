// Inrichtingen: parfumerie, juwelier, opticien, drogist en kapper.
import { DR } from './drukwerk.js';
import { PI, HP, mengK, vormG, draai } from './vormen.js';
import { clamp } from '../../kern/core.js';

/** parfumerie */
export function* parfum(kamer) {
  const {
    S,
    W,
    D,
    w2,
    nm,
    F,
    b,
    r,
    j,
    kies,
    bakK,
    af,
    op,
    k,
    bx,
    rb,
    cy,
    bots,
    pl,
    lg,
    bd,
    MB,
    mk,
    HOUTD,
    WIT,
    ZWART,
    GOUD,
    LED,
    kast,
    tafel,
    fles,
    kassa,
    spiegel,
    affiche,
    groep,
    strook,
    achterdeur,
    poortjes,
    etalage,
    zE,
    klanten,
    logoWand,
  } = kamer;
  const z0 = zE(1.15),
    P = S.meubels === 'h' ? HOUTD : S.meubels === 'z' ? ZWART : WIT,
    geurR = (y, hh, L, d) => {
      const F3 = kies([
        [
          [0.8, 0.5, 0.16],
          [0.72, 0.34, 0.08],
          [0.82, 0.66, 0.4],
        ],
        [
          [0.74, 0.36, 0.42],
          [0.8, 0.58, 0.58],
          [0.62, 0.2, 0.3],
        ],
        [
          [0.16, 0.3, 0.22],
          [0.4, 0.5, 0.3],
          [0.74, 0.72, 0.6],
        ],
        [
          [0.2, 0.34, 0.52],
          [0.55, 0.66, 0.74],
          [0.8, 0.8, 0.78],
        ],
        [
          [0.4, 0.22, 0.46],
          [0.66, 0.5, 0.7],
          [0.8, 0.74, 0.78],
        ],
        [
          [0.045, 0.042, 0.045],
          [0.62, 0.46, 0.2],
          [0.76, 0.73, 0.68],
        ],
      ]);
      let x = -L / 2 + 0.05;
      while (x < L / 2 - 0.05) {
        const t = kies([0, 0, 1, 2, 5, 5, 7, 9, 9]),
          h = Math.min(hh * 0.92, t === 7 ? 0.075 : t === 9 ? 0.1 + r() * 0.12 : 0.13 + r() * 0.08),
          kl = kies(F3),
          i = (r() * 16) | 0,
          m = 2 + ((r() * 4) | 0),
          st = t === 9 ? 0.075 + r() * 0.06 : t === 7 ? 0.092 : t === 0 ? h * 0.7 : t === 5 ? h * 0.42 : h * 0.6;
        for (let q = 0; q < m && x < L / 2 - 0.04; q++, x += st + 0.01) {
          if (t === 9) {
            k(kl, 0.45);
            rb(x + st / 2, y, d - 0.09, st, h, 0.11, 0.003);
            pl(x + st / 2, y + h * 0.5, d - 0.0345, st * 0.72, h * 0.62, DR.geur[i], 21);
          } else {
            fles(x + st / 2, y, d - 0.07, t, h, kl, DR.geur[i], 0, 0.1);
            if (F && t !== 7 && r() < 0.6) fles(x + st / 2, y, d - 0.16, t, h, kl, null, 0, 0);
          }
        }
        x += 0.025;
      }
    };
  etalage(0.4, (L, h, d) => {
    affiche(-L * 0.22, h + 0.02, 0.1, 1.25, DR.affiche[4]);
    mk();
    for (let i = 0; i < 3; i++) {
      const x = -L / 2 + ((i + 0.5) * L) / 3,
        hh = [0.3, 0.12, 0.22][i];
      rb(x, h, 0.52, L / 3 - 0.1, hh, 0.3, 0.008, MB[1]);
      fles(
        x - 0.06,
        h + hh,
        0.52,
        kies([0, 1]),
        0.22,
        kies([
          [0.75, 0.52, 0.28],
          [0.7, 0.38, 0.4],
        ]),
        DR.geur[i],
        j(0.2),
        0.2
      );
      fles(x + 0.09, h + hh, 0.58, 2, 0.15, [0.42, 0.55, 0.62], DR.geur[i + 5], 0, 0.2);
    }
  });
  if (af()) yield;
  const wand = (w, i, n) => {
    const m = i % 4 === 2;
    if (m) {
      k(P[0], P[2]);
      bx(0, 0, 0.012, w, 2.75, 0.02, P[1]);
      spiegel(0, 0.95, 0.02, w * 0.62, 1.3, [0.7, 0.55, 0.32], 1);
      mk(P);
      rb(0, 0.82, 0.2, w - 0.06, 0.05, 0.38, 0.01, P[1]);
      /* make-up: kleurplaatjes en lippenstiften */ groep(F ? 5 : 3, q => {
        const X = -w / 2 + 0.15 + (q * (w - 0.2)) / 5;
        k([0.02, 0.02, 0.022], 0.25);
        b.at(X, 0.885, 0.26, 0.22).box(0.17, 0.012, 0.12);
        for (let u = 0; u < 12; u++) {
          const g = u / 12;
          k([0.75 - g * 0.45, 0.38 - g * 0.3, 0.34 - g * 0.24], 0.5);
          b.at(X - 0.06 + (u % 4) * 0.04, 0.894 - ((u / 4) | 0) * 0.0, 0.225 + ((u / 4) | 0) * 0.034, 0.22).cyl(
            0.013,
            0.013,
            0.006,
            8
          );
        }
      });
      groep(12, q => {
        const X = -w / 2 + 0.1 + (q * (w - 0.2)) / 12;
        k([0.02, 0.02, 0.022], 0.2, 0.3);
        cy(X, 0.87, 0.1, 0.009, 0.009, 0.045, 7);
        k([0.55 - q * 0.025, 0.04 + q * 0.012, 0.08 + q * 0.01], 0.3);
        cy(X, 0.915, 0.1, 0.006, 0.0065, 0.02, 6);
      });
      bots(0, 0.2, w, 0.4, 1);
    } else {
      kast(
        w,
        { h: 2.25, n: 6, d: 0.3, y0: 0.52, led: 1.25, rug: [mengK(P[0], [0.8, 0.78, 0.74], 0.5), 0, 0.3], m: P },
        geurR
      );
      k(P[0], 0.4);
      rb(0, 2.27, 0.16, w - 0.02, 0.42, 0.3, 0.008, P[1]);
      i % 2
        ? S.logo && lg(0, 2.48, 0.316, w * 0.6, 0.2, 20)
        : bd(kies(['NIEUW', 'NIEUW', 'AANBIEDING']), 0, 2.48, 0.316, 0.6, 22);
      LED(0, 2.266, 0.31, w - 0.06, 1);
    }
  };
  yield* strook('L', z0, D - 0.3, 1.2, wand);
  yield* strook('R', z0, D - 0.3, 1.2, wand);
  yield* strook('A', -w2 + 0.4, w2 - 1.3, 1.2, (w, i, n) =>
    i === n >> 1 ? logoWand(w, 0, 2.75, 3, bakK) : wand(w, i ? 0 : 1, n)
  );
  achterdeur(1);
  op(-w2 * 0.12, D - 1.5, PI, () => kassa(Math.min(2.6, W * 0.3), { lat: S.meubels === 'h' ? 2 : 0 }));
  poortjes();
  if (af()) yield;
  const nx = Math.max(1, Math.floor((W - 2.6) / 2.4));
  for (let z = z0 + 1.05, q = 0; z < D - 2.9; z += 2.25, q++)
    for (let i = 0; i < nx; i++) {
      const x = ((i - (nx - 1) / 2) * (W - 2.2)) / nx,
        t = (q + i) % 3;
      op(x, z, HP, () => {
        if (t === 1) {
          tafel(1.5, 0.9, 0.86, 'blok', P);
          k([0.7, 0.68, 0.65], 0.12);
          rb(0, 0.86, 0, 1.54, 0.03, 0.94, 0.008);
          if (nm.includes('ritual') || r() < 0.4) {
            /* wastafel om te proberen */ k([0.6, 0.57, 0.52], 0.25);
            rb(0, 0.89, 0, 0.62, 0.14, 0.46, 0.05, 0, 2);
            k([0.1, 0.16, 0.18], 0.05);
            cy(0, 1.0, 0, 0.19, 0.19, 0.034, 24);
            GOUD();
            b.bar(0, 0.89, -0.28, 0, 1.24, -0.28, 0.012, 7);
            b.bar(0, 1.24, -0.28, 0, 1.22, -0.1, 0.011, 7);
          }
          for (const e of [-1, 1])
            groep(4, u =>
              fles(
                e * (0.38 + (u % 2) * 0.2),
                0.89,
                -0.28 + u * 0.19,
                5,
                0.2,
                [
                  [0.5, 0.34, 0.2],
                  [0.62, 0.56, 0.48],
                  [0.24, 0.3, 0.22],
                ][u % 3],
                DR.geur[(u * 3) % 16],
                e > 0 ? 0 : PI
              )
            );
        } else
          for (const e of [0, PI])
            op(0, 0, e, () =>
              kast(
                1.5,
                {
                  h: 1.28,
                  n: 3,
                  d: 0.36,
                  y0: 0.22,
                  led: 0.8,
                  m: P,
                  rug: [mengK(P[0], [0.8, 0.78, 0.74], 0.5), 0, 0.3],
                },
                geurR
              )
            );
        if (t !== 1) {
          op(0, 0, 0, () => {
            k(P[0], P[2]);
            rb(0, 1.28, 0, 1.52, 0.03, 0.74, 0.008, P[1]);
            groep(5, u =>
              fles(
                -0.55 + u * 0.27,
                1.31,
                0.12,
                kies([0, 1, 2]),
                0.15,
                kies([
                  [0.75, 0.52, 0.28],
                  [0.7, 0.38, 0.4],
                  [0.42, 0.55, 0.62],
                ]),
                DR.geur[u * 2],
                0,
                0.2
              )
            );
            affiche(0, 1.31, -0.1, 0.62, DR.affiche[kies([4, 5])]);
          });
        }
      });
      if (af()) yield;
    }
  klanten([-w2 + 1.0, z0 + 1.7, -HP], [w2 - 1.0, D * 0.5, HP], [w2 * 0.3, z0 + 1.9, 0]);
}

/** juwelier */
export function* juwelier(kamer) {
  const {
    K,
    S,
    W,
    D,
    b,
    r,
    ac,
    af,
    op,
    k,
    bx,
    rb,
    bots,
    mens,
    glas,
    gloed,
    mk,
    HOUTD,
    ZWART,
    LED,
    affiche,
    vitrine,
    groep,
    strook,
    muur,
    achterdeur,
    etalage,
    zE,
    klanten,
    rijAcc,
    logoWand,
  } = kamer;
  const z0 = zE(1.1),
    velvet = mengK(ac, [0.05, 0.045, 0.06], 0.6),
    sier = (y, L, d, donker = 0) => {
      const n = Math.max(2, Math.floor(L / 0.24));
      for (let i = 0; i < n; i++) {
        const x = -L / 2 + ((i + 0.5) * L) / n,
          t = (r() * 4) | 0,
          G2 = r() < 0.6 ? [0.85, 0.62, 0.28] : [0.82, 0.83, 0.85],
          goud = () => k(G2, 0.15, 1);
        if (t === 0) {
          /* halsketting op buste */ k(donker ? [0.045, 0.04, 0.05] : [0.64, 0.6, 0.53], 0.9);
          b.part = 10;
          b.at(x, y, 0).add(
            vormG('bust', () =>
              draai(
                [
                  [0.07, 0],
                  [0.075, 0.02],
                  [0.055, 0.09],
                  [0.03, 0.14],
                  [0.026, 0.17],
                  [0, 0.175],
                ],
                14
              )
            )
          );
          b.part = 0;
          goud();
          b.at(x, y + 0.105, 0.014, HP - 0.45).tor(0.054, 0.0036, 5, 20);
          b.at(x, y + 0.066, 0.066).sph(0.012, 8, 6);
          k([0.5, 0.75, 1], 0.02, 0.3);
          b.at(x, y + 0.064, 0.076).sph(0.008, 7, 5);
        } else if (t === 1) {
          /* horloges op kussens */ groep(2, q => {
            const X = x + (q - 0.5) * 0.095;
            k([0.6, 0.56, 0.5], 0.9);
            b.part = 10;
            b.at(X, y + 0.035, 0, -0.35).rbox(0.055, 0.06, 0.07, 0.018, 1);
            b.part = 0;
            k(r() < 0.5 ? [0.05, 0.035, 0.03] : [0.6, 0.61, 0.62], 0.4, r() < 0.5 ? 0.9 : 0);
            b.at(X, y + 0.04, 0.004, -0.35).rbox(0.022, 0.068, 0.075, 0.008, 1);
            goud();
            b.at(X, y + 0.055, 0.04, HP - 0.35).cyl(0.019, 0.019, 0.009, 14);
            k([0.85, 0.85, 0.82], 0.2);
            b.at(X, y + 0.057, 0.0455, HP - 0.35).cyl(0.0155, 0.0155, 0.002, 14);
          });
        } else if (t === 2) {
          /* ringen in een bakje */ k([0.05, 0.045, 0.055], 0.95);
          b.part = 10;
          rb(x, y, 0, 0.18, 0.025, d * 0.55, 0.008, 10);
          b.part = 0;
          for (let u = 0; u < 5; u++)
            for (let v = 0; v < 3; v++) {
              goud();
              b.at(x - 0.07 + u * 0.035, y + 0.03, (v - 1) * 0.05).tor(0.0095, 0.0018, 4, 9);
              k([0.75, 0.9, 1], 0.02, 0.4);
              b.at(x - 0.07 + u * 0.035, y + 0.042, (v - 1) * 0.05).sph(0.0036, 5, 4);
            }
        } else {
          /* armbanden op een rol */ k([0.6, 0.56, 0.5], 0.9);
          b.at(x, y + 0.04, 0, 0, 0, HP).cyl(0.028, 0.028, 0.17, 12);
          groep(6, q => {
            goud();
            b.at(x - 0.07 + q * 0.028, y + 0.04, 0, 0, HP).tor(0.031, 0.0022, 4, 12);
          });
        }
      }
    };
  etalage(
    0.66,
    (L, h, d) => {
      k([0.05, 0.045, 0.055], 0.95);
      for (let t = 0; t < 3; t++) {
        const hh = h + t * 0.13;
        bx(0, h, d - 0.2 - t * 0.22, L - 0.06, t * 0.13 + 0.004, 0.22, 10);
        op(0, 0, 0, () => {
          const y0 = hh;
          op(0, d - 0.2 - t * 0.22, 0, () => sier(y0 + 0.004, L - 0.1, 0.2));
        });
      }
      affiche(0, h + 0.42, 0.1, 0.9, DR.affiche[15]);
    },
    { m: S.meubels === 'h' ? HOUTD : ZWART }
  );
  if (af()) yield;
  const wk = function* (kant, a, c) {
    yield* strook(kant, a, c, 1.25, (w, i) => {
      mk(HOUTD);
      bx(0, 0, 0.16, w, 0.82, 0.32, 11);
      k(muur, 0.6);
      bx(0, 0.82, 0.012, w, 1.75, 0.02);
      if (i % 3 === 2) {
        affiche(0, 1.02, 0.024, 1.1, DR.affiche[15]);
        mk(HOUTD);
        rb(0, 0.82, 0.17, w, 0.03, 0.36, 0.006, 11);
        rijAcc(['klok', 'doos_paars', 'etui_paard', 'etui_paars'], w - 0.1, 0.85, 0.16, 0.2, 0.8);
      } else {
        for (let q = 0; q < 4; q++) {
          const y = 0.9 + q * 0.36;
          gloed(-w / 2 + 0.03, w / 2 - 0.03, y, y + 0.34, 0.024, [0.7, 0.66, 0.6], 0.03, 0.42);
          op(0, 0.13, 0, () => sier(y + 0.008, w - 0.12, 0.2));
          k([0.75, 0.8, 0.8], 0.05);
          bx(0, y, 0.13, w - 0.05, 0.008, 0.22);
          LED(0, y + 0.335, 0.22, w - 0.08, 1.2);
        }
        glas(0, 1.6, 0.25, w - 0.02, 1.48);
        mk(ZWART);
        for (const e of [-1, 1]) bx(e * (w / 2 - 0.008), 0.82, 0.135, 0.016, 1.54, 0.25);
        mk(HOUTD);
        bx(0, 2.36, 0.135, w, 0.05, 0.27, 11);
      }
      bots(0, 0.16, w, 0.34, 2.3);
    });
  };
  yield* wk('L', z0, D - 0.3);
  yield* wk('R', z0, D - 0.3);
  op(0, D - 0.02, PI, () => logoWand(Math.min(W - 1.8, 3.6), 0, 2.9, 3, velvet));
  achterdeur(1);
  op(-W * 0.05, D - 1.6, PI, () => {
    vitrine(Math.min(2.4, W * 0.4), 0.6, { h0: 0.74, h1: 1.02, m: HOUTD, bodem: velvet }, (y, L, d) => sier(y, L, d));
    mens(-0.2, -0.7, 0, { rol: 'werk' });
    K.till = { x: 0, z: 0.95 };
  });
  if (af()) yield;
  const nx = W > 7 ? 2 : 1;
  for (let z = z0 + 1.2, q = 0; z < D - 3; z += 2.2, q++)
    for (let i = 0; i < nx; i++) {
      op((i - (nx - 1) / 2) * W * 0.36, z, q % 2 ? 0 : HP, () =>
        vitrine(1.35, 0.6, { h0: 0.82, h1: 1.22, m: q % 2 ? ZWART : HOUTD, bodem: velvet }, (y, L, d) => {
          op(0, -0.12, 0, () => sier(y, L, d * 0.5));
          op(0, 0.12, 0, () => sier(y, L, d * 0.5, 1));
        })
      );
      if (af()) yield;
    }
  klanten([0.95, z0 + 1.3, -HP], [-W * 0.05, D - 2.6, 0]);
}

/** opticien of hoorwinkel */
export function* optiek(kamer) {
  const {
    S,
    W,
    D,
    w2,
    sub,
    b,
    r,
    j,
    af,
    op,
    k,
    bx,
    rb,
    cy,
    bots,
    mens,
    pl,
    lg,
    gloed,
    mk,
    HOUTL,
    HOUTD,
    WIT,
    CHROOM,
    LED,
    tafel,
    kassa,
    affiche,
    stoel,
    bril,
    groep,
    strook,
    muur,
    achterdeur,
    etalage,
    zE,
    klanten,
    rijAcc,
    logoWand,
  } = kamer;
  const hoor = sub === 'hoor',
    z0 = zE(1.0),
    P = S.meubels === 'h' ? HOUTL : WIT;
  etalage(0.34, (L, h, d) => {
    mk(P);
    groep(Math.max(2, Math.round(L / 0.42)), (i, n) => {
      const x = -L / 2 + ((i + 0.5) * L) / n,
        hh = 0.1 + ((i * 37) % 4) * 0.11;
      rb(x, h, 0.5, 0.26, hh, 0.26, 0.008, P[1]);
      bril(x, h + hh + 0.045, 0.56, j(0.3));
    });
    affiche(L * 0.1, h + 0.1, 0.06, 1.15, DR.affiche[13]);
  });
  if (af()) yield;
  const wand = (w, i, n) => {
    if (i % 4 === 3) {
      k(muur, 0.6);
      bx(0, 0, 0.012, w, 2.7, 0.02);
      affiche(-w * 0.02, 0.86, 0.024, 1.45, DR.affiche[13]);
      return;
    }
    mk(P);
    bx(0, 0, 0.14, w - 0.01, 0.62, 0.28, P[1]);
    k([0.02, 0.02, 0.022], 0.4);
    for (const y of [0.2, 0.41]) bx(0, y, 0.283, w - 0.06, 0.006, 0.004);
    const rij = hoor ? 5 : 9,
      st = 1.66 / rij;
    for (let q = 0; q < rij; q++) {
      const y = 0.72 + q * st;
      gloed(-w / 2 + 0.03, w / 2 - 0.03, y, y + st * 0.96, 0.014, [0.8, 0.79, 0.76], 0.16, 0.46);
      k([0.78, 0.8, 0.8], 0.08);
      bx(0, y, 0.075, w - 0.06, 0.008, 0.13);
      if (hoor) rijAcc(['doos_paars', 'etui_paars', 'klok', 'muis', 'lamp_zak'], w - 0.1, y + 0.008, 0.08, 0.22, 0.6);
      else {
        const m = Math.floor((w - 0.08) / 0.175);
        for (let u = 0; u < m; u++)
          if (r() < 0.94) bril(-w / 2 + 0.04 + ((u + 0.5) * (w - 0.08)) / m, y + 0.04, 0.115, j(0.05));
      }
    }
    mk(P);
    for (const e of [-1, 1]) bx(e * (w / 2 - 0.012), 0.62, 0.08, 0.024, 1.82, 0.16, P[1]);
    bx(0, 2.42, 0.09, w, 0.16, 0.18, P[1]);
    LED(0, 2.412, 0.15, w - 0.05, 1.1);
    if (i % 2 === 0) lg(0, 2.5, 0.182, w * 0.5, 0.1);
    bots(0, 0.14, w, 0.3, 2.4);
  };
  yield* strook('L', z0, D - 0.3, 1.3, wand);
  yield* strook('R', z0, D - 0.3, 1.3, wand);
  op(-w2 * 0.3, D - 0.02, PI, () =>
    logoWand(Math.min(W * 0.5, 3), 0, 2.8, 18, S.meubels === 'h' ? HOUTL[0] : HOUTD[0])
  );
  op(-w2 * 0.3, D - 1.55, PI, () => kassa(Math.min(2.2, W * 0.36)));
  achterdeur(1);
  if (af()) yield;
  for (let z = z0 + 1.2, q = 0; z < D - 2.8; z += 2.3, q++) {
    op(q % 2 ? -0.3 : 0.2, z, HP, () => {
      tafel(1.45, 0.72, 0.74, 'poot', P);
      rb(0, 0.74, 0, 0.9, 0.012, 0.4, 0.004);
      for (const e of [-1, 1]) {
        op(e * 0.45, 0, e > 0 ? 0 : PI, () => {
          CHROOM();
          cy(0, 0.74, 0, 0.07, 0.08, 0.012, 16);
          b.bar(0, 0.74, 0, 0, 0.9, 0, 0.008, 6);
          k([0.03, 0.03, 0.03], 0.4);
          b.at(0, 1.06, 0, HP - 0.1).cyl(0.15, 0.15, 0.014, 26);
          pl(0, 1.06, 0.012, 0.2, 0.2, [0, 0, 1, 1], 13, 0.1);
        });
      }
      groep(5, u => bril(-0.34 + u * 0.17, 0.785, 0.1, j(0.3)));
    });
    stoel(q % 2 ? 0.55 : 1.05, z + 0.3, -HP, 2, [0.72, 0.71, 0.69]);
    stoel(q % 2 ? -1.12 : -0.65, z - 0.3, HP, 2, [0.72, 0.71, 0.69]);
    if (q === 0) mens(q % 2 ? 0.55 : 1.05, z + 0.3, -HP, { pose: 3 });
    if (q === 0) mens(-0.85, z - 0.3, HP, { rol: 'werk' });
    if (af()) yield;
  }
  klanten([w2 - 0.95, D * 0.45, HP]);
}

/** drogist */
export function* drogist(kamer) {
  const {
    W,
    D,
    w2,
    r,
    kies,
    ac,
    bakK,
    af,
    op,
    k,
    rb,
    lg,
    bd,
    pak,
    MB,
    mk,
    kast,
    eiland,
    fles,
    kassa,
    affiche,
    groep,
    strook,
    achterdeur,
    poortjes,
    etalage,
    zE,
    klanten,
    logoWand,
  } = kamer;
  const z0 = zE(1.0),
    P = MB,
    ddr = (y, hh, l, d) => {
      let x = -l / 2 + 0.05;
      while (x < l / 2 - 0.05) {
        const t = r();
        if (t < 0.55) {
          const v = r() < 0.6 ? 5 : r() < 0.5 ? 2 : 7,
            h = Math.min(hh * 0.92, v === 7 ? 0.075 : 0.15 + r() * 0.08),
            kl = kies([
              [0.72, 0.72, 0.7],
              [0.6, 0.72, 0.72],
              [0.7, 0.4, 0.46],
              [0.3, 0.45, 0.25],
              [0.78, 0.62, 0.28],
              [0.35, 0.3, 0.52],
              [0.05, 0.05, 0.055],
            ]),
            uv = DR.geur[(r() * 16) | 0],
            st = v === 7 ? 0.095 : h * 0.42,
            m = 2 + ((r() * 4) | 0);
          for (let q = 0; q < m && x < l / 2 - 0.04; q++, x += st + 0.008) fles(x, y, d - 0.06, v, h, kl, uv);
          x += 0.02;
        } else {
          const cel = 16 + ((r() * 8) | 0),
            w = 0.05 + r() * 0.06,
            h = Math.min(hh * 0.9, 0.1 + r() * 0.12),
            m = 2 + ((r() * 4) | 0);
          for (let q = 0; q < m && x + w < l / 2 - 0.01; q++, x += w + 0.005)
            pak(x + w / 2, y, d - 0.08, w, h, 0.11, cel);
          x += 0.015;
        }
      }
    };
  etalage(0.4, (L, h, d) => {
    mk();
    groep(4, i => {
      const x = -L / 2 + ((i + 0.5) * L) / 4,
        hh = [0.1, 0.28, 0.18, 0.34][i];
      rb(x, h, 0.45, L / 4 - 0.05, hh, 0.3, 0.006, P[1]);
      op(x, 0, 0, () => ddr(h + hh, 0.3, L / 4 - 0.06, 0.55));
    });
    affiche(0, h + 0.55, 0.06, 0.95, DR.affiche[kies([4, 13, 15])]);
  });
  if (af()) yield;
  const wd = (w, i) => {
    kast(w, { h: 2.24, n: 6, d: 0.36, m: P, led: 0.6 }, ddr);
    k(i % 2 ? ac : bakK, 0.4);
    rb(0, 2.26, 0.17, w, 0.3, 0.34, 0.006);
    i % 2
      ? bd(kies(['AANBIEDING', 'NIEUW', '2e HALVE PRIJS']), 0, 2.41, 0.342, 0.62, 22)
      : lg(0, 2.41, 0.342, w * 0.55, 0.18, 19);
  };
  yield* strook('L', z0, D - 0.3, 1.2, wd);
  yield* strook('R', z0, D - 0.3, 1.2, wd);
  yield* strook('A', -w2 + 0.4, w2 - 1.3, 1.2, (w, i, n) => (i === n >> 1 ? logoWand(w, 0, 3.0, 3, bakK) : wd(w, i)));
  achterdeur(1);
  op(-w2 * 0.15, D - 1.5, PI, () => kassa(Math.min(2.4, W * 0.38), { kl: ac }));
  poortjes();
  if (af()) yield;
  const nx = Math.max(1, Math.floor((W - 2.0) / 1.95));
  for (let i = 0; i < nx; i++)
    for (let z = z0 + 1.15; z < D - 2.8; z += 1.62) {
      op(((i - (nx - 1) / 2) * (W - 1.6)) / nx, z, HP, () => {
        eiland(1.36, { m: P, h: 1.5, n: 5 }, ddr);
      });
      if (af()) yield;
    }
  klanten([-w2 + 1.0, z0 + 1.4, -HP], [w2 - 1.0, D * 0.5, HP], [-w2 * 0.15, D - 2.3, 0]);
}

/** kapper of nagelstudio */
export function* kapper(kamer) {
  const {
    K,
    S,
    W,
    D,
    w2,
    sub,
    b,
    r,
    j,
    kies,
    ac,
    af,
    op,
    k,
    bx,
    rb,
    cy,
    bots,
    mens,
    MB,
    mk,
    HOUTL,
    HOUTD,
    ZWART,
    CHROOM,
    fles,
    kassa,
    spiegel,
    affiche,
    stoel,
    bank,
    groep,
    plantje,
    plantV,
    strook,
    muur,
    achterdeur,
    logoWand,
    wasb1,
    wasb,
  } = kamer;
  const z0 = 1.6,
    nag = sub === 'nagels',
    P = S.meubels === 'h' ? HOUTL : S.meubels === 'z' ? ZWART : MB;
  for (const [a, c] of K.ruit)
    op((a + c) / 2, 0.1, 0, () => {
      groep(1, () => {
        affiche(0, 0.65, 0.05, 1.2, DR.affiche[nag ? 5 : 14]);
      });
      mk(P);
      rb(0, 0.0, 0.25, c - a - 0.2, 0.5, 0.3, 0.008, P[1]);
      groep(3, i => plantje(-(c - a) * 0.3 + i * (c - a) * 0.3, 0.5, 0.25, 0.9));
      bots(0, 0.25, c - a, 0.4, 0.6);
    });
  if (af()) yield;
  const post = (w, i) => {
    if (nag) {
      /* tafel met twee stoelen en een lampje */ mk(P);
      rb(0, 0.73, 0.62, w - 0.25, 0.035, 0.5, 0.01, P[1]);
      for (const e of [-1, 1]) bx(e * (w / 2 - 0.22), 0, 0.62, 0.04, 0.73, 0.44, P[1]);
      k([0.8, 0.55, 0.6], 0.3);
      rb(-0.18, 0.765, 0.62, 0.22, 0.1, 0.18, 0.03, 0, 2);
      k([0.6, 0.7, 1], 0.3, 0, 2);
      bx(-0.18, 0.8, 0.715, 0.14, 0.04, 0.01);
      k([0.05, 0.05, 0.055], 0.4);
      b.bar(w * 0.3, 0.76, 0.5, w * 0.3, 1.12, 0.5, 0.01, 6);
      b.bar(w * 0.3, 1.12, 0.5, 0, 1.16, 0.62, 0.01, 6);
      k([1, 0.96, 0.9]);
      bx(0, 1.13, 0.62, 0.34, 0.015, 0.05, 7);
      groep(8, u =>
        fles(
          0.02 + u * 0.042,
          0.765,
          0.56,
          6,
          0.075,
          kies([
            [0.65, 0.04, 0.08],
            [0.7, 0.3, 0.4],
            [0.3, 0.04, 0.1],
            [0.75, 0.6, 0.55],
            [0.05, 0.05, 0.12],
          ]),
          null
        )
      );
      stoel(0, 1.18, PI, 2, [0.72, 0.52, 0.55]);
      stoel(0, 0.22, 0, 1);
      bots(0, 0.62, w - 0.2, 0.5, 0.8);
      if (r() < 0.7) {
        mens(0, 0.24, 0, { pose: 3, rol: 'werk' });
        mens(0, 1.16, PI, { pose: 3 });
      }
      k(muur, 0.6);
      for (const y of [1.45, 1.7, 1.95, 2.2]) {
        mk(P);
        rb(0, y, 0.05, w - 0.1, 0.015, 0.08, 0.003, P[1]);
        let x = -w / 2 + 0.1;
        while (x < w / 2 - 0.08) {
          const h = x * 0.9 + 0.9;
          fles(
            x,
            y + 0.015,
            0.05,
            6,
            0.07,
            [
              0.45 + 0.3 * Math.sin(h * 3 + y),
              0.12 + 0.18 * Math.abs(Math.sin(h * 2)),
              0.22 + 0.2 * Math.sin(h * 5 + y * 3),
            ].map(q => clamp(q, 0.02, 0.8)),
            null
          );
          x += 0.036;
        }
      }
      return;
    }
    spiegel(0, 0.95, 0.02, w * 0.6, 1.35, P[0], 1);
    mk(P);
    rb(0, 0.8, 0.16, w * 0.74, 0.04, 0.3, 0.008, P[1]);
    k([0.55, 0.56, 0.57], 0.3, 0.8);
    b.at(-w * 0.22, 0.87, 0.15, 0, 0.4, HP * 0.9).cyl(0.03, 0.035, 0.16, 10);
    k([0.03, 0.03, 0.034], 0.4);
    b.bar(-w * 0.22, 0.86, 0.15, -w * 0.2, 0.76, 0.19, 0.018, 8);
    for (let u = 0; u < 4; u++)
      fles(
        w * 0.06 + u * 0.07,
        0.84,
        0.1,
        kies([5, 5, 2]),
        0.16 + r() * 0.04,
        kies([
          [0.05, 0.05, 0.055],
          [0.7, 0.68, 0.64],
          [0.5, 0.3, 0.14],
        ]),
        DR.geur[(r() * 16) | 0]
      );
    /* kappersstoel */ op(0, 1.05, PI + j(0.2), () => {
      CHROOM();
      cy(0, 0, 0, 0.27, 0.29, 0.025, 28);
      cy(0, 0.025, 0, 0.045, 0.045, 0.34, 14);
      k(P[0] === ZWART[0] || r() < 0.7 ? [0.035, 0.033, 0.034] : mengK(ac, [0.1, 0.1, 0.1], 0.4), 0.38);
      b.at(0, 0.44, 0).rbox(0.5, 0.13, 0.5, 0.05, 2);
      b.at(0, 0.76, -0.24, -0.16).rbox(0.48, 0.54, 0.1, 0.045, 2);
      b.at(0, 1.1, -0.29, -0.16).rbox(0.26, 0.14, 0.08, 0.035, 2);
      for (const e of [-1, 1]) {
        b.at(e * 0.29, 0.64, -0.02).rbox(0.06, 0.05, 0.38, 0.02, 1);
        CHROOM();
        b.bar(e * 0.29, 0.62, 0.12, e * 0.26, 0.42, 0.12, 0.012, 6);
        b.bar(e * 0.29, 0.62, -0.14, e * 0.26, 0.42, -0.14, 0.012, 6);
        k([0.035, 0.033, 0.034], 0.38);
      }
      CHROOM();
      b.bar(-0.14, 0.2, 0.4, 0.14, 0.2, 0.4, 0.014, 7);
      for (const e of [-1, 1]) b.bar(e * 0.12, 0.2, 0.4, e * 0.1, 0.38, 0.2, 0.012, 6);
    });
    bots(0, 1.05, 0.6, 0.6, 0.9);
    if (r() < 0.55) {
      mens(0, 1.02, PI, { pose: 3, y: 0.1 });
      if (r() < 0.8) mens(0.12, 1.62, PI, { rol: 'werk' });
    }
  };
  yield* strook('L', z0, D - 1.4, 1.45, post);
  if (W > 5)
    yield* strook('R', z0 + 1.6, D - 1.4, 1.45, (w, i, n) => (nag || i < n - 1 || D < 7 ? post(w, i) : wasb(w)));
  const kx = W > 5 ? w2 - 1.4 : 0;
  op(-w2 * 0.2, D - 0.02, PI, () => {
    logoWand(Math.min(W - 1.6, 3.2), 0, 3.0, 18, HOUTD[0]);
  });
  op(W > 5 ? w2 - 0.75 : 0, W > 5 ? 1.55 : D - 1.5, W > 5 ? -HP : PI, () => kassa(1.5, { lat: P === HOUTL ? 1 : 0 }));
  if (af()) yield;
  if (!nag && W > 5)
    op(-0.2, D - 0.5, PI, () => {
      for (const e of [-1, 0, 1]) op(e * 0.75, 0, 0, () => wasb1());
    });
  if (D > 6) {
    bank(-w2 * 0.1, 1.1 + 0.6, 0, 1.3, mengK(ac, [0.12, 0.11, 0.11], 0.5));
    if (r() < 0.6) mens(-w2 * 0.1, 1.72, 0, { pose: 3 });
  }
  plantV(-w2 + 0.5, 1.0);
  achterdeur(1);
}
