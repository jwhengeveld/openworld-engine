// Inrichtingen: bakker, slager, snoepwinkel en slijter.
import { maat } from '../../bouw/waren.js';
import { plek } from '../../bouw/logo.js';
import { PI, HP, mengK, KIP, vormG, draai, FELD } from './vormen.js';
import { DR } from './drukwerk.js';
import { hash2 } from '../../kern/core.js';

/** bakker */
export function* bakker(kamer) {
  const {
    S,
    W,
    da,
    D,
    w2,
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
    bots,
    mens,
    pl,
    lgM,
    gloed,
    waar,
    mk,
    HOUTL,
    CHROOM,
    STAAL,
    LED,
    tafel,
    kassa,
    tafeltje,
    schaal,
    prijsje,
    koelbalie,
    menu,
    groep,
    taart,
    wanden_,
    strook,
    achterdeur,
    etalage,
    zE,
    klanten,
    rijAcc,
  } = kamer;
  const z0 = zE(1.0),
    bl = W - (W > 6 ? 1.6 : 0.7),
    bx0 = W > 6 ? -0.55 : 0;
  etalage(
    0.42,
    (L, h, d) => {
      mk(HOUTL);
      rb(0, h, 0.22, L - 0.08, 0.24, 0.3, 0.006, 11);
      rijAcc(['brood', 'tulband', 'mand', 'brood'], L, h + 0.24, 0.22, 0.05);
      rijAcc(['brood', 'croissant', 'croissant', 'bolletje', 'tulband'], L, h, 0.56, 0.05);
      groep(5, i => waar('stok', -L * 0.28 + j(0.05), h + 0.3 + i * 0.045, 0.14, HP + j(0.25)));
    },
    { m: HOUTL }
  );
  if (af()) yield;
  yield* strook('A', bx0 - bl / 2, bx0 + bl / 2, 1.3, (w, i, n) => {
    mk(HOUTL);
    bx(0, 0, 0.22, w, 0.84, 0.42, 11);
    bx(0, 0, 0.012, w, 2.9, 0.02, 11);
    bots(0, 0.22, w, 0.44, 0.9);
    if (i === n >> 1 && n > 2) {
      /* oven */ STAAL();
      rb(0, 0.84, 0.24, w * 0.86, 1.32, 0.46, 0.02);
      k([0.02, 0.02, 0.022], 0.2);
      for (const y of [0.92, 1.5]) {
        rb(0, y, 0.472, w * 0.7, 0.46, 0.012, 0.01);
        gloed(-w * 0.31, w * 0.31, y + 0.05, y + 0.41, 0.48, [1, 0.55, 0.22], 0.5, 0.9);
        for (let q = 0; q < 4; q++) waar('brood', -w * 0.24 + q * w * 0.16, y + 0.1, 0.4, 0, { s: 0.8 });
        CHROOM();
        b.bar(-w * 0.3, y + 0.46, 0.505, w * 0.3, y + 0.46, 0.505, 0.01, 7);
      }
    } else
      for (let q = 0; q < 4; q++) {
        const y = 0.9 + q * 0.4;
        mk(HOUTL);
        b.at(0, y, 0.2, 0.16).rbox(w - 0.04, 0.022, 0.4, 0.004, 1);
        LED(0, y + 0.345, 0.3, w - 0.08, 0.7);
        const N = [
            ['brood', 'brood', 'tulband'],
            ['brood', 'stok'],
            ['bolletje', 'croissant', 'bolletje'],
            ['brood', 'brood'],
          ][q],
          n2 = kies(N),
          [mw] = maat(n2),
          st = n2 === 'stok' ? 0.085 : n2 === 'brood' ? 0.165 : mw + 0.02;
        for (let x = -w / 2 + st / 2 + 0.03; x < w / 2 - st / 2; x += st)
          for (let u = 0; u < (st < 0.13 && n2 !== 'stok' ? 3 : 1); u++)
            waar(
              n2,
              x + j(0.01),
              y + 0.035 - u * 0.018 + (u ? 0 : 0),
              0.22 + (st < 0.13 && n2 !== 'stok' ? (1 - u) * 0.11 : 0),
              (n2 === 'brood' || n2 === 'stok' ? HP : r() * 6) + j(0.08),
              { rx: 0 }
            );
      }
  });
  if (S.logo)
    op(bx0, D - 0.03, PI, () => {
      const [w, h] = lgM(bl * 0.4, 0.34);
      pl(0, 2.74, 0.03, w, h, plek(S.logo), 20);
    });
  const L1 = bl * 0.66;
  op(bx0 + bl / 2 - L1 / 2, D - 1.85, PI, () =>
    koelbalie(L1, { kl: mengK(ac, [0.6, 0.58, 0.54], 0.2), lat: 0, top: [HOUTL[0], 11] }, (y, l) => {
      let x = -l / 2 + 0.2;
      while (x < l / 2 - 0.12) {
        const t = (r() * 5) | 0;
        schaal(x, y, -0.12, 0.34, 0.3);
        schaal(x, y, 0.22, 0.34, 0.28);
        if (t === 0) {
          taart(x, y + 0.012, -0.12);
        } else if (t === 1) waar('tulband', x, y + 0.014, -0.12, 0);
        else
          for (let a = 0; a < 6; a++)
            waar(
              kies(['croissant', 'bolletje', 'oliebolsuiker', 'wafel']),
              x - 0.1 + (a % 3) * 0.1,
              y + 0.014,
              -0.18 + ((a / 3) | 0) * 0.12,
              r() * 6
            );
        if (r() < 0.4) taart(x, y + 0.012, 0.22, 0.11);
        else
          for (let a = 0; a < 6; a++)
            waar(t % 2 ? 'punt' : 'croissant', x - 0.1 + (a % 3) * 0.1, y + 0.014, 0.16 + ((a / 3) | 0) * 0.11, 0.4);
        prijsje(x, y, 0.36);
        x += 0.4;
      }
    })
  );
  op(bx0 - bl / 2 + (bl - L1) / 2, D - 1.85, PI, () =>
    kassa(bl - L1 - 0.06, { kl: mengK(ac, [0.6, 0.58, 0.54], 0.2), top: [HOUTL[0], 11], diep: 0.7 })
  );
  mens(bx0 + bl * 0.1, D - 0.98, PI, { rol: 'werk' });
  if (af()) yield;
  if (W > 6) achterdeur(1);
  menu(0, 0, 0, 3, 0.01, 0);
  const nz = Math.max(0, Math.floor((D - 4.6) / 1.7));
  const kx = W > 9 ? [-1, -0.42, 0.55, 1] : W > 5 ? [-1, 1] : [1];
  for (let q = 0; q < nz; q++)
    for (const e of kx) {
      const X = e * (w2 - 1.15);
      if (Math.abs(X - da) < 1.1) continue;
      tafeltje(X, z0 + 1.0 + q * 1.7, { n: Math.abs(e) < 1 ? 4 : 2, zit: 0.42 });
      if (af()) yield;
    }
  if (W > 9)
    op(da * 0.5 + 0.2, D - 3.9, 0, () => {
      tafel(1.7, 0.8, 0.8, 'blok', HOUTL);
      for (const e of [0, PI])
        op(0, 0, e, () => rijAcc(['mand', 'brood', 'tulband', 'brood', 'croissant'], 1.6, 0.8, 0.2, 0.05));
    });
  op(-w2 + 0.012, D * 0.42, HP, () => menu(0, 1.35, 0.01, 3, 1.4));
  wanden_(z0 + 0.4, D - 2.6, [9, 10], [1]);
  klanten([bx0 - bl * 0.25, D - 2.9, 0], [bx0 + bl * 0.15, D - 3.0, 0]);
}

/** slager of kaaswinkel */
export function* slager(kamer) {
  const {
    K,
    S,
    W,
    D,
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
    pl,
    glas,
    lgM,
    gloed,
    leg,
    waar,
    vulPak,
    vulWaar,
    mk,
    HOUTL,
    WIT,
    CHROOM,
    STAAL,
    kast,
    affiche,
    schaal,
    prijsje,
    koelbalie,
    berg,
    groep,
    ton,
    wanden_,
    koelkast,
    strook,
    achterdeur,
    etalage,
    klanten,
    rijAcc,
  } = kamer;
  const z1 = Math.max(2.5, D - 2.0),
    L = W - (W > 5 ? 1.35 : 0.7),
    x0 = W > 5 ? -0.35 : 0;
  etalage(
    0.4,
    (l, h, d) => {
      rijAcc(['schotel_pot', 'gietpan', 'mand', 'koekenpan'], l, h, 0.55, 0.1);
      affiche(-l * 0.2, h + 0.05, 0.08, 1.0, DR.affiche[15]);
    },
    { d: 0.6, m: WIT }
  );
  if (af()) yield;
  op(x0, z1, PI, () =>
    koelbalie(L, { kl: mengK(ac, [0.5, 0.48, 0.45], 0.15), lat: S.meubels === 'h' ? 1 : 0 }, (y, l) => {
      const n = Math.floor(l / 0.33),
        ST = [
          [0.42, 0.035, 0.028],
          [0.5, 0.06, 0.045],
          [0.58, 0.19, 0.15],
          [0.34, 0.028, 0.024],
          [0.6, 0.3, 0.24],
        ];
      for (let i = 0; i < n; i++)
        for (const q of [0, 1]) {
          const x = -l / 2 + ((i + 0.5) * l) / n,
            z = q ? 0.21 : -0.15,
            t = (i * 3 + q * 2 + S.i) % 8;
          schaal(x, y, z, 0.29, 0.33, t % 3 ? [0.74, 0.74, 0.73] : [0.05, 0.05, 0.055]);
          const Y = y + 0.014;
          if (t === 0)
            groep(8, u => {
              const a = ST[u % 2];
              k(a, 0.22);
              b.at(
                x - 0.09 + (u % 4) * 0.06,
                Y + 0.022 + ((u / 4) | 0) * 0.01,
                z - 0.08 + ((u / 4) | 0) * 0.15,
                0.25,
                j(0.1),
                0.1
              ).rbox(0.055, 0.032, 0.13, 0.012, 1);
              k([0.72, 0.6, 0.5], 0.35);
              b.at(
                x - 0.09 + (u % 4) * 0.06 + 0.024,
                Y + 0.024 + ((u / 4) | 0) * 0.01,
                z - 0.08 + ((u / 4) | 0) * 0.15,
                0.25,
                0,
                0.1
              ).rbox(0.01, 0.034, 0.125, 0.004, 1);
            });
          else if (t === 1) berg(x, Y, z, 0.25, 0.28, 0.075, [0.55, 0.13, 0.1], 0, 0.5);
          else if (t === 2) groep(5, u => waar('worst', x - 0.1 + u * 0.05, Y, z, HP + j(0.1), { s: 0.9 }));
          else if (t === 3)
            groep(2, u => leg(KIP, x + j(0.01), Y, z - 0.08 + u * 0.15, HP + j(0.3), 0.95, [0.66, 0.46, 0.33], 0.35));
          else if (t === 4) {
            k([0.75, 0.74, 0.71], 0.2);
            for (const e of [-1, 1]) {
              cy(x + e * 0.07, Y, z, 0.062, 0.05, 0.06, 16, 0, true);
              berg(
                x + e * 0.07,
                Y + 0.035,
                z,
                0.105,
                0.105,
                0.035,
                e > 0 ? [0.62, 0.55, 0.36] : [0.42, 0.12, 0.16],
                0,
                0.4
              );
            }
          } else if (t === 5)
            groep(6, u => {
              k([0.5, 0.21, 0.1], 0.6);
              b.at(x - 0.07 + (u % 3) * 0.07, Y + 0.018, z - 0.07 + ((u / 3) | 0) * 0.14, 0, j(0.5)).cyl(
                0.034,
                0.036,
                0.03,
                14
              );
            });
          else if (t === 6)
            groep(7, u => {
              k(ST[(u + 2) % 5], 0.25);
              b.at(x, Y + 0.012 + u * 0.008, z - 0.1 + u * 0.032, -0.5, 0).rbox(0.2, 0.006, 0.085, 0.003, 1);
            });
          else {
            waar(kies(['halvekaas', 'kaaspunt', 'worst']), x, Y, z, 0.3, { s: 0.7 });
            waar('sla', x + 0.08, Y, z + 0.08, 1, { s: 0.3 });
          }
          prijsje(x, y, z + 0.15, i * 2 + q, 0.032);
        }
    })
  );
  if (af()) yield;
  K.till = { x: x0 - L * 0.3, z: z1 - 1.05 };
  mens(x0 - L * 0.2, z1 + 0.86, PI, { rol: 'werk' });
  if (L > 4) mens(x0 + L * 0.28, z1 + 0.86, PI, { rol: 'werk' });
  op(x0 - L * 0.34, z1, PI, () => {
    k([0.62, 0.63, 0.64], 0.35, 0.2);
    rb(0, 1.33, -0.06, 0.34, 0.09, 0.3, 0.012);
    CHROOM();
    bx(0, 1.42, -0.06, 0.32, 0.012, 0.28);
    k([0.03, 0.03, 0.033], 0.3);
    rb(0.13, 1.42, -0.22, 0.2, 0.16, 0.03, 0.006);
    pl(0.13, 1.5, -0.204, 0.17, 0.1, [0.52, 0.74, 0.54, 0.75], 22, 0, 0, [0.7, 1, 1]);
  });
  op(x0, D - 0.02, PI, () => {
    mk(WIT);
    rb(0, 0, 0.28, L, 0.86, 0.52, 0.006);
    STAAL();
    rb(0, 0.86, 0.28, L + 0.02, 0.035, 0.56, 0.008);
    /* grill met draaiende kippen */ const gx = L > 4 ? -L * 0.2 : 0,
      gw = Math.min(1.7, L * 0.4);
    STAAL();
    rb(gx, 0.895, 0.24, gw, 1.34, 0.44, 0.02);
    for (let q = 0; q < 4; q++) {
      const y = 0.98 + q * 0.29;
      gloed(gx - gw / 2 + 0.05, gx + gw / 2 - 0.05, y, y + 0.27, 0.464, [1, 0.5, 0.18], 0.28, 0.75, 0.5);
      CHROOM();
      b.bar(gx - gw / 2 + 0.05, y + 0.13, 0.53, gx + gw / 2 - 0.05, y + 0.13, 0.53, 0.006, 6);
      const n = Math.floor((gw - 0.2) / 0.21);
      for (let u = 0; u < n; u++)
        leg(
          KIP,
          gx - gw / 2 + 0.16 + ((u + 0.5) * (gw - 0.3)) / n,
          y + 0.055,
          0.53,
          HP + j(0.2),
          1.0,
          [0.52 + r() * 0.1, 0.2 + r() * 0.05, 0.045],
          0.22,
          0,
          0.12
        );
    }
    glas(gx, 1.56, 0.66, gw - 0.04, 1.22);
    CHROOM();
    b.bar(gx - gw / 2 + 0.1, 0.97, 0.69, gx + gw / 2 - 0.1, 0.97, 0.69, 0.012, 7);
    /* rookworsten aan een stang */ CHROOM();
    const r0 = L > 4 ? L * 0.05 : gx + gw / 2 + 0.1,
      r1 = L / 2 - 0.15;
    if (r1 - r0 > 0.5) {
      b.bar(r0, 2.12, 0.2, r1, 2.12, 0.2, 0.011, 6);
      let x = r0 + 0.06;
      while (x < r1 - 0.05) {
        const t = r();
        k(t < 0.5 ? [0.26, 0.06, 0.03] : [0.36, 0.1, 0.06], 0.35);
        if (t < 0.6) {
          b.at(x, 1.94, 0.2, 0, r(), 0.04).cap(0.024, 0.26, 4, 9);
          x += 0.062;
        } else {
          b.at(x + 0.03, 1.9, 0.2).cap(0.046, 0.24, 5, 10);
          k([0.72, 0.68, 0.58], 0.8);
          b.bar(x + 0.03, 2.02, 0.2, x + 0.03, 2.12, 0.2, 0.002, 4);
          x += 0.12;
        }
      }
      for (const y of [1.3, 1.62]) {
        mk(HOUTL);
        rb((r0 + r1) / 2, y - 0.02, 0.16, r1 - r0, 0.024, 0.28, 0.005, 11);
      }
      op((r0 + r1) / 2, 0, 0, () => {
        vulPak(4, 14, 0.9)(1.305, 0.3, r1 - r0 - 0.06, 0.26);
        vulWaar(['kaas', 'halvekaas', 'kaas'])(0.9, 0.3, r1 - r0 - 0.1, 0.4);
      });
    }
    if (S.logo) {
      const [w, h] = lgM(L * 0.45, 0.42);
      pl(0, 2.68, 0.03, w, h, plek(S.logo), 20);
    }
  });
  if (af()) yield;
  if (W > 5) achterdeur(1);
  yield* strook('R', 1.0, z1 - 1.0, 1.25, (w, i) =>
    i
      ? kast(
          w,
          { h: 2.1, n: 5, d: 0.34, m: HOUTL, led: 0.7 },
          i % 2
            ? vulPak(4, 14, 0.95)
            : vulWaar(['kaas', 'halvekaas', 'pot_glad', 'kan', 'mand', 'botervloot', 'schotel_pot'])
        )
      : koelkast(w, 1)
  );
  wanden_(0.9, z1 - 0.8, [9, 15], [-1]);
  if (W > 5.4)
    op(-0.3, 2.5, HP, () => {
      ton(-0.42, 0, 0, 0.95);
      ton(0.42, 0, 0, 0.95);
      mk(HOUTL);
      rb(0, 0.84, 0, 1.6, 0.04, 0.62, 0.008, 11);
      rijAcc(['worst', 'halvekaas', 'schotel_pot', 'mand', 'kaaspunt'], 1.5, 0.88, 0.1, 0.05);
      op(0, 0, PI, () => rijAcc(['brood', 'worst', 'mand', 'gietpan'], 1.5, 0.88, 0.12, 0.05));
      bots(0, 0, 1.6, 0.6, 0.9);
    });
  klanten([x0 - L * 0.1, z1 - 1.05, 0], [x0 + L * 0.22, z1 - 1.15, 0]);
}

/** snoepwinkel */
export function* snoep(kamer) {
  const {
    S,
    W,
    D,
    w2,
    nm,
    b,
    gl,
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
    glas,
    lg,
    bd,
    mk,
    HOUTD,
    WIT,
    LED,
    kast,
    tafel,
    kassa,
    affiche,
    schaal,
    prijsje,
    koelbalie,
    berg,
    groep,
    strook,
    achterdeur,
    etalage,
    zE,
    klanten,
    logoWand,
    stand,
  } = kamer;
  const pot_ = (x, y, z, R, h) => {
      berg(x, y + 0.006, z, R * 1.7, R * 1.7, h * 0.75, kies(FELD.fel), 29, 0.2, 0.5);
      k(
        kies(FELD.fel).map(q => q * 0.8 + 0.08),
        0.3
      );
      b.part = 29;
      cy(x, y + 0.004, z, R * 0.93, R * 0.93, h * 0.62, 14, 29);
      b.part = 0;
      k([0.75, 0.75, 0.74], 0.25, 0.3);
      cy(x, y + h * 0.92, z, R * 0.8, R * 0.8, h * 0.09, 14);
      {
        const o = 12;
        for (let i = 0; i < o; i++) {
          const a = (i / o) * 2 * PI,
            c = ((i + 1) / o) * 2 * PI,
            G0 = gl.p.length / 3;
          for (const [t, u] of [
            [a, 0],
            [c, 0],
            [c, 1],
            [a, 1],
          ]) {
            gl.p.push(x + Math.sin(t) * R, y + u * h * 0.92, z + Math.cos(t) * R);
            gl.n.push(Math.sin(t), 0, Math.cos(t));
            gl.c.push(0.35, 0.38, 0.38);
            gl.r.push(0.1, 0, 0);
            gl.a.push(0);
          }
          gl.i.push(G0, G0 + 1, G0 + 2, G0, G0 + 2, G0 + 3);
        }
      }
    },
    bonbon = (x, y, z, nx, nz) => {
      for (let a = 0; a < nx; a++)
        for (let c = 0; c < nz; c++) {
          const t = r(),
            kl = t < 0.55 ? [0.065, 0.024, 0.011] : t < 0.8 ? [0.24, 0.1, 0.04] : [0.66, 0.56, 0.42];
          k(kl, 0.16);
          const X = x + (a - (nx - 1) / 2) * 0.046,
            Z = z + (c - (nz - 1) / 2) * 0.046;
          t < 0.4
            ? rb(X, y, Z, 0.034, 0.02, 0.034, 0.006, 0, 1)
            : t < 0.75
              ? b.at(X, y + 0.004, Z).add(
                  vormG('bon', () =>
                    draai(
                      [
                        [0.018, 0],
                        [0.0185, 0.008],
                        [0.013, 0.018],
                        [0, 0.021],
                      ],
                      10
                    )
                  )
                )
              : b.at(X, y + 0.014, Z).sph(0.0165, 9, 7);
          if (r() < 0.4) {
            k([0.7, 0.52, 0.22], 0.3, 0.3);
            b.at(X, y + 0.0215, Z, 0, r() * 3).box(0.02, 0.003, 0.004);
          }
        }
    },
    dsje = (x, y, z, w, h, d) => {
      const kl = kies([
        [0.3, 0.03, 0.05],
        [0.055, 0.03, 0.02],
        [0.7, 0.62, 0.5],
        [0.42, 0.3, 0.14],
        [0.05, 0.1, 0.08],
      ]);
      k(kl, 0.5);
      rb(x, y, z, w, h, d, 0.004);
      k([0.72, 0.55, 0.26], 0.25, 0.9);
      bx(x, y - 0.0005, z, w + 0.002, h + 0.0025, 0.014);
      bx(x, y - 0.0005, z, 0.014, h + 0.0025, d + 0.002);
      b.at(x, y + h + 0.01, z, 0, 0.7).tor(0.014, 0.005, 4, 8);
      if (S.logo && w > 0.12) lg(x + w * 0.0, y + h * 0.3, z + d / 2 + 0.0015, w * 0.6, h * 0.4);
    };
  const schep = /jamin|benjamin|drop/.test(nm),
    z0 = zE(1.0),
    hout = S.meubels === 'h' || !schep,
    P = hout ? HOUTD : WIT;
  etalage(
    0.44,
    (L, h, d) => {
      mk(P);
      for (let t = 0; t < 2; t++) rb(0, h, d - 0.26 - t * 0.26, L - 0.08, 0.1 + t * 0.14, 0.25, 0.006, P[1]);
      for (let t = 0; t < 2; t++)
        groep(Math.floor(L / 0.24), (i, n) => {
          const x = -L / 2 + ((i + 0.5) * L) / n,
            y = h + 0.1 + t * 0.14,
            z = d - 0.26 - t * 0.26,
            q = r();
          if (q < 0.4) dsje(x, y, z, 0.16, 0.07 + r() * 0.05, 0.16);
          else if (q < 0.7) pot_(x, y, z, 0.055, 0.17);
          else {
            schaal(x, y, z, 0.19, 0.19, [0.7, 0.69, 0.66]);
            bonbon(x, y + 0.014, z, 3, 3);
          }
        });
      affiche(-L * 0.25, h + 0.3, 0.08, 0.8, DR.affiche[15]);
    },
    { m: P }
  );
  if (af()) yield;
  if (schep) {
    /* schepwand: bakken vol snoep met een plexiglas klep */ const wd = (w, i) => {
      mk(P);
      bx(0, 0, 0.22, w - 0.01, 0.46, 0.44, P[1]);
      bx(0, 0.46, 0.02, w - 0.01, 1.75, 0.04, P[1]);
      for (let q = 0; q < 4; q++) {
        const y = 0.5 + q * 0.38,
          z = 0.1 + (3 - q) * 0.045,
          n = Math.max(2, Math.round(w / 0.27));
        for (let u = 0; u < n; u++) {
          const x = -w / 2 + ((u + 0.5) * w) / n,
            bw = w / n - 0.012,
            kl = kies([...FELD.fel, [0.03, 0.025, 0.025], [0.03, 0.025, 0.025], [0.8, 0.45, 0.55]]);
          k([0.72, 0.73, 0.73], 0.15);
          bx(x, y, z + 0.13, bw, 0.012, 0.3);
          for (const e of [-1, 1]) bx(x + (e * bw) / 2, y, z + 0.13, 0.008, 0.24, 0.3);
          bx(x, y, z + 0.28, bw, 0.12, 0.008);
          k(kl, 0.2);
          b.rm = [0.2, r() < 0.5 ? 0.15 : 0.75, 0];
          b.part = 29;
          b.at(x, y + 0.1, z + 0.12, 0.42);
          b.grid(
            Array.from({ length: 7 }, (_, a) =>
              Array.from({ length: 7 }, (_, c) => {
                const A = a / 6 - 0.5,
                  C = c / 6 - 0.5;
                return [
                  C * (bw - 0.02),
                  0.055 * (1 - 3 * A * A * 0.9 - C * C * 1.4) + 0.012 * hash2(a + stand(), c),
                  A * 0.3,
                ];
              })
            )
          );
          b.part = 0;
          glas(x, y + 0.225, z + 0.155, bw, 0.22, 0, 1.05);
          prijsje(x, y + 0.03, z + 0.272, (r() * 8) | 0, 0.034);
        }
        LED(0, y + 0.355, z + 0.24, w - 0.04, 0.9);
      }
      mk(P);
      rb(0, 2.21, 0.16, w, 0.38, 0.32, 0.01, P[1]);
      i % 2 ? bd('SCHEP ZELF', 0, 2.4, 0.322, 0.7, 22) : lg(0, 2.4, 0.322, w * 0.6, 0.22, 20);
      bots(0, 0.22, w, 0.46, 2.3);
    };
    yield* strook('L', z0, D - 1.6, 1.15, wd);
    yield* strook('R', z0, D - 1.6, 1.15, wd);
  } else {
    const wd = (w, i) =>
      kast(
        w,
        { h: 2.36, n: 6, d: 0.34, y0: 0.1, dicht: 2, led: 1, m: P, rug: [[0.42, 0.3, 0.2], 11, 0.5] },
        (y, hh, l, d) => {
          let x = -l / 2 + 0.06;
          while (x < l / 2 - 0.12) {
            const t = r();
            if (t < 0.62) {
              const w2 = 0.1 + r() * 0.1,
                h = Math.min(hh * 0.9, 0.06 + r() * 0.12),
                m = 1 + ((r() * 3) | 0);
              for (let q = 0; q < m && (q + 1) * h < hh * 0.95; q++)
                dsje(x + w2 / 2, y + q * h, d / 2 + 0.02, w2, h - 0.002, 0.16);
              x += w2 + 0.03;
            } else {
              pot_(x + 0.06, y, d / 2 + 0.03, 0.055, Math.min(0.19, hh * 0.9));
              x += 0.14;
            }
          }
        }
      );
    yield* strook('L', z0, D - 0.4, 1.15, wd);
    yield* strook('R', z0, D - 2.2, 1.15, wd);
  }
  const L = Math.min(W - 1.3, 4.6),
    kx = -0.25,
    kz = D - 1.55;
  op(kx, D - 0.02, PI, () => {
    logoWand(Math.min(W - 0.4, L + 0.8), 0, 3.0, 18, HOUTD[0]);
    for (const e of [-1, 1])
      for (const y of [1.15, 1.5, 1.85]) {
        mk(P);
        rb(e * L * 0.34, y, 0.19, L * 0.3, 0.026, 0.24, 0.005, P[1]);
        LED(e * L * 0.34, y - 0.007, 0.29, L * 0.28, 0.8);
        groep(Math.floor((L * 0.3) / 0.17), (i, n) =>
          (r() < 0.5 ? pot_ : (a, c, d) => dsje(a, c, d, 0.13, 0.13, 0.14))(
            e * L * 0.34 - L * 0.15 + ((i + 0.5) * L * 0.3) / n,
            y + 0.026,
            0.19,
            0.05,
            0.18
          )
        );
      }
  });
  op(kx, kz, PI, () => {
    const Lv = L * 0.62;
    op(-L / 2 + (L - Lv) / 2, 0, 0, () => kassa(L - Lv, { lat: hout ? 2 : 0, kl: hout ? null : bakK }));
    op(L / 2 - Lv / 2, 0, 0, () => {
      koelbalie(Lv, { kl: hout ? [0.09, 0.055, 0.035] : bakK, h1: 1.22, logo: 1 }, (y, l) => {
        const n = Math.floor(l / 0.22);
        for (let i = 0; i < n; i++)
          for (const z of [-0.2, 0.02, 0.24]) {
            const x = -l / 2 + ((i + 0.5) * l) / n;
            schaal(x, y, z, 0.19, 0.19, r() < 0.5 ? [0.72, 0.71, 0.68] : [0.55, 0.42, 0.2]);
            bonbon(x, y + 0.014, z, 4, 4);
            if (z > 0.1) prijsje(x, y, z + 0.1, i, 0.026);
          }
      });
    });
  });
  if (af()) yield;
  if (W > 5 && !schep) achterdeur(1);
  if (W > 5.2)
    for (let z = z0 + 1.1; z < kz - 2.2; z += 2.1) {
      op(0, z, HP, () => {
        tafel(1.25, 0.72, 0.78, 'blok', P);
        mk(P);
        rb(0, 0.78, 0, 0.8, 0.14, 0.36, 0.006, P[1]);
        for (const e of [-1, 1])
          groep(5, u =>
            r() < 0.55
              ? dsje(-0.5 + u * 0.25, 0.78, e * 0.27, 0.14, 0.06 + r() * 0.06, 0.14)
              : pot_(-0.5 + u * 0.25, 0.78, e * 0.27, 0.05, 0.16)
          );
        groep(3, u => dsje(-0.26 + u * 0.26, 0.92, 0, 0.17, 0.1 + r() * 0.08, 0.17));
      });
      if (af()) yield;
    }
  klanten([kx + L * 0.12, kz - 1.05, 0], [-w2 + 1.0, z0 + 1.0, -HP]);
}

/** slijter */
export function* slijter(kamer) {
  const {
    W,
    D,
    w2,
    F,
    r,
    j,
    kies,
    af,
    op,
    k,
    bx,
    rb,
    bots,
    lg,
    bd,
    mk,
    HOUTL,
    HOUTD,
    kast,
    eiland,
    fles,
    kassa,
    groep,
    ton,
    strook,
    achterdeur,
    etalage,
    zE,
    klanten,
    rijAcc,
    logoWand,
  } = kamer;
  const z0 = zE(1.0),
    P = HOUTD,
    wijnp = (y, hh, l, d) => {
      let x = -l / 2 + 0.06;
      while (x < l / 2 - 0.05) {
        const sterk = r() < 0.25,
          kl = sterk
            ? kies([
                [0.45, 0.2, 0.03],
                [0.62, 0.6, 0.55],
                [0.1, 0.28, 0.12],
                [0.5, 0.3, 0.08],
              ])
            : kies([
                [0.02, 0.045, 0.022],
                [0.02, 0.045, 0.022],
                [0.03, 0.016, 0.012],
                [0.36, 0.34, 0.14],
              ]),
          i = (r() * 16) | 0,
          m = 2 + ((r() * 3) | 0),
          t = sterk ? 8 : 3,
          h = Math.min(hh * 0.97, 0.29 + r() * 0.03);
        for (let q = 0; q < m && x < l / 2 - 0.04; q++, x += 0.083) {
          fles(x, y, d * 0.66, t, h, kl, DR.wijn[i], j(0.12), 0.02);
          if (F && r() < 0.5) fles(x, y, d * 0.3, t, h, kl, null, 0, 0);
        }
        x += 0.02;
      }
    };
  etalage(
    0.3,
    (L, h, d) => {
      groep(2, i => {
        const x = (i - 0.5) * L * 0.52;
        ton(x, h, 0.38, 0.8);
        fles(x - 0.1, h + 0.66, 0.4, 3, 0.32, [0.02, 0.045, 0.022], DR.wijn[i], 0, 0.05);
        fles(x + 0.1, h + 0.66, 0.36, 8, 0.27, [0.5, 0.22, 0.03], DR.wijn[i + 4], 0.2, 0.1);
      });
      rijAcc(['mand'], L * 0.5, h, d - 0.24, 0.2, 0.6);
      groep(Math.floor(L / 0.13), (i, n) =>
        fles(
          -L / 2 + ((i + 0.5) * L) / n,
          h,
          d - 0.12,
          i % 3 ? 3 : 8,
          0.3,
          i % 3 ? [0.02, 0.045, 0.022] : [0.5, 0.22, 0.03],
          DR.wijn[i % 16],
          j(0.1),
          0.04
        )
      );
    },
    { m: P }
  );
  if (af()) yield;
  const wd = (w, i) => {
    kast(w, { h: 2.42, n: 6, d: 0.34, y0: 0.3, led: 0.9, m: P, rug: [[0.22, 0.13, 0.07], 11, 0.5] }, wijnp);
    k([0.18, 0.11, 0.06], 0.5);
    rb(0, 2.44, 0.17, w - 0.02, 0.28, 0.3, 0.008, 11);
    i % 2
      ? bd(['DRANK', 'AANBIEDING', 'NIEUW'][i % 3], 0, 2.58, 0.325, 0.5, 21)
      : lg(0, 2.58, 0.325, w * 0.5, 0.18, 19);
  };
  yield* strook('L', z0, D - 0.3, 1.2, wd);
  yield* strook('R', z0, D - 0.3, 1.2, wd);
  yield* strook('A', -w2 + 0.4, w2 - 1.3, 1.2, (w, i, n) =>
    i === n >> 1 ? logoWand(w, 0, 3.0, 12, [1, 1, 1]) : wd(w, i)
  );
  achterdeur(1);
  op(-w2 * 0.15, D - 1.55, PI, () => kassa(Math.min(2.3, W * 0.36), { lat: 2 }));
  if (af()) yield;
  const nx = Math.max(1, Math.floor((W - 1.9) / 2.2));
  for (let z = z0 + 1.0, q = 0; z < D - 2.7; z += 1.9, q++)
    for (let i = 0; i < nx; i++) {
      const x = ((i - (nx - 1) / 2) * (W - 1.6)) / nx,
        t = (q + i) % 3;
      op(x, z, HP, () => {
        if (t === 0) {
          /* kisten wijn */ for (let u = 0; u < 3; u++)
            for (let e = 0; e < 1 + ((u * 7 + q) % 3); e++) {
              mk(HOUTL);
              rb(-0.52 + u * 0.52, e * 0.22, 0, 0.48, 0.215, 0.34, 0.006, 11);
              k([0.05, 0.03, 0.02], 0.6);
              bx(-0.52 + u * 0.52, e * 0.22 + 0.06, 0.1705, 0.22, 0.08, 0.001);
            }
          for (let u = 0; u < 3; u++) {
            const e = 1 + ((u * 7 + q) % 3);
            groep(5, v =>
              fles(
                -0.68 + u * 0.52 + v * 0.078,
                e * 0.22,
                0.06,
                3,
                0.3,
                [0.02, 0.045, 0.022],
                DR.wijn[(u * 3 + q) % 16],
                j(0.1),
                0.03
              )
            );
          }
          bots(0, 0, 1.55, 0.4, 0.7);
        } else if (t === 1) eiland(1.4, { m: P, n: 3, h: 1.3 }, wijnp);
        else {
          ton(0, 0, 0, 1);
          groep(4, u =>
            fles(
              Math.cos(u * 1.57) * 0.15,
              0.9,
              Math.sin(u * 1.57) * 0.15,
              u % 2 ? 8 : 3,
              0.3,
              u % 2 ? [0.5, 0.22, 0.03] : [0.03, 0.016, 0.012],
              DR.wijn[(u + q * 5) % 16],
              r(),
              0.05
            )
          );
          bots(0, 0, 0.6, 0.6, 0.9);
        }
      });
      if (af()) yield;
    }
  klanten([-w2 + 1.0, z0 + 1.5, -HP], [w2 * 0.4, D - 2.5, 0]);
}
