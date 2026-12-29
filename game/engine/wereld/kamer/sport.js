// Inrichtingen: sportschool en fietsenzaak.
import { DRK } from './drukwerk.js';
import { PI, HP, FELD } from './vormen.js';

/** sportschool */
export function* gym(kamer) {
  const {
    W,
    D,
    b,
    r,
    j,
    ac,
    af,
    op,
    k,
    rb,
    bots,
    mens,
    pl,
    CHROOM,
    kassa,
    spiegel,
    strook,
    achterdeur,
    klanten,
    logoWand,
  } = kamer;
  const loop = (x, z, f, l = r() < 0.4) =>
    op(x, z, f, () => {
      k([0.03, 0.03, 0.034], 0.5);
      rb(0, 0.06, 0, 0.78, 0.12, 1.75, 0.03);
      k([0.015, 0.015, 0.017], 0.8);
      rb(0, 0.175, -0.02, 0.52, 0.012, 1.55, 0.004);
      k([0.45, 0.46, 0.48], 0.3, 0.7);
      for (const e of [-1, 1]) {
        b.bar(e * 0.34, 0.14, 0.72, e * 0.34, 1.22, 0.86, 0.03, 8);
        b.bar(e * 0.34, 0.98, 0.8, e * 0.34, 0.94, 0.3, 0.022, 8);
      }
      k([0.03, 0.03, 0.034], 0.4);
      b.at(0, 1.28, 0.84, 0.45).rbox(0.76, 0.34, 0.06, 0.02, 1);
      op(0, 0, PI, () => pl(0, 1.3, -0.8, 0.42, 0.25, DRK('scherm', 0), 22, 0.45, 0, [1, 1, 1]));
      bots(0, 0, 0.8, 1.8, 1.2);
      if (l) mens(0, -0.05, 0, { y: 0.185 });
    });
  const n = Math.floor((W - 1.4) / 1.05);
  for (let i = 0; i < n; i++) {
    loop((i - (n - 1) / 2) * 1.05, 1.9 + 0.2, PI);
    if (af()) yield;
  }
  yield* strook('R', 4.2, D - 0.4, 1.4, (w, i) => {
    spiegel(0, 0.35, 0.015, w - 0.06, 2.1, [0.05, 0.05, 0.055]);
    if (i % 2 === 0) {
      k([0.05, 0.05, 0.055], 0.5, 0.3);
      for (const y of [0.35, 0.75]) b.at(0, y, 0.42, 0.3).box(w - 0.1, 0.03, 0.28);
      for (let q = 0; q < 2; q++)
        for (let u = 0; u < 5; u++) {
          const x = -w / 2 + 0.2 + (u * (w - 0.4)) / 4,
            y = 0.42 + q * 0.4;
          k([0.02, 0.02, 0.022], 0.6);
          for (const e of [-1, 1]) b.at(x, y, 0.42 + e * 0.1, HP).cyl(0.065, 0.065, 0.09, 6);
          CHROOM();
          b.bar(x, y, 0.34, x, y, 0.5, 0.014, 7);
        }
      bots(0, 0.42, w, 0.5, 1);
    }
  });
  yield* strook('L', 4.2, D - 0.4, 1.9, (w, i) => {
    /* bank met halter */ k([0.05, 0.05, 0.055], 0.4, 0.4);
    for (const e of [-1, 1]) b.bar(e * 0.45, 0, 0.5, e * 0.45, 1.35, 0.5, 0.035, 8);
    b.at(0, 0.42, 1.15).rbox(0.3, 0.08, 1.25, 0.03, 2);
    for (const z of [0.7, 1.6]) b.bar(0, 0, z, 0, 0.4, z, 0.03, 8);
    CHROOM();
    b.bar(-0.85, 1.18, 0.56, 0.85, 1.18, 0.56, 0.014, 8);
    k([0.02, 0.02, 0.022], 0.6);
    for (const e of [-1, 1])
      for (const q of [0, 0.05, 0.1]) b.at(e * (0.66 + q), 1.18, 0.56, 0, 0, HP).cyl(0.2 - q, 0.2 - q, 0.045, 26);
    bots(0, 1.0, 0.6, 1.5, 0.6);
  });
  op(0, D - 0.02, PI, () => logoWand(Math.min(W - 1.8, 5), 0, 3.0, 12, [1, 1, 1]));
  op(0, D - 1.6, PI, () => kassa(2.2, { kl: ac }));
  achterdeur(1);
  for (let i = 0; i < 3; i++) {
    k(FELD.fel[i + 1], 0.8);
    b.part = 10;
    b.at(-1 + i * 1.0, 0.008, D * 0.62, 0, j(0.1)).box(0.6, 0.012, 1.6);
    b.part = 0;
    k(FELD.fel[(i + 3) % 6], 0.4);
    b.at(-0.5 + i * 1.0, 0.3, D * 0.62 + 0.9).sph(0.3, 24, 16);
  }
  klanten([0.9, D * 0.55, 2], [-1.6, D * 0.5, -HP]);
}

/** fietsenzaak */
export function* fietsen(kamer) {
  const { W, da, D, b, kies, af, op, k, bots, vulPak, vulWaar, HOUTL, kast, kassa, strook, klanten, logoWand } = kamer;
  const fiets = (x, z, f, kl) =>
    op(x, z, f, () => {
      for (const e of [-1, 1]) {
        k([0.02, 0.02, 0.022], 0.8);
        b.at(e * 0.54, 0.34, 0).tor(0.325, 0.018, 6, 34);
        k([0.6, 0.61, 0.62], 0.25, 0.85);
        b.at(e * 0.54, 0.34, 0).tor(0.3, 0.009, 5, 34);
        for (let q = 0; q < 12; q++)
          b.bar(
            e * 0.54,
            0.34,
            0,
            e * 0.54 + Math.cos(q * 0.5236) * 0.3,
            0.34 + Math.sin(q * 0.5236) * 0.3,
            0,
            0.0015,
            3
          );
      }
      k(kl, 0.25, 0.2);
      const B = (a, c, d, e, R = 0.015) => b.bar(a, c, 0, d, e, 0, R, 8);
      B(-0.12, 0.28, -0.22, 0.8, 0.016);
      B(-0.12, 0.28, 0.36, 0.72, 0.018);
      B(-0.2, 0.68, 0.34, 0.82, 0.017);
      B(-0.12, 0.28, -0.54, 0.34, 0.011);
      B(-0.21, 0.74, -0.54, 0.34, 0.009);
      B(0.32, 0.92, 0.54, 0.34, 0.014);
      k([0.55, 0.56, 0.57], 0.25, 0.85);
      B(0.32, 0.92, 0.3, 1.02, 0.013);
      b.bar(0.3, 1.02, -0.29, 0.3, 1.02, 0.29, 0.011, 7);
      B(-0.22, 0.8, -0.24, 0.93, 0.013);
      k([0.1, 0.05, 0.025], 0.5);
      b.at(-0.25, 0.95, 0).rbox(0.26, 0.06, 0.16, 0.028, 2);
      for (const e of [-1, 1]) b.bar(0.3, 1.02, e * 0.2, 0.24, 1.02, e * 0.3, 0.016, 7);
      k([0.05, 0.05, 0.055], 0.4);
      b.at(-0.12, 0.28, 0.03, HP).cyl(0.085, 0.085, 0.01, 20);
      b.bar(-0.12, 0.28, 0.05, -0.05, 0.14, 0.06, 0.008, 5);
    });
  const wd = (w, i) =>
    kast(
      w,
      { h: 2.3, n: 5, d: 0.36 },
      i % 2 ? vulPak(24, 30, 0.9) : vulWaar(['rugzak', 'mand', 'mand_vak', 'doos_rood', 'klok'])
    );
  for (let i = 0, n = Math.floor((W - 1) / 0.72); i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.72;
    if (Math.abs(x - da) < 0.9) continue;
    fiets(x, 1.15, -HP + 0.25, kies(FELD.fel.concat(FELD.heer)));
    bots(x, 1.15, 0.4, 1.6, 1);
    if (af()) yield;
  }
  yield* strook('L', 2.6, D - 0.3, 0.75, (w, i) => {
    fiets(0, 0.95, HP - 0.2, kies(FELD.fel.concat(FELD.heer)));
    bots(0, 0.95, 0.4, 1.6, 1);
  });
  yield* strook('R', 2.4, D - 0.3, 1.2, wd);
  op(0, D - 0.02, PI, () => logoWand(Math.min(W - 1.8, 3.4), 0, 3.0, 18, HOUTL[0]));
  op(0.2, D - 1.5, PI, () => kassa(2, { lat: 1 }));
  klanten([0.8, 2.6, -HP]);
}
