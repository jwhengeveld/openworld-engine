// Grassprieten rond de speler.
import * as T from 'three';
import { G, patch, hash2, cls, terrain } from '../../kern/core.js';
import { WIND } from './bladeren.js';
import { GR, GSN } from '../nature.js';

// ---- gras: pollen in een raster dat met de speler meeschuift
let gm,
  gA,
  gx = 1e9,
  gz = 1e9;
/** maakt de graspollen die rond de speler herhaald worden */
export function grass(scene) {
  const g = new T.InstancedBufferGeometry(),
    p = [],
    n = [],
    ix = [],
    a = [];
  const B = 9;
  for (let b = 0; b < B; b++) {
    const an = b * 2.4,
      r = 0.02 + 0.13 * hash2(b, 1),
      bx = Math.cos(an) * r,
      bz = Math.sin(an) * r,
      h = 0.6 + 0.5 * hash2(b, 2),
      w = 0.011,
      le = 0.32 * hash2(b, 9),
      ca = Math.cos(an * 3.1),
      sa = Math.sin(an * 3.1),
      o = p.length / 3;
    for (const [t, ww] of [
      [0, 1],
      [0.55, 0.8],
      [1, 0.05],
    ])
      for (const s of [-1, 1]) {
        p.push(bx + ca * w * ww * s + sa * le * t * t * 0.4, h * t, bz + sa * w * ww * s - ca * le * t * t * 0.4);
        n.push(sa * 0.35, 0.9, -ca * 0.35);
        a.push(t);
      }
    ix.push(o, o + 1, o + 3, o, o + 3, o + 2, o + 2, o + 3, o + 5, o + 2, o + 5, o + 4);
  }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  g.setAttribute('aT', new T.Float32BufferAttribute(a, 1));
  g.setIndex(ix);
  const N = Math.ceil((Math.PI * GR * GR) / GSN / GSN);
  gA = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4);
  g.setAttribute('aG', gA);
  g.instanceCount = 0;
  gm = new T.Mesh(
    g,
    patch(new T.MeshStandardMaterial({ roughness: 0.7, side: T.DoubleSide }), {
      key: 'grass',
      snow: '.8*vT',
      envK: '.48',
      vHead: 'attribute vec4 aG; attribute float aT; varying float vT; varying vec2 vR;',
      vBegin: `vec3 WP=aG.xyz; ${WIND} float gh=h21(aG.xz*7.3)*6.2832,co=cos(gh)*1.25,si=sin(gh)*1.25; float gd=length(WP.xz-uCam.xz); float fd=1.-smoothstep(${(GR * 0.62).toFixed(1)},${(GR - 0.5).toFixed(1)},gd); vec2 aw=WP.xz-uPlayer.xz; float pd=length(aw); float hy=position.y*aG.w*fd*mix(.35,1.,smoothstep(.15,.7,pd)); /* verderop bredere sprieten, anders worden het losse donkere stipjes */ float br=1.+gd*.09; transformed=WP+vec3((position.x*co+position.z*si)*br,hy,(position.z*co-position.x*si)*br); transformed.xz+=(sw.xz*.16+vec2(.05,.02)*uWind)*aT*aT; objectNormal=normalize(vec3(normal.x*co+normal.z*si,1.6,normal.z*co-normal.x*si)); vT=aT; vR=vec2(h21(floor(WP.xz*9.)),fd);`,
      fColor:
        'float big=fbm(vW.xz*.045); vec3 gc=mix(vec3(.088,.118,.036),vec3(.150,.158,.052),smoothstep(.35,.75,big)); /* dezelfde klaver en dorre plekken als de grond eronder (grond.js) */ gc=mix(gc,gc*vec3(.62,.90,.72),smoothstep(.62,.72,fbm(vW.xz*.34+17.))*.8); gc=mix(gc,vec3(lum(gc))*vec3(1.55,1.30,.62),smoothstep(.62,.80,fbm(vW.xz*.13+41.))*(1.-uSpr*.7)*.55); diffuseColor.rgb=gc*mix(.62,1.28,vT)*(.78+.44*vR.x); if(vR.x>.93)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.26,.12),.6*vT); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.5,1.1,.8),uAut*.45+uSnow*.5); diffuseColor.rgb*=mix(1.,.75,uWet); if(uSpr>.1&&vR.x>.90)diffuseColor.rgb=mix(diffuseColor.rgb,vR.x>.95?vec3(.75,.60,.05):vec3(.70,.68,.62),uSpr*smoothstep(.8,.9,vT)); if(vR.y<.03)discard;',
      fRough: 'roughnessFactor=mix(.75,.6,uWet);',
      fNormal: 'normal=normalize(vNormal);',
      fEmis:
        '{vec3 V=normalize(cameraPosition-vW); totalEmissiveRadiance+=diffuseColor.rgb*uSunCol*pow(max(0.,dot(-V,uSun)),3.)*vT*.12; totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,1.);}',
    })
  );
  gm.frustumCulled = false;
  gm.receiveShadow = true;
  gm.matrixAutoUpdate = false;
  scene.add(gm);
  G.grass = gm;
}
/** dwingt het gras bij de volgende stap opnieuw te plaatsen */
export const grasOpnieuw = () => {
  gx = 1e9;
};
G.grasNieuw = grasOpnieuw;
/** plaatst het gras opnieuw rond cx, cz zodra je genoeg verplaatst bent */
export function updateGrass(cx, cz) {
  if (!gm.visible || Math.abs(cx - gx) + Math.abs(cz - gz) < 1.6) return;
  gx = cx;
  gz = cz;
  const n = Math.ceil(GR / GSN),
    i0 = Math.round(cx / GSN),
    j0 = Math.round(cz / GSN),
    A = gA.array;
  let q = 0;
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      if (i * i + j * j > n * n) continue;
      const a = i0 + i,
        b = j0 + j,
        r = hash2(a, b),
        x = (a + r - 0.5) * GSN,
        z = (b + hash2(b, a + 9) - 0.5) * GSN,
        c = cls(x, z);
      if (c !== 10 && c !== 23 && !(c === 12 && r < 0.3)) continue;
      if (G.geenGras && G.geenGras(x, z)) continue;
      if (q * 4 >= A.length) break;
      const o = q * 4;
      A[o] = x;
      A[o + 1] = terrain(x, z) + 0.005;
      A[o + 2] = z;
      A[o + 3] = (c === 23 ? 0.32 : 0.085) * (0.6 + 0.9 * hash2(a * 3, b));
      q++;
    }
  gm.geometry.instanceCount = q;
  gA.clearUpdateRanges();
  gA.addUpdateRange(0, q * 4);
  gA.needsUpdate = true;
}
