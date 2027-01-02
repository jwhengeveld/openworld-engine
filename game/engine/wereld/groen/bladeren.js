// Vorm en materiaal van bomen, struiken en hagen, dichtbij en als plaatje in de verte.
import * as T from 'three';
import { G, patch, U } from '../../kern/core.js';
import { zacht } from '../nature.js';

export const WIND = `float ws=uWind*(.6+.4*sin(uTime*.7+WP.x*.05)); vec3 sw=vec3(sin(uTime*1.7+WP.x*.4+WP.y*.6),0.,cos(uTime*1.3+WP.z*.4+WP.y*.5))*ws;`;
/** een boom buigt als geheel mee met vlagen die over de stad trekken (in meters, aan de top); dichtbij en ver rekenen hetzelfde, dus niets verspringt op de overgang */
const ZWAAI = (c, h) =>
  `float vl=.55+.45*sin(uTime*.53-dot(${c},vec2(.045,.030))); float fz=h21(${c})*6.2832; vec2 zwaai=vec2(.8,.6)*(uWind*vl*${h}*.0085*(.55+sin(uTime*(1.1+.4*h21(${c}+3.))+fz)));`;
/** elke boom zijn eigen groen: van koel en donker tot warm en geelgroen */
const TINT = c =>
  `mix(vec3(.80,.90,.98),vec3(1.14,1.06,.80),smoothstep(.2,.8,vn(${c}*.31+4.7)))*(.82+.36*smoothstep(.2,.8,vn(${c}*.23+19.)))`;
/** stam of blad uit treegeo, op eenheidsmaat (straal 1, hoogte 1); aA = licht op die plek in de kroon */
export function vorm(gb, base, m) {
  const n = m.nv,
    d = new DataView(gb, base + m.v),
    P = new Float32Array(n * 3),
    N = new Float32Array(n * 3),
    V = new Float32Array(n * 2),
    A = new Float32Array(n),
    g = new T.BufferGeometry();
  for (let i = 0; i < n; i++) {
    const o = i * 14;
    for (let j = 0; j < 3; j++) {
      P[i * 3 + j] = d.getInt16(o + j * 2, true) / 20000;
      N[i * 3 + j] = d.getInt8(o + 10 + j) / 127;
    }
    V[i * 2] = (d.getInt16(o + 6, true) / 32767) * m.us;
    V[i * 2 + 1] = 1 - (d.getInt16(o + 8, true) / 32767) * m.us;
    A[i] = d.getUint8(o + 13) / 255;
  }
  g.setAttribute('position', new T.BufferAttribute(P, 3));
  g.setAttribute('normal', new T.BufferAttribute(N, 3));
  g.setAttribute('uv', new T.BufferAttribute(V, 2));
  g.setAttribute('aA', new T.BufferAttribute(A, 1));
  g.setIndex(
    new T.BufferAttribute(n > 65535 ? new Uint32Array(gb, base + m.i, m.ni) : new Uint16Array(gb, base + m.i, m.ni), 1)
  );
  return g;
}
const buig = (blad, rand) =>
    `vec4 WPi=instanceMatrix*vec4(0,0,0,1); vec3 m0=instanceMatrix[0].xyz,m1=instanceMatrix[1].xyz,m2=instanceMatrix[2].xyz; float H=length(m1); ${ZWAAI('WPi.xz', 'H')} float y=clamp(position.y,0.,1.2), uit=length(position.xz)*y, leeft=smoothstep(.5,2.,H); vec3 d=vec3(zwaai.x,0.,zwaai.y)*(y*y); float tk=uTime*2.1+fz+position.x*4.3+position.z*3.7+position.y*2.9; d+=vec3(sin(tk*.8),sin(tk)*.8,cos(tk*.9))*(uit*uWind*(.35+.65*vl)*.11*smoothstep(1.5,6.,H)); ${blad ? 'd+=vec3(sin(uTime*6.3+position.x*43.+position.y*29.+uv.x*5.),sin(uTime*7.7+position.z*37.+position.y*41.),cos(uTime*5.9+position.z*47.+uv.y*5.))*(.006+.030*uWind*(.3+.7*vl));' : ''} d*=leeft; transformed+=vec3(dot(d,m0)/(dot(m0,m0)+1e-6),dot(d,m1)/(dot(m1,m1)+1e-6),dot(d,m2)/(dot(m2,m2)+1e-6)); vWg=smoothstep(${rand}-2.,${rand}-9.,length(WPi.xz-uCam.xz)); `,
  WEG = 'if(vWg<.99&&rooster(gl_FragCoord.xy)<1.-vWg)discard; ';
// soort staat in het vrije vak van de matrix (iM0.w): laag van schors en blad, en of de boom groen blijft (naaldbomen helemaal, struiken half)
export const LAAG = [0, 1, 2, 0, 3, 4, 5, 6],
  /** codeert boomsoort s als bladlaag plus kenmerk voor groen blijven */
  SRT = s => LAAG[s] + (s === 4 || s === 7 ? 32 : s === 5 ? 16 : 0);
/** maakt het materiaal voor boomschors dat meebuigt */
export const bastM = (tS, rand) =>
  patch(new T.MeshStandardMaterial({ roughness: 0.95 }), {
    key: 'bark',
    snow: '.8',
    envK: '.30',
    uniforms: { tS: { value: tS } },
    vHead: 'attribute float aA; varying float vWg,vA,vL,vY;',
    vBegin: buig(false, rand) + 'vA=aA; vY=position.y*H; vL=mod(instanceMatrix[0].w,16.);',
    fHead: 'uniform sampler2DArray tS;',
    fColor:
      WEG +
      'vec3 bt=texture(tS,vec3(vUv,vL)).rgb; float bh=dot(bt,vec3(.3,.6,.1)), bn=dot(texture(tS,vec3(vUv+vec2(.022,.004),vL)).rgb,vec3(.3,.6,.1)); diffuseColor.rgb*=mix(bt,vec3(bh),.2)*vec3(1.04,.95,.82)*clamp(1.+(bh-bn)*2.6,.65,1.4)*(.34+.80*vA)*mix(.55,1.,smoothstep(0.,.9,vY)); diffuseColor.rgb*=mix(1.,.6,uWet); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.75,.95,.6),smoothstep(.5,.8,vn(vW.xz*3.+vW.y)));',
    fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*(uAmb*vec3(.34,.33,.30)+lampLight(vW,.42));',
  });
/** zo vaak ligt de takplaat in beide richtingen over een bladkaartje */
const KLEIN = 2;
/** maakt het materiaal voor bladeren dat meebuigt en met het seizoen kleurt */
export const bladM = (tB, rand) =>
  patch(new T.MeshStandardMaterial({ roughness: 0.62, alphaTest: 0.4, side: T.DoubleSide }), {
    key: 'leaf',
    snow: '.75',
    envK: '.34',
    uniforms: { tB: { value: tB } },
    vHead: 'attribute float aA; varying float vA,vTr,vWg,vMin; varying vec2 vHok,vUw; varying vec3 vKl;',
    vBegin:
      buig(true, rand) +
      `vKl=${TINT('WPi.xz')}; ` +
      'float iw=instanceMatrix[0].w, il=mod(iw,16.); vA=aA; vTr=iw>31.?-1.:h21(WPi.xz); vMin=iw>31.?1.:max(iw>15.?.35:0.,uLeaf); vUw=uv; vHok=vec2(mod(il,4.),floor(il/4.));',
    fHead: `uniform sampler2D tB;
 // de takplaat ligt ${KLEIN} keer over elk kaartje, om en om gespiegeld: kleinere blaadjes zonder extra driehoeken
 vec4 blad(vec2 u,vec2 hok,vec2 gx,vec2 gy){ vec2 k=u*${KLEIN}.,i=floor(k),f=k-i; f.x=h21(i+hok*7.)>.5?1.-f.x:f.x; return textureGrad(tB,(clamp(f,.004,.996)+hok)*vec2(.25,.5),gx,gy); }`,
    schaduw: `blad(vUw,h21(floor(vUw*9.)+.5)>vMin?vec2(3.,1.):vHok,dFdx(vUw)*vec2(.25,.5)*${KLEIN}.,dFdy(vUw)*vec2(.25,.5)*${KLEIN}.).a>.42`,
    fColor:
      WEG +
      'if(uIso+uTop<.5){ float dn=length(vW-cameraPosition); if(dn<3.4&&rooster(gl_FragCoord.xy+17.)>smoothstep(1.2,3.4,dn))discard; } ' +
      `vec2 bgx=dFdx(vUw)*vec2(.25,.5)*${KLEIN}.,bgy=dFdy(vUw)*vec2(.25,.5)*${KLEIN}.; { vec4 bl=blad(vUw,vHok,bgx,bgy); vec2 mu=vUw*512.*${KLEIN}.; vec2 mx=dFdx(mu),my=dFdy(mu); /* een kaartje dat je bijna van opzij ziet wordt een lange streep: dat laten we wegvallen */ vec3 kn=normalize(cross(dFdx(vW),dFdy(vW))); bl.a*=smoothstep(.10,.42,abs(dot(kn,normalize(cameraPosition-vW)))); bl.a*=1.1+.38*max(0.,.5*log2(max(dot(mx,mx),dot(my,my))+1e-6)-1.); diffuseColor=vec4(diffuseColor.rgb*bl.rgb,bl.a); } diffuseColor.rgb=leafCol(diffuseColor.rgb,vTr,vW); if(vMin<.99){ vec4 tw=blad(vUw,vec2(3.,1.),bgx*.66,bgy*.66); tw.rgb=mix(tw.rgb,vec3(lum(tw.rgb))*vec3(1.10,1.,.90),.62); float lf=step(h21(floor(vUw*9.)+.5),vMin)*step(.35,diffuseColor.a); diffuseColor=mix(vec4(tw.rgb,tw.a*1.6),diffuseColor,lf); } diffuseColor.rgb*=vec3(1.03,.95,.88)*vKl*(.34+1.50*mix(vA,.30+.62*vA,uDek*.8))*mix(1.,.8,uWet);` +
      zacht(),
    fRough: 'roughnessFactor=mix(.60,.42,uWet);',
    fMat: 'material.specularF90=.35;',
    blad: '1.25-.55*vA+5.*smoothstep(.3,0.,vMin)', // door een kale tak valt geen licht
    fNormal: 'normal=normalize(vNormal);', // geen omgeklapte normaal: zachte bolbelichting
    fEmis:
      // in de telefoonstand geen licht door het blad heen (mat.js, doorBlad): daar een gloed zonder schaduw
      (G.q?.simpel
        ? '{ vec3 V=normalize(cameraPosition-vW); float tz=max(0.,dot(-V,uSun)); float t2=tz*tz; float bk=t2*.55+.18+t2*t2*t2*1.9*smoothstep(.15,.85,vA); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.16,1.14,.40)*uSunCol*(bk*.25*vA*(.34+.66*smoothstep(.05,.55,uSun.y)));'
        : '{ totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.04,1.10,.62)*uSunCol*(.05*vA);') +
      ' totalEmissiveRadiance+=diffuseColor.rgb*(uAmb*vec3(.62,.66,.38)*(.40+.75*vA)+lampLight(vW,.26)); }',
  });
/** Het plaatje van een verre boom is een raster van x bij y vakjes, zodat het als een kroon naar je toe kan bollen.
 *  Plat sneden buurbomen elkaar met een rechte naad, en lag de halve boom in de schaduw van zijn eigen schaduwplaatje */
function raster(x, y) {
  const P = [],
    N = [],
    V = [],
    I = [];
  for (let j = 0; j <= y; j++)
    for (let i = 0; i <= x; i++) {
      P.push((i / x) * 2 - 1, j / y, 0);
      N.push(0, 0, 1);
      V.push(i / x, 1 - j / y);
      if (i === x || j === y) continue;
      const a = j * (x + 1) + i,
        b = a + x + 1;
      I.push(a, a + 1, b + 1, a, b + 1, b);
    }
  return { P: new Float32Array(P), N: new Float32Array(N), V: new Float32Array(V), I };
}
let velN = null,
  velK = null;
/** maakt de instanties voor bomen als plat plaatje in de verte; klein = met weinig driehoeken, voor wat nooit dichtbij komt */
export function platGeo(A, B, klein) {
  const q = new T.InstancedBufferGeometry(),
    vel = klein || G.q?.simpel ? (velK ||= raster(2, 3)) : (velN ||= raster(6, 5));
  q.setAttribute('position', new T.BufferAttribute(vel.P, 3));
  q.setAttribute('normal', new T.BufferAttribute(vel.N, 3));
  q.setAttribute('uv', new T.BufferAttribute(vel.V, 2));
  q.setIndex(vel.I);
  q.setAttribute('iA', new T.InstancedBufferAttribute(A, 4));
  q.setAttribute('iB', new T.InstancedBufferAttribute(B, 4));
  const m = new T.Box3(),
    v = new T.Vector3();
  for (let i = 0; i < A.length; i += 4) {
    m.expandByPoint(v.set(A[i], A[i + 1], A[i + 2]));
    m.expandByPoint(v.set(A[i], A[i + 1] + A[i + 3], A[i + 2]));
  }
  q.boundingSphere = m.getBoundingSphere(new T.Sphere());
  q.boundingSphere.radius += 8;
  q.instanceCount = A.length / 4;
  return q;
}
/** hoe ver de kroon op deze plek naar voren komt, als deel van zijn halve breedte: de stam niet, het midden van de kroon het meest */
const BOL = 'sqrt(max(0.,1.-position.x*position.x))*sqrt(max(0.,1.-pow((position.y-.6)/.42,2.)))*.85';
/** maakt het materiaal voor verre bomen of struiken als plat plaatje */
export function plat(uni, shrub) {
  const rand = shrub ? 'uNear*.6' : 'uNear',
    L = shrub ? 'max(.35,uLeaf)' : 'max(uLeaf,step(vTr,-.5))',
    pars = 'varying vec2 vUv2; varying vec3 vCx,vCz,vKl; varying float vV,vH,vTr,vKp,vBr;',
    IV = zon =>
      `vec4 A=iA; vec3 cd=${zon ? 'uSun' : 'cameraPosition-A.xyz'}; float dl=length((uCam-A.xyz).xz); cd.y=0.; vec3 cz=normalize(cd+vec3(1e-4,0,0)),cx=vec3(cz.z,0.,-cz.x); float keep=smoothstep(${rand}-9.,${rand}-2.,dl); float sc=keep>.02?1.:0.; vKp=keep;
 float az=atan(cz.x,cz.z)-iB.y; float vi=mod(floor(az/6.2831853*8.+.5),8.); vUv2=vec2((vi+uv.x)/8.,(floor(iB.z+.5)+uv.y)/8.); ${ZWAAI('A.xz', 'A.w')}
 transformed=A.xyz+(vec3(zwaai.x,0.,zwaai.y)*(position.y*position.y)+cx*(position.x*iB.x)+${zon ? 'vec3(0,1,0)*position.y*A.w' : 'normalize(mix(vec3(0,1,0),-cz,uTop*.42))*(position.y-uTop*.15)*A.w+vec3(0.,uTop*A.w*.2,0.)+cz*(iB.x*BOL)'})*sc; `.replace(
        'BOL',
        BOL
      );
  return patch(new T.MeshStandardMaterial({ roughness: 0.75, side: T.DoubleSide, alphaTest: 0.38 }), {
    key: 'imp',
    /* een stukje naar de zon toe kijken of er schaduw is: anders ligt de boom half in zijn eigen schaduwplaatje */ schaduwPlek:
      'vW+normalize(vec3(uSun.x,0.,uSun.z)+1e-4)*vBr+(vec3(vn(vUv2*190.),vn(vUv2*170.+9.),vn(vUv2*210.+4.))-.5)*vBr*2.2',
    snow: '(vTr<0.?.8:.16+.64*uLeaf)',
    envK: '.30',
    uniforms: uni,
    vHead: 'attribute vec4 iA,iB;' + pars,
    vBegin:
      IV(false) +
      'vCx=cx; vCz=cz; vKl=' +
      TINT('A.xz') +
      '; vBr=iB.x*.45; vV=iB.w; vH=position.y; vTr=abs(iB.z-4.)<.5||iB.z>6.5?-1.:h21(iA.xz);',
    vSchaduw: IV(true) + 'vTr=abs(iB.z-4.)<.5||iB.z>6.5?-1.:h21(iA.xz);',
    fHead: 'uniform sampler2D tI,tIN,tK;',
    schaduw: `(h21(floor(vUv2*vec2(168.,126.)))<${L}?texture2D(tI,vUv2).a:texture2D(tK,vUv2).a*2.)>.4`,
    fColor:
      `if(vKp<.99&&rooster(gl_FragCoord.xy)>vKp)discard; vec4 im=texture2D(tI,vUv2,-.9); float dst=length(vW-cameraPosition); float stam=smoothstep(.90,1.08,im.r/(im.g+.004))*(1.-smoothstep(.42,.62,vH)); im.rgb=leafCol(im.rgb,vTr,vW); if(uLeaf<.99&&vTr>=0.){ vec4 kb=texture2D(tK,vUv2,-.8); kb.a*=2.2; kb.rgb=mix(kb.rgb,vec3(lum(kb.rgb))*vec3(1.10,1.,.90),.62); float lf=step(vn(vUv2*vec2(8.,8.)*21.)*.8+.1,${L})*step(.35,im.a); im=mix(kb,im,lf); } float lu=fract(vUv2.x*8.); im.a*=step(vH,1.-.05*vn(vec2(lu*9.+vTr*31.,2.))-.07*vn(vec2(lu*37.,vTr*17.))-.10*(lu-.5)*(lu-.5)*4.); /* hoge kronen liepen tegen de rand van hun vakje aan: nu een rafelige top */ float kern=1.-smoothstep(.05,.46,length(vec2(lu-.5,(vH-.62)*.8))); float diep=mix(.62,1.22,smoothstep(.22,.95,vH))*(1.-.18*kern)*(.72+.56*vn(vec2(lu,vH)*7.+vTr*31.)); diffuseColor=vec4(mix(im.rgb*vec3(1.38,1.29,1.18)*vKl*diep,vec3(dot(im.rgb,vec3(.3,.6,.1)))*vec3(.82,.72,.62),stam)*vV*mix(1.,.8,uWet),im.a*mix(1.1,1.7,smoothstep(60.,500.,dst)));` +
      zacht(),
    fNormal:
      'vec3 qn=texture2D(tIN,vUv2).xyz*2.-1.; normal=normalize((viewMatrix*vec4(vCx*qn.x+vec3(0,1,0)*qn.y+vCz*max(qn.z,.12),0.)).xyz);',
    fMat: 'material.specularColor=vec3(.02); material.specularColorBlended=vec3(.02); material.specularF90=.1;',
    fEmis:
      (G.q?.simpel
        ? '{ vec3 V=normalize(cameraPosition-vW); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.12,1.12,.48)*uSunCol*(pow(max(0.,dot(-V,uSun)),2.)*.5+.14+pow(max(0.,dot(-V,uSun)),6.)*1.5*smoothstep(.3,.9,vH))*.19*(.34+.66*smoothstep(.05,.55,uSun.y));'
        : '{ totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.04,1.10,.62)*uSunCol*.04;') +
      ' totalEmissiveRadiance+=diffuseColor.rgb*(uAmb*vec3(.50,.54,.32)+lampLight(vW,.26)); }',
    blad: '1.25-.45*smoothstep(.3,.95,vH)+5.*smoothstep(.3,0.,uLeaf)*step(0.,vTr)',
  });
}
/** zachte donkere plek op de grond onder elke kroon: daar komt minder hemellicht, ook als de zon er niet op staat */
export const vlekMat = () =>
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
    uniforms: { uCam: U.uCam, uLeaf: U.uLeaf },
    vertexShader:
      'attribute vec4 iA,iB; uniform vec3 uCam; varying vec3 q; void main(){ float r=min(iB.x*.95,7.); float k=(1.-smoothstep(150.,240.,length(iA.xz-uCam.xz)))*step(.6,iB.x); vec3 p=iA.xyz+vec3(position.x,0.,position.z)*(r*step(.01,k))+vec3(0.,.08,0.); q=vec3(position.x,position.z,k); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
    fragmentShader:
      'uniform float uLeaf; varying vec3 q; void main(){ float a=1.-smoothstep(.08,1.,length(q.xy)); gl_FragColor=vec4(0.,0.,0.,a*q.z*(.16+.24*uLeaf)); }',
  });
/** legt onder elke instantie van g0 een plat vlak voor de schaduwvlek */
export function vlek(g0, mat) {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3));
  g.setIndex([0, 2, 1, 0, 3, 2]);
  g.setAttribute('iA', g0.attributes.iA);
  g.setAttribute('iB', g0.attributes.iB);
  g.instanceCount = g0.instanceCount;
  g.boundingSphere = g0.boundingSphere;
  const m = new T.Mesh(g, mat);
  m.matrixAutoUpdate = false;
  m.renderOrder = 2;
  return m;
}
/** een meter heg: takjes op beide zijkanten en bovenop, hoogte 1 (wordt uitgerekt naar de echte hoogte) */
export function haagGeo() {
  const p = [],
    n = [],
    u = [],
    a = [],
    ix = [];
  let z = 7;
  const R = () => (z = (z * 16807) % 2147483647) / 2147483647,
    N = new T.Vector3(),
    X = new T.Vector3(),
    Y = new T.Vector3(),
    B = new T.Vector3();
  const kaart = (x, y, d, nx, ny, nz, s, li) => {
    N.set(nx, ny, nz).normalize();
    X.crossVectors(B.set(0, 1, 0.01), N).normalize();
    Y.crossVectors(N, X);
    const r = (R() - 0.5) * 1.5,
      c = Math.cos(r),
      q = Math.sin(r),
      o = p.length / 3;
    for (const [e, f] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const g = (e * c - f * q) * s,
        h = (e * q + f * c) * s,
        k = 0.1 * s * (e * e + f * f - 1);
      p.push(
        x + X.x * g + Y.x * h - N.x * k,
        (y * 1.35 + X.y * g + Y.y * h - N.y * k) / 1.35,
        d + X.z * g + Y.z * h - N.z * k
      );
      n.push(N.x, N.y, N.z);
      u.push(e * 0.5 + 0.5, f * 0.5 + 0.5);
      a.push(li);
    }
    ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  for (const e of [1, -1])
    for (let i = 0; i < 58; i++) {
      const y = 0.04 + 0.94 * R();
      kaart(
        R(),
        y,
        e * (0.29 + R() * 0.07),
        (R() - 0.5) * 0.9,
        0.15 + R() * 0.5,
        e,
        0.19 + R() * 0.07,
        0.34 + 0.46 * y + R() * 0.14
      );
    }
  for (let i = 0; i < 30; i++)
    kaart(
      R(),
      0.98 + R() * 0.05,
      (R() - 0.5) * 0.62,
      (R() - 0.5) * 0.8,
      1.1,
      (R() - 0.5) * 0.9,
      0.19 + R() * 0.06,
      0.86 + R() * 0.16
    );
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
  g.setAttribute('aA', new T.Float32BufferAttribute(a, 1));
  g.setIndex(ix);
  return g;
}
