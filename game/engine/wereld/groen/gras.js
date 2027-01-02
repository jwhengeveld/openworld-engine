// Grassprieten rond de speler.
import * as T from 'three';
import { G, patch, hash2, cls } from '../../kern/core.js';
import { WIND } from './bladeren.js';
import { GR, GSN } from '../nature.js';
import { grasHoogte } from './grasgrond.js';

/** dichtbij staat er een tweede, fijner raster tussen: zo is het gras voor je voeten vol en blijft het verderop goedkoop */
const DICHT = () => GR * 0.38,
  FIJN = () => GSN * 0.5;

// ---- gras: pollen in een raster dat met de speler meeschuift
let gm,
  ver,
  gx = 1e9,
  gz = 1e9;
/** een pol van B sprieten; fijn = twee stukken per spriet, zodat hij kan buigen, anders één driehoek. Plaats voor N pollen */
function pol(B, fijn, N) {
  const g = new T.InstancedBufferGeometry(),
    p = [],
    n = [],
    ix = [],
    a = [];
  for (let b = 0; b < B; b++) {
    const an = b * 2.4,
      r = 0.02 + (fijn ? 0.16 : 0.22) * hash2(b, 1),
      bx = Math.cos(an) * r,
      bz = Math.sin(an) * r,
      h = 0.5 + 0.65 * hash2(b, 2),
      w = fijn ? 0.0062 : 0.0078,
      le = 0.32 * hash2(b, 9),
      ca = Math.cos(an * 3.1),
      sa = Math.sin(an * 3.1),
      o = p.length / 3,
      punt = (t, ww) => {
        p.push(bx + ca * w * ww + sa * le * t * t * 0.4, h * t, bz + sa * w * ww - ca * le * t * t * 0.4);
        n.push(sa * 0.35, 0.9, -ca * 0.35);
        a.push(t);
      };
    punt(0, -1);
    punt(0, 1);
    if (fijn) {
      punt(0.55, -0.8);
      punt(0.55, 0.8);
      ix.push(o, o + 1, o + 3, o, o + 3, o + 2, o + 2, o + 3, o + 4);
    } else ix.push(o, o + 1, o + 2);
    punt(1, 0);
  }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  g.setAttribute('aT', new T.Float32BufferAttribute(a, 1));
  g.setIndex(ix);
  g.setAttribute('aG', new T.InstancedBufferAttribute(new Float32Array(Math.ceil(N) * 4), 4));
  g.instanceCount = 0;
  return g;
}
/** maakt het gras dat met de speler meeschuift: fijne pollen dichtbij, grove tot de rand */
export function grass(scene) {
  const g = pol(10, true, Math.PI * (DICHT() / FIJN() + 1) ** 2);
  gm = new T.Mesh(
    g,
    patch(new T.MeshStandardMaterial({ roughness: 0.7, side: T.DoubleSide }), {
      key: 'grass',
      snow: '.8*vT',
      envK: '.48',
      vHead: 'attribute vec4 aG; attribute float aT; varying float vT; varying vec2 vR; varying vec3 vGc;',
      vBegin: `vec3 WP=aG.xyz; ${WIND} float gh=h21(aG.xz*7.3)*6.2832,co=cos(gh)*1.25,si=sin(gh)*1.25; float gd=length(WP.xz-uCam.xz); float fijn=step(aG.w,0.); float fd=1.-mix(smoothstep(${(GR * 0.62).toFixed(1)},${(GR - 0.5).toFixed(1)},gd),smoothstep(${(DICHT() * 0.45).toFixed(1)},${(DICHT() - 0.5).toFixed(1)},gd),fijn); /* pollen: het ene plukje is hoger dan het andere */ float pol=.62+.85*vn(WP.xz*1.35)*(.55+.9*vn(WP.xz*.37+11.)); vec2 aw=WP.xz-uPlayer.xz; float pd=length(aw); float hy=position.y*abs(aG.w)*pol*fd*mix(.35,1.,smoothstep(.15,.7,pd)); /* verderop bredere sprieten, anders worden het losse donkere stipjes */ float br=(1.+gd*.13)*step(.03,fd); /* weg = tot een punt gekrompen; met discard kan de videokaart niet meer overslaan wat erachter staat */ transformed=WP+vec3((position.x*co+position.z*si)*br,hy,(position.z*co-position.x*si)*br); transformed.xz+=(sw.xz*.16+vec2(.05,.02)*uWind)*aT*aT; objectNormal=normalize(vec3(normal.x*co+normal.z*si,1.6,normal.z*co-normal.x*si)); vT=aT; vR=vec2(h21(floor(WP.xz*9.)),fd); /* de kleur per pol, niet per beeldpunt: sprieten staan vaak achter elkaar */ float big=fbm(WP.xz*.045); vec3 gc=mix(vec3(.072,.122,.028),vec3(.122,.158,.040),smoothstep(.35,.75,big)); /* dezelfde klaver en dorre plekken als de grond eronder (grond.js) */ gc=mix(gc,gc*vec3(.62,.90,.72),smoothstep(.62,.72,fbm(WP.xz*.34+17.))*.8); gc=mix(gc,vec3(lum(gc))*vec3(1.55,1.30,.62),smoothstep(.62,.80,fbm(WP.xz*.13+41.))*(1.-uSpr*.7)*.55); vGc=gc;`,
      fColor:
        'vec3 gc=vGc; diffuseColor.rgb=gc*mix(.62,1.85,vT)*(.84+.32*vR.x)*mix(vec3(1.06,1.,.86),vec3(.92,1.,1.04),h21(vR.xx*7.)); if(vR.x>.95)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.22,.10),.4*vT); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.5,1.1,.8),uAut*.45+uSnow*.5); diffuseColor.rgb*=mix(1.,.75,uWet); if(uSpr>.1&&vR.x>.90)diffuseColor.rgb=mix(diffuseColor.rgb,vR.x>.95?vec3(.75,.60,.05):vec3(.70,.68,.62),uSpr*smoothstep(.8,.9,vT)); ',
      fRough: 'roughnessFactor=mix(.75,.6,uWet);',
      fNormal: 'normal=normalize(vNormal);',
      fMat: 'material.specularColor=vec3(.018); material.specularColorBlended=vec3(.018); material.specularF90=.12;',
      fEmis:
        '{vec3 V=normalize(cameraPosition-vW); totalEmissiveRadiance+=diffuseColor.rgb*uSunCol*(pow(max(0.,dot(-V,uSun)),3.)*.30+.05)*vT*vT*vec3(1.1,1.1,.5); totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,1.);}',
    })
  );
  ver = new T.Mesh(pol(10, false, Math.PI * (GR / GSN + 1) ** 2), gm.material);
  for (const m of [gm, ver]) {
    m.frustumCulled = false;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
  }
  gm.add(ver); // zo gaat het mee als het gras uit gaat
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
  raster(gm.geometry, cx, cz, DICHT(), FIJN(), -1);
  raster(ver.geometry, cx, cz, GR, GSN, 1);
}
/** de plekken van een raster binnen een cirkel, van dichtbij naar ver: wat vooraan staat wordt eerst getekend, de rest erachter kan de videokaart dan overslaan */
const ringen = new Map();
function ring(n) {
  let L = ringen.get(n);
  if (L) return L;
  const P = [];
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (i * i + j * j <= n * n) P.push([i, j]);
  P.sort((a, b) => a[0] * a[0] + a[1] * a[1] - b[0] * b[0] - b[1] * b[1]);
  ringen.set(n, (L = Int16Array.from(P.flat())));
  return L;
}
/** zet de pollen van g in een cirkel met deze straal en tussenruimte; teken -1 = het fijne raster */
function raster(g, cx, cz, straal, ruimte, teken) {
  const L = ring(Math.ceil(straal / ruimte)),
    i0 = Math.round(cx / ruimte),
    j0 = Math.round(cz / ruimte),
    at = g.attributes.aG,
    A = at.array;
  let q = 0;
  for (let k = 0; k < L.length && q * 4 < A.length; k += 2) {
    const a = i0 + L[k],
      b = j0 + L[k + 1],
      r = hash2(a, b),
      x = (a + r - 0.5) * ruimte,
      z = (b + hash2(b, a + 9) - 0.5) * ruimte,
      c = cls(x, z);
    if (c !== 10 && c !== 23 && !(c === 12 && r < 0.3)) continue;
    if (G.geenGras && G.geenGras(x, z)) continue;
    const y = grasHoogte(x, z);
    if (y === null) continue;
    const o = q * 4;
    A[o] = x;
    A[o + 1] = y - 0.005;
    A[o + 2] = z;
    A[o + 3] = teken * (c === 23 ? 0.32 : 0.085) * (0.6 + 0.9 * hash2(a * 3, b));
    q++;
  }
  g.instanceCount = q;
  at.clearUpdateRanges();
  at.addUpdateRange(0, q * 4);
  at.needsUpdate = true;
}
