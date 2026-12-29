// Linten in de lucht: airshowrook en damp van vleugeltippen. Per lint een ring van punten, alles in één tekenopdracht.
// Naar jet-effects.js uit slop-singapore (MIT, © 2026 Mr.doob).
import * as T from 'three';
let rand;
const zacht = () => {
  if (rand) return rand;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 4;
  const g = c.getContext('2d'),
    l = g.createLinearGradient(0, 0, 64, 0);
  l.addColorStop(0, '#fff0');
  l.addColorStop(0.3, '#fffb');
  l.addColorStop(0.5, '#fff');
  l.addColorStop(0.7, '#fffb');
  l.addColorStop(1, '#fff0');
  g.fillStyle = l;
  g.fillRect(0, 0, 64, 4);
  rand = new T.CanvasTexture(c);
  rand.colorSpace = T.SRGBColorSpace;
  return rand;
};
/** rookslierten in de lucht: per lint een ring van punten die na verloop verdwijnen */
export class Linten {
  /** kleuren: per lint [r, g, b]; n punten met `stap` seconden ertussen; breedte(leeftijd) in meters; dekking 0..1 */
  constructor(
    scene,
    kleuren,
    { n = 90, stap = 0.08, breedte = t => 0.3 + Math.sqrt(t) * 0.9, dekking = 0.8, wind = [0.9, -0.15, 0.5] } = {}
  ) {
    this.n = n;
    this.stap = stap;
    this.leven = n * stap;
    this.br = breedte;
    this.dek = dekking;
    this.wind = wind;
    this.t = 0;
    this.L = kleuren.map(k => ({
      k,
      p: new Float32Array(n * 3),
      o: new Float32Array(n).fill(1e9),
      s: new Float32Array(n),
      h: 0,
      aan: false,
    }));
    const m = kleuren.length,
      g = new T.BufferGeometry(),
      I = [],
      U = new Float32Array(m * n * 4),
      attr = (q, a) => {
        const b = new T.BufferAttribute(new Float32Array(m * n * 2 * q), q);
        b.setUsage(T.DynamicDrawUsage);
        g.setAttribute(a, b);
        return b;
      };
    this.P = attr(3, 'position');
    this.C = attr(4, 'color');
    for (let l = 0; l < m; l++)
      for (let i = 0; i < n; i++) {
        const v = (l * n + i) * 2;
        U.set([0, i / n, 1, i / n], v * 2);
        if (i < n - 1) I.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      }
    g.setAttribute('uv', new T.BufferAttribute(U, 2));
    g.setIndex(I);
    this.mesh = new T.Mesh(
      g,
      new T.MeshBasicMaterial({
        map: zacht(),
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      })
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 3;
    scene.add(this.mesh);
  }
  wis() {
    for (const l of this.L) {
      l.o.fill(1e9);
      l.aan = false;
    }
    this.mesh.visible = false;
  }
  /** bron(i, uit) zet de plek van lint i in uit; kracht 0..1 */
  stapVoort(dt, oog, bron, kracht) {
    this.t += dt;
    const nieuw = this.t >= this.stap;
    if (nieuw) this.t %= this.stap;
    let zicht = false;
    const n = this.n,
      P = this.P.array,
      C = this.C.array;
    this.L.forEach((l, li) => {
      for (let i = 0; i < n; i++) {
        l.o[i] += dt;
        l.p[i * 3] += this.wind[0] * dt;
        l.p[i * 3 + 1] += this.wind[1] * dt;
        l.p[i * 3 + 2] += this.wind[2] * dt;
      }
      if (nieuw || (!l.aan && kracht > 0.01)) {
        l.h = (l.h + 1) % n;
        l.o[l.h] = 0;
        l.s[l.h] = 0;
      }
      bron(li, B);
      l.p[l.h * 3] = B.x;
      l.p[l.h * 3 + 1] = B.y;
      l.p[l.h * 3 + 2] = B.z;
      l.o[l.h] = 0;
      l.s[l.h] = kracht;
      l.aan = kracht > 0.01;
      for (let k = 0; k < n; k++) {
        const i = (l.h - k + n) % n,
          a = i * 3,
          b = (k ? (i + 1) % n : (i - 1 + n) % n) * 3,
          v = (li * n + k) * 2,
          oud = l.o[i],
          lv = Math.max(0, 1 - oud / this.leven);
        D.set(l.p[b] - l.p[a], l.p[b + 1] - l.p[a + 1], l.p[b + 2] - l.p[a + 2]);
        if (k === 0) D.negate();
        Z.set(oog.x - l.p[a], oog.y - l.p[a + 1], oog.z - l.p[a + 2]).cross(D);
        const q = Z.length(),
          w = q > 1e-5 && lv > 0 ? this.br(oud) / q : 0,
          dek = lv > 0 ? l.s[i] * this.dek * lv ** 1.4 * Math.min(1, 0.25 + oud * 6) : 0;
        if (dek > 0.004) zicht = true;
        for (let s = 0; s < 2; s++) {
          const f = (s ? 1 : -1) * w,
            j = (v + s) * 3,
            c = (v + s) * 4;
          P[j] = l.p[a] + Z.x * f;
          P[j + 1] = l.p[a + 1] + Z.y * f;
          P[j + 2] = l.p[a + 2] + Z.z * f;
          C[c] = l.k[0];
          C[c + 1] = l.k[1];
          C[c + 2] = l.k[2];
          C[c + 3] = dek;
        }
      }
    });
    this.mesh.visible = zicht;
    if (zicht) {
      this.P.needsUpdate = true;
      this.C.needsUpdate = true;
    }
  }
}
const B = new T.Vector3(),
  D = new T.Vector3(),
  Z = new T.Vector3();
