// Strepen en vangrails op de grote wegen, per vak van 125 meter rond de speler. Alles wordt gemeten op het asfalt van de stad zelf, dus elke stad krijgt ze vanzelf.
import * as T from 'three';
import { G, patch, cls, clsTop, tegelOp, ground, addSeg, wegSeg, taak } from '../../kern/core.js';
import { ZIJ } from '../../kern/stad.js';
import { net } from '../net.js';
import { rijbaan } from './rijbaan.js';

const VAK = 125,
  /** wegsoorten met belijning: 0 snelweg, 1 hoofdweg */ GROOT = 1,
  GROEN = new Set([8, 10, 11, 12, 23]),
  /** doorsnede van een vangrail: afstand uit het hart en hoogte */ GOLF = [[0, 0.44], [0.07, 0.5], [0.07, 0.56], [0, 0.6], [0.07, 0.64], [0.07, 0.7], [0, 0.76]]; // prettier-ignore
let scene = null,
  wit,
  staal,
  klok = 0;
/** per vak: de wegen die er beginnen of doorheen lopen, en wat er staat */
const wegen = new Map(),
  staat = new Map();
const sleutel = (i, j) => (i + 4000) * 10000 + j + 4000;

/** zoekt per vak welk stuk van elke grote weg erin ligt, in meters vanaf het begin van die weg */
function verdeel() {
  wegen.clear();
  for (const e of net.E) {
    if (e.k > GROOT || e.L < 12) continue;
    let nu = null,
      stuk = null,
      s = 0;
    e.p.forEach((q, i) => {
      if (i) s += Math.hypot(q[0] - e.p[i - 1][0], q[2] - e.p[i - 1][2]);
      const k = sleutel(Math.floor(q[0] / VAK), Math.floor(q[2] / VAK));
      if (stuk) stuk.tot = s;
      if (k === nu) return;
      nu = k;
      stuk = { e, van: s, tot: s };
      let l = wegen.get(k);
      if (!l) wegen.set(k, (l = []));
      l.push(stuk);
    });
  }
}
const streepVorm = L => {
  const p = [],
    z = [],
    ix = [];
  for (const { breed, punten } of L)
    punten.forEach((q, i) => {
      const y = ground(q.x, q.z, q.y + 1.5).h + 0.03,
        n = p.length / 3;
      p.push(q.x, y, q.z, q.x, y, q.z);
      z.push(q.nx, q.nz, breed / 2, -q.nx, -q.nz, breed / 2);
      if (i) ix.push(n - 2, n, n - 1, n, n + 1, n - 1);
    });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array(p.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); // prettier-ignore
  g.setAttribute('aZ', new T.Float32BufferAttribute(z, 3));
  g.setIndex(ix);
  return g;
};
/** de plaat met golf en om de vier meter een paal; zet meteen de botsing neer */
const railVorm = (R, wie) => {
  const p = [],
    ix = [];
  const vlak = (a, b, c, d) => {
    const n = p.length / 3;
    p.push(...a, ...b, ...c, ...d);
    ix.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  for (const L of R) {
    const H = L.map(q => ground(q.x, q.z, q.y + 1.5).h),
      kop = i => (i === 0 || i === L.length - 1) && !L[i].door;
    // de golf wijst naar de weg; aan het begin en eind zakt de rail in de grond
    const punt = (i, [u, h]) => {
      const q = L[i],
        eind = kop(i) ? 0.62 : 0;
      return [q.x - q.nx * q.k * u, H[i] + h - eind, q.z - q.nz * q.k * u];
    };
    for (let i = 0; i < L.length; i++) {
      const q = L[i],
        b = 0.05,
        top = H[i] + (kop(i) ? 0.1 : 0.72),
        X = q.x + q.nx * q.k * 0.09,
        Z = q.z + q.nz * q.k * 0.09,
        h = (sx, sz, y) => [X + q.nx * sx * b + q.nz * sz * b, y, Z + q.nz * sx * b - q.nx * sz * b];
      for (const [a, c] of [
        [
          [-1, -1],
          [1, -1],
        ],
        [
          [1, -1],
          [1, 1],
        ],
        [
          [1, 1],
          [-1, 1],
        ],
        [
          [-1, 1],
          [-1, -1],
        ],
      ])
        // prettier-ignore
        vlak(h(...a, H[i] - 0.2), h(...c, H[i] - 0.2), h(...c, top), h(...a, top));
      if (!i) continue;
      for (let g = 0; g < GOLF.length - 1; g++) vlak(punt(i - 1, GOLF[g]), punt(i, GOLF[g]), punt(i, GOLF[g + 1]), punt(i - 1, GOLF[g + 1])); // prettier-ignore
      const v = L[i - 1];
      addSeg([v.x, v.z, q.x, q.z, Math.min(H[i], H[i - 1]) - 0.3, Math.max(H[i], H[i - 1]) + 0.8], wie);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
};
function* bouw(k, v) {
  const strepen = [],
    rails = [],
    bezet = new Set();
  for (const { e, van, tot } of wegen.get(k)) {
    const hoog = e.p.some(q => clsTop(q[0], q[2]) && ground(q[0], q[2], q[1] + 1.5).deck),
      asfalt = c => c === 1 || c === 26;
    const U = rijbaan(e.p, {
      van,
      tot,
      isWeg: (x, z) => asfalt(cls(x, z)) || (hoog && asfalt(clsTop(x, z))),
      isBerm: (x, z) => !clsTop(x, z) && GROEN.has(cls(x, z)),
      snel: e.k === 0,
      een: !!e.o,
      rechts: ZIJ > 0,
    });
    for (const s of U.strepen) {
      if (s.deel) {
        // liggen twee wegen op hetzelfde asfalt, dan tekent alleen de eerste de deelstrepen
        const q = s.punten[0],
          h = Math.round(q.x / 6) * 100003 + Math.round(q.z / 6);
        if (bezet.has(h)) continue;
        bezet.add(h);
      }
      strepen.push(s);
    }
    rails.push(...U.rails);
    yield;
    if (staat.get(k) !== v) return;
  }
  const zet = (g, m, schaduw) => {
    const o = new T.Mesh(g, m);
    o.matrixAutoUpdate = false;
    o.receiveShadow = true;
    o.castShadow = schaduw;
    scene.add(o);
    v.o.push(o);
  };
  if (strepen.length) zet(streepVorm(strepen), wit, false);
  if (rails.length) zet(railVorm(rails, 'rail' + k), staal, true);
}
function weg(k) {
  for (const o of staat.get(k).o) {
    scene.remove(o);
    o.geometry.dispose();
  }
  wegSeg('rail' + k);
  staat.delete(k);
}
/** maakt de materialen; na het wegennet aanroepen */
export function buildBelijning(s) {
  scene = s;
  verdeel();
  wit = patch(
    new T.MeshStandardMaterial({
      color: 0xd9dad6,
      roughness: 0.6,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    {
      key: 'streep',
      // van ver wordt een streep nooit smaller dan een beeldpunt, maar wel lichter: dan flikkert hij niet weg
      vHead: 'attribute vec3 aZ; varying vec2 vZ;',
      vBegin: 'float zd=length(position-uCam); float zb=max(aZ.z,zd*uPx.y*.75); vZ=vec2(aZ.z/zb,zd); transformed.xz+=aZ.xy*zb; transformed.y+=zd*.0006;', // prettier-ignore
      fHead: 'varying vec2 vZ;',
      fColor: 'float zs=smoothstep(.22,.60,vn(vW.xz*7.)*.6+vn(vW.xz*23.)*.4); diffuseColor.rgb*=mix(1.,.74+.26*zs,smoothstep(60.,10.,vZ.y)); diffuseColor.a=min(1.,vZ.x*1.25)*(1.-uSnow*.8);', // prettier-ignore
    }
  );
  staal = patch(new T.MeshStandardMaterial({ color: 0x8b9094, roughness: 0.42, metalness: 0.6, side: T.DoubleSide }), {
    key: 'vangrail',
  });
}
/** houdt de vakken rond de speler bij */
export function updateBelijning(dt, x, z) {
  if (!scene || (klok -= dt) > 0) return;
  klok = 0.5;
  const ver = G.q?.simpel ? 260 : 520,
    n = Math.ceil(ver / VAK),
    ci = Math.floor(x / VAK),
    cj = Math.floor(z / VAK);
  for (const [k, v] of staat) if (Math.hypot(v.x - x, v.z - z) > ver + VAK * 1.6) weg(k);
  for (let i = ci - n; i <= ci + n; i++)
    for (let j = cj - n; j <= cj + n; j++) {
      const k = sleutel(i, j),
        mx = (i + 0.5) * VAK,
        mz = (j + 0.5) * VAK;
      if (staat.has(k) || !wegen.has(k) || Math.hypot(mx - x, mz - z) > ver) continue;
      /* pas als ook de randen geladen zijn: een halve weg meet verkeerd */ const r = VAK / 2 + 36;
      if (![[0, 0], [r, r], [-r, r], [r, -r], [-r, -r]].every(([a, b]) => tegelOp(mx + a, mz + b))) continue; // prettier-ignore
      const v = { x: mx, z: mz, o: [] };
      staat.set(k, v);
      taak(bouw(k, v), null, { x: mx, z: mz });
    }
}
