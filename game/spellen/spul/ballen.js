// Ballen en ander lichtgewicht speelgoed dat rolt, zweeft of drijft.
import * as T from 'three';
import { soort } from '../../engine/leven/spul/spul.js';

const PI = Math.PI,
  WIT = [0.86, 0.86, 0.84],
  ZWART = [0.02, 0.02, 0.022];
/** richtingen naar de twaalf punten van een twintigvlak: de zwarte vlakken van een voetbal */
const PUNTEN = (() => {
  const f = (1 + Math.sqrt(5)) / 2,
    L = [];
  for (const a of [-1, 1])
    for (const b of [-f, f])
      L.push(
        new T.Vector3(0, a, b).normalize(),
        new T.Vector3(a, b, 0).normalize(),
        new T.Vector3(b, 0, a).normalize()
      );
  return L;
})();
/** plakt een vlak met vijf hoeken op een bol met straal r rond (0, r, 0), iets boller dan de bol zelf */
function vlak(b, n, r) {
  const g = new T.SphereGeometry(r * 1.028, 5, 3, 0, PI * 2, 0, 0.36);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), n));
  b.at(0, r, 0).add(g);
}

export function meldBallen() {
  soort('voetbal', {
    naam: 'Voetbal',
    vorm: 'bol',
    maat: [0.115],
    kg: 0.43,
    stuiter: 0.66,
    rol: 1.8,
    lucht: 0.12,
    trap: 12,
    op: 0.21,
    gooi: 13,
    klank: 'bal',
    model(b) {
      b.mat(0.45).col(WIT).at(0, 0.115, 0).sph(0.115, 18, 12).col(ZWART);
      for (const n of PUNTEN) vlak(b, n, 0.115);
    },
  });
  soort('basketbal', {
    naam: 'Basketbal',
    vorm: 'bol',
    maat: [0.13],
    kg: 0.6,
    stuiter: 0.76,
    rol: 1.2,
    trap: 10,
    op: 0.32,
    gooi: 11,
    klank: 'bal',
    model(b) {
      b.mat(0.75).col([0.62, 0.2, 0.04]).at(0, 0.13, 0).sph(0.13, 18, 12).col(ZWART);
      for (const [x, y] of [
        [0, 0],
        [PI / 2, 0],
        [0, PI / 2],
      ])
        b.at(0, 0.13, 0, x, y).tor(0.1292, 0.0028, 4, 26);
    },
  });
  soort('strandbal', {
    naam: 'Strandbal',
    vorm: 'bol',
    maat: [0.21],
    kg: 0.12,
    stuiter: 0.62,
    rol: 0.6,
    lucht: 1.1,
    zwaar: 0.6,
    trap: 10.5,
    op: 0.5,
    gooi: 10,
    klank: 'bal',
    model(b) {
      b.mat(0.3);
      const K = [WIT, [0.75, 0.06, 0.05], WIT, [0.04, 0.2, 0.62], WIT, [0.85, 0.6, 0.03]];
      K.forEach((k, i) =>
        b
          .col(k)
          .at(0, 0.21, 0)
          .add(new T.SphereGeometry(0.21, 3, 10, (i * PI) / 3, PI / 3))
      );
    },
  });
  soort('tennisbal', {
    naam: 'Tennisbal',
    vorm: 'bol',
    maat: [0.036],
    kg: 0.06,
    stuiter: 0.72,
    rol: 1.1,
    trap: 11,
    op: 0.3,
    gooi: 17,
    klank: 'bal',
    model(b) {
      b.mat(0.95).col([0.62, 0.78, 0.06]).at(0, 0.036, 0).sph(0.036, 10, 8);
      b.col(WIT).at(0, 0.036, 0, 0.5, 0.4).tor(0.0355, 0.0018, 4, 16);
    },
  });
  soort('ballon', {
    naam: 'Ballon',
    vorm: 'bol',
    maat: [0.16],
    kg: 0.03,
    stuiter: 0.55,
    rol: 0.5,
    lucht: 1.5,
    zwaar: 0.09,
    trap: 4.5,
    op: 0.8,
    gooi: 5,
    klank: 'lucht',
    breekt: 7,
    scherf: { n: 5, maat: 0.05 },
    kleuren: [
      [0.8, 0.05, 0.05],
      [0.05, 0.25, 0.7],
      [0.85, 0.55, 0.02],
      [0.1, 0.5, 0.15],
      [0.75, 0.2, 0.5],
    ],
    model(b) {
      b.mat(0.18).col([1, 1, 1]).at(0, 0.165, 0).sph(0.155, 14, 10);
      b.at(0, 0.012, 0).cyl(0.006, 0.02, 0.024, 6);
    },
  });
  soort('frisbee', {
    naam: 'Frisbee',
    vorm: 'rol',
    maat: [0.135, 0.018, 0.135],
    kg: 0.17,
    stuiter: 0.15,
    glij: 0.35,
    rol: 0.8,
    lucht: 0.25,
    zweef: 0.011,
    tol: 16,
    trap: 7,
    op: 0.35,
    gooi: 14,
    klank: 'plastic',
    kleuren: [
      [0.8, 0.12, 0.04],
      [0.04, 0.35, 0.65],
      [0.85, 0.7, 0.05],
    ],
    model(b) {
      b.mat(0.4).col([1, 1, 1]).at(0, 0.03, 0).cyl(0.115, 0.13, 0.012, 20);
      b.at(0, 0.017, 0, PI / 2).tor(0.125, 0.012, 5, 22);
      b.col([0.8, 0.8, 0.8]).at(0, 0.037, 0).cyl(0.06, 0.06, 0.002, 16);
    },
  });
  soort('badeend', {
    naam: 'Badeendje',
    vorm: 'doos',
    maat: [0.075, 0.07, 0.055],
    kg: 0.08,
    stuiter: 0.35,
    trap: 7.5,
    op: 0.45,
    gooi: 11,
    klank: 'piep',
    model(b) {
      b.mat(0.3)
        .col([0.88, 0.62, 0.02])
        .at(0, 0.045, 0)
        .add(new T.SphereGeometry(1, 12, 8).scale(0.072, 0.045, 0.052));
      b.at(-0.062, 0.07, 0, 0, 0, 0.9).add(new T.ConeGeometry(0.02, 0.045, 6));
      b.at(0.032, 0.105, 0).sph(0.035, 10, 8);
      b.col([0.8, 0.22, 0.02])
        .at(0.07, 0.1, 0)
        .add(new T.SphereGeometry(1, 6, 4).scale(0.018, 0.007, 0.016));
      b.col(ZWART);
      for (const s of [1, -1]) b.at(0.056, 0.116, s * 0.019).sph(0.006, 5, 4);
    },
  });
}
