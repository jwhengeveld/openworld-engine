// Oogaanpassing: het oog went in ongeveer een seconde aan het licht. Van elk beeld wordt op 96 plekken de helderheid gemeten (logaritmisch gemiddeld, het midden telt zwaarder) in een doek van 1x1; het volgende beeld leest daaruit zijn belichting.
// Naar een idee uit OpenWorld (MIT, post/exposure.ts), met eigen code. G.oog = 0 zet het uit.
import * as T from 'three'; import * as S from 'three/tsl'; import { G } from '../kern/staat.js'; import { glsl } from './mat.js';
const mk = () => new T.RenderTarget(1, 1, { type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false, generateMipmaps: false });
let voor, na, quad, E, t0 = 0, nr = 0; const tK = { value: null }, tV = { value: null, stil: true }, m = { value: new T.Vector4(1, 1, 0, 1) }, g = { value: new T.Vector4(0, 0, 0, 0) };
/** grenswaarden: gewenste helderheid (stops), hoe sterk het oog meegaat, en hoeveel stops omlaag en omhoog, overdag en 's nachts */
export const OOG = { dag: [-2.5, .45, -.35, .5], nacht: [-4.3, .35, -.5, .35] }; /* gemeten: plein overdag -2,6, hal van Cityplaza -2,0, plein om 21 uur -4,1, onverlichte weg -5,0 */
/** knoop met de belichtingsfactor voor het eindbeeld */
export function buildOog(beeld) {
  voor = mk(); na = mk(); tK.value = beeld; tV.value = voor.texture; E = S.texture(voor.texture); const M = new T.NodeMaterial(); M.lights = false; M.fog = false; M.depthTest = M.depthWrite = false;
  M.outputNode = glsl(/* glsl */`uniform sampler2D tK,tV; uniform vec4 m,g; vec4 meet(vec2 u){ float s=0.,w=0.; for(int j=0;j<8;j++){ for(int i=0;i<12;i++){ vec2 c=vec2(float(i),float(j)),p=(c+h22(c+m.z))/vec2(12.,8.); float k=1.-.6*smoothstep(.1,.5,length(p-.5)); s+=log2(max(lum(min(textureLod(tK,p,0.).rgb,vec3(6.)))*m.y,.0005))*k; w+=k; } } float n=s/w,oud=textureLod(tV,vec2(.5),0.).r; return vec4(mix(oud,clamp((g.x-n)*g.y,g.z,g.w)*m.w,m.x),n,0.,1.); }`, 'meet(uu_)', { U: { tK, tV, m, g }, namen: { uu_: S.uv() } });
  quad = new T.QuadMesh(M); return S.exp2(E.sample(S.vec2(.5)).level(0).r);
}
/** meten na het tekenen; G.oogNu = 1: meteen gewend (na een sprong) */
export function updateOog(r) {
  if (!quad) return; const t = performance.now(), dt = Math.min(.25, (t - t0) / 1000), n = G.night; t0 = t; nr = (nr + 1) % 512; m.value.set(G.oogNu || nr === 1 ? 1 : 1 - Math.exp(-dt * 2.2), r.toneMappingExposure, nr * 1.37, G.oog === 0 ? 0 : G.w3); G.oogNu = 0; g.value.fromArray(OOG.dag.map((a, i) => a + (OOG.nacht[i] - a) * n));
  const o = r.getRenderTarget(); r.setRenderTarget(na); quad.render(r); r.setRenderTarget(o); const w = voor; voor = na; na = w; tV.value = E.value = voor.texture;
}
/** voor tests: [belichting in stops, gemeten helderheid in stops] */ export const leesOog = async r => { const a = await r.readRenderTargetPixelsAsync(voor, 0, 0, 1, 1); return [a[0], a[1]].map(x => +T.DataUtils.fromHalfFloat(x).toFixed(2)); };
