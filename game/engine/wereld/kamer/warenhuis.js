// Inrichtingen: supermarkt, discounter en warenhuis.
import { plek } from '../../bouw/logo.js';
import { PI, HP, FELD, HUIS, KEUKEN } from './vormen.js';
import { DR } from './drukwerk.js';

/** discounter met bakken */
export function* discount(kamer) {
  const {
    K,
    S,
    W,
    D,
    w2,
    nm,
    r,
    kies,
    ac,
    bakK,
    af,
    op,
    k,
    rb,
    pl,
    lgM,
    lg,
    bd,
    vulPak,
    vulWaar,
    WIT,
    kast,
    stapel,
    kassa,
    groep,
    strook,
    achterdeur,
    poortjes,
    klanten,
    bakV,
    bakVol,
  } = kamer;
  const z0 = 0.9,
    kle = /zeeman|wibra/.test(nm),
    hh = 2.0;
  for (const [a, c] of K.ruit) {
    const n = Math.floor((c - a) / 0.85);
    for (let i = 0; i < n; i++)
      op(a + ((i + 0.5) * (c - a)) / n, 0.55, PI, () => {
        bakV(0.78, 0.62, 0.72, bakK);
        bakVol(0.74, 0.58, 0.66, i);
      });
  }
  if (af()) yield;
  const v1 = i =>
    kle
      ? i % 3 === 2
        ? vulPak(0, 48, 0.97)
        : (y, h, l, d) =>
            groep(Math.floor(l / 0.285), (u, m) =>
              stapel(
                -l / 2 + ((u + 0.5) * l) / m,
                y,
                d * 0.5,
                Math.max(2, Math.floor(h / 0.052) - ((r() * 3) | 0)),
                kies(FELD[r() < 0.5 ? 'dame' : 'fel']),
                0.26
              )
            )
      : i % 4 === 3
        ? vulWaar(HUIS, { gat: 0.01, dub: 5 })
        : vulPak((i * 7) % 32, ((i * 7) % 32) + 16, 0.99);
  const wd = (w, i) => {
    kast(w, { h: 2.36, n: 7, d: 0.4, y0: 0.08, m: WIT }, v1(i));
    k(i % 3 === 0 ? ac : bakK, 0.4);
    rb(0, 2.38, 0.19, w, 0.3, 0.38, 0.004);
    i % 2
      ? bd(kies(['OP = OP', 'AANBIEDING', 'BIJNA OP']), 0, 2.53, 0.384, 0.7, 21)
      : lg(0, 2.53, 0.384, w * 0.55, 0.18, 19);
  };
  yield* strook('L', z0, D - 0.3, 1.2, wd);
  yield* strook('R', z0 + 2.2, D - 0.3, 1.2, wd);
  yield* strook('A', -w2 + 0.4, w2 - 1.3, 1.2, wd);
  achterdeur(1);
  const nx = Math.max(1, Math.floor((W - 1.2) / 1.72));
  for (let i = 0; i < nx; i++)
    for (let z = 2.9; z < D - 1.9; z += 1.42) {
      op(((i - (nx - 1) / 2) * (W - 1.0)) / nx, z, HP, () => {
        const L = 1.38;
        op(0, 0, 0, () => kast(L, { h: hh, n: 6, d: 0.36, y0: 0.08, m: WIT, zij: 1 }, v1(i * 2 + (z | 0))));
        op(0, 0, PI, () => kast(L, { h: hh, n: 6, d: 0.36, y0: 0.08, m: WIT }, v1(i * 2 + 1 + (z | 0))));
      });
      if (af()) yield;
    }
  for (let i = 0; i < nx; i++)
    op(((i - (nx - 1) / 2) * (W - 1.0)) / nx, 1.78, PI, () => {
      bakV(0.7, 0.55, 0.7, ac);
      bakVol(0.66, 0.5, 0.64, i + 3);
    });
  op(w2 - 0.95, 2.0, -HP, () => kassa(1.9, { kl: bakK }));
  op(0, 1.6, 0, () => {
    if (S.logo && W > 6) {
      k(bakK, 0.4);
      const [w, h] = lgM(1.9, 0.36);
      rb(0, 2.68, 0, w + 0.2, h + 0.1, 0.03, 0.006);
      pl(0, 2.73 + h / 2, -0.017, w, h, plek(S.logo), 20, 0, PI);
      pl(0, 2.73 + h / 2, 0.017, w, h, plek(S.logo), 20);
    }
  });
  poortjes();
  klanten([-w2 + 1.05, 3.6, -HP], [w2 - 2.1, 2.1, HP], [0.2, D - 1.2, PI]);
}

/** supermarkt, of de winkel bij een pomp */
export function* supermarkt(kamer) {
  const {
    K,
    W,
    da,
    D,
    H,
    w2,
    sub,
    nm,
    b,
    s,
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
    mens,
    lg,
    bd,
    waar,
    vulPak,
    mk,
    HOUTL,
    WIT,
    CHROOM,
    STAAL,
    LED,
    kast,
    fles,
    kassa,
    spiegel,
    prijsje,
    groep,
    U_,
    koelkast,
    strook,
    achterdeur,
    klanten,
    mandje,
  } = kamer;
  const pomp = sub === 'pomp',
    groot = W > 9 && !pomp,
    z0 = 0.8,
    bl = /jumbo/.test(nm)
      ? [0.85, 0.55, 0.01]
      : /heijn/.test(nm)
        ? [0.0, 0.2, 0.55]
        : /dirk|dekamarkt|spar/.test(nm)
          ? [0.62, 0.02, 0.03]
          : /lidl|aldi/.test(nm)
            ? [0.01, 0.1, 0.42]
            : bakK,
    wd = i => (w, u) => {
      kast(
        w,
        { h: 2.22, n: 6, d: 0.44, y0: 0.12, m: WIT },
        u % 5 === 4
          ? (y, h, l, d) => {
              let x = -l / 2 + 0.06;
              while (x < l / 2 - 0.05) {
                const i0 = (r() * 16) | 0;
                for (let q = 0; q < 4 && x < l / 2 - 0.04; q++, x += 0.083)
                  fles(
                    x,
                    y,
                    d - 0.06,
                    3,
                    Math.min(0.3, h * 0.97),
                    kies([
                      [0.02, 0.045, 0.022],
                      [0.03, 0.016, 0.012],
                    ]),
                    DR.wijn[i0]
                  );
                x += 0.01;
              }
            }
          : vulPak((u * 5 + i) % 14, ((u * 5 + i) % 14) + 9, 0.99)
      );
      k(bl, 0.4);
      rb(0, 2.24, 0.22, w, 0.34, 0.44, 0.004);
      u % 3 === 1
        ? bd(['ZUIVEL', 'BROOD', 'DRANK', 'SCHOONMAAK'][u % 4], 0, 2.41, 0.444, 0.7, 21)
        : u % 3 === 0
          ? lg(0, 2.41, 0.444, w * 0.5, 0.22, 19)
          : 0;
    },
    koel = koelkast;
  if (groot) {
    /* versafdeling bij de ingang */ const vx = da > 0 ? 1 : -1;
    yield* strook(vx > 0 ? 'R' : 'L', 1.4, Math.min(D * 0.48, 7.5), 1.25, (w, i) => {
      k([0.018, 0.02, 0.02], 0.6);
      bx(0, 0, 0.5, w, 0.5, 1.0);
      mk(HOUTL);
      bx(0, 0.5, 0.01, w, 2.0, 0.02, 11);
      for (let q = 0; q < 2; q++)
        for (let u = 0; u < 2; u++) {
          const N = kies([
            'tomaat',
            'appel',
            'sinaas',
            'paprika',
            'komkommer',
            'citroen',
            'banaan',
            'peer',
            'broccoli',
            'wortel',
            'sla',
            'aardappel',
            'ui',
            'bloemkool',
          ]);
          s.op((u - 0.5) * w * 0.5, 0.52 + (1 - q) * 0.22, -(0.74 - (1 - q) * 0.42), -HP, 0, 0, () =>
            U_.kist(0, 0, 0, N, { kant: -0.34, lagen: 2 })
          );
          prijsje((u - 0.5) * w * 0.5 + 0.12, 0.66 + (1 - q) * 0.22, 0.98 - (1 - q) * 0.42, u + q * 2, 0.05);
        }
      spiegel(0, 1.45, 0.02, w - 0.1, 0.75, [0.3, 0.2, 0.12]);
      LED(0, 2.36, 0.3, w - 0.06, 1.3, [1, 0.97, 0.86]);
      k([0.06, 0.14, 0.04], 0.5);
      rb(0, 2.38, 0.22, w, 0.32, 0.44, 0.006);
      i % 2 ? bd('GROENTE & FRUIT', 0, 2.54, 0.444, 0.8, 22) : bd('VERS', 0, 2.54, 0.444, 0.6, 22);
      bots(0, 0.5, w, 1.0, 0.9);
    });
    yield* strook(vx > 0 ? 'L' : 'R', 1.2, D - 0.4, 1.25, koel);
    yield* strook(vx > 0 ? 'R' : 'L', Math.min(D * 0.48, 7.5), D - 0.4, 1.25, wd(0));
  } else {
    yield* strook('L', 1.0, D - 0.4, 1.25, pomp ? koel : wd(0));
    yield* strook('R', pomp ? 2.6 : 1.0, D - 0.4, 1.25, pomp ? wd(3) : koel);
  }
  yield* strook(
    'A',
    -w2 + 0.9,
    w2 - 1.3,
    1.25,
    groot
      ? (w, i, n) => {
          if (i < n * 0.55) {
            /* broodwand */ mk(HOUTL);
            bx(0, 0, 0.25, w, 0.8, 0.5, 11);
            bx(0, 0.8, 0.012, w, 1.7, 0.02, 11);
            for (let q = 0; q < 4; q++) {
              const y = 0.84 + q * 0.39;
              mk(HOUTL);
              b.part = 11;
              b.at(0, y, 0.24, 0.2).rbox(w - 0.03, 0.022, 0.44, 0.004, 1);
              b.part = 0;
              LED(0, y + 0.34, 0.32, w - 0.08, 0.7);
              const N = [['brood'], ['bolletje', 'croissant'], ['brood', 'stok'], ['brood', 'tulband']][q],
                n2 = kies(N),
                st = n2 === 'stok' ? 0.085 : n2 === 'brood' ? 0.165 : 0.13;
              for (let x = -w / 2 + st / 2 + 0.03; x < w / 2 - st / 2; x += st)
                waar(n2, x, y + 0.03, 0.27, HP + j(0.1));
            }
            k(bl, 0.4);
            rb(0, 2.44, 0.22, w, 0.3, 0.44, 0.006);
            bd('BROOD', 0, 2.59, 0.444, 0.62, 22);
            bots(0, 0.25, w, 0.5, 0.9);
          } else wd(5)(w, i);
        }
      : wd(2)
  );
  achterdeur(1);
  const kz = 1.9,
    nk = groot ? Math.min(3, Math.floor((W - 5) / 2.4)) : 1;
  if (pomp)
    op(w2 - 0.55, 1.35, -HP, () => {
      kassa(2.0, { kl: bl, h: 1.08 });
      op(0, -0.9, 0, () => {
        k([0.5, 0.5, 0.51], 0.4);
        for (let i = 0; i < 3; i++) rb(-0.66 + i * 0.66, 0.6, 0.1, 0.64, 1.5, 0.18, 0.005);
      });
    });
  else
    for (let i = 0; i < nk; i++) {
      const x = (da > 0 ? -1 : 1) * (w2 - 1.9 - i * 1.95) * (groot ? 1 : 0.6);
      op(x, kz + 0.5, HP, () => {
        /* kassaband */ k(bl, 0.4);
        rb(0, 0.1, 0, 2.1, 0.72, 0.52, 0.01);
        k([0.03, 0.03, 0.033], 0.7);
        rb(-0.35, 0.82, 0, 1.3, 0.03, 0.44, 0.006);
        STAAL();
        rb(0.62, 0.82, 0, 0.8, 0.02, 0.5, 0.006);
        vulPak(0, 14, 0.6)(0.852, 0.22, 0.9, 0.2);
        k([0.03, 0.03, 0.034], 0.3);
        b.at(0.55, 1.12, -0.24, 0, 0.3).rbox(0.34, 0.24, 0.02, 0.006, 1);
        CHROOM();
        cy(0.55, 0.84, -0.24, 0.015, 0.015, 0.2, 8);
        k([0.55, 0.56, 0.57], 0.3, 0.8);
        cy(1.0, 0.1, 0.32, 0.02, 0.02, 1.95, 8);
        k([0.1, 0.75, 0.2], 0.4, 0, 3);
        b.at(1.0, 2.12, 0.32).box(0.18, 0.14, 0.18);
        bots(0, 0, 2.1, 0.56, 0.9);
      });
      mens(x + 0.55, kz + 0.1, -HP, { rol: 'werk' });
      if (!i) K.till = { x: x - 0.75, z: kz + 0.1 };
    }
  if (af()) yield;
  const zg = groot ? 4.6 : pomp ? 3.4 : 2.6,
    x0 = groot ? -w2 + (da > 0 ? 1.7 : 2.4) : -w2 + 1.3,
    x1 = groot ? w2 - (da > 0 ? 2.4 : 1.7) : w2 - 1.3,
    n = Math.max(1, Math.floor((x1 - x0) / 2.05)),
    Lg = D - zg - 2.0;
  if (Lg > 1.2)
    for (let i = 0; i < n; i++) {
      const x = (x0 + x1) / 2 + ((i - (n - 1) / 2) * (x1 - x0)) / n,
        m = Math.round(Lg / 1.3);
      for (let q = 0; q < m; q++) {
        op(x, zg + 0.3 + ((q + 0.5) * Lg) / m, HP, () => {
          for (const e of [0, PI])
            op(0, 0, e, () =>
              kast(
                Lg / m,
                { h: 1.72, n: 5, d: 0.4, y0: 0.1, m: WIT, zij: q === 0 || q === m - 1 ? 1 : 0 },
                vulPak((i * 9 + q * 3 + (e ? 5 : 0)) % 34, ((i * 9 + q * 3 + (e ? 5 : 0)) % 34) + 7, 0.99)
              )
            );
        });
        if (af()) yield;
      }
      op(x, zg + 0.28, PI, () => {
        kast(0.82, { h: 1.55, n: 4, d: 0.36, m: WIT }, vulPak((i * 6) % 30, ((i * 6) % 30) + 2, 1));
        k([0.85, 0.6, 0.03], 0.4);
        rb(0, 1.57, 0.17, 0.82, 0.24, 0.34, 0.004);
        bd('AANBIEDING', 0, 1.69, 0.343, 0.6, 21);
      });
      op(x, zg + 0.6 + Lg * 0.3, 0, () => {
        k(bl, 0.4);
        rb(0, 2.55, 0, 0.9, 0.28, 0.03, 0.005);
        for (const e of [0, PI])
          op(0, 0, e, () => bd(['ZUIVEL', 'BROOD', 'DRANK', 'SCHOONMAAK'][i % 4], 0, 2.69, 0.017, 0.8, 21));
        k([0.1, 0.1, 0.1], 0.4);
        for (const e of [-1, 1]) b.bar(e * 0.38, 2.83, 0, e * 0.38, H, 0, 0.003, 4);
      });
    }
  if (groot) {
    /* poortjes en karretjes */ for (const e of [-1, 1]) {
      CHROOM();
      b.bar(da + e * 0.55, 0, 1.15, da + e * 0.55, 1.0, 1.15, 0.02, 8);
      b.bar(da + e * 0.55, 0.95, 1.15, da + e * 0.08, 0.95, 1.3, 0.014, 6);
      b.bar(da + e * 0.55, 0.55, 1.15, da + e * 0.08, 0.55, 1.3, 0.014, 6);
      bots(da + e * 0.55, 1.15, 0.1, 0.2, 1, { dun: 1 });
    }
    groep(4, i => mandje(da + (da > 0 ? -1.15 : 1.15), 0.06 + i * 0.07, 0.7));
  }
  klanten([x0 - 0.2, D * 0.5, -HP], [x1 + 0.2, D * 0.62, HP], [(x0 + x1) / 2, D - 1.6, PI]);
}

/** warenhuis */
export function* warenhuis(kamer) {
  const {
    W,
    D,
    w2,
    r,
    j,
    kies,
    bakK,
    af,
    op,
    k,
    bx,
    rb,
    bots,
    mens,
    lg,
    waar,
    vulPak,
    vulWaar,
    MB,
    HOUTL,
    STAAL,
    kast,
    eiland,
    tafel,
    stapel,
    trek,
    roede,
    rek,
    kassa,
    affiche,
    pop,
    koelbalie,
    groep,
    strook,
    muur,
    achterdeur,
    poortjes,
    etalage,
    zE,
    klanten,
    rijAcc,
    logoWand,
  } = kamer;
  const z0 = zE(1.3);
  etalage(0.16, (L, h, d) => {
    if (L > 1.6) pop(-L * 0.28, 0.5, j(0.3), 5, h, 'heer');
    pop(L * 0.05, 0.55, j(0.3), 2, h, 'dame');
    rijAcc(HUIS, L * 0.5, h, d - 0.25, 0.1);
    affiche(L * 0.3, h + 0.1, 0.08, 1.5, DR.affiche[15]);
  });
  if (af()) yield;
  const wd = (w, i) => {
    const t = ((i / 2) | 0) % 3;
    if (t === 0) {
      k(muur, 0.6);
      bx(0, 0.09, 0.012, w, 2.4, 0.022);
      roede(w - 0.08, 2.02, 0.3, [1, 7, 0, 4], i % 2 ? 'dame' : 'fel');
      roede(w - 0.08, 1.02, 0.3, [1, 4, 7], i % 2 ? 'dame' : 'fel');
      bots(0, 0.28, w, 0.5, 2.1);
    } else
      kast(
        w,
        { h: 2.24, n: 6, d: 0.4, m: MB },
        t === 1
          ? vulWaar([...KEUKEN, ...HUIS])
          : i % 2
            ? vulPak(24, 48, 0.97)
            : (y, h, l, d) =>
                groep(Math.floor(l / 0.29), (u, m) =>
                  stapel(-l / 2 + ((u + 0.5) * l) / m, y, d * 0.5, 4 + ((r() * 3) | 0), trek('zacht'), 0.265)
                )
      );
    k(bakK, 0.4);
    rb(0, 2.3, 0.19, w, 0.32, 0.38, 0.004);
    lg(0, 2.46, 0.384, w * 0.5, 0.2, 19);
  };
  yield* strook('L', z0, D - 0.3, 1.25, wd);
  yield* strook('R', z0, D - 0.3, 1.25, wd);
  yield* strook('A', -w2 + 0.4, w2 - 1.3, 1.25, (w, i, n) =>
    Math.abs(i - (n - 1) / 2) < 1 ? logoWand(w, 0, 3.0, 3, bakK) : wd(w, i)
  );
  achterdeur(1);
  /* eettentje met worst */ op(-w2 + 2.4, D - 2.1, PI, () => {
    koelbalie(2.1, { kl: bakK, logo: 0 }, (y, l) => {
      groep(3, i => {
        STAAL();
        bx(-l / 2 + 0.35 + i * 0.62, y, 0.05, 0.52, 0.05, 0.55);
      });
      groep(12, i =>
        waar(
          i % 3 === 2 ? 'punt' : 'worst',
          -l / 2 + 0.22 + (i % 6) * 0.27,
          y + 0.05,
          -0.1 + ((i / 6) | 0) * 0.28,
          HP + j(0.1),
          { s: 0.8 }
        )
      );
    });
    mens(-0.2, -0.8, 0, { rol: 'werk' });
  });
  op(w2 * 0.35, D - 1.7, PI, () => kassa(2.8, { kl: bakK }));
  poortjes();
  if (af()) yield;
  const nx = Math.max(1, Math.floor((W - 2.6) / 2.35));
  for (let i = 0; i < nx; i++)
    for (let z = z0 + 1.2, q = 0; z < D - 3.6; z += 2.05, q++) {
      op(((i - (nx - 1) / 2) * (W - 2.2)) / nx, z, (i + q) % 4 === 3 ? 0 : HP, () => {
        const t = (i * 2 + q) % 4;
        if (t === 0) {
          tafel(1.5, 0.95, 0.78, 'poot', HOUTL);
          for (const e of [-1, 1])
            groep(4, u =>
              stapel(-0.54 + u * 0.36, 0.78, e * 0.23, 3 + ((r() * 4) | 0), kies(FELD.fel.concat(FELD.zacht)), 0.29)
            );
        } else if (t === 1) eiland(1.4, { h: 1.42 }, vulPak(24, 48, 0.96), vulWaar(KEUKEN));
        else if (t === 2) rek([1, 7, 0], 'fel', 0);
        else {
          tafel(1.4, 0.9, 0.74, 'blok', MB);
          rijAcc(HUIS, 1.3, 0.74, 0.22, 0.05);
          op(0, 0, PI, () => rijAcc(KEUKEN, 1.3, 0.74, 0.22, 0.05));
        }
      });
      if (af()) yield;
    }
  klanten([-w2 + 1.0, z0 + 1.7, -HP], [w2 - 1.0, D * 0.45, HP], [-w2 + 2.4, D - 3.0, 0]);
}
