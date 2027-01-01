// Onweer: af en toe een schicht ergens rond de stad, een zachte lichte gloed in de wolken, en de donder zo veel later als hij ver weg is.
import * as T from 'three';
import { G, terrain } from '../kern/core.js';
import { W, season } from '../beeld/weer.js';
import { schicht, gloed, MEESTE } from './bliksem.js';
import { donder } from '../geluid/donder.js';

const P = new Float32Array(MEESTE * 18),
  K = new Float32Array(MEESTE * 18),
  GELUID = 343;
let lijn = null,
  t = 9, // seconden sinds de laatste inslag
  wacht = 0,
  was = false;

/** maakt de ene schicht die steeds opnieuw gebruikt wordt */
export function buildOnweer(scene) {
  const g = new T.BufferGeometry(),
    I = new Uint16Array(MEESTE * 12);
  for (let i = 0; i < MEESTE; i++)
    I.set(
      [0, 1, 3, 3, 1, 4, 1, 2, 4, 4, 2, 5].map(k => i * 6 + k),
      i * 12
    );
  g.setAttribute('position', new T.BufferAttribute(P, 3));
  g.setAttribute('color', new T.BufferAttribute(K, 3));
  g.setIndex(new T.BufferAttribute(I, 1));
  g.setDrawRange(0, 6);
  lijn = new T.Mesh(
    g,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      fog: false,
    })
  );
  lijn.frustumCulled = false;
  lijn.visible = false;
  lijn.name = 'bliksem';
  scene.add(lijn);
}
/** laat het inslaan op ver meter afstand, in richting kant (straal); zonder waarden kiest hij zelf */
export function sla(ver = 500 + Math.random() * 1900, kant = Math.random() * 2 * Math.PI) {
  if (!lijn) return;
  const o = G.eye,
    x = o.x + Math.cos(kant) * ver,
    z = o.z + Math.sin(kant) * ver,
    y = terrain(x, z),
    h = 420 + Math.random() * 160,
    w = kant + 1.57 * (Math.random() < 0.5 ? -1 : 1),
    L = schicht([x + Math.cos(w) * h * 0.3, y + h, z + Math.sin(w) * h * 0.3], [x, y, z]);
  for (let i = 0; i < L.length; i++) {
    /* elk stukje is een smal lint dat naar het oog kijkt; bovenin komt de schicht uit de wolk op */ const [a, b, kr] =
        L[i],
      k = kr * Math.min(1, 0.03 + (y + h - a[1]) / (h * 0.16)),
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2],
      ex = o.x - a[0],
      ey = o.y - a[1],
      ez = o.z - a[2];
    let nx = dy * ez - dz * ey,
      ny = dz * ex - dx * ez,
      nz = dx * ey - dy * ex;
    const s = (ver * 0.0036 * (0.3 + 0.7 * k)) / (Math.hypot(nx, ny, nz) || 1);
    nx *= s;
    ny *= s;
    nz *= s;
    /* het hart is fel, naar de randen dooft het uit: een harde rand krijgt van de verscherping een donkere zoom */ for (
      let q = 0;
      q < 6;
      q++
    ) {
      const e = q < 3 ? a : b,
        m = (q % 3) - 1,
        f = m ? 0 : k,
        o = i * 18 + q * 3;
      P[o] = e[0] + nx * m;
      P[o + 1] = e[1] + ny * m;
      P[o + 2] = e[2] + nz * m;
      K[o] = 0.8 * f;
      K[o + 1] = 0.86 * f;
      K[o + 2] = f;
    }
  }
  const g = lijn.geometry;
  g.setDrawRange(0, L.length * 12);
  g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
  t = 0;
  donder(ver / GELUID, Math.min(1, 700 / ver));
}
/** elk beeld, voor de lucht wordt bijgewerkt: W.flits zegt hoe licht de wolken zijn */
export function stapOnweer(dt) {
  const aan = W.storm > 0.5 && !season.wit;
  if (aan && !was) wacht = 2 + Math.random() * 3;
  was = aan;
  t += dt;
  if (aan && (wacht -= dt) < 0) {
    wacht = 9 + Math.random() * 16;
    sla();
  }
  const q = gloed(t);
  W.flits = q.lucht;
  if (!lijn) return;
  lijn.visible = q.schicht > 0.01;
  if (lijn.visible) lijn.material.color.setScalar(q.schicht * 14);
}
