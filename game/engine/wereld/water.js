// Het water en de oevers.
import * as T from 'three';
import {
  viewportSharedTexture,
  viewportDepthTexture,
  cameraProjectionMatrix,
  cameraNear,
  cameraFar,
  screenSize,
} from 'three/tsl';
import { G, GEB, TNX, TNY, TEGEL, pak, patch } from '../kern/core.js';
import { STAD } from '../kern/stad.js';
import { haak } from '../kern/haken.js';
import { vlak16, rij } from './tegel.js';
import { scene, masker } from './world.js';
import { gf } from './grond.js';
import { opVak, inVakken } from './vakken.js';
import { lapPlaat } from '../beeld/lap.js';
import { zoekPeil, onthoudPeil, kades, waterErbij } from './waterpeil.js';

/** Spiegeling uit het beeld zelf: vanaf het water langs de weerkaatste straal lopen tot er iets in de weg staat, en daar de kleur nemen. Wat buiten beeld ligt komt uit de spiegelkubus. */
// diepte per beeldpunt lezen (texelFetch met de maat erbij): textureLod op een dieptebeeld laat three in een eigen functie de maat van het beeld weg
const SPIEGEL = /* glsl */ `uniform sampler2D tBeeld,tDiepte;
 float diepOp(vec2 u){ return nabij_*ver_/(ver_-texelFetch(tDiepte,ivec2(clamp(u*maat_,vec2(0.),maat_-1.)),0).x*(ver_-nabij_)); }
 vec3 opScherm(vec3 q){ vec4 c=lens_*vec4(q,1.); return vec3(c.x/c.w*.5+.5,.5-c.y/c.w*.5,-q.z); }
 vec3 spiegelW(vec3 w,vec3 R,float ru){
  vec3 kubus=omg(w,R,ru), P=(viewMatrix*vec4(w,1.)).xyz, D=(viewMatrix*vec4(R,0.)).xyz; float t=.35*(1.+.24*h21(floor(w.xz*60.)+fract(uTime)*17.)), raak=0., stop=0.; vec3 u=vec3(0.);
  for(int i=0;i<28;i++){ if(raak<.5&&stop<.5){ t*=1.24; u=opScherm(P+D*t);
   if(u.x<0.||u.x>1.||u.y<0.||u.y>1.||u.z<nabij_)stop=1.; else { float d=u.z-diepOp(u.xy); if(d>0.&&d<t*.6+2.)raak=1.; } } }
  if(raak<.5)return kubus;
  float a=t/1.24,b=t; for(int i=0;i<5;i++){ float m=(a+b)*.5; vec3 v=opScherm(P+D*m); if(v.z>diepOp(v.xy)){ b=m; u=v; } else a=m; }
  vec2 r=smoothstep(vec2(0.),vec2(.10,.30),u.xy)*smoothstep(vec2(0.),vec2(.10,.02),1.-u.xy);
  return mix(kubus,min(textureLod(tBeeld,u.xy,0.).rgb,vec3(6.)),r.x*r.y); }`;
/** Telefoonstand: daar spiegelt alleen de lucht, en dan wordt een sloot felblauw. Kijk je schuin over het water, dan zie je in het echt vooral de oever en de bomen; die tint komt hier uit een som */
const OEVER =
  ' float oe=smoothstep(.62,.06,V.y)*mix(1.,.6,smoothstep(.25,.95,ov.g))*(1.-.6*gHelder); gOever=.82-.58*oe; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.066,.078,.044)*(.8+.4*fbm(vW.xz*vec2(.13,.13))),oe*.8*(1.-gKroos));';
// ================= WATER
/** laadt de watervlakken, maakt het watermateriaal en de oeverkaart */
export async function water() {
  const p = await pak('water');
  const oever = { value: null };
  const helder = (STAD.helderWater || []).filter(v => Array.isArray(v) && v.length === 4 && v.every(Number.isFinite)), // gaat zo de shader in
    helderExpr = helder.length
      ? `clamp(${helder.map(([x0, z0, x1, z1]) => `step(${gf(x0)},vW.x)*step(vW.x,${gf(x1)})*step(${gf(z0)},vW.z)*step(vW.z,${gf(z1)})`).join('+')},0.,1.)`
      : '0.';
  const echt = !G.q.simpel,
    beeld = echt && viewportSharedTexture();
  if (beeld) beeld.value.minFilter = beeld.value.magFilter = T.LinearFilter;
  const m = patch(
    new T.MeshPhysicalMaterial({
      color: 0x2a3a38,
      roughness: 0.045,
      metalness: 0,
      ior: 1.33,
      envMapIntensity: 1.15,
      /* na al het dichte getekend, zodat het beeld eronder al klaar is om uit te spiegelen */ transparent: echt,
      blending: echt ? T.NoBlending : T.NormalBlending,
    }),
    {
      key: 'water',
      ...(echt && {
        omgf: 'spiegelW(vW,R_,r_)',
        extra: { lens_: cameraProjectionMatrix, nabij_: cameraNear, ver_: cameraFar, maat_: screenSize },
      }),
      snow: '0.',
      envK: '.95',
      refl: echt ? '1.' : 'gOever',
      uniforms: {
        uOever: oever,
        uMask: { value: masker },
        ...(echt && { tBeeld: beeld, tDiepte: viewportDepthTexture() }),
      },
      // uOever: r = water binnen 8 m (0,5 op de waterlijn, 1 midden op breed water), g = water binnen 24 m (laag = sloot)
      fHead: /* glsl */ `${echt ? SPIEGEL : ''} uniform sampler2D uOever; uniform sampler2D uMask; float gRuw,gKroos,gHelder,gOever;
 vec3 vnd(vec2 p){ vec2 i=floor(p),f=fract(p); vec2 u=f*f*(3.-2.*f),du=6.*f*(1.-f); float a=h21(i),b=h21(i+vec2(1.,0.)),c=h21(i+vec2(0.,1.)),d=h21(i+vec2(1.,1.)); float k=a-b-c+d; return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y, du*(vec2(b-a,c-a)+k*u.yx)); }
 vec2 golf(vec2 p,vec2 r,float L,float snel,float h,float fw){ vec2 s=vec2(-r.y,r.x); vec3 n=vnd(vec2((dot(p,r)-uTime*snel)/L,dot(p,s)/(L*2.1))); return (r*n.y+s*(n.z*.48))*h*smoothstep(L*.8,L*.2,fw); }
 float vlg(vec2 p){ return smoothstep(.32,.72,vn(p*.028-vec2(uTime*.055,uTime*.032))*.65+vn(p*.093-vec2(uTime*.12,uTime*.07))*.35); }
 vec2 kring(vec2 p,float z){ vec2 ic=floor(p),fc=fract(p)-.5; float ph=fract(uTime*1.15+h21(ic+z)); fc-=(h22(ic+z)-.5)*.3; float a=length(fc)-ph*.42; return normalize(fc+vec2(.0001,.0001))*sin(a*55.)*smoothstep(.09,.0,abs(a))*(1.-ph); }`,
      fColor: /* glsl */ `{ /* boven een tegel die niet binnenkwam (254 in het masker) steekt geen sloot door het effen vlak */ ivec2 tg=ivec2(int(floor((vW.x-(${gf(GEB.x)}))/250.)),int(floor((${gf(GEB.z + GEB.h)}-vW.z)/250.))); if(tg.x>=0&&tg.y>=0&&tg.x<${TNX}&&tg.y<${TNY}){ float mk=texelFetch(uMask,tg,0).r; if(mk>.99&&mk<.998)discard; }
 vec2 ou=vec2((vW.x-(${gf(GEB.x)}))/${gf(GEB.w)},(vW.z-(${gf(GEB.z)}))/${gf(GEB.h)}); vec4 ov=textureLod(uOever,ou,0.); float diep=clamp((ov.r-.5)*2.,0.,1.); vec3 V=normalize(cameraPosition-vW);
 gHelder=${helderExpr};
 float mud=fbm(vW.xz*.03); /* kanaalwater is troebel: slib strooit het daglicht terug, grijsgroen in het midden en bruiner langs de kant */ vec3 midden=mix(vec3(.030,.044,.038),vec3(.043,.050,.033),mud); vec3 ondiep=mix(vec3(.078,.076,.042),vec3(.058,.066,.042),mud)*(.8+.4*fbm(vW.xz*.9));
 // helder recreatiemeer (STAD.helderWater, o.a. Henschotermeer): turkoois-smaragden ondiepe zandbodem naar diep spiegelend blauwgroen zonder kroos
 if(gHelder>.5){ float caust=pow(.5+.5*sin(vW.x*1.4+uTime*1.3+sin(vW.z*1.7-uTime*.9)*1.6)*sin(vW.z*1.2-uTime*1.1+cos(vW.x*1.5+uTime*.8)*1.4),2.5); vec3 zandBodem=vec3(.24,.23,.15)*(.88+.28*caust); vec3 meerOndiep=mix(zandBodem,vec3(.048,.165,.148),smoothstep(0.,.38,diep)); vec3 meerDiep=vec3(.010,.048,.066); ondiep=meerOndiep; midden=meerDiep; }
 diffuseColor.rgb=mix(ondiep*(.55+.7*clamp(V.y*1.6,0.,1.)),midden,smoothstep(0.,mix(.62,.78,gHelder),diep))*(.82+.42*vlg(vW.xz))*(.88+.24*fbm(vW.xz*.11));
 // kroos: vlekken in sloten, nooit in helder recreatiewater
 float sloot=smoothstep(.34,.14,ov.g)*(1.-uSnow)*(1.-uAut*.6)*(1.-gHelder); gKroos=0.; float fwk=length(fwidth(vW.xz)); if(sloot>.01){ float veld=smoothstep(.54,.72,fbm(vW.xz*.11+31.)+(fbm(vW.xz*1.3)-.5)*.22)*sloot; float blad=mix(smoothstep(.30,.52,vn(vW.xz*17.+vec2(uTime*.03,0.))),.62,smoothstep(.015,.07,fwk)); gKroos=veld*blad; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.125,.018)*(.72+.56*vn(vW.xz*2.7)),gKroos); }${echt ? '' : OEVER} }`,
      fNormal: /* glsl */ `{ vec2 p=vW.xz; float fw=1.5*sqrt(length(dFdx(p))*length(dFdy(p))); vec4 ov=textureLod(uOever,vec2((p.x-(${gf(GEB.x)}))/${gf(GEB.w)},(p.y-(${gf(GEB.z)}))/${gf(GEB.h)}),0.); float open=smoothstep(.12,.55,ov.g), luw=mix(.55,1.,smoothstep(.45,.85,ov.r));
 // windvlagen: velden met meer of minder rimpel die met de wind meeschuiven
 float vlaag=vlg(p);
 float kracht=(.45+1.1*uWind)*(.35+1.15*vlaag)*luw*mix(1.,.68,gHelder);
 vec2 q=golf(p,vec2(.85,.527),6.5,1.5,.050*open,fw)+golf(p,vec2(.64,.768),2.3,.95,.048,fw)+golf(p,vec2(.985,.17),.95,.62,.038,fw)+golf(p,vec2(.45,.893),.41,.40,.028,fw)+golf(p,vec2(.93,-.37),.17,.24,.018,fw);
 q*=kracht*(1.-gKroos);
 if(uWet>.6){ vec2 k=kring(p*2.1,0.)+kring(p*3.3+vec2(.37,.61),7.); q+=k*.17*smoothstep(.6,.8,uWet)*smoothstep(.16,.04,fw)*(1.-gKroos); }
 gRuw=mix(clamp(.028+smoothstep(.2,2.6,fw)*(.045+.11*vlaag),.028,.2)*mix(1.,.55,gHelder),.55,gKroos);
 normal=normalize((viewMatrix*vec4(normalize(vec3(-q.x,1.,-q.y)),0.)).xyz); }`,
      fRough: 'roughnessFactor=gRuw;',
      // langs een strand zie je de zandbodem door het water, met een dun schuimrandje dat op en neer loopt
      fEnd:
        echt && helder.length
          ? /* glsl */ `if(gHelder>.5){ vec3 op=(viewMatrix*vec4(vW,1.)).xyz; vec2 su=opScherm(op).xy; float zd=diepOp(su), lg=(cameraPosition.y-vW.y)*(zd/max(.01,-op.z)-1.);
 if(lg>0.&&lg<2.5){ float door=exp(-lg*3.4)*smoothstep(0.,.02,lg+.02); vec2 kr=su+normal.xy*.012*smoothstep(0.,.5,lg); if(diepOp(kr)<-op.z)kr=su; outgoingLight=mix(outgoingLight,textureLod(tBeeld,kr,0.).rgb*mix(vec3(1.),vec3(.55,.86,.84),smoothstep(0.,.9,lg)),door);
  float lijn=.035+.028*sin(uTime*.7+vn(vW.xz*.22)*6.3)+.03*(vn(vW.xz*2.3+uTime*.12)-.5); float sch=smoothstep(.026,.0,abs(lg-lijn))*smoothstep(.30,.75,vn(vW.xz*.9+uTime*.05)*.55+vn(vW.xz*7.+uTime*.3)*.55); outgoingLight=mix(outgoingLight,(uAmb+uSunCol*.30*max(uSun.y,0.))*vec3(.85),sch*.55); } }`
          : '',
      // glinstering: losse vonken in de baan van de zon, van ver een zachte streep
      fEmis: /* glsl */ `{ totalEmissiveRadiance+=lampLight(vW,.05)+uAmb*vec3(.075,.10,.095)*uDek;
 if(uSun.y>0.&&uDek<.6){ vec3 nw=normalize((vec4(normal,0.)*viewMatrix).xyz); vec3 H=normalize(normalize(cameraPosition-vW)+uSun); float fw=length(fwidth(vW.xz)); float sp=pow(max(dot(nw,H),0.),mix(700.,110.,smoothstep(.04,1.6,fw))); if(sp>.002){ float vonk=step(.83,vn(vW.xz*11.+vec2(uTime*2.3,-uTime*1.7)))*7.; totalEmissiveRadiance+=uSunCol*sp*mix(vonk,.55,smoothstep(.02,.12,fw))*(1.-uDek*1.6)*(1.-uNight)*(1.-gKroos)*zonvrij(vW)*.55; } } }`,
    }
  );
  G.waters = [];
  haak('trek', zoekPeil);
  zetWater(p, m);
  kades();
  const O = new Oevers();
  O.teken(G.waters);
  oever.value = O.plaat();
  if (inVakken)
    opVak.push(function* (v, P) {
      if (!P.h.water?.length) return;
      const L = zetWater(P, m),
        [x, z, w, h] = P.h.lap;
      waterErbij();
      yield;
      O.teken(L);
      yield;
      O.bij(oever.value, x, z, w, h);
      return () => {
        for (const w of L) {
          scene.remove(w);
          w.geometry.dispose();
          G.waters.splice(G.waters.indexOf(w), 1);
        }
      };
    });
}
/** de watervlakken uit een pakket in de wereld zetten; geeft de nieuwe netten */
function zetWater(p, m) {
  const bl = new Map(),
    uit = [];
  let [o] = p.deel('water');
  for (const [ix, iy, nv, ni] of p.h.water || p.h.b) {
    const s = new Int16Array(nv * 3);
    o = vlak16(p.b, o, nv, 3, s);
    const I = rij(p.b, o, ni, true);
    o += ni * 3;
    const k = Math.floor(ix / 5) * 1000 + Math.floor(iy / 5);
    let b = bl.get(k);
    if (!b) bl.set(k, (b = { P: [], I: [], n: 0 }));
    const F = new Float32Array(nv * 3),
      ox = (ix + 0.5) * TEGEL,
      oz = -(iy + 0.5) * TEGEL;
    for (let i = 0; i < nv; i++) {
      F[i * 3] = ox + s[i * 3] / 100;
      F[i * 3 + 1] = s[i * 3 + 2] / 100;
      F[i * 3 + 2] = oz - s[i * 3 + 1] / 100;
    }
    for (let i = 0; i < ni; i++) I[i] += b.n;
    b.n += nv;
    b.P.push(F);
    b.I.push(I);
  }
  for (const b of bl.values()) {
    const P = new Float32Array(b.n * 3),
      N = new Float32Array(b.n * 3);
    let q = 0;
    for (const f of b.P) {
      P.set(f, q);
      q += f.length;
    }
    const I = new Uint32Array(b.I.reduce((a, x) => a + x.length, 0));
    q = 0;
    for (const f of b.I) {
      I.set(f, q);
      q += f.length;
    }
    for (let i = 1; i < N.length; i += 3) N[i] = 1;
    onthoudPeil(P);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(P, 3));
    g.setAttribute('normal', new T.BufferAttribute(N, 3));
    g.setIndex(new T.BufferAttribute(I, 1));
    g.computeBoundingSphere();
    const w = new T.Mesh(g, m);
    w.receiveShadow = true;
    w.matrixAutoUpdate = false;
    w.renderOrder = -5;
    /* in de spiegelkubus zou dit water voor elke kant een eigen kopie van het beeld maken: te duur voor wat je ervan ziet */ if (
      G.q.simpel
    )
      w.layers.enable(1);
    scene.add(w);
    G.waters.push(w);
    uit.push(w);
  }
  return uit;
}
/** Kaart van de oevers: het water van boven getekend (zo'n 6 m per beeldpunt) en twee keer vervaagd, zodat de shader weet hoe ver de kant is en hoe breed het water */
class Oevers {
  constructor() {
    this.s = Math.max(GEB.w / (inVakken ? 2048 : 1024), 4);
    this.W = Math.ceil(GEB.w / this.s);
    this.H = Math.ceil(GEB.h / this.s);
    this.fijn = new Uint8Array(4 * this.W * this.H);
  }
  /** zelf inkleuren, vier monsters per beeldpunt: een tekendoek doet over zoveel driehoeken vele malen langer */
  teken(wateren) {
    const { W, H, fijn } = this,
      F = 2 * W,
      fx = F / GEB.w,
      fz = (2 * H) / GEB.h,
      X = [0, 0, 0],
      Y = [0, 0, 0];
    for (const w of wateren) {
      const P = w.geometry.attributes.position.array,
        I = w.geometry.index.array;
      for (let i = 0; i < I.length; i += 3) {
        for (let k = 0; k < 3; k++) {
          const a = I[i + k] * 3;
          X[k] = (P[a] - GEB.x) * fx - 0.5;
          Y[k] = (P[a + 2] - GEB.z) * fz - 0.5;
        }
        for (
          let y = Math.max(0, Math.ceil(Math.min(Y[0], Y[1], Y[2]))),
            y1 = Math.min(2 * H - 1, Math.floor(Math.max(Y[0], Y[1], Y[2])));
          y <= y1;
          y++
        ) {
          let l = 1e9,
            r = -1e9;
          for (let k = 0; k < 3; k++) {
            const j = k === 2 ? 0 : k + 1,
              a = Y[k],
              b = Y[j];
            if (a !== b && (y - a) * (y - b) <= 0) {
              const x = X[k] + ((X[j] - X[k]) * (y - a)) / (b - a);
              if (x < l) l = x;
              if (x > r) r = x;
            }
          }
          for (let x = Math.max(0, Math.ceil(l)), x1 = Math.min(F - 1, Math.floor(r)); x <= x1; x++)
            fijn[y * F + x] = 1;
        }
      }
    }
  }
  /** de rechthoek van beeldpunten c0, r0 met maat w × h, vervaagd: rood = water binnen 8 m, groen = binnen 24 m */
  punten(c0, r0, W, H) {
    const { fijn, s } = this,
      F = 2 * this.W,
      bron = new Uint8Array(W * H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const o = 2 * (y + r0) * F + 2 * (x + c0);
        bron[y * W + x] = (fijn[o] + fijn[o + 1] + fijn[o + F] + fijn[o + F + 1]) * 63.75;
      }
    // vierkant gemiddelde met straal r: eerst langs de rijen, dan omlaag met een lopende som per kolom
    const vaag = r => {
      const t = new Float32Array(W * H),
        u = new Uint8Array(W * H),
        som = new Float32Array(W),
        n = 2 * r + 1;
      for (let y = 0; y < H; y++) {
        const o = y * W;
        let q = 0;
        for (let x = -r; x <= r; x++) q += bron[o + Math.max(0, x)];
        for (let x = 0; x < W; x++) {
          t[o + x] = q / n;
          q += bron[o + Math.min(W - 1, x + r + 1)] - bron[o + Math.max(0, x - r)];
        }
      }
      for (let y = -r; y <= r; y++) {
        const o = Math.max(0, y) * W;
        for (let x = 0; x < W; x++) som[x] += t[o + x];
      }
      for (let y = 0; y < H; y++) {
        const o = y * W,
          erbij = Math.min(H - 1, y + r + 1) * W,
          eraf = Math.max(0, y - r) * W;
        for (let x = 0; x < W; x++) {
          u[o + x] = som[x] / n;
          som[x] += t[erbij + x] - t[eraf + x];
        }
      }
      return u;
    };
    const a = vaag(Math.max(1, Math.round(8 / s))),
      b = vaag(Math.round(24 / s)),
      uit = new Uint8Array(W * H * 2);
    for (let i = 0; i < W * H; i++) {
      uit[i * 2] = a[i];
      uit[i * 2 + 1] = b[i];
    }
    return uit;
  }
  plaat() {
    return this.tex(this.punten(0, 0, this.W, this.H), this.W, this.H);
  }
  tex(d, w, h) {
    const tex = new T.DataTexture(d, w, h, T.RGFormat);
    tex.unpackAlignment = 1;
    tex.minFilter = tex.magFilter = T.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }
  /** alleen de rechthoek van een nieuw vak bijwerken, met een rand van 30 m omdat het beeld vervaagd is */
  bij(plaat, x, z, w, h) {
    const { s, W, H } = this,
      m = Math.ceil(30 / s),
      p = Math.ceil(24 / s) + 1,
      kap = (v, n) => Math.max(0, Math.min(n, v)),
      c0 = kap(Math.floor((x - GEB.x) / s) - m, W),
      r0 = kap(Math.floor((z - GEB.z) / s) - m, H),
      c1 = kap(Math.ceil((x + w - GEB.x) / s) + m, W),
      r1 = kap(Math.ceil((z + h - GEB.z) / s) + m, H),
      C0 = kap(c0 - p, W),
      R0 = kap(r0 - p, H),
      BW = kap(c1 + p, W) - C0,
      B = this.punten(C0, R0, BW, kap(r1 + p, H) - R0),
      lw = c1 - c0,
      L = new Uint8Array(lw * (r1 - r0) * 2);
    for (let r = r0; r < r1; r++) {
      const o = ((r - R0) * BW + c0 - C0) * 2;
      L.set(B.subarray(o, o + lw * 2), (r - r0) * lw * 2);
      plaat.image.data?.set(B.subarray(o, o + lw * 2), (r * W + c0) * 2);
    }
    lapPlaat(this.tex(L, lw, r1 - r0), plaat, c0, r0);
  }
}
