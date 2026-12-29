// Wat er op straat slingert: blikjes, flessen, dozen, pionnen, containers, karren en pallets.
import * as T from 'three';
import { soort } from '../../engine/leven/spul/spul.js';

const PI = Math.PI,
  ZWART = [0.02, 0.02, 0.022],
  STAAL = [0.5, 0.51, 0.52],
  KARTON = [0.42, 0.28, 0.15],
  HOUT = [0.4, 0.27, 0.14];

export function meldStraatspul() {
  soort('blikje', {
    naam: 'Blikje',
    vorm: 'rol',
    maat: [0.034, 0.06, 0.034],
    kg: 0.02,
    stuiter: 0.36,
    rol: 1,
    trap: 9.5,
    op: 0.38,
    gooi: 14,
    klank: 'blik',
    kleuren: [
      [0.7, 0.05, 0.04],
      [0.05, 0.3, 0.12],
      [0.8, 0.42, 0.03],
      [0.05, 0.2, 0.55],
    ],
    model(b) {
      b.mat(0.3, 0.5).col([1, 1, 1]).at(0, 0.06, 0).cyl(0.033, 0.033, 0.1, 12);
      b.at(0, 0.113, 0).cyl(0.027, 0.033, 0.008, 12).at(0, 0.006, 0).cyl(0.033, 0.026, 0.008, 12);
      b.col([0.85, 0.85, 0.85]).at(0, 0.07, 0).cyl(0.0336, 0.0336, 0.022, 12);
    },
  });
  soort('fles', {
    naam: 'Plastic fles',
    vorm: 'rol',
    maat: [0.034, 0.12, 0.034],
    kg: 0.04,
    stuiter: 0.3,
    rol: 0.8,
    staat: 0.93,
    trap: 8,
    op: 0.35,
    gooi: 13,
    klank: 'plastic',
    model(b) {
      b.mat(0.12).col([0.32, 0.5, 0.55]).at(0, 0.08, 0).cyl(0.033, 0.033, 0.16, 10);
      b.at(0, 0.185, 0).cyl(0.012, 0.033, 0.05, 10);
      b.col([0.75, 0.75, 0.72]).mat(0.6).at(0, 0.09, 0).cyl(0.0338, 0.0338, 0.05, 10);
      b.col([0.05, 0.25, 0.6]).at(0, 0.225, 0).cyl(0.014, 0.014, 0.022, 8);
    },
  });
  soort('doos', {
    naam: 'Kartonnen doos',
    maat: [0.21, 0.16, 0.16],
    kg: 0.5,
    stuiter: 0.12,
    glij: 0.8,
    trap: 6.5,
    op: 0.38,
    gooi: 8,
    klank: 'doos',
    model(b) {
      b.mat(0.92).col(KARTON).at(0, 0.16, 0).box(0.42, 0.32, 0.32);
      b.col([0.5, 0.38, 0.22]).at(0, 0.161, 0).box(0.422, 0.322, 0.05);
      b.col([0.3, 0.2, 0.1]).at(0, 0.3205, 0).box(0.41, 0.003, 0.006);
    },
  });
  soort('krat', {
    naam: 'Krat',
    maat: [0.2, 0.14, 0.15],
    kg: 1.6,
    stuiter: 0.22,
    glij: 0.45,
    trap: 5,
    op: 0.3,
    gooi: 7,
    klank: 'plastic',
    kleuren: [
      [0.6, 0.08, 0.04],
      [0.75, 0.5, 0.03],
      [0.05, 0.25, 0.12],
    ],
    model(b) {
      b.mat(0.5).col([1, 1, 1]);
      b.at(0, 0.012, 0).box(0.4, 0.024, 0.3);
      for (const y of [0.07, 0.15, 0.25]) {
        for (const s of [1, -1])
          b.at(0, y, s * 0.143)
            .box(0.4, 0.045, 0.014)
            .at(s * 0.193, y, 0)
            .box(0.014, 0.045, 0.3);
      }
      for (const x of [1, -1]) for (const z of [1, -1]) b.at(x * 0.187, 0.14, z * 0.137).box(0.026, 0.28, 0.026);
    },
  });
  soort('pion', {
    naam: 'Pion',
    maat: [0.19, 0.3, 0.19],
    kg: 0.9,
    stuiter: 0.35,
    glij: 0.65,
    staat: 0.8,
    trap: 6,
    op: 0.34,
    gooi: 8,
    klank: 'rubber',
    cap: 70,
    model(b) {
      b.mat(0.7).col(ZWART).at(0, 0.02, 0).box(0.36, 0.04, 0.36);
      b.col([0.85, 0.15, 0.01]).mat(0.5).at(0, 0.31, 0).cyl(0.022, 0.13, 0.56, 14);
      b.col([0.88, 0.88, 0.85]).at(0, 0.34, 0).cyl(0.079, 0.107, 0.14, 14);
      b.at(0, 0.5, 0).cyl(0.046, 0.061, 0.07, 14);
    },
  });
  soort('kliko', {
    naam: 'Kliko',
    maat: [0.36, 0.54, 0.29],
    kg: 14,
    stuiter: 0.2,
    glij: 0.6,
    drijft: true,
    dragen: false,
    trap: 3.4,
    op: 0.42,
    klank: 'plastic',
    kleuren: [
      [0.1, 0.105, 0.11],
      [0.03, 0.16, 0.06],
      [0.03, 0.09, 0.28],
      [0.1, 0.105, 0.11],
    ],
    model(b) {
      // vier wanden met elk hun eigen hoekpunten, anders worden de hoeken rond belicht
      const p = (y, x, z, d = 0) => {
        const H = [
          [d + x, y, z],
          [d - x, y, z],
          [d - x, y, -z],
          [d + x, y, -z],
        ];
        return H.flatMap((h, k) => [h, H[(k + 1) % 4]]);
      };
      b.mat(0.55).col([1, 1, 1]).at();
      b.grid([p(0.05, 0.23, 0.21, 0.02), p(0.98, 0.31, 0.27), p(1.0, 0.33, 0.29)]);
      b.at(0.02, 0.05, 0).box(0.46, 0.02, 0.42);
      b.at(0.02, 1.03, 0, 0, 0, -0.03).rbox(0.68, 0.06, 0.58, 0.03, 1);
      b.at(-0.36, 1.0, 0, PI / 2).cyl(0.016, 0.016, 0.46, 6);
      b.col([0.12, 0.12, 0.12]).mat(0.85);
      for (const s of [1, -1]) b.at(-0.25, 0.1, s * 0.25, PI / 2).cyl(0.1, 0.1, 0.05, 14);
    },
  });
  soort('vuilniszak', {
    naam: 'Vuilniszak',
    vorm: 'doos',
    maat: [0.23, 0.25, 0.22],
    kg: 4,
    stuiter: 0.05,
    glij: 0.8,
    trap: 4,
    op: 0.35,
    gooi: 6,
    klank: 'doos',
    model(b) {
      const g = new T.SphereGeometry(0.25, 10, 7),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i),
          k = 0.92 + 0.12 * Math.sin(x * 31 + y * 17) * Math.cos(z * 27);
        p.setXYZ(i, x * k, Math.max(-0.19, y * k * 0.9), z * k * 0.95);
      }
      g.computeVertexNormals();
      b.mat(0.28).col([0.025, 0.025, 0.03]).at(0, 0.19, 0).add(g);
      b.at(0, 0.44, 0).cyl(0.055, 0.018, 0.1, 7);
      b.col([0.65, 0.08, 0.05]).at(0, 0.4, 0).cyl(0.024, 0.024, 0.014, 7);
    },
  });
  soort('winkelwagen', {
    naam: 'Winkelwagen',
    maat: [0.46, 0.5, 0.28],
    kg: 16,
    stuiter: 0.15,
    glij: 0.09,
    drijft: false,
    dragen: false,
    trap: 5,
    op: 0.12,
    klank: 'metaal',
    model(b) {
      b.mat(0.3, 0.8).col(STAAL);
      for (let k = 0; k < 7; k++) {
        const x = -0.36 + k * 0.12,
          o = 0.45 + k * 0.012;
        for (const s of [1, -1]) b.bar(x, o, s * 0.2, x, 0.88, s * 0.26, 0.005, 3);
        b.bar(x, o, -0.2, x, o, 0.2, 0.005, 3);
      }
      for (const [y, z] of [
        [0.6, 0.225],
        [0.74, 0.243],
        [0.88, 0.26],
      ]) {
        for (const s of [1, -1]) b.bar(-0.4, y, s * z, 0.4, y, s * z, 0.007, 3);
        b.bar(0.4, y, -z, 0.4, y, z, 0.007, 3).bar(-0.4, y, -z, -0.4, y, z, 0.007, 3);
      }
      b.col([0.6, 0.06, 0.04]).mat(0.5).bar(-0.45, 0.97, -0.26, -0.45, 0.97, 0.26, 0.018);
      b.col(STAAL).mat(0.3, 0.8);
      for (const s of [1, -1]) {
        b.bar(-0.45, 0.97, s * 0.25, -0.36, 0.45, s * 0.2, 0.011, 5);
        b.bar(-0.36, 0.45, s * 0.2, -0.32, 0.13, s * 0.23, 0.011, 5);
        b.bar(-0.32, 0.13, s * 0.23, 0.38, 0.13, s * 0.17, 0.011, 5);
        b.bar(0.38, 0.13, s * 0.17, 0.3, 0.5, s * 0.2, 0.011, 5);
      }
      b.col(ZWART).mat(0.8);
      for (const [x, z] of [
        [-0.3, 0.23],
        [-0.3, -0.23],
        [0.37, 0.17],
        [0.37, -0.17],
      ])
        b.at(x, 0.055, z, PI / 2).cyl(0.055, 0.055, 0.03, 10);
    },
  });
  soort('stoepbord', {
    naam: 'Stoepbord',
    maat: [0.26, 0.45, 0.29],
    kg: 5,
    stuiter: 0.15,
    drijft: true,
    trap: 4.2,
    op: 0.3,
    gooi: 5,
    klank: 'hout',
    model(b) {
      b.mat(0.6);
      for (const s of [1, -1]) {
        b.col([0.28, 0.16, 0.07])
          .at(s * 0.13, 0.45, 0, 0, 0, s * 0.27)
          .box(0.026, 0.92, 0.56);
        b.col([0.02, 0.028, 0.03])
          .at(s * 0.144, 0.47, 0, 0, 0, s * 0.27)
          .box(0.024, 0.72, 0.47);
        b.col([0.75, 0.74, 0.7]);
        [0.24, 0.32, 0.18, 0.27].forEach((w, k) =>
          b.at(s * (0.222 - k * 0.0385), 0.7 - k * 0.14, 0, 0, 0, s * 0.27).box(0.006, 0.035, w)
        );
      }
    },
  });
  soort('autoband', {
    naam: 'Autoband',
    vorm: 'rol',
    maat: [0.31, 0.1, 0.31],
    kg: 8,
    stuiter: 0.45,
    glij: 0.7,
    rol: 0.45,
    drijft: true,
    staat: 0.5,
    trap: 4.2,
    op: 0.5,
    gooi: 5,
    klank: 'rubber',
    model(b) {
      b.mat(0.9)
        .col([0.025, 0.025, 0.027])
        .at(0, 0.1, 0, PI / 2)
        .tor(0.225, 0.088, 8, 22);
      b.col([0.045, 0.045, 0.047]).at(0, 0.1, 0).cyl(0.312, 0.312, 0.13, 22, true);
    },
  });
  soort('pallet', {
    naam: 'Pallet',
    omkeerbaar: true,
    maat: [0.6, 0.075, 0.4],
    kg: 18,
    stuiter: 0.1,
    glij: 0.6,
    dragen: false,
    trap: 2.4,
    op: 0.3,
    klank: 'hout',
    model(b) {
      b.mat(0.9);
      for (let k = 0; k < 5; k++)
        b.col(HOUT.map(c => c * (0.85 + 0.08 * ((k * 3) % 4))))
          .at(0, 0.138, -0.34 + k * 0.17)
          .box(1.2, 0.022, 0.12);
      b.col(HOUT.map(c => c * 0.75));
      for (const z of [-0.34, 0, 0.34]) {
        b.at(0, 0.011, z).box(1.2, 0.022, 0.1);
        for (const x of [-0.53, 0, 0.53]) b.at(x, 0.075, z).box(0.13, 0.105, 0.1);
      }
    },
  });
  soort('paraplu', {
    naam: 'Vergeten paraplu',
    vorm: 'rol',
    maat: [0.04, 0.42, 0.04],
    kg: 0.4,
    staat: 0.995,
    stuiter: 0.2,
    trap: 6,
    op: 0.35,
    gooi: 9,
    klank: 'plastic',
    kleuren: [
      [0.03, 0.03, 0.035],
      [0.05, 0.1, 0.3],
      [0.5, 0.05, 0.06],
    ],
    model(b) {
      b.mat(0.8).col([1, 1, 1]).at(0, 0.36, 0).cyl(0.038, 0.012, 0.56, 8);
      b.col(STAAL).mat(0.3, 0.8).at(0, 0.04, 0).cyl(0.006, 0.004, 0.08, 5);
      b.at(0, 0.68, 0).cyl(0.008, 0.008, 0.12, 5);
      b.col([0.3, 0.16, 0.06]).mat(0.5).at(0, 0.78, 0).cyl(0.016, 0.016, 0.12, 7);
    },
  });
}
