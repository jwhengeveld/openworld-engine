// Wat er in tuinen, op de markt en in de speeltuin staat: potten, emmers, kabouters, groente en speelgoed.
import * as T from 'three';
import { soort } from '../../engine/leven/spul/spul.js';

const PI = Math.PI,
  HOUT = [0.42, 0.28, 0.13],
  KLEI = [0.42, 0.17, 0.08];
const EMMERS = [
  [0.7, 0.07, 0.05],
  [0.04, 0.25, 0.6],
  [0.1, 0.42, 0.14],
  [0.82, 0.6, 0.04],
];

export function meldTuinspul() {
  soort('emmer', {
    naam: 'Emmer',
    vorm: 'rol',
    maat: [0.14, 0.14, 0.14],
    kg: 0.5,
    stuiter: 0.35,
    rol: 0.9,
    trap: 6.5,
    op: 0.42,
    gooi: 9,
    klank: 'plastic',
    kleuren: EMMERS,
    model(b) {
      b.mat(0.4).col([1, 1, 1]).at(0, 0.13, 0).cyl(0.14, 0.1, 0.26, 16, true);
      b.col([0.5, 0.5, 0.5]).at(0, 0.13, 0, PI).cyl(0.094, 0.134, 0.255, 16, true);
      b.at(0, 0.015, 0).cyl(0.1, 0.1, 0.02, 14);
      b.col([1, 1, 1])
        .at(0, 0.262, 0, PI / 2)
        .tor(0.139, 0.008, 5, 18);
      b.col([0.6, 0.6, 0.6])
        .mat(0.3, 0.8)
        .at(0, 0.255, 0, 0.35)
        .add(new T.TorusGeometry(0.135, 0.004, 4, 14, PI));
    },
  });
  soort('gieter', {
    naam: 'Gieter',
    maat: [0.2, 0.15, 0.09],
    kg: 0.7,
    trap: 5.5,
    op: 0.35,
    gooi: 8,
    klank: 'metaal',
    kleuren: [
      [0.1, 0.3, 0.14],
      [0.45, 0.47, 0.48],
      [0.55, 0.1, 0.08],
    ],
    model(b) {
      b.mat(0.4, 0.3).col([1, 1, 1]).at(-0.03, 0.11, 0).cyl(0.085, 0.09, 0.22, 14);
      b.bar(0.05, 0.07, 0, 0.19, 0.23, 0, 0.014, 7);
      b.at(0.2, 0.245, 0, 0, 0, -0.7).cyl(0.034, 0.016, 0.03, 10);
      b.at(-0.09, 0.17, 0).add(new T.TorusGeometry(0.09, 0.009, 5, 12, PI * 1.15).rotateZ(PI * 0.35));
    },
  });
  soort('plantenpot', {
    naam: 'Plantenpot',
    vorm: 'rol',
    maat: [0.14, 0.2, 0.14],
    kg: 3,
    stuiter: 0.1,
    glij: 0.7,
    drijft: false,
    trap: 4.2,
    op: 0.32,
    gooi: 7,
    klank: 'steen',
    breekt: 5.2,
    scherf: { n: 9, maat: 0.08, kleur: KLEI },
    model(b) {
      b.mat(0.9).col(KLEI).at(0, 0.11, 0).cyl(0.13, 0.09, 0.22, 14).at(0, 0.21, 0).cyl(0.142, 0.142, 0.045, 14);
      b.col([0.05, 0.032, 0.02]).at(0, 0.234, 0).cyl(0.12, 0.12, 0.004, 12);
      for (let k = 0; k < 9; k++) {
        const a = k * 2.4,
          d = 0.025 + (k % 3) * 0.028,
          h = 0.1 + (k % 4) * 0.02;
        b.col([0.05, 0.17, 0.04]).bar(
          Math.cos(a) * d * 0.4,
          0.23,
          Math.sin(a) * d * 0.4,
          Math.cos(a) * d * 1.6,
          0.24 + h,
          Math.sin(a) * d * 1.6,
          0.006,
          3
        );
        b.col(
          [
            [0.75, 0.06, 0.1],
            [0.85, 0.58, 0.04],
            [0.72, 0.2, 0.52],
          ][k % 3]
        )
          .at(Math.cos(a) * d * 1.6, 0.25 + h, Math.sin(a) * d * 1.6)
          .sph(0.027, 6, 5);
      }
    },
  });
  soort('kabouter', {
    naam: 'Tuinkabouter',
    maat: [0.11, 0.29, 0.11],
    kg: 2.4,
    stuiter: 0.18,
    drijft: false,
    staat: 0.82,
    trap: 5,
    op: 0.4,
    gooi: 8,
    klank: 'steen',
    kleuren: [
      [1, 1, 1],
      [1, 0.95, 0.85],
    ],
    model(b) {
      b.mat(0.5).col([0.05, 0.13, 0.42]).at(0, 0.16, 0).cyl(0.075, 0.105, 0.22, 12);
      b.col([0.08, 0.05, 0.03]).at(0, 0.13, 0).cyl(0.1, 0.103, 0.025, 12);
      b.col([0.75, 0.52, 0.4]).at(0, 0.32, 0).sph(0.075, 12, 9).at(0.075, 0.32, 0).sph(0.018, 6, 5);
      b.col([0.85, 0.84, 0.8]).at(0.035, 0.265, 0, 0, 0, 0.3).sph(0.066, 10, 8);
      b.col([0.72, 0.03, 0.02])
        .at(-0.005, 0.46, 0, 0, 0, 0.08)
        .add(new T.ConeGeometry(0.082, 0.24, 12));
      b.col([0.05, 0.03, 0.02]);
      for (const s of [0.05, -0.05]) b.at(0.035, 0.025, s).box(0.12, 0.05, 0.06);
      for (const s of [0.028, -0.028]) b.at(0.068, 0.345, s).sph(0.008, 5, 4);
    },
  });
  soort('skateboard', {
    naam: 'Skateboard',
    maat: [0.39, 0.055, 0.1],
    kg: 2.2,
    stuiter: 0.15,
    glij: 0.07,
    trap: 8,
    op: 0.06,
    gooi: 7,
    klank: 'hout',
    kleuren: [
      [0.6, 0.1, 0.05],
      [0.05, 0.3, 0.45],
      [0.35, 0.22, 0.1],
    ],
    model(b) {
      b.mat(0.6).col([1, 1, 1]).at(0, 0.09, 0).box(0.56, 0.012, 0.2);
      for (const s of [1, -1])
        b.at(s * 0.325, 0.102, 0, 0, 0, s * 0.26)
          .box(0.11, 0.012, 0.19)
          .at(s * 0.37, 0.114, 0, 0, 0, s * 0.26)
          .cyl(0.095, 0.095, 0.012, 14);
      b.col([0.02, 0.02, 0.02]).mat(0.95).at(0, 0.0975, 0).box(0.55, 0.003, 0.19);
      for (const x of [0.2, -0.2]) {
        b.col([0.5, 0.5, 0.5]).mat(0.3, 0.8).at(x, 0.055, 0).box(0.05, 0.05, 0.14);
        b.col([0.82, 0.8, 0.7]).mat(0.5);
        for (const s of [1, -1]) b.at(x, 0.028, s * 0.08, PI / 2).cyl(0.028, 0.028, 0.034, 10);
      }
    },
  });
  soort('bezem', {
    naam: 'Bezem',
    maat: [0.66, 0.045, 0.16],
    kg: 0.9,
    stuiter: 0.2,
    trap: 4.5,
    op: 0.25,
    gooi: 9,
    klank: 'hout',
    schim: 0,
    model(b) {
      b.mat(0.7).col(HOUT).bar(-0.66, 0.045, 0, 0.56, 0.045, 0, 0.013, 7);
      b.col([0.32, 0.18, 0.08]).at(0.56, 0.045, 0).box(0.05, 0.06, 0.32);
      b.col([0.5, 0.1, 0.05]).mat(0.95).at(0.62, 0.045, 0).box(0.08, 0.05, 0.31);
    },
  });
  soort('pompoen', {
    naam: 'Pompoen',
    vorm: 'bol',
    maat: [0.15],
    kg: 4,
    stuiter: 0.12,
    rol: 1.1,
    trap: 4.4,
    op: 0.3,
    gooi: 7,
    klank: 'steen',
    breekt: 6,
    scherf: { n: 10, maat: 0.09, kleur: [0.75, 0.26, 0.02] },
    kleuren: [
      [1, 1, 1],
      [1, 0.85, 0.7],
      [0.8, 0.9, 0.6],
    ],
    model(b) {
      b.mat(0.5).col([0.78, 0.26, 0.015]);
      for (let k = 0; k < 8; k++) {
        const a = (k * PI) / 4;
        b.at(Math.cos(a) * 0.062, 0.14, Math.sin(a) * 0.062, 0, -a).add(
          new T.SphereGeometry(1, 7, 8).scale(0.088, 0.125, 0.062)
        );
      }
      b.col([0.16, 0.2, 0.05]).at(0.006, 0.275, 0, 0, 0, -0.25).cyl(0.014, 0.024, 0.06, 6);
    },
  });
  soort('kool', {
    naam: 'Kool',
    vorm: 'bol',
    maat: [0.115],
    kg: 1.4,
    stuiter: 0.2,
    rol: 1,
    trap: 6.5,
    op: 0.34,
    gooi: 9,
    klank: 'doos',
    kleuren: [
      [1, 1, 1],
      [0.95, 0.45, 0.95],
    ],
    model(b) {
      b.mat(0.75).col([0.27, 0.45, 0.13]).at(0, 0.115, 0).sph(0.105, 12, 9);
      for (let k = 0; k < 6; k++) {
        const a = k * 1.05,
          s = 0.8 + 0.2 * (k % 2);
        b.col([0.2 * s, 0.38 * s, 0.1 * s])
          .at(0, 0.115, 0, 0.35 * Math.sin(a * 3), a, 0.3)
          .add(new T.SphereGeometry(0.114, 6, 6, 0, 1.5, 0.6, 1.5));
      }
      b.col([0.55, 0.6, 0.4]).at(0, 0.012, 0).cyl(0.026, 0.03, 0.026, 7);
    },
  });
  soort('laars', {
    naam: 'Rubberlaars',
    maat: [0.14, 0.16, 0.055],
    kg: 0.7,
    stuiter: 0.3,
    staat: 0.9,
    trap: 6.5,
    op: 0.42,
    gooi: 11,
    klank: 'rubber',
    kleuren: [
      [0.04, 0.16, 0.07],
      [0.75, 0.5, 0.03],
      [0.6, 0.05, 0.06],
    ],
    model(b) {
      b.mat(0.3).col([1, 1, 1]).at(-0.075, 0.2, 0).cyl(0.058, 0.05, 0.25, 12);
      b.at(0.02, 0.05, 0).rbox(0.24, 0.085, 0.098, 0.035, 2);
      b.col([0.25, 0.25, 0.25]).at(0.015, 0.008, 0).box(0.26, 0.018, 0.1);
      b.at(-0.075, 0.322, 0).cyl(0.05, 0.05, 0.006, 12);
    },
  });
  soort('schep', {
    naam: 'Schepje',
    maat: [0.17, 0.02, 0.045],
    kg: 0.15,
    trap: 6,
    op: 0.35,
    gooi: 11,
    klank: 'plastic',
    schim: 0,
    kleuren: EMMERS,
    model(b) {
      b.mat(0.4).col([1, 1, 1]).bar(-0.12, 0.02, 0, 0.06, 0.018, 0, 0.01, 6);
      b.at(-0.14, 0.02, 0).box(0.028, 0.018, 0.075);
      b.at(0.11, 0.012, 0, 0, 0, 0.06).rbox(0.12, 0.014, 0.085, 0.007, 1);
    },
  });
  // een klein doel van buizen; staat vast, een bal erin telt
  soort('doeltje', {
    naam: 'Doel',
    maat: [0.45, 0.75, 1.2],
    kg: 60,
    dragen: false,
    muurvast: true,
    // de palen en de lat; daarachter het net, dat van de lat schuin naar achteren loopt
    staven: [
      [0.4, 0, 1.2, 0.4, 1.5, 1.2, 0.035],
      [0.4, 0, -1.2, 0.4, 1.5, -1.2, 0.035],
      [0.4, 1.5, -1.2, 0.4, 1.5, 1.2, 0.035],
    ],
    net: (x, y, z) => x > -0.4 && x < 0.4 && Math.abs(z) < 1.2 && y < (x + 0.4) * 1.875,
    mond: (x, y, z) => x > 0.3 && y < 1.5 && Math.abs(z) < 1.2, // hier mag de bal erin en eruit
    blok: [-0.4, 0.2, -1.2, 1.2, 1.5], // mensen en auto's: tot waar je hoofd het net raakt
    klank: 'metaal',
    cap: 12,
    model(b) {
      b.mat(0.45).col([0.85, 0.85, 0.83]);
      for (const s of [1, -1]) {
        b.bar(0.4, 0, s * 1.2, 0.4, 1.5, s * 1.2, 0.035, 8);
        b.bar(0.4, 1.5, s * 1.2, -0.4, 0, s * 1.2, 0.022, 6);
        b.bar(0.4, 0.03, s * 1.2, -0.4, 0.03, s * 1.2, 0.022, 6);
      }
      b.bar(0.4, 1.5, -1.235, 0.4, 1.5, 1.235, 0.035, 8).bar(-0.4, 0.03, -1.2, -0.4, 0.03, 1.2, 0.022, 6);
      // het net, van de lat schuin naar achteren
      b.col([0.6, 0.62, 0.6]).mat(0.9);
      for (let k = 1; k < 12; k++) {
        const z = -1.2 + k * 0.2;
        b.bar(0.4, 1.5, z, -0.4, 0.03, z, 0.005, 3);
      }
      for (let k = 1; k < 7; k++) {
        const u = k / 7;
        b.bar(0.4 - 0.8 * u, 1.5 - 1.47 * u, -1.2, 0.4 - 0.8 * u, 1.5 - 1.47 * u, 1.2, 0.005, 3);
        for (const s of [1, -1]) b.bar(0.4 - 0.8 * u, 1.5 - 1.47 * u, s * 1.2, 0.4 - 0.8 * u, 0.03, s * 1.2, 0.005, 3);
      }
    },
  });
}
