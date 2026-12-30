// De perrons: wat erop staat en waar.
import * as T from 'three';
import { G, patch, plekken } from '../kern/core.js';
import { GB, propMat } from '../bouw/geo.js';
import { LEN, PERRON } from './tramvorm.js';
import { side } from './rijlijn.js';

export const perrons = [];
// ================= perrons: de vloer ligt er al (basisregistratie), hier komt alles wat erop staat
/** zet alles op de perrons, zoals de naamborden, in de scène */
export function platforms(scene) {
  const namen = [...new Set(perrons.map(p => p.n))],
    cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = Math.min(8192, 128 * namen.length); // groter kan de videokaart niet aan (een wereldstad heeft honderden namen)
  const g = cv.getContext('2d'),
    tx = new T.CanvasTexture(cv);
  tx.colorSpace = T.SRGBColorSpace;
  tx.flipY = false;
  tx.anisotropy = 8;
  g.scale(1, cv.height / (128 * namen.length));
  const teken = () => {
    namen.forEach((n, i) => {
      const y = i * 128;
      g.fillStyle = '#ffd200';
      g.fillRect(0, y, 1024, 128);
      g.fillStyle = '#12233f';
      g.fillRect(0, y, 140, 128);
      g.fillStyle = '#ffd200';
      g.font = '800 96px Overpass,Arial';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('T', 70, y + 72);
      g.fillStyle = '#12233f';
      g.font = '700 66px Overpass,Arial';
      g.textAlign = 'left';
      g.fillText(n, 168, y + 70, 830);
    });
    tx.needsUpdate = true;
  };
  teken();
  document.fonts?.ready.then(teken);
  const bm = patch(new T.MeshStandardMaterial({ map: tx, roughness: 0.4 }), {
      key: 'halte',
      snow: '0.',
      fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*(uNight*.5+lampLight(vW,1.));',
    }),
    abri = plekken('abri');
  for (const p of perrons) {
    const b = new GB(),
      t = p.t,
      B = (o, x, y, z, w, h, d) => {
        const c = Math.cos(o.h),
          s = -Math.sin(o.h);
        b.at(o.x + c * x - s * z, o.y + y, o.z + s * x + c * z, 0, o.h, 0).box(w, h, d);
      },
      K = p.kant,
      W = Math.min(p.w1, p.w0 + 5),
      n = Math.max(4, Math.round((p.b - p.a) / 6)),
      dl = (p.b - p.a) / n,
      vp = [],
      vn = [],
      vu = [],
      vi = [],
      rij = namen.indexOf(p.n);
    for (let i = 0; i < n; i++) {
      const o = side(t, p.a + dl * (i + 0.5), (K * (p.w0 + p.w1)) / 2),
        l = dl / 2 + 0.15,
        w = (p.w1 - p.w0) / 2 + 0.05;
      G.plats.push({ x: o.x, z: o.z, c: Math.cos(o.h), s: -Math.sin(o.h), l, w, h: o.y + PERRON, r2: l * l + w * w });
      const e = side(t, p.a + dl * (i + 0.5), K * p.w0);
      b.col([0.3, 0.15, 0.1]).mat(0.9);
      B(e, 0, PERRON - 0.52, K * 0.1, dl + 0.04, 0.72, 0.14);
      /* zijkant onder de rand */ b.col([0.4, 0.39, 0.375]).mat(0.88);
      B(o, 0, PERRON - 0.06, 0, dl + 0.04, 0.12, p.w1 - p.w0);
      b.col([0.27, 0.265, 0.255]).mat(0.95);
      for (
        let v = K * -((p.w1 - p.w0) / 2 - 1.05), q = 0;
        q < 12 && Math.abs(v) < (p.w1 - p.w0) / 2 - 0.1;
        q++, v += K * 0.6
      )
        B(o, 0, PERRON - 0.001, v, dl + 0.04, 0.006, 0.014);
      for (let u = -dl / 2; u < dl / 2 - 0.1; u += dl / Math.round(dl / 0.9))
        B(o, u, PERRON - 0.001, 0, 0.014, 0.006, p.w1 - p.w0);
      /* betontegels met voegen */ b.col([0.62, 0.61, 0.58]).mat(0.75);
      B(e, 0, PERRON - 0.13, K * 0.12, dl + 0.04, 0.3, 0.26);
      b.col([0.8, 0.79, 0.75]).mat(0.7);
      B(e, 0, PERRON + 0.004, K * 0.72, dl + 0.04, 0.02, 0.3);
      if (i % 2 && p.w1 - p.w0 < 7 && !p.eind) {
        const r = side(t, p.a + dl * (i + 0.5), K * (W - 0.12));
        b.col([0.4, 0.41, 0.42]).mat(0.5, 0.5);
        B(r, 0, 0.85, 0, dl, 0.05, 0.05);
        B(r, 0, 1.3, 0, dl, 0.05, 0.05);
        for (const x of [-dl / 2, 0, dl / 2]) B(r, x, 0.8, 0, 0.05, 1.0, 0.05);
      }
    }
    const m0 = (p.a + p.b) / 2;
    let echt = 0;
    for (let i = 0; i < abri.length; i += 5) if (Math.hypot(abri[i] - p.x, abri[i + 2] - p.z) < 48) echt++;
    for (const d of echt ? [] : [-14, 9]) {
      const o = side(t, m0 + d, K * (W - 0.95));
      b.col([0.1, 0.11, 0.12]).mat(0.35, 0.6);
      B(o, 0, 2.75, K * -0.1, 5.2, 0.09, 1.5);
      for (const x of [-2.4, 0, 2.4]) B(o, x, 1.5, K * 0.55, 0.07, 2.4, 0.07);
      b.col([0.6, 0.68, 0.7]).mat(0.05, 0.1);
      B(o, 0, 1.6, K * 0.6, 4.7, 1.7, 0.012);
      b.col([0.25, 0.17, 0.09]).mat(0.7);
      B(o, -0.9, 0.8, K * 0.25, 2.4, 0.06, 0.36);
      for (const x of [-1.9, 0.1]) B(o, x, 0.55, K * 0.25, 0.06, 0.45, 0.3);
    }
    for (const d of [-22, -5, 16]) {
      const o = side(t, m0 + d, K * (p.w0 + 1.6));
      b.col([0.75, 0.52, 0.02]).mat(0.4);
      B(o, 0, 1.05, 0, 0.16, 1.42, 0.28);
      b.col([0.05, 0.05, 0.06]).mat(0.2);
      B(o, -0.085, 1.45, 0, 0.012, 0.24, 0.2);
      b.mat(0.3, 0, 3).col([0.08, 0.6, 0.4]);
      B(o, -0.093, 1.48, 0, 0.006, 0.12, 0.14);
    }
    for (const d of [-26, 2, 26]) {
      const o = side(t, m0 + d, K * (W - 0.5)),
        c = Math.cos(o.h),
        s = -Math.sin(o.h);
      b.col([0.16, 0.17, 0.18]).mat(0.4, 0.7);
      B(o, 0, 1.85, 0, 0.08, 3, 0.08);
      for (const f of [1, -1]) {
        const q = vp.length / 3,
          w = 1.0,
          h = 0.125;
        for (const [u, v] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          const zz = u * w * -f - K * 0.85;
          vp.push(o.x + c * f * 0.05 - s * zz, o.y + 2.95 + v * h, o.z + s * f * 0.05 + c * zz);
          vn.push(c * f, 0, s * f);
          vu.push((u + 1) / 2, (rij + (1 - v) / 2) / namen.length);
        }
        vi.push(q, q + 1, q + 2, q, q + 2, q + 3);
      }
      b.col([0.07, 0.1, 0.18]);
      B(o, 0, 2.95, K * -0.85, 0.08, 0.27, 2.04);
    }
    if (!p.eind) {
      const o = side(t, Math.min(m0 + LEN / 2, p.b - 1.5), K * (p.w0 + 0.45));
      b.col([0.1, 0.1, 0.11]).mat(0.5, 0.4);
      B(o, 0.2, 1.5, 0, 0.06, 2.4, 0.06);
      b.col([0.05, 0.12, 0.55]).mat(0.35);
      B(o, 0.2, 2.55, 0, 0.05, 0.5, 0.5);
      b.col([0.9, 0.9, 0.9]);
      for (const [y, w] of [
        [2.42, 0.2],
        [2.55, 0.38],
        [2.68, 0.2],
      ])
        B(o, 0.17, y, 0, 0.012, y > 2.5 && w > 0.3 ? 0.09 : 0.05, w);
    }
    const m = new T.Mesh(b.build(), propMat());
    m.castShadow = m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    scene.add(m);
    const q = new T.BufferGeometry();
    q.setAttribute('position', new T.Float32BufferAttribute(vp, 3));
    q.setAttribute('normal', new T.Float32BufferAttribute(vn, 3));
    q.setAttribute('uv', new T.Float32BufferAttribute(vu, 2));
    q.setIndex(vi);
    const bo = new T.Mesh(q, bm);
    bo.matrixAutoUpdate = false;
    scene.add(bo);
  }
}
/** plekken voor een vertrekbord: een per perron, op een vrije plek achteraan */
export const perronPlekken = () =>
  perrons.map(p => {
    const K = p.kant,
      W = Math.min(p.w1, p.w0 + 5),
      o = side(p.t, (p.a + p.b) / 2 + 13, K * (W - 0.5));
    return { n: p.n, x: o.x, y: o.y + PERRON, z: o.z, r: o.h + (K > 0 ? Math.PI : 0), px: p.x, pz: p.z };
  });
