// Inrichtingen: telefoons, elektronica en speelhal.
import { DR, DRK } from './drukwerk.js';
import { PI, HP, mengK, FELD } from './vormen.js';

/** telefoonwinkel */
export function* telefoon(kamer) {
  const {
    W,
    D,
    w2,
    b,
    s,
    r,
    kies,
    ac,
    bakK,
    af,
    op,
    k,
    bx,
    rb,
    bots,
    pl,
    bd,
    mk,
    WIT,
    CHROOM,
    tafel,
    kassa,
    affiche,
    stoel,
    groep,
    tel_,
    strook,
    muur,
    achterdeur,
    etalage,
    zE,
    klanten,
    logoWand,
  } = kamer;
  const z0 = zE(1.05),
    P = [mengK(ac, muur, 0.15), 0, 0.5];
  etalage(0.42, (L, h, d) => {
    for (let i = 0, n = Math.max(1, Math.round(L / 1.0)); i < n; i++) {
      const x = -L / 2 + ((i + 0.5) * L) / n;
      affiche(x, h + 0.06, 0.12, 1.15, DR.affiche[12]);
    }
    groep(Math.max(2, Math.round(L / 0.28)), (i, n) => tel_(-L / 2 + ((i + 0.5) * L) / n, h, d - 0.22, i));
  });
  if (af()) yield;
  yield* strook('L', z0, D - 0.3, 1.25, (w, i) => {
    k(i % 3 === 1 ? P[0] : muur, 0.6);
    bx(0, 0.09, 0.012, w - 0.012, 2.6, 0.022);
    if (i % 3 === 1) affiche(0, 0.95, 0.024, Math.min(1.5, w * 1.2), DR.affiche[kies([12, 12, 8])]);
    else {
      /* hoesjes aan haken */ for (let y = 0; y < 7; y++)
        for (let x = 0; x < Math.floor((w - 0.1) / 0.13); x++) {
          const X = -w / 2 + 0.11 + x * 0.13,
            Y = 0.62 + y * 0.235;
          CHROOM();
          b.bar(X, Y + 0.19, 0.02, X, Y + 0.19, 0.13, 0.003, 4);
          for (let q = 0; q < 3; q++)
            if (r() < 0.85) {
              const n2 = kies(['hoes', 'hoes_delft', 'hoes_roze', 'hoes_ruit', 'hoes_stip']);
              if (r() < 0.5) s.zet(n2, X, Y + 0.1, -(0.115 - q * 0.035), PI, { rx: HP, mid: 1, ao: 0.9 });
              else {
                k(kies(FELD.fel), 0.35);
                rb(X, Y + 0.03, 0.115 - q * 0.035, 0.075, 0.15, 0.01, 0.004);
              }
            }
        }
      bd(kies(['NIEUW', 'AANBIEDING', '2e HALVE PRIJS']), 0, 2.45, 0.03, 0.62);
    }
    bots(0, 0.09, w, 0.18, 2.2);
  });
  yield* strook('R', z0, D - 0.3, 1.5, (w, i) => {
    k(i % 2 ? muur : P[0], 0.6);
    bx(0, 0.09, 0.012, w - 0.012, 2.6, 0.022);
    k([0.015, 0.015, 0.017], 0.25);
    rb(0, 1.35, 0.05, w * 0.86, w * 0.86 * 0.5625, 0.045, 0.008);
    pl(
      0,
      1.35 + w * 0.43 * 0.5625,
      0.076,
      w * 0.83,
      w * 0.83 * 0.5625,
      DRK('scherm', i * 3 + 1),
      22,
      0,
      0,
      [0.9, 1, 1]
    );
    mk(WIT);
    rb(0, 0.88, 0.2, w - 0.1, 0.035, 0.36, 0.008);
    groep(5, u => tel_(-w / 2 + 0.15 + ((u + 0.5) * (w - 0.3)) / 5, 0.915, 0.22, u + i));
    bots(0, 0.2, w, 0.4, 1);
  });
  const nx = W > 7 ? 2 : 1;
  for (let z = z0 + 1.1, q = 0; z < D - 3; z += 2.3, q++)
    for (let i = 0; i < nx; i++) {
      const x = (i - (nx - 1) / 2) * W * 0.34;
      op(x, z, HP, () => {
        tafel(1.75, 0.8, 0.9, 'blok', WIT);
        for (const e of [-1, 1]) groep(5, u => tel_(-0.7 + u * 0.35, 0.9, e * 0.2, u * 3 + q, e > 0 ? 0 : PI));
        k(ac, 0.4);
        rb(0, 0.9, 0, 1.5, 0.012, 0.03, 0.004);
      });
      if (af()) yield;
      stoel(x + 0.75, z + 0.4, -HP, 3);
    }
  op(0, D - 0.02, PI, () => logoWand(Math.min(W - 1.6, 4.4), 0, 2.9, 3, bakK));
  op(-W * 0.06, D - 1.6, PI, () => kassa(Math.min(2.6, W * 0.42), { kl: ac.map(q => q * 0.8) }));
  if (W > 6) achterdeur(1);
  klanten([0.95, z0 + 1.2, -HP], [-w2 + 1.0, D * 0.5, -HP], [-W * 0.06, D - 2.4, 0]);
}

/** speelhal */
export function* casino(kamer) {
  const { W, D, b, r, af, op, k, bx, rb, cy, bots, mens, pl, HOUTD, CHROOM, kassa, achterdeur, klanten, logoWand } =
    kamer;
  const kast_ = (x, z, f, i) =>
    op(x, z, f, () => {
      const kl = [
        [0.45, 0.03, 0.05],
        [0.05, 0.08, 0.35],
        [0.3, 0.06, 0.3],
        [0.5, 0.32, 0.05],
      ][i % 4];
      k([0.03, 0.028, 0.035], 0.3, 0.3);
      rb(0, 0, 0, 0.62, 0.75, 0.56, 0.02);
      b.at(0, 0.82, 0.05, 0.5).rbox(0.62, 0.16, 0.42, 0.03, 1);
      rb(0, 0.84, -0.12, 0.62, 1.1, 0.3, 0.03);
      k(kl, 0.2, 0.5);
      for (const e of [-1, 1]) rb(e * 0.305, 0.1, 0.02, 0.03, 1.85, 0.4, 0.012);
      pl(0, 1.28, 0.034, 0.52, 0.44, DRK('scherm', 4), 22, 0.06, 0, [1, 1, 1]);
      pl(0, 1.7, 0.034, 0.52, 0.28, DRK('scherm', 4), 22, 0, 0, [0.8, 1, 1]);
      k([1, 0.75, 0.3], 0.4, 0, 4);
      for (const e of [-1, 1]) bx(e * 0.275, 0.92, 0.04, 0.012, 0.95, 0.006);
      for (let q = 0; q < 5; q++) {
        k(FELD.fel[q], 0.3, 0, 2.5);
        b.at(-0.2 + q * 0.1, 0.895, 0.2, 0.5).cyl(0.024, 0.026, 0.018, 12);
      }
      bots(0, 0, 0.64, 0.7, 1.9);
    });
  for (let q = 0, z = 1.6; z < D - 2.2; z += 2.4, q++)
    for (let i = 0, n = Math.floor((W - 2.4) / 0.8); i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.8;
      if (Math.abs(x) < 0.7) continue;
      kast_(x, z, PI, i + q);
      kast_(x, z + 0.66, 0, i + q + 1);
      op(x, z - 0.75, 0, () => {
        k([0.25, 0.02, 0.04], 0.7);
        b.part = 10;
        cy(0, 0.6, 0, 0.19, 0.19, 0.08, 20, 10);
        b.part = 0;
        CHROOM();
        cy(0, 0.02, 0, 0.025, 0.025, 0.58, 10);
        cy(0, 0, 0, 0.19, 0.21, 0.02, 20);
      });
      if (r() < 0.4) mens(x, z - 0.72, 0, { pose: 3, y: 0.2 });
      if (af()) yield;
    }
  op(0, D - 0.02, PI, () => logoWand(Math.min(W - 2, 5), 0, 3.0, 18, HOUTD[0]));
  op(0, D - 1.5, PI, () => kassa(3, { kl: [0.1, 0.02, 0.03], lat: 2 }));
  achterdeur(1);
  klanten([0.6, D - 2.4, 0]);
}

/** elektronicazaak */
export function* elektro(kamer) {
  const {
    W,
    D,
    w2,
    b,
    ac,
    bakK,
    af,
    op,
    k,
    bx,
    rb,
    bots,
    pl,
    vulPak,
    MB,
    WIT,
    ZWART,
    kast,
    eiland,
    tafel,
    kassa,
    groep,
    strook,
    achterdeur,
    poortjes,
    etalage,
    zE,
    klanten,
    logoWand,
    tv_,
    wit_,
  } = kamer;
  const z0 = zE(1.0);
  etalage(
    0.4,
    (L, h, d) =>
      groep(Math.max(1, Math.round(L / 1.15)), (i, n) => {
        const w = Math.min(1.05, L / n - 0.08),
          x = -L / 2 + ((i + 0.5) * L) / n;
        tv_(x, h + 0.05, 0.3, w, i);
      }),
    { m: ZWART }
  );
  if (af()) yield;
  yield* strook('L', z0, D - 0.3, 1.55, (w, i) => {
    k([0.05, 0.05, 0.055], 0.6);
    bx(0, 0, 0.012, w, 2.9, 0.02);
    for (const y of [0.35, 1.12, 1.89]) tv_(0, y, 0.03, Math.min(1.28, w - 0.08), i * 3 + ((y * 2) | 0));
    bots(0, 0.06, w, 0.14, 2);
  });
  yield* strook('R', z0, D - 0.3, 1.25, (w, i) => {
    if (i % 3 === 1) wit_(w);
    else kast(w, { h: 2.3, n: 5, d: 0.42, m: MB, led: 0.5 }, vulPak(24, 30, 0.95));
  });
  const kx = -w2 * 0.2;
  op(kx, D - 0.02, PI, () => logoWand(Math.min(W - 1.8, 5), 0, 3.0, 3, bakK));
  op(kx, D - 1.6, PI, () => kassa(Math.min(3, W * 0.4), { kl: ac.map(q => q * 0.8) }));
  achterdeur(1);
  poortjes();
  if (af()) yield;
  const nx = Math.max(1, Math.floor((W - 2.2) / 2.5));
  for (let i = 0; i < nx; i++)
    for (let z = z0 + 1.2, q = 0; z < D - 3; z += 2.3, q++) {
      op(((i - (nx - 1) / 2) * (W - 1.8)) / nx, z, HP, () => {
        if ((i + q) % 2) eiland(1.5, { h: 1.35, n: 4 }, vulPak(24, 30, 0.95));
        else {
          tafel(1.75, 0.85, 0.88, 'blok', WIT);
          for (const e of [0, PI])
            op(0, 0, e, () =>
              groep(3, u => {
                const x = -0.55 + u * 0.55,
                  y = 0.88;
                k([0.55, 0.56, 0.57], 0.3, 0.7);
                rb(x, y, 0.2, 0.32, 0.014, 0.22, 0.005);
                k([0.03, 0.03, 0.034], 0.5);
                b.at(x, y + 0.0145, 0.19).box(0.28, 0.002, 0.11);
                k([0.55, 0.56, 0.57], 0.3, 0.7);
                b.at(x, y + 0.115, 0.075, -0.22).rbox(0.32, 0.21, 0.008, 0.004, 1);
                pl(x, y + 0.115, 0.0805, 0.3, 0.19, DRK('scherm', (u * 3 + i + q) % 8), 22, 0.22, 0, [0.9, 1, 1]);
              })
            );
        }
      });
      if (af()) yield;
    }
  klanten([-w2 + 1.4, z0 + 1.4, -HP], [w2 - 1.1, D * 0.5, HP], [kx, D - 2.5, 0]);
}
