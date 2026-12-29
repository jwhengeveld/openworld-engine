// Huisraad voor woningen: bank, televisie, keukenblok, trap, eettafel en de rest. Elk stuk staat met de rug op z = 0 en kijkt naar +z.
import { PI, HP, KEUKEN, HUIS, KNUF, SPEEL } from './vormen.js';
import { DR } from './drukwerk.js';

/** meubels voor een woning; kamer = het gereedschap uit gereedschap.js met de losse spullen erbij */
export function huisraad(kamer) {
  const {
    b,
    K,
    r,
    j,
    kies,
    op,
    k,
    bx,
    rb,
    cy,
    bots,
    waar,
    HOUTL,
    HOUTD,
    WIT,
    CHROOM,
    STAAL,
    mk,
    stoel,
    kop_,
    kussen,
    plantje,
    tv_,
    pl,
    groep,
    licht,
  } = kamer;
  const poten = (w, d, h, u = 0.05) => {
    for (const x of [-1, 1]) for (const z of [0, 1]) bx(x * (w / 2 - u), 0, z ? d - u : u, 0.045, h, 0.045);
  };
  /** bank met rugleuning en armen; geeft de zitplekken terug */
  const zitbank = (w, kl, oud = 0) => {
    k(kl, 0.94);
    b.part = 10;
    b.rm = [0.94, oud ? 5 / 16 : 0, 1];
    b.at(0, 0.25, 0.46).rbox(w, 0.26, 0.84, 0.05, 2);
    b.at(0, 0.56, 0.14, -0.08).rbox(w, 0.58, 0.22, 0.08, 2);
    for (const e of [-1, 1]) b.at(e * (w / 2 - 0.09), 0.42, 0.46).rbox(0.18, 0.38, 0.86, 0.06, 2);
    const n = w > 1.7 ? 3 : w > 1.1 ? 2 : 1,
      m = (w - 0.38) / n;
    for (let i = 0; i < n; i++) b.at(-w / 2 + 0.19 + (i + 0.5) * m, 0.415, 0.52).rbox(m - 0.015, 0.13, 0.66, 0.045, 2);
    b.part = 0;
    k([0.03, 0.03, 0.03], 0.5);
    poten(w - 0.1, 0.84, 0.12, 0.08);
    bots(0, 0.45, w, 0.9, 0.8);
    return groep_(n, i => ({ x: -w / 2 + 0.19 + (i + 0.5) * m, z: 0.5, y: 0.03 }));
  };
  const groep_ = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const tvkast = (w, i, oud = 0) => {
    mk(oud ? HOUTD : r() < 0.5 ? WIT : HOUTL);
    const p = oud ? 11 : 0;
    rb(0, 0.08, 0.2, w, 0.38, 0.4, 0.008, p);
    k([0.05, 0.05, 0.05], 0.6);
    for (const e of [-0.25, 0.25]) bx(e * w, 0.26, 0.402, 0.12, 0.012, 0.01);
    poten(w, 0.4, 0.08);
    if (oud) {
      // een dikke televisie van vroeger
      k([0.05, 0.045, 0.04], 0.35);
      rb(0, 0.46, 0.2, 0.72, 0.54, 0.38, 0.03);
      tv_(-0.05, 0.52, 0.365, 0.56, i);
    } else {
      k([0.02, 0.02, 0.022], 0.3);
      bx(0, 0.46, 0.2, 0.34, 0.02, 0.18);
      bx(0, 0.47, 0.18, 0.06, 0.08, 0.04);
      tv_(0, 0.54, 0.17, Math.min(1.25, w * 0.85), i);
    }
    bots(0, 0.2, w, 0.42, 1);
  };
  const salontafel = (w, d, rommel) => {
    mk(HOUTL);
    rb(0, 0.36, 0, w, 0.04, d, 0.01, 11);
    b.part = 0;
    k([0.03, 0.03, 0.032], 0.4, 0.3);
    for (const x of [-1, 1]) for (const z of [-1, 1]) bx(x * (w / 2 - 0.06), 0, z * (d / 2 - 0.06), 0.035, 0.36, 0.035);
    kop_(-w * 0.25, 0.4, 0.05);
    k([0.03, 0.03, 0.034], 0.5);
    b.at(w * 0.2, 0.412, 0.02, 0, 0.5).box(0.05, 0.02, 0.17);
    if (rommel)
      groep(4 + ((r() * 4) | 0), () => {
        const t = r();
        if (t < 0.4) kop_(j(w * 0.4), 0.4, j(d * 0.3));
        else {
          k(
            kies([
              [0.6, 0.1, 0.06],
              [0.7, 0.6, 0.1],
              [0.1, 0.25, 0.5],
            ]),
            0.5
          );
          b.at(j(w * 0.4), 0.41, j(d * 0.3), 0, r() * 3).box(0.2, 0.012, 0.27);
        }
      });
    else plantje(w * 0.05, 0.4, -d * 0.1, 0.6);
    bots(0, 0, w, d, 0.4);
  };
  /** eettafel met stoelen; geeft de zitplekken terug */
  const eettafel = (w, d, n, t = 0) => {
    mk(HOUTL);
    rb(0, 0.71, 0, w, 0.04, d, 0.01, 11);
    for (const x of [-1, 1])
      for (const z of [-1, 1]) bx(x * (w / 2 - 0.07), 0, z * (d / 2 - 0.07), 0.06, 0.71, 0.06, 11);
    const P = [],
      m = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const e = i < m ? 1 : -1,
        x = -w / 2 + ((i % m) + 0.5) * (w / m),
        z = e * (d / 2 + 0.16);
      stoel(x, z, e > 0 ? PI : 0, t);
      P.push({ x, z: z + e * 0.02, y: 0.02, f: e > 0 ? PI : 0 });
    }
    waar(kies(licht(['kom_wit', 'kom_geel', 'mand'])), 0, 0.75, 0, r() * 6, { s: 0.9 });
    kop_(w * 0.28, 0.75, d * 0.2);
    kop_(-w * 0.3, 0.75, -d * 0.2);
    bots(0, 0, w, d + 0.62, 0.75);
    return P;
  };
  /** keukenblok van w meter met gootsteen, kookplaat en bovenkastjes */
  const keukenblok = (w, kl, vies = 0, boven = 1) => {
    k([0.05, 0.05, 0.052], 0.6);
    bx(0, 0, 0.27, w, 0.1, 0.5);
    k(kl, 0.4);
    bx(0, 0.1, 0.29, w, 0.76, 0.56);
    k([0.12, 0.12, 0.125], 0.3);
    rb(0, 0.86, 0.305, w + 0.01, 0.04, 0.62, 0.006);
    const n = Math.max(2, Math.round(w / 0.6));
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / n;
      k(
        kl.map(q => q * 0.55),
        0.6
      );
      bx(x + w / n / 2, 0.1, 0.571, 0.006, 0.76, 0.003);
      STAAL();
      bx(x, 0.76, 0.582, 0.16, 0.012, 0.014);
    }
    // spoelbak en kraan
    const xs = -w * 0.22;
    STAAL();
    bx(xs, 0.9, 0.31, 0.48, 0.006, 0.4);
    k([0.16, 0.165, 0.17], 0.3, 0.8);
    bx(xs, 0.902, 0.31, 0.4, 0.006, 0.32);
    CHROOM();
    b.bar(xs, 0.9, 0.08, xs, 1.18, 0.08, 0.013, 8);
    b.bar(xs, 1.18, 0.08, xs, 1.14, 0.25, 0.011, 8);
    // kookplaat met een pan
    const xk = w * 0.26;
    k([0.012, 0.012, 0.014], 0.1);
    bx(xk, 0.9, 0.31, 0.54, 0.008, 0.46);
    k([0.35, 0.36, 0.37], 0.25, 0.8);
    cy(xk - 0.12, 0.91, 0.22, 0.1, 0.095, 0.11, 18);
    // tegeltjes erboven
    k([0.72, 0.71, 0.68], 0.3);
    bx(0, 0.9, 0.006, w, 0.55, 0.012, 23);
    if (boven) {
      for (const [x0, x1] of [
        [-w / 2, xk - 0.32],
        [xk + 0.32, w / 2],
      ])
        if (x1 - x0 > 0.3) {
          k(kl, 0.4);
          bx((x0 + x1) / 2, 1.5, 0.17, x1 - x0 - 0.01, 0.68, 0.34);
        }
      STAAL();
      bx(xk, 1.55, 0.2, 0.58, 0.07, 0.38);
      bx(xk, 1.62, 0.12, 0.22, 0.56, 0.2);
    }
    if (vies)
      groep(5, i =>
        waar(
          kies(licht(['bord', 'kom_wit', 'kom_geel', 'mok_wit', 'mok_rood'])),
          xs + 0.35 + j(0.12),
          0.905 + i * 0.03,
          0.3 + j(0.1),
          r() * 6,
          { s: 0.9 }
        )
      );
    else waar(kies(licht(['theepot', 'kan', 'pot_glad'])), 0.02, 0.905, 0.16, 0.4, { s: 0.9 });
    bots(0, 0.31, w, 0.64, 1);
  };
  const koelkast_ = (kl = [0.72, 0.72, 0.71]) => {
    k(kl, 0.28);
    rb(0, 0.02, 0.31, 0.6, 1.8, 0.6, 0.012);
    k([0.1, 0.1, 0.1], 0.5);
    bx(0, 1.2, 0.612, 0.59, 0.008, 0.004);
    STAAL();
    bx(-0.24, 1.3, 0.63, 0.02, 0.3, 0.025);
    bx(-0.24, 0.75, 0.63, 0.02, 0.35, 0.025);
    // briefjes en magneten
    groep(4, i => {
      k(
        kies([
          [0.75, 0.7, 0.3],
          [0.75, 0.74, 0.7],
          [0.4, 0.6, 0.7],
        ]),
        0.8
      );
      b.at(-0.05 + j(0.16), 1.5 + j(0.2), 0.612, 0, 0, j(0.2)).box(0.09, 0.11, 0.003);
    });
    bots(0, 0.31, 0.62, 0.62, 1.8);
  };
  /** trap naar boven, met de rug tegen de muur; je kunt er niet op. om = 1: hij begint aan de andere kant */
  const trap = (w, l, h, om) => {
    const n = 12,
      s = om ? -1 : 1;
    mk(HOUTL);
    for (let i = 0; i < n; i++) {
      const y = ((i + 1) * h) / n,
        x = -l / 2 + ((i + 0.5) * l) / n;
      bx(s * x, y - 0.04, w / 2, l / n + 0.03, 0.04, w, 11);
      k([0.7, 0.69, 0.67], 0.6);
      bx(s * (x - l / n / 2), y - h / n, w / 2, 0.02, h / n - 0.03, w);
      mk(HOUTL);
    }
    k([0.7, 0.69, 0.67], 0.6);
    b.bar((-s * l) / 2, 0.9, w - 0.03, s * (l / 2 - 0.4), h - 0.02, w - 0.03, 0.022, 7);
    for (let i = 0; i < n - 2; i += 2) {
      const x = -l / 2 + ((i + 0.5) * l) / n,
        y = ((i + 1) * h) / n;
      bx(s * x, y, w - 0.03, 0.02, Math.min(0.86, h - y - 0.02), 0.02);
    }
    bots(0, w / 2, l, w, 2.4);
  };
  /** een dichte deur in een muur, met kozijn; bord = 1: naambordje en bel, zoals bij een voordeur in een flat */
  const dichtdeur = (kl, bord, w = 0.86) => {
    k([0.72, 0.72, 0.7], 0.4);
    for (const e of [-1, 1]) bx(e * (w / 2 + 0.03), 0, 0.025, 0.06, 2.12, 0.05);
    bx(0, 2.07, 0.025, w + 0.12, 0.06, 0.05);
    k(kl, 0.4);
    bx(0, 0.01, 0.015, w, 2.06, 0.03);
    STAAL();
    bx(w / 2 - 0.08, 1.04, 0.055, 0.12, 0.02, 0.03);
    if (!bord) return;
    bx(0, 1.02, 0.034, 0.26, 0.05, 0.008);
    b.at(0, 1.5, 0.034).rbox(0.03, 0.03, 0.01, 0.006, 1);
    bx(w / 2 + 0.16, 1.3, 0.01, 0.08, 0.12, 0.015);
  };
  /** een hokje tot het plafond met een deur erin: het toilet onder de trap, of de lift in een hal */
  const hokje = (w, d, h, lift, kl) => {
    k(K.wand, 0.85);
    bx(0, 0, d / 2, w, h, d, 3);
    if (lift) {
      STAAL();
      for (const e of [-1, 1]) bx(e * 0.2, 0.02, d + 0.012, 0.392, 2.05, 0.02);
      k([0.2, 0.2, 0.2], 0.5);
      bx(0, 2.08, d + 0.015, 0.86, 0.05, 0.03);
      bx(0.45, 1.05, d + 0.012, 0.06, 0.16, 0.02);
    } else {
      op(0, d, 0, () => dichtdeur(kl, 0, Math.min(0.78, w - 0.16)));
      k([0.85, 0.84, 0.8], 0.5);
      b.at(0, 1.62, d + 0.034).rbox(0.09, 0.09, 0.006, 0.004, 1);
      // het rode streepje: bezet
      k([0.6, 0.06, 0.05], 0.4);
      bx(w / 2 - 0.2, 1.12, d + 0.034, 0.05, 0.02, 0.006);
    }
    bots(0, d / 2, w, d, h);
  };
  const meterkast = h => {
    k([0.74, 0.74, 0.72], 0.5);
    bx(0, 0, 0.17, 0.72, h, 0.34);
    k([0.6, 0.6, 0.58], 0.5);
    bx(0, 0.08, 0.343, 0.62, 2, 0.012);
    for (let i = 0; i < 4; i++) {
      k([0.25, 0.25, 0.25], 0.6);
      bx(0, 1.8 + i * 0.05, 0.352, 0.3, 0.012, 0.006);
    }
    STAAL();
    bx(0.25, 1.05, 0.358, 0.02, 0.1, 0.02);
    bots(0, 0.17, 0.72, 0.34, h);
  };
  const schoenenrek = n => {
    mk(HOUTL);
    for (const y of [0.1, 0.3, 0.5]) bx(0, y, 0.14, 0.7, 0.02, 0.26, 11);
    for (const e of [-1, 1]) bx(e * 0.35, 0, 0.14, 0.02, 0.52, 0.26, 11);
    groep(n, i => {
      k(
        kies([
          [0.05, 0.05, 0.05],
          [0.5, 0.5, 0.48],
          [0.25, 0.12, 0.06],
          [0.45, 0.06, 0.05],
          [0.08, 0.14, 0.32],
        ]),
        0.8
      );
      for (const e of [-1, 1])
        b.at(-0.24 + (i % 3) * 0.24 + e * 0.05, 0.16 + ((i / 3) | 0) * 0.2, 0.14, 0, j(0.1)).rbox(
          0.08,
          0.08,
          0.23,
          0.03,
          1
        );
    });
    bots(0, 0.14, 0.72, 0.28, 0.6);
  };
  /** brievenbussen in de hal van een flat */
  const brievenbussen = (m, n) => {
    k([0.33, 0.35, 0.37], 0.4, 0.6);
    bx(0, 0.8, 0.12, m * 0.28 + 0.04, n * 0.16 + 0.04, 0.24);
    for (let x = 0; x < m; x++)
      for (let y = 0; y < n; y++) {
        const X = (x - (m - 1) / 2) * 0.28,
          Y = 0.82 + y * 0.16;
        k([0.62, 0.63, 0.62], 0.35, 0.5);
        bx(X, Y, 0.245, 0.265, 0.145, 0.012);
        k([0.05, 0.05, 0.05], 0.6);
        bx(X, Y + 0.1, 0.253, 0.18, 0.018, 0.004);
        if (r() < 0.2) {
          k([0.7, 0.68, 0.6], 0.9);
          b.at(X, Y + 0.115, 0.28, 0.5, 0, j(0.1)).box(0.15, 0.004, 0.09);
        }
      }
  };
  const boekenkast = (w, h, vol = 1) => {
    mk(r() < 0.5 ? HOUTL : WIT);
    const p = 11,
      n = Math.round(h / 0.36);
    for (const e of [-1, 1]) bx(e * (w / 2 - 0.012), 0, 0.15, 0.024, h, 0.3, p);
    bx(0, 0, 0.008, w, h, 0.016, p);
    for (let i = 0; i <= n; i++) bx(0, Math.min(h - 0.022, (i * h) / n), 0.15, w - 0.03, 0.022, 0.29, p);
    for (let i = 0; i < n; i++) {
      const y = (i * h) / n + 0.022,
        t = r();
      if (t < 0.6 * vol) {
        const l = (w - 0.08) * (0.5 + r() * 0.5);
        groep(Math.round(l / 0.035), q => {
          const g = 0.18 + r() * 0.1;
          k(
            kies([
              [0.5, 0.08, 0.06],
              [0.06, 0.15, 0.32],
              [0.65, 0.6, 0.5],
              [0.08, 0.25, 0.14],
              [0.6, 0.4, 0.06],
              [0.07, 0.07, 0.08],
            ]),
            0.6
          );
          bx(-w / 2 + 0.05 + q * 0.035, y, 0.14, 0.03, g, 0.18);
        });
      } else if (t < 0.9) waar(kies(licht(HUIS)), j(w * 0.25), y, 0.16, j(0.4), { s: 0.75 });
    }
    bots(0, 0.15, w, 0.32, h);
  };
  const bureau = i => {
    mk(HOUTL);
    rb(0, 0.71, 0.32, 1.3, 0.035, 0.64, 0.008, 11);
    k([0.05, 0.05, 0.05], 0.4);
    poten(1.26, 0.62, 0.71);
    tv_(0, 0.86, 0.14, 0.56, i);
    k([0.05, 0.05, 0.05], 0.4);
    bx(0, 0.745, 0.17, 0.2, 0.12, 0.05);
    bx(0, 0.745, 0.42, 0.42, 0.015, 0.14);
    stoel(0, 0.86, PI, 1);
    bots(0, 0.5, 1.3, 1.02, 1);
    return [{ x: 0, z: 0.88, y: 0.02, f: PI }];
  };
  const kapstok = n => {
    mk(HOUTL);
    rb(0, 1.6, 0.012, 1, 0.1, 0.024, 0.006, 11);
    groep(5, i => {
      const x = -0.4 + i * 0.2;
      STAAL();
      b.bar(x, 1.62, 0.02, x, 1.6, 0.09, 0.007, 5);
      if (i < n) {
        k(
          kies([
            [0.08, 0.1, 0.2],
            [0.35, 0.06, 0.05],
            [0.12, 0.2, 0.1],
            [0.3, 0.26, 0.2],
          ]),
          0.95
        );
        b.part = 10;
        b.at(x, 1.2, 0.11).rbox(0.28, 0.8, 0.13, 0.05, 2);
        b.part = 0;
      }
    });
    groep(n, i => {
      k(
        kies([
          [0.05, 0.05, 0.05],
          [0.3, 0.16, 0.08],
          [0.6, 0.6, 0.58],
        ]),
        0.6
      );
      for (const e of [-0.05, 0.05]) b.at(-0.36 + i * 0.24 + e, 0.045, 0.2, 0, j(0.2)).rbox(0.085, 0.09, 0.26, 0.03, 1);
    });
  };
  const wasmachine = () => {
    k([0.74, 0.74, 0.73], 0.25);
    rb(0, 0.01, 0.3, 0.6, 0.85, 0.58, 0.015);
    k([0.1, 0.11, 0.12], 0.08);
    b.at(0, 0.42, 0.595, HP).cyl(0.17, 0.17, 0.03, 26);
    CHROOM();
    b.at(0, 0.42, 0.605).tor(0.185, 0.022, 7, 30);
    bots(0, 0.3, 0.62, 0.62, 0.9);
  };
  const doos = (w, h) => {
    k([0.42, 0.29, 0.17], 0.9);
    rb(0, 0, w / 2, w, h, w, 0.006);
    k([0.55, 0.45, 0.3], 0.5);
    bx(0, h, w / 2, 0.06, 0.002, w);
    bots(0, w / 2, w, w, h);
  };
  /** spullen van iemand die aan het klussen is: trapje, emmers verf en een rol */
  const klus = () => {
    k([0.6, 0.61, 0.62], 0.35, 0.7);
    for (const e of [-1, 1]) {
      b.bar(e * 0.24, 0, 0.12, e * 0.18, 1.5, 0.42, 0.018, 6);
      b.bar(e * 0.24, 0, 0.8, e * 0.18, 1.5, 0.46, 0.016, 6);
    }
    for (let i = 1; i < 6; i++) bx(0, i * 0.25, 0.12 + i * 0.05, 0.42, 0.025, 0.09);
    groep(3, i => {
      k(
        [
          [0.7, 0.7, 0.68],
          [0.15, 0.35, 0.5],
          [0.7, 0.55, 0.2],
        ][i],
        0.4
      );
      cy(0.45 + j(0.03), 0, 0.15 + i * 0.28, 0.12, 0.11, 0.24, 16);
    });
    bots(0.1, 0.45, 1.05, 0.9, 1.5);
  };
  const schilderij = (w, i, kl = [0.3, 0.2, 0.11]) => {
    k(kl, 0.5);
    rb(0, 1.35, 0.012, w + 0.05, w * 1.4 + 0.05, 0.024, 0.004);
    pl(0, 1.375 + w * 0.7, 0.026, w, w * 1.4, DR.affiche[i % DR.affiche.length], 21);
  };
  const speelhoek = () => {
    k([0.25, 0.45, 0.6], 0.95);
    b.part = 10;
    b.at(0, 0.008, 0.7).box(1.5, 0.012, 1.2);
    b.part = 0;
    groep(7, () => waar(kies(licht(r() < 0.5 ? KNUF : SPEEL)), j(0.6), 0.015, 0.7 + j(0.45), r() * 6, { s: 1 }));
  };
  const kleedje = (w, d, kl, p = 0) => {
    k(kl, 0.98);
    b.rm = [0.98, p / 16, 1];
    b.part = 10;
    b.at(0, 0.006, 0).box(w, 0.01, d);
    b.part = 0;
  };
  const kratten = n => {
    k([0.55, 0.42, 0.05], 0.5);
    groep(n, i => rb(j(0.02), i * 0.29, 0.17, 0.4, 0.27, 0.3, 0.02));
    bots(0, 0.17, 0.42, 0.34, n * 0.3);
  };
  const staanlamp = () => {
    k([0.04, 0.04, 0.045], 0.4, 0.4);
    cy(0, 0, 0.2, 0.14, 0.15, 0.02, 20);
    cy(0, 0.02, 0.2, 0.012, 0.012, 1.45, 8);
    k([1, 0.84, 0.6], 0.9, 0, 1.2);
    cy(0, 1.42, 0.2, 0.13, 0.19, 0.26, 20, 0, true);
    bots(0, 0.2, 0.3, 0.3, 1.6);
  };
  return {
    zitbank,
    tvkast,
    salontafel,
    eettafel,
    keukenblok,
    koelkast_,
    trap,
    dichtdeur,
    hokje,
    meterkast,
    schoenenrek,
    brievenbussen,
    boekenkast,
    bureau,
    kapstok,
    wasmachine,
    doos,
    klus,
    schilderij,
    speelhoek,
    kleedje,
    kratten,
    staanlamp,
    KEUKEN,
  };
}
