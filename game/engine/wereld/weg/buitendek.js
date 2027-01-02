// Wegdek waar de kaart van de stad ophoudt. Van de snelweg zijn daar alleen de ingemeten strepen bekend: onder elke streep komt een baan asfalt. Naast elkaar vormen die samen de weg.
import * as T from 'three';
import { G, cls, patch } from '../../kern/core.js';

/** halve breedte van een baan: strepen liggen 3,5 meter uit elkaar, en naast de buitenste ligt de vluchtstrook */ const HALF = 2.4,
  /** dikte van het dek waar de weg over een andere heen gaat */ DIK = 1.1;
let mat = null;
/** hoogte van de bruggen, per vakje van drie meter */ const hoog = new Map(),
  hok = (x, z, a = 0, b = 0) => (Math.floor(x / 3) + a) * 100003 + Math.floor(z / 3) + b;
/** een vangrail naast zo'n brug gaat mee omhoog */
export function opDek(q) {
  for (let a = -1; a < 2; a++)
    for (let b = -1; b < 2; b++) {
      const h = hoog.get(hok(q.x, q.z, a, b));
      if (h > q.h + 0.8) return { ...q, h };
    }
  return q;
}

/** de stukken van een lijn (met hoogte h) waar geen wegdek van de kaart ligt */
export function buitenDek(L) {
  const U = [[]];
  for (const q of L) {
    if (q.brug) hoog.set(hok(q.x, q.z), q.h);
    if (q.brug || !cls(q.x, q.z)) U.at(-1).push(q);
    else if (U.at(-1).length) {
      /* een punt overlap, zodat er geen kier blijft */ U.at(-1).push(q);
      U.push([]);
    }
  }
  return U.filter(l => l.length > 1);
}
/** de banen als één vorm; bij een brug met zijkanten en onderkant */
export function dekVorm(L) {
  const P = [],
    N = [],
    I = [];
  for (const l of L)
    l.forEach((q, i) => {
      const n = P.length / 3,
        a = [q.x + q.nx * HALF, q.z + q.nz * HALF],
        b = [q.x - q.nx * HALF, q.z - q.nz * HALF],
        y = q.h - 0.015,
        o = y - (q.brug ? DIK : 0.25);
      P.push(a[0], y, a[1], b[0], y, b[1], a[0], y, a[1], a[0], o, a[1], b[0], y, b[1], b[0], o, b[1], a[0], o, a[1], b[0], o, b[1]); // prettier-ignore
      N.push(0, 1, 0, 0, 1, 0, q.nx, 0, q.nz, q.nx, 0, q.nz, -q.nx, 0, -q.nz, -q.nx, 0, -q.nz, 0, -1, 0, 0, -1, 0);
      if (i) for (let k = 0; k < 8; k += 2) I.push(n + k - 8, n + k, n + k - 7, n + k, n + k + 1, n + k - 7);
    });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
  g.setIndex(I);
  return g;
}
/** asfalt van boven, beton opzij: alles naar de plek in de wereld, zodat je niet ziet waar twee banen elkaar raken */
export const dekMat = () =>
  (mat ||= patch(new T.MeshStandardMaterial({ roughness: 0.9, side: T.DoubleSide }), {
    key: 'buitendek',
    uniforms: { tA: G.grondPlaten.tA },
    vHead: 'varying vec3 vGN;',
    vBegin: 'vGN=normal;',
    fHead: 'varying vec3 vGN; uniform sampler2DArray tA;',
    envK: 'mix(.3,.4,uWet)',
    glad: 'uWet*.42*step(.9,vGN.y)',
    fColor: /* glsl */ `{ vec3 a=texture(tA,vec3(vW.xz/3.,0.)).rgb/.23*vec3(.088,.087,.084)*(.88+.24*fbm(vW.xz*.10))*(.9+.2*vn(vW.xz*.42+71.)); vec3 b=vec3(.30,.295,.28)*(.72+.4*fbm(vec2(vW.x+vW.z,vW.y*.4)*.8));
 diffuseColor.rgb=mix(b,a,step(.5,vGN.y))*mix(1.,.45,uWet); }`,
    fRough: 'roughnessFactor=mix(.9,.45,uWet);',
    fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,1.);',
  }));
