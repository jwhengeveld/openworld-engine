// Bouwpakketten: dieren, boten, meubels en auto-onderdelen als losse vormen die je in een pose tekent.
import { vergroof } from '../beeld/afstand.js';
import * as T from 'three';
import { Veel, verweef, patch, bin, G } from '../kern/core.js';
import { propMat, GB } from '../bouw/geo.js';
import { waarM } from '../wereld/markt.js';
import { Spul, VERF, TINT } from '../bouw/waren.js';
import { M, Q, E, P, Sc, scene, PI } from './life.js';

/** voorraad van één vorm die per beeld in vele standen wordt getekend */
export class Pool {
  constructor(geo, mat, cap, col, sh = true) {
    const an = mat.userData.anim;
    if (geo.attributes.aRM) verweef(geo, ['color', 'aRM', 'aP']);
    const m = (this.m = new Veel(geo, mat, cap, { kleur: !!col, vorig: true, extra: an ? { iS: 2 } : null }));
    m.castShadow = sh;
    this.cap = cap;
    this.n = 0;
    this.a = m.X.iS;
    scene.add(m);
  }
  put(x, y, z, h, s = 1, c, a, b, pitch = 0, roll = 0) {
    if (this.n >= this.cap) return;
    E.set(roll, h, pitch, 'YZX');
    Q.setFromEuler(E);
    P.set(x, y, z);
    Sc.setScalar(s);
    M.compose(P, Q, Sc);
    const i = this.n;
    this.putM(M, c);
    if (this.a) {
      this.a[i * 2] = a || 0;
      this.a[i * 2 + 1] = b || 0;
    }
  }
  putM(M, c) {
    if (this.n >= this.cap) return;
    const i = this.n++,
      K = this.m.K;
    this.m.leg(i, M);
    if (K && c) {
      K[i * 3] = c[0];
      K[i * 3 + 1] = c[1];
      K[i * 3 + 2] = c[2];
    }
  }
  end() {
    this.m.klaar(this.n);
  }
}
export const pools = {},
  /** maakt een nieuwe voorraad met naam n, vorm b en hoogstens cap stuks */
  pool = (n, b, cap, o = {}) => (pools[n] = new Pool(b.build(), o.mat || propMat(), cap, o.col, o.sh));
// delen: 1..4 poten, 5/6 vleugels, 7 kop, 8 staart; iS = (fase, vliegt)
let AN;
/** geeft het gedeelde materiaal dat dieren in de shader laat bewegen */
export const anim = () => {
  if (AN) return AN;
  AN = patch(new T.MeshStandardMaterial({ vertexColors: true }), {
    key: 'dier',
    snow: '.15',
    envK: '.6',
    vHead:
      'attribute vec3 aRM; attribute float aP; attribute vec2 iS; varying vec3 vRM,vOb; vec2 rr(vec2 p,float a){ float c=cos(a),s=sin(a); return vec2(c*p.x-s*p.y,s*p.x+c*p.y); }',
    vNormal: 'int dn=int(aP+.5); if((dn==5||dn==6)&&iS.y<.5)objectNormal=normalize(vec3(-.12,.42,dn==5?1.:-1.));',
    vBegin: `vRM=aRM; vOb=position; int dp=int(aP+.5); vec3 q=transformed;
 if(dp>=1&&dp<=4){ float a=sin(iS.x+(dp==1||dp==4?0.:3.1416))*.55; vec2 c=vec2(dp<3?.19:-.19,.40),r=rr(q.xy-c,a)+c; q=vec3(r,q.z); }
 if(dp==5||dp==6){ float sg=dp==5?1.:-1.; if(iS.y>.5){ vec2 r=rr(q.yz-vec2(.13,sg*.05),-sg*(sin(iS.x*3.)*.9+.2))+vec2(.13,sg*.05); q=vec3(q.x,r); } else { float u=(abs(q.z)-.04)/.42; q=vec3(.055-.235*u+q.x*.45,aRM.y,sg*aRM.z); } }
 if(dp==7&&iS.y<.5){ vec2 c=vec2(.10,.14),r=rr(q.xy-c,-max(0.,sin(iS.x*.7))*step(.3,sin(iS.x*.23))*1.1)+c; q=vec3(r,q.z); } if(dp==8)q.z+=sin(iS.x*2.6)*.30*max(0.,-q.x-.33); transformed=q;`,
    fHead: 'varying vec3 vRM,vOb;',
    fColor:
      '{ float fw=max(fwidth(vOb.x),fwidth(vOb.y))*150.,q=vn(vec2(vOb.x*70.+vOb.y*25.,(vOb.y+vOb.z*1.3)*190.))*.6+vn(vec2(vOb.x*130.,(vOb.y-vOb.z)*330.))*.4; diffuseColor.rgb*=mix(1.,.62+.76*q,clamp(1.2-fw,0.,1.)*step(.52,vRM.x)); }',
    fRough: 'roughnessFactor=vRM.x;',
    fEmis:
      '{ float f=pow(1.-clamp(dot(normalize((vec4(normal,0.)*viewMatrix).xyz),normalize(cameraPosition-vW)),0.,1.),3.); totalEmissiveRadiance+=diffuseColor.rgb*(uAmb*f*.45*step(.52,vRM.x)+lampLight(vW,.7)); }',
  });
  AN.userData.anim = 1;
  return AN;
};
/** dieren uit tools/dieren: vloeiende modellen; aRM = (ruwheid, hoogte en zijkant van de gevouwen vleugel) */
let DIERB = null;
/** haalt het bestand met diermodellen binnen */
export const laadDieren = async () => {
  DIERB = await bin('dier');
};
/** bouwt de geometrie van dier nummer n uit het dierenbestand */
export const dierGeo = n => {
  const h = new DataView(DIERB).getUint32(0, true),
    [nv, ni, v, i] = JSON.parse(new TextDecoder().decode(new Uint8Array(DIERB, 4, h)))[n],
    o = 4 + h,
    d = new DataView(DIERB, o + v),
    g = new T.BufferGeometry(),
    A = {
      position: [new Float32Array(nv * 3), 3],
      normal: [new Float32Array(nv * 3), 3],
      color: [new Float32Array(nv * 3), 3],
      aRM: [new Float32Array(nv * 3), 3],
      aP: [new Float32Array(nv), 1],
    };
  for (let k = 0; k < nv; k++) {
    const q = k * 18;
    for (let j = 0; j < 3; j++) {
      A.position[0][k * 3 + j] = d.getInt16(q + j * 2, true) / 20000;
      A.color[0][k * 3 + j] = (d.getUint8(q + 6 + j) / 255) ** 2;
      A.normal[0][k * 3 + j] = d.getInt8(q + 10 + j) / 127;
    }
    A.aRM[0].set([d.getUint8(q + 9) / 255, d.getInt16(q + 14, true) / 20000, d.getInt16(q + 16, true) / 20000], k * 3);
    A.aP[0][k] = d.getUint8(q + 13);
  }
  for (const n in A) g.setAttribute(n, new T.BufferAttribute(...A[n]));
  g.setIndex(new T.BufferAttribute(new Uint16Array(DIERB.slice(o + i, o + i + ni * 2)), 1));
  if (G.q.simpel) {
    g.computeBoundingSphere();
    vergroof(g, g.boundingSphere.radius / 13);
  }
  return { build: () => g };
};
const waarPool = (n, cap, f, col) => {
    const s = new Spul(4000);
    f(s);
    const p = (pools[n] = new Pool(s.geo(), waarM(G.uni), cap, col));
    p.m.userData.zeil = new T.Color(1, 1, 1);
  },
  RUG = { h: Math.PI / 2, s: 1 };
// ================= aankleding: spullen die mensen en auto's bij zich hebben
const XMAS = [0.75, 0.03, 0.03];
/** bouwt alle voorraden met spullen, zoals paraplu, rugzak en dakonderdelen */
export function kits() {
  let b;
  b = new GB().mat(0.7);
  b.col([0.9, 0.9, 0.9]);
  b.at(0.05, 2.02, 0.16).add(new T.ConeGeometry(0.56, 0.24, 10, 1, true));
  b.col([0.05, 0.05, 0.05]).at(0.05, 1.43, 0.16).cyl(0.008, 0.008, 1.18, 6);
  pool('paraplu', b, 90, { col: true, mat: dbl() });
  // rugzak en boodschappentas: gescande spullen, de rugzak in alle kleuren
  waarPool(
    'rugzak',
    60,
    s => {
      s.zet('rugzak', -0.25, 1.02, 0, RUG.h, { s: RUG.s, so: TINT });
      b = new GB().mat(0.8).col([0.05, 0.05, 0.055]);
      for (const z of [-0.1, 0.1])
        b.bar(-0.17, 1.42, z, -0.02, 1.47, z, 0.016, 6)
          .bar(-0.02, 1.47, z, 0.1, 1.36, z, 0.016, 6)
          .bar(0.1, 1.36, z, 0.06, 1.14, z * 1.25, 0.015, 6)
          .bar(0.06, 1.14, z * 1.25, -0.16, 1.06, z * 1.2, 0.012, 6);
      s.gb(b, VERF);
    },
    true
  );
  waarPool('tas', 60, s => {
    s.zet('zak', 0.02, 0.4, 0.27, 0, { s: 0.92 });
    s.zet('stok', 0.05, 0.56, 0.24, 0.4, { rz: 1.38, s: 0.62 });
    s.zet('sla', -0.03, 0.66, 0.3, 1, { s: 0.55 });
    b = new GB().mat(0.7).col([0.42, 0.3, 0.17]);
    for (const x of [-0.05, 0.09])
      b.bar(x, 0.7, 0.2, x, 0.82, 0.24, 0.005, 5)
        .bar(x, 0.82, 0.24, x, 0.82, 0.3, 0.005, 5)
        .bar(x, 0.82, 0.3, x, 0.7, 0.34, 0.005, 5);
    s.gb(b, VERF);
  });
  b = new GB().mat(0.9).col(XMAS);
  b.at(-0.02, 1.83, 0, 0, 0, 0.35).add(new T.ConeGeometry(0.095, 0.24, 12));
  b.col([0.9, 0.9, 0.88])
    .at(0.005, 1.745, 0, PI / 2, 0, 0)
    .tor(0.095, 0.025, 6, 14);
  b.at(-0.075, 1.95, 0).sph(0.032, 8, 6);
  pool('muts', b, 70);
  b = new GB().mat(0.3).col([1, 1, 1]);
  b.at(0.0, 1.7, 0).add(new T.SphereGeometry(0.128, 14, 10, 0, 7, 0, 1.75));
  pool('helm', b, 40, { col: true });
  b = new GB().mat(0.5).col([0.1, 0.45, 0.22]);
  b.at(-0.42, 1.38, 0).box(0.42, 0.46, 0.46);
  b.col([0.9, 0.9, 0.88]).at(-0.638, 1.42, 0).box(0.006, 0.14, 0.34);
  pool('box', b, 20, { col: true });
  // Nederlandse bakfiets-bak (bertt/slop-utrecht stijl): houten transportbak met voorwielen op het frame
  b = new GB().mat(0.68, 0);
  b.col([0.44, 0.26, 0.12]);
  b.at(0.98, 0.58, 0).box(0.92, 0.48, 0.68);
  b.col([0.32, 0.18, 0.08]).at(0.98, 0.84, 0).box(0.96, 0.04, 0.72);
  b.col([0.05, 0.05, 0.055]).mat(0.35, 0.7).at(0.98, 0.31, 0).box(0.88, 0.06, 0.78);
  for (const s of [-0.42, 0.42]) {
    b.col([0.03, 0.03, 0.035])
      .mat(0.85)
      .at(1.06, 0.28, s, PI / 2)
      .cyl(0.27, 0.27, 0.055, 16);
    b.col([0.65, 0.67, 0.7])
      .mat(0.25, 0.85)
      .at(1.06, 0.28, s, PI / 2)
      .cyl(0.18, 0.18, 0.062, 12);
  }
  pool('bakfiets', b, 24);
  b = new GB().mat(0.4, 0.6).col([0.45, 0.46, 0.48]);
  for (const s of [0.24, -0.24]) {
    b.bar(0.32, 0.1, s, 0.28, 0.92, s, 0.013);
    b.bar(0.62, 0.1, s, 0.3, 0.6, s, 0.013);
    for (const x of [0.34, 0.62]) {
      b.col([0.05, 0.05, 0.05])
        .at(x, 0.08, s, PI / 2)
        .cyl(0.08, 0.08, 0.03, 12);
      b.col([0.45, 0.46, 0.48]);
    }
  }
  b.col([0.45, 0.05, 0.05]).mat(0.8).at(0.44, 0.6, 0).box(0.28, 0.22, 0.42);
  pool('rollator', b, 16);
  b = new GB().mat(0.8).col([1, 1, 1]);
  b.at(0.72, 0.72, 0, 0, 0, 0.1).box(0.62, 0.22, 0.36);
  b.at(0.52, 0.9, 0, PI / 2, 0, 0).add(new T.CylinderGeometry(0.24, 0.24, 0.38, 14, 1, false, 0, 1.7));
  b.col([0.4, 0.4, 0.42]).mat(0.4, 0.6);
  for (const s of [0.2, -0.2]) {
    b.bar(0.42, 0.98, s, 0.92, 0.16, s, 0.012);
    b.bar(0.85, 0.6, s, 0.5, 0.16, s, 0.012);
    for (const x of [0.5, 0.92]) {
      b.col([0.05, 0.05, 0.05])
        .at(x, 0.13, s, PI / 2)
        .cyl(0.13, 0.13, 0.03, 14);
      b.col([0.4, 0.4, 0.42]);
    }
  }
  pool('kinderwagen', b, 16, { col: true, mat: dbl() });
  // op auto's
  b = new GB().mat(0.3).col([0.05, 0.05, 0.055]);
  b.at(-0.45, 1.64, 0).box(1.5, 0.28, 0.8);
  pool('dakkoffer', b, 16);
  b = new GB().mat(0.35).col([0.02, 0.02, 0.02]);
  for (const x of [0.0, -0.95]) b.at(x, 1.53, 0).box(0.05, 0.05, 1.2);
  b.col([0.95, 0.75, 0.1]);
  b.at(-0.4, 1.62, 0.1).add(new T.SphereGeometry(1, 20, 8).scale(1.75, 0.07, 0.3));
  b.col([0.1, 0.4, 0.6]).at(-0.4, 1.66, 0.1).box(2.9, 0.05, 0.05);
  pool('surfplank', b, 8);
  b = new GB().mat(0.95);
  for (let k = 0; k < 5; k++) {
    b.col([0.02, 0.1 + k * 0.015, 0.035])
      .at(-1.15 + k * 0.42, 1.72, 0, 0, 0, -PI / 2)
      .add(new T.ConeGeometry(0.34 - k * 0.05, 0.62, 9));
  }
  b.col([0.2, 0.12, 0.06])
    .at(-1.6, 1.72, 0, 0, 0, PI / 2)
    .cyl(0.05, 0.05, 0.4, 8);
  pool('kerstboom', b, 10);
  // slanke Nederlandse LED-lichtbalk (Hänsch DBS 4000/5000-stijl) met ijsblauwe kappen, reflectoren, STOP-matrix & sprietantenne
  b = new GB().mat(0.22, 0.45).col([0.018, 0.02, 0.025]);
  for (const s of [-0.44, 0.44]) {
    b.at(0, 1.482, s).box(0.2, 0.026, 0.11);
    b.at(0, 1.5, s).box(0.12, 0.02, 0.08);
  }
  b.col([0.04, 0.044, 0.052]).mat(0.28, 0.72).at(0, 1.518, 0).box(0.24, 0.016, 1.24);
  b.col([0.012, 0.1, 0.46])
    .mat(0.06, 0.18)
    .at(0, 1.552, -0.4)
    .box(0.21, 0.054, 0.46)
    .at(0, 1.552, 0.4)
    .box(0.21, 0.054, 0.46);
  b.col([0.72, 0.8, 0.92])
    .mat(0.15, 0.92)
    .at(0, 1.55, -0.4)
    .box(0.04, 0.026, 0.34)
    .at(0, 1.55, 0.4)
    .box(0.04, 0.026, 0.34);
  b.col([0.03, 0.035, 0.042]).mat(0.34, 0.45).at(0, 1.554, 0).box(0.25, 0.062, 0.34);
  b.col([0.02, 0.02, 0.02]).mat(0.4, 0.85).at(-0.44, 1.7, 0).cyl(0.0035, 0.008, 0.48, 6);
  pool('balk', b, 28);
  b = new GB().mat(0.18, 0, 3.8).col([0.05, 0.38, 1]);
  b.at(0, 1.554, 0).box(0.22, 0.06, 0.44);
  pool('zwaai', b, 56);
  // STOP POLITIE rood LED-matrixtransparant (voor- en achterzijde van de middenmodule)
  {
    const sc = document.createElement('canvas');
    sc.width = 256;
    sc.height = 64;
    const sx = sc.getContext('2d');
    sx.fillStyle = '#09090b';
    sx.fillRect(0, 0, 256, 64);
    sx.fillStyle = '#ff2020';
    sx.textAlign = 'center';
    sx.textBaseline = 'middle';
    sx.font = '900 28px Overpass, Arial, sans-serif';
    sx.fillText('STOP', 128, 21);
    sx.font = '900 22px Overpass, Arial, sans-serif';
    sx.fillText('POLITIE', 128, 46);
    const stx = new T.CanvasTexture(sc);
    stx.colorSpace = T.SRGBColorSpace;
    const stopMat = new T.MeshBasicMaterial({ map: stx, toneMapped: false });
    const sg = new T.BufferGeometry(),
      sp = [],
      su = [],
      si = [];
    for (const dir of [1, -1]) {
      const o = sp.length / 3;
      const x = dir * 0.132;
      for (const [u, v] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ]) {
        sp.push(x, 1.528 + v * 0.052, (u - 0.5) * 0.3 * -dir);
        su.push(u, v);
      }
      si.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
    sg.setAttribute('uv', new T.Float32BufferAttribute(su, 2));
    sg.setIndex(si);
    pools.stopBalk = new Pool(sg, stopMat, 28, false, false);
  }
  b = new GB().mat(0.18, 0, 3.8).col([0.06, 0.42, 1]);
  b.at(0, 0, -0.2).box(0.04, 0.045, 0.09).at(0, 0, 0.2).box(0.04, 0.045, 0.09);
  pool('grille', b, 28);
  // Nederlandse politiepet (operationeel tenue: donkerblauw + klep + zilveren badge) & opvallend veiligheidsvest
  b = new GB().mat(0.55, 0.1).col([0.008, 0.022, 0.072]);
  b.at(0, 1.73, 0).cyl(0.118, 0.11, 0.075, 14);
  b.col([0.005, 0.012, 0.042]).mat(0.25, 0.2).at(0.085, 1.695, 0, 0, 0, -0.12).box(0.11, 0.014, 0.175);
  b.col([0.82, 0.85, 0.9]).mat(0.3, 0.7).at(0.112, 1.728, 0).box(0.012, 0.03, 0.032);
  pool('politiepet', b, 40);
  b = new GB().mat(0.5, 0.05).col([0.01, 0.026, 0.08]);
  b.at(0, 1.24, 0).box(0.24, 0.34, 0.34);
  b.col([0.85, 0.95, 0.04]).mat(0.35, 0, 0.35);
  for (const y of [1.14, 1.26]) b.at(0, y, 0).box(0.248, 0.042, 0.348);
  b.col([0.92, 0.94, 0.96]).mat(0.3, 0, 0.2);
  b.at(0.125, 1.35, 0.09).box(0.008, 0.028, 0.09).at(-0.125, 1.34, 0).box(0.008, 0.048, 0.21);
  pool('politievest', b, 40);
  b = new GB().mat(0.4, 0, 3).col([1, 0.6, 0.05]);
  b.at(0.0, 1.55, 0).box(0.14, 0.16, 0.42);
  pool('taxi', b, 10);
}
let DB;
/** geeft het gedeelde tweezijdige materiaal met hoekpuntkleuren */
export const dbl = () =>
  (DB ||= patch(new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }), {
    key: 'dbl',
    vHead: 'attribute vec3 aRM; varying vec3 vRM;',
    vBegin: 'vRM=aRM;',
    fHead: 'varying vec3 vRM;',
    fRough: 'roughnessFactor=vRM.x;',
    fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,.7);',
  }));
export const CC = [
  [0.6, 0.04, 0.04],
  [0.03, 0.12, 0.45],
  [0.02, 0.02, 0.025],
  [0.75, 0.55, 0.05],
  [0.05, 0.3, 0.16],
  [0.45, 0.08, 0.3],
  [0.75, 0.74, 0.7],
  [0.05, 0.35, 0.42],
];
