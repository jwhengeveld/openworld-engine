// Materialen: three.js-knoopmaterialen met haakjes voor eigen shaderstukken (GLSL, vertaald door glsl.js), eigen omgevingslicht en spiegeling.
import { STAD } from '../kern/stad.js';
import * as T from 'three/webgpu';
import * as S from 'three/tsl';
import { Env, kop, voer, reken, uniform } from './glsl.js';
import { G, U, inVak } from '../kern/staat.js';

const COMMON = /* glsl */ `
uniform float uTime,uBeeld,uPeil,uWet,uDek,uNight,uWind,uNear,uLeaf,uAut,uSnow,uSpr,uIso,uTop,uCut,uCutY,uKap,uShade; uniform vec3 uSun,uSunCol,uAmb,uPlayer,uCam; uniform sampler2D uLampMap; uniform vec4 uLampR,uRefP,uZonV; uniform samplerCube uRef; uniform sampler2D uHemel,uZonH; uniform vec4 uHal; uniform vec2 uPx;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);} float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);} vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);} float fbm(vec2 p){return vn(p)*.5+vn(p*2.03+7.1)*.27+vn(p*4.1+3.7)*.15+vn(p*8.3)*.08;}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 lampLight(vec3 w,float up){vec2 q=(w.xz-uLampR.xy)/uLampR.z+.5; vec4 l=textureLod(uLampMap,clamp(q,.002,.998),0.);return vec3(1.,.74,.44)*(1.-exp(-1.5*l.r))*up*uNight*(1.25+uTop*.5);}
vec3 leafCol(vec3 c0,float t,vec3 w){ vec3 c=c0; if(t<0.)return c; float l=dot(c,vec3(.3,.6,.1)); vec3 a=t<.30?vec3(2.1,1.30,.16):t<.54?vec3(2.1,.80,.12):t<.70?vec3(1.7,.34,.10):t<.86?vec3(1.25,.74,.30):vec3(1.15,1.20,.32); c=mix(c,a*l*1.2,uAut*(.70+.30*vn(w.xz*.9+w.y*.8))); c=mix(c,c*vec3(1.35,1.25,.80),uSpr*.8); if(t>.78)c=mix(c,(t>.90?vec3(.74,.36,.46):vec3(.76,.72,.68))*(.6+.5*vn(w.xz*7.+w.y*5.)),uSpr*smoothstep(.25,.5,vn(w.xz*3.+w.y*4.))); return c;}
vec3 omg(vec3 w,vec3 R,float ru){ vec3 d=w-uRefP.xyz; float l=length(d.xz),rb=max(34.,max(l+14.,-9.*d.y)); float b=dot(d,R),c=dot(d,d)-rb*rb,t=-b+sqrt(max(0.,b*b-c)); if(R.y<-.004){ float tf=(-1.9-d.y)/R.y; if(tf>0.)t=min(t,tf); } vec3 q=d+R*t; if(R.y>0.)q.y=max(q.y,length(q.xz)*R.y*.35); return textureLod(uRef,q,max(.0,7.5*sqrt(max(ru,.015))-1.25+(uRefP.w-1.)*smoothstep(.03,.24,ru))).rgb; }
float rooster(vec2 p){ return fract(52.9829189*fract(dot(floor(p)+@@TIJD@@,vec2(.06711056,.00583715)))); }
float zicht(vec3 w,vec3 n){ vec2 u=@@VAK(w.xz+n.xz*1.8)@@; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return 1.; vec4 q=textureLod(uHemel,u,0.); float h=w.y+n.y*.6-q.a*25.5+4.; return mix(mix(q.r,q.b,clamp(h*.1,0.,1.)),1.,smoothstep(10.,48.,h))*mix(q.g,1.,smoothstep(2.,9.,h)); }
float zonver(vec3 w,float d){ float k=smoothstep(uZonV.w*.80,uZonV.w*.98,d); if(k<.01)return 1.; float h=textureLod(uZonH,@@VAK(w.xz+uZonV.xy*3.)@@,0.).r; return 1.-k*smoothstep(-.5,1.5,h-w.y-3.*uZonV.z); }
float zonvrij(vec3 w){ float h=textureLod(uZonH,@@VAK(w.xz)@@,0.).r; return (1.-smoothstep(-.3,1.2,h-w.y))*(1.-uShade*smoothstep(.54,.68,fbm(w.xz*.0045-vec2(uTime*.011,uTime*.006)))); }
float vak(vec2 p,vec3 n,vec2 a,vec2 b){ vec2 u=normalize(a-p),v=normalize(b-p),d=vec2(u.y-v.y,v.x-u.x); return .5*max(0.,dot(d*sign(dot(d,a+b-p*2.)+.00001),n.xy))+n.z*acos(clamp(dot(u,v),-1.,1.))*.159; }
${STAD.hal?.glsl || 'float hal(vec3 w){ return 0.; }\nvec3 halLicht(vec3 w,vec3 n){ return vec3(0.); }'}
float wolk(vec3 w){ return 1.-uShade*smoothstep(.54,.68,fbm(w.xz*.0045-vec2(uTime*.011,uTime*.006))); }
`;
// doorkijkgat: wat tussen de camera en de speler staat, lost op. Vlak voor de camera (voorbij uKap) wordt het gat snel wijder,
// anders vult een dak op vijf meter van de lens het halve beeld. Wat achter de speler staat blijft heel, ook als het hoog is
const CUT =
  'if(uKap>.01&&vW.y>uCutY){ vec3 ca=uPlayer+vec3(0.,1.,0.),cd=normalize(cameraPosition-ca),cw=vW-ca; float ct=dot(cw,cd),cr=length(cw-cd*ct),cg=max(uCut,(ct-uKap)*1.5); if(ct>0.&&dot(cw.xz,cd.xz)>-.4&&cr<cg&&rooster(gl_FragCoord.xy)>smoothstep(cg*.91,cg,cr))discard; }';
const SNOW = k =>
  G.q.simpel
    ? `if(uSnow>.01)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.78,.84),(${k})*uSnow*smoothstep(.5,.8,(vec4(normal,0.)*viewMatrix).y));`
    : `if(uSnow>.01){ vec3 nw=normalize((vec4(normal,0.)*viewMatrix).xyz); float sk=(${k})*uSnow*smoothstep(.45,.80,nw.y+(vn(vW.xz*3.1)-.5)*.3); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.78,.84)*(.92+.12*vn(vW.xz*1.3)),sk); roughnessFactor=mix(roughnessFactor,.82,sk); }`;

// ---- gedeelde omgeving: de algemene functies bestaan een keer
let basis = null;
function basisEnv() {
  if (basis) return basis;
  basis = new Env();
  basis.f = new Map();
  const w = {};
  for (const k in U) w[k] = U[k];
  kop(
    COMMON.replace(/@@VAK\((.*?)\)@@/g, (_, p) => inVak(p)).replace('@@TIJD@@', G.q?.taa ? '5.588238*uBeeld' : '0.'),
    basis,
    { U: w }
  );
  basis
    .zet('cameraPosition', S.cameraPosition)
    .zet('viewMatrix', S.cameraViewMatrix)
    .zet('modelMatrix', S.modelWorldMatrix)
    .zet('PI', S.float(Math.PI));
  return basis;
}
/** wolkenschaduw en zonkleur voor de zonlamp */
export const wolk = w =>
  reken(
    G.q.simpel
      ? 'smoothstep(1.2,-.3,textureLod(uZonH,@U@,0.).r-w_.y)'.replace('@U@', inVak('w_.xz'))
      : 'wolk(w_)*zonver(w_,d_)',
    new Env(basisEnv()).zet('w_', w).zet('d_', S.positionView.z.negate())
  );

const pR = S.property('float', 'ngRuw'),
  pM = S.property('float', 'ngMetaal'),
  pN = S.property('vec3', 'ngNormaal'),
  pE = S.property('vec3', 'ngGloei');
const LUM = S.vec3(0.3, 0.6, 0.1);

/** Omgevingslicht: hemel (PMREM) met eigen verhouding tussen mat en glanzend, plus de spiegeling van de echte omgeving. */
class Omgeving extends T.LightingNode {
  static get type() {
    return 'Omgeving';
  }
  constructor(mat, env) {
    super();
    this.mat = mat;
    this.env = env;
  }
  setup(b) {
    const h = this.mat.ng,
      e = this.env,
      hemel = G.hemel,
      I = S.materialEnvIntensity;
    if (!hemel) return;
    const K = reken(h?.envK || '1.', e),
      KS = reken(h?.envS || '.5', e);
    const grijs = (c, k) => S.mix(S.vec3(S.dot(c, LUM)), c, k);
    const richt = (n, r) => {
      const v = S.positionViewDirection.negate().reflect(n);
      return S.mix(v, n, r.mul(r).mul(r).mul(r)).normalize().transformDirection(S.cameraWorldMatrix);
    };
    const lees = (dir, r) => S.isolate(hemel.context({ getUV: () => dir, getTextureLevel: () => r }));
    let ra = grijs(lees(richt(S.normalView, S.roughness), S.roughness), KS)
      .mul(K)
      .mul(I)
      .toVar();
    const zi = reken('zicht(vW,nw_)', new Env(e).zet('nw_', S.normalWorld)).toVar(),
      dicht = zi.oneMinus();
    // wat geen hemel ziet, ziet muren en straat: donkerder en warmer
    const ir = grijs(lees(S.normalWorld, S.float(1)), 0.24)
      .mul(G.kA)
      .mul(I)
      .mul(zi.add(S.vec3(0.2, 0.175, 0.15).mul(dicht)));
    ra.mulAssign(S.mix(S.float(1), zi, 0.88));
    let hl = null,
      hb;
    if (h?.hal !== '0.') {
      hl = reken(h?.hal ? `hal(vW)*(${h.hal})` : 'hal(vW)', e).toVar();
      hb = S.vec3(0).toVar();
      S.If(hl.greaterThan(0.001), () => {
        hb.assign(reken('halLicht(vW,nw_)', new Env(e).zet('nw_', S.normalWorld)));
      });
      ra.assign(S.mix(ra, hb.mul(0.17).mul(K), hl));
    }
    const lm = b.context.lightingModel,
      cc = lm.clearcoatRadiance;
    let rc = cc
      ? grijs(lees(richt(S.clearcoatNormalView, S.clearcoatRoughness), S.clearcoatRoughness), KS)
          .mul(0.8)
          .mul(I)
          .toVar()
      : null;
    if (h?.refl && G.spiegel) {
      const rk = S.clamp(reken(h.refl, e), 0, 1)
          .mul(S.step(0.01, e.pak('uRefP').w))
          .toVar(),
        f = (n, r) => {
          const R = S.positionViewDirection.negate().reflect(n).transformDirection(S.cameraWorldMatrix).toVar(),
            q = new Env(e).zet('R_', R).zet('r_', r);
          return reken(h.omgf || 'omg(vW,R_,r_)', q);
        };
      S.If(rk.greaterThan(0.01), () => {
        ra.assign(S.mix(ra, f(S.normalView, S.roughness), rk));
        if (rc) rc.assign(S.mix(rc, f(S.clearcoatNormalView, S.clearcoatRoughness), rk));
      });
    }
    b.context.radiance.addAssign(ra);
    b.context.irradiance.addAssign(hl ? S.mix(ir, hb, hl) : ir);
    if (cc) cc.addAssign(rc);
  }
}

// ---- de telefoonstand (G.q.simpel): een zon, licht uit de luchtkubus en verder niets. De shader wordt een fractie zo lang, en juist het bouwen ervan duurt op een telefoon minuten.
let halK = null; /* hoeveel de kijker zelf onder een overdekte straat staat */
class Mat extends T.LightingModel {
  direct({ lightDirection, lightColor, reflectedLight }) {
    reflectedLight.directDiffuse.addAssign(
      S.normalView
        .dot(lightDirection)
        .clamp()
        .mul(lightColor)
        .mul(S.diffuseColor.rgb)
        .mul(1 / Math.PI)
    );
  }
  indirect(b) {
    const { irradiance, radiance, reflectedLight } = b.context;
    reflectedLight.indirectDiffuse.addAssign(irradiance.mul(S.diffuseColor.rgb).mul(1 / Math.PI));
    reflectedLight.indirectSpecular.addAssign(radiance);
  }
}
class Lucht extends T.LightingNode {
  static get type() {
    return 'Lucht';
  }
  constructor(mat, env) {
    super();
    this.mat = mat;
    this.env = env;
  }
  /** Zuinig: hetzelfde licht, maar per hoekpunt uitgerekend. Zonder videokaart telt elke bewerking per beeldpunt */
  kaal(b) {
    const h = this.mat.ng,
      I = S.materialEnvIntensity,
      metaal = this.mat.metalness > 0.5,
      e = new Env(basisEnv()).zet('vW', S.positionWorld).zet('nw_', S.normalWorldGeometry);
    b.context.irradiance.addAssign(
      S.varying(
        reken(
          'mix(vec3(lum(textureLod(uRef,nw_,6.).rgb)),textureLod(uRef,nw_,6.).rgb,.3)*mix(vec3(.20,.175,.15),vec3(1.),zicht(vW,nw_))',
          e
        ).mul(G.kA)
      ).mul(I)
    );
    if (!h?.refl && !metaal) return;
    e.zet('R_', S.positionViewDirection.negate().reflect(S.normalViewGeometry).transformDirection(S.cameraWorldMatrix));
    const lucht = S.varying(reken('textureLod(uRef,R_,2.).rgb*(.25+.75*zicht(vW,nw_))', e)),
      f = S.dot(S.normalView, S.positionViewDirection).clamp().oneMinus();
    b.context.radiance.addAssign(
      lucht
        .mul(
          metaal ? S.diffuseColor.rgb : S.mix(S.vec3(f.mul(f).mul(f).mul(f).mul(0.6).add(0.05)), S.diffuseColor.rgb, pM)
        )
        .mul(metaal && !h?.refl ? S.float(1) : reken(h.refl, new Env(this.env)).clamp())
        .mul(I)
    );
  }
  setup(b) {
    if (G.q.kaal) return this.kaal(b);
    const h = this.mat.ng,
      e = new Env(this.env).zet('nw_', S.normalWorld),
      I = S.materialEnvIntensity,
      zi = reken('zicht(vW,nw_)', e).toVar();
    e.zet('hal_', (halK ||= S.uniform(0).onRenderUpdate(() => G.halIn || 0))).zet('zi_', zi);
    // de laagste mip van de kubus is het gemiddelde van een halve hemel: genoeg voor het licht van opzij en van boven
    b.context.irradiance.addAssign(
      reken(
        'mix(vec3(lum(textureLod(uRef,nw_,6.).rgb)),textureLod(uRef,nw_,6.).rgb,.3)*(zi_+vec3(.20,.175,.15)*(1.-zi_))+uHal.rgb*(.9*hal_*(1.-zi_))',
        e
      )
        .mul(G.kA)
        .mul(I)
    );
    const metaal = this.mat.metalness > 0.5 && !h?.refl;
    if (!h?.refl && !metaal) return;
    e.zet('R_', S.positionViewDirection.negate().reflect(S.normalView).transformDirection(S.cameraWorldMatrix))
      .zet('r_', pR)
      .zet('k_', metaal ? S.float(1) : reken(h.refl, e))
      .zet('m_', pM)
      .zet('a_', S.diffuseColor.rgb)
      .zet('f_', S.dot(S.normalView, S.positionViewDirection).clamp());
    b.context.radiance.addAssign(
      reken(
        'textureLod(uRef,R_,min(6.,r_*7.)).rgb*(clamp(k_,0.,1.)*(.25+.75*zi_))*mix(vec3(.05+.6*pow(1.-f_,4.)),a_,m_)',
        e
      ).mul(I)
    );
  }
}
/** laat stukken weg die alleen de oneffenheid of de glans regelen, tenzij ze ook de kleur raken of iets klaarzetten dat later nodig is */
const mag = (stuk, later) => {
  if (!stuk || /diffuseColor|totalEmissive|discard/.test(stuk)) return stuk;
  for (const [, n] of stuk.matchAll(/\b(?:float|int|uint|bool|vec[234]|mat[23])\s+(\w+)/g))
    if (new RegExp(`\\b${n}\\b`).test(later)) return stuk;
  return '';
};

/** Zonlicht dat door een blad heen valt, met de schaduw erin: groen slikt blauw en rood, een dik of schuin blad laat minder door, en tegen de zon in licht de rand op.
 *  Naar het bladmodel van Tampere 2027 (MIT, The Meanwhile in Tampere contributors) */
function doorBlad(m, dik, herfst) {
  const f = m.direct;
  m.direct = function (q, ...rest) {
    f.call(this, q, ...rest);
    const { lightDirection: L, lightColor, reflectedLight } = q,
      nl = S.normalView.dot(L).toVar(),
      tegen = S.positionViewDirection.negate().dot(L).max(0),
      slik = S.mix(S.vec3(0.58, 0.3, 1.14), S.vec3(0.24, 0.68, 1.64), herfst),
      door = S.exp(slik.mul(dik).div(nl.abs().mul(0.38).add(0.62)).negate()),
      lob = nl.negate().max(0).mul(0.74).add(0.14).add(tegen.pow(5).mul(1.55));
    reflectedLight.directDiffuse.addAssign(
      lightColor
        .mul(S.diffuseColor.rgb)
        .mul(door)
        .mul(lob)
        .mul(1 / Math.PI)
    );
  };
}
const Ng = B =>
  class extends B {
    constructor(p) {
      super(p);
      this.ng = null;
    }
    customProgramCacheKey() {
      return super.customProgramCacheKey() + (this.ng ? '|' + this.ng.id : '');
    }
    setupDiffuseColor(b) {
      const h = this.ng;
      if (!h) return super.setupDiffuseColor(b);
      const { object, geometry } = b,
        env = h.frag();
      let c = S.materialColor;
      if (this.vertexColors && geometry.hasAttribute('color')) c = c.mul(S.vertexColor());
      if (geometry.hasAttribute('iKl')) c = c.mul(S.varying(S.attribute('iKl', 'vec3')));
      else if (object.instanceColor) c = c.mul(S.instanceColor);
      const dc = S.diffuseColor,
        ruw = pR,
        met = pM,
        nm = pN,
        em = pE;
      dc.assign(S.vec4(c));
      dc.a.assign(dc.a.mul(S.materialOpacity));
      ruw.assign(S.materialRoughness);
      met.assign(S.materialMetalness);
      em.assign(S.materialEmissive);
      nm.assign(this.normalMap && !G.q.simpel ? S.materialNormal : S.negateOnBackSide(S.normalViewGeometry));
      env
        .zet('vColor', S.vec4(c))
        .zet('diffuseColor', dc)
        .zet('roughnessFactor', ruw)
        .zet('metalnessFactor', met)
        .zet('normal', nm)
        .zet('totalEmissiveRadiance', em);
      if (this.map) env.zet('map', S.texture(this.map));
      if (h.cut) voer(CUT, env);
      voer(h.fColor, env);
      if (this.alphaTest > 0) dc.a.lessThan(S.materialAlphaTest).discard();
      voer(h.fRough, env);
      voer(h.fNormal, env);
      if (h.snow !== '0.') voer(SNOW(h.snow), env);
      voer(h.fEmis, env);
      if (!this.transparent) dc.a.assign(1);
      this._env = env;
    }
    setupVariants(b) {
      if (G.q.simpel) return;
      super.setupVariants(b);
      const h = this.ng;
      if (h?.fMat) {
        const e = this._env;
        e.zet('material.specularColor', S.specularColor)
          .zet('material.specularColorBlended', S.specularColorBlended)
          .zet('material.specularF90', S.specularF90)
          .zet('material.roughness', S.roughness)
          .zet('material.clearcoat', S.clearcoat)
          .zet('material.clearcoatRoughness', S.clearcoatRoughness);
        voer(h.fMat, e);
      }
    }
    setupEnvironment(b) {
      if (this.envMap || this.envNode || !(G.hemel || G.q.simpel)) return super.setupEnvironment(b);
      return new (G.q.simpel ? Lucht : Omgeving)(this, this._env || new Env(basisEnv()).zet('vW', S.positionWorld));
    }
    /* hoe glad het natte vlak is gaat mee in de alfa, voor de spiegeling in natspiegel.js */
    setupOutput(b, uit) {
      const o = super.setupOutput(b, uit),
        h = this.ng;
      if (!h?.glad || G.q.simpel || !G.q.taa || !this._env) return o;
      return S.vec4(o.rgb, S.float(1).sub(reken(h.glad, this._env).clamp()));
    }
    setupLightingModel(b) {
      if (G.q.simpel) return new Mat();
      const m = super.setupLightingModel(b),
        h = this.ng,
        e = this._env;
      if (h?.blad) doorBlad(m, reken(h.blad, e), e.pak('uAut'));
      if (h?.fAo) {
        const f = m.indirect;
        m.indirect = function (q) {
          f.call(this, q);
          const r = q.context.reflectedLight;
          for (const k in r) e.zet('reflectedLight.' + k, r[k]);
          if (this.clearcoat)
            e.zet('ccDirect', this.clearcoatSpecularDirect).zet('ccIndirect', this.clearcoatSpecularIndirect);
          voer(h.fAo, e);
        };
      }
      return m;
    }
    setupLighting(b) {
      const o = super.setupLighting(b),
        h = this.ng;
      if (!h?.fEnd) return o;
      const u = S.vec3(o).toVar();
      this._env.zet('outgoingLight', u);
      voer(h.fEnd, this._env);
      return u;
    }
  };
/** standaardmateriaal met haakjes voor eigen shaderstukken */
export class Std extends Ng(T.MeshStandardNodeMaterial) {
  static get type() {
    return 'NgStd';
  }
}
/** fysisch materiaal met haakjes voor eigen shaderstukken */
export class Phys extends Ng(T.MeshPhysicalNodeMaterial) {
  static get type() {
    return 'NgPhys';
  }
}
let nr = 0;
/** instantie-matrix van dit object: uit de geometrie (iM0..iM3, met iP0..iP3 = vorige beeld) of van een InstancedMesh */
function instantie(b) {
  const g = b.geometry;
  if (g.hasAttribute('iM0')) {
    const m = p => S.mat4(...[0, 1, 2, 3].map(i => S.attribute(p + i, 'vec4')));
    return [m('iM'), g.hasAttribute('iP0') ? m('iP') : null];
  }
  if (b.object.isInstancedMesh) return [S.referenceAttribute('instanceMatrix', 'mat4'), null];
  return [null, null];
}
/** Veel kopieen van een model in een keer: per stuk een matrix (iM0..iM3), eventueel een kleur (iKl) en de matrix van het vorige beeld (iP0..iP3).
 *  Vul A (16 getallen per stuk), K en P, zet count en roep klaar() aan. Met deel gebruikt een tweede model dezelfde plekken. */
export class Veel extends T.Mesh {
  constructor(geo, mat, cap, { kleur = false, vorig = false, extra = null, deel = null } = {}) {
    const g = new T.InstancedBufferGeometry();
    for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    g.setIndex(geo.index);
    g.userData = geo.userData;
    g.instanceCount = 0;
    super(g, mat);
    this.isVeel = true;
    this.cap = cap;
    this.los = [];
    this.frustumCulled = false;
    this.castShadow = this.receiveShadow = true;
    this.visible = false;
    if (deel) {
      for (const k of deel.eigen) g.setAttribute(k, deel.geometry.attributes[k]);
      for (const k of ['A', 'P', 'K', 'E', 'X', 'xs', 'eigen']) this[k] = deel[k];
      return;
    }
    /* bewust geen DynamicDrawUsage: dan gaat de hele rij elk beeld opnieuw naar de videokaart, ook als niemand iets veranderde. Wie erin schrijft roept daarna klaar() aan */
    const vier = n => {
        const b = new T.InstancedInterleavedBuffer(new Float32Array(cap * 16), 16, 1);
        for (let i = 0; i < 4; i++) g.setAttribute(n + i, new T.InterleavedBufferAttribute(b, 4, i * 4));
        this.los.push(b);
        return b.array;
      },
      los = (n, k) => {
        const a = new T.InstancedBufferAttribute(new Float32Array(cap * k), k);
        g.setAttribute(n, a);
        this.los.push(a);
        return a.array;
      };
    this.A = vier('iM');
    if (vorig) this.P = vier('iP');
    if (kleur) this.K = los('iKl', 3).fill(1);
    this.X = {};
    const en = Object.keys(extra || {});
    this.xs = 0;
    if (en.length === 1) this.X[en[0]] = los(en[0], extra[en[0]]);
    else if (en.length) {
      let st = 0;
      const of = en.map(n => {
          const o = st;
          st += extra[n];
          return o;
        }),
        b = new T.InstancedInterleavedBuffer(new Float32Array(cap * st), st, 1);
      en.forEach((n, i) => g.setAttribute(n, new T.InterleavedBufferAttribute(b, extra[n], of[i])));
      this.los.push(b);
      this.E = b.array;
      this.xs = st;
    }
    this.eigen = Object.keys(g.attributes).filter(k => !geo.attributes[k]);
  }
  get count() {
    return this.geometry.instanceCount;
  }
  set count(n) {
    this.geometry.instanceCount = n;
    this.visible = n > 0;
  }
  /** staand voorwerp: plek, draaiing om de as en maat */ zet(i, x, y, z, r, s = 1, sy = s) {
    const A = this.A,
      o = i * 16,
      c = Math.cos(r) * s,
      d = Math.sin(r) * s;
    A[o] = c;
    A[o + 1] = 0;
    A[o + 2] = -d;
    A[o + 3] = 0;
    A[o + 4] = 0;
    A[o + 5] = sy;
    A[o + 6] = 0;
    A[o + 7] = 0;
    A[o + 8] = d;
    A[o + 9] = 0;
    A[o + 10] = c;
    A[o + 11] = 0;
    A[o + 12] = x;
    A[o + 13] = y;
    A[o + 14] = z;
    A[o + 15] = 1;
  }
  /** matrix neerzetten; de plek van het vorige beeld blijft bewaard zolang het duidelijk hetzelfde ding is */ leg(
    i,
    M
  ) {
    const A = this.A,
      P = this.P,
      o = i * 16,
      e = M.elements;
    if (P) {
      const x = A[o + 12] - e[12],
        y = A[o + 13] - e[13],
        z = A[o + 14] - e[14];
      if (i < this.nv && x * x + y * y + z * z < 2 && A[o] * e[0] + A[o + 1] * e[1] + A[o + 2] * e[2] > 0)
        for (let k = 0; k < 16; k++) P[o + k] = A[o + k];
      else for (let k = 0; k < 16; k++) P[o + k] = e[k];
    }
    for (let k = 0; k < 16; k++) A[o + k] = e[k];
  }
  klaar(n = this.count) {
    this.nv = n;
    this.count = n;
    for (const b of this.los) {
      b.clearUpdateRanges();
      b.addUpdateRange(0, n * (b.stride || b.itemSize));
      b.needsUpdate = true;
    }
  }
}
/** Haakjes toevoegen. Alle stukken zijn GLSL; vHead/fHead zijn declaraties, de rest zijn opdrachten.
 *  v = vertex (transformed, objectNormal), f = fragment (diffuseColor, roughnessFactor, normal, totalEmissiveRadiance ...). */
export function patch(
  mat,
  {
    refl,
    glad,
    blad,
    vHead = '',
    vBegin = '',
    vNormal = '',
    fHead = '',
    fColor = '',
    fRough = '',
    fNormal = '',
    fEmis = '',
    fEnd = '',
    fAo = '',
    fMat = '',
    uniforms = {},
    key = '',
    envK,
    envS,
    snow = '1.',
    cut = true,
    schaduw = null,
    vSchaduw = '',
    schaduwPlek = '',
    extra = null,
    eigenPlaats = false,
    hal,
    omgf,
    simpel = null,
  }
) {
  if (G.q?.simpel) {
    if (simpel)
      ({ refl, fHead, fColor, fRough, fNormal, fEmis, fEnd, snow } = {
        refl,
        fHead,
        fColor,
        fRough,
        fNormal,
        fEmis,
        fEnd,
        snow,
        ...simpel,
      });
    const na = refl + fEmis + fEnd + snow;
    fNormal = mag(fNormal, na);
    fRough = mag(fRough, fNormal + na);
  }
  const vary = new Map(),
    alle = { ...U, ...uniforms },
    h = {
      id: key ? key + '#' + nr++ : 'm' + nr++,
      refl,
      glad,
      blad,
      hal,
      omgf,
      envK,
      envS,
      snow,
      cut,
      fColor,
      fRough,
      fNormal,
      fEmis,
      fEnd,
      fAo,
      fMat,
    };
  const nieuw = () => {
    const e = new Env(basisEnv());
    e.f = new Map();
    if (extra) for (const k in extra) e.zet(k, extra[k]);
    return e;
  };
  /* dezelfde stukken als tekst, voor de kleine tekenaar (kaal/tekenaar.js) */
  if (G.q?.snel)
    h.bron = {
      vHead,
      vBegin,
      vNormal,
      fHead,
      fColor,
      fRough,
      fEmis,
      fEnd,
      snow,
      cut,
      refl,
      extra: Object.keys(extra || {}),
      uniforms: { ...uniforms, ...extra },
    };
  let fe = null;
  h.frag = () => {
    if (!fe) {
      fe = nieuw();
      kop(
        vHead.replace(/attribute[^;]*;/g, m => m),
        fe,
        { U: alle, vary }
      );
      kop(fHead, fe, { U: alle, vary });
      fe.zet('vW', S.positionWorld)
        .zet('gl_FragCoord', S.screenCoordinate)
        .zet('gl_FrontFacing', S.frontFacing)
        .zet('vUv', S.uv())
        .zet('vMapUv', S.uv())
        .zet('vNormal', S.normalViewGeometry);
    }
    return new Env(fe);
  };
  mat.ng = h;
  mat.roughnessNode = pR;
  mat.metalnessNode = pM;
  mat.normalNode = pN;
  mat.emissiveNode = pE;
  if (vHead || vBegin || vNormal || eigenPlaats) {
    const ve = () => {
      const e = nieuw();
      kop(vHead, e, { U: alle, vary });
      return e;
    };
    let v0 = null;
    const plek = stuk =>
      S.Fn(b => {
        v0 ||= ve();
        const e = new Env(v0),
          g = b.geometry,
          p = S.positionGeometry.xyz.toVar(),
          n = (g.hasAttribute('normal') ? S.normalGeometry.xyz : S.vec3(0, 1, 0)).toVar(),
          [M, P] = instantie(b);
        e.zet('transformed', p)
          .zet('objectNormal', n)
          .zet('gl_VertexID', S.vertexIndex)
          .zet('gl_InstanceID', S.instanceIndex);
        if (!v0.m.has('position')) e.zet('position', S.positionGeometry);
        if (!v0.m.has('normal')) e.zet('normal', S.normalGeometry);
        if (g.hasAttribute('uv')) e.zet('uv', S.uv());
        if (M) e.zet('instanceMatrix', M);
        voer(vNormal, e);
        voer(stuk, e);
        const vorig = b.needsPreviousData?.();
        if (M) {
          const w = M.mul(S.vec4(p, 1)).xyz,
            k = [0, 1, 2].map(i => M[i].xyz),
            q = n.div(S.vec3(...k.map(c => S.dot(c, c))).max(1e-12)).toVar();
          S.normalLocal.assign(k[0].mul(q.x).add(k[1].mul(q.y)).add(k[2].mul(q.z)).normalize());
          if (vorig) S.positionPrevious.assign(P ? P.mul(S.vec4(p, 1)).xyz : w);
          return w;
        }
        S.normalLocal.assign(n);
        if (vorig) S.positionPrevious.assign(p);
        return p;
      })();
    mat.positionNode = plek(vBegin);
    if (vSchaduw) mat.castShadowPositionNode = plek(vSchaduw);
  }
  /* een andere plek dan het vlak zelf om te kijken of de zon erbij kan */
  if (schaduwPlek) mat.receivedShadowPositionNode = S.Fn(() => reken(schaduwPlek, h.frag()))();
  if (schaduw)
    mat.maskShadowNode = S.Fn(() => {
      const e = nieuw();
      kop(vHead, e, { U: alle, vary });
      kop(fHead, e, { U: alle, vary });
      e.zet('vW', S.positionWorld).zet('vUv', S.uv());
      return reken(schaduw, e);
    })();
  return mat;
}
/** waarden die per materiaal verschillen (materiaal[naam]), zodat veel materialen een en dezelfde shader delen */
const EENX = () => {
  const t = new T.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
};
const vanObj =
  n =>
  ({ object, material }) =>
    object?.material?.[n] ?? material[n];
/** textuurknoop die per object de textuur uit materiaaleigenschap n haalt */
const metDing = (k, f) => ((k.vanDing = f), k.onObjectUpdate(f));
export const eigenTex = n => metDing(S.texture(EENX()), vanObj(n)),
  /** uniform met beginwaarde w en type t, per object gevuld uit eigenschap n */
  eigenWaarde = (n, w, t) => metDing(S.uniform(w, t), vanObj(n));
/** waarde per voorwerp (voorwerp.userData[naam]) */ export const perDing = (n, w, t) =>
  metDing(S.uniform(w, t), ({ object }) => object.userData[n]);
/** zelfde shader, andere platen en waarden */
export function variant(m0, props) {
  const m = m0.clone();
  m.ng = m0.ng;
  Object.assign(m, props);
  return m;
}
/** attributen van hetzelfde soort in een buffer leggen (een grafische kaart kan er maar acht tegelijk aan) */
export function verweef(g, namen) {
  const L = namen.map(n => g.attributes[n]).filter(Boolean);
  if (L.length < 2 || L[0].isInterleavedBufferAttribute) return g;
  const n = L[0].count,
    st = L.reduce((a, q) => a + q.itemSize, 0),
    A = new L[0].array.constructor(n * st);
  let o = 0;
  const of = [];
  for (const q of L) {
    const k = q.itemSize,
      B = q.array;
    for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) A[i * st + o + c] = B[i * k + c];
    of.push(o);
    o += k;
  }
  const b = new T.InterleavedBuffer(A, st);
  namen
    .filter(q => g.attributes[q])
    .forEach((q, i) => g.setAttribute(q, new T.InterleavedBufferAttribute(b, L[i].itemSize, of[i], L[i].normalized)));
  return g;
}
/** los stuk GLSL als knoop, voor simpele materialen: geeft de waarde van een functie `r(...)` of een uitdrukking */
export function glsl(head, uitdr, { U: u = {}, namen = {} } = {}) {
  const e = new Env(basisEnv());
  e.f = new Map();
  kop(head, e, { U: { ...U, ...u } });
  for (const k in namen) e.zet(k, namen[k]);
  return reken(uitdr, e);
}
/** Volledig eigen shader (GLSL met main), voor lichtbundels, deeltjes en lucht. Vervangt ShaderMaterial. */
export class Vrij extends T.NodeMaterial {
  static get type() {
    return 'NgVrij';
  }
  constructor({ vertexShader: vs, fragmentShader: fs, uniforms = {}, ...rest } = {}) {
    super();
    this.lights = false;
    this.fog = false;
    this.uniforms = uniforms;
    this.setValues(rest);
    if (!vs) return;
    const vary = new Map(),
      alle = { ...U, ...uniforms },
      schoon = s => s.replace(/#include\s*<[^>]*>/g, '').replace(/precision [^;]*;/g, '');
    const e0 = () => {
      const e = new Env(basisEnv());
      e.f = new Map();
      return e;
    };
    const nr0 = nr++;
    this.sleutel = 'vrij' + nr0;
    if (G.q?.snel) this.bron = { vs, fs, uniforms };
    this.vertexNode = S.Fn(b => {
      const e = e0(),
        g = b.geometry,
        [M] = instantie(b),
        P = S.property('vec4', 'glPos');
      kop(schoon(vs), e, { U: alle, vary });
      e.zet('position', S.positionGeometry)
        .zet('normal', S.normalGeometry)
        .zet('uv', S.uv())
        .zet('projectionMatrix', S.cameraProjectionMatrix)
        .zet('modelViewMatrix', S.modelViewMatrix)
        .zet('gl_VertexID', S.vertexIndex)
        .zet('gl_InstanceID', S.instanceIndex)
        .zet('gl_Position', P)
        .zet('gl_PointSize', S.property('float', 'glPunt'));
      if (M) e.zet('instanceMatrix', M);
      if (b.object.instanceColor) e.zet('instanceColor', S.instanceColor);
      if (g.hasAttribute('color') && !e.m.has('color'))
        e.zet('color', S.attribute('color', g.attributes.color.itemSize === 4 ? 'vec4' : 'vec3'));
      e.fn('main')([], e);
      return P;
    })();
    this.outputNode = S.Fn(() => {
      const e = e0(),
        C = S.property('vec4', 'glKleur');
      kop(schoon(fs), e, { U: alle, vary });
      e.zet('gl_FragColor', C).zet('gl_FragCoord', S.screenCoordinate).zet('gl_FrontFacing', S.frontFacing);
      e.fn('main')([], e);
      return C;
    })();
  }
  customProgramCacheKey() {
    return super.customProgramCacheKey() + '|' + this.sleutel;
  }
}
/** wat de kleine tekenaar nodig heeft om dezelfde shaders als tekst te bouwen */
export const stukken = () => ({
  gemeen: COMMON.replace(/@@VAK\((.*?)\)@@/g, (_, p) => inVak(p)).replace('@@TIJD@@', '0.'),
  cut: CUT,
  snow: SNOW,
});
export { uniform, voer };
