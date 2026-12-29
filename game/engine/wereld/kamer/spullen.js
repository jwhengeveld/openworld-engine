// Losse spullen: planten, boeken, banden, bedden, schermen, bakken en mandjes.
import * as T from 'three';
import { rng } from '../../kern/core.js';
import { maat } from '../../bouw/waren.js';
import { uitstal } from '../markt.js';
import { DR, DRK } from './drukwerk.js';
import { PI, HP, mengK, vormG, draai, KNUF, POT } from './vormen.js';
import { plant } from './plant.js';

/** losse dingen om een kamer mee te vullen */
export function spullen(kamer) {
  const {
    S,
    D,
    w2,
    F,
    b,
    s,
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
    pl,
    bd,
    waar,
    MB,
    mk,
    HOUTL,
    CHROOM,
    STAAL,
    LED,
    trek,
    patr,
    affiche,
    hlamp,
    groep,
  } = kamer;

  // ---- losse dingen voor in de inrichting
  const U_ = uitstal(s, rng(S.i * 7 + 1)),
    doosS = (x, y, z, i) => U_.schoendoos(x, y, -z, i % 5),
    tel_ = (x, y, z, i, f = 0) => {
      const c = Math.cos(f),
        q = Math.sin(f),
        P = (a, e) => [x + a * c + e * q, z - a * q + e * c],
        [px, pz] = P(0, 0),
        [sx, sz] = P(0.082, 0.03);
      k([0.6, 0.61, 0.62], 0.25, 0.8);
      b.at(px, y + 0.006, pz, 0, f).box(0.07, 0.012, 0.07);
      k([0.03, 0.03, 0.034], 0.2, 0.4);
      b.m.compose(
        new T.Vector3(px, y + 0.088, pz),
        new T.Quaternion().setFromEuler(new T.Euler(-0.42, f, 0, 'YXZ')),
        new T.Vector3(1, 1, 1)
      );
      b.rbox(0.074, 0.152, 0.008, 0.004, 1);
      pl(
        px + q * 0.0043,
        y + 0.0899,
        pz + c * 0.0043,
        0.07,
        0.147,
        DRK('mobiel', ((i % 16) + 16) % 16),
        22,
        0.42,
        f,
        [0.9, 1, 1]
      );
      pl(sx, y + 0.024, sz, 0.062, 0.044, DRK('spec', ((i % 8) + 8) % 8), 21, 0.5, f);
    },
    taart = (x, y, z, R = 0.125) => {
      const t = (r() * 4) | 0,
        kl = [
          [0.72, 0.66, 0.56],
          [0.1, 0.045, 0.022],
          [0.62, 0.16, 0.2],
          [0.75, 0.58, 0.3],
        ][t];
      k([0.8, 0.79, 0.77], 0.4);
      cy(x, y, z, R + 0.02, R + 0.02, 0.006, 24);
      k([0.42, 0.26, 0.11], 0.8);
      cy(x, y + 0.006, z, R, R * 0.97, 0.045, 24);
      k(kl, 0.3);
      cy(x, y + 0.051, z, R * 0.985, R * 0.985, 0.014, 24);
      if (t === 0 || t === 3)
        groep(8, i =>
          waar('aardbei', x + Math.cos(i * 0.785) * R * 0.7, y + 0.058, z + Math.sin(i * 0.785) * R * 0.7, i, {
            s: 0.72,
          })
        );
      else
        groep(9, i => {
          k(t === 1 ? [0.75, 0.68, 0.58] : [0.8, 0.76, 0.7], 0.4);
          b.at(x + Math.cos(i * 0.698) * R * 0.8, y + 0.071, z + Math.sin(i * 0.698) * R * 0.8).sph(0.013, 8, 6);
        });
    },
    boekjes = (L, y, z, f = 0) =>
      op(0, z, f, () => {
        let x = -L / 2 + 0.02;
        while (x < L / 2 - 0.15) {
          const w = 0.125 + r() * 0.05,
            h = w * 1.5,
            n = 1 + ((r() * 7) | 0),
            t = r(),
            uv = DRK(t < 0.5 ? 'blad' : 'affiche', (r() * 16) | 0),
            dk = 0.018 + r() * 0.02;
          if (t > 0.75) {
            b.at(x + w / 2, y + h * 0.48, 0, -0.28).box(w, h, dk);
            k([0.75, 0.73, 0.68], 0.7);
            pl(x + w / 2, y + h * 0.48 + 0.003, dk / 2 + 0.001, w, h, uv, 21, 0.28);
          } else {
            for (let q = 0; q < n; q++) {
              k(
                kies([
                  [0.45, 0.06, 0.05],
                  [0.05, 0.14, 0.26],
                  [0.62, 0.58, 0.5],
                  [0.08, 0.2, 0.12],
                  [0.55, 0.36, 0.05],
                  [0.05, 0.05, 0.055],
                ]),
                0.5
              );
              const a = j(0.05);
              b.at(x + w / 2, y + (q + 0.5) * dk, 0.0, 0, a).box(w, dk * 0.97, h);
              k([0.74, 0.71, 0.64], 0.8);
              b.at(x + w / 2 + 0.002, y + (q + 0.5) * dk, 0.002, 0, a).box(w, dk * 0.72, h);
              if (q === n - 1) pl(x + w / 2, y + n * dk + 0.001, 0, w, h, uv, 21, HP - 0.001, 0);
            }
          }
          x += w + 0.028;
        }
      }),
    krt = w => {
      mk();
      bx(0, 0, 0.13, w - 0.01, 0.5, 0.26, MB[1]);
      k([0.1, 0.1, 0.105], 0.6);
      bx(0, 0.5, 0.015, w - 0.01, 1.85, 0.02);
      const n = Math.floor((w - 0.06) / 0.135);
      for (let q = 0; q < 9; q++)
        for (let u = 0; u < n; u++) {
          const x = -w / 2 + 0.03 + ((u + 0.5) * (w - 0.06)) / n;
          pl(x, 0.66 + q * 0.2, 0.075 - q * 0.003, 0.112, 0.15, DRK('kaart', (r() * 20) | 0), 21, 0.18);
        }
      k([0.62, 0.63, 0.64], 0.3, 0.7);
      for (let q = 0; q < 9; q++) bx(0, 0.575 + q * 0.2, 0.095 - q * 0.003, w - 0.05, 0.028, 0.004);
      LED(0, 2.42, 0.16, w - 0.06, 1);
      bots(0, 0.13, w, 0.28, 2.3);
    },
    plantje = (x, y, z, sc = 1) => {
      const n = kies(POT),
        h = maat(n)[1];
      waar(n, x, y, z, r() * 6, { s: sc });
      waar('plant', x, y + h * sc * 0.8, z, r() * 6, { s: 0.55 * sc + r() * 0.25, sy: 1.5 });
    },
    plantV = (x, z) => {
      plant(b, x, z, r);
      bots(x, z, 0.5, 0.5, 1.2);
    },
    bd2 = (t, x) => {
      STAAL();
      cy(x, 0, 1.6, 0.16, 0.18, 0.02, 20);
      cy(x, 0.02, 1.6, 0.018, 0.018, 1.05, 8);
      k([0.6, 0.05, 0.04], 0.3);
      rb(x, 1.05, 1.6, 0.2, 0.24, 0.14, 0.03);
      op(x, 1.6, PI, () => {
        bd(t, 0, 1.42, 0.02, 0.4);
        k([0.8, 0.78, 0.74], 0.8);
        b.at(0, 1.08, 0.075, 0.5).box(0.05, 0.05, 0.002);
      });
      bots(x, 1.6, 0.3, 0.3, 1.4);
    },
    banden = w => {
      k([0.65, 0.12, 0.05], 0.4, 0.3);
      for (const e of [-1, 1])
        for (const z of [0.06, 0.54]) b.bar(e * (w / 2 - 0.04), 0, z, e * (w / 2 - 0.04), 2.3, z, 0.02, 6);
      for (let q = 0; q < 3; q++) {
        const y = 0.22 + q * 0.74;
        for (const z of [0.14, 0.46]) {
          k([0.65, 0.12, 0.05], 0.4, 0.3);
          b.bar(-w / 2 + 0.04, y, z, w / 2 - 0.04, y, z, 0.018, 6);
        }
        for (let x = -w / 2 + 0.16; x < w / 2 - 0.1; x += 0.215) {
          k([0.018, 0.018, 0.02], 0.85);
          b.at(x, y + 0.32, 0.3, 0, HP).tor(0.245, 0.088, 9, 26);
          k([0.45, 0.46, 0.48], 0.3, 0.8);
          b.at(x, y + 0.32, 0.3, 0, 0, HP).cyl(0.175, 0.175, 0.13, 18);
        }
      }
      bots(0, 0.3, w, 0.6, 2.2);
    },
    ton = (x, y, z, sc = 1) => {
      mk(HOUTL);
      b.part = 11;
      b.at(x, y, z, 0, 0, 0, sc);
      b.add(
        vormG('ton', () =>
          draai(
            [
              [0, 0],
              [0.25, 0],
              [0.29, 0.18],
              [0.315, 0.44],
              [0.29, 0.7],
              [0.25, 0.88],
              [0, 0.88],
            ],
            26
          )
        )
      );
      b.part = 0;
      k([0.05, 0.05, 0.055], 0.4, 0.7);
      for (const [h, R] of [
        [0.07, 0.268],
        [0.26, 0.305],
        [0.62, 0.305],
        [0.81, 0.268],
      ])
        b.at(x, y + h * sc, z, HP, 0, 0, sc).tor(R, 0.01, 4, 28);
    },
    hlamp_ = (x, y) => hlamp(x, 0, y, S.meubels === 'h' ? 2 : 3, mengK(ac, [0.6, 0.58, 0.55], 0.4)),
    kussen = (x, y, z, kl, p = 0, h = 0, m = 0.42) => {
      k(kl, 0.95);
      b.rm = [0.95, p / 16, r() < 0.5 ? 1 : 0];
      b.part = 10;
      b.m.compose(
        new T.Vector3(x, y, z),
        new T.Quaternion().setFromEuler(new T.Euler(-0.22, h, j(0.15), 'YXZ')),
        new T.Vector3(m, m, m * 0.42)
      );
      b.add(
        vormG('kus', () => {
          const g = new T.SphereGeometry(0.5, 18, 12),
            P = g.attributes.position;
          for (let i = 0; i < P.count; i++) {
            let X = P.getX(i) * 2,
              Y = P.getY(i) * 2,
              Z = P.getZ(i);
            const a = Math.max(Math.abs(X), Math.abs(Y)),
              l = Math.hypot(X, Y) || 1,
              f = l / (a || 1);
            X *= 1 + (f - 1) * 0.92;
            Y *= 1 + (f - 1) * 0.92;
            P.setXYZ(i, X * 0.5, Y * 0.5, Z);
          }
          g.computeVertexNormals();
          return g;
        })
      );
      b.part = 0;
    },
    bed_ = (w, l, y0 = 0) => {
      const kl = trek('zacht'),
        k2 = r() < 0.5 ? [0.72, 0.7, 0.66] : trek('zacht'),
        p = patr('zacht');
      mk(HOUTL);
      rb(0, y0, -l / 2 + 0.03, w + 0.08, 1.0, 0.06, 0.012, 11);
      rb(0, y0 + 0.08, 0.02, w + 0.04, 0.2, l, 0.01, 11);
      for (const a of [-1, 1])
        for (const c of [-1, 1]) bx(a * (w / 2 - 0.05), y0, c * (l / 2 - 0.08), 0.06, 0.09, 0.06, 11);
      k([0.74, 0.72, 0.69], 0.95);
      b.part = 10;
      b.at(0, y0 + 0.37, 0.03).rbox(w, 0.22, l - 0.06, 0.05, 2);
      k(kl, 0.95);
      b.rm = [0.95, p / 16, 1];
      b.at(0, y0 + 0.3, 0);
      const n = 16;
      b.grid(
        Array.from({ length: n + 1 }, (_, a) =>
          Array.from({ length: n + 1 }, (_, c) => {
            const u = c / n - 0.5,
              v = a / n,
              X = u * (w + 0.1),
              Z = -l * 0.16 + v * (l * 0.66),
              rand = Math.max(0, Math.abs(u) - 0.42) / 0.08;
            return [
              X,
              0.215 +
                0.02 * Math.sin(u * 11 + v * 5) * Math.sin(v * 9 + 1) -
                rand * rand * 0.24 -
                (v > 0.96 ? 0.1 : 0) +
                (v < 0.08 ? 0.02 : 0),
              Z,
            ];
          })
        )
      );
      b.part = 0;
      b.at();
      for (const e of w > 1.2 ? [-1, 1] : [0]) {
        kussen(e * w * 0.24, y0 + 0.6, -l / 2 + 0.24, k2, 0, j(0.05), Math.min(0.62, w * 0.46));
        kussen(e * w * 0.22 + 0.03, y0 + 0.6, -l / 2 + 0.42, kl, p, j(0.1), 0.42);
      }
      bots(0, 0, w + 0.08, l, 0.6);
    };
  const wanden_ = (z0, z1, aff, kanten = [-1, 1]) => {
    for (const e of kanten) {
      const L = z1 - z0,
        n = Math.floor(L / 1.7);
      for (let i = 0; i < n; i++)
        op(e * (w2 - 0.012), z0 + ((i + 0.5) * L) / n, -e * HP, () => {
          const t = (i + (e > 0 ? 1 : 0)) % 3;
          if (t === 0) affiche(0, 1.15, 0.012, 1.0, DR.affiche[kies(aff)], 0, [0.3, 0.2, 0.11]);
          else if (t === 1) {
            mk(HOUTL);
            for (const y of [1.45, 1.85]) {
              rb(0, y, 0.12, 1.1, 0.03, 0.22, 0.005, 11);
              plantje(-0.4 + r() * 0.1, y + 0.03, 0.12, 0.7);
              kamer.rijAcc(
                ['theepot', 'mok_wit', 'kan', 'pot_glad', 'melkkan', 'klok'],
                0.7,
                y + 0.03,
                0.12,
                0.08,
                0.8
              );
            }
          } else {
            k([0.03, 0.03, 0.033], 0.4, 0.5);
            cy(0, 1.88, 0.02, 0.05, 0.05, 0.03, 14);
            b.bar(0, 1.9, 0.02, 0, 1.95, 0.15, 0.008, 6);
            k([1, 0.82, 0.55]);
            b.part = 7;
            b.at(0, 1.92, 0.16).sph(0.062, 14, 10);
            b.part = 0;
            pl(-0.42, 1.65, 0.012, 0.36, 0.54, DR.affiche[kies(aff)], 21);
            pl(0.42, 1.6, 0.012, 0.3, 0.45, DR.affiche[kies([10, 7, 13])], 21);
            k([0.28, 0.19, 0.11], 0.5);
            for (const [x, w, h] of [
              [-0.42, 0.39, 0.57],
              [0.42, 0.33, 0.48],
            ])
              for (const u of [-1, 1]) {
                bx(x + (u * w) / 2, (x < 0 ? 1.65 : 1.6) - h / 2, 0.012, 0.018, h, 0.024);
                bx(x, (x < 0 ? 1.65 : 1.6) + (u * h) / 2 - 0.009, 0.012, w + 0.018, 0.018, 0.024);
              }
          }
        });
    }
  };
  const strook = function* (kant, van, tot, stap, f) {
    const L = tot - van;
    if (L < 0.45) return;
    const n = Math.max(1, Math.round(L / stap)),
      w = L / n;
    for (let i = 0; i < n; i++) {
      const c = van + (i + 0.5) * w;
      op(
        kant === 'L' ? -w2 + 0.012 : kant === 'R' ? w2 - 0.012 : c,
        kant === 'A' ? D - 0.012 : c,
        kant === 'L' ? HP : kant === 'R' ? -HP : PI,
        () => f(w, i, n)
      );
      if (af()) yield;
    }
  };
  // extra hulpjes die pas hierna nodig zijn
  function tv_(x, y, z, w, i) {
    const h = w * 0.5625;
    k([0.015, 0.015, 0.017], 0.25);
    rb(x, y, z + 0.02, w, h + 0.02, 0.035, 0.006);
    pl(
      x,
      y + 0.012 + h / 2,
      z + 0.0385,
      w - 0.02,
      h - 0.012,
      DRK('scherm', [0, 1, 2, 6, 0, 7][i % 6]),
      22,
      0,
      0,
      [0.95, 1, 1]
    );
  }
  function wit_(w) {
    /* wasmachines op rij, twee hoog */ const n = Math.max(1, Math.floor(w / 0.62));
    for (let i = 0; i < n; i++)
      for (const y of [0, 0.87]) {
        const x = -w / 2 + ((i + 0.5) * w) / n;
        k([0.74, 0.74, 0.73], 0.25);
        rb(x, y + 0.01, 0.3, 0.6, 0.85, 0.58, 0.015);
        k([0.1, 0.11, 0.12], 0.08);
        b.at(x, y + 0.42, 0.595, HP).cyl(0.17, 0.17, 0.03, 26);
        k([0.62, 0.63, 0.64], 0.2, 0.9);
        b.at(x, y + 0.42, 0.605).tor(0.185, 0.022, 7, 30);
        k([0.04, 0.04, 0.045], 0.3);
        bx(x + 0.12, y + 0.74, 0.592, 0.26, 0.07, 0.006);
        b.at(x - 0.13, y + 0.775, 0.6, HP).cyl(0.028, 0.028, 0.03, 14);
      }
    bots(0, 0.3, w, 0.6, 1.8);
  }
  function bakV(w, d, h, kl) {
    k(kl, 0.4);
    bx(0, 0.05, d / 2 - 0.01, w, h - 0.05, 0.02);
    bx(0, 0.05, -d / 2 + 0.01, w, h - 0.05, 0.02);
    for (const e of [-1, 1]) bx(e * (w / 2 - 0.01), 0.05, 0, 0.02, h - 0.05, d);
    k([0.1, 0.1, 0.11], 0.5);
    bx(0, h * 0.55, 0, w - 0.03, 0.01, d - 0.03);
    k([0.55, 0.56, 0.57], 0.3, 0.7);
    for (const e of [-1, 1]) {
      bx(0, h - 0.012, e * (d / 2 - 0.01), w + 0.01, 0.02, 0.03);
      bx(e * (w / 2 - 0.01), h - 0.012, 0, 0.03, 0.02, d);
    }
    bd(kies(['SALE', 'OP = OP', 'BIJNA OP']), 0, h * 0.55, d / 2 + 0.003, Math.min(0.5, w * 0.7));
    bots(0, 0, w, d, h);
  }
  function bakVol(w, d, h, i) {
    const N =
      i % 3 === 0
        ? ['hand_roze', 'hand_blauw', 'hand_bloem', 'theed_ruit', 'theed_blauw', 'theed_rood']
        : i % 3 === 1
          ? KNUF
          : ['kom_geel', 'mok_groen', 'mok_rood', 'kom_turk', 'doos_rood', 'klok', 'mand_blauw'];
    groep(F ? 16 : 9, u =>
      waar(
        kies(N),
        -w / 2 + 0.14 + ((u % 4) * (w - 0.28)) / 3 + j(0.03),
        h * 0.72 + ((u / 8) | 0) * 0.07 + r() * 0.05,
        -d / 2 + 0.16 + (((u / 4) | 0) % 2) * (d - 0.32) + j(0.03),
        r() * 6,
        { s: 0.75, rx: j(0.7), rz: j(0.7) }
      )
    );
  }
  function knf(x, y, z, sc, i) {
    waar(KNUF[(i + S.i) % 6], x, y, z, j(0.4), { s: sc });
  }
  function mandje(x, y, z) {
    k(bakK, 0.4);
    rb(x, y, z, 0.44, 0.02, 0.3, 0.01);
    for (const e of [-1, 1]) {
      rb(x + e * 0.22, y, z, 0.015, 0.2, 0.32, 0.005);
      rb(x, y, z + e * 0.155, 0.45, 0.2, 0.015, 0.005);
    }
  }
  function wasb1() {
    k([0.035, 0.034, 0.036], 0.4);
    b.at(0, 0.42, 0.62).rbox(0.52, 0.14, 0.56, 0.05, 2);
    b.at(0, 0.7, 0.36, -0.35).rbox(0.5, 0.52, 0.11, 0.045, 2);
    k([0.03, 0.03, 0.033], 0.3);
    rb(0, 0, 0.62, 0.4, 0.36, 0.36, 0.02);
    k([0.72, 0.72, 0.71], 0.12);
    b.at(0, 0.98, 0.13, 0.2).rbox(0.5, 0.18, 0.4, 0.07, 2);
    k([0.03, 0.03, 0.033], 0.15);
    b.at(0, 1.045, 0.16, 0.2).cyl(0.16, 0.14, 0.08, 24);
    CHROOM();
    b.bar(0, 1.05, -0.02, 0, 1.22, 0.02, 0.012, 7);
    b.bar(0, 1.22, 0.02, 0, 1.18, 0.12, 0.012, 7);
    bots(0, 0.4, 0.56, 0.9, 1);
  }
  function wasb(w) {
    wasb1();
  }
  return {
    U_,
    doosS,
    tel_,
    taart,
    boekjes,
    krt,
    plantje,
    plantV,
    bd2,
    banden,
    ton,
    hlamp_,
    kussen,
    bed_,
    wanden_,
    strook,
    tv_,
    wit_,
    bakV,
    bakVol,
    knf,
    mandje,
    wasb1,
    wasb,
  };
}
