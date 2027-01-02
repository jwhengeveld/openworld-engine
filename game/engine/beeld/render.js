// Tekenmotor: WebGPU (of WebGL 2 als dat er niet is), zon met schaduwcascades en nabewerking met een eigen afwerking per beeldstijl.
import { buildLicht } from './licht.js';
import { updateAfstand } from './afstand.js';
import { knipRonden } from './ronden.js';
import { krimpPlaten } from './krimp.js';
import * as T from 'three';
import * as S from 'three/tsl';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { G, U } from '../kern/staat.js';
import { glsl, stukken, wolk } from './mat.js';
import { buildOog, updateOog } from './oog.js';
import { natteSpiegel } from './natspiegel.js';
import { PLAT } from './bollucht.js';
import { zeef } from './schraal.js';
import { Tekenaar } from './kaal/tekenaar.js';
import { regels } from '../kern/spelregels.js';
export const QUALITY = {
  laag: { px: 0.75, sh: 1024, cas: 2, far: 140, ao: 0, bloom: 0, taa: 0, near: 28, grass: 0, nabij: 300 },
  middel: { px: 1, sh: 2048, cas: 3, far: 260, ao: 1, bloom: 1, taa: 1, near: 45, grass: 1, nabij: 330 },
  hoog: { px: 1.5, sh: 2048, cas: 4, far: 420, ao: 2, bloom: 1, taa: 1, near: 62, grass: 1, nabij: 360 },
  ultra: { px: 2, sh: 4096, cas: 4, far: 620, ao: 2, bloom: 1, taa: 1, near: 95, grass: 1, nabij: 480 },
};
/** De lichte stand: laag op een telefoon, tablet of computer met een lichte videokaart (kern/apparaat.js kiest). Geen schaduwkaarten (de schaduw van gebouwen en bomen komt uit de hoogtekaart, zie hemel.js), geen draaiende spiegelkubus,
 *  een enkele lamp en korte shaders. Proberen op een computer: ?q=laag&q.simpel=1 */
const SIMPEL = { ...QUALITY.laag, simpel: 1, cas: 0, nabij: 240 };
/** Zuinig: de lichte stand met nog minder. Vlak licht per hoekpunt, plaatjes van hooguit 512 punten, minder ver detail. Voor een browser zonder videokaart en heel oude of kleine apparaten */
QUALITY.zuinig = { ...SIMPEL, kaal: 1, px: 0.6, near: 18, nabij: 170 };
/** om de hoeveel beelden een schaduwcascade opnieuw getekend wordt, per stand van de zuinigheid */ const RITME = [
  [1, 2, 4, 8],
  [1, 2, 5, 10],
  [1, 3, 6, 12],
  [2, 4, 8, 16],
];
/** breedte van de zachte schaduwrand in meters */ const ZACHT = 0.06;
/** Schaduwvak per cascade in vaste stappen: tijdens het rijden verandert de beeldhoek elk beeld, en een meegroeiend vak laat alle schaduwranden flikkeren. De zachtheid volgt de werkelijke texelmaat, zodat de rand dichtbij niet hard en ver weg niet wazig wordt. */
function vasteVakken(csm, q) {
  const u0 = csm.updateFrustums;
  csm.updateFrustums = function () {
    u0.call(this);
    for (const l of this.lights) {
      const c = l.shadow.camera,
        w = c.right - c.left;
      if (!(w > 0)) continue;
      const h = 2 ** (Math.ceil(Math.log2(w) * 6) / 6) / 2;
      c.left = c.bottom = -h;
      c.right = c.top = h;
      c.updateProjectionMatrix();
      l.shadow.radius = Math.max(1.1, Math.min(q.taa ? 3.2 : 1.6, (ZACHT * q.sh) / (2 * h)));
    }
  };
}
/** zonder WebGPU en zonder WebGL 2 valt er niets te tekenen: vooraf vaststellen geeft een eigen melding */
async function kanTekenen(gl) {
  if (!gl)
    try {
      if (await navigator.gpu?.requestAdapter({ featureLevel: 'compatibility' })) return true;
    } catch {}
  const c = document.createElement('canvas').getContext('webgl2');
  c?.getExtension('WEBGL_lose_context')?.loseContext();
  return !!c;
}
/** WebGL: three.js kan daar ook los bouwen, maar tekent een ding waarvan de shader nog niet af is toch, en dan staat alles stil tot hij er is.
 *  Hier slaan we zo'n ding over. Een shader die tijdens het bouwen al wordt weggegooid ruimen we pas op als hij af is, anders blijft three.js er eindeloos op wachten */
function overslaan(b) {
  const { draw, destroyPipeline, _completeCompile } = b,
    weg = new Set();
  b.draw = function (o, info) {
    if (this.get(o.pipeline).pipeline) draw.call(this, o, info);
  };
  b.destroyPipeline = function (p) {
    const d = this.get(p);
    if (!p.isComputePipeline && d.programGPU && !d.pipeline) weg.add(p);
    else destroyPipeline.call(this, p);
  };
  b._completeCompile = function (o, p) {
    if (weg.delete(p)) destroyPipeline.call(this, p);
    else _completeCompile.call(this, o, p);
  };
}
/** Shaders los van het beeld laten bouwen: de videokaart doet er dan een paar tegelijk en het spel hoeft er niet op te wachten. Een ding verschijnt zodra zijn shader klaar is.
 *  G.bouwLos zet het aan, G.bouwt telt wat er nog loopt; G.shaderLijst (alleen als hij bestaat) onthoudt de lengte per materiaal voor tools/test/apparaat.mjs */
function losBouwen(r) {
  const P = r._pipelines,
    f = P?.getForRender;
  G.bouwt = 0;
  G.bouwLos = G.gpu || !!r.backend.parallel;
  if (!f) return;
  if (!G.gpu && G.bouwLos) overslaan(r.backend);
  const rij = {
      push(p) {
        G.bouwt++;
        p.finally(() => {
          G.bouwt--;
        });
      },
    },
    L = globalThis.NG_SHADERS && (G.shaderLijst = []);
  P.getForRender = function (o, p = null) {
    const n = L && this.programs.fragment.size,
      q = f.call(this, o, p || (G.bouwLos ? rij : null));
    if (L && this.programs.fragment.size > n) {
      const s = o.getNodeBuilderState();
      L.push([
        o.object.material?.ng?.id || o.material.name || o.object.name || o.material.type,
        s.fragmentShader.length,
        s.vertexShader.length,
      ]);
    }
    return q;
  };
}
/** maakt de tekenmotor met scène en camera voor de gekozen kwaliteit; gl dwingt WebGL 2 af, licht geeft laag de korte shaders van de telefoonstand */
export async function buildRenderer(canvas, qn, gl, licht = G.mobile) {
  if (!(await kanTekenen(gl))) throw new Error('geen WebGPU of WebGL 2');
  const zoek = new URLSearchParams(location.search),
    wens = zoek.get('q.simpel'),
    q0 = qn === 'laag' && (wens === null ? licht : +wens) ? SIMPEL : QUALITY[qn] || QUALITY.middel,
    plat = PLAT,
    /* snel: de kleine tekenaar, alleen in de lichte standen en met WebGL. schraal: 0 alles, 1 minder aankleding, 2 kaal */
    q =
      q0.simpel && zoek.has('snel') && zoek.get('snel') !== '0'
        ? { ...q0, snel: 1, schraal: [0, 1, 2].find(n => n === +(zoek.get('schraal') ?? G.set?.kleed ?? 0)) || 0 }
        : q0, // een driver zonder uniform-blokken, zoals op de Switch: zie platgl.js
    r = new T.WebGPURenderer({
      canvas,
      ...(plat && {
        context: (await import('./platgl.js')).maakPlat(
          canvas.getContext('webgl2', {
            alpha: true,
            antialias: false,
            depth: true,
            stencil: false,
            powerPreference: 'high-performance',
          })
        ),
      }),
      antialias: false,
      powerPreference: 'high-performance',
      forceWebGL: !!gl || plat,
      stencil: false,
    });
  {
    const zelf = r.onDeviceLost;
    r.onDeviceLost = info => {
      zelf.call(r, info);
      G.beeldWeg?.(info);
    };
  }
  /* videokaart weg (slaapstand, weinig geheugen): three tekent dan niets meer */ await r.init();
  r.shadowMap.enabled = !q.simpel;
  r.shadowMap.type = T.PCFShadowMap;
  r.toneMapping = T.NoToneMapping;
  G.teken = r;
  G.gpu = !!r.backend.isWebGPUBackend;
  G.aniso = Math.min(q.kaal ? 1 : q.simpel ? 4 : 16, r.getMaxAnisotropy?.() || (qn === 'ultra' || G.desktop ? 16 : 8));
  if (q.simpel) krimpPlaten(r, q.kaal ? 1024 : 2048, q.kaal ? 0.5 : 2);
  try {
    let raw = '';
    if (G.gpu) {
      const ai = r.backend?.device?.adapterInfo || (await navigator.gpu?.requestAdapter?.())?.info;
      if (ai) raw = [ai.description, ai.architecture, ai.vendor].filter(Boolean).join(' ');
    } else {
      const glc = r.backend?.gl || r.getContext?.(),
        ext = glc?.getExtension?.('WEBGL_debug_renderer_info');
      if (ext)
        raw = String(glc.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '').replace(
          /^ANGLE \([^,]+,\s*([^,)]+).*$/,
          '$1'
        );
    }
    raw = raw.replace(/\s+/g, ' ').trim();
    G.gpuName = raw.slice(0, 32);
  } catch {
    G.gpuName = '';
  }
  losBouwen(r);
  if (G.mobile || /mali|valhall|bifrost|adreno|qualcomm|powervr|img-/i.test(G.gpuName)) knipRonden(r);
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(62, 1, 0.12, 6500);
  G.q = q;
  zeef(scene);
  /* zuinig is voor de rest van het spel gewoon laag, met q.kaal erbij */ G.qn = q.kaal ? 'laag' : qn;
  /* kleinere platen en kaarten, ook op een computer die de lichte stand krijgt */ G.licht = G.mobile || !!q.simpel;
  if (q.simpel) globalThis.NGV.klein = 3;
  /* dingen van een paar beeldpunten niet tekenen */ G.nabij = q.nabij;
  G.kA = 0.56 * Math.PI;
  U.uNear.value = q.near;
  buildLicht(scene);
  const zon = new T.DirectionalLight(0xffffff, 3),
    kl = S.uniform(new T.Color()).setGroup(S.renderGroup);
  zon.castShadow = !q.simpel;
  zon.shadow.mapSize.set(q.sh, q.sh);
  zon.shadow.camera.near = 1;
  zon.shadow.camera.far = 1400;
  zon.shadow.bias = -0.00006;
  zon.shadow.normalBias = 0.035;
  zon.shadow.radius = 1.6;
  scene.add(zon, zon.target);
  zon.colorNode = S.Fn(() => kl.mul(wolk(S.positionWorld)))(); // wolkenschaduw trekt over het land
  if (q.simpel) {
    G.csm = { maxFar: 1, lights: [], updateFrustums() {}, ritme() {}, stil() {} };
    G.zon = {
      licht: zon,
      kleur: kl.value,
      set(d, c, i) {
        zon.position.copy(d).multiplyScalar(100);
        zon.target.position.set(0, 0, 0);
        kl.value.copy(c).multiplyScalar(i);
      },
    };
    return { r, scene, cam };
  }
  const csm = new CSMShadowNode(zon, {
    cascades: q.cas,
    maxFar: q.far,
    mode: 'custom',
    lightMargin: 260,
    customSplitsCallback: (n, a, f, out) => {
      out.push(...(G.splits || { 2: [0.16, 1], 3: [0.055, 0.24, 1], 4: [0.032, 0.12, 0.38, 1] }[n]));
    },
  });
  csm.fade = true;
  {
    const i0 = csm._init;
    csm._init = function (b) {
      i0.call(this, { camera: cam, renderer: b.renderer });
    };
  }
  /* altijd de kijker volgen, ook als de spiegeling als eerste tekent */ zon.shadow.shadowNode = csm;
  vasteVakken(csm, q);
  G.zon = {
    licht: zon,
    kleur: kl.value,
    set(d, c, i) {
      zon.position.copy(d).multiplyScalar(100);
      zon.target.position.set(0, 0, 0);
      kl.value.copy(c).multiplyScalar(i);
    },
  };
  G.csm = {
    node: csm,
    get maxFar() {
      return csm.maxFar;
    },
    set maxFar(v) {
      csm.maxFar = v;
    },
    get lights() {
      return csm.lights;
    },
    updateFrustums() {
      if (csm.camera) {
        csm.updateFrustums();
        csm.lights.forEach((l, i) => {
          l.shadow.normalBias = 0.035 + 0.06 * i;
        });
      }
    },
    /** verre cascades hoeven niet elk beeld opnieuw */ ritme(n) {
      csm.lights.forEach((l, i) => {
        if (i < 2) l.shadow.camera.layers.enable(2);
        else l.shadow.camera.layers.mask = 20;
        /* laag 2 (alleen schaduw) en 4 (grote dingen) */ l.shadow.autoUpdate = false;
        if (!((n + i) % RITME[G.zuinig | 0][i]) || G.schaduwNu) l.shadow.needsUpdate = true;
      });
      G.schaduwNu = 0;
    },
    stil() {
      csm.lights.forEach(l => {
        l.shadow.autoUpdate = false;
        l.shadow.needsUpdate = false;
      });
    },
  };
  return { r, scene, cam };
}
// ---- afwerking: zonnestralen, scherpte, kleur, en de twee andere beeldstijlen
const kop = /* glsl */ `uniform sampler2D tK,tD; uniform float t,v,hit,wT,wI,day,sp,spd,wr,sch,sc,sa; uniform vec4 mi,lens; uniform vec2 nf,rs; uniform vec3 sun,ray;
float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float dz(vec2 p){float z=textureLod(tD,p,0.).x;return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}
vec3 T(vec2 p){return textureLod(tK,p,0.).rgb;}
vec4 kw(vec2 p,vec2 s){ vec3 m=vec3(0.),q=vec3(0.); for(int j=0;j<3;j++){ for(int i=0;i<3;i++){ vec3 c=T(p+vec2(float(i),float(j))*s); m+=c; q+=c*c; } } m/=9.; vec3 a=abs(q/9.-m*m); return vec4(m,a.r+a.g+a.b); }
vec3 kuw(vec2 p,vec2 e){ vec4 a=kw(p,e),b=kw(p,vec2(-e.x,e.y)),c=kw(p,vec2(e.x,-e.y)),d=kw(p,-e); vec4 o=a; if(b.w<o.w)o=b; if(c.w<o.w)o=c; if(d.w<o.w)o=d; return o.rgb; }
// onscherpte naar afstand: elk punt verzamelt zijn buren in een schijf, en wat scherp vooraan staat loopt niet uit over wat erachter ligt
vec3 wazig(vec2 u,vec2 px){ float F=0.; for(int i=0;i<5;i++){ vec2 o=vec2(i==1?1.:i==2?-1.:0.,i==3?1.:i==4?-1.:0.); F+=1./dz(lens.zw+px*lens.y*.5*o); } F=5./F;
 float k=lens.x/max(F,.3),d0=dz(u),s0=min(k*abs(d0-F)/max(d0,.05),lens.y); vec3 c0=T(u); vec4 s=vec4(c0*c0,1.);
 for(int i=0;i<110;i++){ float r=lens.y*sqrt((float(i)+.5)/110.),g=float(i)*2.39996; vec2 q=u+vec2(cos(g),sin(g))*px*r; float d=dz(q),m=min(k*abs(d-F)/max(d,.05),lens.y); if(d>d0) m=min(m,s0*2.); float w=smoothstep(r-1.,r+1.,m); vec3 a=T(q); w*=1.+5.*smoothstep(.82,1.,dot(a,vec3(.3333)))*smoothstep(1.5,6.,m); s+=vec4(a*a,1.)*w; }
 return sqrt(s.rgb/s.a); }
vec3 afw(vec2 u,vec2 fc){ vec2 px=1./rs; vec3 c=T(u);
 if(lens.x>0.){ c=wazig(u,px); }
 else if(wI>.01){ float e=rs.y/900.; c=mix(c,kuw(u,px*max(1.,e)),smoothstep(0.,.6,wI)); float tb=smoothstep(.26,.56,abs(.53-u.y))*wI; if(tb>.02){vec3 a=c;float n=1.;for(int i=0;i<10;i++){float r=sqrt((float(i)+.5)/10.)*tb*rs.y*.0085,an=float(i)*2.4;a+=T(u+vec2(cos(an),sin(an))*r*px);n+=1.;}c=mix(c,a/n,min(1.,tb*2.));} }
 else { vec3 n1=T(u+vec2(px.x,0.)),n2=T(u-vec2(px.x,0.)),n3=T(u+vec2(0.,px.y)),n4=T(u-vec2(0.,px.y)); vec3 lo=min(c,min(min(n1,n2),min(n3,n4))),hi=max(c,max(max(n1,n2),max(n3,n4))); vec3 am=sqrt(clamp(min(lo,1.-hi)/max(hi,vec3(.001)),0.,1.)); float w=-mix(.13,.21,sch)*am.g; c=clamp((c+(n1+n2+n3+n4)*w)/(1.+4.*w),0.,1.); }
 if(spd>.01&&wr<.5){ vec2 dv=(u-vec2(.5,.48)); float k=smoothstep(.34,.76,length(dv))*spd; if(k>.02){ vec3 a=c; for(int i=1;i<8;i++){a+=T(u-dv*k*float(i)*.0065);} c=a/8.; } }
 if(spd>.01&&wr>.5){ vec2 dv=(u-vec2(.5,.47)); vec2 de=dv*vec2(1.,u.y<.47?1.:1.25); float k=smoothstep(.2,.62,length(de))*spd*max(smoothstep(.13,.42,abs(dv.x)),smoothstep(.0,.12,-dv.y)); if(k>.02){ vec3 a=c; float j=hh(fc+fract(t)*37.); for(int i=0;i<13;i++){a+=T(u-dv*k*(float(i)+j)*.0105);} c=a/14.; } }
 if(sun.z>.01){ vec2 st=(sun.xy-u)/22.; float acc=0.,wg=1.; vec2 q=u+st*hh(fc+fract(t)*37.); for(int i=0;i<22;i++){ if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec2 dq=(q-sun.xy)*vec2(rs.x/rs.y,1.);acc+=step(.99999,textureLod(tD,q,0.).x)*wg*exp(-5.*dot(dq,dq));} wg*=.955; q+=st; } acc/=14.2; float fo=exp(-2.2*length((sun.xy-u)*vec2(rs.x/rs.y,1.))); vec3 rl=ray*acc*fo*sun.z*.6; c=1.-(1.-c)*(1.-min(rl,vec3(.85))); }
 vec2 d=u-.5; float l=dot(c,vec3(.2126,.7152,.0722)); vec3 g=max(vec3(0.),mix(vec3(l),c,sa+.22*smoothstep(.05,.45,l))); g=mix(g,g*g*(3.-2.*g),sc); if(wr>.5){ float lw=dot(g,vec3(.2126,.7152,.0722)); g=mix(vec3(lw),g,1.12); g*=mix(vec3(.97,.985,1.06),vec3(1.10,1.01,.86),smoothstep(.12,.6,lw)); } else g*=vec3(1.02,1.,.975);
 if(wT>.001){ // bovenaf: filmische stadslook met diepe schaduwen en neon
  vec3 a=mix(vec3(l),c,mix(1.06,1.32,day)); a=max(a,vec3(0.)); a=mix(a,a*a*(3.-2.*min(a,vec3(1.))),.62); float la=dot(a,vec3(.2126,.7152,.0722)); a*=mix(vec3(.86,.98,1.14),vec3(1.09,1.01,.88),smoothstep(.05,.55,la)); a=mix(a,a*a*1.35+a*.12,.18*day); a=mix(a*1.18+.010,a,day); float ed=smoothstep(.30,.56,abs(.54-u.y)); if(ed>.01){ vec3 b2=vec3(0.); for(int i=0;i<8;i++){float r=sqrt((float(i)+.5)/8.)*ed*rs.y*.0042,an=float(i)*2.4;b2+=T(u+vec2(cos(an),sin(an))*r*px);} b2/=8.; a+=(b2-c)*min(1.,ed*1.6); } g=mix(g,a,wT); }
 if(wI>.001){ // miniatuur: papierwarm licht, lila schaduw, inktlijnen
  float z=dz(u); float w=max(1.,rs.y/720.); vec2 e=px*w; float zl=dz(u-vec2(e.x,0.)),zr=dz(u+vec2(e.x,0.)),zu=dz(u+vec2(0.,e.y)),zd=dz(u-vec2(0.,e.y)); float ed=max(abs(zl+zr-2.*z),abs(zu+zd-2.*z)); float ink=smoothstep(sp*.9,sp*3.2,ed);
  vec3 a=max(vec3(0.),mix(vec3(l),c,mix(1.2,mi.z,day))); a=pow(a,vec3(mi.x)); a=mix(a,a*a*(3.-2.*min(a,vec3(1.))),mi.w*mix(.75,1.,day)); float lz=dot(a,vec3(.2126,.7152,.0722)); a*=mix(vec3(1.),mix(vec3(.86,.94,1.24),vec3(1.07,1.015,.89),smoothstep(.06,.52,lz)),day); a+=vec3(.012,.012,.040)*(1.-smoothstep(0.,.30,lz)); a=mix(a,vec3(lz)*vec3(1.05,1.,.92),mi.y*day);
  a=mix(a,vec3(.16,.13,.17)*mix(.5,1.,day),ink*.42*smoothstep(.1,.5,wI));
  if(textureLod(tD,u,0.).x>.99999){ vec2 dt=abs(fract(fc/(26.*w))-.5); a=mix(vec3(.10,.11,.19),vec3(.965,.95,.90),day)-.10*step(length(dt)*26.,1.1); }
  g=mix(g,a,wI); }
 c=g; c*=1.-v*(1.-wI*.8)*smoothstep(.25,.95,dot(d,d)*2.2); c+=(hh(fc+fract(t)*91.)-.5)*.011*(1.-wT); c=mix(c,vec3(.4,.02,.0),hit*dot(d,d)*1.4); return c; }`;
export const GR = {
  t: { value: 0 },
  v: { value: 0.07 },
  hit: { value: 0 },
  wT: { value: 0 },
  wI: { value: 0 },
  nf: { value: new T.Vector2(1, 1000) },
  rs: { value: new T.Vector2(1, 1) },
  day: { value: 1 },
  sp: { value: 0 },
  sch: { value: 0.78 },
  sc: { value: 0.28 },
  sa: { value: 1.08 },
  mi: { value: new T.Vector4(0.86, 0, 1.55, 0.55) },
  sun: { value: new T.Vector3(0, 0, 0) },
  ray: { value: new T.Color(0, 0, 0) },
  spd: { value: 0 },
  wr: { value: 0 },
  /** de lens van de fotostand: sterkte (0 = uit), grootste vlek in beeldpunten, en het punt dat scherp is */
  lens: { value: new T.Vector4(0, 0, 0.5, 0.5) },
};
/** sterkte van het eigen contrast boven op AgX; 's nachts minder, anders lopen de schaduwen dicht */ const KROM =
  S.uniform(1);
/** hoeveel felle kleuren hun eigen tint houden */ const KLEUR = S.uniform(0.35);
/** AgX is van zichzelf flets: hierna diepere schaduwen en middentonen, een zachte schouder voor de lucht en iets meer kleur. Gerekend in ongeveer schermwaarden. */
const filmisch = S.Fn(([c]) => {
  /* AgX per kleurkanaal trekt felle kleuren naar grijs: een deel van het beeld houdt zijn eigen tint bij dezelfde helderheid. Naar post.js van coast-run (MIT) */
  const l0 = S.luminance(c).max(1e-5).toVar(),
    eigen = c
      .div(l0)
      .mul(S.agxToneMapping(S.vec3(l0), S.toneMappingExposure))
      .min(S.vec3(1)),
    v = S.pow(S.mix(S.agxToneMapping(c, S.toneMappingExposure), eigen, KLEUR), S.vec3(1 / 2.2)).toVar(),
    o = S.float(1).sub(v);
  v.subAssign(v.mul(o).mul(o).mul(0.2).mul(KROM));
  v.subAssign(S.smoothstep(0.72, 1, v).mul(0.025).mul(KROM));
  const l = S.luminance(v);
  return S.pow(S.max(S.mix(S.vec3(l), v, S.float(1).add(KROM.mul(0.06))), S.vec3(0)), S.vec3(2.2));
});
/** telefoonstand: van het lichtbeeld in een keer naar het scherm, zonder tussenbeelden */
function simpelPost(R) {
  const { r, scene, cam } = R,
    sp = S.pass(scene, cam, { samples: 0 }),
    c = sp.getTextureNode('output'),
    h = S.uniform(0).onRenderUpdate(() => GR.hit.value);
  const p = new T.RenderPipeline(
    r,
    S.Fn(() => {
      const v = S.pow(filmisch(c.rgb), S.vec3(1 / 2.2)).toVar(),
        d = S.uv().sub(0.5);
      v.assign(S.mix(v, v.mul(v).mul(S.vec3(3).sub(v.mul(2))), 0.28));
      v.mulAssign(S.float(1).sub(S.smoothstep(0.25, 0.95, S.dot(d, d).mul(2.2)).mul(0.07)));
      return S.vec4(S.mix(v, S.vec3(0.4, 0.02, 0), h.mul(S.dot(d, d)).mul(1.4)), 1);
    })()
  );
  p.outputColorTransform = false;
  R.p = p;
  R.pass = sp;
}
function buildPost(R) {
  GR.krom = KROM;
  GR.kleur = KLEUR;
  if (G.q.simpel) return simpelPost(R);
  const { r, scene, cam } = R,
    q = G.q,
    sp = S.pass(scene, cam, { samples: 0 });
  sp.setMRT(q.taa ? S.mrt({ output: S.output, velocity: S.velocity }) : null);
  const kl = sp.getTextureNode('output'),
    dp = sp.getTextureNode('depth');
  let c = kl;
  if (q.ao) {
    const a = (R.ao = ao(dp, null, cam));
    a.resolutionScale = q.ao < 2 ? 0.5 : G.qn === 'ultra' ? 0.75 : 0.65;
    a.radius.value = 1.4;
    a.thickness.value = 0.55;
    a.scale.value = 1.25;
    a.samples.value = q.ao < 2 ? 8 : G.qn === 'ultra' ? 12 : 10;
    a.useTemporalFiltering = !!q.taa;
    const at = a.getTextureNode();
    const k = S.Fn(() => {
      const u = S.uv(),
        tx = S.vec2(1).div(S.vec2(S.textureSize(at, 0))),
        z = dp.sample(u).r,
        som = S.float(0).toVar(),
        w = S.float(0).toVar();
      for (const [x, y] of [
        [-0.5, -0.5],
        [0.5, -0.5],
        [-0.5, 0.5],
        [0.5, 0.5],
        [-1.5, 0],
        [1.5, 0],
        [0, -1.5],
        [0, 1.5],
      ]) {
        const p = u.add(tx.mul(S.vec2(x, y))),
          g = S.exp(S.abs(dp.sample(p).r.sub(z)).mul(-9000)).add(1e-4);
        som.addAssign(at.sample(p).r.mul(g));
        w.addAssign(g);
      }
      return som.div(w);
    });
    c = S.Fn(() => {
      const b = kl.sample(S.uv()).toVar(),
        l = S.luminance(b.rgb),
        a0 = S.mix(k(), 1, S.smoothstep(0.6, 3.5, l).mul(0.75));
      return S.vec4(b.rgb.mul(S.mix(S.vec3(0.012, 0.014, 0.022), S.vec3(1), a0)), 1);
    })();
  }
  if (q.taa) c = natteSpiegel(c, kl, dp, cam);
  if (q.taa) c = R.taa = traa(c, dp, sp.getTextureNode('velocity'), cam);
  if (q.bloom) {
    const ct = q.taa ? c : S.convertToTexture(c);
    R.bloom = bloom(ct, 0.05, 0.45, 2.6);
    c = ct.add(R.bloom);
  }
  if (q.taa) {
    const o = buildOog(R.taa.getTextureNode().value),
      k = c;
    c = S.Fn(() => {
      const b = S.vec4(k);
      return S.vec4(b.rgb.mul(o), b.a);
    })();
  }
  const beeld = S.convertToTexture(S.renderOutput(S.vec4(filmisch(c.rgb), 1), T.NoToneMapping, T.SRGBColorSpace));
  beeld.value.type = T.UnsignedByteType;
  const uit = glsl(kop, 'vec4(afw(uu_,fc_),1.)', {
    U: { ...GR, tK: beeld, tD: dp },
    namen: { uu_: S.uv(), fc_: S.screenCoordinate.xy },
  });
  const p = new T.RenderPipeline(r, uit);
  p.outputColorTransform = false;
  R.p = p;
  R.pass = sp;
}
const V2 = new T.Vector2(),
  SV = new T.Vector3();
/** past nabewerking, gloed en vervorming per beeld aan op nacht, weer en beeldstijl */
export function styleGrade(R) {
  KROM.value = (GR.kromF ?? 1) * (1 - 0.7 * G.night) * (1 - 0.85 * (G.wt || 0));
  /* van bovenaf heeft het beeld al zijn eigen contrast: dubbel maakt schaduwen zwart */ if (R.bloom) {
    R.bloom.threshold.value = 2.6 - 1.45 * G.night;
    R.bloom.strength.value = 0.05 + 0.08 * G.night;
  }
  const u = GR,
    d = R.r.getDrawingBufferSize(V2);
  u.t.value = G.time % 1000;
  u.wT.value = G.wt;
  u.wI.value = G.wi;
  u.nf.value.set(R.cam.near, R.cam.far);
  u.rs.value.copy(d);
  u.day.value = 1 - G.night * 0.85;
  const sv = SV.copy(U.uSun.value).multiplyScalar(4000).add(R.cam.position).project(R.cam),
    hi = G.qn !== 'laag' && U.uSun.value.y > 0.0 && G.w3 > 0.5;
  const e = Math.max(Math.abs(sv.x), Math.abs(sv.y));
  u.sun.value.set(
    sv.x * 0.5 + 0.5,
    0.5 - sv.y * 0.5,
    hi && sv.z < 1 ? Math.max(0, 1 - Math.max(0, e - 1) * 1.4) * (1 - Math.min(1, G.rain * 2)) : 0
  );
  u.ray.value.copy(U.uSunCol.value).multiplyScalar(0.16);
  const sp = G.pl?.mode === 'car' ? Math.max(0, Math.abs(G.pl.v) - 20) / 24 : 0;
  u.spd.value = G.qn === 'laag' || G.set?.rust ? 0 : Math.min(1, sp) * G.w3;
  u.wr.value = regels.snelbeeld ? G.w3 : 0;
  u.sp.value = 0.25 + (G.vr || 40) * 0.012;
}
/** met de kleine tekenaar is er geen naverwerking: het lichtbeeld gaat meteen in schermkleuren */
function zetSnel(R, p) {
  if (!G.q.snel) return false;
  if (!R.snel) {
    R.snel = new Tekenaar(R.r, stukken());
    R.snel.krom = GR.krom = KROM;
    R.snel.hit = GR.hit;
    R.r.setPixelRatio(1);
    R.r.setSize(innerWidth, innerHeight);
  }
  R.snel.schaal = p / R.r.getPixelRatio();
  return true;
}
/** past tekengrootte, camera en schaduwcascades aan het venster aan, scale verlaagt de resolutie */
export function resize(R, scale = 1) {
  const w = innerWidth,
    h = innerHeight,
    p = Math.min(devicePixelRatio || 1, G.q.px) * scale,
    /* op de Switch wordt het canvas niet opgerekt: daar blijft het even groot als het scherm en wordt alleen de stad kleiner getekend */ vast =
      globalThis.NG_SWITCH && G.q.simpel;
  R.r.setPixelRatio(vast ? 1 : p);
  R.r.setSize(w, h);
  globalThis.NGV.hoog = h * p;
  R.cam.aspect = w / h;
  R.cam.updateProjectionMatrix();
  U.uPx.value.set(2 / (w * p), 2 / (h * p));
  if (zetSnel(R, p)) return G.csm.updateFrustums();
  if (!R.p) buildPost(R);
  if (vast) R.pass.setResolutionScale(p);
  G.csm.updateFrustums();
}
/** tekent één beeld en voert daarna een eventueel wachtende actie op dat beeld uit */
export function teken(R) {
  U.uBeeld.value = (U.uBeeld.value + 1) % 64;
  if (G.q.simpel) updateAfstand(R.scene, R.cam, R.r);
  if (R.snel) R.snel.teken(R.scene, R.cam);
  else if (!(G.splitRender && G.splitRender(R))) R.p.render();
  R.r.drie = R.r.info.render.triangles;
  if (G.naBeeld) {
    const f = G.naBeeld;
    G.naBeeld = null;
    f(R.r.domElement, R.cam);
  }
  updateOog(R.r);
}
