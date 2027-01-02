// Ruimtelijke wolken: een stralentocht door een echt wolkendek, met zelfschaduw, in een kaart van de hele hemel. Per beeld een klein stukje, dus bijna gratis.
import * as T from 'three';
import * as S from 'three/tsl';
import { glsl } from './mat.js';

/** de kaart is een halve bol, platgeslagen tot een vierkant: recht omhoog in het midden, de horizon langs de rand */
const NAAR_UV = /* glsl */ `vec2 wvUv(vec3 d){ vec2 p=d.xz/(abs(d.x)+abs(d.z)+max(d.y,.002)); return vec2(p.x+p.y,p.x-p.y)*.5+.5; }`;
/** wat de lucht leest: twee kaarten die in elkaar overlopen. Per punt: zonlicht, hemellicht, afstand en wat er doorheen schijnt */
export const WV = {
  wvA: { value: null, stil: true },
  wvB: { value: null, stil: true },
  wvF: { value: 0 },
};
export const WV_LEES =
  'uniform sampler2D wvA,wvB; uniform float wvF; ' +
  NAAR_UV +
  ` vec4 wvMix(vec2 u){ return mix(textureLod(wvA,u,0.),textureLod(wvB,u,0.),wvF); }
vec4 wvLees(vec3 d){ vec2 u=wvUv(d), e=vec2(.75)/vec2(textureSize(wvA,0)); return (wvMix(u+vec2(e.x,e.y*.4))+wvMix(u+vec2(-e.x*.4,e.y))+wvMix(u-vec2(e.x,e.y*.4))+wvMix(u+vec2(e.x*.4,-e.y)))*.25; }`;

/** naadloze ruis in een kubus: r = bolle koppen groot, g = middel, b = fijn, a = zachte ruis */
function ruisKubus(n) {
  let z = 7654321;
  const toeval = () => (z = (z * 16807) % 2147483647) / 2147483647,
    D = new Uint8Array(n * n * n * 4);
  const cellen = (kan, per) => {
    const P = new Float32Array(per ** 3 * 3).map(toeval);
    for (let c = 0, o = kan; c < n; c++)
      for (let b = 0; b < n; b++)
        for (let a = 0; a < n; a++, o += 4) {
          const x = (a / n) * per,
            y = (b / n) * per,
            w = (c / n) * per,
            i = x | 0,
            j = y | 0,
            k = w | 0;
          let m = 1;
          for (let dk = -1; dk < 2; dk++)
            for (let dj = -1; dj < 2; dj++)
              for (let di = -1; di < 2; di++) {
                const q =
                    (((k + dk + per) % per) * per * per + ((j + dj + per) % per) * per + ((i + di + per) % per)) * 3,
                  X = i + di + P[q] - x,
                  Y = j + dj + P[q + 1] - y,
                  Z = k + dk + P[q + 2] - w,
                  e = X * X + Y * Y + Z * Z;
                if (e < m) m = e;
              }
          D[o] = 255 * (1 - Math.sqrt(m));
        }
  };
  cellen(0, 4);
  cellen(1, 9);
  cellen(2, 18);
  const per = 8,
    P = new Float32Array(per ** 3).map(toeval),
    f = t => t * t * (3 - 2 * t);
  for (let c = 0, o = 3; c < n; c++)
    for (let b = 0; b < n; b++)
      for (let a = 0; a < n; a++, o += 4) {
        const x = (a / n) * per,
          y = (b / n) * per,
          w = (c / n) * per,
          i = x | 0,
          j = y | 0,
          k = w | 0,
          fx = f(x - i),
          fy = f(y - j),
          fz = f(w - k),
          p = (u, v, t) => P[((k + t) % per) * per * per + ((j + v) % per) * per + ((i + u) % per)],
          l = t =>
            (p(0, 0, t) * (1 - fx) + p(1, 0, t) * fx) * (1 - fy) + (p(0, 1, t) * (1 - fx) + p(1, 1, t) * fx) * fy;
        D[o] = 255 * (l(0) * (1 - fz) + l(1) * fz);
      }
  const t = new T.Data3DTexture(D, n, n, n);
  t.format = T.RGBAFormat;
  t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping;
  t.minFilter = t.magFilter = T.LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

/** het dek ligt tussen deze hoogtes in meters */ const ONDER = 950,
  DIK = 1700;
const TOCHT = /* glsl */ `uniform sampler2D wkT; uniform sampler3D wv3; uniform vec3 wvZon; uniform vec4 wvS; uniform vec2 wvW;
float vak(vec2 p){ vec4 g=textureLod(wkT,p/15000.,0.); float w=textureLod(wkT,p/52000.+vec2(.37,.11),0.).a; return g.r*.62+g.g*.14+w*.24; }
float dichtheid(vec3 p,float fijn){ float h=(p.y-${ONDER}.)/${DIK}.; if(h<0.||h>1.)return 0.; vec2 q=p.xz+wvW;
 // de vlekkenkaart is plat en gaf kaarsrechte zijkanten: trek hem per hoogte scheef
 vec4 k=textureLod(wv3,vec3(q.x,p.y*1.4,q.y)/3700.+.31,0.); vec2 b2=(vec2(k.a,k.r)-vec2(.5,.45))*vec2(620.,540.);
 float c=smoothstep(wvS.x-.02+h*.08,wvS.x+.27+h*.08,vak(q+b2)); if(c<=.001)return 0.;
 vec4 a=textureLod(wv3,vec3(q.x,p.y*1.15,q.y)/2900.,0.); float bol=a.r*.46+a.g*.34+a.b*.20;
 // de bolle ruis bepaalt ook hoe hoog de wolk reikt: bloemkool in plaats van een tent; aan de rand gaat hij steil omhoog, anders wordt een klein wolkje een kegel
 float top=(.05+.78*pow(c,.62))*(.30+1.0*smoothstep(.22,.78,bol)); float vorm=smoothstep(0.,.045,h)*(1.-smoothstep(top*.72,top,h));
 float d=vorm*(.30+.70*smoothstep(0.,.45,c))-(1.-bol)*.62; if(d<=0.)return 0.;
 if(fijn>.5){ vec4 b=textureLod(wv3,vec3(q.x+h*190.,p.y,q.y)/640.,0.), b3=textureLod(wv3,vec3(q.y,p.y*1.1,q.x)/223.+b.a*.06,0.); d-=(1.-(b.r*.34+b.g*.28+b.b*.14+b3.r*.16+b3.g*.08))*.80*(1.-smoothstep(.04,.9,d)); }
 return clamp(d*2.6,0.,1.); }
vec4 tocht(vec2 uu,vec2 px){ vec2 e=uu*2.-1.; vec2 xz=vec2(e.x+e.y,e.x-e.y)*.5; vec3 d=normalize(vec3(xz.x,max(1.-abs(xz.x)-abs(xz.y),.003),xz.y));
 float R=6371000., Ry=R*d.y; float t0=sqrt(Ry*Ry+2.*R*${ONDER}.)-Ry, t1=sqrt(Ry*Ry+2.*R*${ONDER + DIK}.)-Ry; t1=min(t1,t0+11000.);
 float ver=1.-smoothstep(38000.,70000.,t0); if(ver<=0.)return vec4(0.,0.,1.,1.);
 float st=(t1-t0)/wvS.y; float j=fract(fract(sin(dot(px,vec2(12.9898,78.233)))*43758.5453)+wvS.z*.61803399);
 float L=0., H=0., A=1., W=0., M=0.; float hh=1.-d.y*d.y;
 for(int i=0;i<80;i++){ if(float(i)>=wvS.y||A<.012)break; float t=t0+(float(i)+j)*st; vec3 p=d*t; p.y+=t*t*hh/(2.*R);
  float s=dichtheid(p,1.); if(s>0.){ float od=0.; float stap=45.; vec3 q=p; for(int k=0;k<5;k++){ q+=wvZon*stap; od+=dichtheid(q,0.)*stap; stap*=1.75; }
   float hoog=clamp((p.y-${ONDER}.)/${DIK}.,0.,1.); float weg=1.-exp(-s*st*.013); float w=A*weg;
   L+=w*(exp(-od*.0115)*.78+exp(-od*.0022)*.30); H+=w*(.30+.70*smoothstep(0.,.7,hoog)); W+=w*t; M+=w; A*=1.-weg; } }
 A=mix(1.,A,ver); return vec4(L*ver,H*ver,clamp(W/max(M,.0001)/40000.,0.,1.),A); }`;

const STUK = 8; // de kaart gaat in 8 bij 8 stukjes
let kaarten = null,
  quad = null,
  U = null,
  nr = 0,
  teller = 0,
  vorigeZon = new T.Vector3(),
  vorigeDek = -1;

/** bouwt de drie kaarten; ruis = de vlakke ruisplaat van hemel.js */
export function bouwWolkdek(maat, stappen, ruis) {
  const mk = () => {
    const t = new T.RenderTarget(maat, maat, {
      type: T.HalfFloatType,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
      depthBuffer: false,
      generateMipmaps: false,
    });
    t.scissorTest = true;
    return t;
  };
  kaarten = [mk(), mk(), mk()];
  U = {
    wkT: ruis,
    wv3: { value: ruisKubus(64) },
    wvZon: { value: new T.Vector3(0, 1, 0) },
    wvS: { value: new T.Vector4(0.6, stappen, 0, 0) },
    wvW: { value: new T.Vector2() },
  };
  const m = new T.NodeMaterial();
  m.lights = m.fog = m.depthTest = m.depthWrite = false;
  m.outputNode = glsl(TOCHT, 'tocht(uu_,px_)', { U, namen: { uu_: S.uv(), px_: S.screenCoordinate.xy } });
  quad = new T.QuadMesh(m);
  WV.wvA.value = kaarten[0].texture;
  WV.wvB.value = kaarten[1].texture;
}
function teken(r, t, i) {
  const m = t.width / STUK;
  t.scissor.set((i % STUK) * m, Math.floor(i / STUK) * m, m, m);
  r.setRenderTarget(t);
  quad.render(r);
}
/** werkt de kaart bij. zon = richting van het licht, dek = hoeveel bewolking (0..1), wind in m/s */
export function stapWolkdek(r, dt, zon, dek, wind) {
  if (!kaarten) return;
  U.wvW.value.x -= dt * wind;
  U.wvW.value.y -= dt * wind * 0.38;
  const ruw = r.autoClear,
    doel = r.getRenderTarget(),
    sprong = vorigeZon.dot(zon) < 0.9994 || Math.abs(dek - vorigeDek) > 0.06;
  r.autoClear = false;
  U.wvZon.value.copy(zon).setY(Math.max(zon.y, 0.03)).normalize();
  U.wvS.value.x = T.MathUtils.lerp(0.74, 0.3, dek);
  if (sprong) {
    // de eerste keer, of de tijd springt: alles meteen, in alle twee de kaarten die te zien zijn
    for (const t of kaarten.slice(0, 2)) {
      U.wvS.value.z = ++teller % 64;
      for (let i = 0; i < STUK * STUK; i++) teken(r, t, i);
    }
    vorigeZon.copy(zon);
    vorigeDek = dek;
    nr = 0;
  } else {
    if (!nr) U.wvS.value.z = ++teller % 64;
    teken(r, kaarten[2], nr++);
    if (nr === STUK * STUK) {
      nr = 0;
      kaarten.push(kaarten.shift());
      vorigeZon.copy(zon);
      vorigeDek = dek;
    }
  }
  WV.wvA.value = kaarten[0].texture;
  WV.wvB.value = kaarten[1].texture;
  WV.wvF.value = nr / (STUK * STUK);
  r.setRenderTarget(doel);
  r.autoClear = ruw;
}
