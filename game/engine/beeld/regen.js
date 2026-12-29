// Regen en sneeuw, en waar je droog staat.
import { stadsbestand } from '../kern/stad.js';
import * as T from 'three';
import { G, GEB, U, clamp } from '../kern/staat.js';
import { bytes, taak, cls, terrain, deck, plafond } from '../kern/core.js';
import { kwads } from './sky.js';
import { dakKaart } from './hemel.js';
import { W } from './weer.js';

// ---- droog onder een dak: rond de camera loopt een raster mee met per vakje de hoogte waaronder het niet regent of sneeuwt
const DN = 96,
  DV = new Uint8Array(DN * DN),
  DU = new Uint8Array(DN * DN),
  DT = new T.DataTexture(DU, DN, DN, T.RedFormat);
DT.unpackAlignment = 1;
DT.minFilter = DT.magFilter = T.NearestFilter;
DT.generateMipmaps = false;
/** losse afdakjes: `vast` = [x, z, hoek, halve lengte, halve breedte, hoogte]; `rijdt(zet)` meldt elk beeld de daken die bewegen */
export const daken = { vast: [], rijdt: null };
let dak = null,
  dakN = 0,
  dakM = 0,
  dc = 0,
  dcx = 0,
  dcz = 0,
  dr = 0,
  dicht = [];
const dU = { tD: { value: DT }, ce: { value: 0.5 } },
  vak = v => ((v % DN) + DN) % DN;
/** dakhoogtes (2 m) uit de hoogtekaart, strook voor strook zodat het beeld niet hapert */
async function laadDaken() {
  if (dakKaart.d) {
    dak = dakKaart.d;
    dakN = dakKaart.n;
    dakM = dakKaart.k;
    return;
  }
  dak = new Uint8Array(1);
  const k = G.licht ? 4 : 2,
    n = (GEB.w / k) | 0,
    m = (GEB.h / k) | 0,
    im = await createImageBitmap(new Blob([await bytes(stadsbestand('hoog.webp'))]), {
      colorSpaceConversion: 'none',
      premultiplyAlpha: 'none',
      resizeWidth: n,
      resizeHeight: m,
      resizeQuality: 'medium',
    }),
    c = document.createElement('canvas'),
    d = new Uint8Array(n * m);
  c.width = n;
  c.height = 64;
  const g = c.getContext('2d', { willReadFrequently: true });
  taak(
    (function* () {
      for (let y = 0; y < m; y += 64) {
        g.drawImage(im, 0, -y);
        const q = g.getImageData(0, 0, n, Math.min(64, m - y)).data;
        for (let i = 0, o = y * n; i < q.length; i += 4) d[o++] = q[i];
        yield;
      }
      im.close();
      dak = d;
      dakN = n;
      dakM = m;
    })()
  );
}
/** hoogte (NAP) waaronder het op (x, z) droog blijft */
export function droogte(x, z) {
  const t = terrain(x, z),
    q = deck(x, z);
  let h = -4;
  for (const y of [3, 8]) {
    const p = plafond(x, z, y);
    if (p !== null && p + 0.2 > h) h = p + 0.2;
  }
  if (q !== null && q > t + 2 && q > h) h = q;
  if (cls(x, z) === 18) {
    let b = 0;
    if (dakN) {
      const i = (((x - GEB.x) / GEB.w) * dakN) | 0,
        j = (((z - GEB.z) / GEB.h) * dakM) | 0;
      for (let a = -1; a < 2; a++) for (let e = -1; e < 2; e++) b = Math.max(b, dak[(j + a) * dakN + i + e] || 0);
    }
    h = Math.max(h, b * 0.3 - 4, t + 3);
  } else if (dakN) {
    const i = (((x - GEB.x) / GEB.w) * dakN) | 0,
      j = (((z - GEB.z) / GEB.h) * dakM) | 0,
      o = j * dakN + i,
      b = dak[o] * 0.3 - 4,
      H = U.uHemel.value?.image;
    if (b > t + 2.4 && b > h && H?.width === dakN && H.data[o * 4 + 1] > 246) h = b;
  } // geen boom erboven, dus een overstek of luifel
  for (const k of dicht) if (k[5] > h && in4(k, x, z)) h = k[5];
  return h;
}
const in4 = (k, x, z) => {
    const dx = x - k[0],
      dz = z - k[1],
      c = Math.cos(k[2]),
      s = -Math.sin(k[2]);
    return Math.abs(dx * c + dz * s) < k[3] && Math.abs(-dx * s + dz * c) < k[4];
  },
  vol8 = h => clamp(Math.ceil((h + 4) / 0.3), 0, 255);
function droogkaart(c, z) {
  if (!dak) laadDaken();
  const ce = 0.5 * 2 ** Math.ceil(Math.log2(Math.max(1, z)) - 0.01),
    nx = Math.floor(c.x / ce) - DN / 2,
    nz = Math.floor(c.z / ce) - DN / 2,
    R = DN * ce * 0.75;
  dicht = daken.vast.filter(k => Math.abs(k[0] - c.x) < R && Math.abs(k[1] - c.z) < R);
  const vul = (i, j) => {
    DV[vak(j) * DN + vak(i)] = vol8(droogte((i + 0.5) * ce, (j + 0.5) * ce));
  };
  if (ce !== dc || Math.abs(nx - dcx) >= DN || Math.abs(nz - dcz) >= DN) {
    dc = ce;
    for (let j = 0; j < DN; j++) for (let i = 0; i < DN; i++) vul(nx + i, nz + j);
  } else {
    const a = nx > dcx ? dcx + DN : nx,
      b = nx > dcx ? nx + DN : dcx,
      e = nz > dcz ? dcz + DN : nz,
      f = nz > dcz ? nz + DN : dcz;
    for (let i = a; i < b; i++) for (let j = 0; j < DN; j++) vul(i, nz + j);
    for (let j = e; j < f; j++) for (let i = 0; i < DN; i++) vul(nx + i, j);
    dr = (dr + 1) % DN;
    for (let i = 0; i < DN; i++) vul(nx + i, nz + dr);
  }
  dcx = nx;
  dcz = nz;
  dU.ce.value = ce;
  DU.set(DV);
  daken.rijdt?.((x, z, h, l, b, top) => {
    const r = Math.hypot(l, b) + ce,
      v = vol8(top),
      k = [x, z, h, l + ce * 0.5, b + ce * 0.5];
    if (Math.abs(x - c.x) > R || Math.abs(z - c.z) > R) return;
    for (let i = Math.max(nx, Math.floor((x - r) / ce)); i <= Math.min(nx + DN - 1, Math.floor((x + r) / ce)); i++)
      for (let j = Math.max(nz, Math.floor((z - r) / ce)); j <= Math.min(nz + DN - 1, Math.floor((z + r) / ce)); j++)
        if (in4(k, (i + 0.5) * ce, (j + 0.5) * ce)) {
          const o = vak(j) * DN + vak(i);
          if (DU[o] < v) DU[o] = v;
        }
  });
  // hoe beschut staat de luisteraar? een afdakje dempt de bui een beetje, een ruim dak veel
  const op = (x, z) => DU[vak(Math.floor(z / ce)) * DN + vak(Math.floor(x / ce))] * 0.3 - 4 > c.y + 0.1;
  let n = 0;
  if (op(c.x, c.z)) {
    for (let i = 0; i < 16; i++) {
      const a = i * 0.785,
        r = i < 8 ? 2.5 : 7;
      if (op(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r)) n++;
    }
    G.schuil = 0.35 + (n / 16) * 0.6;
  } else G.schuil = 0;
  DT.needsUpdate = true;
}
// ---- regen als lijnen rond de camera
let rn, sn;
/** maakt de deeltjes voor regen en sneeuw en voegt ze aan de scène toe */
export function buildRain(scene) {
  const pt = n => {
      const P = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) P.set([Math.random() * 40, Math.random() * 40, Math.random() * 40], i * 3);
      return P;
    },
    un = () => ({
      z: { value: 1 },
      t: U.uTime,
      c: { value: new T.Vector3() },
      o: { value: 0 },
      w: U.uWind,
      k: { value: new T.Color() },
      ...dU,
    }),
    droog =
      'uniform sampler2D tD; uniform float ce; float natp(vec3 p){ ivec2 q=ivec2(mod(floor(p.xz/ce),vec2(96.))+vec2(.5)); return step(texelFetch(tD,q,0).r*76.5-4.,p.y); } ';
  sn = kwads(pt(6000), 3, {
    uniforms: un(),
    vertexShader:
      droog +
      'attribute vec3 aP; uniform float t,w,z; uniform vec3 c; varying float a; varying vec2 q; void main(){ q=position.xy; vec3 p=aP*z; p.y=p.y*.55-t*1.25; p.x+=t*w*1.1+sin(t*.9+aP.z*3.)*.35; p.z+=cos(t*.7+aP.x*3.)*.35; p=mod(p-c+vec3(20.,8.,20.)*z,vec3(40.,22.,40.)*z)-vec3(20.,8.,20.)*z+c; float nat=natp(p); vec4 v=viewMatrix*vec4(p,1.); a=smoothstep(.5,2.,-v.z)*smoothstep(20.*z,12.*z,length(p-c)); v.xy+=position.xy*(.012+.010*fract(aP.x*7.))*(1.+z)*.5; gl_Position=projectionMatrix*v; gl_Position.x+=(1.-nat)*1e5; }',
    fragmentShader:
      'uniform float o; uniform vec3 k; varying float a; varying vec2 q; void main(){ gl_FragColor=vec4(k,o*a*smoothstep(1.,.3,length(q))*.9); }',
  });
  scene.add(sn);
  rn = kwads(pt(5200), 3, {
    uniforms: un(),
    vertexShader:
      droog +
      'attribute vec3 aP; uniform float t,w,z; uniform vec3 c; varying float a; varying vec2 q; void main(){ q=position.xy; vec3 p=aP*z; p.y=p.y*.55-t*9.5; p.x+=t*w*2.2; p=mod(p-c+vec3(20.,8.,20.)*z,vec3(40.,22.,40.)*z)-vec3(20.,8.,20.)*z+c; vec3 op=normalize(vec3(-.10*w,.55,0.)),zi=normalize(cross(op,cameraPosition-p)+vec3(1e-5)); float d=length(cameraPosition-p),nat=natp(p-vec3(0.,.3,0.)); p+=op*position.y*.30+zi*position.x*max(.0032,d*.0007); a=smoothstep(.4,1.6,d)*(.5+.5*position.y); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); gl_Position.x+=(1.-nat)*1e5; }',
    fragmentShader:
      'uniform float o; uniform vec3 k; varying float a; varying vec2 q; void main(){ gl_FragColor=vec4(k,o*(.10+.32*a)*(1.-abs(q.x))); }',
  });
  scene.add(rn);
}
/** toont elk beeld regen of sneeuw rond het oog, of niets bij droog weer */
export function updateRain() {
  const wi = G.snow > 0.5;
  sn.visible = wi && W.rain > 0.03;
  rn.visible = !wi && W.rain > 0.03;
  if (W.rain > 0.03) droogkaart(G.eye, G.rainK);
  else G.schuil = 0;
  for (const [m, f, h] of [
    [sn, 1.7, 0.05],
    [rn, 1.5, 0.02],
  ])
    if (m.visible) {
      const u = m.material.uniforms;
      u.o.value = W.rain;
      u.c.value.copy(G.eye);
      u.z.value = G.rainK;
      u.k.value.copy(U.uAmb.value).multiplyScalar(f).addScalar(h);
    }
}
