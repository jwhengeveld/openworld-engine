// Spiegelwereld: de straat rond de speler wordt voortdurend in een kubus getekend, één kant per keer. Ruiten, autolak, nat wegdek en het kanaal spiegelen daaruit.
import * as T from 'three';
import { G, U } from '../kern/staat.js';
let voor,
  na,
  cc,
  kant = 0,
  tel = 0,
  scene,
  n0 = 256;
const P = new T.Vector3(),
  L = new T.Vector3();
/** hoort dit in de spiegeling? alleen grote vaste delen, niet de losse rommel */
export const inSpiegel = o => {
  o.layers.enable(1);
  return o;
};
/** groot genoeg om ook ver weg een schaduw te geven? de verste cascades tekenen alleen deze laag */ export const inVerte =
  o => {
    o.layers.enable(4);
    return o;
  };
/** hoort dit in het spiegelbeeld van een gladde vloer? */ export const inVloer = o => {
  o.layers.enable(3);
  return o;
};
/** maakt de spiegelkubus en camera voor spiegelingen in scène sc, niet op telefoonstand */
export function buildSpiegel(sc, r) {
  if (G.q.simpel) return;
  /* telefoonstand: de luchtkubus (sky.js) is de spiegeling */ const n = (n0 =
      { laag: 192, middel: 384, hoog: G.desktop ? 768 : 512, ultra: 1024 }[G.qn] || 384),
    mk = () =>
      new T.CubeRenderTarget(n, {
        type: T.HalfFloatType,
        generateMipmaps: true,
        minFilter: T.LinearMipmapLinearFilter,
        magFilter: T.LinearFilter,
      });
  scene = sc;
  voor = mk();
  na = mk();
  cc = new T.CubeCamera(0.4, 2600, na);
  cc.coordinateSystem = r.coordinateSystem;
  cc.updateCoordinateSystem();
  for (const c of cc.children) {
    c.layers.set(1);
    c.updateMatrixWorld();
  }
  U.uRef.value = voor.texture;
  G.spiegel = true;
  sc.traverse(o => {
    if (o.isLight || o === G.sky || o.userData.spiegel) o.layers.enable(1);
    if (o.isLight || o === G.sky) o.layers.enable(3);
  });
}
/** tekent af en toe een kant van de spiegelkubus rond het oogpunt opnieuw */
export function updateSpiegel(r, eye) {
  if (!voor || G.w3 < 0.6 || (G.portalEye && U.uRefP.value.w)) return;
  /* in een losse winkelkamer verandert de straatspiegeling niet */ const moved = Math.hypot(
      eye.x - U.uRefP.value.x,
      eye.z - U.uRefP.value.z
    ),
    ver = moved > 55,
    alles = !U.uRefP.value.w || G.spNu || ver;
  let stap = ({ laag: 4, middel: 3, hoog: 2, ultra: 2 }[G.qn] || 3) * [1, 2, 3, 5][G.zuinig | 0];
  if (moved < 1.2 && kant === 0 && !alles) stap *= 3;
  if (!alles && ++tel % stap) return;
  if (alles) kant = 0;
  G.spNu = 0;
  VL.value.z = 0;
  const rt = r.getRenderTarget(),
    zs = G.sky.showSunDisc,
    s0 = zs.value;
  G.csm.stil();
  zs.value = 0;
  L.copy(G.sky.position);
  do {
    if (kant === 0) {
      cc.position.set(eye.x, Math.max(eye.y, (G.pl?.y || 0) + 1.6), eye.z);
      P.copy(cc.position);
      cc.updateMatrixWorld(true);
    }
    G.sky.position.copy(cc.position);
    G.sky.updateMatrixWorld();
    na.texture.generateMipmaps = kant === 5;
    r.setRenderTarget(na, kant);
    r.render(scene, cc.children[kant]);
    if (++kant === 6) {
      kant = 0;
      const t = voor;
      voor = na;
      na = t;
      U.uRef.value = voor.texture;
      U.uRefP.value.set(P.x, P.y, P.z, 1 + Math.log2(n0 / 256));
      if (alles) break;
    }
  } while (alles);
  G.sky.position.copy(L);
  G.sky.updateMatrixWorld();
  zs.value = s0;
  r.setRenderTarget(rt);
}
// ---- vloerspiegel: de hal nog eens getekend vanuit een camera onder de vloer; de gepolijste steen leest dat beeld
export const VL = { value: new T.Vector4(0, 0, 0, 0) },
  VT = { value: null };
const Y0 = 2.75,
  E = new T.Euler();
let vr = null,
  vc;
/** tekent het gespiegelde beeld voor de glimmende vloer in de hal */
export function updateVloer(r, cam) {
  const aan = G.qn !== 'laag' && !G.portalEye && G.halKlaar && G.w3 > 0.6 && G.halAf < 30 && cam.position.y > Y0 + 0.1;
  VL.value.z = 0;
  if (!aan) return;
  /* maat van het venster, niet van de beeldschaal: elke wissel gooit een beeld weg dat nog in gebruik is, en dat is een flits */ const px =
      Math.min(devicePixelRatio || 1, G.q.px) / 2,
    w = Math.max(64, (innerWidth * px) | 0),
    h = Math.max(64, (innerHeight * px) | 0);
  if (!vr) {
    vr = new T.RenderTarget(w, h, {
      type: T.HalfFloatType,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
      magFilter: T.LinearFilter,
    });
    vc = new T.PerspectiveCamera();
    vc.layers.set(3);
  }
  if (vr.width !== w || vr.height !== h) vr.setSize(w, h);
  E.setFromQuaternion(cam.quaternion, 'YXZ');
  vc.position.set(cam.position.x, 2 * Y0 - cam.position.y, cam.position.z);
  vc.rotation.set(-E.x, E.y, -E.z, 'YXZ');
  vc.near = cam.near;
  vc.far = 400;
  vc.fov = cam.fov;
  vc.aspect = cam.aspect;
  vc.updateProjectionMatrix();
  vc.updateMatrixWorld(true);
  const rt = r.getRenderTarget();
  G.csm.stil();
  L.copy(G.sky.position);
  G.sky.position.copy(vc.position);
  G.sky.updateMatrixWorld();
  r.setRenderTarget(vr);
  r.render(scene, vc);
  r.setRenderTarget(rt);
  G.sky.position.copy(L);
  G.sky.updateMatrixWorld();
  VT.value = vr.texture;
  VL.value.z = 1;
}
