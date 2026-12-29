// Alles voor een modezaak: stapels, roedes, rekken, spiegels, paskamers en paspoppen.
import { maat } from '../../bouw/waren.js';
import { PI, HP, lap, FELD, PAT } from './vormen.js';

/** kleren en wat erbij hoort */
export function kleding(kamer) {
  const { F, b, r, j, kies, op, k, bx, rb, cy, bots, pl, bd, leg, waar, doek, MB, mk, HOUTL, CHROOM, STAAL } = kamer;
  /** stapel gevouwen kleren of handdoeken */
  const stapel = (x, y, z, n, kl, w = 0.27, f = 0) => {
      const [mw, mh, md] = maat('hand_roze'),
        sc = w / mw;
      for (let e = 0; e < n; e++) {
        const q = typeof kl[0] === 'number' ? kl : kl[(e / Math.ceil(n / kl.length)) | 0];
        doek('hand_roze', x + j(0.008), y + e * mh * sc * 0.8, z + j(0.008), f + j(0.05), q, {
          s: sc,
          sy: 0.86,
          ao: 0.5,
        });
      }
    },
    trek = L => {
      const P = FELD[L] || FELD.dame;
      return kies(P);
    },
    patr = L => kies(PAT[L] || PAT.dame);
  /** kledingstuk ophangen: x, y = roede */
  const hang = (t, x, y, z, h, kl, pat = 0, ds = 0) =>
    leg(lap(t, r() < 0.5 ? 1 : 0), x, y, z, h, 1, kl, 0.95, pat / 16, ds * 8, 10);
  /** roede met kleren op rij, evenwijdig aan de wand op afstand z */
  const roede = (L, y, z, soort, stijl, dichtheid = 1) => {
      CHROOM();
      b.bar(-L / 2, y, z, L / 2, y, z, 0.012, 7);
      for (const e of [-1, 1]) b.bar(e * (L / 2 - 0.03), y, z, e * (L / 2 - 0.03), y + 0.02, 0, 0.008, 5);
      let x = -L / 2 + 0.07;
      while (x < L / 2 - 0.06) {
        const t = kies(soort),
          kl = trek(stijl),
          p = patr(stijl),
          ds = r() < 0.5 ? 1 : 0,
          m = 3 + ((r() * 6) | 0),
          st = (t === 2 ? 0.085 : t === 7 ? 0.07 : 0.052) / dichtheid;
        for (let q = 0; q < m && x < L / 2 - 0.05; q++, x += st) hang(t, x, y, z, HP + j(0.1), kl, p, ds);
        x += 0.05;
      }
    },
    wijsuit = (x, y, soort, stijl, n = 3) => {
      CHROOM();
      b.bar(x, y, 0, x, y, 0.34, 0.01, 6);
      const t = kies(soort),
        kl = trek(stijl),
        p = patr(stijl);
      for (let q = 0; q < n; q++) hang(t, x, y, 0.3 - q * 0.055, j(0.05), kl, p, 1);
    };
  /** los rek met twee armen of rond */
  const rek = (soort, stijl, t = 0) => {
    STAAL();
    if (t === 1) {
      b.at(0, 1.32, 0, HP).tor(0.42, 0.011, 5, 30);
      cy(0, 0, 0, 0.016, 0.016, 1.32, 9);
      for (let i = 0; i < 3; i++) {
        const a = i * 2.094;
        b.bar(0, 1.31, 0, Math.cos(a) * 0.42, 1.32, Math.sin(a) * 0.42, 0.008, 5);
        b.bar(0, 0.04, 0, Math.cos(a) * 0.38, 0.02, Math.sin(a) * 0.38, 0.014, 6);
      }
      let kl = trek(stijl),
        p = patr(stijl),
        tt = kies(soort);
      for (let i = 0; i < (F ? 34 : 18); i++) {
        if (i % 6 === 0) {
          kl = trek(stijl);
          p = patr(stijl);
          tt = kies(soort);
        }
        const a = (i / (F ? 34 : 18)) * 2 * PI;
        hang(tt, Math.cos(a) * 0.42, 1.32, Math.sin(a) * 0.42, -a + j(0.08), kl, p, 1);
      }
      bots(0, 0, 0.95, 0.95, 1.4);
    } else {
      const L = 1.35;
      for (const e of [-1, 1]) {
        b.bar((e * L) / 2, 0.06, 0, (e * L) / 2, 1.45, 0, 0.014, 7);
        b.bar((e * L) / 2, 0.06, -0.26, (e * L) / 2, 0.06, 0.26, 0.014, 7);
        for (const q of [-0.24, 0.24]) cy((e * L) / 2, 0, q, 0.022, 0.022, 0.045, 8);
      }
      b.bar(-L / 2, 1.45, 0, L / 2, 1.45, 0, 0.014, 7);
      b.bar(-L / 2, 0.16, 0, L / 2, 0.16, 0, 0.01, 6);
      let x = -L / 2 + 0.06;
      while (x < L / 2 - 0.05) {
        const tt = kies(soort),
          kl = trek(stijl),
          p = patr(stijl),
          m = 4 + ((r() * 5) | 0);
        for (let q = 0; q < m && x < L / 2 - 0.04; q++, x += 0.055) hang(tt, x, 1.45, 0, HP + j(0.1), kl, p, 1);
        x += 0.03;
      }
      bots(0, 0, L, 0.5, 1.5);
    }
  };
  /** spiegel met lijst */ const spiegel = (x, y, z, w, h, kl = [0.03, 0.03, 0.033], em = 0) => {
    k(kl, 0.4, kl[0] > 0.3 ? 0.8 : 0);
    rb(x, y, z + 0.012, w + 0.05, h + 0.05, 0.024, 0.006);
    pl(x, y + 0.025 + h / 2, z + 0.026, w, h, [0, 0, 1, 1], 13);
    if (em) {
      k([1, 0.94, 0.84], 0.5);
      for (const e of [-1, 1]) bx(x + e * (w / 2 - 0.02), y + 0.06, z + 0.028, 0.016, h - 0.07, 0.003, 7);
    }
  };
  /** lichtbak met affiche */ const affiche = (x, y, z, h, uv, lit = 1, kl = [0.02, 0.02, 0.022]) => {
    const w = (h * 2) / 3;
    k(kl, 0.4);
    rb(x, y, z + 0.016, w + 0.04, h + 0.04, 0.034, 0.005);
    pl(x, y + 0.02 + h / 2, z + 0.0345, w, h, uv, lit ? 22 : 21, 0, 0, [0.75, 1, 1]);
    return w;
  };
  /** paskamers op rij, opening naar +z */
  const pashokken = (n, w = 1.05, kl = [0.3, 0.05, 0.07]) => {
    const L = n * w,
      d = 1.15,
      hh = 2.25;
    for (let i = 0; i <= n; i++) {
      mk();
      bx(-L / 2 + i * w, 0, d / 2, 0.035, hh, d, MB[1]);
    }
    mk();
    bx(0, hh, d - 0.02, L + 0.035, 0.16, 0.05, MB[1]);
    bd('PASKAMERS', 0, hh + 0.08, d + 0.007, 0.56);
    CHROOM();
    b.bar(-L / 2, hh - 0.06, d - 0.06, L / 2, hh - 0.06, d - 0.06, 0.011, 6);
    for (let i = 0; i < n; i++) {
      const x = -L / 2 + (i + 0.5) * w,
        open = r() < 0.45;
      pl(x, 1.12, 0.014, w * 0.62, 1.75, [0, 0, 1, 1], 13);
      k([1, 0.95, 0.88]);
      bx(x, hh - 0.015, 0.35, 0.28, 0.012, 0.28, 7);
      mk(HOUTL);
      rb(x + w * 0.28, 0.42, 0.24, 0.34, 0.04, 0.34, 0.008, 11);
      cy(x + w * 0.28, 0, 0.24, 0.02, 0.02, 0.42, 8);
      const cw = open ? w * 0.34 : w * 0.94,
        x0 = open ? x - w * 0.3 : x,
        m = open ? 9 : 14;
      k(kl, 0.95);
      b.part = 10;
      b.at(x0, 0, d - 0.06);
      b.grid(
        [0.04, 0.7, 1.5, hh - 0.08].map(y =>
          Array.from({ length: m * 2 + 1 }, (_, q) => {
            const u = q / (m * 2);
            return [(u - 0.5) * cw, y, Math.sin(u * m * PI) * (open ? 0.045 : 0.024) * (1.1 - y * 0.15)];
          })
        )
      );
      b.part = 0;
      b.at();
      if (!open) {
        k([0.05, 0.05, 0.055], 0.6);
        waar('sch_' + kies(['wit', 'loafer', 'hak', 'brogue']), x - 0.1, 0.005, 0.72, 0.1);
      }
    }
    bots(0, d / 2, L, d, hh);
  };
  /** paspop: 0 jurk, 1 jas, 2 trui en rok, 3 mantel, 4 blouse en broek, 5 trui en broek */
  const pop = (x, z, f, i, y0 = 0, stijl = 'dame', kopje = 1) =>
    op(x, z, f, () => {
      const n = F ? 26 : 14,
        kl = trek(stijl),
        k2 = r() < 0.5 ? [0.6, 0.57, 0.52] : kl.map(c => c * 0.4 + 0.025),
        pt = patr(stijl),
        heer = stijl === 'heer',
        rond = (P, kk, pa = 0) => {
          k(kk, 0.95);
          b.r = b.r;
          b.rm = [0.95, pa / 16, 1 / 1];
          b.part = 10;
          b.at(0, y0, 0);
          b.grid(
            P.map(([y, a, d, g = 0, cx = 0]) =>
              Array.from({ length: n + 1 }, (_, q) => {
                const t = (q / n) * 2 * PI,
                  w = 1 + g * (Math.sin(t * 9 + i) * 0.6 + Math.sin(t * 5 + i * 2 + y * 3) * 0.4);
                return [
                  cx + Math.cos(t) * a * w,
                  y,
                  Math.sin(t) * d * w + (y > 1.2 && y < 1.36 && !heer ? 0.012 * Math.max(0, Math.sin(t)) : 0),
                ];
              })
            )
          );
          b.part = 0;
          b.at();
        },
        HUIDP = [0.66, 0.64, 0.61],
        huidv = (P, m = 12) => {
          k(HUIDP, 0.28);
          b.at(0, y0, 0);
          b.grid(
            P.map(([y, a, d, cx = 0, cz = 0]) =>
              Array.from({ length: m + 1 }, (_, q) => {
                const t = (q / m) * 2 * PI;
                return [cx + Math.cos(t) * a, y, cz + Math.sin(t) * d];
              })
            )
          );
          b.at();
        };
      const LIJF = [
          [1.07, 0.125, 0.1],
          [1.17, 0.145, 0.112],
          [1.28, 0.168, 0.128],
          [1.38, 0.182, 0.108],
          [1.44, 0.165, 0.078],
          [1.485, 0.085, 0.062],
          [1.5, 0.058, 0.055],
        ],
        broek = kk => {
          for (const e of [-1, 1])
            rond(
              [
                [0.09, 0.068, 0.074, 0.02, e * 0.095],
                [0.45, 0.074, 0.084, 0.02, e * 0.094],
                [0.78, 0.088, 0.098, 0.015, e * 0.088],
                [0.92, 0.098, 0.108, 0, e * 0.078],
              ],
              kk,
              r() < 0.4 ? 6 : 0
            );
          rond(
            [
              [0.86, 0.16, 0.116],
              [0.98, 0.158, 0.114],
              [1.06, 0.148, 0.108],
            ],
            kk
          );
        };
      k([0.14, 0.14, 0.145], 0.3, 0.6);
      cy(0, y0, 0, 0.17, 0.175, 0.012, 24);
      if (kopje) {
        huidv([
          [1.47, 0.054, 0.052],
          [1.56, 0.048, 0.048, 0, 0.004],
          [1.6, 0.062, 0.07, 0, 0.014],
          [1.66, 0.074, 0.092, 0, 0.016],
          [1.73, 0.076, 0.096, 0, 0.01],
          [1.79, 0.062, 0.078, 0, 0.004],
          [1.825, 0.03, 0.038],
        ]);
      } else {
        k([0.4, 0.28, 0.17], 0.35);
        b.at(0, y0 + 1.575, 0).sph(0.052, 14, 8);
        huidv([
          [1.49, 0.056, 0.054],
          [1.56, 0.05, 0.05],
        ]);
      }
      const mouw = (kk, l = 0.56, r1 = 0.042) => {
          k(kk, 0.95);
          b.part = 10;
          b.at(0, y0, 0);
          for (const e of [-1, 1]) {
            const P = [
              [0.172, 1.425, 0, 0.058],
              [0.215, 1.33, 0.008, 0.058],
              [0.238, 1.15, 0.018, 0.052],
              [0.248, 1.42 - l * 0.8, 0.035, 0.047],
              [0.246, 1.42 - l, 0.055, r1],
            ];
            b.grid(
              P.map(([X, y, zz, rr]) =>
                Array.from({ length: 10 }, (_, q) => {
                  const t = (q / 9) * 2 * PI * e;
                  return [e * X + Math.cos(t) * rr, y, zz + Math.sin(t) * rr * 0.92];
                })
              )
            );
          }
          b.part = 0;
          if (l > 0.4)
            for (const e of [-1, 1]) {
              k(HUIDP, 0.28);
              b.at(e * 0.245, y0 + 1.4 - l, 0.062, 0.2).sph(0.034, 8, 7);
            }
          b.at();
        },
        been = () => {
          for (const e of [-1, 1])
            huidv(
              [
                [0.03, 0.034, 0.05, e * 0.085],
                [0.12, 0.034, 0.036, e * 0.085],
                [0.32, 0.052, 0.054, e * 0.086],
                [0.55, 0.054, 0.058, e * 0.086],
              ],
              9
            );
        };
      if (i === 0) {
        been();
        rond([[0.52, 0.285, 0.235, 0.09], [0.72, 0.245, 0.2, 0.075], [0.9, 0.185, 0.15, 0.045], ...LIJF], kl, pt);
      } else if (i === 1) {
        broek(k2);
        rond(
          [
            [0.84, 0.188, 0.14, 0.012],
            [0.98, 0.172, 0.128, 0.01],
            [1.07, 0.16, 0.12],
            [1.17, 0.165, 0.124],
            [1.28, 0.182, 0.136],
            [1.38, 0.194, 0.114],
            [1.445, 0.172, 0.082],
            [1.49, 0.08, 0.066],
          ],
          kl,
          pt
        );
        mouw(kl);
      } else if (i === 2) {
        been();
        rond(
          [
            [0.98, 0.16, 0.124, 0.02],
            [1.07, 0.15, 0.116],
            [1.17, 0.158, 0.12],
            [1.28, 0.178, 0.134],
            [1.38, 0.19, 0.112],
            [1.445, 0.168, 0.08],
            [1.49, 0.072, 0.064],
            [1.52, 0.068, 0.062],
          ],
          kl,
          8
        );
        mouw(kl);
        rond(
          [
            [0.5, 0.235, 0.195, 0.07],
            [0.75, 0.195, 0.16, 0.045],
            [1.0, 0.145, 0.115, 0.01],
          ],
          k2,
          pt
        );
      } else if (i === 3) {
        broek(k2);
        rond(
          [
            [0.38, 0.23, 0.18, 0.035],
            [0.7, 0.205, 0.155, 0.025],
            [1.0, 0.175, 0.132, 0.01],
            [1.17, 0.172, 0.128],
            [1.28, 0.186, 0.138],
            [1.38, 0.197, 0.116],
            [1.445, 0.175, 0.084],
            [1.5, 0.086, 0.072],
            [1.54, 0.092, 0.08],
          ],
          kl,
          0
        );
        mouw(kl, 0.58);
        k(
          kl.map(c => c * 0.5),
          0.6
        );
        bx(0, y0 + 1.04, 0, 0.352, 0.045, 0.262);
      } else {
        broek(kl);
        const w = i === 4 ? [0.66, 0.64, 0.6] : k2;
        rond([[0.9, 0.162, 0.124, 0.02], [1.07, 0.15, 0.116], ...LIJF.slice(1)], w, i === 4 ? 0 : 8);
        mouw(w, 0.54, 0.04);
      }
      for (const e of [-1, 1])
        waar(
          heer ? kies(['sch_brogue', 'sch_wit', 'sch_chukka']) : kies(['sch_loafer', 'sch_wit', 'sch_brogue']),
          e * 0.088,
          y0 + 0.012,
          0.05,
          e * 0.12,
          { s: 0.92 }
        );
      if (!y0) bots(0, 0, 0.42, 0.42, 1.8);
    });
  return { stapel, trek, patr, hang, roede, wijsuit, rek, spiegel, affiche, pashokken, pop };
}
