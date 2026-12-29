// Inrichtingen: kleding, schoenen en tassen.
import { clamp } from '../../kern/core.js';
import { DR } from './drukwerk.js';
import { PI, HP, mengK, tasV, SNK, NET, FELD } from './vormen.js';
import { plek } from '../../bouw/logo.js';

/** kledingzaak: dames, heren, lingerie of sport */
export function* mode(kamer) {
  const {
    S,
    W,
    D,
    w2,
    sub,
    nm,
    r,
    j,
    kies,
    ac,
    af,
    op,
    k,
    bx,
    rb,
    bots,
    leg,
    MB,
    mk,
    HOUTL,
    HOUTD,
    LED,
    tafel,
    stapel,
    trek,
    roede,
    wijsuit,
    rek,
    kassa,
    spiegel,
    affiche,
    pashokken,
    pop,
    groep,
    strook,
    muur,
    poortjes,
    etalage,
    zE,
    klanten,
    rijAcc,
    logoWand,
  } = kamer;
  const heer = /herenmode/.test(sub) || /heren|mannen|jones|sons/.test(nm),
    stijl = heer ? 'heer' : /lingerie/.test(sub) ? 'zacht' : /sport|buiten/.test(sub) ? 'fel' : 'dame',
    ling = sub === 'lingerie',
    LP = ling ? [6, 6, 6, 3] : heer ? [0, 0, 7, 2, 1] : [0, 1, 7, 3, 5, 0],
    LL = ling ? [3, 3] : heer ? [2, 2, 4] : [3, 3, 2],
    z0 = zE(1.25),
    wit = MB === null,
    pan = S.meubels === 'h' ? HOUTL : [muur.map(q => q * 0.92), 0, 0.6];
  etalage(0.14, (L, h, d) => {
    groep(Math.max(1, Math.round(L / 0.85)), (i, n) =>
      pop(
        -L / 2 + ((i + 0.5) * L) / n,
        0.42 + (i % 2) * 0.16,
        j(0.35),
        ling ? 0 : heer ? kies([1, 5, 4]) : kies([0, 1, 2, 3, 4]),
        h,
        stijl
      )
    );
    rijAcc(
      heer
        ? ['sch_brogue', 'sch_chukka', 'rugzak', 'hoed_bruin']
        : ['sch_pump', 'sch_hak', 'sch_loafer', 'doos_paars', 'hoed_stro'],
      L,
      h,
      0.66,
      0.5
    );
  });
  if (af()) yield;
  const wand = (w, i) => {
    const t = (i + (S.i & 1)) % 4;
    k(pan[0], 0.6);
    bx(0, 0.09, 0.012, w - 0.02, 2.42, 0.022, pan[1]);
    if (t === 0) {
      roede(w - 0.1, 2.02, 0.3, LP, stijl);
      roede(
        w - 0.1,
        1.02,
        0.3,
        LP.filter(q => q !== 3),
        stijl
      );
    } else if (t === 1) {
      groep(Math.max(2, Math.round(w / 0.5)), (q, n) => wijsuit(-w / 2 + ((q + 0.5) * w) / n, 2.05, LP, stijl));
      mk();
      for (const y of [0.42, 0.8]) rb(0, y, 0.19, w - 0.08, 0.026, 0.36, 0.005, MB[1]);
      if (ling) roede(w - 0.1, 1.1, 0.28, [6], stijl);
      else
        for (const y of [0.446, 0.826])
          groep(Math.floor((w - 0.1) / 0.33), (q, n) => {
            const kl = trek(stijl);
            stapel(
              -w / 2 + 0.05 + ((q + 0.5) * (w - 0.1)) / n,
              y,
              0.19,
              2 + ((r() * 4) | 0),
              r() < 0.4 ? [kl, trek(stijl)] : kl,
              0.27
            );
          });
    } else if (t === 2) {
      roede(w - 0.1, 1.72, 0.3, LL, stijl, 0.9);
      mk();
      rb(0, 1.98, 0.19, w - 0.08, 0.026, 0.34, 0.005, MB[1]);
      if (ling) stapel(0, 2.006, 0.19, 3, trek(stijl));
      else
        rijAcc(
          heer
            ? ['sch_brogue', 'sch_boot', 'rugzak', 'hoed_bruin', 'sch_chukka']
            : ['sch_pump', 'sch_hak', 'sch_laars', 'hoed_stro', 'sch_loafer'],
          w - 0.1,
          2.006,
          0.19,
          0.12
        );
      if (!heer) leg(tasV((r() * 3) | 0), 0, 2.006, 0.19, j(0.3), 1, trek(stijl), 0.4);
    } else {
      affiche(0, 1.22, 0.024, Math.min(1.35, w * 1.05), DR.affiche[heer ? 2 : kies([0, 2, 5])]);
      roede(w - 0.1, 1.05, 0.28, LP, stijl);
    }
    LED(0, 2.5, 0.05, w - 0.08, 1);
    bots(0, 0.28, w, 0.52, 2.2);
  };
  const pk = W > 7.5 && D > 8,
    z1 = D - (pk ? 1.5 : 0.3);
  yield* strook('L', z0, z1, 1.3, wand);
  yield* strook('R', z0, z1, 1.3, wand);
  const n = clamp(Math.round(W / 4), 1, 4),
    pw = n * 1.05;
  op(w2 - pw / 2 - 0.15, D - 0.02, PI, () => pashokken(n, 1.05, mengK(ac, [0.1, 0.09, 0.09], 0.35)));
  if (af()) yield;
  const kx = -w2 + Math.min(2.2, W * 0.28) + 0.35,
    kl = Math.min(2.6, W * 0.36);
  op(kx, D - 0.02, PI, () => logoWand(Math.min(kl + 1, w2 * 2 - pw - 1), 0, 2.7, 18, HOUTD[0]));
  op(kx, D - 1.55, PI, () => kassa(kl, { lat: S.meubels === 'h' ? 1 : 0 }));
  if (af()) yield;
  op(w2 - pw - 0.42, D - 0.02, PI, () => spiegel(0, 0.12, 0, 0.62, 2.05, [0.6, 0.45, 0.25]));
  poortjes();
  const nx = Math.max(1, Math.floor((W - 2.4) / 2.5)),
    zz = z0 + 1.0,
    nz = Math.max(0, Math.floor((D - 3.2 - zz) / 2.15) + 1);
  for (let q = 0; q < nz; q++)
    for (let i = 0; i < nx; i++) {
      const x = ((i - (nx - 1) / 2) * (W - 2.2)) / nx,
        z = zz + q * 2.15;
      if (z > D - 2.9) continue;
      const t = (i * 2 + q + S.i) % 4;
      if (t === 0 || (t === 2 && nx < 2)) {
        op(x, z, HP, () => {
          tafel(1.5, 0.85, 0.78, S.meubels === 'h' ? 'schraag' : 'zwart', S.meubels === 'z' ? HOUTD : MB);
          for (const e of [-1, 1])
            groep(4, u => {
              const kl2 = trek(stijl);
              ling
                ? stapel(-0.54 + u * 0.36, 0.78, e * 0.2, 3 + ((r() * 3) | 0), kl2, 0.24)
                : stapel(
                    -0.54 + u * 0.36,
                    0.78,
                    e * 0.2,
                    3 + ((r() * 5) | 0),
                    r() < 0.35 ? [kl2, trek(stijl)] : kl2,
                    0.29
                  );
            });
        });
      } else if (t === 1) op(x, z, q % 2 ? 0 : HP, () => rek(ling ? [6, 3] : LP, stijl, 0));
      else if (t === 2) op(x, z, 0, () => rek(ling ? [3, 6] : LP, stijl, 1));
      else {
        mk(MB);
        rb(x, 0, z, 1.25, 0.16, 0.95, 0.01, MB[1]);
        bots(x, z, 1.25, 0.95, 1.8);
        pop(x - 0.26, z, PI + j(0.5), heer ? 1 : 3, 0.16, stijl);
        pop(x + 0.28, z + 0.1, PI + j(0.5), heer ? 5 : ling ? 0 : 2, 0.16, stijl);
      }
      if (af()) yield;
    }
  klanten([-w2 + 0.95, z0 + 1.4, -HP], [w2 - 1, D * 0.5, HP], [kx + 0.1, D - 2.35, 0]);
}

/** schoenenzaak */
export function* schoen(kamer) {
  const {
    S,
    W,
    D,
    w2,
    sub,
    nm,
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
    bots,
    mens,
    pl,
    lgM,
    waar,
    vulSchoen,
    MB,
    mk,
    HOUTL,
    ZWART,
    STAAL,
    kast,
    tafel,
    kassa,
    affiche,
    bank,
    groep,
    doosS,
    strook,
    muur,
    achterdeur,
    poortjes,
    etalage,
    zE,
    klanten,
  } = kamer;
  const snk = /sportschoen|sport/.test(sub),
    N = snk ? SNK : /sco|haren|ziengs/.test(nm) ? [...SNK, ...NET] : NET,
    z0 = zE(1.2),
    P = snk ? [bakK.map(q => q * 0.6 + 0.02), 0, 0.5] : S.meubels === 'h' ? HOUTL : [muur, 0, 0.6];
  etalage(0.18, (L, h, d) => {
    for (let t = 0; t < 3; t++) {
      if (t) {
        mk();
        rb(0, h, d - 0.28 - t * 0.24, L - 0.06, t * 0.22, 0.23, 0.006, MB[1]);
      }
      groep(Math.max(2, Math.round(L / 0.3)), (i, n) => {
        const q = kies(N);
        for (const e of [-1, 1])
          waar(
            q,
            -L / 2 + ((i + 0.5) * L) / n + e * 0.055,
            h + t * 0.22 + 0.002,
            d - 0.24 - t * 0.24 + e * 0.015,
            0.45 + j(0.2) + e * 0.06
          );
      });
    }
    if (snk)
      for (let i = 0; i < 2; i++) {
        k(
          kies([
            [0.75, 0.22, 0.04],
            [0.8, 0.8, 0.78],
            [0.62, 0.72, 0.06],
          ]),
          0.7
        );
        b.at((i - 0.5) * L * 0.6, h + 0.62, 0.1).sph(0.11, 24, 16);
      }
  });
  if (af()) yield;
  const wand = (w, i, n) => {
    if (i % 4 === 3 && n > 3) {
      k(P[0], 0.6);
      bx(0, 0, 0.012, w - 0.02, 2.5, 0.022, P[1]);
      affiche(0, 0.75, 0.024, Math.min(1.65, w * 1.35), DR.affiche[snk ? 3 : kies([3, 0, 2])]);
      mk();
      rb(0, 0.06, 0.19, w - 0.06, 0.42, 0.36, 0.008, MB[1]);
      vulSchoen(N)(0.48, 0.5, w - 0.1, 0.36);
      bots(0, 0.19, w, 0.38, 1);
      return;
    }
    kast(w, { h: 2.36, n: 6, d: 0.32, y0: 0.22, led: 1, rug: P }, vulSchoen(N));
  };
  yield* strook('L', z0, D - 0.4, 1.2, wand);
  yield* strook('R', z0, D - 0.4, 1.2, wand);
  /* dozen achterin, met de toonbank ervoor */ const kx = w2 * 0.3;
  yield* strook('A', -w2 + 0.5, w2 - (W > 6 ? 1.35 : 0.5), 1.3, (w, i) => {
    if (Math.abs(i + 0.5) < 0) return;
    k(P[0], 0.6);
    bx(0, 0, 0.012, w, 3.1, 0.02, P[1]);
    if (r() < 0.8)
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < Math.floor((w - 0.04) / 0.205); x++) {
          if (r() < 0.06) continue;
          doosS(-w / 2 + 0.12 + x * 0.205, 0.04 + y * 0.117, 0.2 + j(0.012), (r() * 9) | 0);
        }
    bots(0, 0.2, w, 0.4, 1.1);
  });
  op(-kx * 0.6, D - 0.02, PI, () => {
    if (S.logo) {
      const [a, h] = lgM(W * 0.4, 0.55);
      pl(0, 1.95, 0.03, a, h, plek(S.logo), 20);
    }
  });
  if (W > 6) achterdeur(1);
  op(-kx * 0.6, D - 1.75, PI, () => kassa(Math.min(2.3, W * 0.4)));
  if (af()) yield;
  poortjes();
  const nx = Math.max(1, Math.floor((W - 2.6) / 2.6));
  for (let z = z0 + 1.1, q = 0; z < D - 3.1; z += 2.1, q++)
    for (let i = 0; i < nx; i++) {
      const x = ((i - (nx - 1) / 2) * (W - 2.4)) / nx;
      if ((q + i) % 3 === 1) {
        bank(x, z, 0, 1.5, mengK(ac, [0.2, 0.19, 0.18], 0.4));
        groep(3, () => {
          const n2 = kies(N);
          waar(n2, x + j(0.9), 0.004, z + 0.42 + j(0.12), j(1.5));
        });
        op(x + 0.95, z, -HP, () => {
          STAAL();
          b.at(0, 0.2, 0, -0.35).box(0.36, 0.44, 0.02);
          pl(0, 0.205, 0.014, 0.32, 0.4, [0, 0, 1, 1], 13, 0.35);
        });
        if (r() < 0.7) mens(x - 0.3, z, 0, { pose: 3 });
      } else
        op(x, z, HP, () => {
          tafel(1.5, 0.78, 0.74, 'blok', S.meubels === 'z' ? ZWART : MB);
          mk();
          rb(0, 0.74, 0, 0.95, 0.16, 0.34, 0.008, MB[1]);
          groep(5, (u, m) => {
            const n2 = kies(N);
            for (const e of [-1, 1]) {
              waar(n2, -0.62 + u * 0.31 + e * 0.05, 0.742, 0.29, 0.3 + e * 0.05);
            }
            const n3 = kies(N);
            waar(n3, -0.62 + u * 0.31, 0.742, -0.29, PI + 0.3);
          });
          groep(3, u => {
            const n2 = kies(N);
            for (const e of [-1, 1]) waar(n2, -0.3 + u * 0.3 + e * 0.05, 0.902, 0, 0.2 + e * 0.05);
          });
        });
      if (af()) yield;
    }
  klanten([-w2 + 1.0, z0 + 1.6, -HP], [w2 - 1.0, D * 0.55, HP]);
}

/** tassen en koffers */
export function* tassen(kamer) {
  const {
    K,
    S,
    W,
    D,
    w2,
    b,
    r,
    j,
    kies,
    af,
    op,
    k,
    rb,
    bots,
    leg,
    MB,
    mk,
    HOUTL,
    HOUTD,
    kast,
    tafel,
    trek,
    kassa,
    groep,
    strook,
    achterdeur,
    etalage,
    zE,
    klanten,
    logoWand,
  } = kamer;
  const z0 = zE(1.15),
    P = S.meubels === 'h' ? HOUTL : S.meubels === 'z' ? HOUTD : MB,
    tv = (y, hh, l, d) => {
      const n = Math.max(2, Math.round(l / 0.36));
      for (let u = 0; u < n; u++) {
        const t = kies([0, 0, 1, 2, 3]),
          h = [0.22, 0.3, 0.17, 0.13][t];
        leg(
          tasV(t),
          -l / 2 + ((u + 0.5) * l) / n,
          y,
          d * 0.5,
          j(0.25),
          Math.min(1, (hh * 0.72) / h),
          trek(r() < 0.6 ? 'dame' : 'heer'),
          0.42,
          0,
          0,
          0
        );
      }
    },
    koffer = (x, z, f, h, kl) =>
      op(x, z, f, () => {
        k([0.03, 0.03, 0.034], 0.5);
        for (const a of [-1, 1])
          for (const c of [-1, 1]) b.at(a * h * 0.24, 0.025, c * h * 0.12, 0, 0, HP).cyl(0.025, 0.025, 0.03, 10);
        k(kl, 0.28);
        b.at(0, 0.05 + h / 2, 0).rbox(h * 0.66, h, h * 0.36, h * 0.07, 2);
        k(
          kl.map(q => q * 0.7),
          0.3
        );
        for (let i = -3; i <= 3; i++)
          if (i)
            for (const e of [-1, 1])
              b.at(i * h * 0.078, 0.05 + h / 2, e * h * 0.181).rbox(h * 0.03, h * 0.82, 0.008, 0.004, 1);
        k([0.55, 0.56, 0.57], 0.3, 0.8);
        for (const e of [-1, 1]) b.bar(e * h * 0.12, h, -h * 0.12, e * h * 0.12, h + 0.28, -h * 0.12, 0.008, 6);
        b.bar(-h * 0.13, h + 0.28, -h * 0.12, h * 0.13, h + 0.28, -h * 0.12, 0.012, 6);
      });
  etalage(0.2, (L, h, d) => {
    groep(Math.floor(L / 0.5), (i, n) =>
      i % 2
        ? op(0, 0, 0, () => {
            mk(P);
            rb(-L / 2 + ((i + 0.5) * L) / n, h, 0.4, 0.34, 0.4, 0.34, 0.008, P[1]);
            leg(tasV(kies([0, 2])), -L / 2 + ((i + 0.5) * L) / n, h + 0.4, 0.4, j(0.3), 1.1, trek('dame'), 0.4);
          })
        : 0
    );
  });
  for (const [a, c] of K.ruit)
    groep(Math.floor((c - a) / 0.9), i => koffer(a + 0.5 + i * 0.9, 0.62, PI + j(0.3), 0.62, kies(FELD.fel)));
  if (af()) yield;
  const wd = (w, i) => {
    kast(
      w,
      { h: 2.4, n: 5, d: 0.38, y0: 0.55, led: 1, m: P, rug: [mengK(P[0], [0.7, 0.68, 0.64], 0.4), P[1], 0.5] },
      tv
    );
    groep(2, u => koffer((u - 0.5) * w * 0.5, 0.22, j(0.1), 0.42, trek('heer')));
  };
  yield* strook('L', z0, D - 0.3, 1.25, wd);
  yield* strook('R', z0, D - 0.3, 1.25, wd);
  yield* strook('A', -w2 + 0.4, w2 - 1.3, 1.25, (w, i, n) =>
    i === n >> 1 ? logoWand(w, 0, 3.0, 18, HOUTD[0]) : wd(w, i)
  );
  achterdeur(1);
  op(-w2 * 0.15, D - 1.6, PI, () => kassa(Math.min(2.2, W * 0.36), { lat: P === MB ? 0 : 1 }));
  if (af()) yield;
  for (let z = z0 + 1.2, q = 0; z < D - 2.9; z += 2.0, q++) {
    if (q % 2)
      for (let u = 0; u < 6; u++)
        koffer(
          -0.65 + (u % 3) * 0.65,
          z + ((u / 3) | 0) * 0.42 - 0.2,
          PI + j(0.1),
          [0.74, 0.62, 0.5][u % 3],
          kies(FELD.fel.concat(FELD.heer))
        );
    else
      op(0, z, HP, () => {
        tafel(1.5, 0.8, 0.74, 'poot', P);
        mk(P);
        rb(0, 0.74, 0, 0.9, 0.18, 0.34, 0.008, P[1]);
        for (const e of [0, PI])
          op(0, 0, e, () =>
            groep(4, u => leg(tasV(u % 4), -0.54 + u * 0.36, 0.74, 0.26, j(0.2), 0.95, trek('dame'), 0.4))
          );
        groep(2, u => leg(tasV(0), -0.22 + u * 0.44, 0.92, 0, j(0.2), 1.05, trek('dame'), 0.4));
      });
    if (q % 2) bots(0, z, 1.9, 0.9, 0.8);
    if (af()) yield;
  }
  klanten([-w2 + 1.0, z0 + 1.4, -HP], [w2 - 1.0, D * 0.55, HP]);
}
