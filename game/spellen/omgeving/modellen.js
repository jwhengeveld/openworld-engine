// De vormen van de handelingen: schommelrek, glijbaan, wipkip, hengel, sneeuwpop en zandkasteel. Eén keer gemaakt, met het gewone materiaal.
import * as T from 'three';
import { GB, propMat } from '../../engine/bouw/geo.js';

/** hoogte van de stang en lengte van het touw van de schommel */
export const STANG = 2.1,
  TOUW = 1.56;
/** hoogte van het bordes van de glijbaan */
export const DEK = 1.3;

const mesh = geo => {
  const m = new T.Mesh(geo, propMat());
  m.castShadow = true;
  return m;
};

/** het speelrek zoals het er al staat, maar met de ene zitting los zodat hij kan zwaaien */
export function schommelRek() {
  const b = new GB().col([0.45, 0.04, 0.03]).mat(0.45);
  for (const [x, z] of [
    [-1.2, -0.6],
    [-1.2, 0.6],
    [1.2, -0.6],
    [1.2, 0.6],
  ])
    b.bar(x, 0, z, x * 0.95, STANG, z * 0.1, 0.045, 8);
  b.bar(-1.15, STANG, 0, 1.15, STANG, 0, 0.05, 8);
  b.col([0.5, 0.5, 0.5]).mat(0.4, 0.8);
  for (const x of [0.4, 0.8]) b.bar(x, STANG, 0, x, 0.55, 0, 0.01, 4);
  b.col([0.03, 0.03, 0.03]).mat(0.8).at(0.6, 0.53, 0).box(0.45, 0.04, 0.2);
  const g = new T.Group();
  g.add(mesh(b.build()));
  const z = new GB().col([0.5, 0.5, 0.5]).mat(0.4, 0.8);
  for (const x of [-0.2, 0.2]) z.bar(x, 0, 0, x, -TOUW + 0.02, 0, 0.01, 4);
  z.col([0.03, 0.03, 0.03]).mat(0.8).at(0, -TOUW, 0).box(0.45, 0.04, 0.2);
  const zit = mesh(z.build());
  zit.position.set(-0.6, STANG, 0);
  g.add(zit);
  g.userData.zit = zit;
  return g;
}

/** glijbaan: trap aan de achterkant, bordes, en de baan naar voren (+x) */
export function glijbaanGeo() {
  const b = new GB().col([0.3, 0.31, 0.32]).mat(0.4, 0.6);
  for (const z of [-0.3, 0.3]) {
    b.bar(-1.15, 0, z, -0.55, DEK, z, 0.035, 8);
    b.bar(-0.55, 0, z, -0.55, DEK + 0.75, z, 0.035, 8).bar(-0.1, 0, z, -0.1, DEK + 0.75, z, 0.035, 8);
    b.bar(-0.55, DEK + 0.75, z, -0.1, DEK + 0.75, z, 0.03, 6);
  }
  for (let k = 1; k < 5; k++) {
    const u = k / 5;
    b.bar(-1.15 + 0.6 * u, DEK * u, -0.3, -1.15 + 0.6 * u, DEK * u, 0.3, 0.025, 6);
  }
  b.col([0.62, 0.3, 0.02])
    .mat(0.5)
    .at(-0.32, DEK - 0.03, 0)
    .box(0.55, 0.06, 0.62);
  const L = Math.hypot(1.75, DEK - 0.3),
    a = -Math.atan2(DEK - 0.3, 1.75);
  b.col([0.5, 0.53, 0.55]).mat(0.22, 0.8);
  b.at(0.83, (DEK + 0.3) / 2 - 0.04, 0, 0, 0, a).box(L, 0.03, 0.5);
  b.at(1.93, 0.26, 0).box(0.46, 0.03, 0.5);
  b.col([0.45, 0.04, 0.03]).mat(0.45);
  for (const z of [-0.27, 0.27]) {
    b.at(0.83, (DEK + 0.3) / 2 + 0.04, z, 0, 0, a).box(L, 0.16, 0.035);
    b.at(1.93, 0.33, z).box(0.46, 0.14, 0.035);
    b.bar(1.95, 0, z, 1.95, 0.25, z, 0.03, 6);
  }
  return b.build();
}

const lijfVan = b => {
  b.col([0.75, 0.55, 0.03]).mat(0.5);
  b.at(0, 0.48, 0).rbox(0.75, 0.24, 0.26, 0.1);
  b.at(0.34, 0.76, 0).sph(0.16, 12, 10);
  b.col([0.45, 0.04, 0.03]);
  b.at(0.34, 0.93, 0).box(0.14, 0.08, 0.05);
  b.col([0.62, 0.24, 0.02])
    .at(0.52, 0.74, 0, 0, 0, -Math.PI / 2)
    .cyl(0.005, 0.06, 0.14, 8);
  b.col([0.03, 0.03, 0.03]);
  for (const z of [-0.145, 0.145]) b.at(0.4, 0.8, z * 0.82).sph(0.025, 6, 5);
  b.col([0.45, 0.04, 0.03]).at(-0.42, 0.62, 0, 0, 0, 0.5).rbox(0.14, 0.26, 0.1, 0.04);
  b.col([0.3, 0.31, 0.32]).mat(0.4, 0.6);
  b.bar(0.14, 0.78, -0.24, 0.14, 0.78, 0.24, 0.022, 6).bar(0.14, 0.55, 0, 0.14, 0.78, 0, 0.022, 6);
  b.bar(-0.05, 0.3, -0.24, -0.05, 0.3, 0.24, 0.02, 6);
};
const veerVan = b => {
  b.col([0.1, 0.1, 0.11]).mat(0.4, 0.6);
  for (let k = 0; k < 4; k++) b.at(0, 0.07 + k * 0.07, 0).cyl(0.1, 0.1, 0.025, 10);
  b.at(0, 0.2, 0).cyl(0.035, 0.035, 0.36, 8);
  b.at(0, 0.02, 0).cyl(0.2, 0.22, 0.04, 14);
};
/** de stilstaande wipkip */
export function kipGeo() {
  const b = new GB();
  veerVan(b);
  lijfVan(b);
  return b.build();
}
/** dezelfde wipkip met een lijf dat kan wippen */
export function wipkip() {
  const v = new GB(),
    l = new GB();
  veerVan(v);
  lijfVan(l);
  const g = new T.Group(),
    lijf = mesh(l.build().translate(0, -0.15, 0)),
    veer = mesh(v.build());
  lijf.position.y = 0.15;
  g.add(veer, lijf);
  g.userData.lijf = lijf;
  return g;
}

/** een hengel in de hand (+x is vooruit) met een lijn naar het water, lx meter ver en diep meter lager */
export function hengel(lx, diep = 0) {
  const b = new GB().col([0.16, 0.1, 0.05]).mat(0.5);
  b.bar(0.22, 0.95, 0.12, 1.75, 1.75, 0.05, 0.018, 6);
  b.col([0.05, 0.05, 0.05]).at(0.45, 1.04, 0.14).sph(0.045, 8, 6);
  b.col([0.7, 0.72, 0.74]).mat(0.3);
  b.bar(1.75, 1.75, 0.05, lx, -diep, 0, 0.004, 3);
  return mesh(b.build());
}
/** de dobber */
export function dobber() {
  const b = new GB().col([0.6, 0.03, 0.02]).mat(0.4);
  b.at(0, 0.05, 0).sph(0.07, 10, 8);
  b.col([0.8, 0.8, 0.76]).at(0, 0.13, 0).cyl(0.012, 0.012, 0.12, 6);
  return mesh(b.build());
}
/** een plat steentje */
export function steen() {
  const g = new GB().col([0.12, 0.11, 0.1]).mat(0.8).at(0, 0, 0).sph(0.07, 8, 6).build();
  g.scale(1.2, 0.45, 1);
  return mesh(g);
}

export function sneeuwpopGeo() {
  const b = new GB().col([0.82, 0.85, 0.9]).mat(0.85);
  b.at(0, 0.34, 0).sph(0.38, 14, 12);
  b.at(0, 0.86, 0).sph(0.27, 14, 12);
  b.at(0, 1.25, 0).sph(0.19, 12, 10);
  b.col([0.62, 0.24, 0.02])
    .at(0.24, 1.25, 0, 0, 0, -Math.PI / 2)
    .cyl(0.004, 0.035, 0.16, 8);
  b.col([0.03, 0.03, 0.03]);
  for (const z of [-0.065, 0.065]) b.at(0.165, 1.31, z).sph(0.022, 6, 5);
  for (const y of [0.97, 0.86, 0.75]) b.at(0.26, y, 0).sph(0.028, 6, 5);
  b.at(0, 1.45, 0).cyl(0.17, 0.17, 0.02, 14).at(0, 1.54, 0).cyl(0.11, 0.11, 0.17, 14);
  b.col([0.45, 0.04, 0.03]).at(0, 1.08, 0).cyl(0.18, 0.2, 0.08, 14);
  b.col([0.16, 0.1, 0.05]);
  for (const z of [-1, 1]) b.bar(0, 0.92, z * 0.2, 0.05, 1.15, z * 0.65, 0.015, 5);
  return b.build();
}

export function zandkasteelGeo() {
  const zand = [0.55, 0.4, 0.18],
    b = new GB().col(zand).mat(0.95);
  b.at(0, 0.06, 0).box(0.8, 0.12, 0.8);
  b.at(0, 0.24, 0).box(0.34, 0.26, 0.34);
  for (const x of [-0.34, 0.34])
    for (const z of [-0.34, 0.34]) {
      b.col(zand).at(x, 0.2, z).cyl(0.11, 0.13, 0.3, 10);
      b.col([0.45, 0.32, 0.14]).at(x, 0.42, z).cyl(0.005, 0.13, 0.15, 10);
    }
  b.col([0.16, 0.1, 0.05]).bar(0, 0.36, 0, 0, 0.66, 0, 0.01, 5);
  b.col([0.45, 0.04, 0.03]).at(0.07, 0.61, 0).box(0.14, 0.09, 0.008);
  return b.build();
}
export const los = mesh;
