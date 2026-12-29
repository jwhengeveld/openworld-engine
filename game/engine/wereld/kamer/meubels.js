// Meubels: kasten, tafels, stoelen, banken, lampen en de toonbank met kassa.
import { plek } from '../../bouw/logo.js';
import { DRK } from './drukwerk.js';
import { PI, HP, draai, flesV, etiV, FELD } from './vormen.js';

/** meubels voor een kamer; elk meubel staat met de rug op z = 0 en kijkt naar +z */
export function meubels(kamer) {
  const {
    K,
    S,
    H,
    F,
    b,
    r,
    j,
    kies,
    ac,
    op,
    k,
    bx,
    rb,
    cy,
    bots,
    mens,
    pl,
    lgM,
    gloed,
    leg,
    waar,
    MB,
    mk,
    HOUTL,
    HOUTD,
    ZWART,
    CHROOM,
    GOUD,
    LED,
  } = kamer;
  /** kast of schap tegen de wand; vul(hoogte, ruimte, breedte, diepte, laag) */
  const kast = (
    L,
    { h = 2.3, d = 0.34, y0 = 0.1, n = 6, led = 0, rug = null, m = MB, zij = 1, dicht = 0, kl = null } = {},
    vul
  ) => {
    const st = (h - y0) / n,
      p = mk(m),
      RK = kl || (rug ? rug[0] : m[0]);
    if (zij) for (const e of [-1, 1]) bx(e * (L / 2 - 0.011), 0, d / 2, 0.022, h, d, p);
    bx(0, 0, d / 2 - 0.01, L - 0.02, y0 - 0.02, d - 0.04, p);
    if (!led) {
      rug && k(rug[0], rug[2]);
      bx(0, y0, 0.006, L - 0.03, h - y0, 0.012, rug ? rug[1] : p);
    }
    bx(0, h - 0.02, d / 2, L, 0.024, d, (mk(m), p));
    for (let i = 0; i < n; i++) {
      const y = y0 + i * st;
      mk(m);
      if (i >= dicht) rb(0, y - 0.022, d / 2 + 0.002, L - 0.044, 0.022, d - 0.008, 0.004, p);
      if (led && i >= dicht) {
        gloed(-L / 2 + 0.02, L / 2 - 0.02, y, y + st - 0.02, 0.01, RK, 0.02, 0.34 * led);
        LED(0, y + st - 0.031, d - 0.035, L - 0.07, led);
      }
      if (i < dicht) {
        bx(0, y + 0.004, d / 2, L - 0.03, st - 0.012, d + 0.006, p);
        CHROOM();
        bx(0, y + st * 0.62, d + 0.012, 0.16, 0.012, 0.016);
        continue;
      }
      vul && vul(y, st - 0.035, L - 0.06, d - 0.03, i);
    }
    bots(0, d / 2, L, d, h);
  };
  /** los eiland met twee kanten */
  const eiland = (L, o, vul, vul2 = vul) => {
    op(0, 0, 0, () => kast(L, { h: 1.42, n: 4, d: 0.4, ...o }, vul));
    op(0, 0, PI, () => kast(L, { h: 1.42, n: 4, d: 0.4, ...o }, vul2));
  };
  const tafel = (L, d, h = 0.82, t = 'poot', m = MB) => {
    const p = mk(m);
    rb(0, h - 0.035, 0, L, 0.035, d, 0.008, p);
    if (t === 'blok') {
      bx(0, 0.07, 0, L - 0.06, h - 0.105, d - 0.06, p);
      k([0.02, 0.02, 0.022], 0.6);
      bx(0, 0, 0, L - 0.16, 0.07, d - 0.16);
    } else if (t === 'schraag') {
      for (const e of [-1, 1])
        for (const q of [-1, 1]) {
          b.part = p;
          b.bar(
            e * (L / 2 - 0.32),
            h - 0.04,
            q * (d / 2 - 0.1),
            e * (L / 2 - 0.32 + 0.16),
            0,
            q * (d / 2 - 0.02),
            0.02,
            7
          );
          b.bar(
            e * (L / 2 - 0.32),
            h - 0.04,
            q * (d / 2 - 0.1),
            e * (L / 2 - 0.32 - 0.16),
            0,
            q * (d / 2 - 0.02),
            0.02,
            7
          );
          b.part = 0;
        }
    } else {
      if (t === 'zwart') k([0.022, 0.022, 0.025], 0.4, 0.3);
      for (const e of [-1, 1]) {
        for (const q of [-1, 1])
          bx(e * (L / 2 - 0.045), 0, q * (d / 2 - 0.045), 0.042, h - 0.035, 0.042, t === 'zwart' ? 0 : p);
      }
      if (t !== 'zwart') {
        bx(0, h - 0.105, d / 2 - 0.045, L - 0.12, 0.07, 0.022, p);
        bx(0, h - 0.105, -d / 2 + 0.045, L - 0.12, 0.07, 0.022, p);
      }
    }
    bots(0, 0, L, d, h);
  };

  const fles = (x, y, z, t, h, kl, uv, f = 0, em = 0) => {
    leg(flesV(t, !F), x, y, z, f, h, kl, 0.1, 0, em);
    if (uv) {
      const R = [0.31, 0.34, 0.18, 0.1225, 0.135, 0.2, 0.29, 0.58, 0.16][t] * h * 1.015;
      t
        ? leg(
            etiV,
            x,
            y + h * (t === 5 ? 0.22 : t === 7 ? 0.15 : t === 1 ? 0.16 : t === 2 ? 0.22 : 0.16),
            z,
            f,
            R,
            [1, 1, 1],
            0.5,
            0,
            0,
            0,
            uv,
            h * (t === 3 ? 0.34 : t === 7 ? 0.34 : t === 1 ? 0.26 : 0.36)
          )
        : pl(x + Math.sin(f) * h * 0.172, y + h * 0.34, z + Math.cos(f) * h * 0.172, h * 0.4, h * 0.3, uv, 21, 0, f);
    }
  };
  /** toonbank met kassa; klant staat op +z */
  const kassa = (
      L,
      { kl = null, p0 = 0, lat = 0, logo = 1, top = null, spul = null, h = 1.02, mens = 1, diep = 0.58 } = {}
    ) => {
      const M = kl ? [kl, p0, 0.4] : MB,
        zf = diep / 2;
      k([0.018, 0.018, 0.02], 0.6);
      bx(0, 0, -0.02, L - 0.1, 0.09, diep - 0.08);
      mk(M);
      rb(0, 0.09, 0, L, h - 0.135, diep, 0.006, M[1]);
      if (lat) {
        k(lat === 2 ? HOUTD[0] : HOUTL[0], 0.45);
        b.part = 18;
        for (let i = 0, n = Math.round(L / 0.062); i < n; i++)
          b.at(-L / 2 + ((i + 0.5) * L) / n, 0.09 + (h - 0.135) / 2, zf + 0.01).box(0.036, h - 0.14, 0.022);
        b.part = 0;
      } else {
        k(
          M[0].map(q => q * 0.6),
          0.4
        );
        bx(0, 0.09 + (h - 0.135) * 0.06, zf + 0.001, L - 0.06, 0.012, 0.004);
      }
      k(top ? top[0] : M[0][0] > 0.5 ? [0.2, 0.2, 0.205] : [0.6, 0.59, 0.57], 0.16);
      rb(0, h - 0.045, 0.01, L + 0.05, 0.045, diep + 0.1, 0.01, top ? top[1] : 0);
      LED(0, h - 0.056, zf + 0.035, L - 0.06, 0.9);
      if (logo && S.logo) {
        const [w, hh] = lgM(L * 0.55, 0.3);
        if (lat || kl) {
          k(kl ? kl : [0.02, 0.02, 0.022], 0.4);
          if (lat) rb(0, 0.56 - hh / 2 - 0.05, zf + 0.026, w + 0.12, hh + 0.1, 0.012, 0.004);
        }
        pl(0, 0.56, zf + (lat ? 0.036 : 0.004), w, hh, plek(S.logo), 19);
      }
      k([0.03, 0.03, 0.035], 0.3);
      op(L * 0.24, -0.02, PI, () => {
        rb(0, h, 0, 0.19, 0.014, 0.16, 0.005);
        cy(0, h, -0.02, 0.018, 0.022, 0.14, 10);
        b.at(0, h + 0.235, 0.01, -0.16).rbox(0.34, 0.235, 0.022, 0.008, 1);
        pl(0, h + 0.235, 0.024, 0.315, 0.205, DRK('scherm', 3), 22, 0.16, 0, [0.8, 1, 1]);
      });
      k([0.03, 0.03, 0.034], 0.35);
      b.at(-L * 0.02, h + 0.035, zf - 0.1, 0.5).rbox(0.082, 0.175, 0.024, 0.008, 1);
      pl(-L * 0.02, h + 0.062, zf - 0.092, 0.062, 0.05, [0.52, 0.74, 0.54, 0.75], 22, 1.07 - 0.5 + 0.5, 0, [0.6, 1, 1]);
      for (let q = 0; q < 12; q++) {
        k([0.45, 0.46, 0.48], 0.4);
        b.at(
          -L * 0.02 + ((q % 3) - 1) * 0.02,
          h + 0.034 - ((q / 3) | 0) * 0.009,
          zf - 0.072 + ((q / 3) | 0) * 0.016,
          0.5
        ).box(0.013, 0.006, 0.009);
      }
      if (spul) spul(h);
      else {
        k([0.8, 0.79, 0.76], 0.7);
        for (let q = 0; q < 5; q++)
          b.at(-L * 0.36 + j(0.01), h + 0.006 + q * 0.006, -0.08, 0, j(0.2)).box(0.21, 0.005, 0.29);
        k([0.75, 0.74, 0.72], 0.3);
        rb(-L * 0.36, h, 0.14, 0.16, 0.02, 0.11, 0.006);
        for (let q = 0; q < 5; q++) {
          k(kies(FELD.fel), 0.4);
          b.at(-L * 0.36 + j(0.06), h + 0.035, 0.14 + j(0.03), j(0.5), j(2), j(0.5)).box(0.05, 0.016, 0.025);
        }
      }
      bots(0, 0, L, diep + 0.06, h);
      if (mens) mens_(L * 0.1, -zf - 0.34);
      K.till = { x: 0, z: zf + 0.62 };
    },
    mens_ = (x, z, f = 0, o) => mens(x, z, f, { rol: 'werk', ...o });
  // ---- zitten
  const stoel = (x, z, f, t = 0, kl = null) =>
      op(x, z, f, () => {
        if (t === 3) {
          mk(HOUTL);
          rb(0, 0.72, 0, 0.34, 0.035, 0.34, 0.01, 11);
          k([0.025, 0.025, 0.028], 0.4, 0.3);
          for (const [a, q] of [
            [1, 1],
            [1, -1],
            [-1, 1],
            [-1, -1],
          ])
            b.bar(a * 0.13, 0.72, q * 0.13, a * 0.19, 0, q * 0.19, 0.01, 6);
          for (const q of [-1, 1]) {
            b.bar(-0.17, 0.24, q * 0.17, 0.17, 0.24, q * 0.17, 0.007, 5);
            b.bar(q * 0.17, 0.24, -0.17, q * 0.17, 0.24, 0.17, 0.007, 5);
          }
        } else if (t === 2) {
          k(kl || [0.7, 0.69, 0.67], 0.35);
          b.at();
          b.grid(
            Array.from({ length: 9 }, (_, i) => {
              const u = i / 8,
                y = u < 0.5 ? 0.45 - 0.02 * Math.sin(u * 2 * PI) : 0.45 + (u - 0.5) * 0.72,
                Z = u < 0.5 ? 0.21 - u * 0.74 : -0.16 - (u - 0.5) * 0.14;
              return Array.from({ length: 7 }, (_, q) => {
                const v = q / 6 - 0.5;
                return [
                  v * (0.44 - 0.06 * Math.abs(u - 0.5)),
                  y + v * v * (u < 0.5 ? 0.1 : 0),
                  Z + (u >= 0.5 ? v * v * 0.3 : 0),
                ];
              });
            })
          );
          k([0.42, 0.31, 0.2], 0.45);
          for (const [a, q] of [
            [1, 1],
            [1, -1],
            [-1, 1],
            [-1, -1],
          ])
            b.bar(a * 0.12, 0.44, q * 0.11 - 0.02, a * 0.2, 0, q * 0.19 - 0.02, 0.012, 6);
        } else {
          const M = t === 1 ? ZWART : HOUTL;
          mk(M);
          rb(0, 0.438, 0, 0.42, 0.032, 0.42, 0.01, M[1]);
          b.part = M[1];
          b.at(0, 0.74, -0.215, -0.12).rbox(0.4, 0.22, 0.022, 0.008, 1);
          b.part = 0;
          k([0.028, 0.028, 0.03], 0.4, 0.3);
          for (const e of [-1, 1]) {
            b.bar(e * 0.18, 0.44, 0.18, e * 0.205, 0, 0.2, 0.011, 6);
            b.bar(e * 0.18, 0.44, -0.18, e * 0.205, 0, -0.205, 0.011, 6);
            b.bar(e * 0.18, 0.44, -0.19, e * 0.18, 0.86, -0.24, 0.01, 6);
          }
        }
      }),
    kop_ = (x, y, z, kl = [0.8, 0.79, 0.76]) => {
      k(kl, 0.14);
      cy(x, y, z, 0.075, 0.05, 0.01, 18);
      cy(x, y + 0.01, z, 0.04, 0.028, 0.062, 14, 0, true);
      k([0.085, 0.04, 0.018], 0.2);
      cy(x, y + 0.056, z, 0.037, 0.037, 0.003, 14);
      k(kl, 0.14);
      b.at(x + 0.045, y + 0.04, z).tor(0.017, 0.0048, 5, 10);
    };
  /** cafetafeltje met stoelen; zit = kans op iemand */
  const tafeltje = (x, z, { t = 0, n = 2, zit = 0.5, h = 0.75, kl = null, vol = 1, vk4 = 0 } = {}) => {
    op(x, z, 0, () => {
      mk(t === 1 ? ZWART : HOUTL);
      vk4 ? rb(0, h - 0.035, 0, 0.72, 0.035, 0.72, 0.01, 11) : cy(0, h - 0.035, 0, 0.4, 0.4, 0.035, 30, 11);
      k([0.026, 0.026, 0.03], 0.4, 0.4);
      cy(0, 0, 0, 0.03, 0.03, h - 0.03, 10);
      cy(0, 0, 0, 0.23, 0.25, 0.02, 22);
      if (vol) {
        kop_(0.17, h, 0.1);
        if (r() < 0.6) kop_(-0.16, h, -0.1);
        if (r() < 0.5) {
          waar(kies(['croissant', 'wafel', 'punt', 'tulband']), -0.12, h + 0.004, 0.14, r() * 6, { s: 0.8 });
        }
        k([0.75, 0.74, 0.72], 0.5);
        bx(0.02, h, -0.02, 0.055, 0.09, 0.035);
        waar(kies(['pot_glad', 'pot_geel', 'pot_turk', 'kom_wit']), 0, h, -0.17, 0, { s: 0.6 });
        waar('plant', 0, h + 0.05, -0.17, r() * 6, { s: 0.32, sy: 1.5 });
      }
      bots(0, 0, 0.5, 0.5, h);
    });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * PI + HP,
        X = x + Math.sin(a) * 0.66,
        Z = z + Math.cos(a) * 0.66;
      stoel(X, Z, a + PI, t, kl);
      if (r() < zit) mens(X + Math.sin(a) * 0.06, Z + Math.cos(a) * 0.06, a + PI, { pose: 3 });
    }
  };
  const kuip = (x, z, f, kl) =>
      op(x, z, f, () => {
        k(kl, 0.92);
        b.part = 10;
        b.at(0, 0.4, 0.02).rbox(0.56, 0.16, 0.58, 0.065, 2);
        b.at(0, 0.62, -0.255, -0.1).rbox(0.6, 0.48, 0.13, 0.06, 2);
        for (const e of [-1, 1]) b.at(e * 0.285, 0.52, -0.02).rbox(0.085, 0.22, 0.52, 0.04, 2);
        b.part = 0;
        k([0.34, 0.23, 0.14], 0.45);
        for (const [u, v] of [
          [0.22, 0.24],
          [-0.22, 0.24],
          [0.22, -0.22],
          [-0.22, -0.22],
        ])
          b.bar(u, 0.34, v, u * 1.12, 0, v * 1.18, 0.014, 7);
        bots(0, 0, 0.66, 0.62, 0.8);
      }),
    bank = (x, z, f, L = 1.2, kl = ac) =>
      op(x, z, f, () => {
        k(kl, 0.92);
        b.part = 10;
        for (let i = 0, n = Math.max(1, Math.round(L / 0.6)); i < n; i++)
          b.at(-L / 2 + ((i + 0.5) * L) / n, 0.4, 0).rbox(L / n - 0.012, 0.13, 0.46, 0.045, 2);
        b.part = 0;
        mk(HOUTL);
        rb(0, 0.3, 0, L, 0.04, 0.44, 0.008, 11);
        k([0.025, 0.025, 0.028], 0.4, 0.3);
        for (const e of [-1, 1])
          for (const q of [-1, 1]) b.bar(e * (L / 2 - 0.08), 0.31, q * 0.16, e * (L / 2 - 0.05), 0, q * 0.19, 0.012, 6);
        bots(0, 0, L, 0.46, 0.48);
      });
  /** hanglamp: 0 zwarte kap, 1 bol van glas, 2 gevlochten, 3 kleur */ const hlamp = (
    x,
    z,
    y = 2.1,
    t = 0,
    kl = ac
  ) => {
    k([0.02, 0.02, 0.022], 0.5);
    b.bar(x, y + 0.1, z, x, H, z, 0.0035, 4);
    if (t === 1) {
      k([1, 0.82, 0.52]);
      b.part = 7;
      b.at(x, y, z).sph(0.085, 14, 10);
      b.part = 0;
      GOUD();
      cy(x, y + 0.075, z, 0.02, 0.035, 0.05, 10);
    } else {
      t === 2 ? k([0.42, 0.28, 0.14], 0.9) : k(t === 3 ? kl : [0.018, 0.018, 0.02], 0.35);
      b.part = t === 2 ? 10 : 0;
      b.at(x, y, z).add(
        draai(
          t === 2
            ? [
                [0.23, -0.1],
                [0.25, 0],
                [0.2, 0.1],
                [0.06, 0.16],
              ]
            : [
                [0.23, -0.08],
                [0.21, -0.03],
                [0.15, 0.05],
                [0.06, 0.1],
                [0.03, 0.15],
              ],
          24
        )
      );
      b.part = 0;
      k([1, 0.86, 0.6]);
      b.part = 7;
      b.at(x, y - 0.02, z).sph(0.055, 12, 8);
      b.part = 0;
    }
  };
  return { kast, eiland, tafel, fles, kassa, mens_, stoel, kop_, tafeltje, kuip, bank, hlamp };
}
