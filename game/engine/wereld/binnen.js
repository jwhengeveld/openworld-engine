// De winkel in: de kamer achter de pui bouwen, naar binnen en naar buiten gaan, het licht binnen en de kijk naar buiten.
import * as T from 'three';
import { G, U, clamp, hash2 } from '../kern/core.js';
import { GB } from '../bouw/geo.js';
import { etiketten, drukwerk } from './kamer/drukwerk.js';
import { maakGeo } from './kamer/vormen.js';
import { bouwKamer } from './kamer/bouwen.js';
import { celBij } from './woning/omtrek.js';
import { houdBinnen, kruist, totLijn } from './woning/lopen.js';
import { maakMaterialen, uBel } from './kamer/shader.js';
export { kleed } from './kamer/vormen.js';

export const inside = { S: null, on: false, box: [], npc: [], W: 9, D: 11 };
let grp,
  inMat,
  glasM,
  rt,
  rtB,
  uOutRef,
  etiket,
  schaduw,
  druk,
  portalCam,
  portalTel = 0,
  staat = null,
  kijkAchter = false;
const Y0 = 400;

/** licht dat door de etalage valt: in de hal en buiten. Belichting: 's nachts staat het oog verder open, dan mag de winkel wat lager */
export const dagHal = new T.Color(0.5, 0.45, 0.4),
  dagBuiten = new T.Color(0.6, 0.6, 0.65);
/** stemt de lichtkleuren binnen en buiten af op het huidige daglicht */
export function binnenLicht() {
  const e = G.R?.r?.toneMappingExposure || 0.97,
    h = U.uHal.value,
    a = U.uAmb.value;
  uBel.value = clamp(0.99 / e, 0.5, 1.25) * (1 + 0.1 * G.night);
  dagHal.setRGB(h.x * 1.5 + a.r * 0.5, h.y * 1.5 + a.g * 0.5, h.z * 1.5 + a.b * 0.5);
  dagBuiten.setRGB(a.r * 1.7 + 0.02, a.g * 1.7 + 0.018, a.b * 1.7 + 0.015);
}
/** maakt de groep, tekendoelen en materialen voor het binnenzicht van winkels */
export function buildInside(scene, uni) {
  grp = new T.Group();
  grp.visible = false;
  scene.add(grp);
  const mkRt = () =>
    new T.RenderTarget(1024, 512, {
      type: T.HalfFloatType,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
    });
  rt = mkRt();
  rtB = mkRt();
  uOutRef = { value: rt.texture };
  etiket = etiketten();
  druk = drukwerk();
  const sc = document.createElement('canvas');
  sc.width = 768;
  sc.height = 512;
  schaduw = new T.CanvasTexture(sc);
  schaduw.flipY = false;
  schaduw.colorSpace = T.NoColorSpace;
  ({ inMat, glasM } = maakMaterialen(uni, { uOutRef, etiket, druk, schaduw }));
  G.inMat = inMat;
}
/** plek voor de zachte vloerschaduw: 6 kamers op een plaat */
const vakSc = i => new T.Vector4((i % 3) / 3, ((i / 3) | 0) / 2, 1 / 3, 1 / 2);
function vloerSchaduw(K, i) {
  const c = schaduw.image,
    g = c.getContext('2d'),
    M = 256,
    X = (i % 3) * M,
    Y = ((i / 3) | 0) * M;
  g.save();
  g.beginPath();
  g.rect(X, Y, M, M);
  g.clip();
  g.fillStyle = '#fff';
  g.fillRect(X, Y, M, M);
  g.fillStyle = '#000';
  g.shadowColor = '#000';
  g.shadowOffsetX = 2000;
  for (const [bl, al] of [
    [13, 0.42],
    [4, 0.5],
  ]) {
    g.shadowBlur = bl;
    g.globalAlpha = al;
    for (const q of K.box)
      if (!q.dun)
        g.fillRect(
          X + ((q.x - q.w / 2) / K.W + 0.5) * M - 2000,
          Y + ((q.z - q.d / 2) / K.D) * M,
          (q.w / K.W) * M,
          (q.d / K.D) * M
        );
  }
  g.restore();
  schaduw.needsUpdate = true;
}

/** ruimte op maat: eerst het glas dat het dichtst bij is; bij een gewone kamer een lage zoom */
export const maakGroep = (K, i, extra) => {
  const g = new T.Group(),
    M = new T.Vector4(K.W, K.D, 3.2, K.echt ? 1 : 0),
    L = new T.Vector4(...K.lamp),
    wa = new T.Color(...K.warm),
    wd = new T.Color(...K.wand),
    pl = vakSc(i);
  vloerSchaduw(K, i);
  for (const [geo, mat] of [...K.geo.map(q => [q, inMat]), ...(K.glas ? [[K.glas, glasM]] : [])]) {
    geo.computeBoundingSphere();
    const m = new T.Mesh(geo, mat);
    m.userData = {
      uWD: M,
      uLa: L,
      uWarm: wa,
      uWand: wd,
      uPl: pl,
      uDag: new T.Color(0.5, 0.5, 0.5),
      uMO: new T.Vector3(),
      uMT: new T.Vector4(1, 0, 0, 1),
      ...extra,
    };
    m.matrixAutoUpdate = false;
    if (mat === glasM) m.renderOrder = 4;
    g.add(m);
  }
  return g;
};
// ---- losse kamer op hoogte Y0, voor puien waar je niet echt in kunt
/** rekent plek a, b ten opzichte van de winkelpui om naar wereld x, z */
export const toW = (a, b) => {
  const S = inside.S;
  return [S.x + S.tx * a - S.nx * b, S.z + S.tz * a - S.nz * b];
};
const vanaf = (S, x, z) => {
  const dx = x - S.x,
    dz = z - S.z;
  return [dx * S.tx + dz * S.tz, -(dx * S.nx + dz * S.nz)];
};
/** rekent wereld x, z om naar plek langs en achter de winkelpui */
export const toL = (x, z) => vanaf(inside.S, x, z);
/** Door welke gevel kijk je naar buiten? Een woning (inside.huis) heeft ook ramen aan de achterkant: dan telt de kant waar de camera heen kijkt */
function uitzicht(cam) {
  const S = inside.S;
  if (!inside.huis) return S;
  if (cam.matrixWorld) {
    const e = cam.matrixWorld.elements,
      v = -(e[8] * S.nx + e[10] * S.nz);
    if (Math.abs(v) > 0.12) kijkAchter = v < 0;
  }
  return kijkAchter ? inside.huis.achterkant : S;
}
const pM = new T.Matrix4(),
  pE = new T.Vector3();
/** rendert de echte 3D-straat buiten via een off-axis frustum op de etalageruit van de losse winkel */
export function updateBinnenUit(R, cam, force = false) {
  if (!inside.on || !inside.S || !rt || !R) return;
  if (!force && ++portalTel & 1) return;
  const S = uitzicht(cam),
    W = inside.W,
    r_ = R.r;
  portalCam ||= new T.PerspectiveCamera(62, 2, 0.2, 2600);
  const [ex, ez] = vanaf(S, cam.position.x, cam.position.z);
  const ey = clamp(cam.position.y - Y0, 0.6, 2.75);
  const ezC = Math.max(0.3, ez),
    d = ezC + 0.18;
  portalCam.position.set(S.x + S.tx * ex - S.nx * ezC, S.y + ey, S.z + S.tz * ex - S.nz * ezC);
  pM.makeBasis(new T.Vector3(-S.tx, 0, -S.tz), new T.Vector3(0, 1, 0), new T.Vector3(-S.nx, 0, -S.nz));
  portalCam.quaternion.setFromRotationMatrix(pM);
  portalCam.projectionMatrix.makePerspective(ex - W / 2, ex + W / 2, 2.9 - ey, 0.1 - ey, d, 2600);
  portalCam.projectionMatrixInverse.copy(portalCam.projectionMatrix).invert();
  portalCam.updateMatrixWorld(true);
  const prevVis = grp.visible,
    zs = G.sky?.showSunDisc,
    s0 = zs?.value,
    sp = G.sky?.position.clone();
  const prevTarget = r_.getRenderTarget();
  // Ping-pong tussen rt en rtB zodat uOut nooit gelijktijdig RenderAttachment en TextureBinding is (WebGPU!)
  const wRt = uOutRef.value === rt.texture ? rtB : rt;
  grp.visible = false;
  G.csm?.stil();
  if (sp) {
    G.sky.position.copy(portalCam.position);
    G.sky.updateMatrixWorld();
    if (zs) zs.value = 0;
  }
  // zelfde beeldvorm (kleur + beweging) als het hoofdbeeld, zodat alle materialen van de straat al klaarstaan
  const mrt = R.pass?.getMRT() || null,
    m0 = r_.getMRT();
  if (mrt && wRt.textures.length < 2) {
    const v = wRt.textures[0].clone();
    v.name = 'velocity';
    v.generateMipmaps = false;
    v.minFilter = T.LinearFilter;
    wRt.textures[0].name = 'output';
    wRt.textures.push(v);
  }
  r_.setRenderTarget(wRt);
  r_.setMRT(mrt);
  r_.render(R.scene, portalCam);
  r_.setMRT(m0);
  r_.setRenderTarget(prevTarget);
  uOutRef.value = wRt.texture;
  if (sp) {
    G.sky.position.copy(sp);
    G.sky.updateMatrixWorld();
    if (zs) zs.value = s0;
  }
  grp.visible = prevVis;
}
/** zet kamer K klaar op hoogte Y0, achter gevel S; wat er stond wordt opgeruimd */
function zetKamer(K, S) {
  if (staat === K) return;
  staat = K;
  while (grp.children.length) {
    const m = grp.children[0];
    m.geometry.dispose();
    grp.remove(m);
  }
  const M = new T.Matrix4()
      .makeBasis(new T.Vector3(S.tx, 0, S.tz), new T.Vector3(0, 1, 0), new T.Vector3(-S.nx, 0, -S.nz))
      .setPosition(S.x, Y0, S.z),
    g = maakGroep(K, 5, { uMO: new T.Vector3(S.x, Y0, S.z), uMT: new T.Vector4(S.tx, S.tz, -S.nx, -S.nz) });
  for (const m of [...g.children]) {
    m.matrix.copy(M);
    m.matrixWorldNeedsUpdate = true;
    m.frustumCulled = false;
    grp.add(m);
  }
}
/** Zet een woning alvast klaar terwijl de speler nog voor de deur wacht, zodat de tekenkaart alles kent voor hij binnenstapt. Met null gaat hij weer uit beeld */
export function zetKlaar(w) {
  if (inside.on) return;
  if (w) zetKamer(w.K, w.S);
  grp.visible = !!w;
}
/** Een woning in: K, S, P en veld uit woning/bouwen.js, bij = [a, b] waar je binnenkomt, deur = de deur (van buiten) waardoor je kwam. Geeft de vloerhoogte terug */
export function enterHuis({ K, S, P, veld }, R, bij, deur) {
  const n = P.D,
    wand = [...P.buiten, ...P.muren];
  Object.assign(inside, { S, on: true, W: P.W, D: P.D, box: [], npc: [], till: null, uit: deur, flip: 0 });
  inside.huis = {
    P,
    veld,
    wand,
    vakken: K.box,
    goed: [...bij],
    achterkant: { x: S.x - S.nx * n, z: S.z - S.nz * n, y: S.y, tx: -S.tx, tz: -S.tz, nx: -S.nx, nz: -S.nz },
  };
  /** kan de camera op plek (a, b) staan, h meter boven de vloer, zonder dat er een muur tussen hem en de speler zit? */
  inside.zicht = (a, b, h, van) => {
    const c = celBij(P.R, a, b);
    return (
      h < 2.55 &&
      c >= 0 &&
      P.R.cel[c] === 1 &&
      !wand.some(m => kruist(van[0], van[1], a, b, m) || totLijn(a, b, m)[0] < 0.16)
    );
  };
  G.portalEye = { x: deur.x, y: deur.y + 1.6, z: deur.z }; // hier hoor je de straat
  kijkAchter = false;
  zetKamer(K, S);
  binnenLicht();
  grp.visible = true;
  updateBinnenUit(R, { position: pE.set(S.x - S.nx * 1.7, Y0 + 1.64, S.z - S.nz * 1.7) }, true);
  return Y0;
}
/** bouwt de losse winkelkamer voor pui S en geeft de vloerhoogte terug */
export function enterShop(S, R, outfit) {
  const doos = G.doos,
    big = !doos && ['super', 'warenhuis', 'gym', 'boeken'].includes(S.kind),
    W = big ? 14 : 8.5,
    D = big ? 17 : 11;
  Object.assign(inside, { S, on: true, W, D, box: [], npc: [], huis: null, zicht: null, uit: null });
  G.portalEye = { x: S.x, y: S.y + 1.6, z: S.z };
  const K = { S, W, D, da: 0, dw: 1.5, op: [-W / 2, W / 2], hg: 2.95, echt: false, licht: G.mobile || G.q?.laag };
  for (const _ of bouwKamer(K));
  kamerPui(K);
  zetKamer(K, S);
  binnenLicht();
  grp.visible = true;
  // Direct eerste live portal-frame renderen
  updateBinnenUit(R, { position: pE.set(S.x - S.nx * 1.7, Y0 + 1.64, S.z - S.nz * 1.7) }, true);
  const E = 0.28;
  inside.box = K.box
    .filter(q => !q.dun)
    .map(q => [q.x - q.w / 2 - E, q.z - q.d / 2 - E, q.x + q.w / 2 + E, q.z + q.d / 2 + E]);
  inside.till = K.till ? [K.till.x, K.till.z] : [0, D - 2.4];
  inside.flip = 0;
  for (const p of K.npc) {
    const [x, z] = toW(p.x, p.z),
      wx = S.tx * p.dx - S.nx * p.dz,
      wz = S.tz * p.dx - S.nz * p.dz;
    inside.npc.push({
      ...outfit(),
      x,
      z,
      y: Y0 + (p.y || 0) - (p.pose === 3 ? 0.42 : 0),
      h: Math.atan2(-wz, wx),
      ph: hash2(p.x * 9, p.z) * 6,
      pose: p.pose || 0,
      v: 0,
      vis: 1,
    });
  }
  return Y0;
}
/** voorkant van de losse kamer: live 3D-portalruit + echt transparant etalageglas ervoor, stijlen en deur */
function kamerPui(K) {
  const b = new GB(),
    gl = new GB(),
    w2 = K.W / 2,
    y1 = 2.9,
    H = 3.2,
    o = 0;
  for (const [x, y, u, v] of [
    [-w2, 0.1, 0, 0.02],
    [w2, 0.1, 1, 0.02],
    [w2, y1, 1, 0.98],
    [-w2, y1, 0, 0.98],
  ]) {
    b.p.push(x, y, 0.012);
    b.n.push(0, 0, 1);
    b.c.push(1, 1, 1);
    b.r.push(0.5, 1 - u, v);
    b.a.push(6);
  }
  b.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  // echt transparant glas (glasM, a = 255 => buitenruit) voor Fresnel-reflectie en regendruppels over het portal heen
  for (const [x, y] of [
    [-w2, 0.1],
    [w2, 0.1],
    [w2, y1],
    [-w2, y1],
  ]) {
    gl.p.push(x, y, 0.025);
    gl.n.push(0, 0, 1);
    gl.c.push(0.35, 0.4, 0.4);
    gl.r.push(0.4, 0, 0);
    gl.a.push(255);
  }
  gl.i.push(0, 1, 2, 0, 2, 3);
  b.col([0.03, 0.032, 0.035]).mat(0.4, 0.3);
  for (let k = 0; k <= Math.round(K.W / 2.1); k++)
    b.at(-w2 + (k * K.W) / Math.round(K.W / 2.1), H / 2, 0.03).box(0.07, H, 0.1);
  b.at(0, 3.05, 0.04).box(K.W, 0.3, 0.12);
  b.at(0, 0.05, 0.04).box(K.W, 0.1, 0.1);
  b.at(0, 2.33, 0.04).box(K.W, 0.06, 0.1);
  K.geo.push(maakGeo(b));
  K.glas = maakGeo(gl);
}
/** verbergt de winkelkamer en geeft de pui terug waar je binnenging */
export function exitShop() {
  inside.on = false;
  grp.visible = false;
  G.portalEye = null;
  const S = inside.uit || inside.S;
  inside.huis = inside.zicht = inside.uit = null;
  inside.W = inside.D = 0;
  return S;
}
/** botsing binnen de losse kamer */
export function inCollide(p, r = 0.3) {
  let [a, b] = toL(p.x, p.z);
  if (inside.huis) {
    const q = inside.huis;
    q.goed = houdBinnen(q.P.R, q.wand, q.vakken, [a, b], q.goed);
    [p.x, p.z] = toW(...q.goed);
    return;
  }
  const w = inside.W / 2 - r - 0.05;
  a = clamp(a, -w, w);
  b = clamp(b, r + 0.15, inside.D - r - 0.05);
  for (const q of inside.box)
    if (a > q[0] && a < q[2] && b > q[1] && b < q[3]) {
      const d = [a - q[0], q[2] - a, b - q[1], q[3] - b],
        m = d.indexOf(Math.min(...d));
      m === 0 ? (a = q[0]) : m === 1 ? (a = q[2]) : m === 2 ? (b = q[1]) : (b = q[3]);
    }
  [p.x, p.z] = toW(a, b);
}
