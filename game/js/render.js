// Tekenmotor: WebGPU (of WebGL 2 als dat er niet is), zon met schaduwcascades en nabewerking met een eigen afwerking per beeldstijl.
import * as T from 'three'; import * as S from 'three/tsl'; import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js'; import { ao } from 'three/addons/tsl/display/GTAONode.js'; import { traa } from 'three/addons/tsl/display/TRAANode.js'; import { bloom } from 'three/addons/tsl/display/BloomNode.js'; import { G, U } from './staat.js'; import { glsl, wolk } from './mat.js'; import { buildOog, updateOog } from './oog.js';
export const QUALITY = {
  laag: { px: .75, sh: 1024, cas: 2, far: 140, ao: 0, bloom: 0, taa: 0, near: 28, grass: 0, nabij: 300 },
  middel: { px: 1, sh: 2048, cas: 3, far: 260, ao: 1, bloom: 1, taa: 1, near: 45, grass: 1, nabij: 330 },
  hoog: { px: 1.5, sh: 2048, cas: 4, far: 420, ao: 2, bloom: 1, taa: 1, near: 62, grass: 1, nabij: 360 },
  ultra: { px: 2, sh: 4096, cas: 4, far: 620, ao: 2, bloom: 1, taa: 1, near: 95, grass: 1, nabij: 480 },
};
/** om de hoeveel beelden een schaduwcascade opnieuw getekend wordt, per stand van de zuinigheid */ const RITME = [[1, 1, 2, 3], [1, 2, 3, 5], [1, 2, 4, 8], [1, 3, 6, 12]];
export async function buildRenderer(canvas, qn, gl) {
  const q = QUALITY[qn] || QUALITY.middel, r = new T.WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance', forceWebGL: !!gl, stencil: false }); await r.init(); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.NoToneMapping; G.gpu = !!r.backend.isWebGPUBackend; G.aniso = Math.min(16, r.getMaxAnisotropy?.() || (qn === 'ultra' || G.desktop ? 16 : 8));
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(62, 1, .12, 6500); G.q = q; G.qn = qn; G.nabij = q.nabij; G.kA = .56 * Math.PI; U.uNear.value = q.near;
  const zon = new T.DirectionalLight(0xffffff, 3), kl = S.uniform(new T.Color()).setGroup(S.renderGroup); zon.castShadow = true; zon.shadow.mapSize.set(q.sh, q.sh); zon.shadow.camera.near = 1; zon.shadow.camera.far = 1400; zon.shadow.bias = -.00006; zon.shadow.normalBias = .035; zon.shadow.radius = 1.6; scene.add(zon, zon.target);
  zon.colorNode = S.Fn(() => kl.mul(wolk(S.positionWorld)))(); // wolkenschaduw trekt over het land
  const csm = new CSMShadowNode(zon, { cascades: q.cas, maxFar: q.far, mode: 'custom', lightMargin: 260, customSplitsCallback: (n, a, f, out) => { out.push(...(G.splits || { 2: [.16, 1], 3: [.055, .24, 1], 4: [.032, .12, .38, 1] }[n])); } }); csm.fade = true; { const i0 = csm._init; csm._init = function (b) { i0.call(this, { camera: cam, renderer: b.renderer }); }; } /* altijd de kijker volgen, ook als de spiegeling als eerste tekent */ zon.shadow.shadowNode = csm;
  G.zon = { licht: zon, kleur: kl.value, set(d, c, i) { zon.position.copy(d).multiplyScalar(100); zon.target.position.set(0, 0, 0); kl.value.copy(c).multiplyScalar(i); } };
  G.csm = { node: csm, get maxFar() { return csm.maxFar; }, set maxFar(v) { csm.maxFar = v; }, get lights() { return csm.lights; }, updateFrustums() { if (csm.camera) { csm.updateFrustums(); csm.lights.forEach((l, i) => { l.shadow.normalBias = .035 + .06 * i; }); } },
    /** verre cascades hoeven niet elk beeld opnieuw */ ritme(n) { csm.lights.forEach((l, i) => { if (i < 2) l.shadow.camera.layers.enable(2); else l.shadow.camera.layers.mask = 20; /* laag 2 (alleen schaduw) en 4 (grote dingen) */ l.shadow.autoUpdate = false; if (!((n + i) % RITME[G.zuinig | 0][i]) || G.schaduwNu) l.shadow.needsUpdate = true; }); G.schaduwNu = 0; }, stil() { csm.lights.forEach(l => { l.shadow.autoUpdate = false; l.shadow.needsUpdate = false; }); } };
  return { r, scene, cam };
}
// ---- afwerking: zonnestralen, scherpte, kleur, en de twee andere beeldstijlen
const kop = /* glsl */`uniform sampler2D tK,tD; uniform float t,v,hit,wT,wI,day,sp,spd,sch,sc,sa; uniform vec4 mi; uniform vec2 nf,rs; uniform vec3 sun,ray;
float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float dz(vec2 p){float z=textureLod(tD,p,0.).x;return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}
vec3 T(vec2 p){return textureLod(tK,p,0.).rgb;}
vec4 kw(vec2 p,vec2 s){ vec3 m=vec3(0.),q=vec3(0.); for(int j=0;j<3;j++){ for(int i=0;i<3;i++){ vec3 c=T(p+vec2(float(i),float(j))*s); m+=c; q+=c*c; } } m/=9.; vec3 a=abs(q/9.-m*m); return vec4(m,a.r+a.g+a.b); }
vec3 kuw(vec2 p,vec2 e){ vec4 a=kw(p,e),b=kw(p,vec2(-e.x,e.y)),c=kw(p,vec2(e.x,-e.y)),d=kw(p,-e); vec4 o=a; if(b.w<o.w)o=b; if(c.w<o.w)o=c; if(d.w<o.w)o=d; return o.rgb; }
vec3 afw(vec2 u,vec2 fc){ vec2 px=1./rs; vec3 c=T(u);
 if(wI>.01){ float e=rs.y/900.; c=mix(c,kuw(u,px*max(1.,e)),smoothstep(0.,.6,wI)); float tb=smoothstep(.26,.56,abs(.53-u.y))*wI; if(tb>.02){vec3 a=c;float n=1.;for(int i=0;i<10;i++){float r=sqrt((float(i)+.5)/10.)*tb*rs.y*.0085,an=float(i)*2.4;a+=T(u+vec2(cos(an),sin(an))*r*px);n+=1.;}c=mix(c,a/n,min(1.,tb*2.));} }
 else { vec3 n1=T(u+vec2(px.x,0.)),n2=T(u-vec2(px.x,0.)),n3=T(u+vec2(0.,px.y)),n4=T(u-vec2(0.,px.y)); vec3 lo=min(c,min(min(n1,n2),min(n3,n4))),hi=max(c,max(max(n1,n2),max(n3,n4))); vec3 am=sqrt(clamp(min(lo,1.-hi)/max(hi,vec3(.001)),0.,1.)); float w=-mix(.13,.21,sch)*am.g; c=clamp((c+(n1+n2+n3+n4)*w)/(1.+4.*w),0.,1.); }
 if(spd>.01){ vec2 dv=(u-vec2(.5,.48)); float k=smoothstep(.34,.76,length(dv))*spd; if(k>.02){ vec3 a=c; for(int i=1;i<8;i++){a+=T(u-dv*k*float(i)*.0065);} c=a/8.; } }
 if(sun.z>.01){ vec2 st=(sun.xy-u)/22.; float acc=0.,wg=1.; vec2 q=u+st*hh(fc+fract(t)*37.); for(int i=0;i<22;i++){ if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec2 dq=(q-sun.xy)*vec2(rs.x/rs.y,1.);acc+=step(.99999,textureLod(tD,q,0.).x)*wg*exp(-5.*dot(dq,dq));} wg*=.955; q+=st; } acc/=14.2; float fo=exp(-2.2*length((sun.xy-u)*vec2(rs.x/rs.y,1.))); vec3 rl=ray*acc*fo*sun.z*.6; c=1.-(1.-c)*(1.-min(rl,vec3(.85))); }
 vec2 d=u-.5; float l=dot(c,vec3(.2126,.7152,.0722)); vec3 g=max(vec3(0.),mix(vec3(l),c,sa+.22*smoothstep(.05,.45,l))); g=mix(g,g*g*(3.-2.*g),sc); g*=vec3(1.02,1.,.975);
 if(wT>.001){ // bovenaf: filmische stadslook met diepe schaduwen en neon
  vec3 a=mix(vec3(l),c,mix(1.06,1.32,day)); a=max(a,vec3(0.)); a=mix(a,a*a*(3.-2.*min(a,vec3(1.))),.62); float la=dot(a,vec3(.2126,.7152,.0722)); a*=mix(vec3(.86,.98,1.14),vec3(1.09,1.01,.88),smoothstep(.05,.55,la)); a=mix(a,a*a*1.35+a*.12,.18*day); a=mix(a*1.18+.010,a,day); float ed=smoothstep(.30,.56,abs(.54-u.y)); if(ed>.01){ vec3 b2=vec3(0.); for(int i=0;i<8;i++){float r=sqrt((float(i)+.5)/8.)*ed*rs.y*.0042,an=float(i)*2.4;b2+=T(u+vec2(cos(an),sin(an))*r*px);} b2/=8.; a+=(b2-c)*min(1.,ed*1.6); } g=mix(g,a,wT); }
 if(wI>.001){ // miniatuur: papierwarm licht, lila schaduw, inktlijnen
  float z=dz(u); float w=max(1.,rs.y/720.); vec2 e=px*w; float zl=dz(u-vec2(e.x,0.)),zr=dz(u+vec2(e.x,0.)),zu=dz(u+vec2(0.,e.y)),zd=dz(u-vec2(0.,e.y)); float ed=max(abs(zl+zr-2.*z),abs(zu+zd-2.*z)); float ink=smoothstep(sp*.9,sp*3.2,ed);
  vec3 a=max(vec3(0.),mix(vec3(l),c,mix(1.2,mi.z,day))); a=pow(a,vec3(mi.x)); a=mix(a,a*a*(3.-2.*min(a,vec3(1.))),mi.w*mix(.75,1.,day)); float lz=dot(a,vec3(.2126,.7152,.0722)); a*=mix(vec3(1.),mix(vec3(.86,.94,1.24),vec3(1.07,1.015,.89),smoothstep(.06,.52,lz)),day); a+=vec3(.012,.012,.040)*(1.-smoothstep(0.,.30,lz)); a=mix(a,vec3(lz)*vec3(1.05,1.,.92),mi.y*day);
  a=mix(a,vec3(.16,.13,.17)*mix(.5,1.,day),ink*.42*smoothstep(.1,.5,wI));
  if(textureLod(tD,u,0.).x>.99999){ vec2 dt=abs(fract(fc/(26.*w))-.5); a=mix(vec3(.10,.11,.19),vec3(.965,.95,.90),day)-.10*step(length(dt)*26.,1.1); }
  g=mix(g,a,wI); }
 c=g; c*=1.-v*(1.-wI*.8)*smoothstep(.25,.95,dot(d,d)*2.2); c+=(hh(fc+fract(t)*91.)-.5)*.018*(1.-wT); c=mix(c,vec3(.4,.02,.0),hit*dot(d,d)*1.4); return c; }`;
export const GR = { t: { value: 0 }, v: { value: .20 }, hit: { value: 0 }, wT: { value: 0 }, wI: { value: 0 }, nf: { value: new T.Vector2(1, 1000) }, rs: { value: new T.Vector2(1, 1) }, day: { value: 1 }, sp: { value: 0 }, sch: { value: .78 }, sc: { value: .55 }, sa: { value: 1.08 }, mi: { value: new T.Vector4(.86, 0, 1.55, .55) }, sun: { value: new T.Vector3(0, 0, 0) }, ray: { value: new T.Color(0, 0, 0) }, spd: { value: 0 } };
export function buildPost(R) {
  const { r, scene, cam } = R, q = G.q, sp = S.pass(scene, cam, { samples: 0 }); sp.setMRT(q.taa ? S.mrt({ output: S.output, velocity: S.velocity }) : null); const kl = sp.getTextureNode('output'), dp = sp.getTextureNode('depth'); let c = kl;
  if (q.ao) { const a = R.ao = ao(dp, null, cam); a.resolutionScale = q.ao < 2 ? .5 : 1; a.radius.value = 1.4; a.thickness.value = .55; a.scale.value = 1.15; a.samples.value = q.ao < 2 ? 9 : 14; a.useTemporalFiltering = !!q.taa; const at = a.getTextureNode(); const k = S.Fn(() => { const u = S.uv(), tx = S.vec2(1).div(S.vec2(S.textureSize(at, 0))), z = dp.sample(u).r, som = S.float(0).toVar(), w = S.float(0).toVar(); for (const [x, y] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5], [-1.5, 0], [1.5, 0], [0, -1.5], [0, 1.5]]) { const p = u.add(tx.mul(S.vec2(x, y))), g = S.exp(S.abs(dp.sample(p).r.sub(z)).mul(-9000)).add(1e-4); som.addAssign(at.sample(p).r.mul(g)); w.addAssign(g); } return som.div(w); }); c = S.Fn(() => { const b = kl.sample(S.uv()).toVar(), l = S.luminance(b.rgb), a0 = S.mix(k(), 1, S.smoothstep(.6, 3.5, l).mul(.75)); return S.vec4(b.rgb.mul(S.mix(S.vec3(.012, .014, .022), S.vec3(1), a0)), 1); })(); }
  if (q.taa) c = R.taa = traa(c, dp, sp.getTextureNode('velocity'), cam);
  if (q.bloom) { const ct = q.taa ? c : S.convertToTexture(c); R.bloom = bloom(ct, .05, .45, 2.6); c = ct.add(R.bloom); }
  if (q.taa) { const o = buildOog(R.taa.getTextureNode().value), k = c; c = S.Fn(() => { const b = S.vec4(k); return S.vec4(b.rgb.mul(o), b.a); })(); }
  const beeld = S.convertToTexture(S.renderOutput(c, T.AgXToneMapping, T.SRGBColorSpace)); beeld.value.type = T.UnsignedByteType;
  const uit = glsl(kop, 'vec4(afw(uu_,fc_),1.)', { U: { ...GR, tK: beeld, tD: dp }, namen: { uu_: S.uv(), fc_: S.screenCoordinate.xy } });
  const p = new T.RenderPipeline(r, uit); p.outputColorTransform = false; R.p = p; R.pass = sp;
}
const V2 = new T.Vector2(), SV = new T.Vector3();
export function styleGrade(R) { const u = GR, d = R.r.getDrawingBufferSize(V2); u.t.value = G.time % 1000; u.wT.value = G.wt; u.wI.value = G.wi; u.nf.value.set(R.cam.near, R.cam.far); u.rs.value.copy(d); u.day.value = 1 - G.night * .85; const sv = SV.copy(U.uSun.value).multiplyScalar(4000).add(R.cam.position).project(R.cam), hi = G.qn !== 'laag' && U.uSun.value.y > .0 && G.w3 > .5; const e = Math.max(Math.abs(sv.x), Math.abs(sv.y)); u.sun.value.set(sv.x * .5 + .5, .5 - sv.y * .5, hi && sv.z < 1 ? Math.max(0, 1 - Math.max(0, e - 1) * 1.4) * (1 - Math.min(1, G.rain * 2)) : 0); u.ray.value.copy(U.uSunCol.value).multiplyScalar(.16); const sp = G.pl?.mode === 'car' ? Math.max(0, Math.abs(G.pl.v) - 20) / 24 : 0; u.spd.value = G.qn === 'laag' ? 0 : Math.min(1, sp) * G.w3; u.sp.value = .25 + (G.vr || 40) * .012; }
export function resize(R, scale = 1) { const w = innerWidth, h = innerHeight, p = Math.min(devicePixelRatio || 1, G.q.px) * scale; R.r.setPixelRatio(p); R.r.setSize(w, h); R.cam.aspect = w / h; R.cam.updateProjectionMatrix(); U.uPx.value.set(2 / (w * p), 2 / (h * p)); if (!R.p) buildPost(R); G.csm.updateFrustums(); }
export function teken(R) { R.p.render(); updateOog(R.r); }
