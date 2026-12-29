// Inrichtingen: koffiezaak, cafe en restaurant, ijssalon en snackbar.
import { maat } from '../../bouw/waren.js';
import { plek } from '../../bouw/logo.js';
import { DR } from './drukwerk.js';
import { PI, HP, mengK, KIP } from './vormen.js';
import * as T from 'three';

/** koffiezaak, theehuis, cafe of restaurant */
export function* koffie(kamer) {
  const {
    K,
    S,
    W,
    da,
    D,
    w2,
    sub,
    b,
    r,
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
    lgM,
    waar,
    vulWaar,
    mk,
    HOUTL,
    HOUTD,
    ZWART,
    CHROOM,
    STAAL,
    LED,
    fles,
    kassa,
    stoel,
    kop_,
    tafeltje,
    kuip,
    vitrine,
    schaal,
    prijsje,
    menu,
    groep,
    wanden_,
    achterdeur,
    klanten,
  } = kamer;
  const kroeg = sub === 'kroeg',
    eten = sub === 'eten',
    thee = sub === 'thee',
    P = kroeg ? HOUTD : S.meubels === 'z' ? ZWART : HOUTL,
    z1 = D - 2.0,
    bl = Math.min(W - 1.2, W > 9 ? W * 0.62 : W * 0.72),
    bx0 = W > 7 ? -w2 + bl / 2 + 0.3 : -0.2;
  /* bar aan het raam */ for (const [a, c] of K.ruit) {
    const L = c - a - 0.15;
    if (L < 0.8) continue;
    op((a + c) / 2, 0.1, 0, () => {
      mk(P);
      rb(0, 0.98, 0.2, L, 0.045, 0.38, 0.008, 11);
      k([0.025, 0.025, 0.028], 0.4, 0.3);
      for (const e of [-1, 1]) bx(e * (L / 2 - 0.1), 0, 0.2, 0.04, 0.98, 0.28);
      groep(Math.floor(L / 0.75), i => {
        if (r() < 0.6) kop_(-L / 2 + 0.4 + i * 0.75, 1.025, 0.2);
      });
      bots(0, 0.2, L, 0.42, 1);
    });
    groep(Math.floor(L / 0.72), i => {
      const X = a + 0.5 + i * 0.72;
      stoel(X, 0.82, PI, 3);
      if (r() < 0.28) mens(X, 0.84, PI, { pose: 3, y: 0.28 });
    });
  }
  if (af()) yield;
  op(bx0, D - 0.02, PI, () => {
    const L = bl;
    k(kroeg ? [0.1, 0.035, 0.02] : mengK(ac, [0.09, 0.085, 0.08], 0.5), 0.6);
    bx(0, 0, 0.012, L, 3.0, 0.02, kroeg || !eten ? 18 : 23);
    mk(P);
    rb(0, 0, 0.28, L, 0.86, 0.52, 0.006, P[1]);
    k([0.1, 0.1, 0.105], 0.15);
    rb(0, 0.86, 0.28, L + 0.02, 0.04, 0.56, 0.008);
    bots(0, 0.28, L, 0.56, 0.9);
    for (const y of [1.36, 1.74]) {
      mk(P);
      rb(L * 0.28, y, 0.15, L * 0.4, 0.035, 0.26, 0.006, 11);
      LED(L * 0.28, y - 0.008, 0.25, L * 0.38, 0.8);
      if (kroeg)
        groep(Math.floor((L * 0.4) / 0.085), i =>
          fles(
            L * 0.28 - L * 0.19 + i * 0.085,
            y + 0.035,
            0.14,
            kies([3, 8, 8]),
            0.28 + r() * 0.05,
            kies([
              [0.3, 0.14, 0.03],
              [0.05, 0.16, 0.07],
              [0.55, 0.5, 0.42],
              [0.35, 0.05, 0.03],
              [0.1, 0.2, 0.35],
            ]),
            DR.wijn[(r() * 16) | 0],
            0,
            0.12
          )
        );
      else
        op(L * 0.28, 0.02, 0, () =>
          vulWaar(
            y < 1.5
              ? ['mok_wit', 'mok_geel', 'mok_groen', 'kom_wit', 'mok_rood']
              : ['zak', 'zak', 'pot_glad', 'theepot', 'melkkan'],
            { gat: 0.03, dub: 5 }
          )(y + 0.035, 0.33, L * 0.38, 0.26)
        );
    }
    /* espressomachine */ op(-L * 0.22, 0.3, 0, () => {
      STAAL();
      rb(0, 0.97, 0, 0.78, 0.34, 0.44, 0.03, 0, 2);
      k(ac, 0.3);
      rb(0, 1.06, -0.23, 0.6, 0.16, 0.02, 0.008);
      CHROOM();
      for (const e of [-1, 1]) {
        b.bar(e * 0.19, 0.99, 0.24, e * 0.19, 0.93, 0.29, 0.012, 7);
        b.at(e * 0.19, 1.02, 0.24).cyl(0.032, 0.032, 0.04, 14);
        b.bar(e * 0.19, 0.998, 0.25, e * 0.19, 0.985, 0.39, 0.012, 7);
        b.bar(e * 0.34, 1.15, 0.23, e * 0.35, 0.98, 0.27, 0.006, 6);
      }
      groep(6, i => {
        k([0.8, 0.79, 0.76], 0.14);
        cy(-0.28 + i * 0.11, 1.315, 0, 0.04, 0.03, 0.06, 12, 0, true);
      });
      k([0.03, 0.03, 0.033], 0.3);
      for (const e of [0.56, 0.74]) {
        rb(e, 0.9, 0.02, 0.14, 0.3, 0.2, 0.015);
        k([0.1, 0.06, 0.03], 0.1);
        cy(e, 1.2, 0.02, 0.075, 0.05, 0.14, 14);
        k([0.03, 0.03, 0.033], 0.3);
      }
    });
    if (kroeg)
      op(L * 0.02, 0.3, 0, () => {
        CHROOM();
        cy(0, 0.9, 0, 0.05, 0.06, 0.3, 14);
        b.at(0, 1.24, 0, 0, 0, HP).cyl(0.045, 0.045, 0.42, 14);
        for (const e of [-1, 0, 1]) {
          b.bar(e * 0.14, 1.24, 0.04, e * 0.14, 1.16, 0.1, 0.01, 6);
          k([0.02, 0.02, 0.022], 0.3);
          b.at(e * 0.14, 1.36, 0.02, 0.3).rbox(0.03, 0.16, 0.02, 0.008, 1);
          CHROOM();
        }
      });
    menu(-L * 0.24, 1.72, 0.03, thee || kroeg || !eten ? 1 : 3, Math.min(1.35, L * 0.28), 1);
    if (S.logo) {
      const [w, h] = lgM(L * 0.34, 0.42);
      pl(L * 0.28, 2.42, 0.06, w, h, plek(S.logo), 20);
    }
  });
  op(bx0, D - 1.72, PI, () => {
    const L = bl,
      vL2 = L * 0.44;
    op(-L / 2 + (L - vL2) / 2, 0, 0, () =>
      kassa(L - vL2, {
        lat: P === HOUTD ? 2 : 1,
        top: kroeg ? [HOUTD[0], 11] : [[0.62, 0.6, 0.57], 0],
        spul: h => {
          STAAL();
          rb(-(L - vL2) * 0.3, h, 0, 0.26, 0.02, 0.3, 0.006);
          groep(4, i =>
            waar(kies(['wafelstapel', 'croissant', 'mok_wit']), -(L - vL2) * 0.38 + i * 0.09, h + 0.02, 0.02, 0, {
              s: 0.8,
            })
          );
        },
      })
    );
    op(L / 2 - vL2 / 2, 0, 0, () =>
      vitrine(vL2, 0.62, { h0: 0.86, h1: 1.3, m: P, bodem: [0.7, 0.69, 0.66] }, (y, l, d) => {
        k([0.75, 0.8, 0.8], 0.05);
        bx(0, y + 0.2, -0.04, l, 0.008, d * 0.7);
        for (const [Y, N] of [
          [y, ['tulband', 'punt', 'croissant', 'wafelstapel', 'tulband']],
          [y + 0.208, ['croissant', 'bolletje', 'wafel', 'oliebolsuiker']],
        ]) {
          let x = -l / 2 + 0.16;
          while (x < l / 2 - 0.1) {
            const n2 = kies(N),
              w = Math.max(0.2, maat(n2)[0]);
            schaal(x, Y, 0, w + 0.05, 0.26, [0.74, 0.73, 0.71]);
            if (w > 0.22) waar(n2, x, Y + 0.014, 0, r());
            else
              for (let a = 0; a < 2; a++)
                for (let c = 0; c < 2; c++) waar(n2, x + (a - 0.5) * 0.1, Y + 0.014, (c - 0.5) * 0.11, r() * 2);
            prijsje(x, Y, 0.16);
            x += w + 0.1;
          }
        }
      })
    );
  });
  if (af()) yield;
  const kl2 = mengK(ac, [0.18, 0.15, 0.12], 0.5),
    nx = Math.max(1, Math.floor((W - 0.9) / 2.15)),
    nz = Math.max(1, Math.floor((z1 - 1.9 - 0.8) / 1.75));
  for (let q = 0; q < nz; q++)
    for (let i = 0; i < nx; i++) {
      const x = ((i - (nx - 1) / 2) * (W - 1.0)) / nx,
        z = 2.05 + ((q + 0.4) * (z1 - 2.5)) / nz;
      if (Math.abs(x - da) < 0.5 && q === 0 && nx > 2) continue;
      const hoek = !kroeg && !eten && (i === 0 || i === nx - 1) && q === nz - 1 && r() < 0.5;
      if (hoek) {
        op(x, z, 0, () => {
          mk(HOUTL);
          cy(0, 0.4, 0, 0.32, 0.32, 0.03, 26, 11);
          k([0.026, 0.026, 0.03], 0.4, 0.4);
          cy(0, 0, 0, 0.02, 0.02, 0.4, 8);
          cy(0, 0, 0, 0.18, 0.2, 0.015, 18);
          kop_(0.1, 0.43, 0.05);
          bots(0, 0, 0.5, 0.5, 0.4);
        });
        kuip(x - 0.72, z, HP, kl2);
        kuip(x + 0.72, z, -HP, kl2);
        if (r() < 0.6) mens(x - 0.7, z, HP, { pose: 3 });
      } else
        tafeltje(x, z, {
          t: kroeg ? 0 : S.meubels === 'z' ? 1 : r() < 0.3 ? 2 : 0,
          n: eten || (W > 10 && i % 2) ? 4 : 2,
          zit: 0.42,
          vk4: eten,
          kl: [0.72, 0.7, 0.66],
        });
      if (af()) yield;
    }
  wanden_(1.3, z1 - 0.5, eten ? [9, 10] : [10, 9, 8]);
  klanten([bx0 - bl * 0.22, D - 2.75, 0], [bx0 - bl * 0.22 + 0.8, D - 3.0, 0.3]);
  if (W > bl + 1.6) achterdeur(1);
}

/** ijssalon */
export function* ijs(kamer) {
  const {
    K,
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
    mens,
    pl,
    lgM,
    waar,
    blikV,
    mk,
    WIT,
    CHROOM,
    STAAL,
    tafeltje,
    prijsje,
    koelbalie,
    menu,
    groep,
    wanden_,
    klanten,
  } = kamer;
  const z1 = Math.max(2.6, D - 1.75),
    L = W - 1.2,
    KL = [
      [0.86, 0.8, 0.58],
      [0.84, 0.42, 0.5],
      [0.16, 0.07, 0.035],
      [0.62, 0.42, 0.22],
      [0.03, 0.03, 0.035],
      [0.52, 0.66, 0.34],
      [0.8, 0.72, 0.62],
      [0.86, 0.84, 0.8],
      [0.88, 0.5, 0.18],
      [0.45, 0.62, 0.78],
      [0.6, 0.12, 0.22],
      [0.7, 0.5, 0.74],
    ];
  op(-0.3, z1, PI, () =>
    koelbalie(L, { kl: mengK(ac, [0.8, 0.78, 0.75], 0.4), h1: 1.28 }, (y, l) => {
      const n = Math.floor(l / 0.3);
      for (let i = 0; i < n; i++)
        for (const q of [0, 1]) {
          const x = -l / 2 + ((i + 0.5) * l) / n,
            z = q ? 0.2 : -0.14,
            kl = KL[(i * 2 + q) % 12];
          STAAL();
          for (const e of [-1, 1]) {
            bx(x + e * 0.132, y, z, 0.006, 0.1, 0.3);
            bx(x, y, z + e * 0.147, 0.27, 0.1, 0.006);
          }
          k(kl, 0.55);
          b.at(x, y + 0.04, z);
          const m = 10;
          b.grid(
            Array.from({ length: m + 1 }, (_, a) =>
              Array.from({ length: m + 1 }, (_, c) => {
                const u = a / m - 0.5,
                  v = c / m - 0.5,
                  rr = Math.hypot(u, v);
                return [
                  v * 0.255,
                  0.09 * (1 - 2.6 * rr * rr) + 0.016 * Math.sin(v * 26 + Math.sin(u * 7) * 2) + 0.01 * Math.sin(u * 19),
                  u * 0.285,
                ];
              })
            )
          );
          b.at();
          if (r() < 0.4)
            groep(3, () =>
              waar(kies(['aardbei', 'wafel', 'citroen']), x + j(0.07), y + 0.1, z + j(0.07), r() * 6, { s: 0.8 })
            );
          CHROOM();
          b.bar(x + 0.05, y + 0.1, z - 0.05, x + 0.09, y + 0.24, z - 0.14, 0.007, 5);
          prijsje(x, y + 0.09, z + 0.13, i + q, 0.03);
        }
    })
  );
  mens(-0.3 - L * 0.15, z1 + 0.85, PI, { rol: 'werk' });
  mens(-0.3 + L * 0.22, z1 + 0.85, PI, { rol: 'werk' });
  K.till = { x: -0.3 + L * 0.3, z: z1 - 0.95 };
  op(-0.3, D - 0.02, PI, () => {
    k([0.8, 0.78, 0.75], 0.1);
    mk(WIT);
    rb(0, 0, 0.22, L, 0.88, 0.42, 0.006);
    k([0.7, 0.68, 0.66], 0.12);
    rb(0, 0.88, 0.22, L, 0.035, 0.46, 0.006);
    const n = Math.min(2, Math.max(1, Math.floor(L / 2)));
    menu(0, 1.62, 0.01, 2, Math.min(1.45, L * 0.42), n);
    if (S.logo) {
      const [w, h] = lgM(L * 0.5, 0.34);
      pl(0, 2.72, 0.03, w, h, plek(S.logo), 20);
    }
    /* torens van hoorntjes */ groep(5, i => {
      const x = -L * 0.4 + i * 0.13;
      k([0.62, 0.38, 0.14], 0.8);
      for (let q = 0; q < 6; q++) b.at(x, 0.955 + q * 0.055, 0.22).cyl(0.034, 0.01, 0.11, 9, true);
    });
    groep(6, i => blikV(L * 0.1 + i * 0.11, 0.915, 0.2, 0.08, 0.2, 15 - (i % 3), 1));
    op(L * 0.38, 0.24, 0, () => {
      STAAL();
      rb(0, 0.915, 0, 0.3, 0.44, 0.34, 0.02);
      k(ac, 0.3);
      rb(0, 1.12, 0.172, 0.22, 0.16, 0.012, 0.006);
      CHROOM();
      b.bar(0, 1.04, 0.18, 0, 0.99, 0.22, 0.01, 6);
    });
  });
  if (af()) yield;
  if (D > 4)
    for (const e of [-1, 1])
      if (Math.abs(e * (w2 - 0.8) - da) > 0.9)
        tafeltje(e * (w2 - 0.85), 1.35, { t: 2, n: 2, kl: e > 0 ? [0.8, 0.5, 0.58] : [0.45, 0.68, 0.68], zit: 0.6 });
  wanden_(0.8, z1 - 0.7, [11], [-1, 1]);
  klanten([-0.3 + L * 0.1, z1 - 1.05, 0], [-0.3 - L * 0.25, z1 - 1.15, 0], [-0.3 + L * 0.32, z1 - 1.6, 0.2]);
}

/** snackbar of afhaalzaak */
export function* snack(kamer) {
  const {
    K,
    S,
    W,
    D,
    H,
    w2,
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
    cy,
    bots,
    mens,
    glas,
    lg,
    gloed,
    leg,
    waar,
    HOUTL,
    ZWART,
    CHROOM,
    STAAL,
    LED,
    kassa,
    tafeltje,
    prijsje,
    koelbalie,
    menu,
    groep,
    wanden_,
    muur,
    klanten,
  } = kamer;
  const kip = /kippie|kfc|chick/.test(nm),
    eend = /duck/.test(nm),
    auto = !kip && !eend,
    z1 = D - Math.min(2.6, D * 0.36),
    L = W - 1.1,
    x0 = -0.45,
    P = S.meubels === 'h' ? HOUTL : S.meubels === 'z' ? ZWART : [mengK(ac, muur, 0.4), 0, 0.4]; /* keuken achterin */
  op(x0, D - 0.02, PI, () => {
    k([0.72, 0.72, 0.7], 0.5);
    bx(0, 0, 0.012, L, 3.1, 0.02, 23);
    STAAL();
    rb(0, 0, 0.34, L, 0.88, 0.66, 0.01);
    rb(0, 0.88, 0.34, L + 0.02, 0.03, 0.7, 0.006);
    for (let i = 0; i < Math.floor(L / 0.62); i++) {
      const x = -L / 2 + 0.35 + i * 0.62;
      k([0.05, 0.05, 0.055], 0.3);
      bx(x, 0.12, 0.672, 0.54, 0.66, 0.006);
      CHROOM();
      b.bar(x - 0.2, 0.74, 0.7, x + 0.2, 0.74, 0.7, 0.009, 6);
      if (i % 3 !== 2) {
        k([0.1, 0.055, 0.012], 0.08);
        bx(x, 0.912, 0.36, 0.44, 0.004, 0.4);
        STAAL();
        for (const e of [-1, 1]) {
          b.at();
          b.grid(
            [
              [0, 0],
              [0.1, 0],
            ].map(([y]) =>
              Array.from({ length: 5 }, (_, q) => [
                x + e * 0.11 + [-0.08, 0.08, 0.08, -0.08, -0.08][q],
                0.9 + y,
                0.36 + [-0.14, -0.14, 0.14, 0.14, -0.14][q],
              ])
            )
          );
          b.bar(x + e * 0.11, 1.0, 0.5, x + e * 0.11, 1.05, 0.74, 0.008, 6);
          if (r() < 0.7)
            groep(12, () =>
              waar(
                kies(['friet1', 'friet2', 'friet3']),
                x + e * 0.11 + j(0.06),
                0.95 + j(0.02),
                0.36 + j(0.1),
                r() * 6,
                { mid: 1, rx: j(0.8) }
              )
            );
        }
      }
    }
    /* afzuigkap */ STAAL();
    b.at(0, 2.32, 0.42).add(
      new T.CylinderGeometry(0.46, 0.62, 0.42, 4, 1, true).rotateY(PI / 4).scale(L / 0.88, 1, 0.85)
    );
    LED(0, 2.13, 0.42, L * 0.8, 1.1);
    groep(6, i => {
      STAAL();
      b.bar(-L * 0.3 + i * 0.12, 1.95, 0.05, -L * 0.3 + i * 0.12, 1.7, 0.07, 0.004, 4);
      b.at(-L * 0.3 + i * 0.12, 1.65, 0.07, 0.2).cyl(0.03, 0.02, 0.05, 9);
    });
  });
  if (af()) yield;
  op(x0, z1, PI, () => {
    const Lv = kip || !auto ? L * 0.5 : L * 0.42;
    op(-L / 2 + (L - Lv) / 2, 0, 0, () =>
      kassa(L - Lv, {
        kl: eend ? [0.055, 0.075, 0.04] : bakK,
        lat: eend || P === HOUTL ? 1 : 0,
        h: 1.08,
        diep: 0.66,
        spul: h => {
          groep(4, i => {
            k(
              [
                [0.6, 0.04, 0.03],
                [0.75, 0.6, 0.1],
                [0.72, 0.7, 0.62],
                [0.2, 0.1, 0.04],
              ][i],
              0.3
            );
            cy(-0.18 + i * 0.1, h, 0.12, 0.036, 0.036, 0.16, 12);
            k([0.75, 0.74, 0.72], 0.3);
            cy(-0.18 + i * 0.1, h + 0.16, 0.12, 0.01, 0.03, 0.05, 10);
          });
          k([0.03, 0.03, 0.034], 0.4);
          rb(-L * 0.2, h, 0.04, 0.22, 0.13, 0.16, 0.01);
          k([0.74, 0.73, 0.7], 0.8);
          rb(-L * 0.2, h + 0.02, 0.125, 0.14, 0.07, 0.01, 0.003);
        },
      })
    );
    op(L / 2 - Lv / 2, 0, 0, () => {
      /* warmhoudvitrine */ koelbalie(
        Lv,
        { kl: eend ? [0.055, 0.075, 0.04] : bakK, logo: kip || eend, h1: 1.36 },
        (y, l) => {
          gloed(-l / 2, l / 2, y, y + 0.5, -0.385, [1, 0.62, 0.28], 0.1, 0.35);
          const n = Math.floor(l / 0.3);
          for (let i = 0; i < n; i++)
            for (const z of [-0.16, 0.2]) {
              const x = -l / 2 + ((i + 0.5) * l) / n;
              STAAL();
              bx(x, y, z, 0.27, 0.05, 0.31);
              if (kip || eend)
                groep(2, u =>
                  leg(
                    KIP,
                    x,
                    y + 0.05,
                    z - 0.07 + u * 0.14,
                    HP + j(0.4),
                    0.92,
                    eend ? [0.36, 0.12, 0.035] : [0.55, 0.24, 0.06],
                    0.2
                  )
                );
              else {
                const t = (i + (z > 0 ? 2 : 0)) % 4;
                groep(9, u =>
                  waar(
                    t === 0 ? 'kroket' : t === 1 ? 'worst' : t === 2 ? 'kroket' : 'oliebol',
                    x - 0.08 + (u % 3) * 0.08,
                    y + 0.05 + (u > 5 ? 0.03 : 0),
                    z - 0.1 + ((u / 3) | 0) * 0.09,
                    HP + j(0.2),
                    { s: t === 1 ? 0.55 : t === 3 ? 0.7 : 1 }
                  )
                );
              }
              prijsje(x, y + 0.05, z + 0.15, i, 0.032);
            }
        }
      );
    });
  });
  K.till = { x: x0 + (L - L * 0.45) / 2, z: z1 - 1.0 };
  mens(x0 - L * 0.1, z1 + 0.8, PI, { rol: 'werk' });
  /* menuborden aan het plafond */ op(x0, z1 + 0.15, PI, () => {
    const n = Math.max(2, Math.min(4, Math.floor(L / 1.45))),
      w = Math.min(1.42, L / n - 0.05);
    menu(0, 2.02, 0, 0, w, n);
    k([0.02, 0.02, 0.022], 0.4);
    for (const e of [-1, 1]) b.bar(e * L * 0.3, 2.8, 0.02, e * L * 0.3, H, 0.02, 0.012, 6);
    if (S.logo && H - 2.85 > 0.2) lg(0, 2.99, 0.05, L * 0.4, 0.24, 20);
  });
  if (af()) yield;
  if (auto) {
    /* muur met luikjes: kroketje? */ const w = Math.min(2.6, z1 - 1.3);
    if (w > 1.1)
      op(w2 - 0.012, 0.75 + w / 2, -HP, () => {
        STAAL();
        bx(0, 0.25, 0.14, w, 1.75, 0.28);
        k(bakK, 0.3);
        rb(0, 2.0, 0.15, w + 0.04, 0.42, 0.32, 0.01);
        lg(0, 2.21, 0.312, w * 0.55, 0.24, 20);
        const nx = Math.floor(w / 0.27);
        for (let i = 0; i < nx; i++)
          for (let q = 0; q < 5; q++) {
            const x = -w / 2 + ((i + 0.5) * w) / nx,
              y = 0.4 + q * 0.31;
            k([0.015, 0.015, 0.017], 0.5);
            bx(x, y, 0.282, 0.235, 0.265, 0.003);
            gloed(x - 0.1, x + 0.1, y + 0.02, y + 0.25, 0.285, [1, 0.66, 0.32], 0.15, 0.8);
            if (r() < 0.82) {
              k([0.75, 0.74, 0.71], 0.6);
              bx(x, y + 0.03, 0.3, 0.13, 0.01, 0.05);
              waar(kies(['kroket', 'kroket', 'worst', 'oliebol']), x, y + 0.042, 0.302, HP + j(0.1), {
                s: 0.8,
                mid: 0,
              });
            }
            glas(x, y + 0.14, 0.33, 0.2, 0.22);
            CHROOM();
            for (const e of [-1, 1]) bx(x + e * 0.108, y + 0.02, 0.318, 0.012, 0.245, 0.03);
            bx(x, y + 0.255, 0.318, 0.23, 0.012, 0.03);
            bx(x, y + 0.008, 0.318, 0.23, 0.012, 0.03);
            b.at(x + 0.085, y + 0.13, 0.345).sph(0.012, 8, 6);
          }
        bots(0, 0.14, w, 0.3, 2.2);
      });
  }
  if (eend) {
    /* neon op de moswand */ op(-w2 + 0.02, D * 0.32, HP, () => {
      k([1, 0.28, 0.05], 0.4);
      bx(0, 0, 0, 0.001, 0.001, 0.001);
      if (S.logo) lg(0, 1.9, 0.03, 2.2, 0.9, 20);
    });
  }
  for (let q = 0, n = Math.floor((z1 - 2.0) / 1.55); q < n; q++)
    for (const e of W > 5.4 ? [-1, 1] : [-1]) {
      if (auto && e > 0 && q * 1.55 < 2.4) continue;
      tafeltje(e * (w2 - 1.05), 1.45 + q * 1.55, {
        t: S.meubels === 'z' ? 1 : eend ? 0 : 2,
        n: 2,
        kl: mengK(ac, [0.6, 0.58, 0.55], 0.35),
        vk4: 1,
        zit: 0.45,
        vol: 0,
      });
      if (r() < 0.7)
        op(e * (w2 - 1.05), 1.45 + q * 1.55, r() * 6, () => {
          k([0.5, 0.3, 0.16], 0.6);
          rb(0, 0.75, 0, 0.22, 0.018, 0.15, 0.005);
          groep(14, () =>
            waar(kies(['friet1', 'friet2', 'friet3']), j(0.06), 0.775 + r() * 0.025, j(0.05), r() * 6, {
              mid: 1,
              rx: j(0.6),
            })
          );
          waar('klodder', 0.06, 0.79, 0, 0);
        });
      if (af()) yield;
    }
  wanden_(0.9, z1 - 0.8, kip ? [9] : [9, 15], auto ? [-1] : [-1, 1]);
  klanten([x0 + L * 0.15, z1 - 1.15, 0], [x0 - L * 0.16, z1 - 1.25, 0]);
}
