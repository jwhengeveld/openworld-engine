// Vitrines, koelbalies, schalen, menuborden, molens en koelkasten.
import * as T from 'three';
import { hash2 } from '../../kern/core.js';
import { plek } from '../../bouw/logo.js';
import { DR, DRK } from './drukwerk.js';
import { HP, vorm } from './vormen.js';

/** glazen kasten en wat er op en achter een balie staat */
export function vitrines(kamer) {
  const {
    S,
    F,
    b,
    r,
    kies,
    bakK,
    op,
    k,
    bx,
    rb,
    cy,
    bots,
    pl,
    glas,
    glasDak,
    lgM,
    bd,
    gloed,
    leg,
    vulPak,
    MB,
    mk,
    HOUTD,
    ZWART,
    CHROOM,
    STAAL,
    GOUD,
    LED,
    fles,
    stand,
  } = kamer;
  // ---- glazen vitrine en koelbalie
  const vitrine = (L, d, { h0 = 0.72, h1 = 1.06, m = MB, bodem = [0.55, 0.52, 0.47], bot = 1 } = {}, vul) => {
    const p = mk(m);
    k([0.018, 0.018, 0.02], 0.5);
    bx(0, 0, 0, L - 0.08, 0.07, d - 0.08);
    mk(m);
    rb(0, 0.07, 0, L, h0 - 0.09, d, 0.006, p);
    k(bodem, 0.9);
    bx(0, h0 - 0.02, 0, L - 0.03, 0.02, d - 0.03, 10);
    const hm = (h0 + h1) / 2,
      hh = h1 - h0;
    glas(0, hm, d / 2 - 0.004, L - 0.01, hh);
    glas(0, hm, -d / 2 + 0.004, L - 0.01, hh);
    for (const e of [-1, 1]) glas(e * (L / 2 - 0.004), hm, 0, d - 0.01, hh, 0, 0, HP);
    glasDak(0, h1, 0, L, d);
    GOUD();
    k(m === ZWART ? [0.72, 0.55, 0.25] : [0.7, 0.71, 0.72], 0.22, 0.95);
    for (const e of [-1, 1]) for (const q of [-1, 1]) bx(e * (L / 2 - 0.005), h0, q * (d / 2 - 0.005), 0.01, hh, 0.01);
    for (const q of [-1, 1]) bx(0, h1 - 0.008, q * (d / 2 - 0.005), L, 0.01, 0.01);
    LED(0, h1 - 0.017, d / 2 - 0.02, L - 0.04, 0.9);
    vul && vul(h0 + 0.002, L - 0.08, d - 0.08);
    if (bot) bots(0, 0, L, d, h1);
  };
  const schaal = (x, y, z, w, d, kl = [0.7, 0.7, 0.69]) => {
      k(kl, 0.3, 0);
      rb(x, y, z, w, 0.012, d, 0.005);
      for (const e of [-1, 1]) {
        bx(x + e * (w / 2 - 0.004), y + 0.008, z, 0.008, 0.016, d);
        bx(x, y + 0.008, z + e * (d / 2 - 0.004), w, 0.016, 0.008);
      }
    },
    prijsje = (x, y, z, i = (r() * 8) | 0, h = 0.035) => {
      pl(x, y + h / 2 + 0.012, z, h * 2, h, DRK('prijs', i), 21, 0.18);
    };
  const koelbalie = (L, { kl = [0.74, 0.74, 0.73], p0 = 0, logo = 1, lat = 0, top = null, h1 = 1.3 } = {}, vul) => {
    k([0.018, 0.018, 0.02], 0.5);
    bx(0, 0, -0.02, L - 0.06, 0.1, 0.74);
    k(kl, 0.35);
    rb(0, 0.1, 0, L, 0.67, 0.86, 0.01, p0);
    if (lat) {
      k(HOUTD[0], 0.45);
      b.part = 18;
      for (let i = 0, n = Math.round(L / 0.062); i < n; i++)
        b.at(-L / 2 + ((i + 0.5) * L) / n, 0.43, 0.44).box(0.036, 0.62, 0.022);
      b.part = 0;
    }
    if (logo && S.logo) {
      const [w, h] = lgM(L * 0.4, 0.32);
      if (lat) {
        k(bakK, 0.4);
        rb(0, 0.43 - h / 2 - 0.06, 0.452, w + 0.16, h + 0.12, 0.012, 0.004);
      }
      pl(0, 0.43, lat ? 0.466 : 0.434, w, h, plek(S.logo), 19);
    }
    STAAL();
    bx(0, 0.765, 0.02, L - 0.03, 0.012, 0.8);
    k([0.7, 0.7, 0.69], 0.4);
    for (const e of [-1, 1]) rb(e * (L / 2 - 0.014), 0.77, 0.0, 0.028, h1 - 0.77, 0.84, 0.006);
    bx(0, 0.77, -0.4, L - 0.05, 0.16, 0.02);
    const zt = 0.02;
    glas(0, (0.8 + h1) / 2 + 0.01, 0.33, L - 0.06, 0.57, 0, 0.42);
    CHROOM();
    bx(0, 0.775, 0.438, L - 0.03, 0.016, 0.012);
    if (top) k(top[0], 0.4);
    else k([0.62, 0.63, 0.64], 0.3, 0.85);
    rb(0, h1, -0.1, L, 0.03, 0.48, 0.008, top ? top[1] : 0);
    LED(0, h1 - 0.01, 0.11, L - 0.07, 1.1, [1, 0.95, 0.86]);
    glas(0, 1.06, -0.02, L - 0.08, 0.56, 0, HP);
    vul && vul(0.78, L - 0.1);
    bots(0, 0, L, 0.9, h1);
  };
  /** bergje bolvormige dingen in een bak: snoep, bonbons, gehakt */
  const berg = (x, y, z, w, d, h, kl, part = 0, ru = 0.3, pr = 0) => {
    k(kl, ru, pr);
    b.part = part;
    b.at(x, y, z);
    const n = 8;
    b.grid(
      Array.from({ length: n + 1 }, (_, i) =>
        Array.from({ length: n + 1 }, (_, q) => {
          const u = i / n - 0.5,
            v = q / n - 0.5,
            e = Math.max(Math.abs(u), Math.abs(v));
          return [v * w, h * (1 - (2 * e) ** 3) * (0.9 + 0.2 * hash2(i * 7 + stand(), q)), u * d];
        })
      )
    );
    b.part = 0;
    b.at();
  };
  const bril = (
    x,
    y,
    z,
    f = 0,
    kl = kies([
      [0.02, 0.02, 0.022],
      [0.25, 0.1, 0.04],
      [0.45, 0.02, 0.05],
      [0.05, 0.08, 0.25],
      [0.6, 0.58, 0.5],
      [0.1, 0.22, 0.16],
    ]),
    zon = 0
  ) =>
    leg(
      vorm('bril', b => {
        b.part = 200;
        b.col([1, 1, 1]);
        for (const e of [-1, 1]) {
          b.at(e * 0.034, 0, 0).add(new T.TorusGeometry(0.025, 0.0034, 5, F ? 16 : 9));
          b.bar(e * 0.06, 0.008, 0, e * 0.066, 0.006, -0.13, 0.0024, 4);
        }
        b.bar(-0.01, 0.006, 0, 0.01, 0.006, 0, 0.003, 4);
        b.part = 0;
        b.col([0.42, 0.46, 0.48]).mat(0.05, 0.3);
        for (const e of [-1, 1]) b.at(e * 0.034, 0, -0.001, HP).cyl(0.0235, 0.0235, 0.0012, 12);
        b.at();
      }),
      x,
      y,
      z,
      f,
      1.06,
      kl,
      0.22
    );
  /** bak met een schuin glazen menubord achter de balie */
  const menu = (x, y, z, i, w = 1.5, n = 1) => {
    for (let q = 0; q < n; q++) {
      const X = x + (q - (n - 1) / 2) * (w + 0.04),
        h = (w * 9) / 16;
      k([0.02, 0.02, 0.022], 0.35);
      rb(X, y, z + 0.02, w + 0.03, h + 0.03, 0.045, 0.008);
      pl(X, y + 0.015 + h / 2, z + 0.044, w, h, DRK('menu', i + q * 0), 22, 0, 0, [0.82, 1, 1]);
    }
  };
  /** kaartenmolen */ const molen = (x, z, naam = 'kaart', h = 1.75) =>
    op(x, z, r(), () => {
      k([0.035, 0.035, 0.04], 0.4, 0.3);
      cy(0, 0, 0, 0.22, 0.25, 0.05, 20);
      cy(0, 0.05, 0, 0.016, 0.016, h - 0.05, 8);
      for (let e = 0; e < 4; e++)
        op(0, 0, e * HP + 0.2, () => {
          for (let q = 0; q < 7; q++)
            for (const c of [-1, 1]) {
              const uv = DRK(naam, (r() * 20) | 0);
              pl(c * 0.062, 0.3 + q * 0.205, 0.15, 0.108, 0.15, uv, 21, 0.16);
              k([0.55, 0.56, 0.57], 0.3, 0.8);
              bx(c * 0.062, 0.215 + q * 0.205, 0.165, 0.112, 0.022, 0.003);
            }
        });
      bots(0, 0, 0.42, 0.42, h);
    });

  const koelkast = (w, u) => {
    /* koelkast met glazen deuren */ k([0.05, 0.05, 0.055], 0.4, 0.4);
    bx(0, 0, 0.35, w, 0.16, 0.7);
    for (const e of [-1, 1]) bx(e * (w / 2 - 0.02), 0.16, 0.35, 0.04, 2.0, 0.7);
    bx(0, 2.16, 0.35, w, 0.26, 0.7);
    gloed(-w / 2 + 0.04, w / 2 - 0.04, 0.16, 2.16, 0.03, [0.8, 0.84, 0.86], 0.3, 0.42, 0.4);
    for (let q = 0; q < 5; q++) {
      const y = 0.2 + q * 0.39;
      k([0.7, 0.72, 0.73], 0.3, 0.3);
      bx(0, y - 0.018, 0.32, w - 0.08, 0.015, 0.56);
      op(0, 0.06, 0, () =>
        (u % 2
          ? vulPak(0, 6, 0.97)
          : (Y, h, l, d) => {
              let x = -l / 2 + 0.05;
              while (x < l / 2 - 0.05) {
                const t = kies([
                    [0.7, 0.72, 0.74],
                    [0.72, 0.6, 0.2],
                    [0.6, 0.16, 0.18],
                    [0.24, 0.42, 0.2],
                    [0.03, 0.03, 0.035],
                    [0.55, 0.3, 0.06],
                  ]),
                  uv = DR.geur[(r() * 16) | 0];
                for (let c = 0; c < 4 && x < l / 2 - 0.04; c++, x += 0.078)
                  fles(x, Y, d - 0.05, 5, Math.min(0.25, h * 0.92), t, uv, 0, 0.05);
              }
            })(y, 0.36, w - 0.12, 0.54)
      );
    }
    for (let e = 0, m = Math.round(w / 0.62); e < m; e++) {
      const x = -w / 2 + ((e + 0.5) * w) / m;
      glas(x, 1.16, 0.715, w / m - 0.03, 1.96);
      CHROOM();
      b.bar(x + (w / m) * 0.38, 0.9, 0.745, x + (w / m) * 0.38, 1.5, 0.745, 0.01, 6);
      k([0.03, 0.03, 0.034], 0.4);
      for (const q of [-1, 1]) bx(x + q * (w / m / 2 - 0.012), 0.18, 0.712, 0.022, 1.96, 0.02);
    }
    bd(['ZUIVEL', 'DRANK'][u % 2], 0, 2.29, 0.702, 0.62, 22);
    bots(0, 0.36, w, 0.74, 2.2);
  };
  return { vitrine, schaal, prijsje, koelbalie, berg, bril, menu, molen, koelkast };
}
