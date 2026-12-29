// Voorbeeld van een nagebouwd gebouw: een muziekkoepel met acht zuilen, een dak en een lage vloer.
import * as T from 'three';
import { STAD, GB, propMat, addSeg, ground, opPlek } from 'openworld';

// Waar hij staat: x is oost en z is zuid, in meters. VUL IN: hier staat hij vlak bij het beginpunt van de stad.
const [X, Z] = STAD.koepel || [(STAD.startWeg?.[0] || 0) + 14, (STAD.startWeg?.[1] || 0) + 14],
  STRAAL = 4,
  HOOG = 3.4,
  N = 8;

/** alle vormen in één model: kleur (rood, groen, blauw), ruwheid, plek, vorm */
function model() {
  const b = new GB();
  b.col([0.62, 0.6, 0.56])
    .mat(0.9)
    .at(0, 0.1, 0)
    .cyl(STRAAL + 0.4, STRAAL + 0.5, 0.2, 32);
  b.col([0.92, 0.92, 0.9]).mat(0.6);
  for (let i = 0; i < N; i++) {
    const h = (i / N) * 2 * Math.PI;
    b.at(Math.cos(h) * STRAAL, HOOG / 2 + 0.2, Math.sin(h) * STRAAL).cyl(0.11, 0.13, HOOG, 12);
  }
  b.col([0.19, 0.4, 0.36])
    .mat(0.55)
    .at(0, HOOG + 0.3, 0)
    .cyl(STRAAL + 0.5, STRAAL + 0.5, 0.22, 32);
  b.at(0, HOOG + 1.2, 0).cyl(0.25, STRAAL + 0.4, 1.6, 32);
  b.at(0, HOOG + 2.3, 0).sph(0.3, 14, 10);
  return b.build();
}

export function bouwKoepel(scene) {
  const koepel = new T.Mesh(model(), propMat());
  koepel.castShadow = koepel.receiveShadow = true;
  koepel.visible = false;
  scene.add(koepel);
  // de hoogte van de grond is er pas als dat stuk kaart geladen is, en de muren horen bij dat stuk kaart
  opPlek(X, Z, t => {
    const y = ground(X, Z).h;
    koepel.position.set(X, y, Z);
    koepel.visible = true;
    for (let i = 0; i < N; i++) {
      const h = (i / N) * 2 * Math.PI,
        x = X + Math.cos(h) * STRAAL,
        z = Z + Math.sin(h) * STRAAL;
      addSeg([x - 0.14, z, x + 0.14, z, y, y + HOOG], t.k);
      addSeg([x, z - 0.14, x, z + 0.14, y, y + HOOG], t.k);
    }
  });
}
