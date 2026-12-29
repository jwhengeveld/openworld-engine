// Een kamerplant, elke keer net anders.
import * as T from 'three';
import { PI } from './vormen.js';

/** kamerplant: 0 rubberplant, 1 areca-palm, 2 vrouwentong, 3 gatenplant */
export function plant(b, a, z, r) {
  const s = (r() * 4) | 0,
    pk = [
      [0.62, 0.6, 0.56],
      [0.1, 0.1, 0.105],
      [0.45, 0.22, 0.12],
      [0.2, 0.25, 0.24],
    ][(r() * 4) | 0],
    R = 0.19 + r() * 0.04,
    Hp = 0.34 + r() * 0.14,
    g = () => [0.022 + r() * 0.03, 0.085 + r() * 0.085, 0.018 + r() * 0.02];
  b.col(pk).mat(0.45);
  b.at(a, 0, z).add(
    new T.LatheGeometry(
      [
        [R * 0.7, 0],
        [R * 0.76, 0.01],
        [R * 0.93, Hp * 0.6],
        [R, Hp - 0.03],
        [R + 0.012, Hp - 0.015],
        [R + 0.008, Hp],
        [R - 0.014, Hp],
        [R - 0.02, Hp - 0.05],
      ].map(q => new T.Vector2(...q)),
      36
    )
  );
  b.col([0.05, 0.035, 0.02]).mat(0.95);
  b.at(a, Hp - 0.035, z).cyl(R - 0.02, R - 0.02, 0.01, 24);
  b.at();
  if (s === 0)
    for (let k = 0; k < 3; k++) {
      const h0 = k * 2.1 + r(),
        dx = Math.cos(h0) * 0.1,
        dz = Math.sin(h0) * 0.1,
        H = 1.05 + r() * 0.65;
      b.col([0.13, 0.1, 0.06])
        .mat(0.8)
        .bar(a + dx * 0.3, Hp - 0.05, z + dz * 0.3, a + dx * 1.6, H, z + dz * 1.6, 0.01, 6);
      for (let q = 0; q < 13; q++) {
        const u = q / 12,
          y = Hp + 0.12 + (H - Hp - 0.12) * u;
        b.col(g())
          .mat(0.22)
          .blad(
            [a + dx * (0.3 + 1.3 * u), y, z + dz * (0.3 + 1.3 * u)],
            q * 2.4 + h0,
            0.55 + u * 0.5,
            0.26 - u * 0.08,
            0.115 - u * 0.03,
            0.9,
            0.22
          );
      }
    }
  else if (s === 1)
    for (let k = 0; k < 11; k++) {
      const h = k * 2.4 + r() * 0.4,
        L = 0.75 + r() * 0.5,
        c = Math.cos(h),
        q0 = Math.sin(h);
      let x = 0.03,
        y = Hp - 0.04,
        t = 1.42 - r() * 0.25 - k * 0.025;
      const n = 13;
      for (let q = 0; q < n; q++) {
        const x1 = x + (Math.cos(t) * L) / n,
          y1 = y + (Math.sin(t) * L) / n;
        b.col([0.16, 0.24, 0.06])
          .mat(0.6)
          .bar(a + c * x, y, z + q0 * x, a + c * x1, y1, z + q0 * x1, 0.0045 * (1.2 - q / n), 4);
        if (q > 3)
          for (const e of [-1, 1])
            b.col(g().map((v, i) => v * [1.4, 1.35, 1][i]))
              .mat(0.35)
              .blad(
                [a + c * x1, y1, z + q0 * x1],
                h + e * (0.95 - q * 0.02),
                t * 0.55 + 0.12,
                0.24 * Math.sin((PI * (q + 0.5)) / (n + 1)) + 0.06,
                0.021,
                0.9,
                0.3,
                3
              );
        x = x1;
        y = y1;
        t -= ((0.35 + q * 0.16) / n) * 1.7;
      }
    }
  else if (s === 2)
    for (let k = 0; k < 17; k++) {
      const h = k * 2.4,
        q = Math.sqrt(k / 17) * R * 0.72,
        l = 0.55 + r() * 0.42 - q;
      b.col(k % 3 ? [0.05, 0.12, 0.055] : [0.16, 0.2, 0.07])
        .mat(0.3)
        .blad(
          [a + Math.cos(h) * q, Hp - 0.05, z + Math.sin(h) * q],
          h + (PI / 2) * (r() < 0.5 ? 1 : -1),
          1.45 + (r() - 0.5) * 0.2,
          l,
          0.062,
          0.06,
          0.35,
          4
        );
    }
  else
    for (let k = 0; k < 15; k++) {
      const h = k * 2.4 + r() * 0.5,
        L = 0.32 + r() * 0.5,
        t = 1.35 - k * 0.045,
        x = Math.cos(t) * L + 0.04,
        y = Hp - 0.04 + Math.sin(t) * L;
      b.col([0.07, 0.15, 0.05])
        .mat(0.5)
        .bar(a, Hp - 0.04, z, a + Math.cos(h) * x, y, z + Math.sin(h) * x, 0.006, 5);
      const kl = g();
      for (const [e, w, l] of [
        [0, 0.13, 0.3],
        [-0.55, 0.085, 0.24],
        [0.55, 0.085, 0.24],
        [-1.15, 0.07, 0.19],
        [1.15, 0.07, 0.19],
      ])
        b.col(kl)
          .mat(0.24)
          .blad([a + Math.cos(h) * x, y, z + Math.sin(h) * x], h + e, 0.12 - Math.abs(e) * 0.1, l, w, 0.8, 0.16, 4);
    }
}
