// De rand van de stad: een tegel op de gemeentegrens is maar half gevuld. Hier komt gewone grond waar de kaart leeg is, zodat de stad niet ophoudt bij een afgrond.
import * as T from 'three';
import { TEGEL, ground } from '../kern/core.js';
import { opTegel, afTegel, scene } from './world.js';

const N = 100, // vakjes van 2,5 meter
  STAP = TEGEL / N;
let mat = null;
const staat = new Map();

/** is de tegel op punt (i, j) van het raster leeg? */
const leeg = (t, i, j) => !t.klas[Math.min(499, j * 5) * 500 + Math.min(499, i * 5)];

function vul(t) {
  if (!mat || !t.klas || staat.has(t.k)) return;
  const L = new Uint8Array((N + 1) * (N + 1));
  let n = 0;
  for (let j = 0, k = 0; j <= N; j++) for (let i = 0; i <= N; i++, k++) n += L[k] = leeg(t, i, j) ? 1 : 0;
  if (n < 12) return;
  const x0 = t.ix * TEGEL,
    z0 = -(t.iy + 1) * TEGEL,
    nr = new Int32Array(L.length).fill(-1),
    P = [],
    I = [],
    punt = (i, j) => {
      const k = j * (N + 1) + i;
      if (nr[k] < 0) {
        nr[k] = P.length / 3;
        const x = x0 + i * STAP,
          z = z0 + j * STAP;
        /* onder de echte grond schuift hij een stukje weg */ P.push(x, ground(x, z, -50).h - (L[k] ? 0.02 : 0.35), z);
      }
      return nr[k];
    };
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const k = j * (N + 1) + i;
      if (!(L[k] | L[k + 1] | L[k + N + 1] | L[k + N + 2])) continue;
      const a = punt(i, j),
        b = punt(i + 1, j),
        c = punt(i, j + 1),
        d = punt(i + 1, j + 1);
      I.push(a, c, b, b, c, d);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  const m = new T.Mesh(g, mat);
  m.receiveShadow = true;
  m.matrixAutoUpdate = false;
  m.layers.enable(1);
  scene.add(m);
  staat.set(t.k, m);
}
/** zet de opvulling klaar; `stof` is het materiaal van de verre grond, zonder wegzakken */
export function buitenRand(stof) {
  mat = stof;
  opTegel.push(vul);
  afTegel.push(t => {
    const m = staat.get(t.k);
    if (!m) return;
    scene.remove(m);
    m.geometry.dispose();
    staat.delete(t.k);
  });
}
