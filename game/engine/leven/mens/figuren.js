// De figuren laden: vorm, kleren en beweging.
// Gescande figuren met opgenomen bewegingen: Microsoft Rocketbox, MIT.
import * as T from 'three';
import { patch, eigenTex, eigenWaarde, variant, Veel, verweef, G, bin, image, losPak } from '../../kern/core.js';
import { unpack, cv, dt as dtex } from '../../bouw/modellen.js';
import { inSpiegel } from '../../beeld/spiegel.js';
import { frame, pakKl, PA, MAX } from '../mensen.js';
import { NB, v, sub, mul, dot, crs, nrm } from './houding.js';

// ---- wie er rondloopt: s = seizoen (z alleen zomer, w niet in de zomer), rol, g = kans
export const FIG = {
  fa01: { s: 'z', g: 3 },
  fa02: { g: 2 },
  fa03: { s: 'z', g: 2 },
  fa04: { g: 3 },
  fa05: { g: 2 },
  fa06: { g: 3 },
  fa07: { s: 'w', g: 3 },
  fa08: { s: 'z', g: 3 },
  fa09: { g: 3 },
  fa12: { s: 'z', g: 2 },
  fa13: { s: 'z', g: 3 },
  fa14: { g: 3 },
  fa15: { g: 2 },
  fa17: { s: 'z', g: 3 },
  ma01: { s: 'z', g: 3 },
  ma02: { g: 3 },
  ma03: { g: 3 },
  ma04: { g: 2 },
  ma05: { g: 1.5 },
  ma06: { g: 1.2 },
  ma07: { g: 3 },
  ma08: { g: 2 },
  ma09: { s: 'z', g: 3 },
  ma10: { g: 2 },
  ma12: { g: 3 },
  ma13: { g: 3 },
  ma14: { g: 2 },
  ma16: { s: 'z', g: 2 },
  ma17: { g: 3 },
  ma18: { g: 2 },
  mhout: { s: 'w', g: 2 },
  mpet: { g: 2 },
  fb01: { g: 0.8 },
  fb02: { g: 1.2 },
  fb03: { g: 0.8 },
  mb02: { g: 0.8 },
  mb04: { g: 0.7 },
  mb07: { g: 1 },
  mk01: { rol: 'kind' },
  mk02: { rol: 'kind', s: 'z' },
  fk01: { rol: 'kind' },
  fk02: { rol: 'kind' },
  mbouw: { rol: 'bouw' },
  fbouw: { rol: 'bouw' },
  mb06: { rol: 'chauffeur' },
  mboa: { rol: 'boa' },
  fboa: { rol: 'boa' },
  farts: { rol: 'arts' },
  mbrand: { rol: 'brandweer' },
  mloop: { rol: 'loper' },
  fsport: { rol: 'loper' },
  mvoet: { rol: 'voetbal' },
  mtuin: { rol: 'tuin' },
};
export const EERST = [
    'ma06',
    'fa09',
    'ma12',
    'fa14',
    'ma02',
    'fa04',
    'ma17',
    'fa06',
    'mb06',
    'fk01',
    'mk01',
    'mbouw',
    'mboa',
    'fboa',
    'mbrand',
    'farts',
    'ma13',
    'fb02',
    'fa13',
    'ma07',
  ],
  AV = {};
export let CL,
  CQ,
  CY,
  scene,
  pal,
  palT,
  /** geeft het seizoen voor de kleding, nu altijd zomer */
  seizoen = () => 'zomer';
/** kiest een willekeurig element uit de lijst */
export const keuze = a => a[(Math.random() * a.length) | 0];
const VS = `uniform sampler2D tB; attribute vec4 aB,aW,aK,iR,iT; vec3 kl(float p){ vec3 c=vec3(floor(p/65536.),mod(floor(p/256.),256.),mod(p,256.))/255.; return c*c; } vec4 rij(float b,int r,int k){ return texelFetch(tB,ivec2(int(b+.5)*3+k,r),0); } vec4 huid(vec4 b,vec4 w,int r,int k){ return rij(b.x,r,k)*w.x+rij(b.y,r,k)*w.y+rij(b.z,r,k)*w.z+rij(b.w,r,k)*w.w; }`;
let mensM = null;
/** alle figuren delen een shader; alleen de platen verschillen */
function stof(h, C, N) {
  mensM ||= patch(new T.MeshStandardMaterial({ roughness: 0.8, side: T.DoubleSide }), {
    key: 'mens',
    cut: false,
    snow: '0.',
    uniforms: {
      tC: eigenTex('tC'),
      tN: eigenTex('tN'),
      tB: { value: palT },
      uLum: eigenWaarde('uLum', new T.Vector4(0.1, 0.1, 0, 0), 'vec4'),
    },
    vHead: VS + 'varying vec2 vT; flat out vec4 vT1,vT2; flat out float vKl,vZo; varying float vAo;',
    vNormal:
      'int rb=int(iR.x+.5); vec4 s0=huid(aB,aW,rb,0),s1=huid(aB,aW,rb,1),s2=huid(aB,aW,rb,2); objectNormal=vec3(dot(s0.xyz,objectNormal),dot(s1.xyz,objectNormal),dot(s2.xyz,objectNormal));',
    vBegin:
      'vT=uv; vT1=vec4(kl(iT.x),iT.y); vT2=vec4(kl(iT.z),iT.w); vKl=aK.x; vZo=iR.w; vAo=aK.w/255.; { vec3 gz=position; gz.y-=aK.z/255.*iR.y*.0105+aK.y/255.*iR.z*.013; gz.x-=aK.y/255.*iR.z*.004; vec4 p4=vec4(gz,1.); transformed=vec3(dot(s0,p4),dot(s1,p4),dot(s2,p4)); }',
    fHead:
      'uniform sampler2D tC,tN; uniform vec4 uLum; varying vec2 vT; flat in vec4 vT1,vT2; flat in float vKl,vZo; varying float vAo; float gR,gHuid; vec2 gN;',
    fColor: `vec4 tc=texture2D(tC,vT),tn=texture2D(tN,vT); gN=(tn.xy*2.-1.)*1.05; gR=tn.z; gHuid=0.; vec3 k=tc.rgb;
 if(vKl>1.5&&vKl<2.5){ if(tc.a<.18+.42*rooster(gl_FragCoord.xy))discard; gR=.78; gN=vec2(0.); }
 else if(vKl<.5){ float z=tc.a,lu=dot(k,vec3(.2126,.7152,.0722)); vec4 t=z>.65?vT2:z>.22?vT1:vec4(0.); float m=z>.65?uLum.y:uLum.x; if(t.a>.01&&m>.004)k=mix(k,t.rgb*clamp(lu/m,.12,2.6),t.a); if(z<.05)gHuid=smoothstep(.02,.12,k.r-k.b)*.8; }
 else if(vKl<1.5){ gHuid=smoothstep(.015,.10,k.r-k.b)*step(.25,k.r+k.g); gR=mix(.62,.50,gHuid); }
 else { gR=.10; gN=vec2(0.); }
 if(vZo>.5){ float hv=vKl>1.5?0.:clamp(max(gHuid*1.6,vKl<.5&&tc.a<.05?.75:0.),0.,1.),lu=dot(k,vec3(.2126,.7152,.0722)),r1=vn(vT*34.+vZo*7.),r2=vn(vT*11.+vZo*3.); k=mix(k,lu*vec3(.74,.86,.60)*mix(.55,1.05,r1),hv); k*=mix(1.,mix(.35,1.,smoothstep(.30,.62,r2*.6+r1*.4)),.85); k=mix(k,vec3(.045,.012,.008),smoothstep(.66,.80,r2+.25*r1-.12)*.8); gHuid*=.15; gR=mix(gR,.85,.5); } diffuseColor.rgb=k;`,
    fRough: 'roughnessFactor=mix(gR,gR*.62,uWet*step(vKl,1.5));',
    fNormal: `if(dot(gN,gN)>.0002){ vec3 dp1=dFdx(vW),dp2=dFdy(vW),wn=normalize((vec4(normal,0.)*viewMatrix).xyz); vec2 d1=dFdx(vT),d2=dFdy(vT); vec3 q1=cross(dp2,wn),q0=cross(wn,dp1),tT=q1*d1.x+q0*d2.x,tB_=q1*d1.y+q0*d2.y; float dt=max(dot(tT,tT),dot(tB_,tB_)); if(dt>0.){ float sc=inversesqrt(dt)*(gl_FrontFacing?1.:-1.); wn=normalize(wn*sqrt(max(.05,1.-dot(gN,gN)))+(tT*gN.x+tB_*gN.y)*sc); normal=normalize((viewMatrix*vec4(wn,0.)).xyz); } }`,
    fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,.7)*vAo;',
    fMat: 'material.specularColor*=mix(1.,.8,gHuid);',
    fAo: `{ float ao=vAo; if(vKl>1.5&&vKl<2.5){ reflectedLight.indirectSpecular*=.10; reflectedLight.directSpecular*=.35; } reflectedLight.indirectDiffuse*=ao*mix(vec3(1.),vec3(1.22,.98,.90),gHuid*(1.-ao)); reflectedLight.indirectSpecular*=ao*ao; reflectedLight.directDiffuse*=mix(1.,ao,.45);
 vec3 hn=normalize((vec4(normal,0.)*viewMatrix).xyz); float hl=dot(hn,uSun),hw=clamp(hl*.55+.45,0.,1.); reflectedLight.indirectDiffuse+=gHuid*diffuseColor.rgb*vec3(.30,.075,.035)*uSunCol*.10*hw*(1.-clamp(hl,0.,1.))*ao; }`,
  });
  return variant(mensM, { tC: C, tN: N, uLum: new T.Vector4(h.lum[0], h.lum[1], 0, 0) });
}
class Groep {
  constructor(g, m, cap, sp = true) {
    this.cap = cap;
    const im = (this.im = new Veel(verweef(g, ['aB', 'aW', 'aK']), m, cap, { vorig: true, extra: { iR: 4, iT: 4 } }));
    if (sp) inSpiegel(im);
    scene.add(im);
    this.n = 0;
  }
  put(M, st) {
    const m = this.im,
      i = this.n++,
      E = m.E,
      j = i * 8;
    M.toArray(m.A, i * 16);
    if (st.vor && st.vf === frame - 1) m.P.set(st.vor, i * 16);
    else {
      st.vor ||= new Float32Array(16);
      M.toArray(m.P, i * 16);
    }
    M.toArray(st.vor, 0);
    st.vf = frame;
    E[j] = st.rij;
    E[j + 1] = st.oog;
    E[j + 2] = st.mond;
    E[j + 3] = st.zo || 0;
    E[j + 4] = st.t1 ? pakKl(st.t1) : 0;
    E[j + 5] = st.t1 ? st.t1[3] : 0;
    E[j + 6] = st.t2 ? pakKl(st.t2) : 0;
    E[j + 7] = st.t2 ? st.t2[3] : 0;
  }
  end() {
    this.im.klaar(this.n);
  }
}
async function laadFig(n) {
  const buf = await bin('m_' + n),
    { h, m } = unpack(buf),
    lg = G.qn === 'laag',
    f = Math.min(1, (lg ? 640 : n === 'ma06' ? 1600 : 1200) / h.tex[1]),
    W = Math.round((h.tex[0] * f) / 4) * 4,
    H = Math.round((h.tex[1] * f) / 4) * 4,
    [c, nn, mm] = await Promise.all(
      ['c', 'n', 'm'].map(k =>
        image(
          `tex/m_${n}_${k}.webp`,
          G.q.simpel && (k === 'n' ? { resizeWidth: W / 2, resizeHeight: H / 2 } : { resizeWidth: W, resizeHeight: H })
        )
      )
    );
  const C = cv(c, W, H),
    M = cv(mm, W, H),
    N = cv(nn, W / 2, H / 2);
  for (let i = 0; i < C.length; i += 4) C[i + 3] = M[i];
  const ma = stof(
      h,
      dtex(new Uint8Array(C.buffer), W, H, true, 8),
      dtex(new Uint8Array(N.buffer), W / 2, H / 2, false, 4)
    ),
    HB = new Float32Array(NB * 3),
    BB = new Float32Array(NB * 4);
  h.H.forEach((q, i) => HB.set(q, i * 3));
  h.B.forEach((q, i) => BB.set([-q[0], -q[1], -q[2], q[3]], i * 4));
  const el = b =>
    Math.hypot(HB[b * 3] - HB[PA[b] * 3], HB[b * 3 + 1] - HB[PA[b] * 3 + 1], HB[b * 3 + 2] - HB[PA[b] * 3 + 2]);
  const hand = s => {
    const w = s ? 16 : 9,
      a = v(HB, w),
      b = v(HB, w + 2),
      t = v(HB, w + 1),
      f = nrm(sub(b, a));
    let d2 = nrm(sub(t, a));
    d2 = nrm(sub(d2, mul(f, dot(d2, f))));
    return [f, d2, crs(f, d2)];
  };
  AV[n] = {
    n,
    h,
    HB,
    BB,
    been: HB[1] / 0.895,
    l: [el(21), el(22), el(8), el(9)],
    hand: [hand(0), hand(1)],
    L: [new Groep(m[0], ma, lg ? 6 : 10), new Groep(m[1], ma, 20), new Groep(m[2], ma, 40, false)],
    mat: ma,
    g: h.vrouw ? 'f_' : 'm_',
  };
}
/** laadt bewegingen en de eerste figuren; de rest volgt tijdens het spelen */
export async function laadMensen(sc, szn, alles) {
  scene = sc;
  seizoen = szn;
  pal = new Float32Array(NB * 12 * MAX);
  palT = new T.DataTexture(pal, NB * 3, MAX, T.RGBAFormat, T.FloatType);
  palT.needsUpdate = true;
  const u = new Uint8Array(await bin('beweeg')),
    jl = new DataView(u.buffer).getUint32(0, true),
    J = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + jl))),
    n = J.n,
    D = 4 + jl;
  CL = J.c;
  CQ = new Float32Array(n * NB * 4);
  CY = new Float32Array(n * 3);
  const rd = (o, k, A, s) => {
    for (let c = 0; c < k; c++) {
      let a = 0;
      const p = o + c * n * 2,
        q = p + n;
      for (let i = 0; i < n; i++) {
        const z = u[p + i] | (u[q + i] << 8);
        a = (a + ((z >>> 1) ^ -(z & 1))) & 65535;
        A[i * k + c] = ((a << 16) >> 16) * s;
      }
    }
  };
  rd(D, NB * 4, CQ, 1 / 4095);
  rd(D + n * NB * 8, 3, CY, 1e-4);
  for (const k in CL) CL[k].n = k;
  const lijst = alles || EERST;
  await Promise.all(lijst.map(laadFig));
}
let bezig = false;
/** haalt in de achtergrond de overige figuren op */
export async function laadRest() {
  if (bezig) return;
  bezig = true;
  for (const n in FIG)
    if (!AV[n]) {
      await laadFig(n).catch(() => {});
      await new Promise(r => setTimeout(r, 60));
    }
  losPak();
}
