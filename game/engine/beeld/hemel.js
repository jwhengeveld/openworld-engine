// Hemellicht en verre schaduw. Per 2 m is vooraf berekend hoeveel hemel er te zien is; uit de hoogtekaart volgt hoe hoog de schaduw reikt, ook ver voorbij de schaduwcascades.
import { stadsbestand } from '../kern/stad.js';
import * as T from 'three';
import * as S from 'three/tsl';
import { G, U, GEB } from '../kern/staat.js';
import { glsl } from './mat.js';
import { bytes, eenmalig } from '../kern/core.js';
import { opVak, inVakken } from '../wereld/vakken.js';
import { lapPlaat } from './lap.js';
import { WV, WV_LEES } from './wolkdek.js';
/** hoogte van daken en groen per punt van de hemelkaart (× 0,3 - 4 m), alleen in een stad met vakken: daar groeit hij mee */
export const dakKaart = { d: null, n: 0, k: 0 };
let hoog,
  rt,
  quad,
  vers = 0,
  L = new T.Vector3(0, 0, 0);
const D = new T.Vector3(),
  Z = { value: new T.Vector4(1, 0, 0.5, 1) };
const pixels = async (url, n, k) => {
  const im = await createImageBitmap(new Blob([await bytes(url)]), {
      colorSpaceConversion: 'none',
      premultiplyAlpha: 'none',
      ...(n < GEB.w / 2 ? { resizeWidth: n, resizeHeight: k, resizeQuality: 'medium' } : {}),
    }),
    c = document.createElement('canvas');
  c.width = n;
  c.height = k;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0);
  im.close();
  return g.getImageData(0, 0, n, k).data;
};
const plaat = (d, n, k, f, mip) => {
  const t = new T.DataTexture(d, n, k, f);
  t.unpackAlignment = 1;
  t.minFilter = mip ? T.LinearMipmapLinearFilter : T.LinearFilter;
  t.magFilter = T.LinearFilter;
  t.generateMipmaps = mip;
  t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
  t.needsUpdate = true;
  return t;
};
/** laadt de hemelzicht- en hoogtekaart van de stad en bereidt de verre schaduw voor */
export async function laadHemel() {
  const grootst = G.licht ? 2048 : 4096,
    st = Math.max(G.licht ? 4 : 2, inVakken ? Math.max(GEB.w, GEB.h) / grootst : 0),
    n = (GEB.w / st) | 0,
    k = (GEB.h / st) | 0,
    [a, b] = await Promise.all([pixels(stadsbestand('hemel.webp'), n, k), pixels(stadsbestand('hoog.webp'), n, k)]),
    q = new Uint8Array(n * k * 4),
    h = new Uint8Array(n * k);
  for (let i = 0; i < n * k; i++) {
    const o = i * 4;
    q[o] = a[o];
    q[o + 1] = a[o + 1];
    q[o + 2] = a[o + 2];
    q[o + 3] = b[o + 1];
    h[i] = b[o];
  }
  U.uHemel.value = plaat(q, n, k, T.RGBAFormat, true);
  hoog = plaat(h, n, k, T.RedFormat, false);
  if (inVakken) {
    Object.assign(dakKaart, { d: h, n, k });
    opVak.push(function* (v, P) {
      if (!P.heeft('licht')) return;
      const [x, z, w, d] = P.h.lap,
        s = P.h.lichtStap,
        A = P.ruw('licht') /* hemel in drie richtingen, grond, dakhoogte: vijf bytes per punt */,
        bw = w / s,
        bh = d / s;
      yield;
      const X = GEB.w / n,
        Z = GEB.h / k,
        c0 = Math.ceil((x - GEB.x) / X - 0.5),
        c1 = Math.min(n, Math.ceil((x + w - GEB.x) / X - 0.5)),
        r0 = Math.ceil((z - GEB.z) / Z - 0.5),
        r1 = Math.min(k, Math.ceil((z + d - GEB.z) / Z - 0.5)),
        lw = c1 - c0,
        lh = r1 - r0,
        a = new Uint8Array(lw * lh * 4),
        b = new Uint8Array(lw * lh),
        S = U.uHemel.value.image.data;
      for (let r = 0; r < lh; r++) {
        const j = Math.min(bh - 1, Math.floor((GEB.z + (r0 + r + 0.5) * Z - z) / s));
        for (let c = 0; c < lw; c++) {
          const o = (j * bw + Math.min(bw - 1, Math.floor((GEB.x + (c0 + c + 0.5) * X - x) / s))) * 5,
            q = r * lw + c;
          a[q * 4] = A[o];
          a[q * 4 + 1] = A[o + 1];
          a[q * 4 + 2] = A[o + 2];
          a[q * 4 + 3] = A[o + 3];
          b[q] = A[o + 4];
        }
        if (S) S.set(a.subarray(r * lw * 4, (r + 1) * lw * 4), ((r0 + r) * n + c0) * 4);
        h.set(b.subarray(r * lw, (r + 1) * lw), (r0 + r) * n + c0);
        if (r % 128 === 127) yield;
      }
      lapPlaat(plaat(a, lw, lh, T.RGBAFormat, false), U.uHemel.value, c0, r0);
      yield;
      lapPlaat(plaat(b, lw, lh, T.RedFormat, false), hoog, c0, r0);
      L.set(0, 0, 0);
    });
  } else eenmalig(hoog);
  // schaduwhoogte: vanaf elk punt richting de zon lopen en kijken wat er het hoogst boven de zonnestraal uitsteekt
  const m = new T.NodeMaterial();
  m.lights = false;
  m.fog = false;
  m.depthTest = m.depthWrite = false;
  m.outputNode = glsl(
    /* glsl */ `uniform sampler2D tH; uniform vec4 z; vec4 hoogte(vec2 u){ float m=-9.,t=3.; for(int i=0;i<56;i++){ vec2 p=u+z.xy*t/vec2(${GEB.w}.,${GEB.h}.); float h=textureLod(tH,p,0.).r*76.5-4.; m=max(m,h-t*z.z); t+=2.+float(i)*.22; } return vec4(m,0.,0.,1.); }`,
    'hoogte(uu_)',
    { U: { tH: { value: hoog }, z: Z }, namen: { uu_: S.uv() } }
  );
  quad = new T.QuadMesh(m);
  const zb = G.licht ? 1024 : 2048;
  rt = new T.RenderTarget(zb, Math.round((zb * GEB.h) / GEB.w), {
    type: T.HalfFloatType,
    format: T.RedFormat,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    depthBuffer: false,
    generateMipmaps: false,
  });
  U.uZonH.value = rt.texture;
}
/** opnieuw rekenen als de zon merkbaar is verschoven */
export function updateHemel(r) {
  if (!quad) return;
  D.copy(G.zonRicht || U.uSun.value);
  if (D.dot(L) > 0.99996 && vers) return;
  L.copy(D);
  vers++;
  const l = Math.hypot(D.x, D.z) || 1;
  Z.value.set(D.x / l, D.z / l, D.y / l, 1);
  const o = r.getRenderTarget();
  r.setRenderTarget(rt);
  const los = G.bouwLos;
  G.bouwLos = false;
  quad.render(r);
  G.bouwLos = los;
  r.setRenderTarget(o);
  if (G.bouwt) L.set(0, 0, 0); /* de shader is er nog niet: straks opnieuw */
}

// ---- wolken, zon en maan in de lucht: een eigen wolkendek over de luchtkleur heen. De vormen komen uit een naadloze ruisplaat die een keer bij de start gemaakt wordt.
/** naadloze ruis, per kanaal gelijk verdeeld over 0..1: r = grote vormen, g = bolle koppen (celruis), b = fijne rafels, a = waar het dicht en waar het open is */
function ruisplaat(n) {
  let z = 1234567;
  const toeval = () => (z = (z * 16807) % 2147483647) / 2147483647;
  const laag = (kan, per, gew) => {
    const P = new Float32Array(per * per);
    for (let i = 0; i < P.length; i++) P[i] = toeval();
    for (let y = 0; y < n; y++) {
      const v = (y / n) * per,
        j = v | 0,
        f = v - j,
        fy = f * f * (3 - 2 * f),
        a = j * per,
        b = ((j + 1) % per) * per;
      for (let x = 0; x < n; x++) {
        const u = (x / n) * per,
          i = u | 0,
          g = u - i,
          fx = g * g * (3 - 2 * g),
          i1 = (i + 1) % per;
        kan[y * n + x] +=
          gew * ((P[a + i] * (1 - fx) + P[a + i1] * fx) * (1 - fy) + (P[b + i] * (1 - fx) + P[b + i1] * fx) * fy);
      }
    }
  };
  const cellen = (kan, per, gew) => {
    const P = new Float32Array(per * per * 2);
    for (let i = 0; i < P.length; i++) P[i] = toeval();
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const u = (x / n) * per,
          v = (y / n) * per,
          i = u | 0,
          j = v | 0;
        let m = 2;
        for (let a = -1; a < 2; a++)
          for (let b = -1; b < 2; b++) {
            const o = (((j + a + per) % per) * per + ((i + b + per) % per)) * 2,
              dx = i + b + P[o] - u,
              dy = j + a + P[o + 1] - v,
              q = dx * dx + dy * dy;
            if (q < m) m = q;
          }
        kan[y * n + x] += gew * (1 - Math.min(1, Math.sqrt(m)));
      }
  };
  const K = [0, 1, 2, 3].map(() => new Float32Array(n * n));
  for (const [per, g] of [
    [6, 1],
    [12, 0.55],
    [24, 0.3],
    [48, 0.16],
    [96, 0.08],
  ])
    laag(K[0], per, g);
  cellen(K[1], 8, 1);
  cellen(K[1], 17, 0.5);
  cellen(K[1], 37, 0.22);
  for (const [per, g] of [
    [16, 1],
    [32, 0.65],
    [64, 0.42],
    [128, 0.25],
  ])
    laag(K[2], per, g);
  for (const [per, g] of [
    [4, 1],
    [8, 0.5],
    [16, 0.25],
  ])
    laag(K[3], per, g);
  const D = new Uint8Array(n * n * 4);
  K.forEach((k, c) => {
    let lo = 1e9,
      hi = -1e9;
    for (const v of k) {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    const s = 1023 / (hi - lo),
      H = new Float32Array(1024);
    for (const v of k) H[((v - lo) * s) | 0]++;
    for (let i = 1; i < 1024; i++) H[i] += H[i - 1];
    for (let i = 0; i < k.length; i++) D[i * 4 + c] = (H[((k[i] - lo) * s) | 0] / k.length) * 255;
  });
  const t = new T.DataTexture(D, n, n, T.RGBAFormat);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
/** standen van het wolkendek, elk beeld bijgewerkt door sky.js. wkC: drempel, dicht dek, regenflarden, sluierwolken. wkM: richting en sterkte van de maan */
export const WK = {
  wkT: { value: null },
  wkD: { value: new T.Vector2(0.13, 0.57) },
  wkC: { value: new T.Vector4(0.65, 0, 0, 0.3) },
  wkL: { value: new T.Color(1, 1, 1) },
  wkS: { value: new T.Color(0.4, 0.45, 0.55) },
  wkR: { value: new T.Color() },
  wkG: { value: new T.Color() },
  wkP: { value: new T.Color() },
  wkH: { value: new T.Color() },
  wkZ: { value: new T.Color() },
  wkB: { value: new T.Vector3(0, 1, 0) },
  wkM: { value: new T.Vector4(0, 1, 0, 0) },
  wkK: { value: 0.5 },
};
/** maakt eenmalig de ruistextuur voor de wolken, kleiner op mobiel */
export const maakWolken = () => {
  WK.wkT.value ||= ruisplaat(G.licht ? 256 : 512);
};
/** dichtheid van het dek op plek u; l = het mipniveau */
export const WOLK_F = /* glsl */ `uniform sampler2D wkT; uniform vec2 wkD; uniform vec4 wkC;
float wkF(vec2 u,float l){ vec4 a=textureLod(wkT,u,l); float w=textureLod(wkT,u*.29+vec2(.37,.11),l).a; float b=textureLod(wkT,u*3.1+wkD*.8,l+1.3).b; return a.r*.56+a.g*.44+(b-.5)*.30+(w-.5)*.34; }`;
/** het vlakke dek: op de telefoonstand de enige wolken, anders alleen bij een dicht wolkendek */
const VLAK = /* glsl */ `// het lage dek: licht van de zonkant (zelfschaduw), lichte koppen, donkere buiken en een lichte rand tegen de zon in
  float f=wkF(u,l), D=smoothstep(th-.02,th+.16,f), dik=smoothstep(th+.04,th+.46,f);
  float fz=wkF(u+normalize(wkB.xz+vec2(1e-4))*.024,l), li=exp(-smoothstep(th,th+.42,fz)*1.8);
  float fu=wkF(p*.177+wkD,l), top=clamp((f-fu)*3.2,-1.,1.);
  float k=clamp(li*.72+.34-dik*.50+top*.36,0.,1.);
  vec3 kl=mix(wkS,wkL,k);
  kl+=wkR*pow(cz,9.)*(1.-dik)*(.35+li);
  // vlak boven de horizon lossen losse wolken op in de kleur van de lucht daar; een dicht dek blijft dicht
  kl=mix(mix(mix(bas,wkL,.3),mix(wkS,wkL,.6),dek),kl,smoothstep(0.,.17,y));
  float a=mix(D*(.90+.10*dik)*mix(smoothstep(.004,.085,y),1.,dek),1.,dek);
  bas=mix(bas,kl,a);`;
/** de ruimtelijke wolken uit wolkdek.js, met het vlakke dek erover als het dichttrekt */
const RUIM = /* glsl */ `vec4 rw=wvLees(d); float D=1.-rw.a, rz=rw.r/max(D,.02), rh=rw.g/max(D,.02);
  vec3 rk=wkS*(.34+.98*rh)+wkL*rz*(1.08+.30*pow(cz,3.)); rk+=wkR*pow(cz,14.)*rw.a*(.3+rz)*1.3; /* 's nachts zijn wolken donkere vormen met alleen de gloed van de stad eronder */ rk*=1.-.52*uNight; rk=mix(rk,rk*vec3(1.12,.98,.86)+bas*.25,uNight*.7);
  rk=mix(rk,mix(bas,wkL,.22),1.-exp(-rw.b*rw.b*3.2)); bas=mix(bas,rk,D*(1.-dek)*smoothstep(.0,.03,y));
  if(dek>.001){ vec3 voor=bas; @VLAK@ bas=mix(voor,bas,dek); }`;
const WOLK_LUCHT = /* glsl */ `uniform vec3 wkL,wkS,wkR,wkG,wkP,wkH,wkZ,wkB; uniform vec4 wkM; uniform float wkK;
vec3 wkHemel(vec3 bas,vec3 d){
  float y=max(d.y,0.), h=y+.075; vec2 p=d.xz/h, u=p*.19+wkD; float l=clamp(log2(.13/(h*h)),0.,3.2);
  float cz=max(0.,dot(d,uSun)), th=wkC.x, dek=wkC.y;
  // de zonneschijf apart houden (ver boven de rest van de lucht uit): die wordt afgetopt tot een rustige gloed, de rest van de lucht krijgt meer kleur
  vec3 schijf=max(bas-vec3(9.),vec3(0.)); float ms=max(schijf.r,max(schijf.g,schijf.b)); schijf*=11.*(1.-exp(-ms/60.))/max(ms,.001);
  bas=min(bas,vec3(9.)); bas/=1.+max(0.,lum(bas)-.22)*wkK; bas/=1.+max(0.,max(bas.r,max(bas.g,bas.b))-2.5)/7.;
  // onderaan is echte lucht bleker dan boven je hoofd
  bas=mix(bas,mix(vec3(lum(bas)),wkL,.25)*1.06,.38*exp(-y*4.2)*step(.0001,wkK));
  bas+=wkZ*(pow(cz,700.)*.9+pow(cz,24.)*.10);
  float kant=dot(normalize(d.xz+vec2(1e-4)),normalize(uSun.xz+vec2(1e-4)))*.5+.5;
  bas+=wkG*kant*kant*kant*exp(-y*6.5)+wkP*(1.-kant)*exp(-y*8.)*smoothstep(0.,.05,y);
  if(wkM.w>.001){ vec3 m=wkM.xyz, ri=normalize(cross(m,vec3(0.,1.,0.))), op=cross(ri,m), v=d-m; vec2 q=vec2(dot(v,ri),dot(v,op))/.019; float r2=dot(q,q);
    float vlek=textureLod(wkT,q*.09+vec2(.21,.63),0.).r*.7+textureLod(wkT,q*.27+vec2(.5,.2),0.).b*.3;
    vec3 mk=vec3(.92,.93,.94)*(1.-.52*smoothstep(.40,.70,vlek))*(.72+.28*sqrt(max(0.,1.-r2)));
    bas=mix(bas,mk*.82,(1.-smoothstep(.82,1.05,r2))*wkM.w); bas+=vec3(.30,.38,.58)*(exp(-length(v)*34.)*.10+exp(-length(v)*7.)*.018)*wkM.w; }
  // hoge sluiers: uitgerekte vegen ver boven het lage dek
  float s=textureLod(wkT,vec2(u.x*.55+u.y*.18,u.y*.78-u.x*.28)+vec2(.1,.4),l).b*.55+textureLod(wkT,u*.45+vec2(.5,.2),l).r*.55;
  bas=mix(bas,wkH,smoothstep(.55,1.05,s)*wkC.w*smoothstep(.04,.35,y));
  @DEK@
  // regenlucht: lage donkere flarden die sneller trekken
  if(wkC.z>.01){ float fl=smoothstep(.52,.95,wkF(u*1.6+wkD*1.4+vec2(.31,.77),l)); bas=mix(bas,wkS*.72,fl*wkC.z*smoothstep(.02,.2,y)*.75); }
  return bas+schijf*(1.-clamp(max(D*2.5,dek*1.2),0.,1.));
}`;
/** knoop: de luchtkleur `bas` in richting `d` met alles erop */
export const hemelKleur = (bas, d) => {
  const ruim = !!WV.wvA.value,
    dek = ruim
      ? RUIM.replace(
          '@VLAK@',
          VLAK.replace('float f=wkF(u,l), D=', 'float f=wkF(u,l); D=').replace('), dik=', '); float dik=')
        )
      : VLAK;
  return glsl((ruim ? WV_LEES : '') + WOLK_F + WOLK_LUCHT.replace('@DEK@', dek), 'wkHemel(bas_,dir_)', {
    U: { ...WK, ...WV },
    namen: { bas_: bas, dir_: d },
  });
};
