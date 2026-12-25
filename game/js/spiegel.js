// Spiegelwereld: de straat rond de speler wordt voortdurend in een kubus getekend, één kant per keer. Ruiten, autolak, nat wegdek en het kanaal spiegelen daaruit.
import * as T from 'three'; import { G, U } from './staat.js';
let voor, na, cc, kant = 0, tel = 0, scene; const P = new T.Vector3(), L = new T.Vector3();
/** hoort dit in de spiegeling? alleen grote vaste delen, niet de losse rommel */
export const inSpiegel = o => { o.layers.enable(1); return o; };
export function buildSpiegel(sc, r) { const n = { laag: 128, middel: 256, hoog: 512 }[G.qn], mk = () => new T.CubeRenderTarget(n, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter });
  scene = sc; voor = mk(); na = mk(); cc = new T.CubeCamera(.4, 2600, na); cc.coordinateSystem = r.coordinateSystem; cc.updateCoordinateSystem(); for (const c of cc.children) { c.layers.set(1); c.updateMatrixWorld(); } U.uRef.value = voor.texture; G.spiegel = true;
  sc.traverse(o => { if (o.isLight || o === G.sky || o.userData.spiegel) o.layers.enable(1); }); }
export function updateSpiegel(r, eye) { if (!voor || G.w3 < .6) return; const stap = { laag: 3, middel: 1, hoog: 1 }[G.qn], alles = !U.uRefP.value.w || G.spNu; if (!alles && ++tel % stap) return; if (alles) kant = 0; G.spNu = 0;
  const rt = r.getRenderTarget(), zs = G.sky.showSunDisc, s0 = zs.value; G.csm.stil(); zs.value = 0; L.copy(G.sky.position);
  do { if (kant === 0) { cc.position.set(eye.x, Math.max(eye.y, (G.pl?.y || 0) + 1.6), eye.z); P.copy(cc.position); cc.updateMatrixWorld(true); } G.sky.position.copy(cc.position); G.sky.updateMatrixWorld(); na.texture.generateMipmaps = kant === 5; r.setRenderTarget(na, kant); r.render(scene, cc.children[kant]); if (++kant === 6) { kant = 0; const t = voor; voor = na; na = t; U.uRef.value = voor.texture; U.uRefP.value.set(P.x, P.y, P.z, 1); if (alles) break; } } while (alles);
  G.sky.position.copy(L); G.sky.updateMatrixWorld(); zs.value = s0; r.setRenderTarget(rt); }
