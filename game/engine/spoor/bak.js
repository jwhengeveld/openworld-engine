// Hoe een reizigerstrein er van buiten uitziet: één gladde bak met neus, en ramen, deuren en kleuren die het materiaal erop tekent.
// Eigen ontwerp in geel en blauw, van geen enkel bedrijf. De neus wijst naar +x, het midden ligt op 0 en de railkop op hoogte 0.
import * as T from 'three';
import { G, patch } from '../kern/core.js';
import { GB } from '../bouw/geo.js';
import { SOORT } from './soorten.js';

const STAAL = [0.24, 0.24, 0.25],
  ZWART = [0.03, 0.03, 0.033],
  DEUR = 0.66;
/** breedte van een vak met een raam; elke deur vult precies zo'n vak */
const VAK = 1.75;
const DEUREN = {
  sprinter: [
    [-3.5 * VAK, 3.5 * VAK],
    [-3.5 * VAK, 1.5 * VAK],
  ],
  intercity: [
    [-6.5 * VAK, 6.5 * VAK],
    [-6.5 * VAK, 4.5 * VAK],
  ],
};
/** doorsnede: hoogte en halve breedte */
const PROF = [
  [0.6, 1.22],
  [0.78, 1.36],
  [1.02, 1.415],
  [1.5, 1.44],
  [2.2, 1.445],
  [2.8, 1.43],
  [3.1, 1.4],
  [3.32, 1.32],
  [3.52, 1.17],
  [3.68, 0.95],
  [3.8, 0.66],
  [3.87, 0.34],
  [3.89, 0],
];
/** per soort de doorsnedes van de neus: afstand tot de punt, breedte, en hoe ver de bovenkant terugwijkt */
const NEUS = {
  sprinter: [
    [2.7, 1, 0],
    [1.9, 0.99, 0.03],
    [1.3, 0.965, 0.1],
    [0.85, 0.915, 0.19],
    [0.5, 0.83, 0.27],
    [0.26, 0.7, 0.325],
    [0.1, 0.51, 0.355],
    [0.025, 0.29, 0.37],
    [0, 0.1, 0.375],
    [0, 0, 0.376],
  ],
  intercity: [
    [4.4, 1, 0],
    [3.3, 0.99, 0.05],
    [2.4, 0.96, 0.16],
    [1.65, 0.905, 0.3],
    [1.05, 0.82, 0.44],
    [0.6, 0.7, 0.54],
    [0.28, 0.53, 0.61],
    [0.09, 0.32, 0.65],
    [0.01, 0.12, 0.67],
    [0, 0, 0.672],
  ],
};
const ring = (x, k, dz) =>
  PROF.map(([y, z]) => [x - Math.max(0, y - 1.25) * dz - Math.max(0, 1.25 - y) ** 1.5 * dz * 1.4, y, z * k]);

function draaistel(b, x, motor) {
  b.col([0.07, 0.07, 0.075]).mat(0.75, 0.2);
  for (const s of [1, -1]) {
    /* langsligger met een knik, asbussen, veren en demper */
    b.at(x, 0.66, s * 1.02).rbox(1.5, 0.2, 0.16, 0.04, 2);
    for (const e of [1, -1]) {
      b.at(x + e * 1.12, 0.57, s * 1.02, 0, 0, e * 0.16).rbox(0.95, 0.17, 0.15, 0.04, 2);
      b.col([0.12, 0.12, 0.125]);
      b.at(x + e * 1.28, 0.46, s * 1.03).rbox(0.3, 0.3, 0.2, 0.05, 2);
      b.col([0.3, 0.3, 0.31]).mat(0.45, 0.5);
      b.at(x + e * 1.28, 0.46, s * 1.14, Math.PI / 2).cyl(0.1, 0.1, 0.05, 14);
      b.col([0.16, 0.16, 0.165]).mat(0.6, 0.3);
      b.at(x + e * 0.5, 0.86, s * 1.02).cyl(0.13, 0.13, 0.24, 12);
      b.col([0.07, 0.07, 0.075]).mat(0.75, 0.2);
    }
    b.at(x, 0.8, s * 1.2, 0, 0, 0.1).box(0.9, 0.06, 0.06);
  }
  b.at(x, 0.62, 0).box(0.7, 0.24, 2);
  for (const e of [-1.28, 1.28]) {
    b.col(STAAL).mat(0.4, 0.7);
    b.at(x + e, 0.45, 0, Math.PI / 2).cyl(0.08, 0.08, 1.7, 10);
    for (const s of [1, -1]) {
      b.col(STAAL).mat(0.3, 0.85);
      b.at(x + e, 0.45, s * 0.76, Math.PI / 2).cyl(0.45, 0.45, 0.13, 26);
      b.col([0.13, 0.12, 0.115]).mat(0.7, 0.3);
      b.at(x + e, 0.45, s * 0.835, Math.PI / 2).cyl(0.36, 0.36, 0.02, 24);
      b.at(x + e, 0.45, s * 0.86, Math.PI / 2).cyl(0.13, 0.15, 0.05, 14);
    }
  }
  if (motor) {
    b.col([0.09, 0.09, 0.095]).mat(0.7, 0.3);
    for (const e of [-0.72, 0.72]) b.at(x + e, 0.5, 0.1, Math.PI / 2).cyl(0.26, 0.26, 0.8, 14);
  }
}
/** apparatuur op het dak en onder de vloer, en de stroomafnemer */
function apparaten(b, L, kop, ic) {
  const dak = (x, l, w, h) => {
    b.col([0.27, 0.28, 0.285]).mat(0.7);
    b.at(x, 3.84 + h / 2, 0).rbox(l, h, w, 0.06, 2);
    b.col([0.1, 0.105, 0.11]).mat(0.8);
    for (let i = -l / 2 + 0.3; i < l / 2 - 0.2; i += 0.16) b.at(x + i, 3.845 + h, 0).box(0.07, 0.012, w * 0.72);
    for (const s of [1, -1]) b.at(x, 3.86 + h / 2, (s * w) / 2).box(l * 0.8, h * 0.4, 0.02);
  };
  const m = kop ? (ic ? -1.6 : -1.2) : 0;
  dak(m, 2.9, 1.5, 0.24);
  dak(m + (ic ? 5.4 : 4.1), 2.3, 1.36, 0.18);
  if (!kop || ic) dak(m + (ic ? -8.6 : 8.3), 1.6, 1.2, 0.16);
  /* loopplank en kabelgoot */ b.col([0.18, 0.185, 0.19]).mat(0.85);
  for (const s of [1, -1]) b.at(kop ? -1.4 : 0, 3.86, s * 0.52).box(L - (kop ? 5 : 1.6), 0.03, 0.07);
  // ---- kasten onder de vloer
  const van = -SOORT[ic ? 'intercity' : 'sprinter'].draai + 2.2,
    KAST = [
      [0, 2.1, 0.5],
      [2.4, 1.2, 0.42],
      [3.9, 2.5, 0.52],
      [6.7, 1.5, 0.4],
      [8.4, 2.4, 0.5],
      [11.1, 1.7, 0.45],
    ];
  for (const [x, l, h] of KAST) {
    if (van + x + l > -van) continue;
    for (const s of [1, -1]) {
      b.col([0.105, 0.11, 0.115]).mat(0.75, 0.15);
      b.at(van + x + l / 2, 0.98 - h / 2, s * 0.82).rbox(l, h, 0.78, 0.04, 2);
      b.col([0.16, 0.165, 0.17]);
      for (let i = 0.3; i < l - 0.15; i += 0.42) b.at(van + x + i, 0.98 - h / 2, s * 1.215).box(0.3, h * 0.55, 0.02);
    }
  }
  b.col([0.08, 0.08, 0.085]).mat(0.85);
  b.at(kop ? -0.8 : 0, 0.98, 0).box(L - (kop ? 3 : 0.9), 0.12, 2.5);
  if (kop) return;
  // ---- stroomafnemer: isolatoren, raam, ondergestel, schaar en sleepstuk tegen de rijdraad
  const x = -L / 2 + 3.1;
  b.col([0.3, 0.06, 0.035]).mat(0.35);
  for (const e of [-0.6, 0.6]) for (const s of [1, -1]) b.at(x + e, 3.93, s * 0.55).cyl(0.05, 0.07, 0.2, 10);
  b.col([0.2, 0.05, 0.035]).mat(0.5, 0.4);
  for (const s of [1, -1]) {
    b.bar(x - 0.75, 4.05, s * 0.55, x + 0.75, 4.05, s * 0.55, 0.03, 8);
    b.bar(x - 0.55, 4.12, s * 0.38, x + 0.95, 4.84, s * 0.28, 0.032, 8);
    b.bar(x + 0.95, 4.84, s * 0.28, x - 0.25, 5.42, s * 0.42, 0.02, 8);
  }
  for (const e of [-0.75, 0.75]) b.bar(x + e, 4.05, -0.55, x + e, 4.05, 0.55, 0.03, 8);
  b.bar(x + 0.95, 4.84, -0.3, x + 0.95, 4.84, 0.3, 0.035, 8);
  b.col([0.09, 0.09, 0.095]).mat(0.5, 0.3);
  for (const e of [-0.13, 0.13]) {
    b.at(x - 0.25 + e, 5.47, 0).rbox(0.06, 0.05, 1.1, 0.02, 2);
    for (const s of [1, -1]) b.bar(x - 0.25 + e, 5.47, s * 0.55, x - 0.25 + e, 5.32, s * 0.82, 0.018, 6);
  }
}
/** een rijtuig; kop is met neus en cabine */
export function reizigersbak(soort, kop) {
  const b = new GB(),
    L = SOORT[soort].bak,
    p = L / 2,
    ic = soort === 'intercity',
    w = kop ? 1 : 0;
  // ---- de bak zelf: het materiaal tekent hierop, dus de kleur vertelt alleen wat voor bak dit is
  const R = [];
  const eind = kop ? p - NEUS[soort][0][0] : p - 0.28,
    n = 6;
  for (let i = 0; i < n; i++) R.push(ring(-p + 0.28 + ((eind + p - 0.28) * i) / n, 1, 0));
  if (kop) for (const [x, k, dz] of NEUS[soort]) R.push(ring(p - x, k, dz));
  else R.push(ring(eind, 1, 0));
  b.part = 20;
  b.col([p / 20, w, ic ? 1 : 0]).mat(0.3);
  b.at().grid(R, false);
  b.grid(
    R.map(r => r.map(q => [q[0], q[1], -q[2]])),
    true
  );
  // ---- deurbladen: twee per deur, ze gaan iets naar buiten en dan opzij
  for (const d of DEUREN[soort][w])
    for (const s of [1, -1])
      for (const e of [1, -1]) {
        b.part = e > 0 ? 40 : 41;
        b.at().grid(
          [0.004, DEUR].map(k =>
            [
              [0.99, 1.411],
              [1.5, 1.441],
              [2.2, 1.446],
              [2.8, 1.431],
              [3.1, 1.401],
            ].map(([y, z]) => [d + e * k, y, s * z])
          ),
          s * e < 0
        );
      }
  // ---- wat je door een open deur ziet: vloer, plafond, stangen en een bank
  b.part = 1;
  b.col([0.13, 0.14, 0.15]).mat(0.85);
  b.at(kop ? -1.5 : 0, 1.06, 0).box(L - (kop ? 4 : 1), 0.04, 2.7);
  for (const d of DEUREN[soort][w]) {
    b.col([0.8, 0.5, 0.03]).mat(0.35);
    for (const s of [1, -1]) b.at(d + 0.55, 2.1, s * 0.7).cyl(0.018, 0.018, 2.1, 8);
    b.col([0.6, 0.6, 0.58]).mat(0.8);
    for (const e of [1, -1]) b.at(d + e * 0.86, 2.1, 0).box(0.05, 2.1, 2.7);
    b.col([0.02, 0.05, 0.16]).mat(0.95);
    b.at(d, 1.55, 0).rbox(0.44, 0.12, 0.9, 0.04, 2);
  }
  // ---- balg naar de volgende bak
  b.mat(0.95);
  for (const s of kop ? [-1] : [1, -1])
    for (let i = 0; i < 4; i++) {
      b.col(i % 2 ? [0.02, 0.02, 0.022] : [0.045, 0.045, 0.05]);
      b.at(s * (p - 0.25 + i * 0.075), 2.24, 0).rbox(0.075, 2.7 - (i % 2) * 0.1, 2.3 - (i % 2) * 0.1, 0.03, 2);
    }
  b.col([0.05, 0.05, 0.055]).mat(0.8);
  for (const s of kop ? [-1] : [1, -1]) b.at(s * (p - 0.285), 2.2, 0).box(0.02, 3.1, 2.72);
  if (kop) {
    // ---- koppeling, baanruimer, ruitenwissers en een trede
    b.col([0.06, 0.06, 0.065]).mat(0.65, 0.3);
    b.at(p - 0.12, 0.92, 0).rbox(0.55, 0.26, 0.4, 0.05, 2);
    b.col(STAAL).mat(0.4, 0.7);
    b.at(p + 0.17, 0.94, 0).rbox(0.12, 0.34, 0.36, 0.05, 2);
    b.col(ZWART).mat(0.8);
    for (const s of [1, -1]) {
      b.at(p - 0.95, 0.44, s * 0.55, 0, s * 0.3, 0).box(0.06, 0.32, 1.05);
      b.at(p - 1.7, 0.66, s * 1.12).box(1.1, 0.24, 0.08);
    }
    const dz = NEUS[soort].at(-1)[2],
      rx = y => p - (y - 1.25) * dz + 0.03;
    b.col([0.015, 0.015, 0.016]).mat(0.5);
    for (const s of [1, -1]) {
      b.bar(rx(2.05), 2.05, s * 0.32, rx(2.72) - 0.05, 2.72, s * 0.44, 0.014, 6);
      b.bar(rx(2.4) - 0.02, 2.4, s * 0.4, rx(3.05) - 0.06, 3.05, s * 0.46, 0.01, 6);
    }
  }
  apparaten(b, L, kop, ic);
  for (const x of [-SOORT[soort].draai, SOORT[soort].draai]) draaistel(b, x, kop || !ic);
  return b.build();
}
/** waar de vakken met een raam zitten en welke een deur zijn; dezelfde maten als DEUREN hierboven */
const TEKEN = /* glsl */ `varying vec3 vO,vNO,vRM; varying vec4 vI; varying float vP; float gR,gM; vec3 gE;
float rh(vec2 p,vec2 h,float r){ vec2 d=abs(p)-h+r; return length(max(d,vec2(0.)))+min(max(d.x,d.y),0.)-r; }
float deurbij(float x,float kop,float ic){ float a=ic>.5?11.375:6.125; float b=kop>.5?(ic>.5?7.875:2.625):a; return min(abs(x+a),abs(x-b)); }`;
const KLEUR = /* glsl */ `gE=vec3(0.); gR=vRM.x; gM=vRM.y; int pt=int(vP+.5); vec3 o=vO; float az=abs(o.z); vec3 gl=vec3(.014,.019,.024),yel=vec3(.80,.47,.010),blu=vec3(.010,.040,.150),zwa=vec3(.011,.012,.014),wit=vec3(.66,.67,.66); float px=max(length(vec2(length(dFdx(o)),length(dFdy(o)))),.0005);
float nacht=uNight;
if(pt==20){ float hL=vColor.r*20.; float kop=vColor.g, ic=vColor.b; float neus=ic>.5?4.4:2.7; float xn=kop>.5?hL-neus:99.; float dd=deurbij(o.x,kop,ic);
  if(dd<.66&&o.y>1.&&o.y<3.09)discard;
  vec3 c=yel; float laag=ic>.5?1.36:1.16;
  c=mix(c,blu,1.-smoothstep(-px,px,o.y-laag)); c=mix(c,wit,(1.-smoothstep(-px,px,abs(o.y-laag-.035)-.022)));
  /* boven de ramen: de intercity blauw, de stoptrein geel, met een grijs dak */ if(ic>.5)c=mix(c,blu,smoothstep(-px,px,o.y-3.0));
  c=mix(c,vec3(.20,.205,.21),smoothstep(-px,px,o.y-3.33)*(kop>.5?1.-smoothstep(xn+neus*.30-px,xn+neus*.30+px,o.x+(o.y-3.3)*.8):1.));
  /* schuin blauw vlak achter de cabine */ if(kop>.5){ float sv=o.x-(xn-(ic>.5?1.6:1.15))-(o.y-1.)*.55; c=mix(c,blu,(1.-smoothstep(-px,px,abs(sv)-.52))*(1.-smoothstep(-px,px,o.y-3.33))); }
  gR=.30;
  /* naden in de beplating en vuil van onderaf */ float nd=abs(fract(o.x/3.5+.25)-.5)*3.5; c*=1.-.45*(1.-smoothstep(.004,.004+px,nd))*step(o.y,1.95)*step(o.x,xn); c*=1.-.35*(1.-smoothstep(.005,.005+px,abs(o.y-3.33)));
  float vuil=smoothstep(1.7,.75,o.y)*(.35+.65*fbm(vec2(o.x*.9,o.y*2.2)))+smoothstep(3.2,3.7,o.y)*.55*fbm(vec2(o.x*1.4,o.z*2.)); c=mix(c,vec3(.085,.070,.055),clamp(vuil,0.,1.)*.42); gR+=.3*vuil;
  if(o.y<.99){ c=vec3(.040,.041,.043)*(.8+.4*fbm(o.xy*3.)); gR=.7; }
  /* raamband met ruiten; achter het glas de banken en het plafond */ float band=1.-smoothstep(-px,px,rh(vec2(0.,o.y-2.45),vec2(9.,.55),.02)); band*=step(-hL+.55,o.x)*(1.-smoothstep(xn+.02,xn+.02+px,o.x+(o.y-1.9)*.0)); if(kop<.5)band*=step(o.x,hL-.55);
  float bk=1.-smoothstep(-px,px,abs(o.x)-hL+.6); c=mix(c,zwa,band); gR=mix(gR,.16,band);
  float cx=(floor(o.x/1.75)+.5)*1.75; float mag=step(1.5,deurbij(cx,kop,ic))*step(abs(cx),hL-.95)*step(cx,kop>.5?(ic>.5?8.4:4.6):99.); float ra=rh(vec2(o.x-cx,o.y-2.45),vec2(.77,.42),.09);
  if(kop>.5){ float cb=rh(vec2(o.x-(hL-2.62)+(o.y-2.6)*.12,o.y-2.62),vec2(.46,.44),.10); float cz=step(xn-1.2,o.x); ra=cz>.5?cb:ra; mag=max(mag,cz); c=mix(c,zwa,cz*(1.-smoothstep(-px,px,cb-.07))); }
  if(mag>.5&&az>.9){ float g=1.-smoothstep(-px,px,ra); vec3 bn=mix(vec3(.030,.038,.044),vec3(.075,.080,.082),smoothstep(2.5,2.85,o.y)); float bank=step(o.y,2.42+.10*sin(cx*3.))*(1.-smoothstep(.17,.20,abs(fract(o.x/.875+.25)-.5))); bn=mix(bn,vec3(.012,.030,.075),bank); c=mix(c,bn,g); gR=mix(gR,.05,g); gE+=vec3(1.,.80,.52)*(bank>.5?.12:.42+.35*smoothstep(2.4,2.85,o.y))*g*nacht*step(o.x,xn-1.2); c=mix(c,vec3(.10),(1.-smoothstep(.006,.006+px,abs(ra+.012)))*.6); }
  if(kop>.5&&o.x>xn&&vNO.x>.02){
    /* het gezicht: zwart masker met de voorruit, witte koplampen of rode sluitlichten */ float yo=ic>.5?1.98:2.02; float ms=rh(vec2(o.z,o.y-2.74),vec2(1.24,.78),.30); float fr=smoothstep(.10,.16,vNO.x); float m=(1.-smoothstep(-px,px,ms))*fr; c=mix(c,zwa,m); gR=mix(gR,.14,m);
    float rt=rh(vec2(o.z,o.y-2.70),vec2(1.12,.58),.22); float g=(1.-smoothstep(-px,px,rt))*fr; c=mix(c,mix(vec3(.018,.024,.030),vec3(.045,.052,.058),smoothstep(2.3,3.1,o.y)),g); gR=mix(gR,.04,g);
    float bf=(1.-smoothstep(-px,px,rh(vec2(o.z,o.y-1.04),vec2(1.3,.16),.05)))*fr; c=mix(c,vec3(.045),bf); gR=mix(gR,.6,bf);
    float lk=(1.-smoothstep(-px,px,rh(vec2(az-.80,o.y-1.60-(az-.8)*.10),vec2(.27,.105),.07)))*fr; c=mix(c,vec3(.02),lk); gR=mix(gR,.10,lk);
    float kl=(1.-smoothstep(-px*.7,px*.7,length(vec2(az-.70,o.y-1.59))-.068))*fr; float k2=(1.-smoothstep(-px*.7,px*.7,length(vec2(az-.90,o.y-1.61))-.055))*fr; float voor=step(0.,vI.z);
    c=mix(c,vec3(.55),kl*.9); c=mix(c,vec3(.30,.02,.015),k2); gE+=kl*voor*vec3(1.,.96,.88)*(1.6+nacht*7.); gE+=k2*(1.-voor)*vec3(1.,.03,.015)*(1.2+nacht*2.);
    float bv=(1.-smoothstep(-px,px,rh(vec2(o.z,o.y-3.40),vec2(.13,.035),.03)))*fr; c=mix(c,vec3(.6),bv); gE+=bv*voor*vec3(1.,.96,.88)*(1.6+nacht*6.); }
  if(!gl_FrontFacing){ c=vec3(.50,.50,.48); gR=.8; gE=vec3(.10,.095,.085); }
  diffuseColor.rgb=c; }
else if(pt==40||pt==41){ float ic=0.; float cx=(floor(o.x/1.75)+.5)*1.75; float d=abs(o.x-cx); vec3 c=blu*1.15; c=mix(c,wit,1.-smoothstep(-px,px,abs(o.y-1.195)-.022)); float g=1.-smoothstep(-px,px,rh(vec2(d-.345,o.y-2.36),vec2(.205,.52),.08)); c=mix(c,zwa,1.-smoothstep(.02,.02+px,rh(vec2(d-.345,o.y-2.36),vec2(.205,.52),.08)-.012)); c=mix(c,vec3(.034,.042,.048),g); gR=mix(.30,.05,g); gE+=vec3(1.,.80,.52)*.4*g*nacht; c=mix(c,vec3(.012),1.-smoothstep(.012,.012+px,min(d,.66-d))); c=mix(c,vec3(.80,.47,.010),(1.-smoothstep(-px,px,rh(vec2(d-.06,o.y-1.95),vec2(.018,.16),.015)))); if(!gl_FrontFacing)c=mix(vec3(.42),c,g); diffuseColor.rgb=c; }
else { diffuseColor.rgb=vColor.rgb*(.80+.36*fbm(o.xy*2.3+o.z)); }`;
let stof = null;
export const bakStof = () =>
  (stof ||= patch(new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }), {
    key: 'treinbak',
    refl: G.q?.simpel ? undefined : '1.',
    snow: '.6',
    envK: '(gR<.2?1.:.6)',
    vHead:
      'attribute vec3 aRM; attribute float aP; attribute vec4 iO; varying vec3 vO,vNO,vRM; varying vec4 vI; varying float vP;',
    vNormal: 'vNO=normal;',
    /* iO: hoe ver de deuren aan +z en aan -z open zijn, en of deze kop voorop (1) of achteraan (-1) rijdt */ vBegin:
      'vO=position;vRM=aRM;vP=aP;vI=iO; { int dp=int(aP+.5); if(dp==40||dp==41){ float op=position.z>0.?iO.x:iO.y; transformed.z+=sign(position.z)*(.010+.075*smoothstep(0.,.25,op)); transformed.x+=(dp==40?1.:-1.)*smoothstep(.12,1.,op)*.64; } }',
    fHead: TEKEN,
    fColor: KLEUR,
    fRough: 'roughnessFactor=clamp(mix(gR,gR*.55,uWet),.03,1.);',
    fEmis: 'metalnessFactor=gM; totalEmissiveRadiance+=gE+diffuseColor.rgb*lampLight(vW,.6);',
  }));
