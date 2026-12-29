// Bouwpakketten: dieren, boten, meubels en auto-onderdelen als losse vormen die je in een pose tekent.
import { vergroof } from '../beeld/afstand.js';
import * as T from 'three';
import { Veel, verweef, patch, bin, G } from '../kern/core.js';
import { propMat, GB } from '../bouw/geo.js';
import { waarM } from '../wereld/markt.js';
import { Spul, VERF, TINT } from '../bouw/waren.js';
import { M, Q, E, P, Sc, scene, PI } from './life.js';

/** voorraad van één vorm die per beeld in vele standen wordt getekend */
export class Pool { constructor(geo, mat, cap, col, sh = true) { const an = mat.userData.anim; if (geo.attributes.aRM) verweef(geo, ['color', 'aRM', 'aP']); const m = this.m = new Veel(geo, mat, cap, { kleur: !!col, vorig: true, extra: an ? { iS: 2 } : null }); m.castShadow = sh; this.cap = cap; this.n = 0; this.a = m.X.iS; scene.add(m); }
  put(x, y, z, h, s = 1, c, a, b, pitch = 0, roll = 0) { if (this.n >= this.cap) return; E.set(roll, h, pitch, 'YZX'); Q.setFromEuler(E); P.set(x, y, z); Sc.setScalar(s); M.compose(P, Q, Sc); const i = this.n; this.putM(M, c); if (this.a) { this.a[i * 2] = a || 0; this.a[i * 2 + 1] = b || 0; } }
  putM(M, c) { if (this.n >= this.cap) return; const i = this.n++, K = this.m.K; this.m.leg(i, M); if (K && c) { K[i * 3] = c[0]; K[i * 3 + 1] = c[1]; K[i * 3 + 2] = c[2]; } }
  end() { this.m.klaar(this.n); } }
export const pools = {}, 
  /** maakt een nieuwe voorraad met naam n, vorm b en hoogstens cap stuks */
  pool = (n, b, cap, o = {}) => pools[n] = new Pool(b.build(), o.mat || propMat(), cap, o.col, o.sh);
// delen: 1..4 poten, 5/6 vleugels, 7 kop, 8 staart; iS = (fase, vliegt)
let AN;
/** geeft het gedeelde materiaal dat dieren in de shader laat bewegen */
export const anim = () => { if (AN) return AN; AN = patch(new T.MeshStandardMaterial({ vertexColors: true }), { key: 'dier', snow: '.15', envK: '.6', vHead: 'attribute vec3 aRM; attribute float aP; attribute vec2 iS; varying vec3 vRM,vOb; vec2 rr(vec2 p,float a){ float c=cos(a),s=sin(a); return vec2(c*p.x-s*p.y,s*p.x+c*p.y); }',
  vNormal: 'int dn=int(aP+.5); if((dn==5||dn==6)&&iS.y<.5)objectNormal=normalize(vec3(-.12,.42,dn==5?1.:-1.));', vBegin: `vRM=aRM; vOb=position; int dp=int(aP+.5); vec3 q=transformed;
 if(dp>=1&&dp<=4){ float a=sin(iS.x+(dp==1||dp==4?0.:3.1416))*.55; vec2 c=vec2(dp<3?.19:-.19,.40),r=rr(q.xy-c,a)+c; q=vec3(r,q.z); }
 if(dp==5||dp==6){ float sg=dp==5?1.:-1.; if(iS.y>.5){ vec2 r=rr(q.yz-vec2(.13,sg*.05),-sg*(sin(iS.x*3.)*.9+.2))+vec2(.13,sg*.05); q=vec3(q.x,r); } else { float u=(abs(q.z)-.04)/.42; q=vec3(.055-.235*u+q.x*.45,aRM.y,sg*aRM.z); } }
 if(dp==7&&iS.y<.5){ vec2 c=vec2(.10,.14),r=rr(q.xy-c,-max(0.,sin(iS.x*.7))*step(.3,sin(iS.x*.23))*1.1)+c; q=vec3(r,q.z); } if(dp==8)q.z+=sin(iS.x*2.6)*.30*max(0.,-q.x-.33); transformed=q;`, fHead: 'varying vec3 vRM,vOb;',
  fColor: '{ float fw=max(fwidth(vOb.x),fwidth(vOb.y))*150.,q=vn(vec2(vOb.x*70.+vOb.y*25.,(vOb.y+vOb.z*1.3)*190.))*.6+vn(vec2(vOb.x*130.,(vOb.y-vOb.z)*330.))*.4; diffuseColor.rgb*=mix(1.,.62+.76*q,clamp(1.2-fw,0.,1.)*step(.52,vRM.x)); }', fRough: 'roughnessFactor=vRM.x;',
  fEmis: '{ float f=pow(1.-clamp(dot(normalize((vec4(normal,0.)*viewMatrix).xyz),normalize(cameraPosition-vW)),0.,1.),3.); totalEmissiveRadiance+=diffuseColor.rgb*(uAmb*f*.45*step(.52,vRM.x)+lampLight(vW,.7)); }' }); AN.userData.anim = 1; return AN; };
/** dieren uit tools/dieren: vloeiende modellen; aRM = (ruwheid, hoogte en zijkant van de gevouwen vleugel) */
let DIERB = null;
/** haalt het bestand met diermodellen binnen */
export const laadDieren = async () => { DIERB = await bin('dier'); };
/** bouwt de geometrie van dier nummer n uit het dierenbestand */
export const dierGeo = n => { const h = new DataView(DIERB).getUint32(0, true), [nv, ni, v, i] = JSON.parse(new TextDecoder().decode(new Uint8Array(DIERB, 4, h)))[n], o = 4 + h, d = new DataView(DIERB, o + v), g = new T.BufferGeometry(), A = { position: [new Float32Array(nv * 3), 3], normal: [new Float32Array(nv * 3), 3], color: [new Float32Array(nv * 3), 3], aRM: [new Float32Array(nv * 3), 3], aP: [new Float32Array(nv), 1] };
  for (let k = 0; k < nv; k++) { const q = k * 18; for (let j = 0; j < 3; j++) { A.position[0][k * 3 + j] = d.getInt16(q + j * 2, true) / 20000; A.color[0][k * 3 + j] = (d.getUint8(q + 6 + j) / 255) ** 2; A.normal[0][k * 3 + j] = d.getInt8(q + 10 + j) / 127; } A.aRM[0].set([d.getUint8(q + 9) / 255, d.getInt16(q + 14, true) / 20000, d.getInt16(q + 16, true) / 20000], k * 3); A.aP[0][k] = d.getUint8(q + 13); }
  for (const n in A) g.setAttribute(n, new T.BufferAttribute(...A[n])); g.setIndex(new T.BufferAttribute(new Uint16Array(DIERB.slice(o + i, o + i + ni * 2)), 1)); if (G.q.simpel) { g.computeBoundingSphere(); vergroof(g, g.boundingSphere.radius / 13); } return { build: () => g }; };
const waarPool = (n, cap, f, col) => { const s = new Spul(4000); f(s); const p = pools[n] = new Pool(s.geo(), waarM(G.uni), cap, col); p.m.userData.zeil = new T.Color(1, 1, 1); }, RUG = { h: Math.PI / 2, s: 1 };
// ================= aankleding: spullen die mensen en auto's bij zich hebben
const XMAS = [.75, .03, .03];
/** bouwt alle voorraden met spullen, zoals paraplu, rugzak en dakonderdelen */
export function kits() { let b;
  b = new GB().mat(.7); b.col([.9, .9, .9]); b.at(.05, 2.02, .16).add(new T.ConeGeometry(.56, .24, 10, 1, true)); b.col([.05, .05, .05]).at(.05, 1.55, .16).cyl(.008, .008, .95, 6); pool('paraplu', b, 90, { col: true, mat: dbl() });
  // rugzak en boodschappentas: gescande spullen, de rugzak in alle kleuren
  waarPool('rugzak', 60, s => { s.zet('rugzak', -.25, 1.02, 0, RUG.h, { s: RUG.s, so: TINT }); b = new GB().mat(.8).col([.05, .05, .055]); for (const z of [-.10, .10]) b.bar(-.17, 1.42, z, -.02, 1.47, z, .016, 6).bar(-.02, 1.47, z, .10, 1.36, z, .016, 6).bar(.10, 1.36, z, .06, 1.14, z * 1.25, .015, 6).bar(.06, 1.14, z * 1.25, -.16, 1.06, z * 1.2, .012, 6); s.gb(b, VERF); }, true);
  waarPool('tas', 60, s => { s.zet('zak', .02, .40, .27, 0, { s: .92 }); s.zet('stok', .05, .56, .24, .4, { rz: 1.38, s: .62 }); s.zet('sla', -.03, .66, .30, 1, { s: .55 }); b = new GB().mat(.7).col([.42, .30, .17]); for (const x of [-.05, .09]) b.bar(x, .70, .20, x, .82, .24, .005, 5).bar(x, .82, .24, x, .82, .30, .005, 5).bar(x, .82, .30, x, .70, .34, .005, 5); s.gb(b, VERF); });
  b = new GB().mat(.9).col(XMAS); b.at(-.02, 1.83, 0, 0, 0, .35).add(new T.ConeGeometry(.095, .24, 12)); b.col([.9, .9, .88]).at(.005, 1.745, 0, PI / 2, 0, 0).tor(.095, .025, 6, 14); b.at(-.075, 1.95, 0).sph(.032, 8, 6); pool('muts', b, 70);
  b = new GB().mat(.3).col([1, 1, 1]); b.at(.0, 1.70, 0).add(new T.SphereGeometry(.128, 14, 10, 0, 7, 0, 1.75)); pool('helm', b, 40, { col: true });
  b = new GB().mat(.5).col([.10, .45, .22]); b.at(-.42, 1.38, 0).box(.42, .46, .46); b.col([.9, .9, .88]).at(-.638, 1.42, 0).box(.006, .14, .34); pool('box', b, 20, { col: true });
  // Nederlandse bakfiets-bak (bertt/slop-utrecht stijl): houten transportbak met voorwielen op het frame
  b = new GB().mat(.68, 0); b.col([.44, .26, .12]);
  b.at(.98, .58, 0).box(.92, .48, .68);
  b.col([.32, .18, .08]).at(.98, .84, 0).box(.96, .04, .72);
  b.col([.05, .05, .055]).mat(.35, .7).at(.98, .31, 0).box(.88, .06, .78);
  for (const s of [-.42, .42]) { b.col([.03, .03, .035]).mat(.85).at(1.06, .28, s, PI / 2).cyl(.27, .27, .055, 16); b.col([.65, .67, .70]).mat(.25, .85).at(1.06, .28, s, PI / 2).cyl(.18, .18, .062, 12); }
  pool('bakfiets', b, 24);
  b = new GB().mat(.4, .6).col([.45, .46, .48]); for (const s of [.24, -.24]) { b.bar(.32, .10, s, .28, .92, s, .013); b.bar(.62, .10, s, .30, .60, s, .013); for (const x of [.34, .62]) { b.col([.05, .05, .05]).at(x, .08, s, PI / 2).cyl(.08, .08, .03, 12); b.col([.45, .46, .48]); } } b.col([.45, .05, .05]).mat(.8).at(.44, .60, 0).box(.28, .22, .42); pool('rollator', b, 16);
  b = new GB().mat(.8).col([1, 1, 1]); b.at(.72, .72, 0, 0, 0, .1).box(.62, .22, .36); b.at(.52, .90, 0, PI / 2, 0, 0).add(new T.CylinderGeometry(.24, .24, .38, 14, 1, false, 0, 1.7)); b.col([.4, .4, .42]).mat(.4, .6); for (const s of [.2, -.2]) { b.bar(.42, .98, s, .92, .16, s, .012); b.bar(.85, .60, s, .50, .16, s, .012); for (const x of [.50, .92]) { b.col([.05, .05, .05]).at(x, .13, s, PI / 2).cyl(.13, .13, .03, 14); b.col([.4, .4, .42]); } } pool('kinderwagen', b, 16, { col: true, mat: dbl() });
  // op auto's
  b = new GB().mat(.3).col([.05, .05, .055]); b.at(-.45, 1.64, 0).box(1.5, .28, .8); pool('dakkoffer', b, 16); b = new GB().mat(.35).col([.02, .02, .02]); for (const x of [.0, -.95]) b.at(x, 1.53, 0).box(.05, .05, 1.2); b.col([.95, .75, .1]); b.at(-.4, 1.62, .1).add(new T.SphereGeometry(1, 20, 8).scale(1.75, .07, .30)); b.col([.1, .4, .6]).at(-.4, 1.66, .1).box(2.9, .05, .05); pool('surfplank', b, 8);
  b = new GB().mat(.95); for (let k = 0; k < 5; k++) { b.col([.02, .10 + k * .015, .035]).at(-1.15 + k * .42, 1.72, 0, 0, 0, -PI / 2).add(new T.ConeGeometry(.34 - k * .05, .62, 9)); } b.col([.2, .12, .06]).at(-1.6, 1.72, 0, 0, 0, PI / 2).cyl(.05, .05, .4, 8); pool('kerstboom', b, 10);
  // slanke Nederlandse LED-lichtbalk (Hänsch DBS 4000/5000-stijl) met ijsblauwe kappen, reflectoren, STOP-matrix & sprietantenne
  b = new GB().mat(.22, .45).col([.018, .020, .025]);
  for (const s of [-.44, .44]) { b.at(0, 1.482, s).box(.20, .026, .11); b.at(0, 1.500, s).box(.12, .020, .08); }
  b.col([.04, .044, .052]).mat(.28, .72).at(0, 1.518, 0).box(.24, .016, 1.24);
  b.col([.012, .10, .46]).mat(.06, .18).at(0, 1.552, -.40).box(.21, .054, .46).at(0, 1.552, .40).box(.21, .054, .46);
  b.col([.72, .80, .92]).mat(.15, .92).at(0, 1.550, -.40).box(.04, .026, .34).at(0, 1.550, .40).box(.04, .026, .34);
  b.col([.03, .035, .042]).mat(.34, .45).at(0, 1.554, 0).box(.25, .062, .34);
  b.col([.02, .02, .02]).mat(.4, .85).at(-.44, 1.70, 0).cyl(.0035, .008, .48, 6);
  pool('balk', b, 28);
  b = new GB().mat(.18, 0, 3.8).col([.05, .38, 1]); b.at(0, 1.554, 0).box(.22, .060, .44); pool('zwaai', b, 56);
  // STOP POLITIE rood LED-matrixtransparant (voor- en achterzijde van de middenmodule)
  {
    const sc = document.createElement('canvas'); sc.width = 256; sc.height = 64; const sx = sc.getContext('2d');
    sx.fillStyle = '#09090b'; sx.fillRect(0, 0, 256, 64);
    sx.fillStyle = '#ff2020'; sx.textAlign = 'center'; sx.textBaseline = 'middle';
    sx.font = '900 28px Overpass, Arial, sans-serif'; sx.fillText('STOP', 128, 21);
    sx.font = '900 22px Overpass, Arial, sans-serif'; sx.fillText('POLITIE', 128, 46);
    const stx = new T.CanvasTexture(sc); stx.colorSpace = T.SRGBColorSpace;
    const stopMat = new T.MeshBasicMaterial({ map: stx, toneMapped: false });
    const sg = new T.BufferGeometry(), sp = [], su = [], si = [];
    for (const dir of [1, -1]) { const o = sp.length / 3; const x = dir * .132; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { sp.push(x, 1.528 + v * .052, (u - .5) * .30 * -dir); su.push(u, v); } si.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3)); sg.setAttribute('uv', new T.Float32BufferAttribute(su, 2)); sg.setIndex(si);
    pools.stopBalk = new Pool(sg, stopMat, 28, false, false);
  }
  b = new GB().mat(.18, 0, 3.8).col([.06, .42, 1]); b.at(0, 0, -.20).box(.04, .045, .09).at(0, 0, .20).box(.04, .045, .09); pool('grille', b, 28);
  // Nederlandse politiepet (operationeel tenue: donkerblauw + klep + zilveren badge) & opvallend veiligheidsvest
  b = new GB().mat(.55, .1).col([.008, .022, .072]);
  b.at(0, 1.73, 0).cyl(.118, .110, .075, 14);
  b.col([.005, .012, .042]).mat(.25, .2).at(.085, 1.695, 0, 0, 0, -.12).box(.11, .014, .175);
  b.col([.82, .85, .90]).mat(.3, .7).at(.112, 1.728, 0).box(.012, .030, .032);
  pool('politiepet', b, 40);
  b = new GB().mat(.5, .05).col([.010, .026, .080]);
  b.at(0, 1.24, 0).box(.24, .34, .34);
  b.col([.85, .95, .04]).mat(.35, 0, .35);
  for (const y of [1.14, 1.26]) b.at(0, y, 0).box(.248, .042, .348);
  b.col([.92, .94, .96]).mat(.3, 0, .2);
  b.at(.125, 1.35, .09).box(.008, .028, .09).at(-.125, 1.34, 0).box(.008, .048, .21);
  pool('politievest', b, 40);
  b = new GB().mat(.4, 0, 3).col([1, .6, .05]); b.at(.0, 1.55, 0).box(.14, .16, .42); pool('taxi', b, 10);
}
let DB;
/** geeft het gedeelde tweezijdige materiaal met hoekpuntkleuren */
export const dbl = () => DB ||= patch(new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }), { key: 'dbl', vHead: 'attribute vec3 aRM; varying vec3 vRM;', vBegin: 'vRM=aRM;', fHead: 'varying vec3 vRM;', fRough: 'roughnessFactor=vRM.x;', fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,.7);' });
export const CC = [[.6, .04, .04], [.03, .12, .45], [.02, .02, .025], [.75, .55, .05], [.05, .30, .16], [.45, .08, .30], [.75, .74, .70], [.05, .35, .42]];
