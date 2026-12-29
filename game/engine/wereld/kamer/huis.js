// Inrichtingen: woonwinkel, bloemen, speelgoed en dieren.
import { PI, HP, KEUKEN, HUIS, DOEK_, FELD, KNUF, SPEEL, vormG } from './vormen.js';
import { DR, DRK } from './drukwerk.js';
import * as T from 'three';

/** woonwinkel: meubels, bedden, koken, cadeaus of kringloop */
export function* wonen(kamer) {
  const {
    S,
    W,
    D,
    w2,
    sub,
    r,
    bakK,
    af,
    op,
    rb,
    bots,
    vulPak,
    vulWaar,
    MB,
    mk,
    HOUTL,
    kast,
    eiland,
    tafel,
    stapel,
    trek,
    patr,
    kassa,
    groep,
    hlamp_,
    kussen,
    bed_,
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
  const slaap = /^bed$/.test(sub),
    kook = sub === 'koken',
    kring = sub === 'kringloop',
    cad = sub === 'cadeau',
    z0 = zE(1.25),
    P = S.meubels === 'h' || kring ? HOUTL : MB,
    N = kook
      ? KEUKEN
      : kring
        ? [
            ...KEUKEN,
            'boekrij',
            'klok',
            'lamp_zak',
            'theepot',
            'kan',
            'mand',
            'sp_xylofoon',
            'kn_beer',
            'hoed_bruin',
            'sch_boot',
          ]
        : HUIS;
  etalage(0.2, (L, h, d) => {
    if (slaap) {
      op(0, d * 0.46, 0, () => bed_(Math.min(L - 0.2, 1.6), 0.95, h, 1));
    } else {
      mk(P);
      for (let t = 0; t < 2; t++) rb((t - 0.5) * L * 0.5, h, 0.35, L * 0.42, 0.3 + t * 0.22, 0.4, 0.008, P[1]);
      for (let t = 0; t < 2; t++)
        op((t - 0.5) * L * 0.5, 0, 0, () => rijAcc(N, L * 0.42, h + 0.3 + t * 0.22, 0.35, 0.06));
      rijAcc(N, L, h, d - 0.22, 0.1);
    }
  });
  if (af()) yield;
  const wd = (w, i, n) => {
    const t = i % 4;
    if (slaap ? t !== 3 : cad ? 0 : t === 1)
      kast(
        w,
        { h: 2.3, n: 6, d: 0.36, y0: 0.12, led: slaap ? 0.8 : 0, m: P, rug: slaap ? [muur, 0, 0.6] : null },
        (y, hh, l, d) => {
          const m = Math.floor(l / 0.3);
          for (let u = 0; u < m; u++) {
            const x = -l / 2 + ((u + 0.5) * l) / m,
              kl = trek(r() < 0.6 ? 'zacht' : 'dame');
            if (slaap && r() < 0.3) kussen(x, y + 0.15, d * 0.5, kl, patr('dame'), 0, 0.27);
            else stapel(x, y, d * 0.5, 3 + ((r() * 4) | 0), kl, 0.265);
          }
        }
      );
    else
      kast(
        w,
        { h: 2.3, n: 6, d: 0.36, y0: 0.12, led: cad || kook ? 1 : 0, m: P },
        cad && t % 2 ? vulPak(24, 48, 0.95) : vulWaar(N)
      );
  };
  yield* strook('L', z0, D - 0.3, 1.2, wd);
  yield* strook('R', z0, D - 0.3, 1.2, wd);
  yield* strook('A', -w2 + 0.4, w2 - 1.3, 1.2, (w, i, n) =>
    i === n >> 1 ? logoWand(w, 0, 3.0, 3, bakK) : wd(w, i, n)
  );
  achterdeur(1);
  op(-w2 * 0.15, D - 1.55, PI, () => kassa(Math.min(2.4, W * 0.36), { lat: P === HOUTL ? 1 : 0 }));
  poortjes();
  if (af()) yield;
  const nx = Math.max(1, Math.floor((W - 2.2) / (slaap ? 2.6 : 2.2)));
  for (let z = z0 + 1.15, q = 0; z < D - 2.7; z += slaap ? 2.6 : 2.0, q++)
    for (let i = 0; i < nx; i++) {
      const x = ((i - (nx - 1) / 2) * (W - 1.9)) / nx,
        t = (q + i) % 3;
      op(x, z, t === 1 && !slaap ? 0 : HP, () => {
        if (slaap && t !== 1) bed_(1.5, 2.0, 0);
        else if (t === 0) {
          tafel(1.5, 0.9, 0.76, 'poot', P);
          if (slaap)
            for (const e of [-1, 1]) groep(4, u => stapel(-0.54 + u * 0.36, 0.76, e * 0.2, 4, trek('zacht'), 0.3));
          else {
            for (const e of [-1, 1]) op(0, 0, e > 0 ? 0 : PI, () => rijAcc(N, 1.4, 0.76, 0.22, 0.06));
            hlamp_(0, 1.9);
          }
        } else if (t === 1)
          eiland(1.35, { m: P }, cad ? vulPak(24, 48, 0.9) : vulWaar(slaap ? DOEK_.concat(['mand', 'hand_bloem']) : N));
        else {
          mk(P);
          rb(0, 0, 0, 1.3, 0.36, 0.9, 0.01, P[1]);
          rb(0, 0.36, 0, 0.8, 0.34, 0.5, 0.01, P[1]);
          rijAcc(N, 1.2, 0.36, 0.34, 0.08);
          op(0, 0, PI, () => rijAcc(N, 1.2, 0.36, 0.34, 0.08));
          rijAcc(N, 0.75, 0.7, 0, 0.06);
          bots(0, 0, 1.3, 0.9, 1);
        }
      });
      if (af()) yield;
    }
  klanten([-w2 + 1.0, z0 + 1.5, -HP], [w2 - 1.0, D * 0.55, HP]);
}

/** speelgoedwinkel */
export function* speelgoed(kamer) {
  const {
    S,
    W,
    D,
    w2,
    F,
    r,
    j,
    kies,
    ac,
    bakK,
    af,
    op,
    k,
    rb,
    lg,
    waar,
    vulPak,
    vulWaar,
    MB,
    kast,
    eiland,
    tafel,
    kassa,
    affiche,
    groep,
    strook,
    achterdeur,
    poortjes,
    etalage,
    zE,
    klanten,
    rijAcc,
    logoWand,
    bakV,
    knf,
  } = kamer;
  const z0 = zE(1.15);
  etalage(0.24, (L, h, d) => {
    groep(2, i => knf((i - 0.5) * L * 0.5, h, 0.3, 2.3, i));
    rijAcc(SPEEL, L, h, d - 0.2, 0.1, 1.2);
    affiche(0, h + 0.75, 0.05, 0.8, DR.affiche[15]);
  });
  if (af()) yield;
  const wd = (w, i) => {
    kast(
      w,
      { h: 2.34, n: 6, d: 0.38, m: MB },
      i % 3 === 0 ? vulWaar(SPEEL, { gat: 0.03 }) : i % 3 === 1 ? vulPak(30, 33, 0.97) : vulWaar(KNUF, { gat: 0.02 })
    );
    k(FELD.fel[(i + S.i) % 6], 0.4);
    rb(0, 2.36, 0.18, w, 0.26, 0.36, 0.01);
    lg(0, 2.49, 0.364, w * 0.5, 0.15, 19);
  };
  yield* strook('L', z0, D - 0.3, 1.2, wd);
  yield* strook('R', z0, D - 0.3, 1.2, wd);
  yield* strook('A', -w2 + 0.4, w2 - 1.3, 1.2, (w, i, n) => (i === n >> 1 ? logoWand(w, 0, 3.0, 3, bakK) : wd(w, i)));
  achterdeur(1);
  op(-w2 * 0.15, D - 1.55, PI, () => kassa(Math.min(2.4, W * 0.36), { kl: ac }));
  poortjes();
  if (af()) yield;
  const nx = Math.max(1, Math.floor((W - 2.0) / 2.1));
  for (let i = 0; i < nx; i++)
    for (let z = z0 + 1.2, q = 0; z < D - 2.8; z += 1.9, q++) {
      op(((i - (nx - 1) / 2) * (W - 1.6)) / nx, z, HP, () => {
        const t = (i + q) % 3;
        if (t === 0) eiland(1.4, {}, vulPak(30, 33, 0.97), vulWaar(SPEEL, { gat: 0.03 }));
        else if (t === 1) {
          bakV(1.3, 0.85, 0.5, FELD.fel[q % 5]);
          groep(F ? 22 : 12, u =>
            waar(
              kies(KNUF),
              -0.48 + (u % 6) * 0.19 + j(0.04),
              0.42 + ((u / 12) | 0) * 0.13 + r() * 0.06,
              -0.24 + (((u / 6) | 0) % 2) * 0.42 + j(0.06),
              r() * 6,
              { s: 1.05, rx: j(0.8), rz: j(0.8) }
            )
          );
        } else {
          tafel(1.3, 0.8, 0.55, 'blok', [FELD.fel[(q + 1) % 6], 0, 0.4]);
          groep(26, u => {
            k(FELD.fel[u % 7], 0.25);
            const x = j(0.5),
              zz = j(0.28);
            rb(x, 0.55, zz, 0.064, 0.038, 0.032, 0.003);
          });
          groep(5, u => {
            for (let y = 0; y < 5 - (u % 3); y++) {
              k(FELD.fel[(y + u) % 6], 0.25);
              rb(-0.4 + u * 0.2, 0.55 + y * 0.038, -0.22, 0.064, 0.038, 0.064, 0.003);
            }
          });
          waar('sp_dino', 0.2, 0.55, 0.1, 0.4);
          waar('sp_brandweer', -0.25, 0.55, 0.12, 2);
        }
      });
      if (af()) yield;
    }
  klanten([-w2 + 1.0, z0 + 1.5, -HP], [w2 - 1.0, D * 0.5, HP]);
}

/** bloemenwinkel */
export function* bloemen(kamer) {
  const {
    K,
    W,
    D,
    w2,
    F,
    b,
    s,
    af,
    op,
    k,
    rb,
    cy,
    bots,
    mk,
    HOUTL,
    kassa,
    groep,
    U_,
    plantje,
    plantV,
    strook,
    achterdeur,
    klanten,
    logoWand,
  } = kamer;
  const FB = [
      [
        'roos',
        [
          [0.55, 0.02, 0.04],
          [0.7, 0.3, 0.34],
          [0.8, 0.72, 0.6],
        ],
      ],
      [
        'tulp',
        [
          [0.8, 0.55, 0.05],
          [0.62, 0.04, 0.06],
          [0.6, 0.2, 0.42],
        ],
      ],
      ['zonnebloem', [[1, 1, 1]]],
      [
        'roos',
        [
          [0.8, 0.5, 0.1],
          [0.74, 0.2, 0.1],
        ],
      ],
      [
        'tulp',
        [
          [0.75, 0.72, 0.66],
          [0.55, 0.25, 0.6],
        ],
      ],
    ],
    em = (x, y, z, i) => {
      const [n, t] = FB[i % 5];
      s.ver = true;
      U_.emmer(x, y, -z, n, t, F ? 9 : 6);
    };
  for (const [a, c] of K.ruit)
    op((a + c) / 2, 0, PI, () => {
      op(0, -1.15, 0, () => {
        for (let t = 0; t < 3; t++) {
          mk(HOUTL);
          rb(0, 0, 0.18 + t * 0.3, c - a - 0.1, 0.5 - t * 0.2 + 0.02, 0.29, 0.006, 11);
          groep(Math.floor((c - a) / 0.32), (i, n) =>
            em(-(c - a) / 2 + ((i + 0.5) * (c - a)) / n, 0.52 - t * 0.2, 0.18 + t * 0.3, i + t * 2)
          );
        }
        bots(0, 0.5, c - a, 0.95, 1);
      });
    });
  if (af()) yield;
  const wd = (w, i) => {
    mk(HOUTL);
    for (let t = 0; t < 3; t++) {
      rb(0, 0, 0.13 + t * 0.28, w - 0.02, 0.86 - t * 0.34, 0.27, 0.006, 11);
      groep(Math.floor(w / 0.33), (u, n) =>
        (i + t) % 3 === 2
          ? plantje(-w / 2 + ((u + 0.5) * w) / n, 0.86 - t * 0.34, 0.13 + t * 0.28, 1.2)
          : em(-w / 2 + ((u + 0.5) * w) / n, 0.86 - t * 0.34, 0.13 + t * 0.28, u + i * 2 + t)
      );
    }
    for (const y of [1.55, 1.98]) {
      rb(0, y, 0.13, w - 0.1, 0.03, 0.24, 0.005, 11);
      groep(4, u => plantje(-w / 2 + 0.2 + (u * (w - 0.4)) / 3, y + 0.03, 0.13, 0.85));
    }
    bots(0, 0.45, w, 0.9, 0.9);
  };
  yield* strook('L', 1.5, D - 0.4, 1.25, wd);
  if (W > 5) yield* strook('R', 1.5, D - 2.2, 1.25, wd);
  op(0, D - 0.02, PI, () => logoWand(Math.min(W - 1.8, 4), 0, 3.0, 12, [1, 1, 1]));
  op(w2 * 0.1, D - 1.6, PI, () => {
    kassa(Math.min(2.6, W * 0.42), {
      lat: 1,
      spul: h => {
        k([0.42, 0.28, 0.15], 0.9);
        b.at(-0.55, h + 0.07, 0, 0, 0, HP).cyl(0.06, 0.06, 0.6, 14);
        k([0.72, 0.56, 0.6], 0.8);
        b.at(-0.55, h + 0.17, -0.08, 0, 0, HP).cyl(0.05, 0.05, 0.6, 14);
        em(-0.9, h, 0.05, 0);
      },
    });
  });
  if (W > 5) achterdeur(1);
  plantV(w2 - 0.55, D - 2.6);
  if (af()) yield;
  for (let z = 2.7, q = 0; z < D - 2.8; z += 1.9, q++) {
    op(-0.2, z, 0, () => {
      mk(HOUTL);
      cy(0, 0.6, 0, 0.52, 0.52, 0.035, 32, 11);
      k([0.03, 0.03, 0.034], 0.4, 0.4);
      cy(0, 0, 0, 0.04, 0.05, 0.6, 12);
      cy(0, 0, 0, 0.28, 0.3, 0.02, 26);
      groep(7, i =>
        em(i ? Math.cos(i * 1.047) * 0.34 : 0, i ? 0.635 : 0.72, i ? Math.sin(i * 1.047) * 0.34 : 0, i + q)
      );
      bots(0, 0, 1.0, 1.0, 0.9);
    });
    if (af()) yield;
  }
  klanten([0.9, 2.4, -HP], [w2 * 0.1, D - 2.45, 0]);
}

/** dierenwinkel */
export function* dieren(kamer) {
  const {
    W,
    D,
    w2,
    b,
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
    glas,
    vulPak,
    vulWaar,
    mk,
    ZWART,
    LED,
    kast,
    eiland,
    kassa,
    affiche,
    berg,
    groep,
    strook,
    achterdeur,
    etalage,
    zE,
    klanten,
    rijAcc,
    logoWand,
  } = kamer;
  const z0 = zE(1.0);
  etalage(0.3, (L, h, d) => {
    rijAcc(['kn_hond', 'mand', 'kn_beer', 'mand_wit'], L, h, 0.4, 0.15, 1.3);
    affiche(0, h + 0.6, 0.06, 0.9, DR.affiche[15]);
  });
  if (af()) yield;
  yield* strook('L', z0, D - 0.3, 1.25, (w, i) => {
    if (i % 3 === 1) {
      mk(ZWART);
      bx(0, 0, 0.22, w, 0.5, 0.44);
      for (const y of [0.52, 1.12, 1.72]) {
        k([0.02, 0.02, 0.022], 0.4);
        rb(0, y, 0.22, w - 0.02, 0.04, 0.44, 0.004);
        pl(0, y + 0.29, 0.06, w - 0.06, 0.46, DRK('scherm', 6), 22, 0, 0, [1, 1, 1]);
        berg(0, y + 0.04, 0.24, w - 0.08, 0.34, 0.05, [0.3, 0.22, 0.13], 0, 0.8);
        groep(5, u => {
          k(
            kies([
              [0.85, 0.35, 0.03],
              [0.8, 0.6, 0.05],
              [0.1, 0.25, 0.6],
            ]),
            0.3
          );
          b.at(-w * 0.36 + r() * w * 0.72, y + 0.16 + r() * 0.28, 0.18 + r() * 0.18, 0, r() * 6).add(
            vormG('vis', () => {
              const g = new T.SphereGeometry(0.02, 8, 6);
              g.scale(1.6, 0.8, 0.45);
              return g;
            })
          );
        });
        glas(0, y + 0.3, 0.435, w - 0.03, 0.5);
        LED(0, y + 0.56, 0.26, w - 0.06, 1.4, [0.85, 0.95, 1]);
      }
      bots(0, 0.22, w, 0.46, 2.2);
    } else kast(w, { h: 2.3, n: 5, d: 0.42 }, vulPak(33, 36, 0.97));
  });
  yield* strook('R', z0, D - 0.3, 1.25, (w, i) =>
    kast(
      w,
      { h: 2.3, n: 5, d: 0.42 },
      i % 2
        ? vulWaar(['mand', 'mand_wit', 'mand_blauw', 'kom_rood', 'kom_turk', 'kn_hond', 'sp_ringen'])
        : vulPak(33, 36, 0.97)
    )
  );
  op(-w2 * 0.15, D - 0.02, PI, () => logoWand(Math.min(W - 1.8, 4), 0, 3.0, 3, bakK));
  op(-w2 * 0.15, D - 1.55, PI, () => kassa(Math.min(2.4, W * 0.36), { kl: ac }));
  achterdeur(1);
  if (af()) yield;
  const nx = Math.max(1, Math.floor((W - 2) / 2.1));
  for (let i = 0; i < nx; i++)
    for (let z = z0 + 1.1; z < D - 2.8; z += 1.7) {
      op(((i - (nx - 1) / 2) * (W - 1.6)) / nx, z, HP, () =>
        eiland(
          1.4,
          {},
          vulPak(33, 36, 0.97),
          vulWaar(['mand', 'kom_geel', 'kom_rood', 'sp_ringen', 'kn_hond', 'hand_blauw'])
        )
      );
      if (af()) yield;
    }
  klanten([-w2 + 1.1, z0 + 1.4, -HP], [w2 - 1.0, D * 0.5, HP]);
}
