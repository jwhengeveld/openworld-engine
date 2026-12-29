// Hoe een stuk straat eruitziet: de kleur en een plat vlak dat op de echte straat aansluit.
import * as T from 'three';
import { gLay, gSc } from './tegel.js';
import { scene } from './world.js';
import { groundMat } from './grond.js';
import { woorden } from './stroom.js';

/** kleur van het dichtstbijzijnde punt met klasse c, om een eigen stuk straat te laten aansluiten; alleen binnen opTegel, daarna zijn de punten weg */
export function straatkleur(t, x, z, c) {
  const v = t.grond.v,
    S = new Int16Array(v),
    U = new Uint8Array(v),
    X = (x - t.ox) * 100,
    Y = (t.oz - z) * 100;
  let b = null,
    bd = 1e12;
  for (let i = 0; i < U.length; i += 16) {
    if (U[i + 15] !== c) continue;
    const d = (S[i / 2] - X) ** 2 + (S[i / 2 + 1] - Y) ** 2;
    if (d < bd) {
      bd = d;
      b = i;
    }
  }
  return b === null
    ? { kl: [120, 118, 112], hoek: 0, c }
    : { kl: [U[b + 12], U[b + 13], U[b + 14]], hoek: U[b + 11], c };
}
/** Eigen stukken straat in hetzelfde materiaal als de tegel t: L = [{ x0, x1, z0, z1, h, c, kl }], met klasse c en kleur kl (0..255). laag en schaal horen bij de klasse (zie tegel.js). */
export function straatvlak(t, L) {
  const v = new ArrayBuffer(L.length * 64),
    S = new Int16Array(v),
    U = new Uint8Array(v),
    B = new Int8Array(v),
    ix = new Uint16Array(L.length * 6);
  let y0 = 1e9,
    y1 = -1e9;
  L.forEach((q, i) => {
    [
      [q.x0, q.z0],
      [q.x1, q.z0],
      [q.x1, q.z1],
      [q.x0, q.z1],
    ].forEach(([x, z], k) => {
      const n = i * 4 + k,
        b = n * 16;
      S[n * 8] = Math.round((x - t.ox) * 100);
      S[n * 8 + 1] = Math.round((t.oz - z) * 100);
      S[n * 8 + 2] = Math.round(q.h * 100);
      U[b + 6] = gLay[q.c];
      U[b + 7] = gSc[q.c] * 20;
      B[b + 10] = 127;
      U[b + 11] = q.hoek || 0;
      U.set(q.kl, b + 12);
      U[b + 15] = q.c + 64; /* +64: eigen vlak, de gaten in de grond gelden hier niet */
    });
    const o = i * 4;
    ix.set([o, o + 2, o + 1, o, o + 3, o + 2], i * 6);
    y0 = Math.min(y0, q.h);
    y1 = Math.max(y1, q.h);
  });
  const g = woorden(v, ix, [
    ['position', 2],
    ['normal', 2],
  ]);
  g.boundingSphere = new T.Sphere(new T.Vector3(), 400);
  const m = new T.Mesh(g, groundMat);
  m.position.set(t.ox, 0, t.oz);
  m.updateMatrix();
  m.matrixAutoUpdate = false;
  m.receiveShadow = true;
  m.layers.enable(1);
  m.layers.enable(4);
  scene.add(m);
  t.m.push(m);
  return m;
}
