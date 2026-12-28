// Hemellicht en verre schaduw. Per 2 m is vooraf berekend hoeveel hemel er te zien is; uit de hoogtekaart volgt hoe hoog de schaduw reikt, ook ver voorbij de schaduwcascades.
import { stadsbestand } from '../kern/stad.js'; import * as T from 'three'; import * as S from 'three/tsl'; import { G, U, GEB } from '../kern/staat.js'; import { glsl } from './mat.js'; import { bytes, eenmalig } from '../kern/core.js';
let hoog, rt, quad, vers = 0, L = new T.Vector3(0, 0, 0); const D = new T.Vector3(), Z = { value: new T.Vector4(1, 0, .5, 1) };
const pixels = async (url, n, k) => { const im = await createImageBitmap(new Blob([await bytes(url)]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none', ...(n < GEB.w / 2 ? { resizeWidth: n, resizeHeight: k, resizeQuality: 'medium' } : {}) }), c = document.createElement('canvas'); c.width = n; c.height = k; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); im.close(); return g.getImageData(0, 0, n, k).data; };
const plaat = (d, n, k, f, mip) => { const t = new T.DataTexture(d, n, k, f); t.unpackAlignment = 1; t.minFilter = mip ? T.LinearMipmapLinearFilter : T.LinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = mip; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.needsUpdate = true; return t; };
export async function laadHemel() {
  const st = G.mobile ? 4 : 2, n = GEB.w / st | 0, k = GEB.h / st | 0, [a, b] = await Promise.all([pixels(stadsbestand('hemel.webp'), n, k), pixels(stadsbestand('hoog.webp'), n, k)]), q = new Uint8Array(n * k * 4), h = new Uint8Array(n * k);
  for (let i = 0; i < n * k; i++) { const o = i * 4; q[o] = a[o]; q[o + 1] = a[o + 1]; q[o + 2] = a[o + 2]; q[o + 3] = b[o + 1]; h[i] = b[o]; }
  U.uHemel.value = plaat(q, n, k, T.RGBAFormat, true); hoog = eenmalig(plaat(h, n, k, T.RedFormat, false));
  // schaduwhoogte: vanaf elk punt richting de zon lopen en kijken wat er het hoogst boven de zonnestraal uitsteekt
  const m = new T.NodeMaterial(); m.lights = false; m.fog = false; m.depthTest = m.depthWrite = false;
  m.outputNode = glsl(/* glsl */`uniform sampler2D tH; uniform vec4 z; vec4 hoogte(vec2 u){ float m=-9.,t=3.; for(int i=0;i<56;i++){ vec2 p=u+z.xy*t/vec2(${GEB.w}.,${GEB.h}.); float h=textureLod(tH,p,0.).r*76.5-4.; m=max(m,h-t*z.z); t+=2.+float(i)*.22; } return vec4(m,0.,0.,1.); }`, 'hoogte(uu_)', { U: { tH: { value: hoog }, z: Z }, namen: { uu_: S.uv() } });
  quad = new T.QuadMesh(m); const zb = G.mobile ? 1024 : 2048; rt = new T.RenderTarget(zb, Math.round(zb * GEB.h / GEB.w), { type: T.HalfFloatType, format: T.RedFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, generateMipmaps: false }); U.uZonH.value = rt.texture;
}
/** opnieuw rekenen als de zon merkbaar is verschoven */
export function updateHemel(r) {
  if (!quad) return; D.copy(G.zonRicht || U.uSun.value); if (D.dot(L) > .99996 && vers) return; L.copy(D); vers++; const l = Math.hypot(D.x, D.z) || 1; Z.value.set(D.x / l, D.z / l, D.y / l, 1);
  const o = r.getRenderTarget(); r.setRenderTarget(rt); quad.render(r); r.setRenderTarget(o);
}
