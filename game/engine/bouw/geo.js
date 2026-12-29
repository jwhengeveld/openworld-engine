// Bouwdoos voor modellen: alles is procedureel, met kleur, ruwheid/metaal en lichtgevende delen per hoekpunt.
import * as T from 'three';
import { G, patch, Veel } from '../kern/core.js';
import { STAD } from '../kern/stad.js';
const V = T.Vector3,
  PI4 = Math.PI / 4;
/** telefoonstand: ronde vormen met de helft van de vlakjes. Ingewikkelde modellen worden zo een derde tot de helft lichter, om te bouwen en om te tekenen */ const rond =
  (n, min) => (G.q?.simpel ? Math.max(min, Math.min(n, Math.ceil(n * 0.55))) : n);
/** bouwer die vormen met kleur, ruwheid en lichtsterkte samenvoegt tot één geometrie */
export class GB {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.r = [];
    this.a = [];
    this.i = [];
    this.part = 0;
    this.col([0.5, 0.5, 0.5]);
    this.mat(0.6, 0, 0);
    this.m = new T.Matrix4();
  }
  col(c) {
    this.cc = typeof c === 'number' ? new T.Color(c).toArray() : c;
    return this;
  }
  mat(r, m = 0, e = 0) {
    this.rm = [r, m, e];
    return this;
  }
  at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    this.m.compose(new V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new V(s, s, s));
    return this;
  }
  add(g) {
    const o = this.p.length / 3,
      P = g.attributes.position,
      N = g.attributes.normal,
      v = new V(),
      nm = new T.Matrix3().getNormalMatrix(this.m);
    for (let k = 0; k < P.count; k++) {
      v.fromBufferAttribute(P, k).applyMatrix4(this.m);
      this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize();
      this.n.push(v.x, v.y, v.z);
      this.c.push(...this.cc);
      this.r.push(...this.rm);
      this.a.push(this.part);
    }
    if (g.index) for (const k of g.index.array) this.i.push(k + o);
    else for (let k = 0; k < P.count; k++) this.i.push(k + o);
    return this;
  }
  leafQ(o, q, w, l, n) {
    const v = new V(),
      i0 = this.p.length / 3;
    for (const [a, c, e] of [
      [0, -l * 0.5, 0],
      [w * 0.55, 0, -w * 0.15],
      [0, l * 0.5, w * 0.1],
      [-w * 0.55, 0, -w * 0.15],
    ]) {
      v.set(a, c, e).applyQuaternion(q).add(o);
      this.p.push(v.x, v.y, v.z);
      this.n.push(n.x, n.y, n.z);
      this.c.push(...this.cc);
      this.r.push(...this.rm);
      this.a.push(this.part);
    }
    this.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3, i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2);
    return this;
  }
  box(w, h, d) {
    return this.add(new T.BoxGeometry(w, h, d));
  }
  cyl(r0, r1, h, s = 10, open = false) {
    return this.add(new T.CylinderGeometry(r0, r1, h, s <= 4 ? s : rond(s, r0 < 0.03 && r1 < 0.03 ? 3 : 5), 1, open));
  }
  sph(r, a = 12, b = 8) {
    return this.add(new T.SphereGeometry(r, rond(a, 5), rond(b, 4)));
  }
  tor(r, t, a = 6, b = 24) {
    return this.add(new T.TorusGeometry(r, t, rond(a, 3), rond(b, 8)));
  }
  cap(r, l, a = 4, b = 10) {
    return this.add(new T.CapsuleGeometry(r, l, rond(a, 2), rond(b, 5)));
  }
  bar(x0, y0, z0, x1, y1, z1, r = 0.015, s = 6) {
    const a = new V(x0, y0, z0),
      b = new V(x1, y1, z1),
      d = b.clone().sub(a),
      L = d.length();
    this.m.compose(
      a.add(b).multiplyScalar(0.5),
      new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.normalize()),
      new V(1, 1, 1)
    );
    return this.cyl(r, r, L, s);
  }
  grid(rows, f) {
    const nr = rows.length,
      nc = rows[0].length,
      g = new T.BufferGeometry(),
      p = [],
      ix = [];
    for (const r of rows) for (const q of r) p.push(...q);
    for (let i = 0; i < nr - 1; i++)
      for (let j = 0; j < nc - 1; j++) {
        const a = i * nc + j,
          b = a + 1,
          c = a + nc,
          d = c + 1;
        f ? ix.push(a, b, c, b, d, c) : ix.push(a, c, b, b, c, d);
      }
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    return this.add(g);
  }
  /** blok met afgeronde randen: kussens, stoelen, kappen */
  rbox(w, h, d, r = 0.03, n = 3) {
    if (G.q?.simpel) n = 1;
    r = Math.min(r, w / 2, h / 2, d / 2);
    const g = new T.BoxGeometry(w, h, d, n * 2 + 1, n * 2 + 1, n * 2 + 1),
      P = g.attributes.position,
      N = g.attributes.normal,
      H = [w / 2, h / 2, d / 2],
      v = [0, 0, 0],
      q = [0, 0, 0],
      m = 2 * n + 1;
    for (let i = 0; i < P.count; i++) {
      v[0] = P.getX(i);
      v[1] = P.getY(i);
      v[2] = P.getZ(i);
      for (let k = 0; k < 3; k++) {
        const t = Math.round(((v[k] / H[k]) * 0.5 + 0.5) * m),
          e = t <= n ? -1 : 1,
          u = t <= n ? 1 - t / n : (t - n - 1) / n;
        q[k] = e * (H[k] - r + r * Math.tan(u * PI4));
        v[k] = Math.max(-H[k] + r, Math.min(H[k] - r, q[k]));
      }
      const x = q[0] - v[0],
        y = q[1] - v[1],
        z = q[2] - v[2],
        L = Math.hypot(x, y, z) || 1;
      P.setXYZ(i, v[0] + (x / L) * r, v[1] + (y / L) * r, v[2] + (z / L) * r);
      N.setXYZ(i, x / L, y / L, z / L);
    }
    return this.add(g);
  }
  /** gebogen blad met nerf: van voet o, richting h, helling t, lengte l en breedte w; buig = hoeveel de punt zakt */
  blad(o, h, t, l, w, buig = 0.8, vouw = 0.25, n = 5) {
    const c = Math.cos(h),
      s = Math.sin(h),
      i0 = this.p.length / 3;
    let x = 0,
      y = 0,
      a = t;
    for (let k = 0; k <= n; k++) {
      const u = k / n,
        b = w * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + u * 0.94) ** 0.72), 0.9) * 0.5,
        ny = Math.cos(a),
        nx = -Math.sin(a),
        P = (e, z) => {
          this.p.push(o[0] + c * (x + nx * e) - s * z, o[1] + y + ny * e, o[2] + s * (x + nx * e) + c * z);
          const q = Math.sign(z) * vouw;
          this.n.push(c * nx + s * q, ny, s * nx - c * q);
          this.c.push(...this.cc.map(v => v * (z ? 1 : 1.25)));
          this.r.push(...this.rm);
          this.a.push(this.part);
        };
      P(b * vouw, -b);
      P(0, 0);
      P(b * vouw, b);
      if (k < n) {
        const j = i0 + k * 3;
        for (const q of [0, 1]) this.i.push(j + q, j + q + 1, j + q + 3, j + q + 1, j + q + 4, j + q + 3);
      }
      x += (Math.cos(a) * l) / n;
      y += (Math.sin(a) * l) / n;
      a -= (buig * 2 * (u + 0.2)) / n;
    }
    return this;
  }
  build() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aRM', new T.Float32BufferAttribute(this.r, 3));
    g.setAttribute('aP', new T.Float32BufferAttribute(this.a, 1));
    g.setIndex(this.i);
    return g;
  }
}
let pm;
/** geeft het gedeelde materiaal voor losse voorwerpen, gemaakt bij eerste gebruik */
export const propMat = () =>
  (pm ||= patch(new T.MeshStandardMaterial({ vertexColors: true }), {
    key: 'prop',
    vHead: 'attribute vec3 aRM; varying vec3 vRM;',
    vBegin: 'vRM=aRM;',
    fHead: 'varying vec3 vRM;',
    fColor: 'diffuseColor.rgb*=.86+.28*fbm(vW.xz*2.+vW.y*1.7);',
    fRough: 'roughnessFactor=mix(vRM.x,vRM.x*.5,uWet);',
    fEmis:
      'metalnessFactor=vRM.y; totalEmissiveRadiance+=vColor.rgb*(vRM.z>.5?max(uNight*step(vRM.z,1.5),step(1.5,vRM.z))*(vRM.z>2.5?1.6:7.):0.); totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,.7);',
  }));

/** Veel dezelfde dingen: alleen wat rond de camera staat wordt getekend. Een ding is [x, y, z, richting, maat, kleur]; `uit` op zo'n rijtje verbergt het. */
export class Scatter {
  constructor(scene, geo, items = [], { R = 220, cap = 400, mat, shadow = true, kleur = false, step = 9 } = {}) {
    this.R = R;
    this.cap = cap;
    this.step = step * (0.8 + Math.random() * 0.4);
    this.c = new Map();
    this.x = this.z = 1e9;
    this.mesh = new Veel(geo, mat || propMat(), cap, { kleur });
    this.mesh.castShadow = shadow;
    if (items.BYTES_PER_ELEMENT)
      for (let i = 0; i < items.length; i += 5) this.add(Array.from(items.subarray(i, i + 5)));
    else for (const q of items) this.add(q);
    scene.add(this.mesh);
    (G.scatters ||= []).push(this);
  }
  k(x, z) {
    return (Math.floor(x / 50) + 1000) * 10000 + Math.floor(z / 50) + 1000;
  }
  add(q) {
    const k = this.k(q[0], q[2]),
      l = this.c.get(k);
    if (l) l.push(q);
    else this.c.set(k, [q]);
    this.x = 1e9;
    G.nieuwDing?.(q, this);
    return q;
  }
  /** een ding ergens anders neerzetten */ verzet(q, x, y, z, h) {
    const l = this.c.get(this.k(q[0], q[2])),
      i = l ? l.indexOf(q) : -1;
    if (i >= 0) l.splice(i, 1);
    q[0] = x;
    q[1] = y;
    q[2] = z;
    q[3] = h;
    q.uit = 0;
    return this.add(q);
  }
  /** een ding voorgoed weghalen */ weg(q) {
    const l = this.c.get(this.k(q[0], q[2])),
      i = l ? l.indexOf(q) : -1;
    if (i >= 0) l.splice(i, 1);
    this.x = 1e9;
  }
  /** alles in een tegel weghalen */ wis(t) {
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 5; j++) this.c.delete(this.k(t.ix * 250 + i * 50 + 25, -(t.iy + 1) * 250 + j * 50 + 25));
    this.x = 1e9;
  }
  near(x, z, r, f) {
    for (let i = Math.floor((x - r) / 50); i <= Math.floor((x + r) / 50); i++)
      for (let j = Math.floor((z - r) / 50); j <= Math.floor((z + r) / 50); j++)
        for (const q of this.c.get((i + 1000) * 10000 + j + 1000) || []) {
          const d = Math.hypot(q[0] - x, q[2] - z);
          if (d < r) f(q, d);
        }
  }
  update(x, z) {
    if (Math.hypot(x - this.x, z - this.z) < this.step) return;
    this.x = x;
    this.z = z;
    const L = [],
      m = this.mesh;
    this.near(x, z, this.R, (q, d) => {
      if (!q.uit) L.push([d, q]);
    });
    if (L.length > this.cap) {
      L.sort((a, b) => a[0] - b[0]);
      L.length = this.cap;
    }
    L.forEach(([, q], i) => {
      m.zet(i, q[0], q[1], q[2], q[3] || 0, q[4] || 1);
      if (m.K) m.K.set(q[5] || WIT3, i * 3);
    });
    m.klaar(L.length);
  }
}
const WIT3 = [1, 1, 1];

// ================= AUTO'S  (lengte langs +x, voorkant +x)
// profiel: [x, onderkant, gordellijn, dak(of motorkap), halve breedte onder, halve breedte dak]
const TYPES = {
  hatch: {
    L: 4.05,
    w: 0.875,
    wr: 0.315,
    ax: [1.27, -1.28],
    nose: 0.775,
    hood: [0.8, 0.97],
    cowl: 0.6,
    roof0: 0.02,
    roof1: -1.35,
    tail: -1.95,
    H: 1.47,
    belt: 0.93,
    rear: 1.0,
  },
  estate: {
    L: 4.62,
    w: 0.91,
    wr: 0.33,
    ax: [1.42, -1.33],
    nose: 0.745,
    hood: [0.77, 0.94],
    cowl: 0.72,
    roof0: 0.06,
    roof1: -1.85,
    tail: -2.22,
    H: 1.47,
    belt: 0.92,
    rear: 1,
  },
  suv: {
    L: 4.42,
    w: 0.93,
    wr: 0.36,
    ax: [1.35, -1.32],
    nose: 0.92,
    hood: [0.95, 1.11],
    cowl: 0.76,
    roof0: 0.16,
    roof1: -1.72,
    tail: -2.1,
    H: 1.66,
    belt: 1.05,
    rear: 1.1,
  },
  van: {
    L: 4.95,
    w: 0.96,
    wr: 0.335,
    ax: [1.62, -1.42],
    nose: 0.93,
    hood: [0.96, 1.18],
    cowl: 1.32,
    roof0: 0.62,
    roof1: -2.4,
    tail: -2.46,
    H: 1.95,
    belt: 1.12,
    rear: 1.2,
  },
};
TYPES.bus = { L: 12, w: 1.27, wr: 0.48, ax: [3.4, -2.9], H: 3.0, big: 1 };
TYPES.truck = { L: 8.4, w: 1.22, wr: 0.48, ax: [2.9, -2.5], H: 3.5, big: 1 };
export { TYPES };
export const carColors = [
  [0.62, 0.63, 0.64],
  [0.62, 0.63, 0.64],
  [0.028, 0.03, 0.034],
  [0.028, 0.03, 0.034],
  [0.1, 0.105, 0.115],
  [0.1, 0.105, 0.115],
  [0.27, 0.28, 0.3],
  [0.27, 0.28, 0.3],
  [0.72, 0.72, 0.7],
  [0.72, 0.72, 0.7],
  [0.03, 0.07, 0.2],
  [0.035, 0.1, 0.26],
  [0.34, 0.02, 0.02],
  [0.09, 0.02, 0.025],
  [0.05, 0.11, 0.09],
  [0.32, 0.28, 0.22],
  [0.1, 0.22, 0.33],
];
/** kleuren naar hun aandeel op de weg: [r, g, b, aandeel]. Landelijke cijfers van de RDW (Open Data, Gekentekende voertuigen, CC0; tools/bronnen/automix_rdw.py). Een stad mag eigen cijfers geven: stad.json, automix.kleuren */
const AUTOMIX = STAD.automix?.kleuren || [
    [0.62, 0.63, 0.64, 0.1116],
    [0.27, 0.28, 0.3, 0.1116],
    [0.1, 0.105, 0.115, 0.1116],
    [0.028, 0.03, 0.034, 0.2451],
    [0.72, 0.72, 0.7, 0.1562],
    [0.03, 0.07, 0.2, 0.042],
    [0.035, 0.1, 0.26, 0.042],
    [0.1, 0.22, 0.33, 0.042],
    [0.34, 0.02, 0.02, 0.0296],
    [0.09, 0.02, 0.025, 0.0296],
    [0.05, 0.11, 0.09, 0.0305],
    [0.09, 0.05, 0.03, 0.0221],
    [0.75, 0.5, 0.03, 0.0086],
    [0.65, 0.18, 0.02, 0.0069],
    [0.32, 0.28, 0.22, 0.006],
    [0.08, 0.03, 0.12, 0.0037],
    [0.62, 0.58, 0.45, 0.0005],
    [0.6, 0.2, 0.3, 0.0003],
  ],
  AUTOSOM = AUTOMIX.reduce((a, q) => a + q[3], 0);
/** kleur van een gewone auto, met r in 0..1 */ export const autoKleur = r => {
  let a = r * AUTOSOM;
  for (const q of AUTOMIX) if ((a -= q[3]) < 0) return q;
  return AUTOMIX[0];
};

// ================= FIETS (stadsfiets, voorkant +x)
/** bouwt het model van een stadsfiets, met hi met spaken en meer detail */
export function bikeGeo(hi) {
  const b = new GB(),
    r = 0.345,
    s = hi ? 28 : 12;
  for (const x of [0.56, -0.55]) {
    b.part = x > 0 ? 1 : 2;
    b.col([0.02, 0.02, 0.02]).mat(0.85);
    b.at(x, r, 0).tor(r - 0.018, 0.019, hi ? 6 : 4, s);
    if (hi) {
      b.col([0.55, 0.55, 0.56]).mat(0.3, 0.9);
      b.at(x, r, 0).tor(r - 0.045, 0.009, 4, s);
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * 6.283;
        b.bar(x, r, 0, x + Math.cos(a) * (r - 0.045), r + Math.sin(a) * (r - 0.045), 0, 0.0016, 3);
      }
      b.at(x, r, 0, Math.PI / 2).cyl(0.02, 0.02, 0.09, 8);
    }
  }
  b.part = 0;
  b.col([1, 1, 1]).mat(0.35, 0.1);
  const q = hi ? 8 : 4;
  b.bar(0.4, 0.8, 0, -0.1, 0.3, 0, 0.017, q)
    .bar(0.38, 0.72, 0, -0.24, 0.6, 0, 0.015, q)
    .bar(-0.1, 0.28, 0, -0.27, 0.82, 0, 0.016, q)
    .bar(0.36, 0.92, 0, 0.44, 0.66, 0, 0.018, q);
  for (const z of [-0.045, 0.045])
    b.bar(-0.1, 0.29, z, -0.55, r, z, 0.01, 4)
      .bar(-0.24, 0.66, z, -0.55, r, z, 0.009, 4)
      .bar(0.44, 0.66, z, 0.56, r, z, 0.012, 4);
  b.col([0.02, 0.02, 0.02]).mat(0.6);
  b.at(-0.29, 0.9, 0).add(new T.SphereGeometry(0.12, 10, 6).scale(1.15, 0.32, 0.75));
  b.bar(-0.27, 0.8, 0, -0.29, 0.88, 0, 0.012, 4);
  b.col([0.6, 0.6, 0.62]).mat(0.25, 0.9);
  b.bar(0.36, 0.9, 0, 0.33, 1.08, 0, 0.012, 5);
  b.bar(0.33, 1.08, -0.12, 0.16, 1.06, -0.28, 0.01, 5)
    .bar(0.33, 1.08, 0.12, 0.16, 1.06, 0.28, 0.01, 5)
    .bar(0.33, 1.08, -0.12, 0.33, 1.08, 0.12, 0.01, 5);
  b.col([0.03, 0.03, 0.03]).mat(0.8);
  b.bar(0.16, 1.06, -0.28, 0.06, 1.05, -0.3, 0.016, 5).bar(0.16, 1.06, 0.28, 0.06, 1.05, 0.3, 0.016, 5);
  b.col([0.03, 0.03, 0.03]).mat(0.5);
  b.at(-0.33, 0.36, 0.055).box(0.52, 0.1, 0.02);
  for (const z of [-0.06, 0.06]) b.bar(-0.38, 0.72, z, -0.86, 0.72, z, 0.007, 4);
  b.bar(-0.84, 0.72, -0.06, -0.84, 0.72, 0.06, 0.007, 4);
  b.at(-0.55, r, 0).add(new T.TorusGeometry(r + 0.02, 0.02, 3, 14, 2.3).rotateZ(0.55));
  b.at(0.56, r, 0).add(new T.TorusGeometry(r + 0.02, 0.018, 3, 12, 1.9).rotateZ(0.7));
  b.col([1, 0.95, 0.8]).mat(0.2, 0, 1);
  b.at(0.47, 0.86, 0).sph(0.028, 8, 6);
  b.col([1, 0.03, 0.02]).mat(0.3, 0, 1);
  b.at(-0.88, 0.68, 0).box(0.02, 0.04, 0.06);
  b.part = 3;
  b.col([0.1, 0.1, 0.1]).mat(0.5);
  b.bar(-0.1, 0.28, 0.07, 0.06, 0.28, 0.07, 0.01, 4).bar(-0.1, 0.28, -0.07, -0.26, 0.28, -0.07, 0.01, 4);
  b.at(0.07, 0.28, 0.12).box(0.09, 0.02, 0.09);
  b.at(-0.27, 0.28, -0.12).box(0.09, 0.02, 0.09);
  return b.build();
}
