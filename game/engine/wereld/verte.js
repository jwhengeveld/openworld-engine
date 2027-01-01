// De stad in de verte: grof landschap en een doos per gebouw.
import * as T from 'three';
import { G, GEB, TNX, TNY, inVak, patch, kaartKlas, grofT } from '../kern/core.js';
import { verPerTegel } from '../beeld/afstand.js';
import { scene } from './world.js';
import { verMat } from './grond.js';
import { woorden } from './stroom.js';
import { haal } from './werkers.js';
import { inVakken } from './vakken.js';
import { landHoogte } from './buitenland.js';
import { buitenRand } from './buitenrand.js';

/** Van dichtbij is de luchtfoto een vage vlek. Daar komt de echte grond overheen: gras waar de foto groen is, zand of bestrating waar hij grijs of bruin is. Zo loopt het
 *  land aan de rand van de stad gewoon door, en zie je door een kier langs een damwand geen wazige foto */
const DICHTBIJ = /* glsl */ ` float nb=bi>1.&&uTop+uIso<.5?smoothstep(210.,70.,length(vW-cameraPosition)):0.;
 if(nb>.001){ vec3 o4=texture2D(uOrtho,ou,2.5).rgb; float lo=lum(o4), gr=smoothstep(-.012,.012,o4.g-max(o4.r*.97,o4.b*1.08)+(fbm(vW.xz*.55)-.5)*.03);
  float big=fbm(vW.xz*.045); vec3 ga=texture(tA,vec3(vW.xz/2.6,7.)).rgb, gb=texture(tA,vec3(vW.zx/11.3,7.)).rgb; vec3 g=ga*(.55+gb.g*2.1)*mix(vec3(.60,.68,.40),vec3(.74,.77,.45),smoothstep(.35,.75,big));
  float pol=vn(vW.xz*1.7)*.62+vn(vW.xz*4.9)*.38; g*=mix(1.,.56+.9*pol,smoothstep(75.,14.,length(vW-cameraPosition))*.85)*clamp(.55+lo*4.5,.55,1.25); g=mix(g,g*vec3(.62,.90,.72),smoothstep(.62,.72,fbm(vW.xz*.34+17.))*.8);
  /* grijs is asfalt, bruin is aarde of een akker */ float aar=smoothstep(.0,.03,o4.r-o4.b*1.12); vec3 as=texture(tA,vec3(vW.xz/3.,0.)).rgb, ak=texture(tA,vec3(vW.xz/2.,4.)).rgb;
  vec3 st=mix(as/.23*vec3(.085,.084,.081)*(.85+.3*fbm(vW.xz*.1)),mix(ak*.8,o4*.62*(.6+lum(ak)*3.),.6),aar);
  /* donker en blauwig is water: dat blijft */ float wa=smoothstep(.055,.03,lo)*step(o4.g,o4.b*1.25);
  diffuseColor.rgb=mix(diffuseColor.rgb,mix(st,g,gr),nb*(1.-wa)); }`;

/** onder een geladen tegel zie je de verre grond alleen nog door een kier, bijvoorbeeld langs een damwand: daar is het donker en nat */
const ONDER =
  ' diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.036,.037,.026)*(.6+.8*fbm(vW.xz*1.3)),smoothstep(.5,.95,vOnder)*smoothstep(110.,45.,length(vW-cameraPosition)));';

// ================= verre grond: hoogtekaart van 10 m met de luchtfoto; onder geladen tegels zakt hij weg. Van bovenaf zie je hem alleen in een doorgesneden gebouw: daar is hij effen donker, zoals op een plattegrond
/** maakt de verre grond met hoogtekaart en luchtfoto, en water als dat aan de rand ligt */
export function verreGrond(uni) {
  // ligt er water aan de rand van het venster (zee, een breed meer), dan loopt dat buiten het venster door in plaats van weiland
  const Z = new Uint8Array(64 * 4 * 4);
  for (let k = 0; k < 4; k++)
    for (let i = 0; i < 64; i++) {
      const u = (i + 0.5) / 64,
        x = k === 0 ? GEB.x + 30 : k === 1 ? GEB.x + GEB.w - 30 : GEB.x + u * GEB.w,
        z = k === 2 ? GEB.z + 30 : k === 3 ? GEB.z + GEB.h - 30 : GEB.z + u * GEB.h;
      /* alleen breed water loopt door: een sloot wordt anders een rivier */ const br = q =>
        kaartKlas(x + (k > 1 ? q : 0), z + (k > 1 ? 0 : q)) === 17;
      Z[(k * 64 + i) * 4] = br(0) && br(-32) && br(32) ? 255 : 0;
    }
  const zee = new T.DataTexture(Z, 64, 4);
  zee.minFilter = zee.magFilter = T.LinearFilter;
  zee.needsUpdate = true;
  const stof = zakt =>
    patch(new T.MeshStandardMaterial({ roughness: 1 }), {
      key: zakt ? 'verg' : 'randg',
      envK: '.3',
      cut: false,
      uniforms: { ...uni, uZee: { value: zee } },
      vHead: !zakt
        ? ''
        : 'varying float vOnder; uniform sampler2D uMask; float mk(vec2 p){ vec2 t=floor(vec2(p.x+' +
          -GEB.x +
          '.,' +
          (GEB.z + GEB.h) +
          '.-p.y)/250.); if(t.x<0.||t.y<0.||t.x>' +
          (TNX - 1) +
          '.||t.y>' +
          (TNY - 1) +
          '.)return 0.; return texelFetch(uMask,ivec2(int(t.x),int(t.y)),0).r; } ',
      vBegin: !zakt
        ? ''
        : 'float mm=max(max(mk(transformed.xz+vec2(1.,1.)),mk(transformed.xz-vec2(1.,1.))),max(mk(transformed.xz+vec2(1.,-1.)),mk(transformed.xz+vec2(-1.,1.)))); float mi=min(min(mk(transformed.xz+vec2(21.,0.)),mk(transformed.xz-vec2(21.,0.))),min(mk(transformed.xz+vec2(0.,21.)),mk(transformed.xz-vec2(0.,21.)))); transformed.y-=mm*1.6+min(mm,mi)*14.; vOnder=min(mm,mi);',
      fHead:
        (zakt ? 'varying float vOnder; ' : '') +
        'uniform sampler2D uOrtho; uniform sampler2D uZee; uniform sampler2DArray tA;',
      fColor:
        'vec2 ou=' +
        inVak('vW.xz') +
        '; vec3 oc; float bi=min(min(vW.x+' +
        -GEB.x +
        '.,' +
        (GEB.x + GEB.w) +
        '.-vW.x),min(vW.z+' +
        -GEB.z +
        '.,' +
        (GEB.z + GEB.h) +
        '.-vW.z)); vec2 wk=floor(vW.xz/vec2(210.,95.)),wq=vW.xz-wk*vec2(210.,95.); float wh=h21(wk); vec3 wei=mix(vec3(.118,.158,.050),vec3(.165,.178,.066),smoothstep(.3,.9,h21(wk+7.)))*(.72+.5*fbm(vW.xz*.012)+.12*vn(vW.xz*.11))*mix(.86,1.12,step(.5,wh)); wei=mix(wei,vec3(.150,.112,.070),step(.9,wh)*.75); { /* de sloot op de grens van elk weiland */ vec2 wr=min(wq,vec2(210.,95.)-wq); float wl=length(vW-cameraPosition), wb=1.6+wl*.0016; wei*=1.-.62*(1.-smoothstep(wb*.5,wb,min(wr.x,wr.y)))*clamp(900./wl,.25,1.); } { vec2 nz=(vW.xz-vec2(' +
        GEB.x +
        '.,' +
        GEB.z +
        '.))/vec2(' +
        GEB.w +
        '.,' +
        GEB.h +
        '.); vec4 d=vec4(-nz.x,nz.x-1.,-nz.y,nz.y-1.); float m=max(max(d.x,d.y),max(d.z,d.w)); float k=d.x>=m?0.:d.y>=m?1.:d.z>=m?2.:3.; wei=mix(wei,vec3(.010,.020,.027),texture2D(uZee,vec2(clamp(k<2.?nz.y:nz.x,0.,1.),(k+.5)/4.)).r); } if(bi>1.){ oc=texture2D(uOrtho,ou).rgb; oc=mix(vec3(lum(oc)),oc,1.08); oc*=.62*(.82+.36*fbm(vW.xz*.7)); oc=mix(oc,wei,smoothstep(80.,1.,bi)); } else { oc=wei; } diffuseColor.rgb=mix(oc,oc*vec3(1.35,1.0,.6),uAut*.35); if(uKap>.01&&uKap<5e3)diffuseColor.rgb=mix(vec3(.030,.034,.040),diffuseColor.rgb,smoothstep(90.,160.,length(vW.xz-uPlayer.xz)));' +
        DICHTBIJ +
        (zakt ? ONDER : ''),
      fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.42)*uNight*.06;',
    });
  const m = stof(true);
  buitenRand(stof(false));
  const groot = (GEB.w * GEB.h) / 5e7, // een venster van 7 bij 7 km is 1; in een grote stad staan de punten verder uit elkaar, anders wordt dit een gigabyte
    st = Math.max(
      G.q.simpel ? 3 : G.mobile ? 2 : 1,
      Math.ceil((G.q.simpel ? 3 : G.mobile ? 2 : 1) * Math.sqrt(groot) - 0.4)
    ),
    V = 5,
    bw = GEB.w / V,
    bh = GEB.h / V,
    n = (bw / 10 / st) | 0,
    nz = (bh / 10 / st) | 0;
  for (let i = 0; i < V; i++)
    for (let j = 0; j < V; j++) {
      const P = new Float32Array((n + 1) * (nz + 1) * 3),
        ix = new Uint32Array(n * nz * 6),
        x0 = GEB.x + i * bw,
        z0 = GEB.z + j * bh,
        s = bw / n,
        sz = bh / nz;
      let q = 0,
        y0 = 1e9,
        y1 = -1e9;
      for (let b = 0; b <= nz; b++)
        for (let a = 0; a <= n; a++) {
          const y = grofT(x0 + a * s, z0 + b * sz) - 0.12;
          P.set([x0 + a * s, y, z0 + b * sz], (b * (n + 1) + a) * 3);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
          if (a < n && b < nz) {
            const k = b * (n + 1) + a;
            ix.set([k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2], q);
            q += 6;
          }
        }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(P, 3));
      if (inVakken) g.attributes.position.setUsage(T.DynamicDrawUsage);
      g.setIndex(new T.BufferAttribute(ix, 1));
      g.computeVertexNormals();
      if (inVakken) {
        g.attributes.normal.setUsage(T.DynamicDrawUsage);
        LAND.push({ g, x0, z0, s, sz, n, nz, bw, bh });
      }
      g.boundingSphere = new T.Sphere(
        new T.Vector3(x0 + bw / 2, (y0 + y1) / 2, z0 + bh / 2),
        Math.hypot(bw, bh) / 2 + 20
      );
      const o = new T.Mesh(g, m);
      o.receiveShadow = false;
      o.layers.enable(1);
      o.matrixAutoUpdate = false;
      scene.add(o);
    }
  const ruim = Math.max(1, GEB.w / 8000, GEB.h / 9000),
    kader = new T.Shape(
      [
        [-5e3, -5e3],
        [5e3, -5e3],
        [5e3, 5e3],
        [-5e3, 5e3],
      ].map(([a, b]) => new T.Vector2(GEB.x + GEB.w / 2 + a * 1.4 * ruim, -(GEB.z + GEB.h / 2) + b * 1.6 * ruim))
    );
  kader.holes.push(
    new T.Path(
      [
        [1, 1],
        [1, 0],
        [0, 0],
        [0, 1],
      ].map(([a, b]) => new T.Vector2(GEB.x + 60 + a * (GEB.w - 120), -(GEB.z + 60 + b * (GEB.h - 120))))
    )
  );
  const rand = new T.Mesh(new T.ShapeGeometry(kader).rotateX(-Math.PI / 2), m);
  rand.position.y = landHoogte();
  rand.frustumCulled = false;
  rand.layers.enable(1);
  scene.add(rand);
}
const LAND = [];
/** de verre grond onder de tegel van 250 m met hoek (x, z) opnieuw op hoogte leggen: daar kwam net de echte stad binnen */
export function lapGrond(x, z) {
  for (const { g, x0, z0, s, sz, n, nz, bw, bh } of LAND) {
    if (x > x0 + bw || x + 250 < x0 || z > z0 + bh || z + 250 < z0) continue;
    const P = g.attributes.position,
      N = g.attributes.normal,
      a0 = Math.max(0, Math.ceil((x - x0) / s - 1)),
      a1 = Math.min(n, Math.floor((x + 250 - x0) / s + 1)),
      b0 = Math.max(0, Math.ceil((z - z0) / sz - 1)),
      b1 = Math.min(nz, Math.floor((z + 250 - z0) / sz + 1)),
      p = new T.Vector3();
    for (let b = b0; b <= b1; b++) {
      for (let a = a0; a <= a1; a++) {
        const X = x0 + a * s,
          Z = z0 + b * sz,
          k = b * (n + 1) + a;
        P.array[k * 3 + 1] = grofT(X, Z) - 0.12;
        p.set(grofT(X - s, Z) - grofT(X + s, Z), s + sz, grofT(X, Z - sz) - grofT(X, Z + sz)).normalize();
        p.toArray(N.array, k * 3);
      }
      for (const A of [P, N]) A.addUpdateRange((b * (n + 1) + a0) * 3, (a1 - a0 + 1) * 3);
    }
    P.needsUpdate = N.needsUpdate = true;
  }
}
/** de verre gebouwen van vak a, b neerzetten; geeft een functie die ze weer weghaalt */
export async function zetVer(a, b) {
  const M = [];
  try {
    // één herkansing: anders ontbreekt dit stuk horizon de hele sessie na één haperende vraag
    const v = await haal(`ver_${a}_${b}`, 'ver').catch(() => haal(`ver_${a}_${b}`, 'ver')),
      g = woorden(v.v, v.ix, [
        ['position', 3],
        ['normal', 3],
        ['aT', 1],
      ]);
    g.boundingSphere = new T.Sphere(new T.Vector3((a + 0.5) * 1250, (v.y0 + v.y1) / 2, -(b + 0.5) * 1250), 905);
    for (const m of G.q.simpel ? verPerTegel(g, verMat) : [new T.Mesh(g, verMat)]) {
      m.matrixAutoUpdate = false;
      m.layers.enable(1);
      scene.add(m);
      (G.ver ||= []).push(m);
      M.push(m);
    }
  } catch (e) {
    console.warn('ver', a, b, e);
  }
  return () => {
    for (const m of M) {
      scene.remove(m);
      m.geometry.dispose();
      G.ver.splice(G.ver.indexOf(m), 1);
    }
  };
}
/** verre stad op de achtergrond binnenhalen, dichtbij eerst */
export async function verreStad(blokken, x, z, stap) {
  const L = blokken
    .map(([a, b]) => [Math.hypot((a + 0.5) * 1250 - x, -(b + 0.5) * 1250 - z), a, b])
    .sort((a, b) => a[0] - b[0]);
  for (const [, a, b] of L) {
    await zetVer(a, b);
    await stap?.();
  }
}
