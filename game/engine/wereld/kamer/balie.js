// Inrichtingen: boeken en kaarten, kantoren met een balie, en een leeg pand.
import { DR, DRK } from './drukwerk.js';
import { PI, HP, mengK, FELD } from './vormen.js';
import { clamp } from '../../kern/core.js';

/** boeken, kaarten of de bibliotheek */
export function* kaarten(kamer) {
  const {
    S,
    W,
    D,
    w2,
    sub,
    b,
    r,
    kies,
    bakK,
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
    bd,
    MB,
    mk,
    HOUTL,
    LED,
    tafel,
    kassa,
    affiche,
    kuip,
    molen,
    boekjes,
    krt,
    strook,
    achterdeur,
    poortjes,
    etalage,
    zE,
    klanten,
    logoWand,
  } = kamer;
  const boek = /boeken|bieb/.test(sub),
    bieb = sub === 'bieb',
    z0 = zE(bieb ? 0.4 : 0.95),
    HK = S.meubels === 'h' || boek ? HOUTL : MB;
  if (!bieb)
    etalage(
      0.46,
      (L, h, d) => {
        boekjes(L - 0.1, h, d * 0.62, 0);
        affiche(-L * 0.2, h + 0.32, 0.08, 0.9, DR.affiche[kies([7, 8, 14])]);
      },
      { m: HK }
    );
  if (af()) yield;
  const kst = (w, i, n) => {
      mk(HK);
      k([0.34, 0.22, 0.13], 0.5);
      b.part = 5;
      b.at(0, 1.155, 0.165).box(w - 0.04, 2.31, 0.33);
      b.part = 0;
      mk(HK);
      for (const e of [-1, 1]) bx(e * (w / 2 - 0.012), 0, 0.175, 0.024, 2.36, 0.35, HK[1]);
      rb(0, 2.33, 0.18, w, 0.05, 0.37, 0.005, HK[1]);
      bots(0, 0.17, w, 0.35, 2.3);
    },
    tijd = (w, i) => {
      /* wand met bladen, schuin achter elkaar */ mk(HK);
      bx(0, 0, 0.16, w - 0.01, 0.52, 0.32, HK[1]);
      k([0.1, 0.1, 0.105], 0.6);
      bx(0, 0.52, 0.02, w - 0.01, 1.8, 0.03);
      for (let q = 0; q < 5; q++) {
        const y = 0.56 + q * 0.335,
          z = 0.26 - q * 0.042,
          n = Math.floor((w - 0.06) / 0.205);
        k([0.6, 0.61, 0.62], 0.3, 0.7);
        bx(0, y - 0.004, z + 0.045, w - 0.04, 0.045, 0.006);
        for (let u = 0; u < n; u++) {
          const uv = DRK('blad', (r() * 16) | 0),
            x = -w / 2 + 0.03 + ((u + 0.5) * (w - 0.06)) / n;
          pl(x, y + 0.135, z, 0.19, 0.27, uv, 21, 0.3);
          if (r() < 0.5) pl(x + 0.006, y + 0.165, z - 0.02, 0.19, 0.27, DRK('blad', (r() * 16) | 0), 21, 0.3);
        }
      }
      mk(HK);
      rb(0, 2.32, 0.1, w, 0.3, 0.2, 0.008, HK[1]);
      i % 2 ? bd('NIEUW', 0, 2.47, 0.202, 0.55, 22) : lg(0, 2.47, 0.202, w * 0.5, 0.2, 20);
      LED(0, 2.31, 0.19, w - 0.06, 1);
      bots(0, 0.16, w, 0.34, 2.3);
    };
  yield* strook('L', z0, D - (bieb ? 0.4 : 1.9), 1.15, (w, i, n) => (boek ? kst(w, i, n) : tijd(w, i)));
  yield* strook('R', z0, D - 0.4, 1.15, (w, i, n) => (i % 3 === 2 && !bieb ? krt(w) : kst(w, i, n)));
  const kx = -w2 * 0.25,
    kl = Math.min(2.8, W * 0.4);
  op(kx, D - 0.02, PI, () => {
    logoWand(Math.min(W - 1.8, kl + 1.4), 0, 3.0, 3, bakK);
    if (!boek) {
      /* kast met dichte deuren, daar staat de tabak in */ k([0.55, 0.55, 0.56], 0.4);
      for (let i = 0; i < 4; i++) rb(-kl * 0.5 + ((i + 0.5) * kl) / 4, 0.1, 0.1, kl / 4 - 0.01, 1.35, 0.16, 0.004);
    } else if (bieb) bd('INFORMATIE', 0, 1.35, 0.03, 0.8);
  });
  op(kx, D - 1.55, PI, () => kassa(kl, { lat: S.meubels === 'h' ? 1 : 0, kl: boek ? null : bakK }));
  achterdeur(1);
  if (af()) yield;
  const kol = Math.max(1, Math.floor((W - 1.9) / (bieb ? 2.4 : 2.1)));
  for (let z = z0 + 1.1, q = 0; z < D - 2.9; z += 1.95, q++)
    for (let i = 0; i < kol; i++) {
      const x = ((i - (kol - 1) / 2) * (W - 1.5)) / kol;
      if (bieb && (q + i) % 3 === 1) {
        const kl2 = kies([
          [0.3, 0.06, 0.05],
          [0.06, 0.16, 0.22],
          [0.42, 0.3, 0.08],
          [0.1, 0.18, 0.09],
        ]);
        kuip(x - 0.55, z, HP, kl2);
        kuip(x + 0.55, z, -HP, kl2);
        mk(HOUTL);
        cy(x, 0.4, z, 0.24, 0.24, 0.028, 24, 11);
        k([0.03, 0.03, 0.032], 0.4, 0.3);
        cy(x, 0, z, 0.018, 0.018, 0.4, 8);
        cy(x, 0, z, 0.16, 0.18, 0.015, 18);
        if (r() < 0.7) mens(x - 0.53, z, HP, { pose: 3 });
      } else if (boek && (q + i) % 2)
        op(x, z, 0, () => {
          for (const e of [0, PI])
            op(0, 0, e, () => {
              k([0.34, 0.22, 0.13], 0.5);
              b.part = 5;
              b.at(0, 0.66, 0.16).box(1.5, 1.32, 0.31);
              b.part = 0;
            });
          mk(HK);
          for (const e of [-1, 1]) bx(e * 0.765, 0, 0, 0.03, 1.36, 0.66, HK[1]);
          rb(0, 1.335, 0, 1.56, 0.035, 0.68, 0.005, HK[1]);
          boekjes(1.4, 1.37, 0, 0);
          bots(0, 0, 1.56, 0.68, 1.4);
        });
      else if (!boek && (q + i) % 3 === 1) {
        molen(x - 0.35, z);
        molen(x + 0.35, z, 'kaart', 1.65);
      } else
        op(x, z, HP, () => {
          tafel(1.4, 0.85, 0.74, 'blok', HK);
          boekjes(1.3, 0.74, 0.22, 0);
          boekjes(1.3, 0.74, -0.22, PI);
          k([0.9, 0.9, 0.88], 0.5);
        });
      if (af()) yield;
    }
  if (!bieb) poortjes();
  klanten([-w2 + 1.0, z0 + 1.3, -HP], [w2 - 1.0, D * 0.55, HP], [kx, D - 2.35, 0]);
}

/** reisbureau, bank, zorg, politie: alles met een balie en bureaus */
export function* balie(kamer) {
  const {
    S,
    W,
    da,
    D,
    w2,
    sub,
    b,
    r,
    j,
    kies,
    ac,
    bakK,
    af,
    op,
    k,
    bx,
    rb,
    cy,
    bots,
    mens,
    pl,
    waar,
    vulPak,
    mk,
    HOUTL,
    HOUTD,
    WIT,
    ZWART,
    kast,
    stapel,
    rek,
    kassa,
    affiche,
    stoel,
    groep,
    plantje,
    plantV,
    bd2,
    banden,
    strook,
    achterdeur,
    etalage,
    zE,
    klanten,
    logoWand,
  } = kamer;
  const reis = sub === 'reis',
    bank_ = /bank|kantoor|auto|garage/.test(sub),
    zorg = /zorg/.test(sub),
    pol = sub === 'politie',
    naai = sub === 'naai',
    z0 = zE(0.9),
    P = S.meubels === 'h' ? HOUTL : S.meubels === 'z' ? ZWART : WIT;
  etalage(
    reis ? 0.1 : 0.36,
    (L, h, d) => {
      groep(Math.max(1, Math.floor(L / 0.75)), (i, n) => {
        const x = -L / 2 + ((i + 0.5) * L) / n;
        affiche(x, h + 0.1, 0.16, Math.min(1.35, (L / n) * 1.35), DR.affiche[reis ? [6, 7, 8][i % 3] : naai ? 5 : 15]);
      });
      if (!reis) groep(3, i => plantje(-L / 2 + ((i + 0.5) * L) / 3, h, d - 0.2, 0.7));
    },
    { d: 0.5, m: P }
  );
  if (af()) yield;
  const n = clamp(Math.round((W - 2) / 2.2), 1, 4),
    z1 = Math.max(z0 + 1.9, D - 3.0);
  if (reis || bank_)
    for (let i = 0; i < n; i++) {
      const x = ((i - (n - 1) / 2) * (W - 1.6)) / n,
        z = reis ? z0 + 2.1 + (i % 2) * 0.5 : z1;
      op(x, z, PI, () => {
        const Q = P === ZWART ? HOUTD : P;
        mk(Q);
        b.at(0, 0.73, 0).rbox(1.55, 0.036, 0.78, 0.01, 1);
        b.part = Q[1];
        rb(-0.6, 0, 0, 0.34, 0.72, 0.66, 0.006, Q[1]);
        k([0.6, 0.61, 0.62], 0.3, 0.8);
        for (const e of [-1, 1]) b.bar(0.7, 0.72, e * 0.32, 0.7, 0, e * 0.34, 0.018, 8);
        k([0.02, 0.02, 0.022], 0.3);
        rb(0.3, 0.75, -0.08, 0.22, 0.012, 0.16, 0.005);
        cy(0.3, 0.75, -0.12, 0.015, 0.02, 0.12, 8);
        b.at(0.3, 1.02, -0.1, 0, PI + 0.25).rbox(0.52, 0.32, 0.022, 0.006, 1);
        op(0.3, -0.1, PI + 0.25, () =>
          pl(0, 1.02, 0.0125, 0.49, 0.285, DRK('scherm', reis ? 0 : 3), 22, 0, 0, [0.9, 1, 1])
        );
        k([0.78, 0.77, 0.74], 0.6);
        for (let q = 0; q < 3; q++) b.at(-0.25 + q * 0.05, 0.752 + q * 0.004, 0.1, 0, j(0.3)).box(0.21, 0.004, 0.29);
        if (reis)
          for (let q = 0; q < 4; q++)
            pl(-0.45 + q * 0.13, 0.753 + q * 0.003, 0.16, 0.12, 0.16, DRK('blad', q), 21, HP - 0.001, j(0.2));
        bots(0, 0, 1.55, 0.8, 0.75);
      });
      stoel(x - 0.3, z - 1.0, 0, 2, mengK(ac, [0.5, 0.49, 0.47], 0.3));
      if (W > 5) stoel(x + 0.32, z - 1.0, 0, 2, mengK(ac, [0.5, 0.49, 0.47], 0.3));
      stoel(x + 0.1, z + 0.72, PI, 1);
      if (i < 2) mens(x + 0.1, z + 0.68, PI, { pose: 3, rol: 'werk' });
      if (r() < 0.5) mens(x - 0.3, z - 0.96, 0, { pose: 3 });
      if (af()) yield;
    }
  if (reis) {
    yield* strook('L', z0, D - 0.3, 1.2, (w, i) => {
      mk(P);
      bx(0, 0, 0.16, w - 0.01, 0.42, 0.32, P[1]);
      k(ac, 0.5);
      bx(0, 0.42, 0.02, w - 0.01, 2.0, 0.03);
      for (let q = 0; q < 5; q++)
        for (let u = 0; u < Math.floor(w / 0.235); u++) {
          const x = -w / 2 + ((u + 0.5) * w) / Math.floor(w / 0.235);
          pl(
            x,
            0.66 + q * 0.36,
            0.085 - 0,
            0.21,
            0.3,
            u % 2 ? DR.affiche[[6, 7, 8][(u + q + i) % 3]] : DRK('blad', (u * 5 + q * 3 + i) % 16),
            21,
            0.16
          );
          k([0.62, 0.63, 0.64], 0.3, 0.7);
          bx(x, 0.5 + q * 0.36, 0.115, 0.215, 0.06, 0.006);
        }
      bots(0, 0.16, w, 0.32, 2.3);
    });
    op(w2 - 0.012, D * 0.5, -HP, () => {
      pl(0, 1.75, 0.03, Math.min(D * 0.6, 3.4), Math.min(D * 0.3, 1.7), DR.wereld[0], 21);
      k([0.35, 0.24, 0.14], 0.5);
      for (const e of [-1, 1])
        rb(0, 1.75 + e * Math.min(D * 0.15, 0.85) - 0.02, 0.02, Math.min(D * 0.6, 3.4) + 0.06, 0.04, 0.03, 0.004);
    });
  } else {
    yield* strook('R', z0, D - 0.3, 1.25, (w, i) => {
      if (zorg) {
        kast(w, { h: 2.2, n: 6, d: 0.32, led: 0.9, m: WIT, rug: WIT }, (y, hh, l, d) => {
          vulPak(16, 24, 0.85)(y, hh * 0.72, l, d);
        });
      } else if (naai) {
        kast(w, { h: 2.2, n: 5, d: 0.4, m: P }, (y, hh, l) =>
          groep(Math.floor(l / 0.3), (u, m) =>
            r() < 0.6
              ? stapel(-l / 2 + ((u + 0.5) * l) / m, y, 0.2, 2 + ((r() * 4) | 0), kies(FELD.dame), 0.27)
              : waar(kies(['mand', 'doos_rood', 'was_linnen', 'was_olijf']), -l / 2 + ((u + 0.5) * l) / m, y, 0.2, 0, {
                  s: 0.6,
                })
          )
        );
      } else if (/garage|bouw/.test(sub)) banden(w);
      else if (i % 2) affiche(0, 0.95, 0.02, 1.4, DR.affiche[kies([8, 15, 13, 14])]);
      else {
        /* folders */ k([0.03, 0.03, 0.034], 0.4);
        rb(0, 0.35, 0.05, w * 0.62, 1.55, 0.08, 0.008);
        for (let q = 0; q < 4; q++)
          for (let u = 0; u < 3; u++)
            pl((u - 1) * w * 0.19, 0.62 + q * 0.36, 0.115, 0.15, 0.21, DRK('blad', (q * 3 + u + i) % 16), 21, 0.15);
      }
    });
    /* wachtstoelen */ const m = Math.min(6, Math.floor((D - 3.6) / 0.62));
    for (let i = 0; i < m; i++) {
      stoel(-w2 + 0.45, z0 + 0.9 + i * 0.6, HP, 2, mengK(ac, [0.5, 0.49, 0.47], 0.4));
      if (r() < 0.35) mens(-w2 + 0.5, z0 + 0.9 + i * 0.6, HP, { pose: 3 });
    }
    op(-w2 + 0.012, z0 + 0.9 + m * 0.3, HP, () => {
      if (m > 2) affiche(-0.5, 1.35, 0.02, 0.95, DR.affiche[zorg ? 13 : 15]);
      k([0.02, 0.02, 0.022], 0.3);
      rb(0.62, 1.55, 0.03, 0.92, 0.54, 0.05, 0.006);
      pl(0.62, 1.82, 0.057, 0.88, 0.495, DRK('scherm', zorg || pol ? 5 : 0), 22, 0, 0, [0.8, 1, 1]);
    });
  }
  const kl = clamp(W * 0.5, 1.8, 4),
    kx = reis ? w2 - kl / 2 - 0.5 : -0.2;
  op(reis ? -0.3 : 0, D - 0.02, PI, () => {
    logoWand(Math.min(W - 1.7, 5), 0, 3.0, S.meubels === 'h' ? 18 : 3, S.meubels === 'h' ? HOUTL[0] : bakK);
    if (zorg) {
      k([0.72, 0.72, 0.7], 0.35);
      for (let y = 0; y < 7; y++)
        for (let x = 0; x < Math.floor(kl / 0.24); x++) {
          rb(-kl / 2 + 0.12 + x * 0.24, 0.12 + y * 0.15, 0.2, 0.232, 0.142, 0.36, 0.004);
          k([0.45, 0.46, 0.47], 0.3, 0.8);
          bx(-kl / 2 + 0.12 + x * 0.24, 0.2 + y * 0.15, 0.386, 0.07, 0.008, 0.012);
          k([0.72, 0.72, 0.7], 0.35);
        }
    }
  });
  if (!(reis && D < 6))
    op(kx, D - 1.6, PI, () =>
      kassa(kl, { lat: S.meubels === 'h' ? 1 : 0, kl: S.meubels === 'h' ? null : mengK(bakK, ac, 0.4), h: 1.08 })
    );
  achterdeur(1);
  if (af()) yield;
  if (naai)
    op(-w2 + 1.2, D - 2.6, HP, () => {
      rek([0, 2, 3], 'dame', 0);
    });
  if (pol || zorg) bd2('TREK EEN NUMMER', w2 * 0.4);
  for (const e of [-1, 1]) if (Math.abs(e * (w2 - 0.5) - da) > 1) plantV(e * (w2 - 0.48), z0 + 0.35, 1.5);
  klanten([kx, D - 2.45, 0]);
}

/** leegstaand pand */
export function* leeg(kamer) {
  const { D, w2, b, j, kies, op, k, rb, cy, affiche, groep } = kamer;
  op(0, D * 0.6, 0.3, () => {
    k([0.55, 0.42, 0.22], 0.8);
    for (const e of [-1, 1]) {
      b.bar(e * 0.22, 0, 0.3, e * 0.14, 1.6, 0, 0.022, 6);
      b.bar(e * 0.22, 0, -0.3, e * 0.14, 1.6, 0, 0.016, 6);
    }
    for (let q = 1; q < 6; q++) {
      const t = q / 6;
      b.at(0, q * 0.265, 0.3 * (1 - t)).box(0.4 - t * 0.12, 0.02, 0.07);
    }
  });
  groep(3, i => {
    k([0.7, 0.7, 0.68], 0.4);
    cy(-0.9 + i * 0.4, 0, D * 0.5 + j(0.3), 0.13, 0.11, 0.24, 18);
    k(
      kies([
        [0.7, 0.68, 0.6],
        [0.2, 0.4, 0.5],
      ]),
      0.3
    );
    cy(-0.9 + i * 0.4, 0.235, D * 0.5, 0.125, 0.125, 0.004, 18);
  });
  k([0.45, 0.33, 0.2], 0.9);
  for (let i = 0; i < 4; i++) rb(w2 - 0.8, i * 0.3, D - 0.8 + (i % 2) * 0.06, 0.5, 0.29, 0.4, 0.004);
  op(0, 0.16, PI, () => affiche(0, 0.9, 0.02, 1.0, DR.affiche[15], 0));
}
