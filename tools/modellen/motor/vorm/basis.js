// Basisvormen waar de motor uit is opgebouwd: staven, blokken, buizen en gedraaide delen, met hun kleuren en afwerking.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const box = (x, y, z, bevel = 0) =>
  bevel ? new RoundedBoxGeometry(x, y, z, 1, bevel) : new THREE.BoxGeometry(x, y, z);
export const axle = (r, width) => new THREE.CylinderGeometry(r, r, width, 16).rotateZ(Math.PI / 2);
export const oval = (w, h, d) => new THREE.SphereGeometry(1, 20, 12).scale(w, h, d);
export function rod(r, a, b, tap = r) {
  const start = new THREE.Vector3(...a),
    end = new THREE.Vector3(...b);
  const dir = end.clone().sub(start);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  return new THREE.CylinderGeometry(tap, r, dir.length(), 12)
    .applyQuaternion(q)
    .translate(...start.lerp(end, 0.5).toArray());
}
export const tube = (r, ...points) =>
  new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))),
    points.length * 4,
    r,
    8,
    false
  );

export const paint = 0x11615b,
  gold = 0xd5a663,
  steel = 0x899097,
  alloy = 0xc3c8c9,
  caseBlack = 0x31363c,
  ink = 0x16191e,
  rubber = 0x222428;
/** ruwheid en metaal per afwerking */
export const finishes = [
  [0.48, 0.39], // castings
  [0.2, 0.4], // enamel
  [0.29, 0.8], // brightwork
  [0.77, 0.025], // seat, tyres and seals
  [0.17, 0.58], // glass
];
export const enamel = 1,
  machined = 2,
  matte = 3,
  glass = 4;
// Cross sections run left to right, rows run along the part. Sharing
// vertices around closed profiles gives a continuous reflection at the seam.
export function skin(rows, cols, point, loopRows = false, loopCols = false) {
  const xyz = [],
    index = [];
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      xyz.push(...point(i, j));
      if ((!loopRows && i === rows - 1) || (!loopCols && j === cols - 1)) continue;
      const a = i * cols,
        b = ((i + 1) % rows) * cols,
        k = (j + 1) % cols;
      index.push(a + j, b + j, a + k, a + k, b + j, b + k);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(rows * cols * 2), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// Stations are [longitudinal position, half-width, bottom, crown] in metres.
export function shell(stations, n = 20, exponent = 0.67) {
  const round = x => Math.sign(x) * Math.abs(x) ** exponent;
  return skin(
    stations.length,
    n,
    (i, j) => {
      const [z, w, b, t] = stations[i],
        a = (2 * Math.PI * j) / n;
      return [w * round(Math.sin(a)), (t + b + (t - b) * round(Math.cos(a))) / 2, z];
    },
    false,
    true
  );
}

export function lathe(profile, n, start = 0, arc = 2 * Math.PI) {
  const closed = arc === 2 * Math.PI;
  return skin(
    closed ? n : n + 1,
    profile.length,
    (i, j) => {
      const [x, r] = profile[j],
        a = start + (arc * i) / n;
      return [x, r * Math.cos(a), r * Math.sin(a)];
    },
    closed
  );
}

export const disc = (r, h, n = 32) => new THREE.CylinderGeometry(r, r, h, n);
export const nut = (r, h) => disc(r, h, 6);
export const bolt = (r, h) => nut(r, h).rotateZ(Math.PI / 2);
