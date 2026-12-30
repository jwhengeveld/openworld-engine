// De paal van een verkeerslicht, naar de gegevens van het land: { paal, kast, schild?, rand?, knop?, arm? }. Kleuren zijn #rrggbb; `schild` is een achtergrondschild
// met een rand, `knop` de drukknop voor voetgangers, `arm` de lengte in meters van een arm boven de rijbaan met een tweede lantaarn eraan.
import * as T from 'three';
import { GB } from '../bouw/geo.js';
import { ZIJ } from '../kern/stad.js';

const HART = 2.95,
  ARM = 5.4;
/** hoogte van rood, geel en groen ten opzichte van het hart */ export const LAMP_Y = [0.27, 0, -0.27];
/** het hart van elke lantaarn: [opzij, hoogte, naar voren] */
export const koppen = L => [[0, HART, 0], ...(L.arm ? [[L.arm * ZIJ, ARM, 0]] : [])];
const kl = h => new T.Color(h).toArray();

export function lichtmast(L) {
  const hoog = L.arm ? ARM + 0.7 : 3.5,
    b = new GB().col(kl(L.paal)).mat(0.45, 0.5),
    dik = L.arm ? 1.6 : 1;
  b.at(0, hoog / 2, 0).cyl(0.055 * dik, 0.065 * dik, hoog, 12);
  b.at(0, 0.12, 0).cyl(0.12 * dik, 0.13 * dik, 0.24, 12);
  if (L.arm) b.bar(0, ARM + 0.35, 0, 0, ARM + 0.55, (L.arm + 0.3) * ZIJ, 0.05, 8);
  for (const [z, y] of koppen(L)) {
    if (L.schild) {
      b.col(kl(L.rand || L.schild)).mat(0.5);
      b.at(0.02, y, z).box(0.012, 1.16, 0.54);
      b.col(kl(L.schild)).mat(0.6);
      b.at(0.03, y, z).box(0.012, 1.1, 0.48);
    } else b.mat(0.6);
    b.col(kl(L.kast));
    b.at(0.1, y, z).box(0.15, 0.94, 0.3);
    for (const d of LAMP_Y) {
      b.mat(0.5);
      b.at(0.27, y + d, z, 0, 0, Math.PI / 2 - 0.12).add(
        new T.CylinderGeometry(0.125, 0.125, 0.22, 18, 1, true, -0.4 - Math.PI, Math.PI + 0.8)
      );
    }
    [
      [0.1, 0.008, 0.006],
      [0.1, 0.055, 0.004],
      [0.006, 0.07, 0.025],
    ].forEach((c, i) => {
      b.col(c).mat(0.18, 0, 0);
      b.at(0.178, y + LAMP_Y[i], z, 0, 0, -Math.PI / 2).cyl(0.112, 0.112, 0.012, 20);
    });
  }
  if (L.knop) {
    b.col(kl(L.knop)).mat(0.4);
    b.at(0.08, 1.08, 0).box(0.07, 0.17, 0.1);
    b.col([0.02, 0.02, 0.02]);
    b.at(0.12, 1.08, 0, 0, 0, Math.PI / 2).cyl(0.028, 0.028, 0.012, 12);
  }
  return b;
}
