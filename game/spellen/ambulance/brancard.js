// De brancard van de ambulance: het model (dezelfde vorm en kleuren als de brancard in de wagen) en het in- en uitrijden door de achterdeuren.
import * as T from 'three';
import { GB, propMat } from '../../engine/bouw/geo.js';
import { ground, clamp } from '../../engine/kern/core.js';

const DEK = 0.69, // hoogte van het gele frame als de poten uitgeklapt zijn
  BINNEN = { u: -1.95, v: 0.1, y: 0.33 }, // waar hij in de wagen staat: langs de wagen, opzij en hoeveel hoger dan op straat
  DUUR = 1.15; // seconden in- of uitrijden
/** zo ver achter het midden van de wagen staat hij als hij eruit is */
export const ACHTER = 5.1;
const GEEL = 0xe0a100,
  STAAL = 0x9aa1a8,
  ZWART = 0x17181a;

/** het model: een groep met het bed en, los daarvan, de poten die inklappen */
export function maakBrancard() {
  const bed = new GB(),
    poot = new GB(),
    blok = (g, w, h, d, x, y, z, rz = 0) => g.at(x, y, z, 0, 0, rz).add(new T.BoxGeometry(w, h, d)),
    buis = (g, r, l, x, y, z, rx = 0, rz = 0) => g.at(x, y, z, rx, 0, rz).add(new T.CylinderGeometry(r, r, l, 8));
  bed.col(GEEL).mat(0.4, 0.1);
  blok(bed, 1.96, 0.05, 0.56, 0, 0, 0);
  for (const z of [-0.25, 0.25])
    for (const k of [-1, 1]) blok(bed, 0.16, 0.03, 0.03, k * 1.03, 0.04, z * 0.94, k * 0.28);
  bed.col(0x2b456f).mat(0.65);
  blok(bed, 1.9, 0.09, 0.52, 0, 0.07, 0);
  bed.col(0xe6e9ec).mat(0.8);
  blok(bed, 0.3, 0.07, 0.4, -0.78, 0.145, 0);
  blok(bed, 0.95, 0.02, 0.53, 0.42, 0.122, 0);
  bed.col(ZWART).mat(0.6);
  for (const x of [0.12, 0.62]) blok(bed, 0.06, 0.014, 0.545, x, 0.134, 0);
  for (const k of [-1, 1]) buis(bed, 0.014, 0.46, k * 1.1, 0.062, 0, Math.PI / 2);
  bed.col(STAAL).mat(0.35, 0.8);
  for (const z of [-0.29, 0.29]) {
    buis(bed, 0.012, 0.86, 0.1, 0.24, z, 0, Math.PI / 2);
    for (const x of [-0.32, 0.1, 0.52]) buis(bed, 0.01, 0.23, x, 0.125, z);
  }
  // de poten: twee gekruiste paren met dwarsbuizen, en vier zwenkwielen
  poot.col(STAAL).mat(0.35, 0.8);
  const l = Math.hypot(1.3, DEK - 0.16),
    a = Math.atan2(DEK - 0.16, 1.3);
  for (const z of [-0.24, 0.24])
    for (const k of [-1, 1]) blok(poot, l, 0.035, 0.03, 0, -(DEK - 0.16) / 2 - 0.02, z + k * 0.018, k * a);
  for (const x of [-0.65, 0.65]) buis(poot, 0.014, 0.48, x, -DEK + 0.15, 0, Math.PI / 2);
  for (const x of [-0.65, 0.65])
    for (const z of [-0.25, 0.25]) {
      poot.col(STAAL).mat(0.35, 0.8);
      blok(poot, 0.05, 0.1, 0.05, x, -DEK + 0.14, z);
      poot.col(ZWART).mat(0.7);
      buis(poot, 0.08, 0.045, x, -DEK + 0.08, z, Math.PI / 2);
    }
  const g = new T.Group(),
    b = new T.Mesh(bed.build(), propMat()),
    p = new T.Mesh(poot.build(), propMat());
  b.castShadow = p.castShadow = true;
  b.position.y = p.position.y = DEK;
  g.add(b, p);
  g.userData.poten = p;
  return g;
}
/** een nieuwe rit van de brancard: hij staat nog in wagen w */
export function nieuwBed(w) {
  const bed = { in: 1, x: w.x, z: w.z, y: w.y || 0, h: w.h, dy: 0 };
  leg(bed, w);
  return bed;
}
/** bed.in: 1 = in de wagen, 0 = achter de wagen op straat */
function leg(bed, w) {
  const k = bed.in * bed.in * (3 - 2 * bed.in),
    u = -ACHTER + (BINNEN.u + ACHTER) * k,
    v = BINNEN.v * k,
    c = Math.cos(w.h),
    s = Math.sin(w.h);
  bed.x = w.x + c * u + s * v;
  bed.z = w.z - s * u + c * v;
  const op = clamp((k - 0.04) / 0.3, 0, 1), // de poten klappen in zodra het voorste eind op de vloer van de wagen rust
    vloer = w.y || ground(w.x, w.z, 2.5).h;
  bed.dy = BINNEN.y * op;
  bed.y = ground(bed.x, bed.z, vloer + 1).h * (1 - op) + vloer * op + bed.dy;
}
/** schuift de brancard naar buiten (kant -1) of naar binnen (1); geeft true als hij er is */
export function schuif(bed, w, kant, dt) {
  bed.in = clamp(bed.in + (kant * dt) / DUUR, 0, 1);
  if (kant > 0) {
    const d = Math.atan2(Math.sin(2 * (w.h - bed.h)), Math.cos(2 * (w.h - bed.h))) / 2; // recht achter de wagen, hoofd- of voeteneind voor
    bed.h += d * Math.min(1, dt * 9);
  }
  leg(bed, w);
  return bed.in === (kant > 0 ? 1 : 0);
}
/** het model op de plek van het bed zetten */
export function toonBed(g, bed) {
  g.position.set(bed.x, bed.y, bed.z);
  g.rotation.y = bed.h;
  g.userData.poten.scale.y = 1 - 0.72 * clamp(bed.dy / BINNEN.y, 0, 1);
}
