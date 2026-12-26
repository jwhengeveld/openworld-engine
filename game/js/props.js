// Straatmeubilair op de echte plekken uit de BGT; hekken, hagen, naamborden en de lantaarn-lichtkaart.
import * as T from 'three'; import { G, U, patch, Hash, hash2, cls, terrain, plekken, elk, bordNr, addSeg, Veel } from './core.js'; import { GB, Scatter, propMat, bikeGeo } from './geo.js'; import { opTegel, afTegel } from './world.js';
export const poles = new Hash(10);
export async function buildProps(scene, W) {
  const put = (n, g, o) => new Scatter(scene, g, plekken(n), o), pole = (n, r) => elk(n, (x, y, z) => poles.add({ x, z, y, r }));
  // lantaarns op de echte BGT-plekken, per buurt en wegtype: Nieuwegeins bordeauxrood, woonerf-paddenstoel, antraciet en historische sierlantaarn (Vreeswijk/Jutphaas)
  const mast = (kleur, h = 5.9, u = .75) => { const g = new GB().col(kleur).mat(.46, .35); g.at(0, .55, 0).cyl(.075, .086, 1.1, 10); g.at(0, 1.1 + (h - 1.3) / 2, 0).cyl(.04, .062, h - 1.3, 8); g.bar(0, h - .32, 0, u * .38, h - .05, 0, .028, 6).bar(u * .38, h - .05, 0, u, h, 0, .026, 6); g.col([.14, .15, .16]).mat(.42, .5); g.at(u + .23, h, 0, 0, 0, .04).box(.60, .072, .22); g.col([1, .82, .54]).mat(.3, 0, 1); g.at(u + .25, h - .042, 0, 0, 0, .04).box(.44, .012, .16); return g.build(); };
  const erfMast = () => { const g = new GB().col([.185, .026, .032]).mat(.48, .3); g.at(0, 1.85, 0).cyl(.042, .062, 3.7, 9); g.col([.18, .17, .16]).mat(.45, .4).at(0, 3.86, 0).cyl(.10, .34, .18, 14); g.col([1, .80, .50]).mat(.25, 0, 1).at(0, 3.73, 0).cyl(.18, .14, .12, 12); return g.build(); };
  const sierMast = () => { const g = new GB().col([.020, .052, .032]).mat(.45, .45); g.at(0, .38, 0).cyl(.09, .12, .76, 10); g.at(0, 2.15, 0).cyl(.045, .072, 2.9, 10); g.at(0, .78, 0).cyl(.11, .09, .09, 10).at(0, 3.62, 0).cyl(.09, .05, .12, 10); g.col([1, .80, .48]).mat(.2, 0, 1).at(0, 3.92, 0).cyl(.17, .12, .38, 6); g.col([.020, .052, .032]).mat(.42, .5).at(0, 4.22, 0).cyl(.03, .26, .24, 6).at(0, 4.38, 0).cyl(.015, .03, .12, 6); return g.build(); };
  const Lrood = [], Lerf = [], Lgrijs = [], Lsier = [];
  const addBreek = (sc, lijst, soort, r, metLicht = false) => {
    for (const q of lijst) {
      const o = { x: q[0], z: q[2], y: q[1], r, breek: { soort, sc, item: q, h: q[3] || 0, kleur: q[5] || null, licht: null } };
      if (metLicht) lampPoles.set(q, o);
      poles.add(o);
    }
  };
  const lampPoles = new Map();
  elk('lamp', (x, y, z, h, i) => {
    const p = [x, y, z, h, 1], c = cls(x, z);
    const inVreeswijk = x > 480 && x < 860 && z > 2240 && z < 2760 && c !== 1;
    const inJutphaas = x > 540 && x < 820 && z > -1360 && z < -1050 && c !== 1;
    const inZuilenstein = x > -120 && x < 520 && z > -1860 && z < -1180 && c !== 1;
    const inKlooster = x > 1520 && z > 200;
    const inMuntPlein = Math.hypot(x + 545, z + 1505) < 165;
    const isErfZone = (x < -140 && z > 220 && z < 1550) || (x > 80 && x < 1200 && z > 620 && z < 1850) || (x < 460 && z > 1550 && z < 2700);
    if (inVreeswijk || inJutphaas) Lsier.push(p);
    else if (isErfZone && (c === 2 || c === 5 || c === 7 || c === 14) && hash2(i, 13) < .58) Lerf.push(p);
    else if (inZuilenstein || inMuntPlein || (inKlooster && hash2(i, 17) < .78) || (c !== 1 && hash2(i, 23) < .24)) Lgrijs.push(p);
    else Lrood.push(p);
  });
  addBreek(new Scatter(scene, mast([.185, .026, .032], 6.0, .78), Lrood, { R: 260, cap: 520 }), Lrood, 'lamp', .1, true);
  addBreek(new Scatter(scene, mast([.048, .052, .058], 5.8, .66), Lgrijs, { R: 240, cap: 260 }), Lgrijs, 'lamp', .1, true);
  addBreek(new Scatter(scene, erfMast(), Lerf, { R: 180, cap: 200 }), Lerf, 'lamp', .1, true);
  addBreek(new Scatter(scene, sierMast(), Lsier, { R: 170, cap: 110 }), Lsier, 'lamp', .1, true);
  let b = new GB().col([.10, .10, .11]).mat(.6, .2); b.at(0, .45, 0).cyl(.055, .06, .9, 10); b.col([.75, .74, .70]).mat(.5); b.at(0, .74, 0).cyl(.061, .061, .1, 10); b.col([.45, .03, .02]); b.at(0, .84, 0).cyl(.061, .061, .06, 10); { const L = []; elk('paaltje', (x, y, z, h) => L.push([x, y, z, h, 1])); addBreek(new Scatter(scene, b.build(), L, { R: 110, cap: 350 }), L, 'paaltje', .08); }
  b = new GB().col([.62, .63, .64]).mat(.4, .5); b.at(0, 4, 0).cyl(.03, .055, 8, 8); put('vlag', b.build(), { R: 250, cap: 70 });
  b = new GB().col([.30, .31, .32]).mat(.45, .5); b.at(0, 1.75, 0).cyl(.055, .065, 3.5, 12); b.at(0, .12, 0).cyl(.12, .13, .24, 12); b.col([.70, .70, .68]).mat(.5); b.at(.02, 2.95, 0).box(.012, 1.16, .54); b.col([.012, .012, .013]).mat(.6); b.at(.03, 2.95, 0).box(.012, 1.10, .48); b.at(.10, 2.95, 0).box(.15, .94, .30); for (const y of [3.22, 2.95, 2.68]) { b.col([.015, .015, .016]).mat(.5); b.at(.27, y, 0, 0, 0, Math.PI / 2 - .12).add(new T.CylinderGeometry(.125, .125, .22, 18, 1, true, -.4 - Math.PI / 2 - Math.PI / 2, Math.PI + .8)); } [[[.10, .008, .006], 3.22], [[.10, .055, .004], 2.95], [[.006, .07, .025], 2.68]].forEach(([c, y]) => { b.col(c).mat(.18, 0, 0); b.at(.178, y, 0, 0, 0, -Math.PI / 2).cyl(.112, .112, .012, 20); }); b.col([.75, .52, .02]).mat(.4); b.at(.08, 1.08, 0).box(.07, .17, .10); b.col([.02, .02, .02]); b.at(.12, 1.08, 0, 0, 0, Math.PI / 2).cyl(.028, .028, .012, 12); { const L = []; elk('verkeerslicht', (x, y, z, h) => L.push([x, y, z, h, 1])); addBreek(new Scatter(scene, b.build(), L, { R: 200, cap: 90 }), L, 'verkeerslicht', .1); }
  // bank
  b = new GB().col([.16, .10, .06]).mat(.75); for (let k = 0; k < 4; k++) b.at(-.18 + k * .12, .46, 0).box(.10, .035, 1.75); for (let k = 0; k < 3; k++) b.at(-.27 - k * .025, .60 + k * .12, 0, 0, 0, .2).box(.03, .10, 1.75); b.col([.05, .05, .055]).mat(.5, .4); for (const z of [-.7, .7]) { b.at(-.02, .23, z).box(.42, .05, .05); b.at(.14, .23, z).box(.05, .46, .05); b.at(-.24, .42, z, 0, 0, .2).box(.045, .9, .05); } put('bank', b.build(), { R: 130, cap: 110 });
  // abri
  b = new GB().col([.12, .13, .14]).mat(.35, .6); b.at(0, 2.45, 0).box(1.6, .10, 4.1); for (const [x, z] of [[-.7, -1.95], [-.7, 1.95], [-.7, 0], [.65, -1.95], [.65, 1.95]]) b.at(x, 1.2, z).box(.06, 2.4, .06); b.col([.035, .05, .055]).mat(.04, .1); b.at(-.7, 1.25, 0).box(.012, 2., 3.8); b.at(0, 1.25, -1.95).box(1.25, 2., .012); b.col([.75, .75, .72]).mat(.3, 0, 3); b.at(0, 1.3, 1.95).box(1.2, 1.75, .11); b.col([.22, .16, .1]).mat(.7); b.at(-.45, .48, -.2).box(.35, .05, 2.4); put('abri', b.build(), { R: 220, cap: 40 });
  b = new GB().col([1, 1, 1]).mat(.5, .2); b.at(0, .5, 0).cyl(.21, .19, .86, 14); b.col([.04, .04, .045]).mat(.5, .3); b.at(0, .97, 0).cyl(.13, .22, .11, 14); { const L = []; elk('prullenbak', (x, y, z, h, i) => { const wc = Math.hypot(x + 545, z + 1505) < 220 || Math.hypot(x + 150, z + 2845) < 220 || Math.hypot(x, z - 2450) < 220 || Math.hypot(x + 150, z + 90) < 260; L.push([x, y, z, h, 1, wc || hash2(i, 31) < .35 ? [.24, .016, .065] : [.09, .13, .10]]); }); addBreek(new Scatter(scene, b.build(), L, { R: 115, cap: 70, kleur: true }), L, 'prullenbak', .22); }
  b = new GB().col([.62, .24, .02]).mat(.4); b.at(0, .8, 0).box(.5, 1.05, .9); b.col([.05, .05, .05]); b.at(0, .15, 0).box(.4, .3, .7); b.at(.255, 1.1, 0).box(.01, .06, .5); put('brievenbus', b.build(), { R: 160, cap: 12 });
  b = new GB().col([.20, .24, .22]).mat(.6, .1); b.at(0, .55, 0).box(.35, 1.1, .8); b.col([.15, .18, .16]); b.at(0, 1.13, 0).box(.42, .06, .88); put('kast', b.build(), { R: 120, cap: 90 }); pole('kast', .4);
  b = new GB().col([.11, .12, .13]).mat(.55, .35); b.at(0, .04, 0).box(1.55, .08, 1.55); b.col([.08, .09, .10]).mat(.45, .4); b.at(0, .62, 0).rbox(.72, 1.12, .68, .05); b.col([.52, .54, .55]).mat(.32, .75); b.at(.34, .82, 0, 0, 0, -.18).rbox(.12, .36, .46, .03); b.col([.04, .28, .08]).mat(.4); b.at(0, 1.19, 0).box(.68, .05, .64); put('container', b.build(), { R: 160, cap: 40 }); pole('container', .8);
  b = new GB().col([.28, .30, .30]).mat(.5, .5); b.at(0, 3.6, 0).cyl(.09, .14, 7.2, 10); b.bar(0, 6.4, 0, 3., 6.6, 0, .035, 6).bar(0, 7., 0, 3., 6.6, 0, .02, 5); b.col([.25, .10, .06]).mat(.4); b.at(.3, 6.43, 0, 0, 0, 1.5).cyl(.06, .06, .25, 8); put('mast', b.build(), { R: 420, cap: 104 }); pole('mast', .15);
  // speeltoestel en kunst
  b = new GB().col([.45, .04, .03]).mat(.45); for (const [x, z] of [[-1.2, -.6], [-1.2, .6], [1.2, -.6], [1.2, .6]]) b.bar(x, 0, z, x * .95, 2.1, z * .1, .045, 8); b.bar(-1.15, 2.1, 0, 1.15, 2.1, 0, .05, 8); b.col([.5, .5, .5]).mat(.4, .8); for (const x of [-.8, -.4, .4, .8]) b.bar(x, 2.1, 0, x, .55, 0, .01, 4); b.col([.03, .03, .03]).mat(.8); b.at(-.6, .53, 0).box(.45, .04, .2); b.at(.6, .53, 0).box(.45, .04, .2); { const L = []; elk('speel', (x, y, z, h, i) => { if (i % 3 === 0) L.push([x, y, z, h, 1]); }); new Scatter(scene, b.build(), L, { R: 160, cap: 60 }); }
  b = new GB().col([.18, .30, .28]).mat(.35, .8); b.at(0, .4, 0).box(.9, .8, .9); b.at(0, 1.7, 0, .4, .3, .2).add(new T.TorusKnotGeometry(.42, .12, 80, 8)); put('kunst', b.build(), { R: 200, cap: 26 }); pole('kunst', .6);
  // fietsenrek met geparkeerde fietsen
  b = new GB().col([.5, .51, .52]).mat(.35, .8); b.bar(-.35, 0, 0, -.35, .75, 0, .024, 8).bar(.35, 0, 0, .35, .75, 0, .024, 8).bar(-.35, .75, 0, .35, .75, 0, .024, 8); put('fietsenrek', b.build(), { R: 110, cap: 260 });
  const bk = [], BC = [[.03, .03, .035], [.03, .03, .035], [.05, .06, .08], [.30, .31, .32], [.03, .08, .20], [.28, .03, .03], [.04, .14, .10], [.55, .56, .56]]; elk('fietsenrek', (x, y, z, h, i) => { for (const s of [-1, 1]) if (hash2(i, s + 9) < .52) bk.push([x - Math.sin(h) * .16 * s, y, z - Math.cos(h) * .16 * s, h + (hash2(i, s) < .5 ? Math.PI : 0) + (hash2(i, s + 3) - .5) * .1, 1, BC[hash2(i, s + 20) * BC.length | 0]]); });
  const bmat = patch(new T.MeshStandardMaterial({ vertexColors: true }), { key: 'bikep', vHead: 'attribute vec3 aRM; varying vec3 vRM;', vBegin: 'vRM=aRM;', fHead: 'varying vec3 vRM;', fRough: 'roughnessFactor=vRM.x;', fEmis: 'metalnessFactor=vRM.y; totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,.7);' }); G.bikeStatic = bmat; G.bikeScatter = new Scatter(scene, bikeGeo(false), bk, { R: 80, cap: 240, mat: bmat, kleur: true });
  hekken(scene); naamborden(scene, W.bordnamen); spoor(scene, W.rails); lampen(lampPoles);
}
/** lichtkaart: een venster van 640 m rond de speler met de gloed van lantaarns en winkels, 1 m per beeldpunt */
const LN = 640; let lc, lg, lt, vlek, lx = 1e9, lz = 1e9; const lcel = new Map(), LC = 80;
const vlekje = (r, st) => { const c = document.createElement('canvas'); c.width = c.height = r * 2; const g = c.getContext('2d'), q = g.createRadialGradient(r, r, 0, r, r, r); for (const [a, b] of st) q.addColorStop(a, `rgba(255,255,255,${b.toFixed(3)})`); g.fillStyle = q; g.fillRect(0, 0, 2 * r, 2 * r); return c; };
function lampen(lampPoles) {
  lc = document.createElement('canvas'); lc.width = lc.height = LN; lg = lc.getContext('2d'); vlek = vlekje(16, Array.from({ length: 9 }, (_, k) => [k / 8, .62 / Math.pow(1 + (k * 2 / 5.2) ** 2, 1.7) * (1 - (k / 8) ** 3)])); const w = vlekje(10, [[0, 1], [.4, .4], [1, 0]]);
  const add = (x, z, k) => { const e = [x, z, k, 0], c = Math.floor(x / LC) * 1000 + Math.floor(z / LC), l = lcel.get(c); l ? l.push(e) : lcel.set(c, [e]); return e; };
  const lampByPos = new Map();
  for (const p of lampPoles.values()) lampByPos.set(`${Math.round(p.x * 10)},${Math.round(p.z * 10)}`, p);
  elk('lamp', (x, y, z, h) => { const e = add(x + Math.cos(h) * .9, z - Math.sin(h) * .9, 0), p = lampByPos.get(`${Math.round(x * 10)},${Math.round(z * 10)}`); if (p) p.breek.licht = e; });
  for (const [x, y, k] of G.glow || []) add(x, -y, k);
  lt = new T.CanvasTexture(lc); lt.flipY = false; lt.colorSpace = T.NoColorSpace; lt.generateMipmaps = false; lt.minFilter = T.LinearFilter; U.uLampMap.value = lt; G.lampVlek = w;
}
function lampVenster(x, z) { if (!G.lampVuil && Math.abs(x - lx) < 60 && Math.abs(z - lz) < 60) return; G.lampVuil = 0; lx = Math.round(x); lz = Math.round(z); lg.globalCompositeOperation = 'source-over'; lg.fillStyle = '#000'; lg.fillRect(0, 0, LN, LN); lg.globalCompositeOperation = 'lighter'; const h = LN / 2, q = G.lampVlek; for (let i = Math.floor((lx - h - 16) / LC); i <= Math.floor((lx + h + 16) / LC); i++) for (let j = Math.floor((lz - h - 16) / LC); j <= Math.floor((lz + h + 16) / LC); j++) for (const [a, b, k, uit] of lcel.get(i * 1000 + j) || []) { if (uit) continue; const u = a - lx + h, v = b - lz + h; if (k) { lg.globalAlpha = k * .5; lg.drawImage(q, u - 10, v - 10); lg.globalAlpha = 1; } else lg.drawImage(vlek, u - 16, v - 16); } lt.needsUpdate = true; U.uLampR.value.set(lx, lz, LN, 0); }
export function updateProps(x, z) { lampVenster(x, z); bordVenster(x, z); spoorVenster(x, z); }

// ---- hekken en hagen, per tegel; de geometrie komt kant en klaar uit de hulpdraad (tegel.js)
function hekken(scene) { // 0 hek 1 muur 2 geluidsscherm 3 haag 4 schutting 5 leuning
  const m = patch(new T.MeshStandardMaterial({ side: T.DoubleSide }), { key: 'fence', vHead: 'attribute vec4 aF; varying vec4 vF;', vBegin: 'vF=aF;', fHead: 'varying vec4 vF;', fColor: /* glsl */`float u=vF.x,v=vF.y,h=vF.z; int k=int(vF.w+.5); vec3 c=vec3(.3); float rr=.7; float d=length(vW-cameraPosition);
 if(k==0){ float b=abs(fract(u/.115)-.5)*.115; bool on=b>.0475||abs(v-h+.03)<.025||abs(v-.14)<.02||abs(fract(u/2.5)-.5)*2.5>1.225; if(d>45.){ if(h21(floor(gl_FragCoord.xy))>.34)discard; } else if(!on)discard; c=vec3(.045,.07,.055); rr=.45; }
 else if(k==1){ vec2 q=vec2(u/.22,v/.06); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q); float j=step(.05,f.x)*step(.17,f.y); c=mix(vec3(.33,.31,.28),vec3(.24,.115,.075)*(.75+.5*h21(floor(q))),j); if(v>h-.07)c=vec3(.36,.35,.33); }
 else if(k==2){ c=vec3(.16,.20,.17)*(.8+.3*step(.5,fract(v/.5))); if(abs(fract(u/3.)-.5)*3.>1.42)c=vec3(.3); }
 else if(k==3){ float n=vn(vec2(u*11.,v*11.))*.6+vn(vec2(u*27.,v*27.))*.4; if(v>h-.12+.12*vn(vec2(u*8.,1.)))discard; c=mix(vec3(.018,.035,.010),vec3(.085,.135,.030),n)*(.55+.55*v/h); c*=mix(vec3(.55,.62,.40),vec3(1.),smoothstep(24.,33.,d)); rr=1.; }
 else if(k==4){ float p=fract(v/.15),fs=h21(floor(vW.xz/19.)+.5); c=(fs<.38?vec3(.20,.118,.066):fs<.66?vec3(.165,.15,.13):fs<.86?vec3(.15,.13,.082):vec3(.042,.040,.040))*mix(.76,1.22,h21(vec2(floor(v/.15),floor(u/2.))))*(.78+.4*vn(vec2(u*1.5,v*40.))); c*=smoothstep(0.,.10,p); if(abs(fract(u/1.95)-.5)*1.95>.925)c=vec3(.21,.205,.19); }
 else { float b=abs(fract(u/.13)-.5)*.13; bool on=b>.055||v>h-.05||abs(v-.1)<.02; if(d>70.){ if(h21(floor(gl_FragCoord.xy))>.35)discard; } else if(!on)discard; c=vec3(.33,.35,.36); rr=.4; }
 diffuseColor.rgb=c*mix(1.,.7,uWet);`, fRough: 'roughnessFactor=rr;', fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,.7);' });
  opTegel.push(t => { if (!t.hek) return; const F = t.hek; for (let i = 0; i < F.length; i += 8) addSeg([F[i], F[i + 1], F[i + 3], F[i + 4], Math.min(F[i + 2], F[i + 5]) - .3, Math.max(F[i + 2], F[i + 5]) + F[i + 6]], t.k); const G2 = t.hekG, g = new T.BufferGeometry(); if (!G2.ix.length) return; g.setAttribute('position', new T.BufferAttribute(G2.p, 3)); g.setAttribute('normal', new T.BufferAttribute(G2.n, 3)); g.setAttribute('aF', new T.BufferAttribute(G2.f, 4)); g.setIndex(new T.BufferAttribute(G2.ix, 1)); g.computeBoundingSphere(); const q = t.hekM = new T.Mesh(g, m); q.castShadow = q.receiveShadow = true; q.matrixAutoUpdate = false; scene.add(q); });
  afTegel.push(t => { if (t.hekM) { scene.remove(t.hekM); t.hekM.geometry.dispose(); } });
}
// ---- blauwe straatnaamborden met de echte namen: 64 vakken op een vel, steeds voor de dichtstbijzijnde straten
const VK = 64, BW = 512, BH = 64; let bc, bg, bt, bm, bpaal, bnam, bord = [], bx = 1e9, bz = 1e9; const vak = new Map(), vrij = [];
function naamborden(scene, namen) {
  bnam = namen; const nr = bordNr(); elk('naam', (x, y, z, h, i) => bord.push([x, y, z, h, nr[i]])); bc = document.createElement('canvas'); bc.width = BW * 4; bc.height = BH * 16; bg = bc.getContext('2d'); bg.textBaseline = 'middle'; bg.textAlign = 'center'; bt = new T.CanvasTexture(bc); bt.colorSpace = T.SRGBColorSpace; bt.flipY = false; bt.anisotropy = 8; for (let i = VK - 1; i >= 0; i--) vrij.push(i);
  const g = new T.BufferGeometry(), p = [], n = [], u = [], ix = []; for (const s of [1, -1]) { const o = p.length / 3; for (const [a, b, c, d] of [[-1, -1, 0, 1], [1, -1, 1, 1], [1, 1, 1, 0], [-1, 1, 0, 0]]) { p.push(.034 * s, 2.35 + b * .058, -a * .46 * s); n.push(s, 0, 0); u.push(c, d); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix);
  bm = new Veel(g, patch(new T.MeshStandardMaterial({ roughness: .35, side: T.DoubleSide }), { key: 'naam', uniforms: { tV: { value: bt } }, vHead: 'varying vec2 vB;', vBegin: 'float k=instanceMatrix[0].w; vB=(uv+vec2(mod(k,4.),floor(k/4.)))/vec2(4.,16.);', fHead: 'uniform sampler2D tV;', fColor: 'diffuseColor.rgb*=texture2D(tV,vB).rgb;', fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,1.);' }), 200); bm.castShadow = false; scene.add(bm);
  const b = new GB().col([.42, .43, .44]).mat(.4, .6); b.at(0, 1.2, 0).cyl(.024, .024, 2.4, 8); const naamGeo = b.build(); bpaal = new Veel(naamGeo, propMat(), 200); scene.add(bpaal);
  for (const q of bord) poles.add({ x: q[0], z: q[2], y: q[1], r: .08, breek: { soort: 'naam', item: q, h: q[3], paalGeo: naamGeo } });
}
function bordVenster(x, z) {
  if (!G.bordVuil && Math.hypot(x - bx, z - bz) < 25) return; G.bordVuil = 0; bx = x; bz = z; let L = []; for (const q of bord) { if (q.uit) continue; const d = Math.hypot(q[0] - x, q[2] - z); if (d < 170) L.push([d, q]); } L.sort((a, b) => a[0] - b[0]); const nodig = new Set(); for (const [, q] of L) if (nodig.size < VK) nodig.add(q[4]); for (const [n, k] of vak) if (!nodig.has(n) && vrij.length < 8) { vak.delete(n); vrij.push(k); } let nieuw = false;
  for (const n of nodig) { if (vak.has(n)) continue; if (!vrij.length) for (const [m, k] of vak) if (!nodig.has(m)) { vak.delete(m); vrij.push(k); break; } const k = vrij.pop(); if (k === undefined) break; vak.set(n, k); nieuw = true; const X = k % 4 * BW, Y = (k / 4 | 0) * BH, g = bg, t = bnam[n]; g.fillStyle = '#0b3a8c'; g.fillRect(X, Y, BW, BH); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(X + 5, Y + 5, BW - 10, BH - 10); g.fillStyle = '#fff'; let s = 38; do { g.font = `600 ${s}px Overpass, "Arial Narrow", Arial, sans-serif`; s -= 2; } while (g.measureText(t).width > BW - 40); g.fillText(t, X + BW / 2, Y + BH / 2 + 2); }
  if (nieuw) bt.needsUpdate = true; let i = 0; for (const [, q] of L) { const k = vak.get(q[4]); if (k === undefined || i >= 200) continue; bm.zet(i, q[0], q[1], q[2], q[3]); bm.A[i * 16 + 3] = k; bpaal.zet(i, q[0], q[1], q[2], 0); i++; } bm.klaar(i); bpaal.klaar(i);
}
// ---- rails, dwarsliggers en bovenleiding langs het echte spoor
let ligger, ligP = [], sx = 1e9, sz = 1e9;
function spoor(scene, rails) {
  const m = patch(new T.MeshStandardMaterial({ color: 0x6d625a, metalness: .75, roughness: .35, side: T.DoubleSide }), { key: 'rail', fColor: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.055,.035),step(normalize((vec4(normal,0.)*viewMatrix).xyz).y,.5)); ', fRough: 'float zij=step(normalize((vec4(normal,0.)*viewMatrix).xyz).y,.5); roughnessFactor=mix(.28,.9,zij); metalnessFactor=1.-zij;' }), draad = new T.LineBasicMaterial({ color: 0x15171a }); let P = [], N = [], I = [], D = [], len = 0;
  const af = () => { if (!P.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(I); const q = new T.Mesh(g, m); q.receiveShadow = true; q.matrixAutoUpdate = false; scene.add(q); const l = new T.BufferGeometry(); l.setAttribute('position', new T.Float32BufferAttribute(D, 3)); const w = new T.LineSegments(l, draad); w.matrixAutoUpdate = false; scene.add(w); (G.spoor ||= []).push(q, w); P = []; N = []; I = []; D = []; len = 0; };
  for (const t of rails) { let rest = 0; for (let i = 0; i + 5 < t.length; i += 3) { const A = [t[i], t[i + 2], -t[i + 1]], B = [t[i + 3], t[i + 5], -t[i + 4]], dx = B[0] - A[0], dz = B[2] - A[2], L = Math.hypot(dx, dz); if (L > 12 || L < .01) continue; const ax = -dz / L, az = dx / L, h = Math.atan2(-dz, dx);
    for (const off of [-.7175, .7175]) { const o = P.length / 3, w = .035; for (const Q of [A, B]) for (const [s, y] of [[-w, -.12], [-w, .06], [w, .06], [w, -.12]]) { P.push(Q[0] + ax * (off + s), Q[1] + y, Q[2] + az * (off + s)); N.push(y > 0 ? 0 : ax * Math.sign(s), y > 0 ? 1 : 0, y > 0 ? 0 : az * Math.sign(s)); } for (let k = 0; k < 3; k++) I.push(o + k, o + k + 1, o + 4 + k, o + k + 1, o + 5 + k, o + 4 + k); }
    D.push(A[0], A[1] + 5.6, A[2], B[0], B[1] + 5.6, B[2], A[0], A[1] + 6.7, A[2], B[0], B[1] + 6.7, B[2]); if (i % 9 === 0) D.push(A[0], A[1] + 5.6, A[2], A[0], A[1] + 6.7, A[2]); for (; rest < L; rest += .62) ligP.push([A[0] + dx * rest / L, A[1] + (B[1] - A[1]) * rest / L - .05, A[2] + dz * rest / L, h]); rest -= L; len += L; if (len > 260) af(); } af(); }
  const b = new GB().col([.165, .155, .14]).mat(.95); b.at(0, -.02, 0).box(.24, .12, 2.4); b.col([.10, .09, .085]).mat(.6, .5); for (const z of [-.86, -.575, .575, .86]) b.at(0, .05, z).box(.14, .03, .06); ligger = new Veel(b.build(), propMat(), 900); ligger.castShadow = false; scene.add(ligger);
}
function spoorVenster(x, z) { if (Math.hypot(x - sx, z - sz) < 18) return; sx = x; sz = z; let i = 0; const R = 110; for (const q of ligP) { const a = q[0] - x, b = q[2] - z; if (a * a + b * b > R * R || i >= 900) continue; if (cls(q[0], q[2]) !== 19) continue; ligger.zet(i++, q[0], Math.min(q[1], terrain(q[0], q[2]) - .012), q[2], q[3]); } ligger.klaar(i); }
