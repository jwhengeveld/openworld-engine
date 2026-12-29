// De wereld: grond, water en panden uit de BGT en de 3D Basisvoorziening. Dichtbij in tegels van 250 m die onderweg worden geladen, verderop een lichte stad die altijd staat.
import { STAD, stadsbestand, heeftLaag } from '../kern/stad.js'; import * as T from 'three'; import { G, U, GEB, TX0, TY0, TNX, TNY, inVak, TEGEL, pak, texture, textureArray, patch, zetBasis, TG, tk, GAT, tegelOp, terrain, dichtBrug, kaartKlas, addSeg, wegSeg, grofT, uitpakUrl, taak } from '../kern/core.js'; import { gLay, gSc, tegelUit, verUit, uitpak, vlak16, rij } from './tegel.js'; import { cel, verdeel } from './gevel.js'; import { verPerTegel } from '../beeld/afstand.js';
const LAY = ['asphalt', 'klinker', 'tegel', 'plein', 'bodem', 'grind', 'ballast', 'gras', 'beton', 'baksteen', 'damwand', 'hout', 'dakpan', 'bitumen'];
/** seintje bij het laden en opruimen van een tegel */ export const opTegel = [], afTegel = [];
import { GRONDGAT, PANDGAT } from '../kern/stad.js';
export const BITS = /* glsl */`vec2 s16(uint a){ return vec2(float(int(a<<16u)>>16),float(int(a)>>16)); } vec2 u16(uint a){ return vec2(float(a&65535u),float(a>>16u)); } vec4 s8(uint a){ return vec4(float(int(a<<24u)>>24),float(int(a<<16u)>>24),float(int(a<<8u)>>24),float(int(a)>>24)); } vec4 u8(uint a){ return vec4(float(a&255u),float((a>>8u)&255u),float((a>>16u)&255u),float(a>>24u)); } `;
const TB = /* glsl */`uniform sampler2DArray tA; uniform sampler2DArray tN; vec3 gN; float gR;
void lay(float l,vec2 uv,out vec3 a,out vec3 n,out float r){float lb=uIso*.9+uTop*.9; a=texture(tA,vec3(uv,l),lb).rgb;vec3 q=texture(tN,vec3(uv,l),lb).rgb;n=vec3(q.xy*2.-1.,0.);n.z=sqrt(max(.05,1.-dot(n.xy,n.xy)));r=q.z;} `;
let scene, groundMat, bldMat, verMat, masker, basis; const bestaat = new Set();
/** geometrie uit een blok van 32-bits woorden: 'position' en 'normal' zijn verpakte getallen, de shader pakt ze uit */
const woorden = (v, ix, delen) => { const g = new T.BufferGeometry(), b = new T.InterleavedBuffer(v instanceof Uint32Array ? v : new Uint32Array(v), delen.reduce((a, d) => a + d[1], 0)); let o = 0; for (const [n, k] of delen) { const a = new T.InterleavedBufferAttribute(b, k, o); g.setAttribute(n, a); if (n === 'position') g.setAttribute('aP', a); if (n === 'normal') g.setAttribute('aN', a); o += k; } g.setIndex(new T.BufferAttribute(ix, 1)); return g; };

const nevelTex = (r, g, b, a = 255, linear = false) => { const t = new T.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.colorSpace = linear ? T.NoColorSpace : T.SRGBColorSpace; t.minFilter = t.magFilter = T.LinearFilter; /* met het standaardfilter maakt WebGPU er een sampler van die niet bij de shader past: geen grond */ t.needsUpdate = true; return t; };
const optTex = (url, opts, fb) => texture(url, opts).catch(() => fb()); /** de vier kleurkaarten per buurt: alleen als de stad ze heeft (stad.json, lagen: 'kleurkaarten') */ const kleurTex = (n, opts, fb) => heeftLaag('kleurkaarten') ? optTex(stadsbestand(n), opts, fb) : fb();
export async function buildWorld(sc) {
  scene = sc; const sz = G.mobile ? 512 : 1024;
  const [tA, tN, ortho, gevel, gevelMat, straat, straatMat, B] = await Promise.all([
    textureArray(LAY, sz),
    textureArray(LAY.map(l => l + '_n'), sz, true),
    optTex(stadsbestand('ortho.jpg'), { clamp: true, max: G.mobile ? 2048 : 4096 }, () => nevelTex(98, 114, 82, 255, false)),
    kleurTex('gevelkleur.png', { clamp: true }, () => nevelTex(0, 0, 0, 0, false)),
    kleurTex('gevelmat.png', { clamp: true, linear: true }, () => nevelTex(0, 0, 0, 0, true)),
    kleurTex('straatkleur.png', { clamp: true }, () => nevelTex(0, 0, 0, 0, false)),
    kleurTex('straatmat.png', { clamp: true, linear: true }, () => nevelTex(0, 0, 0, 0, true)),
    pak('basis'),
  ]);
  basis = B; zetBasis(B.ruw('kaart'), B.getallen('hoogte', GEB.w * GEB.h / 100), B.h.venster ? B.getallen('rand', GEB.w * GEB.h / 625) : null); if (B.h.venster && B.h.venster.some((v, i) => v !== [GEB.x, GEB.z, GEB.w, GEB.h][i])) throw Error('venster van de gegevens past niet bij staat.js'); for (const [x, y] of B.h.tegels) bestaat.add(tk(x, y)); masker = new T.DataTexture(new Uint8Array(TNX * TNY), TNX, TNY, T.RedFormat); masker.unpackAlignment = 1; masker.needsUpdate = true;
  U.uOrtho.value = ortho; const uni = { tA: { value: tA }, tN: { value: tN }, uOrtho: U.uOrtho, uGevel: { value: gevel }, uGevelMat: { value: gevelMat }, uStraat: { value: straat }, uStraatMat: { value: straatMat }, uMask: { value: masker } }; materialen(uni); verreGrond(uni); await water(); return { uni, basis: B };
}
/** gaten uit de lijst als regel voor de shader */ const gf = v => { const s = String(v); return s.includes('.') ? s : s + '.'; }, gatCode = L => !L.length ? ';' : `if(${L.map(g => `(vW.x>${gf(g[0])}&&vW.x<${gf(g[1])}&&vW.z>${gf(g[2])}&&vW.z<${gf(g[3])}${g[4] === undefined ? '' : `&&vW.y<${gf(g[4])}`})`).join('||')})discard;`;
// ---- telefoonstand: dezelfde maten en kleuren, met een plaatje per beeldpunt in plaats van een stuk of zes en zonder de kleine slijtage
const PLAAT = 'uniform sampler2DArray tA; float gR; ';
const grondEenvoudig = () => ({ refl: 'gPud', snow: '.6', fNormal: '', fEnd: '',
  fHead: `flat in vec4 vC; flat in vec3 vAng; varying vec3 vGN; uniform sampler2D uOrtho; uniform sampler2D uStraat; ${PLAAT} float gPud;`,
  fColor: /* glsl */`{ int c=int(vC.a+.5); if(c>=64)c-=64; else ${gatCode(GRONDGAT)} vec2 p=vW.xz; if(abs(vGN.y)<.5){ p=vec2(dot(vW.xz,vec2(-vGN.z,vGN.x)),vW.y); }
 vec3 tint=pow(vC.rgb,vec3(2.2)); vec2 ouv=${inVak('vW.xz')}; float ca=cos(vAng.x),sa=sin(vAng.x); vec2 q=mat2(ca,sa,-sa,ca)*vec2(p.x,-p.y); float vlek=vn(vW.xz*.23), L=lum(tint), veg=0.; vec3 a;
 if(c==13){ vec3 og=textureLod(uOrtho,ouv,1.).rgb; veg=smoothstep(.0,.008,og.g-max(og.r,og.b)*.98+(.5-vlek)*.05); } else if(c==10||c==23||c==8||c==0||c==11||c==12)veg=1.;
 if(veg>.5){ a=texture(tA,vec3(p/2.6,7.)).rgb; a=a*(.62+a.g*2.)*mix(vec3(.62,.72,.40),vec3(.82,.82,.46),vlek)*(c==11||c==12?.7:1.); }
 else { float lyr=c==13?5.:c==24||c==27||c==29?8.:c==25||c==30?11.:c==26?0.:c==28?9.:c==31?13.:vAng.y, sc=c==13?1.8:c>23?2.2:vAng.z; a=texture(tA,vec3((c==1||c==3||c==6||c==15?p:q)/sc,lyr)).rgb/.23; vec4 sv=texture2D(uStraat,ouv); vec3 t=tint;
  if(c==13)t=vec3(.21,.19,.16); else if(c>23)t=tint*.78;
  else { t=mix(t,vec3(L)*vec3(1.10,1.,.88),smoothstep(.98,1.25,t.b/max(t.r,.004))); t*=max(1.,.12/max(L,.004)); L=lum(t);
   if(c==1)t=mix(clamp(mix(vec3(L),t,.20)*.46,vec3(.048),vec3(.116)),clamp(sv.rgb*.5,vec3(.046),vec3(.132)),sv.a*.62);
   else if(c==2)t=mix(mix(t*.68,vec3(.185,.170,.152),.42),clamp(sv.rgb*.68,vec3(.062),vec3(.270)),sv.a*.76);
   else if(c==7)t=mix(t*.58,vec3(.132,.118,.105),.48);
   else if(c==3||c==4)t=mix(t,vec3(.142,.050,.043),.78);
   else if(c==5||c==9||c==20)t=mix(mix(clamp(t*.70,vec3(.112),vec3(.225)),vec3(.192,.184,.170),.42),clamp(sv.rgb*.70,vec3(.110),vec3(.255)),sv.a*.32);
   else if(c==14)t=mix(vec3(clamp(L*.68,.122,.198)),vec3(.172,.174,.178),.60);
   else if(c==22)t=mix(t,vec3(.19,.060,.044),.44);
   t=clamp(t,.03,.40); }
  a*=t; if(abs(vGN.y)<.78&&(c==1||c==2||c==5||c==14))a=vec3(.30,.29,.27); }
 a*=.88+.24*vlek; if(uAut>.01&&vGN.y>.9)a=mix(a,vec3(.34,.16,.035),uAut*step(.86-.2*veg,h21(floor(vW.xz*7.)))*smoothstep(.3,.7,vlek)*.8);
 gPud=uWet>.25&&veg<.5?smoothstep(.62,.74,vn(vW.xz*.31+4.))*uWet*step(.9,vGN.y):0.; a*=mix(1.,.6,uWet*(1.-veg*.6)); a=mix(a,a*.45,gPud); gR=mix(.9,.05,gPud); diffuseColor.rgb=a; }`,
  fRough: 'roughnessFactor=gR;', fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,1.);' });
const pandEenvoudig = () => ({ refl: 'gGl', fEnd: '', fHead: `varying vec4 vU; flat in vec4 vS; flat in float vK; flat in float vY; varying vec3 vGN; uniform sampler2D uGevel; uniform sampler2D uGevelMat; ${PLAAT} vec3 gEm; float gGl; ${STIJL}${VER}`,
  fColor: gatCode(PANDGAT) + /* glsl */` gEm=vec3(0.); gGl=0.; gR=.85; ver(diffuseColor.rgb);
 if(vK<.5){ float u=vU.x/100.,v=vU.y/100.-1.,W=vU.z/100.,fl=vS.y,side=mod(fl,4.); int s=int(vS.x+.5); if(gGl<.5)diffuseColor.rgb*=mix(1.,lum(texture(tA,vec3(vec2(u,-v)/vec2(1.76,.96),Swall<9.5?9.:8.)).rgb)/.2,.75);
  // voordeuren van rijtjeshuizen, op dezelfde plek als in het volle beeld
  if(s<=3&&side>.5&&side<1.5&&W>3.2&&v<2.5&&v>0.&&mod(floor(fl/8.),2.)<.5&&mod(floor(fl/16.),2.)<.5){ float hs=h11(vS.z*2.31+.7),nH=W>8.2?max(1.,floor(W/5.4+.35)):1.,hw=W/nH,hi=min(nH-1.,floor(u/hw)),lu=u-hi*hw,dx=mod(hi+step(.5,hs),2.)<.5?.48:hw-1.5; float dl=lu-dx; if(dl>-.09&&dl<1.11){ float d=h11(vS.z+hi*7.); diffuseColor.rgb=dl<0.||dl>1.02||v>2.06?vec3(.5,.49,.46):d<.3?vec3(.05,.12,.08):d<.55?vec3(.06,.09,.17):d<.8?vec3(.17,.08,.04):vec3(.42,.41,.38); gGl=v>2.14&&dl>0.&&dl<1.02||v>1.3&&v<1.85&&abs(dl-.51)<.18?.8:0.; diffuseColor.rgb*=1.-.8*gGl; } } }
 else diffuseColor.rgb*=.75+.25*lum(texture(tA,vec3(vU.xy/vec2(120.,-136.),vK>1.5?12.:13.)).rgb)/.2;`,
  fRough: 'roughnessFactor=gR;', fNormal: 'normal=normalize((viewMatrix*vec4(normalize(vGN)*(dot(vGN,cameraPosition-vW)<0.?-1.:1.),0.)).xyz);', fEmis: 'totalEmissiveRadiance+=gEm+diffuseColor.rgb*lampLight(vW+vGN*2.5,.3);' });
function materialen(uni) {
  groundMat = G.groundMat = patch(new T.MeshStandardMaterial({ roughness: 1, metalness: 0 }), { key: 'ground', simpel: grondEenvoudig(), snow: 'gSn', envK: 'mix(.30,1.,uWet)', refl: 'smoothstep(.34,.16,gR)*step(.5,vGN.y)', uniforms: uni,
    vHead: BITS + 'attribute uvec2 aP; attribute uvec2 aN; flat out vec4 vC; flat out vec3 vAng; varying vec3 vGN;', vBegin: 'vec2 q0=s16(aP.x),q1=s16(aP.y); vec4 q2=s8(aN.x); transformed=vec3(q0.x,q1.x,-q0.y)*.01; objectNormal=normalize(vec3(q2.x,q2.z,-q2.y)); vec4 q3=u8(aN.y); vC=vec4(q3.rgb/255.,q3.a); vAng=vec3(float(aN.x>>24u)*3.14159265/127.,float((aP.y>>16u)&255u),float(aP.y>>24u)/20.); vGN=objectNormal;',
    fHead: `flat in vec4 vC; flat in vec3 vAng; varying vec3 vGN; uniform sampler2D uOrtho; uniform sampler2D uStraat; uniform sampler2D uStraatMat; ${TB} float gPud,gSn;`,
    fColor: /* glsl */`{ int c=int(vC.a+.5); if(c>=64)c-=64; else ${gatCode(GRONDGAT)} float lyr=vAng.y,sc=vAng.z; vec2 p=vW.xz; if(abs(vGN.y)<.5){ p=vec2(dot(vW.xz,vec2(-vGN.z,vGN.x)),vW.y); }
 vec3 tint=pow(vC.rgb,vec3(2.2)); vec2 ouv=${inVak('vW.xz')}; vec3 og=texture2D(uOrtho,ouv+(h22(floor(vW.xz*3.))-.5)*.0002,3.).rgb; float dist=length(vW-uCam)+uIso*22.; gPud=0.;
 float ca=cos(vAng.x),sa=sin(vAng.x); vec2 q=mat2(ca,sa,-sa,ca)*vec2(p.x,-p.y); vec3 a,n; float r; float veg=0.; gSn=1.;
 if(c==13){ // erf: tuinen, groen of tegels volgens de luchtfoto
   float pc=h21(floor(vW.xz/7.)); float gr=og.g-max(og.r,og.b)*.98+(.5-fbm(vW.xz*.55))*.05; veg=smoothstep(.0,.008,gr); vec3 a2,n2; float r2; lay(pc<.5?2.:5.,q/1.8,a,n,r); vec2 stp=abs(fract(q/vec2(1.,.8))-.5); lay(7.,p/2.6,a2,n2,r2); tint=pc<.35?vec3(.24,.23,.21):pc<.6?vec3(.17,.085,.06):pc<.8?vec3(.30,.27,.21):vec3(.11,.11,.115); if(veg>.5&&pc>.7&&stp.x<.3&&stp.y<.34&&abs(fract(q.y/9.)-.5)<.06)veg=0.; a2*=mix(1.,.80+.2*step(.5,fract(vW.x*.9)),.6); a=mix(a/.23*tint,a2*vec3(.62,.72,.42),veg); n=normalize(mix(n,n2,veg)); r=mix(r,r2,veg); }
 else if(c==10||c==23||c==8||c==0){ lay(c==8?1.:7.,p/2.6,a,n,r); vec3 a2,n2; float r2; lay(7.,p.yx/11.3,a2,n2,r2); float big=fbm(vW.xz*.045); vec3 g=a*(.55+a2.g*2.1); g*=mix(vec3(.62,.70,.40),vec3(.80,.80,.45),smoothstep(.35,.75,big)); vec3 on=tint/max(lum(tint),.02); g*=mix(vec3(1.),clamp(on,vec3(.75),vec3(1.25)),.45); a=c==8?mix(a/.23*tint,g,.5):g; veg=1.; float mud=smoothstep(.70,.80,fbm(vW.xz*.21+9.)); vec3 s,sn; float sr; lay(4.,p/2.,s,sn,sr); a=mix(a,s*.55,mud*.55);
   // pollen, klaver, dorre plekken en madeliefjes: van dichtbij geen egaal tapijt
   float nabij=smoothstep(75.,14.,dist), pol=vn(vW.xz*1.7)*.62+vn(vW.xz*4.9)*.38; a*=mix(1.,.56+.9*pol,nabij*.85);
   float klaver=smoothstep(.62,.72,fbm(vW.xz*.34+17.)); a=mix(a,a*vec3(.62,.90,.72),klaver*.8);
   float dor=smoothstep(.62,.80,fbm(vW.xz*.13+41.))*(1.-uSpr*.7); a=mix(a,vec3(lum(a))*vec3(1.55,1.30,.62),dor*.55);
   n.xy+=(vec2(vn(vW.xz*3.3),vn(vW.xz*3.3+19.))-.5)*.9*nabij;
   float bl=smoothstep(22.,7.,dist)*(1.-uAut)*(1.-uSnow); if(bl>.01){ vec2 bc=floor(vW.xz*6.), bf=fract(vW.xz*6.)-.5-(h22(bc)-.5)*.6; float bh=h21(bc+3.), veld=smoothstep(.55,.72,vn(vW.xz*.23+5.)); float stip=smoothstep(.17,.11,length(bf))*step(1.-.16*veld,bh); a=mix(a,h21(bc+8.)>.78?vec3(.55,.40,.012):vec3(.52,.53,.47),stip*bl*(1.-mud)); } }
 else if(c==11||c==12){ lay(4.,p/2.,a,n,r); vec3 a2,n2; float r2; lay(7.,p/2.6,a2,n2,r2); float m=smoothstep(.42,.62,fbm(vW.xz*.35)); a=mix(a*.62,a2*vec3(.45,.55,.30),m); n=normalize(mix(n,n2,m)); veg=1.; }
 else if(c==26){ lay(0.,p/3.,a,n,r); float wear=smoothstep(.30,.62,vn(vW.xz*7.)*.6+vn(vW.xz*23.)*.4); a=mix(tint*.22,tint*.86,wear*.75+.25); r=.6; n.xy*=.4; }
 else if(c==24){ lay(8.,vec2(p.x+p.y,vW.y)/2.,a,n,r); a=a/.23*tint*.82; float j=dot(vW.xz,vec2(.7071)); a*=1.-.35*smoothstep(.03,.0,abs(fract(j)-.5)*1.); }
 else if(c==25){ lay(11.,vec2(p.x,p.y)/1.2,a,n,r); a=a/.23*tint*.6; a*=mix(vec3(.45,.6,.35),vec3(1.),smoothstep(-.6,.5,vW.y-.2)); }
 else if(c==27){ lay(8.,p/2.4,a,n,r); a=a/.23*tint*.85; a*=.72+.4*fbm(vec2(p.x*.8,p.y*.25)); }
 else if(c==28){ lay(9.,p/1.5,a,n,r); a=mix(a,a/.17*tint,.62)*.86; a*=.78+.36*fbm(vec2(p.x*.7,p.y*.3)); }
 else if(c==29){ n=vec3(0.,0.,1.); r=.40+.2*fbm(p*3.); a=tint*(.90+.12*vn(p*1.7)); a*=.84+.22*fbm(vec2(p.x*3.1,p.y*.22)); float nd=abs(fract(p.x/1.25)-.5)*1.25; if(abs(vGN.y)<.5)a*=1.-.35*smoothstep(.012,.0,nd); float dw=step(1.3,tint.r/max(tint.b,.002)); if(dw>.5&&abs(vGN.y)<.5){ float dwW=fract(p.x/1.2)*4.,dwH=clamp(dwW,0.,1.)-clamp(dwW-2.,0.,1.),dwS=step(dwW,1.)-step(2.,dwW)*step(dwW,3.); n=normalize(vec3(dwS*.95,0.,1.)); a*=mix(.62,1.05,dwH); a=mix(a,vec3(.16,.075,.035),.55*smoothstep(.45,.72,fbm(vec2(p.x*1.6,p.y*.5)))); a*=mix(vec3(.45,.55,.35),vec3(1.),smoothstep(-.3,.9,vW.y)); r=.72; } }
 else if(c==30){ float pl=p.x/.145,pf=fract(pl); lay(11.,vec2(p.y,p.x)/1.2,a,n,r); a=a/.23*tint*.72; a*=.82+.36*h21(vec2(floor(pl),7.)); a*=1.-.7*smoothstep(.055,.0,min(pf,1.-pf)); }
 else if(c==31){ lay(13.,p/2.2,a,n,r); a=a/max(lum(a),.02)*mix(vec3(lum(tint)),tint,.55)*(.55+lum(a)*1.6)*.62; a*=.82+.3*fbm(vW.xz*.3); }
 else { lay(lyr,(c==1||c==3||c==6||c==15?p:q)/sc,a,n,r); // verharding: per straat aangestuurd door Street View-kleur (uStraat) en -materiaal (uStraatMat)
   vec4 sv=texture2D(uStraat,ouv); vec4 sm=texture2D(uStraatMat,ouv); float L=lum(tint); vec3 t=tint;
   { float bl=smoothstep(.98,1.25,t.b/max(t.r,.004)); t=mix(t,vec3(L)*vec3(1.10,1.,.88),bl); t*=max(1.,.12/max(L,.004)); L=lum(t); }
   if((c==1||c==2||c==7)&&sm.a>.35){ // respecteer BGT asfalt/klinker; wissel alleen bij overtuigende Street View-meting
     vec3 ka,kn; float kr; vec3 aa,an; float ar;
     if(c==1){ float klW=smoothstep(.68,.88,sm.r)*smoothstep(.45,.75,sm.a); if(klW>.02){ lay(1.,q/1.6,ka,kn,kr); a=mix(a,ka,klW); n=normalize(mix(n,kn,klW)); r=mix(r,kr,klW); } }
     else if(c==2){ float asW=smoothstep(.16,.04,sm.r)*smoothstep(.55,.85,sm.a); if(asW>.02){ lay(0.,p/3.0,aa,an,ar); a=mix(a,aa,asW); n=normalize(mix(n,an,asW)); r=mix(r,ar,asW); } }
   }
   if(c==1){ // rijbaan: realistisch Nederlands ZOAB/DAB asfalt (minder flets/lichtgrijs)
     vec3 base=mix(vec3(L),t,.20)*vec3(1.00,.995,.98)*.46;
     base=clamp(base,vec3(.048),vec3(.116));
     float kRed=smoothstep(.72,.94,sm.r)*sm.a;
     vec3 svCol=clamp(sv.rgb*mix(.46,.54,sm.g),vec3(.046),vec3(.132));
     t=mix(base,svCol,sv.a*.62);
     t=mix(t,mix(t,vec3(.165,.082,.066),.42),kRed*.45);
     r=mix(r,clamp(r+mix(-.08,.12,sm.g),.48,.95),sm.a*.40);
   } else if(c==2){ // woonerf-/straatklinkers: volg echte Street View-tint (zandbeige, grijs of rood)
     vec3 base=mix(t*.68,vec3(.185,.170,.152),.42);
     vec3 svCol=clamp(sv.rgb*mix(.62,.74,sm.g),vec3(.062),vec3(.270));
     t=mix(base,svCol,sv.a*.76);
     float kRed=smoothstep(.74,.94,sm.r)*sm.a*step(sv.g*1.10,sv.r);
     t=mix(t,mix(t,vec3(.195,.098,.076),.34),kRed*.35);
     r=mix(r,clamp(r+mix(-.08,.12,sm.g),.50,.96),sm.a*.36);
   } else if(c==7){ // parkeervakken: subtiel donkerder contrast tegen rijbaan en stoep
     vec3 base=mix(t*.58,vec3(.132,.118,.105),.48);
     t=mix(base,clamp(sv.rgb*.54,vec3(.058),vec3(.155)),sv.a*.46);
   } else if(c==3||c==4){ // fietspad: verweerd Nederlands terracotta-roodbruin (minder zalmkleurig)
     t=mix(t,vec3(.142,.050,.043),.78);
   } else if(c==5||c==9||c==20){ // stoep, oprit, perron: helderheid t.o.v. rijbaan per straat (sm.b)
     float swLift=mix(.86,1.14,sm.b);
     vec3 base=mix(clamp(t*.70,vec3(.112),vec3(.225)),vec3(.192,.184,.170),.42)*mix(1.,swLift,sm.a*.50);
     t=mix(base,clamp(sv.rgb*.70*swLift,vec3(.110),vec3(.255)),sv.a*.32);
   } else if(c==14){ // pleinen (Raadstede/Stadsplein): neutraal koel granietgrijs met multi-tone plaatritme
     vec3 base=mix(vec3(clamp(L*.68,.122,.198)),vec3(.172,.174,.178),.60);
     t=mix(base,clamp(sv.rgb*.68,vec3(.115),vec3(.215)),sv.a*.32);
   } else if(c==22){
     t=mix(t,vec3(.19,.060,.044),.44);
   }
   t=mix(vec3(lum(t)),t,1.06);
   a=(a/.23)*clamp(t,.03,.40);
${(STAD.regenboog || []).map(([x, z, h, b, l]) => { const f = v => v.toFixed(4), bi = `mod(bi_*.5,6.)`; return `
   // regenboogzebrapad: midden (x, z), looprichting h, halve breedte b, halve lengte l
   if((c==1||c==3||c==4||c==26)&&abs(vW.x-(${f(x)}))<18.&&abs(vW.z-(${f(z)}))<18.){
     vec2 rbD=vW.xz-vec2(${f(x)},${f(z)}); float rbU=dot(rbD,vec2(${f(Math.cos(h))},${f(Math.sin(h))})); float rbV=dot(rbD,vec2(${f(-Math.sin(h))},${f(Math.cos(h))}));
     if(abs(rbU)<${f(b)}&&abs(rbV)<${f(l)}){
       float stp=mod(rbV+${f(l)},1.0); float bi_=floor(rbV+${f(l)}); float wear=smoothstep(.26,.64,vn(vW.xz*6.5)*.6+vn(vW.xz*21.)*.4);
       vec3 rc0=mod(bi_,2.)<.5?vec3(.78,.78,.77):(${bi}<1.?vec3(.58,.025,.02):${bi}<2.?vec3(.72,.16,.01):${bi}<3.?vec3(.70,.48,.015):${bi}<4.?vec3(.02,.24,.045):${bi}<5.?vec3(.018,.11,.46):vec3(.16,.035,.28));
       float edgeM=step(.06,stp)*step(stp,.94)*smoothstep(${f(b)},${f(b - .13)},abs(rbU));
       a=mix(a,rc0*(.68+.32*wear),edgeM*(.64+.20*wear)); r=mix(r,.58,edgeM*.6);
     }
   }`; }).join('')}
   if(abs(vGN.y)<.78&&(c==1||c==2||c==5||c==14)){ // scherpe lichte betonnen trottoirband langs de weg
     a=mix(a,vec3(.34,.33,.31)*(a/.23>.0?clamp(lum(a)/.20,.82,1.15):1.),.85); r=.72;
   }
   float st=fbm(vW.xz*.10); a*=.88+.24*st;
   if(c==1||c==3||c==6){ float patchy=step(.68,vn(floor(q*vec2(.11,.33))+.5)); a*=1.-.10*patchy; a*=.94+.12*vn(q*vec2(.05,1.1)); }
   if(c==1){ // rijbaan: teernaden, reparaties, olie, putdeksels en slijtsporen
    float ps=dist*uPx.y*.62; float cr=abs(vn(p*.55+vec2(fbm(p*.7)*3.))-.5); float cm=smoothstep(.62,.82,fbm(p*.035+3.))*smoothstep(.045,.010,ps); cr=smoothstep(.013+ps*.4,.003,cr); a=mix(a,vec3(.028),cr*cm*.65); r=mix(r,.38,cr*cm);
    vec2 pi=floor(q/vec2(9.,5.)),pf=fract(q/vec2(9.,5.)); if(h21(pi)>.82){ vec2 d=abs(pf-.5)*vec2(9.,5.)-vec2(1.+2.2*h21(pi+3.),.5+1.2*h21(pi+5.)); float e=max(d.x,d.y); a*=mix(1.,mix(.86,.95,h21(pi+8.)),smoothstep(ps,-ps,e)); a=mix(a,vec3(.024),smoothstep(.035+ps,.012,abs(e))*smoothstep(.10,.02,ps)*.32); }
    float oil=smoothstep(.82,.94,vn(p*.8+40.))*smoothstep(.4,.7,vn(p*4.)); a*=1.-.38*oil; r=mix(r,.44,oil*.6);
    // korrel van dichtbij (lichte en donkere steentjes), vlekken en ingereden banen
    float korrel=smoothstep(10.,3.,dist); vec2 kc=floor(vW.xz*48.); float kh=h21(kc); a*=1.+korrel*(step(.92,kh)*.55-step(kh,.09)*.34); r=mix(r,.36,step(.965,kh)*korrel);
    float vlek=fbm(vW.xz*.42+71.); a*=1.-.17*smoothstep(.54,.72,vlek)+.12*smoothstep(.46,.28,vlek); float baan=vn(vec2(q.x*.035,q.y*1.05)); a*=.90+.20*baan; r=mix(r,r*.86,smoothstep(.55,.85,baan)); }
   if(c==1||c==2||c==5||c==6){ float gs=c==1?17.:11.; vec2 mi=floor(p/gs),mp=(fract(p/gs)-.5)*gs+(h22(mi)-.5)*gs*.5; float md=c==1?length(mp):max(abs(mp.x),abs(mp.y))*1.12,mr=c==1?.33:.26; if(h21(mi+9.)>.45&&md<mr){ float ring=smoothstep(.02,.0,abs(md-mr*.84)); vec2 g=abs(fract(mp*9.)-.5); float dm=step(.28,g.x+g.y*.6); a=mix(vec3(.055,.052,.05),vec3(.11,.105,.10),dm)*(1.-.7*ring); r=.42; n=normalize(vec3((fract(mp*9.)-.5)*(1.-dm)*.7,1.)); if(md>mr*.95)a*=.3; } }
   if(c==5||c==2||c==7||c==14){ float moss=smoothstep(.65,.84,fbm(vW.xz*.7+5.))*(c==14?.20:.55); a=mix(a,a*vec3(.68,.84,.44),moss*(1.-clamp(lum(a)*2.0,0.,1.))); float gum=smoothstep(.988,.996,vn(vW.xz*5.3)); a*=1.-.25*gum;
    // ingelopen vuil en ingewaaid zand, en steen voor steen een eigen kleur
    a*=1.-.24*smoothstep(.54,.76,fbm(vW.xz*.45+13.)); a=mix(a,vec3(lum(a)*1.2)*vec3(1.16,1.0,.74),.5*smoothstep(.60,.80,fbm(vW.xz*.8+29.))); if(c!=14)a*=.88+.24*h21(floor(q/vec2(.21,.105))+31.)*smoothstep(40.,12.,dist)+.12*(1.-smoothstep(40.,12.,dist)); }
   if((c==1||c==2)&&abs(vGN.y)>.9){ // witte drempelmarkering (pianostrepen) op woon- en wijkstraten
    vec2 dc=floor(q/vec2(26.,12.)); float dh=h21(dc+19.3);
    if(dh>.86){ vec2 dp=fract(q/vec2(26.,12.))*vec2(26.,12.)-vec2(13.,6.); float strip=smoothstep(.03,.0,abs(dp.x)-.38)*smoothstep(.02,.0,abs(fract(dp.y/.52)-.5)*.52-.12)*smoothstep(2.4,1.9,abs(dp.y))*smoothstep(75.,18.,dist); float sl=smoothstep(.25,.65,vn(vW.xz*11.)*.6+vn(vW.xz*31.)*.4); a=mix(a,vec3(.56,.55,.52),strip*(.58+.32*sl)); r=mix(r,.55,strip*.6); } }
   // half waterpas: plassen in de laagtes
   // voegen en kuiltjes lopen het eerst vol, met een rafelige rand
   gPud=smoothstep(.56,.70,fbm(vW.xz*.23+4.)+min(length(n.xy),.6)*.11+(vn(vW.xz*6.)-.5)*.035)*smoothstep(.25,.9,uWet)*step(.9,vGN.y);
 }
 if(uAut>.01){ vec2 lp=vW.xz*10.,ic=floor(lp),fc=fract(lp)-.5; float h=h21(ic),dn=uAut*smoothstep(.34,.74,fbm(vW.xz*.16+3.))*(veg>.5?.62:c==1||c==3?.16:.36)*step(.9,vGN.y); float an=h*50.; fc-=(h22(ic)-.5)*.4; fc=mat2(cos(an),sin(an),-sin(an),cos(an))*fc; vec3 lc=mix(vec3(.42,.20,.035),vec3(.24,.10,.035),h22(ic+7.).x); float nr=smoothstep(26.,9.,dist); float lf=step(h,dn)*smoothstep(1.,.75,length(fc*vec2(2.6,4.6))); a=mix(a,lc*(.7+.6*h22(ic).y),mix(dn*.55,lf,nr)); if(veg>.5)a*=vec3(1.06,.98,.85); }
 if(c==1||c==26||c==3||c==22||c==15)gSn=.10+.55*smoothstep(.52,.72,fbm(vW.xz*vec2(.45,.45)+20.)); else if(c==2||c==4||c==6||c==7||c==5||c==14||c==20)gSn=.18+.72*smoothstep(.42,.60,fbm(vW.xz*.5+11.)); if(uSnow>.01&&veg<.5)a*=1.-.3*uSnow;
 float w=uWet*(veg>.5?.35:.85); a*=mix(1.,.56,w*(1.-gPud*.0)); a=mix(a,a*.45,gPud); r=mix(r,r*.42,w); r=mix(r,.03,gPud); n.xy*=mix(1.,.45,w)*(1.-gPud); n.xy*=mix(1.,.25,smoothstep(8.,120.,dist));
 if(gPud>.01&&uWet>.5){ vec2 rp=vW.xz*3.; vec2 ic=floor(rp),fc=fract(rp)-.5; float ph=fract(uTime*1.3+h21(ic)); float d=length(fc-(h22(ic)-.5)*.4); n.xy+=normalize(fc+1e-4)*sin(d*50.-ph*22.)*.10*smoothstep(ph*.5+.05,ph*.5,d)*(1.-ph)*gPud; }
 diffuseColor.rgb=a; gN=normalize(n); gR=clamp(r,.03,1.);
 if(abs(vGN.y)>.5&&(c!=1&&c!=3&&c!=6&&c!=15&&c!=10&&c!=13&&c!=23&&c!=0&&c!=8&&c!=11&&c!=12&&c!=26&&c<27)){ gN.xy=vec2(ca*gN.x-sa*gN.y,sa*gN.x+ca*gN.y); } }`,
    fRough: 'roughnessFactor=gR;', fNormal: /* glsl */`{ vec3 N=normalize(vGN),Tg,B; if(abs(N.y)<.5){Tg=normalize(vec3(-N.z,0.,N.x));B=vec3(0,1,0);}else{Tg=normalize(vec3(1,0,0)-N*N.x);B=normalize(cross(N,Tg));B=-B;B=-B;} vec3 nw=normalize(Tg*gN.x+(abs(N.y)<.5?B:vec3(0,0,-1))*gN.y+N*gN.z); normal=normalize((viewMatrix*vec4(nw,0.)).xyz); }`, // nat wegdek: de lampen staan als uitgerekte strepen in het water (drie hoogten langs de spiegelstraal in de lampkaart)
    fEmis: /* glsl */`{ totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,1.)+uAmb*(gPud*uDek*.22);
 if(uNight>.02&&uWet>.2&&vGN.y>.9){ vec3 V=normalize(cameraPosition-vW); vec3 nw=normalize((vec4(normal,0.)*viewMatrix).xyz); vec3 R=reflect(-V,nw); if(R.y>.02){ vec2 h=R.xz/max(R.y,.07); float l=0.; for(int i=0;i<4;i++){ vec2 u=(vW.xz+h*(3.6+float(i)*.9)-uLampR.xy)/uLampR.z+.5; float s=textureLod(uLampMap,clamp(u,.002,.998),0.).r*1.65; l+=s*s*s*s*s*s; }
   float fr=.03+.97*pow(1.-clamp(V.y,0.,1.),4.); totalEmissiveRadiance+=vec3(1.,.72,.40)*min(l,2.5)*fr*uNight*(gPud*3.+uWet*.55*(1.-gPud))*smoothstep(.2,.8,uWet); } } }` });
  const vh = BITS + 'attribute uvec3 aP; attribute uvec3 aN; varying vec4 vU; flat out vec4 vS; flat out float vK; flat out float vY; varying vec3 vGN; ', vb = 'vec2 q0=s16(aP.x),q1=s16(aP.y); vec4 q2=s8(aP.z); transformed=vec3(q0.x,q1.x,-q0.y)*.01; objectNormal=normalize(vec3(q2.x,q2.z,-q2.y)); vU=vec4(u16(aN.x),u16(aN.y)); vS=u8(aN.z); vK=q2.w; vY=u16(aP.y).y; vGN=objectNormal; ';
  bldMat = G.bldMat = patch(new T.MeshStandardMaterial({ roughness: 1, metalness: 0, side: T.DoubleSide }), { key: 'bld', simpel: pandEenvoudig(), envK: '(gR<.12?1.:.45)', refl: 'max(gGl,smoothstep(.5,.2,gR)*.8)', uniforms: uni, vHead: vh, vBegin: vb,
    fHead: `varying vec4 vU; flat in vec4 vS; flat in float vK; flat in float vY; varying vec3 vGN; uniform sampler2D uGevel; uniform sampler2D uGevelMat; ${TB} vec3 gEm; vec3 gNw; float gMet,gGl,gSh; ${STIJL}${GEVEL}${DAK}`,
    fMat: 'if(gGl>.01){ material.specularColor=mix(material.specularColor,vec3(.17),gGl); material.specularColorBlended=mix(material.specularColor,diffuseColor.rgb,metalnessFactor); }', fAo: 'reflectedLight.directDiffuse*=gSh; reflectedLight.directSpecular*=gSh;', fColor: '' + gatCode(PANDGAT) + ' gEm=vec3(0.);gMet=0.;gGl=0.;gSh=1.; if(vK<.5){ facade(diffuseColor.rgb); } else { roof(diffuseColor.rgb); }', fRough: 'roughnessFactor=gR; metalnessFactor=gMet;', fNormal: 'normal=normalize((viewMatrix*vec4(gNw,0.)).xyz);',
    fEmis: 'totalEmissiveRadiance+=gEm; if(vK<.5){ totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW+gNw*2.5,smoothstep(8.,1.,vU.y/100.-1.)*.55); }' });
  // verre stad: dezelfde maten en kleuren, maar gemiddeld waar een raam kleiner is dan een beeldpunt
  verMat = patch(new T.MeshStandardMaterial({ roughness: 1, metalness: 0, side: T.DoubleSide }), { key: 'ver', envK: 'mix(.45,1.,gGl)', snow: 'step(.5,vK)', cut: false, uniforms: uni, vHead: vh + 'attribute uint aT; uniform sampler2D uMask; flat out float vT; ', vBegin: vb + 'uint tx=aT&255u,ty=aT>>8u; transformed+=vec3((float(tx)-127.5)*250.,0.,(127.5-float(ty))*250.); if(texelFetch(uMask,ivec2(int(tx)-' + (128 + TX0) + ',int(ty)-' + (128 + TY0) + '),0).r>.5){ transformed=vec3(0.,-60.,0.); } vT=float(aT);',
    fHead: `varying vec4 vU; flat in vec4 vS; flat in float vK; flat in float vY; varying vec3 vGN; uniform sampler2D uGevel; uniform sampler2D uGevelMat; vec3 gEm; float gR,gGl; ${STIJL}${VER}`, fColor: 'gEm=vec3(0.); gGl=0.; gR=.85; ver(diffuseColor.rgb);', fRough: 'roughnessFactor=gR;', fNormal: 'vec3 vn0=normalize(vGN); if(dot(vn0,cameraPosition-vW)<0.)vn0=-vn0; normal=normalize((viewMatrix*vec4(vn0,0.)).xyz);', fEmis: 'totalEmissiveRadiance+=gEm; totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.42)*uNight*.10;' });
}
// ================= verre grond: hoogtekaart van 10 m met de luchtfoto; onder geladen tegels zakt hij weg. Van bovenaf zie je hem alleen in een doorgesneden gebouw: daar is hij effen donker, zoals op een plattegrond
function verreGrond(uni) {
  // ligt er water aan de rand van het venster (zee, een breed meer), dan loopt dat buiten het venster door in plaats van weiland
  const Z = new Uint8Array(64 * 4 * 4); for (let k = 0; k < 4; k++) for (let i = 0; i < 64; i++) { const u = (i + .5) / 64, x = k === 0 ? GEB.x + 30 : k === 1 ? GEB.x + GEB.w - 30 : GEB.x + u * GEB.w, z = k === 2 ? GEB.z + 30 : k === 3 ? GEB.z + GEB.h - 30 : GEB.z + u * GEB.h; Z[(k * 64 + i) * 4] = kaartKlas(x, z) === 17 ? 255 : 0; }
  const zee = new T.DataTexture(Z, 64, 4); zee.minFilter = zee.magFilter = T.LinearFilter; zee.needsUpdate = true;
  const m = patch(new T.MeshStandardMaterial({ roughness: 1 }), { key: 'verg', envK: '.3', cut: false, uniforms: { ...uni, uZee: { value: zee } }, vHead: 'uniform sampler2D uMask; float mk(vec2 p){ vec2 t=floor(vec2(p.x+' + -GEB.x + '.,' + (GEB.z + GEB.h) + '.-p.y)/250.); if(t.x<0.||t.y<0.||t.x>' + (TNX - 1) + '.||t.y>' + (TNY - 1) + '.)return 0.; return texelFetch(uMask,ivec2(int(t.x),int(t.y)),0).r; } ', vBegin: 'float mm=max(max(mk(transformed.xz+vec2(1.,1.)),mk(transformed.xz-vec2(1.,1.))),max(mk(transformed.xz+vec2(1.,-1.)),mk(transformed.xz+vec2(-1.,1.)))); float mi=min(min(mk(transformed.xz+vec2(21.,0.)),mk(transformed.xz-vec2(21.,0.))),min(mk(transformed.xz+vec2(0.,21.)),mk(transformed.xz-vec2(0.,21.)))); transformed.y-=mm*1.6+min(mm,mi)*14.;',
    fHead: 'uniform sampler2D uOrtho; uniform sampler2D uZee;', fColor: 'vec2 ou=' + inVak('vW.xz') + '; vec3 oc; float bi=min(min(vW.x+' + -GEB.x + '.,' + (GEB.x + GEB.w) + '.-vW.x),min(vW.z+' + -GEB.z + '.,' + (GEB.z + GEB.h) + '.-vW.z)); vec3 wei=vec3(.070,.092,.038)*(.7+.6*fbm(vW.xz*.012))*mix(.8,1.25,step(.5,h21(floor(vW.xz/vec2(210.,95.))))); { vec2 nz=(vW.xz-vec2(' + GEB.x + '.,' + GEB.z + '.))/vec2(' + GEB.w + '.,' + GEB.h + '.); vec4 d=vec4(-nz.x,nz.x-1.,-nz.y,nz.y-1.); float m=max(max(d.x,d.y),max(d.z,d.w)); float k=d.x>=m?0.:d.y>=m?1.:d.z>=m?2.:3.; wei=mix(wei,vec3(.010,.020,.027),texture2D(uZee,vec2(clamp(k<2.?nz.y:nz.x,0.,1.),(k+.5)/4.)).r); } if(bi>1.){ oc=texture2D(uOrtho,ou).rgb; oc=mix(vec3(lum(oc)),oc,1.08); oc*=.62*(.82+.36*fbm(vW.xz*.7)); oc=mix(oc,wei,smoothstep(80.,1.,bi)); } else { oc=wei; } diffuseColor.rgb=mix(oc,oc*vec3(1.35,1.0,.6),uAut*.35); if(uKap>.01&&uKap<5e3)diffuseColor.rgb=mix(vec3(.030,.034,.040),diffuseColor.rgb,smoothstep(90.,160.,length(vW.xz-uPlayer.xz)));', fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.42)*uNight*.06;' });
  const st = G.q.simpel ? 3 : G.mobile ? 2 : 1, V = 5, bw = GEB.w / V, bh = GEB.h / V, n = bw / 10 / st | 0, nz = bh / 10 / st | 0; for (let i = 0; i < V; i++) for (let j = 0; j < V; j++) { const P = new Float32Array((n + 1) * (nz + 1) * 3), ix = new Uint32Array(n * nz * 6), x0 = GEB.x + i * bw, z0 = GEB.z + j * bh, s = bw / n, sz = bh / nz; let q = 0, y0 = 1e9, y1 = -1e9; for (let b = 0; b <= nz; b++) for (let a = 0; a <= n; a++) { const y = grofT(x0 + a * s, z0 + b * sz) - .12; P.set([x0 + a * s, y, z0 + b * sz], (b * (n + 1) + a) * 3); y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (a < n && b < nz) { const k = b * (n + 1) + a; ix.set([k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2], q); q += 6; } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setIndex(new T.BufferAttribute(ix, 1)); g.computeVertexNormals(); g.boundingSphere = new T.Sphere(new T.Vector3(x0 + bw / 2, (y0 + y1) / 2, z0 + bh / 2), Math.hypot(bw, bh) / 2 + 20); const o = new T.Mesh(g, m); o.receiveShadow = false; o.layers.enable(1); o.matrixAutoUpdate = false; scene.add(o); }
  const kader = new T.Shape([[-5e3, -5e3], [5e3, -5e3], [5e3, 5e3], [-5e3, 5e3]].map(([a, b]) => new T.Vector2(GEB.x + GEB.w / 2 + a * 1.4, -(GEB.z + GEB.h / 2) + b * 1.6))); kader.holes.push(new T.Path([[1, 1], [1, 0], [0, 0], [0, 1]].map(([a, b]) => new T.Vector2(GEB.x + 60 + a * (GEB.w - 120), -(GEB.z + 60 + b * (GEB.h - 120)))))); const rand = new T.Mesh(new T.ShapeGeometry(kader).rotateX(-Math.PI / 2), m); rand.position.y = -.9; rand.frustumCulled = false; rand.layers.enable(1); scene.add(rand);
}
// ================= WATER
async function water() {
  const p = await pak('water'), [o0] = p.deel('water'); const oever = { value: null }; const m = patch(new T.MeshPhysicalMaterial({ color: 0x16242a, roughness: .045, metalness: 0, ior: 1.33, envMapIntensity: 1.15 }), { key: 'water', snow: '0.', envK: '.95', refl: '1.', uniforms: { uOever: oever, uMask: { value: masker } },
    // uOever: r = water binnen 8 m (0,5 op de waterlijn, 1 midden op breed water), g = water binnen 24 m (laag = sloot)
    fHead: /* glsl */`uniform sampler2D uOever; uniform sampler2D uMask; float gRuw,gKroos;
 vec3 vnd(vec2 p){ vec2 i=floor(p),f=fract(p); vec2 u=f*f*(3.-2.*f),du=6.*f*(1.-f); float a=h21(i),b=h21(i+vec2(1.,0.)),c=h21(i+vec2(0.,1.)),d=h21(i+vec2(1.,1.)); float k=a-b-c+d; return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y, du*(vec2(b-a,c-a)+k*u.yx)); }
 vec2 golf(vec2 p,vec2 r,float L,float snel,float h,float fw){ vec2 s=vec2(-r.y,r.x); vec3 n=vnd(vec2((dot(p,r)-uTime*snel)/L,dot(p,s)/(L*2.1))); return (r*n.y+s*(n.z*.48))*h*smoothstep(L*.8,L*.2,fw); }
 float vlg(vec2 p){ return smoothstep(.32,.72,vn(p*.028-vec2(uTime*.055,uTime*.032))*.65+vn(p*.093-vec2(uTime*.12,uTime*.07))*.35); }
 vec2 kring(vec2 p,float z){ vec2 ic=floor(p),fc=fract(p)-.5; float ph=fract(uTime*1.15+h21(ic+z)); fc-=(h22(ic+z)-.5)*.3; float a=length(fc)-ph*.42; return normalize(fc+vec2(.0001,.0001))*sin(a*55.)*smoothstep(.09,.0,abs(a))*(1.-ph); }`,
    fColor: /* glsl */`{ /* boven een tegel die niet binnenkwam (254 in het masker) steekt geen sloot door het effen vlak */ ivec2 tg=ivec2(int(floor((vW.x-(${gf(GEB.x)}))/250.)),int(floor((${gf(GEB.z + GEB.h)}-vW.z)/250.))); if(tg.x>=0&&tg.y>=0&&tg.x<${TNX}&&tg.y<${TNY}){ float mk=texelFetch(uMask,tg,0).r; if(mk>.99&&mk<.998)discard; }
 vec2 ou=vec2((vW.x-(${gf(GEB.x)}))/${gf(GEB.w)},(vW.z-(${gf(GEB.z)}))/${gf(GEB.h)}); vec4 ov=textureLod(uOever,ou,0.); float diep=clamp((ov.r-.5)*2.,0.,1.); vec3 V=normalize(cameraPosition-vW);
 float mud=fbm(vW.xz*.03); vec3 midden=mix(vec3(.007,.022,.022),vec3(.016,.030,.018),mud); vec3 ondiep=mix(vec3(.052,.056,.026),vec3(.036,.050,.030),mud)*(.8+.4*fbm(vW.xz*.9));
 diffuseColor.rgb=mix(ondiep*(.55+.7*clamp(V.y*1.6,0.,1.)),midden,smoothstep(0.,.62,diep))*(.82+.42*vlg(vW.xz))*(.88+.24*fbm(vW.xz*.11));
 // kroos: vlekken in sloten, tegen de kant aan
 float sloot=smoothstep(.34,.14,ov.g)*(1.-uSnow)*(1.-uAut*.6); gKroos=0.; float fwk=length(fwidth(vW.xz)); if(sloot>.01){ float veld=smoothstep(.54,.72,fbm(vW.xz*.11+31.)+(fbm(vW.xz*1.3)-.5)*.22)*sloot; float blad=mix(smoothstep(.30,.52,vn(vW.xz*17.+vec2(uTime*.03,0.))),.62,smoothstep(.015,.07,fwk)); gKroos=veld*blad; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.125,.018)*(.72+.56*vn(vW.xz*2.7)),gKroos); } }`,
    fNormal: /* glsl */`{ vec2 p=vW.xz; float fw=1.5*sqrt(length(dFdx(p))*length(dFdy(p))); vec4 ov=textureLod(uOever,vec2((p.x-(${gf(GEB.x)}))/${gf(GEB.w)},(p.y-(${gf(GEB.z)}))/${gf(GEB.h)}),0.); float open=smoothstep(.12,.55,ov.g), luw=mix(.55,1.,smoothstep(.45,.85,ov.r));
 // windvlagen: velden met meer of minder rimpel die met de wind meeschuiven
 float vlaag=vlg(p);
 float kracht=(.45+1.1*uWind)*(.35+1.15*vlaag)*luw;
 vec2 q=golf(p,vec2(.85,.527),6.5,1.5,.050*open,fw)+golf(p,vec2(.64,.768),2.3,.95,.048,fw)+golf(p,vec2(.985,.17),.95,.62,.038,fw)+golf(p,vec2(.45,.893),.41,.40,.028,fw)+golf(p,vec2(.93,-.37),.17,.24,.018,fw);
 q*=kracht*(1.-gKroos);
 if(uWet>.6){ vec2 k=kring(p*2.1,0.)+kring(p*3.3+vec2(.37,.61),7.); q+=k*.17*smoothstep(.6,.8,uWet)*smoothstep(.16,.04,fw)*(1.-gKroos); }
 gRuw=mix(clamp(.028+smoothstep(.2,2.6,fw)*(.045+.11*vlaag),.028,.2),.55,gKroos);
 normal=normalize((viewMatrix*vec4(normalize(vec3(-q.x,1.,-q.y)),0.)).xyz); }`, fRough: 'roughnessFactor=gRuw;',
    // glinstering: losse vonken in de baan van de zon, van ver een zachte streep
    fEmis: /* glsl */`{ totalEmissiveRadiance+=lampLight(vW,.05)+uAmb*vec3(.075,.10,.095)*uDek;
 if(uSun.y>0.&&uDek<.6){ vec3 nw=normalize((vec4(normal,0.)*viewMatrix).xyz); vec3 H=normalize(normalize(cameraPosition-vW)+uSun); float fw=length(fwidth(vW.xz)); float sp=pow(max(dot(nw,H),0.),mix(700.,110.,smoothstep(.04,1.6,fw))); if(sp>.002){ float vonk=step(.83,vn(vW.xz*11.+vec2(uTime*2.3,-uTime*1.7)))*7.; totalEmissiveRadiance+=uSunCol*sp*mix(vonk,.55,smoothstep(.02,.12,fw))*(1.-uDek*1.6)*(1.-uNight)*(1.-gKroos)*zonvrij(vW)*.55; } } }` });
  const bl = new Map(); let o = o0; for (const [ix, iy, nv, ni] of p.h.b) { const s = new Int16Array(nv * 3); o = vlak16(p.b, o, nv, 3, s); const I = rij(p.b, o, ni, true); o += ni * 3; const k = Math.floor(ix / 5) * 100 + Math.floor(iy / 5); let b = bl.get(k); if (!b) bl.set(k, b = { P: [], I: [], n: 0 }); const F = new Float32Array(nv * 3), ox = (ix + .5) * TEGEL, oz = -(iy + .5) * TEGEL; for (let i = 0; i < nv; i++) { F[i * 3] = ox + s[i * 3] / 100; F[i * 3 + 1] = s[i * 3 + 2] / 100; F[i * 3 + 2] = oz - s[i * 3 + 1] / 100; } for (let i = 0; i < ni; i++) I[i] += b.n; b.n += nv; b.P.push(F); b.I.push(I); }
  G.waters = []; for (const b of bl.values()) { const P = new Float32Array(b.n * 3), N = new Float32Array(b.n * 3); let q = 0; for (const f of b.P) { P.set(f, q); q += f.length; } for (let i = 1; i < N.length; i += 3) N[i] = 1; const I = new Uint32Array(b.I.reduce((a, x) => a + x.length, 0)); q = 0; for (const f of b.I) { I.set(f, q); q += f.length; } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setIndex(new T.BufferAttribute(I, 1)); g.computeBoundingSphere(); const w = new T.Mesh(g, m); w.receiveShadow = true; w.matrixAutoUpdate = false; w.layers.enable(1); scene.add(w); G.waters.push(w); }
  oever.value = oeverKaart(G.waters);
}
/** kaart van de oevers: het water van boven getekend (zo'n 6 m per beeldpunt) en twee keer vervaagd, zodat de shader weet hoe ver de kant is en hoe breed het water */
function oeverKaart(wateren) {
  const t0 = performance.now(), s = Math.max(4, GEB.w / 1024), W = Math.ceil(GEB.w / s), H = Math.ceil(GEB.h / s), fijn = new Uint8Array(4 * W * H), F = 2 * W, fx = F / GEB.w, fz = 2 * H / GEB.h, X = [0, 0, 0], Y = [0, 0, 0];
  // zelf inkleuren, vier monsters per beeldpunt: een tekendoek doet over zoveel driehoeken vele malen langer
  for (const w of wateren) { const P = w.geometry.attributes.position.array, I = w.geometry.index.array; for (let i = 0; i < I.length; i += 3) { for (let k = 0; k < 3; k++) { const a = I[i + k] * 3; X[k] = (P[a] - GEB.x) * fx - .5; Y[k] = (P[a + 2] - GEB.z) * fz - .5; }
    for (let y = Math.max(0, Math.ceil(Math.min(Y[0], Y[1], Y[2]))), y1 = Math.min(2 * H - 1, Math.floor(Math.max(Y[0], Y[1], Y[2]))); y <= y1; y++) { let l = 1e9, r = -1e9; for (let k = 0; k < 3; k++) { const j = k === 2 ? 0 : k + 1, a = Y[k], b = Y[j]; if (a !== b && (y - a) * (y - b) <= 0) { const x = X[k] + (X[j] - X[k]) * (y - a) / (b - a); if (x < l) l = x; if (x > r) r = x; } } for (let x = Math.max(0, Math.ceil(l)), x1 = Math.min(F - 1, Math.floor(r)); x <= x1; x++) fijn[y * F + x] = 1; } } }
  const bron = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = 2 * y * F + 2 * x; bron[y * W + x] = (fijn[o] + fijn[o + 1] + fijn[o + F] + fijn[o + F + 1]) * 63.75; }
  // vierkant gemiddelde met straal r: eerst langs de rijen, dan omlaag met een lopende som per kolom
  const vaag = r => { const t = new Float32Array(W * H), u = new Uint8Array(W * H), som = new Float32Array(W), n = 2 * r + 1;
    for (let y = 0; y < H; y++) { const o = y * W; let q = 0; for (let x = -r; x <= r; x++) q += bron[o + Math.max(0, x)]; for (let x = 0; x < W; x++) { t[o + x] = q / n; q += bron[o + Math.min(W - 1, x + r + 1)] - bron[o + Math.max(0, x - r)]; } }
    for (let y = -r; y <= r; y++) { const o = Math.max(0, y) * W; for (let x = 0; x < W; x++) som[x] += t[o + x]; }
    for (let y = 0; y < H; y++) { const o = y * W, erbij = Math.min(H - 1, y + r + 1) * W, eraf = Math.max(0, y - r) * W; for (let x = 0; x < W; x++) { u[o + x] = som[x] / n; som[x] += t[erbij + x] - t[eraf + x]; } } return u; };
  const a = vaag(Math.max(1, Math.round(8 / s))), b = vaag(Math.round(24 / s)), uit = new Uint8Array(W * H * 2); for (let i = 0; i < W * H; i++) { uit[i * 2] = a[i]; uit[i * 2 + 1] = b[i]; }
  const tex = new T.DataTexture(uit, W, H, T.RGFormat); tex.unpackAlignment = 1; tex.minFilter = tex.magFilter = T.LinearFilter; tex.needsUpdate = true; G.oeverMs = Math.round(performance.now() - t0); return tex;
}
// ================= tegels laden en opruimen (multi-worker pool voor soepele desktop-prestaties)
const POOL = [], wBusy = []; let poolInit = false, wId = 1; const wacht = new Map(), bezig = new Set(), klaar = [];
function werkerPool() {
  if (poolInit) return POOL.length ? POOL : null;
  poolInit = true;
  const n = Math.min(6, Math.max(2, (navigator.hardwareConcurrency || 4) - 2));
  for (let i = 0; i < n; i++) {
    try {
      const w = new Worker(new URL('./tegelwerk.js', import.meta.url), { type: 'module', name: JSON.stringify({ id: STAD.id, versie: STAD.versie || '1.0.0', pakket: STAD._uitPakket ? 1 : 0, viaUrl: STAD._viaUrl ? 1 : 0, gaten: STAD.gaten }) });
      const slot = { w, i, hoorde: 0, dood: false };
      w.onmessage = e => {
        const { id, v, fout } = e.data;
        slot.hoorde = performance.now(); if (!id) return;
        const rec = wacht.get(id); wacht.delete(id);
        if (rec) { wBusy[rec.wi] = Math.max(0, (wBusy[rec.wi] || 1) - 1); fout ? rec.nee(new Error(fout)) : rec.ja(v); }
      };
      w.onerror = () => {
        slot.dood = true;
        for (const [id, rec] of wacht) if (rec.wi === i) { wacht.delete(id); rec.nee(new Error('werker')); }
        wBusy[i] = 0;
      };
      POOL.push(slot); wBusy.push(0);
    } catch { break; }
  }
  G.workers = POOL.length;
  return POOL.length ? POOL : null;
}
function kiesWerker() {
  const p = werkerPool(); if (!p) return -1;
  let best = -1, load = 1e9;
  for (let i = 0; i < p.length; i++) if (!p[i].dood && wBusy[i] < load) { load = wBusy[i]; best = i; }
  return best;
}
// een werker die niet antwoordt mag niets eeuwig laten wachten; kwam er sinds de vraag helemaal niets van hem, dan is hij dood
const vraagOp = (wi, m) => new Promise((ja, nee) => { const id = wId++, slot = POOL[wi], sinds = performance.now(); wBusy[wi] = (wBusy[wi] || 0) + 1; const klok = setTimeout(() => { wacht.delete(id); wBusy[wi] = Math.max(0, wBusy[wi] - 1); if (!(slot.hoorde > sinds)) slot.dood = true; nee(new Error('werker zwijgt')); }, slot.hoorde ? 60000 : 20000); wacht.set(id, { ja: v => { clearTimeout(klok); ja(v); }, nee: e => { clearTimeout(klok); nee(e); }, wi }); slot.w.postMessage({ id, ...m }); });
async function haal(naam, soort) {
  const wi = kiesWerker();
  if (wi >= 0 && !window.PAK) try {
    const v = await vraagOp(wi, { soort, url: new URL(stadsbestand(naam + '.bin'), document.baseURI).href });
    if (v?.cached) G.cacheHits = (G.cacheHits || 0) + 1;
    if (soort !== 'ver') v.wIdx = wi;
    return v;
  } catch { /* dan zelf */ }
  const b = await uitpakUrl(naam); if (soort === 'ver') return verUit(b); const t = tegelUit(b); t.vakken = verdeel(t); return t;
}
/** geveldetails van een vak van 50 m, liefst uit de hulpdraad die de tegel bewaart */
/** in het vliegtuig, hoog boven de daken: geveldetails zie je dan niet, die wachten tot je weer laag bent */
const hoogVliegen = () => G.pl?.mode === 'plane' && G.eye.y > 55;
export const celDetail = async (t, c, s) => { while (hoogVliegen() && TG.has(t.k)) await new Promise(r => setTimeout(r, 250)); return !TG.has(t.k) ? null : t.via && t.wIdx >= 0 && POOL[t.wIdx] ? (POOL[t.wIdx].dood ? null /* de gevelgegevens zijn met de werker weg */ : vraagOp(t.wIdx, { soort: 'cel', k: t.k, c, s })) : cel(t, c, s); };
const afst = (ix, iy, x, z) => { const dx = Math.max(ix * TEGEL - x, 0, x - (ix + 1) * TEGEL), dz = Math.max(-(iy + 1) * TEGEL - z, 0, z + iy * TEGEL); return Math.hypot(dx, dz); };
const mislukt = new Map(); let geladen = false; // tegels die niet binnenkomen: hoe vaak geprobeerd en tot wanneer overslaan
// ---- een tegel die niet binnenkomt laat geen donker gat met zwevende bomen achter, maar een effen vlak op de hoogte van de buren; alles wat daar van de hele stad al stond gaat zolang weg
/** iets weghalen boven zo'n vlak: f(x0, x1, z0, z1) haalt het weg en geeft een functie terug die het weer neerzet */ export const opGat = [];
opGat.push((x0, x1, z0, z1) => { const L = []; for (const s of G.scatters || []) for (const l of s.c.values()) for (const q of l) if (!q.uit && q[0] >= x0 && q[0] < x1 && q[2] >= z0 && q[2] < z1) { q.uit = 1; L.push(q); s.x = 1e9; } return () => { for (const q of L) q.uit = 0; for (const s of G.scatters || []) s.x = 1e9; }; });
let gatMat;
/** de grove hoogtekaart zonder uitschieters van sloten en taluds */ const vlakH = (x, z) => { const a = []; for (let i = -40; i <= 40; i += 40) for (let j = -40; j <= 40; j += 40) a.push(grofT(x + i, z + j)); return a.sort((p, q) => p - q)[4]; };
/** het vlak spannen tussen zijn vier randen: waar een buurtegel ligt diens hoogte (maar geen sloot mee naar binnen), anders de grove kaart */
function vormGat(g) {
  const x0 = g.ix * TEGEL, z0 = -(g.iy + 1) * TEGEL, N = 125, E = TEGEL, h = (x, z, bx, bz) => { const m = vlakH(x, z); return tegelOp(bx, bz) ? Math.max(terrain(bx, bz), m - .3) : m; }, n = [], s = [], w = [], o = [];
  for (let k = 0; k <= N; k++) { const d = k * E / N; n.push(h(x0 + d, z0, x0 + d, z0 - 1)); s.push(h(x0 + d, z0 + E, x0 + d, z0 + E + 1)); w.push(h(x0, z0 + d, x0 - 1, z0 + d)); o.push(h(x0 + E, z0 + d, x0 + E + 1, z0 + d)); }
  const c00 = n[0] = w[0] = (n[0] + w[0]) / 2, c10 = n[N] = o[0] = (n[N] + o[0]) / 2, c01 = s[0] = w[N] = (s[0] + w[N]) / 2, c11 = s[N] = o[N] = (s[N] + o[N]) / 2;
  const op = (a, u) => { const i = Math.min(N - 1, u * N | 0), f = u * N - i; return a[i] * (1 - f) + a[i + 1] * f; }, H = (u, v) => op(n, u) * (1 - v) + op(s, u) * v + op(w, v) * (1 - u) + op(o, v) * u - (c00 * (1 - u) * (1 - v) + c10 * u * (1 - v) + c01 * (1 - u) * v + c11 * u * v);
  const kl = v => Math.min(1, Math.max(0, v)); for (let j = 0; j < 127; j++) for (let i = 0; i < 127; i++) g.hoogte[j * 127 + i] = Math.round(H(kl((i - .5) * 2 / E), kl((j - .5) * 2 / E)) * 100);
  const P = g.m.geometry.attributes.position; for (let j = 0, q = 0; j <= N; j++) for (let i = 0; i <= N; i++, q++) P.setXYZ(q, x0 + i * E / N, H(i / N, j / N), z0 + j * E / N); P.needsUpdate = true; g.m.geometry.computeVertexNormals(); g.m.geometry.computeBoundingSphere();
}
const zetMasker = (ix, iy, v) => { masker.image.data[(iy - TY0) * TNX + ix - TX0] = v; masker.needsUpdate = true; };
function maakGat(ix, iy) {
  const k = tk(ix, iy); if (GAT.has(k) || TG.has(k)) return; const N = 125, I = new Uint16Array(N * N * 6); for (let j = 0, q = 0; j < N; j++) for (let i = 0; i < N; i++, q += 6) { const a = j * (N + 1) + i; I.set([a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2], q); }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array((N + 1) ** 2 * 3), 3)); geo.setIndex(new T.BufferAttribute(I, 1));
  const m = new T.Mesh(geo, gatMat ||= new T.MeshStandardMaterial({ color: 0x77756f, roughness: 1, metalness: 0 })); m.matrixAutoUpdate = false; m.receiveShadow = true; m.layers.enable(1); m.layers.enable(4);
  const g = { ix, iy, m, hoogte: new Int16Array(127 * 127) }; vormGat(g); scene.add(m); GAT.set(k, g); zetMasker(ix, iy, 254) /* de verre grond en verre stad wijken */; const x0 = ix * TEGEL, z0 = -(iy + 1) * TEGEL; g.terug = opGat.map(f => f(x0, x0 + TEGEL, z0, z0 + TEGEL)); G.schaduwNu = 1;
}
function wisGat(k) { const g = GAT.get(k); if (!g) return; GAT.delete(k); scene.remove(g.m); g.m.geometry.dispose(); for (const f of g.terug) f?.(); zetMasker(g.ix, g.iy, 0); }
/** een buur kwam of ging: de randen van de vlakken ernaast opnieuw */ const buurGat = (ix, iy) => { if (GAT.size) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const g = GAT.get(tk(ix + a, iy + b)); if (g) vormGat(g); } };
const straks = []; let spreid = false, rust = 0; // spreiden tijdens het spelen: elk beeld hooguit een deel van een tegel naar de videokaart
function plaats(t) {
  const k = tk(t.ix, t.iy); if (TG.has(k)) return; wisGat(k); geladen = true; t.k = k; t.m = []; TG.set(k, t); dichtBrug(t); buurGat(t.ix, t.iy); const y = g => new T.Sphere(new T.Vector3(0, (g.y0 + g.y1) / 2, 0), Math.hypot(g.r * 1.42, (g.y1 - g.y0) / 2)), mesh = (g, delen, mat) => { const q = woorden(g.v, g.ix, delen); q.boundingSphere = y(g); const m = new T.Mesh(q, mat); m.position.set(t.ox, 0, t.oz); m.updateMatrix(); m.matrixAutoUpdate = false; m.receiveShadow = true; m.layers.enable(1); m.layers.enable(4); scene.add(m); t.m.push(m); return m; };
  if (t.grond) mesh(t.grond, [['position', 2], ['normal', 2]], groundMat); if (t.pand) { const m = mesh(t.pand, [['position', 3], ['normal', 3]], bldMat); m.castShadow = true; if (spreid) { m.visible = false; straks.push(m); } }
  if (t.muur) for (let i = 0; i < t.muur.length; i += 6) addSeg(t.muur.subarray(i, i + 6), k);
  masker.image.data[(t.iy - TY0) * TNX + t.ix - TX0] = 255; masker.needsUpdate = true; for (const f of opTegel) f(t); if (later.length) kijkLater(); if (!spreid || afst(t.ix, t.iy, G.eye.x, G.eye.z) < 200) G.schaduwNu = 1; /* verre tegels wachten op de gewone schaduwbeurt */ t.grond && (t.grond.v = t.grond.ix = null);
}
/** kleur van het dichtstbijzijnde punt met klasse c, om een eigen stuk straat te laten aansluiten; alleen binnen opTegel, daarna zijn de punten weg */
export function straatkleur(t, x, z, c) { const v = t.grond.v, S = new Int16Array(v), U = new Uint8Array(v), X = (x - t.ox) * 100, Y = (t.oz - z) * 100; let b = null, bd = 1e12; for (let i = 0; i < U.length; i += 16) { if (U[i + 15] !== c) continue; const d = (S[i / 2] - X) ** 2 + (S[i / 2 + 1] - Y) ** 2; if (d < bd) { bd = d; b = i; } } return b === null ? { kl: [120, 118, 112], hoek: 0, c } : { kl: [U[b + 12], U[b + 13], U[b + 14]], hoek: U[b + 11], c }; }
/** Eigen stukken straat in hetzelfde materiaal als de tegel t: L = [{ x0, x1, z0, z1, h, c, kl }], met klasse c en kleur kl (0..255). laag en schaal horen bij de klasse (zie tegel.js). */
export function straatvlak(t, L) {
  const v = new ArrayBuffer(L.length * 64), S = new Int16Array(v), U = new Uint8Array(v), B = new Int8Array(v), ix = new Uint16Array(L.length * 6); let y0 = 1e9, y1 = -1e9;
  L.forEach((q, i) => { [[q.x0, q.z0], [q.x1, q.z0], [q.x1, q.z1], [q.x0, q.z1]].forEach(([x, z], k) => { const n = i * 4 + k, b = n * 16; S[n * 8] = Math.round((x - t.ox) * 100); S[n * 8 + 1] = Math.round((t.oz - z) * 100); S[n * 8 + 2] = Math.round(q.h * 100); U[b + 6] = gLay[q.c]; U[b + 7] = gSc[q.c] * 20; B[b + 10] = 127; U[b + 11] = q.hoek || 0; U.set(q.kl, b + 12); U[b + 15] = q.c + 64; /* +64: eigen vlak, de gaten in de grond gelden hier niet */ }); const o = i * 4; ix.set([o, o + 2, o + 1, o, o + 3, o + 2], i * 6); y0 = Math.min(y0, q.h); y1 = Math.max(y1, q.h); });
  const g = woorden(v, ix, [['position', 2], ['normal', 2]]); g.boundingSphere = new T.Sphere(new T.Vector3(), 400); const m = new T.Mesh(g, groundMat); m.position.set(t.ox, 0, t.oz); m.updateMatrix(); m.matrixAutoUpdate = false; m.receiveShadow = true; m.layers.enable(1); m.layers.enable(4); scene.add(m); t.m.push(m); return m;
}
function ruimOp(t) { for (const m of t.m) { scene.remove(m); m.geometry.dispose(); } wegSeg(t.k); for (const f of afTegel) f(t); TG.delete(t.k); if (t.via && t.wIdx >= 0 && POOL[t.wIdx]) POOL[t.wIdx].w.postMessage({ soort: 'weg', k: t.k }); zetMasker(t.ix, t.iy, 0); buurGat(t.ix, t.iy); }
/** iets neerzetten zodra de grond op die plek en rondom precies bekend is (tegels komen onderweg pas binnen); f mag een generator zijn */
const later = []; export function bij(x, z, f, r = 40) { const n = new Set(); for (const a of [-r, r]) for (const b of [-r, r]) n.add(tk(Math.floor((x + a) / TEGEL), Math.floor(-(z + b) / TEGEL))); later.push({ n: [...n], f, x, z }); kijkLater(); }
function kijkLater() { for (let i = later.length - 1; i >= 0; i--) { const l = later[i]; if (!l.n.every(k => TG.has(k) || !bestaat.has(k))) continue; later.splice(i, 1); taak((function* () { const g = l.f(); if (g?.next) yield* g; })(), null, l); } }
/** zorgen dat de tegels rond een punt er staan; nu = alles meteen plaatsen */
const tegelBytes = t => ((t.grond?.v?.byteLength || 0) + (t.grond?.ix?.byteLength || 0) + (t.pand?.v?.byteLength || 0) + (t.pand?.ix?.byteLength || 0));
export function stroom(x, z, nu) {
  const vx = G.pl?.vx || 0, vz = G.pl?.vz || 0;
  // Max 250 m vooruitkijken + extra laadstraal op grotere vlieghoogte (naar johnfewell/slop-toronto, MIT)
  // In het vliegtuig schuift het laadgebied ver naar voren (je kijkt vooruit) en is het maar iets groter: verder weg staat de eenvoudige verre stad
  const lucht = !nu && G.pl?.mode === 'plane', sp = Math.hypot(vx, vz), lk = nu ? 0 : lucht ? Math.min(300, sp * 3.5) : Math.min(120, sp * 1.5), lkF = sp > .1 ? lk / sp : 0;
  const px = x + vx * lkF, pz = z + vz * lkF;
  const altBonus = lucht ? Math.max(0, Math.min(60, (G.pl.y - 20) * 1.5)) : 0;
  const R = (G.nabij || G.q?.nabij || 330) + altBonus, r = Math.ceil(R / TEGEL), cx = Math.floor(px / TEGEL), cy = Math.floor(-pz / TEGEL), L = [], rx = r + Math.ceil(Math.max(0, lk + 120 - R) / TEGEL); for (let i = -rx; i <= rx; i++) for (let j = -rx; j <= rx; j++) { const ix = cx + i, iy = cy + j, k = tk(ix, iy); if (!bestaat.has(k) || TG.has(k) || bezig.has(k) || mislukt.get(k)?.tot > performance.now()) continue; const d = afst(ix, iy, px, pz); if (d < R) L.push([d, ix, iy, k]); else if (lk && afst(ix, iy, x, z) < 120) L.push([0, ix, iy, k]); } L.sort((a, b) => a[0] - b[0]);
  const maxB = nu ? 14 : lucht ? 4 : (G.desktop || G.qn === 'ultra' ? 8 : 4);
  for (const [, ix, iy, k] of L) { if (bezig.size >= maxB) break; bezig.add(k); haal(`t/${ix}_${iy}`).then(t => { mislukt.delete(k); klaar.push(t); } /* blijft in bezig tot hij staat, anders wordt hij nog eens gevraagd */, e => { console.warn('tegel', ix, iy, e); maakGat(ix, iy); const m = mislukt.get(k) || { n: 0, tot: 0 }; mislukt.set(k, m); if (++m.n < 3) setTimeout(() => bezig.delete(k), 1500 * m.n); else { /* opgeven: een gat in de kaart, later nog eens kijken */ m.tot = performance.now() + Math.min(120, 30 * (m.n - 2)) * 1000; bezig.delete(k); } }); }
  if (klaar.length > 1) klaar.sort((a, b) => afst(a.ix, a.iy, x, z) - afst(b.ix, b.iy, x, z));
  // Upload-bytebudget per beeld (altijd minstens 1 tegel)
  const budget = nu ? 1e9 : (G.desktop ? 3.5e6 : 1.5e6); let used = 0, placed = 0;
  // eerst de gebouwen van de vorige tegel tonen (dan pas gaan ze naar de videokaart); zolang dat loopt komt er geen nieuwe bij
  const bezet = !nu && straks.length > 0; if (nu) { for (const m of straks) m.visible = true; straks.length = 0; } else if (bezet) straks.shift().visible = true;
  spreid = !nu; if (rust > 0) rust--;
  while (klaar.length && (nu || !bezet && !rust && (placed === 0 || used < budget))) {
    const t = klaar.shift(); bezig.delete(tk(t.ix, t.iy));
    if (afst(t.ix, t.iy, x, z) < R + 220 || afst(t.ix, t.iy, px, pz) < R + 90) { used += tegelBytes(t); plaats(t); placed++; if (lucht) rust = 3; }
    if (!nu && placed >= (lucht ? 1 : G.desktop ? 3 : 2)) break;
  }
  spreid = false;
  // weg mag alleen wat ver van jou én van het punt vooruit ligt, anders wordt een net geladen tegel meteen weer opgeruimd
  for (const t of TG.values()) if (afst(t.ix, t.iy, x, z) > R + 150 && afst(t.ix, t.iy, px, pz) > R + 150) { ruimOp(t); break; }
  for (const [k, g] of GAT) if (afst(g.ix, g.iy, x, z) > R + 150 && afst(g.ix, g.iy, px, pz) > R + 150) { wisGat(k); break; }
  return L.length + bezig.size;
}
/** wachten tot alles rond een punt geladen is, maar nooit eindeloos: wat dan ontbreekt komt later. Alleen als er nog nooit een tegel kwam is het een fout */
export async function stroomKlaar(x, z) { const tot = performance.now() + (geladen ? 20000 : 60000); while (stroom(x, z, true) && performance.now() < tot) await new Promise(r => setTimeout(r, 15)); if (!geladen && mislukt.size) throw new Error('geen enkele tegel kwam binnen'); }
/** verre stad op de achtergrond binnenhalen, dichtbij eerst */
export async function verreStad(blokken, x, z, stap) { const L = blokken.map(([a, b]) => [Math.hypot((a + .5) * 1250 - x, -(b + .5) * 1250 - z), a, b]).sort((a, b) => a[0] - b[0]); G.ver = []; for (const [, a, b] of L) { try { const v = await haal(`ver_${a}_${b}`, 'ver'), g = woorden(v.v, v.ix, [['position', 3], ['normal', 3], ['aT', 1]]); g.boundingSphere = new T.Sphere(new T.Vector3((a + .5) * 1250, (v.y0 + v.y1) / 2, -(b + .5) * 1250), 905); for (const m of G.q.simpel ? verPerTegel(g, verMat) : [new T.Mesh(g, verMat)]) { m.matrixAutoUpdate = false; m.layers.enable(1); scene.add(m); G.ver.push(m); } await stap?.(); } catch (e) { console.warn('ver', a, b, e); } } }
// ================= GEVELS: baksteen/beton/plaat met echte maten; ramen met negge, kozijn, spiegelend glas en een kamer erachter
const STIJL = /* glsl */`float Sfh,Ssp,Sww,Swh,Ssill,Swall,Sframe; vec4 Sa; vec3 Sb;
void sty(int s){ // maten per bouwstijl: verdiepingshoogte, raamafstand, raambreedte, raamhoogte, borstwering, materiaal, kozijnkleur
 if(s==0){ Sa=vec4(3.1,2.1,1.0,1.75); Sb=vec3(.75,9.,.95); } else if(s==1){ Sa=vec4(2.75,2.75,2.05,1.32); Sb=vec3(.90,9.,.90); } else if(s==2){ Sa=vec4(2.8,2.3,1.25,1.5); Sb=vec3(.85,9.,.92); } else if(s==3){ Sa=vec4(3.,2.2,1.25,2.2); Sb=vec3(.35,9.,.10); } else if(s==4){ Sa=vec4(2.8,3.4,2.7,1.55); Sb=vec3(.85,8.,.85); } else if(s==5){ Sa=vec4(3.,3.0,1.9,2.35); Sb=vec3(.25,9.,.12); } else if(s==6){ Sa=vec4(3.5,1.8,1.62,1.95); Sb=vec3(.95,8.,.30); } else if(s==7){ Sa=vec4(4.,3.6,3.2,2.9); Sb=vec3(.35,9.,.12); } else if(s==8){ Sa=vec4(4.5,6.,2.4,1.1); Sb=vec3(2.4,10.,.2); } else if(s==9){ Sa=vec4(2.6,3.,.0,.0); Sb=vec3(1.,11.,.9); } else if(s==10){ Sa=vec4(4.,1.5,1.44,3.55); Sb=vec3(.2,8.,.35); } else if(s==11){ Sa=vec4(3.7,2.4,2.2,1.9); Sb=vec3(.95,8.,.8); } else if(s==12){ Sa=vec4(9.,4.2,1.5,5.5); Sb=vec3(2.,9.,.6); } else { Sa=vec4(3.5,3.,1.6,1.6); Sb=vec3(1.,9.,.3); }
 Sfh=Sa.x;Ssp=Sa.y;Sww=Sa.z;Swh=Sa.w;Ssill=Sb.x;Swall=Sb.y;Sframe=Sb.z; }
// dakpannen naar de luchtfoto: rood pas als het dak daar echt rood is, anders bruin of antraciet
vec3 panKleur(float w){ return mix(mix(vec3(.046,.045,.047),vec3(.098,.062,.048),smoothstep(1.08,1.26,w)),vec3(.255,.088,.044),smoothstep(1.42,1.62,w)); }
// de gemeten gevelkleur is een gemiddelde per buurt; lichte buurten (stuc, gele en witte steen) worden daardoor te flets
vec4 gevelK(vec4 g){ float li=smoothstep(.19,.30,dot(g.rgb,vec3(.21,.72,.07)))*step(.05,g.a); g.rgb*=1.+.75*li; g.a=max(g.a,.55*li); return g; }
vec3 brickCol(float h,float y,int s){ // Nieuwegeinse baksteen: jaren 70/80 bruin en rood, daarna geler
 vec3 a=vec3(.205,.105,.070),b=vec3(.265,.125,.080),c=vec3(.150,.090,.068),d=vec3(.330,.245,.155),e=vec3(.115,.085,.075),f=vec3(.40,.34,.26);
 if(s==0)return h<.6?mix(b,vec3(.24,.095,.06),h):c; if(y>2005.)return h<.35?e:h<.55?f:h<.8?vec3(.22,.13,.095):d; if(y>1988.)return h<.4?d:h<.7?b:a; return h<.30?a:h<.52?b:h<.74?c:h<.9?d:e;}`;
const GEVEL = /* glsl */`float blk(vec2 p,vec2 m,vec2 h){return step(abs(p.x-m.x),h.x)*step(abs(p.y-m.y),h.y);} // vlakje
vec3 room(vec3 rd,vec2 p,vec2 sz,float id,float det,out float lit,out float lamp){ // kijk een kamer in: vloer, plafond, wanden, en meubels op halve diepte die meeschuiven
 float dp=3.2+2.*h11(id*3.1); vec3 ro=vec3(p,0.); vec3 bx=vec3(sz,dp); vec3 inv=1./(rd+vec3(1e-5)); vec3 t2=max((bx-ro)*inv,(vec3(0.)-ro)*inv); float t=min(min(t2.x,t2.y),t2.z); vec3 h=ro+rd*t;
 vec3 wc=mix(vec3(.66,.63,.57),mix(vec3(.50,.40,.31),vec3(.46,.55,.55),h11(id*7.7)),h11(id*5.3)); vec3 meub=mix(vec3(.07,.075,.085),vec3(h11(id*2.1),h11(id*2.7),h11(id*3.3))*.30+.04,step(.45,h11(id*8.9)));
 vec3 c; float ao=1.;
 if(t==t2.y){ if(rd.y<0.){ c=mix(vec3(.30,.20,.11),vec3(.20,.17,.15),step(.6,h11(id*4.7)))*(.86+.20*h11(floor(h.x*5.)+id)*det); c=mix(c,meub*1.5,blk(vec2(h.x,h.z),vec2(sz.x*.5,dp*.5),vec2(sz.x*.27,dp*.20))*.7); } else c=vec3(.78,.76,.72); ao=mix(.55,1.,smoothstep(0.,.55,min(min(h.x,sz.x-h.x),dp-h.z))); }
 else if(t==t2.z){ c=wc; float kast=.45+h11(id*6.1)*(sz.x-.9); float soort=h11(id*9.7);
  if(soort<.38){ float pl=blk(h.xy,vec2(kast,.95),vec2(.48,.95)); vec3 boek=mix(vec3(.10,.07,.05),vec3(h11(floor(h.x*16.)+id),h11(floor(h.x*16.)*3.1+floor(h.y*2.8)),h11(floor(h.x*16.)*5.7+floor(h.y*2.8)))*.34+.05,step(.30,fract(h.y*2.8))*det); c=mix(c,boek,pl); }
  else if(soort<.66){ c=mix(c,wc*.30,blk(h.xy,vec2(kast,1.02),vec2(.46,1.02))); c=mix(c,vec3(.34,.30,.24),blk(h.xy,vec2(kast,1.0),vec2(.38,.96))); } // binnendeur
  else { c=mix(c,vec3(.10,.07,.05),blk(h.xy,vec2(kast,1.55),vec2(.44,.33))); c=mix(c,vec3(h11(id*9.),h11(id*2.9),h11(id*4.2))*.45+.08,blk(h.xy,vec2(kast,1.55),vec2(.39,.28))); c=mix(c,meub,blk(h.xy,vec2(kast,.40),vec2(.70,.28))); } // schilderij boven een dressoir
  ao=mix(.55,1.,smoothstep(0.,.5,min(min(h.x,sz.x-h.x),min(h.y,sz.y-h.y)))); }
 else { c=wc*.88; float z=h.z/dp; c=mix(c,meub*1.2,blk(vec2(z,h.y),vec2(.62,.55),vec2(.22,.55))*step(.45,h11(id*12.3))); ao=mix(.55,1.,smoothstep(0.,.5,min(min(h.y,sz.y-h.y),dp-h.z))); }
 c*=ao*(1.-.45*h.z/dp);
 // meubels op een vlak halverwege de kamer
 float tm=dp*.42/max(rd.z,.02); if(tm<t){ vec2 m=p+rd.xy*tm; float cx=sz.x*(.34+.32*h11(id*13.1)); float soort=h11(id*15.7);
  if(soort<.36){ float zit=max(blk(m,vec2(cx,.30),vec2(.88,.19)),blk(m,vec2(cx,.60),vec2(.74,.20))); float arm=blk(m,vec2(abs(m.x-cx),.40),vec2(0.,.0))+blk(vec2(abs(m.x-cx),m.y),vec2(.90,.38),vec2(.11,.27)); c=mix(c,meub*(.75+.25*step(.02,abs(m.x-cx))),min(zit+arm,1.)); c=mix(c,meub*2.2+.03,blk(vec2(abs(m.x-cx),m.y),vec2(.45,.60),vec2(.20,.14))); } // bank met kussens
  else if(soort<.60){ float tafel=max(blk(m,vec2(cx,.73),vec2(.70,.035)),blk(vec2(abs(m.x-cx),m.y),vec2(.60,.36),vec2(.03,.36))); float stoel=max(blk(vec2(abs(m.x-cx),m.y),vec2(.92,.72),vec2(.035,.34)),blk(vec2(abs(m.x-cx),m.y),vec2(.78,.45),vec2(.17,.03))); c=mix(c,vec3(.13,.075,.040),max(tafel,stoel)); c=mix(c,meub*1.6+.05,step(length((m-vec2(cx,.86))*vec2(1.,1.3)),.12)); } // eettafel
  else if(soort<.80){ c=mix(c,vec3(.035,.035,.04),max(blk(m,vec2(cx,.75),vec2(.014,.75)),blk(m,vec2(cx,.02),vec2(.17,.02)))); float kap=blk(vec2(abs(m.x-cx)+(m.y-1.62)*.5,m.y),vec2(0.,1.62),vec2(.23,.17)); c=mix(c,vec3(.80,.66,.44),kap); } // staande lamp
  else if(soort<.90){ float blad=step(length((m-vec2(cx,.90))/vec2(.34,.52))+(vn(m*17.)-.5)*.7*det,1.); c=mix(c,vec3(.045,.11,.035)*(.6+.8*vn(m*23.)),blad); c=mix(c,vec3(.32,.14,.08),blk(m,vec2(cx,.22),vec2(.17,.22))); } // kamerplant
 }
 vec3 L=vec3(sz.x*.5,sz.y-.55,dp*.45); vec3 d=(h-L)*vec3(1.,1.15,1.); lamp=.30+1.9/(1.+1.1*dot(d,d));
 float kap=smoothstep(1.,.55,length((p+rd.xy*(L.z/max(rd.z,.02))-L.xy)/vec2(.17,.10)))*step(L.z/max(rd.z,.02),t); c=mix(c,vec3(.85,.72,.50),kap); lamp=mix(lamp,2.3,kap);
 lit=step(.58,h11(id*11.3)+.25*(step(.85,h11(id*4.1+floor(uTime/90.+h11(id)*7.)))-.5)*step(.8,h11(id*2.3))); return c;}
void facade(inout vec3 col){
 vec3 N=normalize(vGN); vec3 V=normalize(cameraPosition-vW); if(dot(N,V)<0.)N=-N; vec3 Up=vec3(0,1,0),Tg=normalize(cross(Up,N)); 
 float u=vU.x/100.,v=vU.y/100.-1.,W=vU.z/100.,H=vU.w/100.; int s=int(vS.x+.5); float fl=vS.y,sd=vS.z,bk=vS.w; float side=mod(fl,4.); bool top=mod(floor(fl/8.),2.)>.5,gable=mod(floor(fl/16.),2.)>.5,hoog=mod(floor(fl/64.),2.)>.5; /* hoog: bovenbouw boven een plint die wel ramen heeft (tools/dichtmuren.py) */
 sty(s); float hb=h11(bk*1.37+.3),hs=h11(sd*2.31+.7); float dist=length(vW-uCam)+uIso*22.; float px=max(fwidth(u),fwidth(v))+1e-4;
 vec3 rd=-vec3(dot(V,Tg),dot(V,Up),-dot(V,N)); rd.z=max(rd.z,.02); // z = naar binnen
 // --- wandmateriaal (aangestuurd door echte gevelkleuren en -materialen per straat uit uGevel & uGevelMat)
 float wl=Swall; vec3 wc=brickCol(hb,vY,s); vec2 wuv; vec2 bs=vec2(1.76,.96);
 vec4 gv=gevelK(texture2D(uGevel,${inVak('vW.xz')}));
 vec4 gm=texture2D(uGevelMat,${inVak('vW.xz')});
 if(s==4){ wl=(fract(v/Sfh)<.14)?8.:(hb<.58?9.:8.); wc=wl<8.5?vec3(.55,.54,.51):brickCol(h11(bk*3.),1975.,1); }
 if(s==5){ if(hb<.38){wl=8.;wc=vec3(.60,.58,.54);} } if(s==6){ if(gm.a<=.25&&hb<.45){wl=9.;} else {wl=8.;wc=hb<.75?vec3(.36,.35,.33):vec3(.17,.17,.18);} } if(s==7){ if(hb<.6)wc=vec3(.42,.33,.24); }
 if(s==8){ wc=hb<.45?vec3(.46,.47,.48):hb<.75?vec3(.13,.15,.19):vec3(.52,.51,.47); wl=10.; if(v<.9&&gm.a<=.25){wl=9.;wc=brickCol(.8,1980.,1);} } if(s==9){ if(hs<.45){wl=9.;wc=brickCol(hb,1978.,1);} else wc=mix(vec3(.13,.09,.06),vec3(.26,.20,.14),h11(sd*5.)); }
 if(s==10)wc=vec3(.10,.12,.14); if(s==11)wc=hb<.5?vec3(.56,.55,.52):vec3(.40,.38,.35);
 if(top&&H<3.4&&(s<=3)){ wl=11.; wc=hs<.6?vec3(.58,.57,.54):vec3(.16,.15,.14); }
 if(gm.a>.25&&(s<=8||s==12)&&!(s==4&&wl<8.5)&&!(top&&H<3.4)){ // materiaal uit Street View: stuc, gekeimde baksteen, damwand/metaal, donker paneel, of baksteen
   if(s==1){ wl=(gm.r>.42&&lum(gv.rgb)>.40&&gv.a>.55)?8.:9.; }
   else if(gm.r>.36&&gm.r<.54&&lum(gv.rgb)>.20&&(s<=6||s==12)&&s!=4) wl=8.;
   else if(gm.r>.28&&gm.r<=.36&&lum(gv.rgb)>.20&&s<=5&&s!=4) wl=9.;
   else if(gm.r>=.54&&gm.r<.80&&s>=5) wl=10.;
   else if(gm.r>=.80&&s>=5) wl=8.;
   else if(gm.r<=.24&&s<=7&&s!=4&&hb<.78) wl=9.;
   else if(s==12&&gm.r>.28&&gm.r<.54) wl=8.;
 }
 if(gv.a>.05&&(s<=8||s==12)&&!(s==4&&wl<8.5)&&!(top&&H<3.4)){ float gmW=smoothstep(.12,.52,gv.a)*(s==12?.90:wl>8.5&&wl<9.5?.92:.90); wc=mix(wc,clamp(gv.rgb*(.95+.10*hb),vec3(.028),vec3(.88)),gmW); }
 float sc=wl>8.5&&wl<9.5?1.:0.; wuv=sc>.5?vec2(u,v)/bs:wl>10.5?vec2(u,v)/1.2:wl>9.5?vec2(u,v)/1.:vec2(u,v)/2.4; vec3 a,n; float r; lay(wl,vec2(wuv.x,-wuv.y),a,n,r); n.xy*=smoothstep(65.,8.,dist)*.80;
 col=a/.23*wc*(sc>.5?.92:.88); gR=r;
 if(sc>.5){ vec2 bq=vec2(u/.22,v/.0625); bq.x+=.5*mod(floor(bq.y),2.); float near=smoothstep(48.,10.,dist)*smoothstep(.085,.015,px); vec2 bi=floor(bq),bf=fract(bq); float bh=h21(bi+hb*37.); float isLightBrick=smoothstep(.24,.44,lum(wc)); col*=mix(1.,mix(.82+.34*bh,.92+.14*bh,isLightBrick),.68*near+.22); col=mix(col,col*vec3(1.13,.93,.82),step(.82,h21(bi+3.))*.56*near*(1.-isLightBrick*.85)); if(bh>.955)col*=mix(1.,mix(.60,.86,isLightBrick),near); vec2 e=min(bf,1.-bf)*vec2(.22,.0625); float mo=smoothstep(.0040,.0085,min(e.x,e.y)); vec3 mortBase=mix(vec3(.30,.28,.25),vec3(.48,.46,.42),clamp(lum(wc)*2.4,0.,1.)); vec3 mortCol=mix(mortBase,wc*.90,isLightBrick)*(.82+.30*bh*(1.-isLightBrick*.6))*(s==0?.74:1.); col=mix(col,mortCol,(1.-mo)*(.70*near+.13)); col*=1.-.30*(1.-mo)*step(.5,bf.y)*near; /* de steen erboven werpt een randje schaduw in de voeg */ col*=.89+.22*vn(vec2(u*.55,v*.8)+hb*31.); /* partijen steen */ vec2 bn=vec2(bf.x<.5?-1.:1.,bf.y<.5?-1.:1.)*(1.-smoothstep(.0055,.0135,min(e.x,e.y)))*vec2(step(e.x,e.y),step(e.y,e.x)); n.xy=n.xy*.76+bn*.30*near; gR=mix(gR,.94,(1.-mo)*near);
  if(s<=3&&v<.34&&v>=0.){ float tras=smoothstep(.36,.28,v); col=mix(col,col*vec3(.62,.58,.56),tras*.82); gR=mix(gR,.84,tras*.4); } } gMet=wl>9.5&&wl<10.5?.35:0.;
 if(wl<8.5&&s!=10){ vec2 pn=vec2(fract(u/3.6),fract(v/Sfh)); float j=min(min(pn.x,1.-pn.x)*3.6,min(pn.y,1.-pn.y)*Sfh); col*=mix(.55,1.,smoothstep(.008,.02+px,j)); }
 // vervuiling: druip en opspattend vuil
 if(!top&&W>1.){ float dr=smoothstep(1.3,.05,H-v)*smoothstep(.42,.85,vn(vec2(u*4.5+sd*7.,v*.6))); col*=1.-.24*dr; float alg=smoothstep(.75,.0,v)*smoothstep(.55,.85,fbm(vec2(u*.8+sd*3.,v*2.5))); col=mix(col,col*vec3(.72,.86,.58),alg*.7); }
 col*=.84+.26*fbm(vec2(u*.7+sd,v*.22)); col*=mix(.72,1.,smoothstep(-.1,.9,v+.25*vn(vec2(u*2.,1.)))); if(sc>.5&&vY<1995.){float gr=smoothstep(1.4,0.,v)*fbm(vec2(u*1.3,v*2.)+sd); col=mix(col,vec3(.05,.06,.035),gr*.35);}
 vec3 nt=n;
 // --- raam- en deurindeling (gespiegelde Nederlandse rijtjeshuis-stramienen, kopgevels met ramen & bovenlichten)
 float Hw=H; float nF=max(1.,floor((Hw+.45)/Sfh)); float rL=Hw-nF*Sfh; bool laag=s<=5&&!top&&rL>1.45; if(laag)nF+=1.; /* lage bovenlaag onder een lage goot: ook daar ramen, op maat (zelfde regel in gevel.js) */ float fi=floor(v/Sfh); float vf=v-fi*Sfh; float marg=W<Ssp*1.4?0.1:.35; float n0=floor((W-2.*marg)/Ssp+.35); float nc=max(1.,n0); float cw=(W-2.*marg)/nc; float ci=floor((u-marg)/cw); float x=u-marg-ci*cw;
 float ww=min(Sww,cw-.28),wh=Swh,sl=Ssill; if(s==6||s==10||s==11){ww=cw-(s==11?.12:.08);} bool win=side>.5&&W>1.35&&v>0.&&v<nF*Sfh&&ci>=0.&&ci<nc&&Sww>.1; if(top){win=hoog?win&&fi*Sfh>4.6:W>1.5&&H>1.1&&H<9.; if(H<3.4){sl=.35+max(0.,v-vf);nF=1.;fi=0.;vf=v; float b0=vU.w; }}
 float cid=ci+fi*17.+sd*131.; float hc=h11(cid*.731);
 if(s==1){ if(side>1.5&&fi<.5){ if(mod(ci,2.)<.5||hb<.55){wh=1.58;sl=.56;}else{wh=2.02;sl=.14;} } if(mod(ci+floor(hb*2.),2.)>.5&&fi>.5&&hb>.35){ww*=.55;} if(fi<.5&&side<1.5){ww=min(2.4,cw-.3);wh=1.5;sl=.72;} }
 bool gableSide=gable&&s<=3&&side>.5&&side<1.5&&W>4.2;
 if(gable&&s<=3){
   if(gableSide&&v<H-.1&&fi<nF){ /* straatzijde kopgevel: gewone ramen op begane grond */ }
   else if(gableSide&&v>=H+.1){
     float slopeLim=max(0.,W*.5-(v-H)*.78-.35);
     if(v<H+2.05){
       float vx=v-(H+.45);
       if(W>5.4){
         float wx=(u<W*.5)?(W*.5-.95):(W*.5+.95); float gw=1.05,gh=1.25;
         win=abs(u-W*.5)<slopeLim&&abs(u-wx)<gw*.5+.02&&vx>-.02&&vx<gh+.02;
         if(win){ ww=gw; wh=gh; sl=0.; cw=gw; x=u-(wx-gw*.5); vf=vx; cid=sd*131.+50.+(u<W*.5?1.:2.); hc=h11(cid*.731); }
       } else {
         float gw=1.30,gh=1.25;
         win=abs(u-W*.5)<slopeLim&&abs(u-W*.5)<gw*.5+.02&&vx>-.02&&vx<gh+.02;
         if(win){ ww=gw; wh=gh; sl=0.; cw=gw; x=u-(W*.5-gw*.5); vf=vx; cid=sd*131.+53.; hc=h11(cid*.731); }
       }
     } else {
       float aw=.48,ah=.88,vx=v-(H+2.25);
       float peakOk=step(.35,W*.5-(H+3.13-H)*.78);
       win=peakOk>.5&&abs(u-W*.5)<min(slopeLim,aw*.5+.02)&&vx>-.02&&vx<ah+.02;
       if(win){ ww=aw; wh=ah; sl=0.; cw=aw; x=u-(W*.5-aw*.5); vf=vx; cid=sd*131.+60.; hc=h11(cid*.731); }
     }
   } else { win=win&&nc>=1.&&ci==floor(nc*.5)&&hs>.45&&v<H-.1; ww=.75; wh=1.; sl=1.05; }
 }
 if(s==7&&fi>.5){ win=win&&(hb<.45||H>7.8); ww=min(1.7,cw-.5); wh=1.6; sl=1.2; } if(s==8){ win=win&&hc>.35&&side<2.5; }
 if(s==9)win=false;
 bool door=false; float dw=1.02; float dx=0.,lu=u,hw=W,hi=0.;
 vec3 fc=vec3(Sframe*.66); if(s==1&&hb<.42)fc=vec3(.16,.09,.055); if(s==2&&hb>.6)fc=vec3(.05,.10,.075); if(gm.a>.30&&s<=6){ vec3 svFc=gm.g<.34?vec3(.055,.060,.065):gm.g<.62?vec3(.18,.11,.07):vec3(.64,.63,.59); fc=mix(fc,svFc,gm.a*.58); }
 bool isBay=!top&&side>.5&&side<1.5&&s<=3&&W>3.2&&!gable;
 if(isBay){
   float nH=W>8.2?max(1.,floor(W/5.4+.35)):1.; hw=W/nH; hi=min(nH-1.,max(0.,floor(u/hw))); lu=u-hi*hw;
   bool doorL=mod(hi+step(.5,hs),2.)<.5; dx=doorL?.48:hw-.48-dw;
   float a0=doorL?dx+dw+.26:.30, a1=doorL?hw-.30:dx-.26;
   float w0=min(a1-a0,s==0?1.65:2.65), c0=(a0+a1)*.5;
   cid=hi*29.+fi*17.+sd*131.; hc=h11(cid*.731);
   if(fi<.5){
     if(lu>dx-.09&&lu<dx+dw+.09&&v<2.54){ win=false; door=true; }
     else {
       if(w0>.7&&abs(lu-c0)<w0*.5+.02&&v>0.&&v<Sfh){ ww=w0; cw=w0; x=lu-(c0-w0*.5); sl=s==0?.72:.64; wh=s==0?1.68:1.56; win=true; } else win=false;
     }
   } else if(v<nF*Sfh){
     if(s==1&&hb>.65){
       float rw=min(hw-.6,max(w0,2.9));
       if(abs(lu-c0)<rw*.5+.02){ ww=rw; cw=rw; x=lu-(c0-rw*.5); sl=.88; wh=1.32; win=true; } else win=false;
     } else {
       float mw=min(w0*.92,s==0?1.35:2.15), dc=dx+dw*.5, lw=min(dw+.04,1.05);
       if(abs(lu-c0)<mw*.5+.02){ ww=mw; cw=mw; x=lu-(c0-mw*.5); sl=Ssill; wh=Swh; win=true; }
       else if(hw>=4.4&&abs(lu-dc)<lw*.5+.02){ ww=lw; cw=lw; x=lu-(dc-lw*.5); sl=Ssill+(s==0?0.:.05); wh=Swh*.92; cid+=7.; hc=h11(cid*.731); win=true; }
       else win=false;
     }
   }
 }
 if(s==9&&side<1.5&&side>.5){ // garagedeur voor brede garages; losse houten bergingdeur voor voortuinbergingen
   if(v>H-.22&&v<H+.02){ col=hs<.5?vec3(.05,.055,.06):vec3(.16,.155,.145); gR=.45; nt=vec3(0.,0.,1.); }
   else if((W>4.2||(W>3.0&&hs<.35))&&v<2.12&&v>.03&&u>.25&&u<W-.25){
     float r0=fract(v/.42); vec3 gc=hs<.5?vec3(.55,.54,.51):h11(sd*4.)<.5?vec3(.08,.16,.10):vec3(.10,.13,.22); col=gc*(.9+.2*vn(vec2(u,v)*2.)); col*=smoothstep(0.,.05,r0)*.35+.65; nt=vec3(0.,(r0<.07?.5:0.),1.); gR=.42;
   } else if(W>1.6&&v>.02&&v<2.10){
     float sdw=.92, sdx=hs<.5?.35:W-.35-sdw;
     if(u>sdx-.07&&u<sdx+sdw+.07){
       if(u<sdx||u>sdx+sdw||v>2.04||v<.05){ col=vec3(.54,.53,.50); gR=.48; nt=vec3(0.,0.,1.); }
       else {
         float pl=fract((u-sdx)/.11); vec3 sc_=hs<.35?vec3(.055,.115,.072):hs<.68?vec3(.045,.050,.056):vec3(.18,.11,.062);
         col=sc_*(.84+.16*smoothstep(.0,.08,pl)); gR=.44; nt=vec3(0.,0.,1.);
         if(abs(u-(sdx+sdw-.11))<.035&&abs(v-.98)<.05){ col=vec3(.58,.60,.62); gMet=.9; gR=.28; }
       }
     }
   }
 }
 if(s==12){ float ax=abs(x-cw*.5)/(ww*.5); float topc=sl+wh-ww*.5; if(vf>topc&&length(vec2((x-cw*.5),vf-topc))>ww*.5)win=false; }
 if(laag&&!door&&fi>nF-1.5&&v<H){ float kl=min(1.,(rL-.24)/(sl+wh)); sl*=kl; wh*=kl; }
 float x0=(cw-ww)*.5; vec2 q=vec2(x-x0,vf-sl); // positie in raamopening
 if(door){
   vec2 dl=vec2(lu-dx,v);
   if(dl.y<.06){ col=vec3(.24,.24,.23); gR=.55; nt=vec3(0.,.35,1.); }
   else if(dl.x<.0||dl.x>dw||dl.y>2.46||(dl.y>2.06&&dl.y<2.14)){ col=fc*(.92+.1*vn(dl*6.)); gR=.42; nt=vec3(0.,0.,1.); }
   else if(dl.y>=2.14){ // glazen bovenlicht boven de voordeur
     vec2 bq=vec2(dl.x/dw,(dl.y-2.14)/.32); float ed=min(min(bq.x,1.-bq.x)*dw,min(bq.y,1.-bq.y)*.32);
     col=vec3(.018,.026,.034); gR=.05; gGl=.65; nt=vec3(0.,0.,1.); gEm+=vec3(1.,.78,.48)*uNight*.45*(.4+.6*step(.4,hs));
     if(ed<.03){ col=fc*.72; gR=.4; gGl=0.; }
   } else { // deurblad met bossingpanelen, smalle glasstrook, brievenbus & klink
     vec2 d=vec2(dl.x/dw,(dl.y-.06)/2.0); float dh=h11(bk*7.+hi*3.1);
     vec3 dc=dh<.24?vec3(.042,.115,.064):dh<.44?vec3(.032,.052,.118):dh<.62?vec3(.048,.052,.056):dh<.76?vec3(.18,.105,.058):dh<.90?vec3(.50,.49,.46):vec3(.165,.028,.024);
     if(s==3)dc=dh<.5?vec3(.040,.044,.048):vec3(.15,.09,.055);
     col=dc; gR=.36; nt=vec3(0.,0.,1.);
     float edgeSh=smoothstep(0.,.07,min(dl.x,dw-dl.x))*smoothstep(0.,.08,2.06-dl.y); col*=mix(.62,1.,edgeSh);
     if(d.y>.10&&d.y<.36&&abs(d.x-.5)<.32){ float bd=min(min(abs(d.x-.18),abs(d.x-.82)),min(abs(d.y-.10),abs(d.y-.36))); col*=mix(.74,1.,smoothstep(.005,.025,bd)); }
     if(d.y>.52&&d.y<.88&&abs(d.x-.5)<.22){
       float gb=min(min(d.x-.28,.72-d.x),min(d.y-.52,.88-d.y));
       if(gb<.025){ col=fc*.9; gR=.42; }
       else { col=vec3(.018,.026,.032); gR=.05; gGl=.55; gEm+=vec3(1.,.76,.46)*uNight*.38*step(.45,hs); }
     }
     if(abs(d.y-.41)<.018&&abs(d.x-.5)<.15){ col=vec3(.56,.58,.60); gMet=.9; gR=.28; }
     if(d.x>.84&&d.x<.91&&abs(d.y-.46)<.032){ col=vec3(.62,.64,.66); gMet=1.; gR=.22; }
   }
   if(dl.y>2.52&&dl.y<2.70&&dl.x>-.10&&dl.x<dw+.10&&s<=3){ float rk=fract(dl.x/.062); col=wc*(.76+.28*step(.14,rk)); }
 }
 else if(win){ float ax=px*.8; float inx=smoothstep(-ax,ax,min(q.x,ww-q.x)),iny=smoothstep(-ax,ax,min(q.y,wh-q.y)); float m=inx*iny;
  if(m>.01){ float rv=(s==10||s==6||s==7)?.05:(s<=3?.135:.11); vec2 g=q+rd.xy/rd.z*rv; vec3 wcCol; float wr=.4; vec3 wn=vec3(0,0,1);
   vec3 zl=vec3(dot(uSun,Tg),dot(uSun,Up),dot(uSun,N)); if(zl.z>.02){ vec2 so=zl.xy/zl.z*rv; float sw=.012+px; float sx=so.x>0.?smoothstep(-sw,sw,ww-g.x-so.x):smoothstep(-sw,sw,g.x+so.x),sy=smoothstep(-sw,sw,wh-g.y-so.y); gSh=mix(1.,sx*sy,m); }
   bool rev=g.x<0.||g.y<0.||g.x>ww||g.y>wh;
   if(rev){ gSh=1.; wcCol=(g.y<0.)?vec3(.33,.32,.30):col*.62; wr=.8; if(g.y>wh)wcCol*=.40; wn=g.y<0.?vec3(0.,.9,.45):g.x<0.?vec3(.9,0.,.45):g.x>ww?vec3(-.9,0.,.45):vec3(0.,-.9,.45); }
   else { float fw=s==10?.035:.072; float mu=1e3; float mm=.5*ww;
    if(s==0){ float mx=abs(g.x-mm),my=abs(g.y-wh*.68); mu=min(mx,my); if(ww>1.1&&g.y>wh*.68)mu=min(mu,abs(g.y-wh*.84)); }
    else if(s==7||s==6||s==10||s==11){ mu=1e3; }
    else if(s<=3&&ww>1.45){ float sp=hc<.5?ww*.63:ww*.37; float mv=abs(g.x-sp); bool inCas=hc<.5?(g.x>sp):(g.x<sp); float mh=(inCas||s==1)?abs(g.y-wh*.72):1e3; mu=min(mv,mh); }
    else if(s<=3&&ww>.95){ mu=abs(g.y-wh*.70); }
    else if(ww>1.7){ float mx=hc<.5?ww*.33:ww*.67; mu=abs(g.x-mx); }
    else if(ww>1.05&&hc>.5){ mu=abs(g.x-mm); }
    float ed=min(min(g.x,ww-g.x),min(g.y,wh-g.y)); float fr=1.-smoothstep(fw-ax,fw+ax,min(ed,mu+.028)); float dg=min(ed,mu+.028)-fw; float rub=smoothstep(.011+ax,.004,dg)*step(0.,dg)*(1.-smoothstep(.004,.02,px)); vec2 bv=vec2(0.); if(fr>.5&&ed<fw&&ed>fw-.020&&px<.02){ bv=ed==g.x?vec2(1.,0.):ed==ww-g.x?vec2(-1.,0.):ed==g.y?vec2(0.,1.):vec2(0.,-1.); }
    float det=smoothstep(.055,.018,px); float lit,lamp; vec2 rs=vec2(max(cw,2.6),2.6); vec3 rm=room(rd,vec2(g.x+(rs.x-ww)*.5,min(g.y+sl,2.5)),rs,cid+.5,det,lit,lamp);
    float cur=h11(cid*1.9); vec3 day=(uAmb*.60+uSunCol*.06)*.36; float drap=0.,vitr=0.;
    if(s<=5){
      float cwid=cur<.35?.15:cur<.55?.28:.0; float neem=.72+.55*smoothstep(.0,.7,abs(g.y/wh-.38)); /* opgebonden: in het midden ingesnoerd */ cwid*=neem*(.75+.5*h11(cid*7.3)); drap=min(step(g.x/ww,cwid)+step(1.-cwid,g.x/ww),1.);
      if(cur>.86)drap=step(.48,g.y/wh);
      if(s<=3&&cur>.22&&cur<.72)vitr=1.;
    }
    vec3 cc=mix(vec3(.62,.60,.55),mix(vec3(.10+.42*h11(cid*3.)),vec3(h11(cid*3.),h11(cid*5.)*.85,h11(cid*6.)*.75)*.45+.08,.38),step(.6,h11(cid*8.)))*(.80+.20*sin(g.x*36.+2.2*sin(g.x*13.+cid))*det); // plooien van ongelijke breedte
    if(vitr>.5){ vec3 vCol=vec3(.60,.59,.55)*(.90+.10*sin(g.x*31.+2.*sin(g.x*9.+cid*3.))*det); float dicht=.52+.20*h11(cid*5.7); dicht*=1.-.8*step(.7,h11(cid*9.9))*step(abs(g.x/ww-.5),.10+.12*(1.-g.y/wh)); /* soms een kier */ dicht+=.20*step(g.y,.09)*det; rm=mix(rm,vCol,dicht); }
    rm=mix(rm,cc,drap);
    float on=lit*smoothstep(.25,.7,uNight+h11(cid*4.4)*.35-.12); if(s==7&&fi<.5){on=max(on,max(.10,smoothstep(.01,.30,uNight))*.9);rm=mix(rm,rm*1.6,.6);} if(s==11||s==6)on*=.8; vec3 lc=mix(vec3(1.,.70,.40),vec3(1.,.90,.74),h11(cid*6.1));
    vec3 ins=rm*day+rm*lc*on*(drap>.5?.55:mix(lamp,1.,vitr*.6));
    ins+=vec3(.10,.17,.30)*(.55+.45*vn(vec2(uTime*3.1,cid)))*step(.91,h11(cid*12.7))*(1.-on)*(1.-drap*.8)*smoothstep(.45,.9,uNight); // blauw licht van een televisie
    if(s<=3&&det>.0){ vec2 vp=g+rd.xy/rd.z*.12-vec2(0.,fw); float vk=floor(vp.x/.55); float vr=h11(vk*7.3+cid*13.1); if(vr>(fi<.5?.50:.74)&&vp.y>-.02&&vp.y<.55){ // planten en vazen in de vensterbank
        float vx=(vk+.30+.40*h11(vr*31.))*.55, hg=.07+.12*h11(vr*17.); float pot=blk(vp,vec2(vx,.06),vec2(.055+.03*h11(vr*3.),.06)); float blad=step(length((vp-vec2(vx,.12+hg))/vec2(.12,hg+.025))+(vn(vp*34.+cid)-.5)*1.5,1.)*step(vr,.88); float vaas=step(.88,vr)*step(length((vp-vec2(vx,.20))/vec2(.085,.13)),1.);
        float doe=min(pot+blad+vaas,1.)*det; vec3 pk=vr<.66?vec3(.36,.345,.32):vr<.82?vec3(.24,.085,.042):vec3(.045,.05,.055); pk*=.75+.35*smoothstep(-.06,.05,vp.x-vx); pk=mix(pk,vec3(.022,.066,.018)*(.35+1.5*vn(vp*47.)),blad*(1.-pot)); ins=mix(ins,pk*(day*2.1+lc*on*.10),doe); } }
    ins*=1.-.42*smoothstep(.085,.0,wh-g.y-fw)*det; ins*=1.-.22*smoothstep(.05,.0,dg)*det; // het glas ligt terug in het kozijn: schaduwrand
    wcCol=vec3(.012,.020,.028); wr=.032+.015*hc; float pane=floor(cid)+step(ww*.5,g.x)*.37; wn=normalize(vec3((h11(pane*3.7)-.5)*.022+(vn(g*1.3+cid)-.5)*.020+(g.x/ww-.5)*.012,(h11(pane*5.1)-.5)*.018+(vn(g*1.3+cid+31.)-.5)*.020+(g.y/wh-.5)*.012,1.));
    float lam=(s==6||s==11||s==5||(s<=3&&cur>=.72&&cur<=.86))&&h11(cid*2.3)<.65?step(wh*(s<=3?.22:1.-h11(cid*9.1)*.85),g.y):0.;
    if(lam>.5){ float lf=fract(g.y/.048); vec3 lCol=s<=3?vec3(.54,.53,.50):vec3(.60,.59,.56); ins=mix(ins,lCol*(.50+.55*lf)*day*2.2*(1.-.45*smoothstep(.02,.0,abs(g.x-ww*.5))),.88); vitr=1.; }
    if(s==10){ // Stadshuis: gezeefdrukt driehoekspatroon in blauw en grijs op het buitenglas
      vec2 tp=vec2(u,v)*mat2(1.,0.,-.577,1.155)/2.4; vec2 ti=floor(tp),tf=fract(tp); float up=step(1.,tf.x+tf.y); float th=h21(ti*1.7+up*13.); vec3 tc=th<.30?vec3(.20,.34,.46):th<.55?vec3(.42,.48,.52):th<.72?vec3(.08,.17,.27):vec3(0.); float te=th<.72?.62:0.; float edg=min(min(tf.x,tf.y),abs(tf.x+tf.y-1.)); te*=smoothstep(.02,.03,edg); { vec2 rq=fract(vec2(u+v,u-v)/.019)-.5; te*=mix(1.,.22+1.30*smoothstep(.37,.31,length(rq)),smoothstep(.0070,.0025,px)); } wcCol=mix(wcCol,tc*.55,te); ins*=1.-te*.75; wr=mix(wr,.16,te); }
    float fre=mix(.82,.96,vitr)*(1.-pow(1.-clamp(dot(N,V),0.,1.),4.)); gEm+=ins*(1.-fr)*(1.-rub)*m*fre; gGl=(1.-fr)*(1.-rub)*m*(s<=3?mix(.80,.46,vitr):1.); wcCol=mix(wcCol,fc*(.92+.12*vn(g*vec2(9.,2.))),fr); wcCol=mix(wcCol,vec3(.012),rub); wr=mix(wr,.42,max(fr,rub)); if(fr>.5&&dot(bv,bv)>.1)wn=normalize(vec3(bv*.8,1.)); if(fr>.5)gMet=0.;
    float ao=smoothstep(0.,.16,wh-g.y)*smoothstep(0.,.08,min(g.x,ww-g.x)); wcCol*=mix(.45,1.,ao); }
   col=mix(col,wcCol,m); gR=mix(gR,wr,m); nt=normalize(mix(nt,wn,m)); gMet*=1.-m; }
  // lekstrepen onder de hoeken van de dorpel
  if(q.y<-.08&&q.y>-1.25&&s!=10&&s!=6&&s!=11){ float ex=min(abs(q.x+.02),abs(q.x-ww-.02)); float st=smoothstep(.13,.0,ex)*(.5+.7*vn(vec2(u*34.,v*1.3)))*smoothstep(-1.25,-.12,q.y); col*=1.-.42*st*step(.25,hc); }
  // raamdorpel en rollaag/latei boven alle woonramen
  if(q.y<0.&&q.y>-.075&&q.x>-.06&&q.x<ww+.06&&s!=10&&s!=6){ col=(s==0||s==2)?vec3(.34,.33,.31):vec3(.20,.11,.08); gR=.6; nt=vec3(0,.35,1); } if(q.y<-.075&&q.y>-.16&&q.x>-.04&&q.x<ww+.04)col*=.62;
  if(s<=3&&q.y>wh&&q.y<wh+.20&&q.x>-.08&&q.x<ww+.08){ if(s==0||s==2){ float rk=fract(q.x/.062); col*=.76+.34*step(.14,rk); } else { col=mix(col,vec3(.42,.41,.38),.55); gR=.72; } } }
 // --- extra's per stijl
 if(s==1&&side>.5&&!top&&!gable&&W>2.6&&fi>.5&&v<nF*Sfh){ // Nieuwegeinse jaren-70/80 borstwerings- en rabatpanelen (uitgelijnd op huisstramien)
   float pan=isBay?step(vf,sl-.02)*step(.04,vf)*step(.28,lu)*step(lu,hw-.28):step(vf,sl-.02)*step(.04,vf)*step(.18,x)*step(x,cw-.18);
   if(pan>.5&&hb<.92){ vec3 pc=(hb<.62||gm.g>.46)?vec3(.68,.66,.62):hb<.82?vec3(.07,.075,.08):hb<.90?vec3(.055,.088,.064):vec3(.18,.115,.070); float rb=smoothstep(.0,.022,fract(v/.14)); col=pc*(.78+.22*rb); gR=hb>=.90?.68:.50; nt=normalize(vec3(0.,(1.-rb)*.35,1.)); } }
 if(s==4&&side<1.5&&side>.5&&v<nF*Sfh&&fi>.5){ // galerij/balkon: witte betonband, kleurpanelen en hekwerk
   if(vf<1.05&&vf>.06){ float bar=step(.45,fract(u/.11)); vec3 pc=hb<.28?vec3(.58,.58,.55):hb<.52?vec3(.12,.22,.32):hb<.76?vec3(.45,.28,.12):vec3(.06,.12,.08); if(hb<.62){col=mix(col,pc,.92);gR=.48;gEm*=.1;} else if(bar>.5||vf>.98){col=vec3(.22);gR=.4;gEm*=.2;} } if(vf>Sfh-.42)col*=.42; }
 if(s==5&&side<1.5&&fi>.5&&v<nF*Sfh&&mod(ci,2.)<.5){ if(vf<1.05&&vf>.05){ float bar=step(.5,fract(u/.1)); if(bar>.5||vf>1.){col=vec3(.03);gR=.35;gEm*=.25;} } if(vf<.05)col=vec3(.4); }
 if(s==7&&v>3.25&&v<3.95&&side>.5&&W>3.){ vec3 sg=mix(vec3(.10,.105,.11),vec3(.30,.29,.27),h11(sd*3.)); col=sg; gR=.35; nt=vec3(0,0,1); gEm+=sg*uNight*.12; }
 bool open=mod(floor(fl/32.),2.)>.5; // de muur loopt boven H door: geen goot, geen schaduwrand
 if(s!=9&&v>H-.16&&v<H+.02&&!gable&&W>1.&&!top&&!open){ col=s<=3?vec3(.52,.51,.48):vec3(.20,.20,.21); gR=.5; nt=vec3(0,0,1);} // goot / daktrim
 if(!open)col*=mix(.80,1.,smoothstep(0.,.55,H-v)); // schaduwrand onder overstek
 if(s<=3&&abs(u-.07)<.045&&!top&&side<2.5&&v>0.){col=vec3(.30);gR=.45;nt=normalize(vec3((u-.07)*16.,0,1));} // regenpijp
 gR=mix(gR,gR*.72,uWet*.5); col*=mix(1.,.80,uWet); gNw=normalize(Tg*nt.x+Up*nt.y+N*max(nt.z,.2)); }`;
// ================= DAKEN: pannen, bitumen, grind, sedum en staal, met de kleur uit de luchtfoto
const DAK = /* glsl */`
vec3 dk(float c){ return pow(vec3(floor(c/2048.)/31.,floor(mod(c,2048.)/32.)/63.,mod(c,32.)/31.),vec3(2.2)); }
void roof(inout vec3 col){ vec3 p=dk(vY); float u=vU.x/100.,v=vU.y/100.,W=vU.z/100.,H=vU.w/100.,hel=vS.y/3.,hb=h11(vS.w*1.37+.3),hs=h11(vS.z*2.31+.7); vec3 N=normalize(vGN); if(N.y<0.)N=-N; float dist=length(vW-uCam)+uIso*22.; vec3 a,n; float r; int s=int(vS.x+.5); float gl=lum(p);
 if(vK>1.5&&!(s>5&&hel<24.)&&hel>9.){ // dakpannen, rijen evenwijdig aan de goot
  vec2 h=normalize(vec2(N.x,N.z)+1e-5); vec3 Tg=vec3(-h.y,0.,h.x),D=normalize(cross(N,Tg)); if(D.y>0.)D=-D; vec2 q=vec2(u,-v); lay(12.,q/vec2(1.2,1.36),a,n,r); float pan=smoothstep(140.,20.,dist); float wm=p.r/max(p.b,.01); vec4 gmr=texture2D(uGevelMat,${inVak('vW.xz')}); vec3 tc=panKleur(wm); tc=mix(tc,p*.62,.18); float ti=h21(floor(q/vec2(.30,.34))); col=tc*(lum(a)/.21)*(.80+.40*ti*pan);
  col*=mix(1.,.55,smoothstep(.80,.92,h21(floor(q/vec2(.30,.34))+7.))*.7*pan); float fijn=smoothstep(.075,.022,max(fwidth(u),fwidth(v))); float rij=fract(q.y/.34),kol=fract(q.x/.30); col*=1.-.42*fijn*smoothstep(.22,.0,rij); col*=1.+.16*fijn*smoothstep(.72,.98,rij); col*=1.+.13*fijn*sin(kol*6.283); /* golfpannen: schaduw onder elke rij, licht op de bol */ col*=.86+.24*fbm(vec2(u*1.3+hs*40.,v*.35)); float moss=smoothstep(.55,.80,fbm(vW.xz*.6+vS.w))*smoothstep(.3,-.9,N.z); col=mix(col,vec3(.075,.095,.035)*(.6+lum(a)*2.),moss*.55); gR=r; float rd=H-v; // nokvorst en onderste rij
  if(rd<.17&&hel>14.){ float k=(rd-.08)/.09; n=vec3(0.,k*.8,.7); col=tc*(.85+.3*h11(floor(u/.33)))*mix(.45,1.,smoothstep(.0,.02,abs(fract(u/.33)-.5)*.33)); gR=.7; } if(v<.06){col*=.55;} n.xy*=pan; n.x+=.34*fijn*cos(kol*6.283); gNw=normalize(Tg*n.x-D*n.y+N*n.z); }
 else if(vK>1.5||(s==8&&hb<.45)){ // stalen dak met felsnaden
  float z=fract(u/.50)-.5; col=mix(vec3(.30,.31,.32),p*.9,.55)*(.85+.25*fbm(vec2(u*.4,v*.15)+hs*30.)); float nd=smoothstep(.055,.02,abs(z))*smoothstep(90.,15.,dist); col*=1.-.35*nd; n=vec3(sign(z)*nd*.7,0.,1.); gR=.42; gMet=.55; vec2 h=normalize(vec2(N.x,N.z)+vec2(1e-4,0.)); vec3 Tg=vec3(-h.y,0.,h.x); gNw=normalize(N+Tg*n.x); }
 else { float e=min(min(u,W-u),min(v,H-v)); bool veg=hb>.93||(p.g>max(p.r,p.b)*1.06&&gl<.3); vec2 uw=vec2(u,v);
  if(veg&&e>.45){ lay(7.,vW.xz/2.2,a,n,r); col=mix(a*vec3(.9,.95,.45),vec3(.24,.075,.045)*(a.g*5.),smoothstep(.45,.62,fbm(vW.xz*.4+hb*9.))); }
  else if((hb<.30&&gl>.08)||veg){ lay(5.,uw/1.6,a,n,r); col=a*mix(vec3(1.),p/max(gl,.02),.35)*mix(.45,.85,smoothstep(.06,.35,gl))*(.8+.4*fbm(uw*.3+hs*20.)); }
  else { lay(13.,uw/2.,a,n,r); col=mix(vec3(.045),vec3(.22,.215,.205),smoothstep(.10,.50,gl))*mix(vec3(1.),p/max(gl,.02),.25)*(lum(a)/.2); float bn=fract(u)-.5; col*=1.-.35*smoothstep(.03,.0,abs(bn))*smoothstep(120.,30.,dist); col*=.90+.20*h21(vec2(floor(u+.5),floor(v/6.+hs*3.))); }
  vec2 lap=floor(uw/vec2(2.7,1.6)+hb*9.); col*=1.-.16*step(.90,h21(lap))+.10*step(h21(lap+5.),.06); col*=mix(.76,1.,smoothstep(.12,1.1,e+.5*vn(uw*1.7))); /* reparatielappen en vuil langs de rand */
  float pud=smoothstep(.62,.74,fbm(vW.xz*.16+hb*20.)); col*=1.-.32*pud; col*=.86+.24*fbm(uw*.12+hs*9.); r=mix(r,.22,pud*max(uWet,.25)); n.xy*=.8*(1.-pud*uWet); if(e<.14&&W>3.&&H>3.){ col=hs<.5?vec3(.42,.42,.41):vec3(.07,.07,.075); r=.45; n=vec3(0.,0.,1.); } else if(e<.42&&W>3.&&H>3.){ col*=.72; } gNw=normalize(vec3(n.x,1.,-n.y)); gR=r; }
 col*=mix(1.,.68,uWet); gR=mix(gR,gR*.5,uWet); }
`;
const VER = /* glsl */`
vec3 dk(float c){ return pow(vec3(floor(c/2048.)/31.,floor(mod(c,2048.)/32.)/63.,mod(c,32.)/31.),vec3(2.2)); }
float blok(float x,float b,float w){ float p=max(w,1e-4); return clamp((b*.5-abs(x))/p+.5,0.,1.); } // vlakje met breedte b, gemiddeld over w
void ver(inout vec3 col){ int s=int(vS.x+.5); float hb=h11(vS.w*1.37+.3),hs=h11(vS.z*2.31+.7); vec4 gmv=texture2D(uGevelMat,${inVak('vW.xz')}); if(vK>.5){ vec3 p=dk(vY); float gl=lum(p),v=vU.y/100.,H=vU.w/100.; col=p*mix(.72,.55,smoothstep(.2,.6,gl)); if(vK>1.5){ float wm=p.r/max(p.b,.01); vec3 tc=panKleur(wm); col=mix(tc,p*.62,.18); col*=.9+.2*h21(floor(vec2(vU.x,vU.y)/vec2(140.,68.))); } col*=.88+.22*fbm(vU.xy*.004+hs*9.); col*=mix(1.,.7,uWet); gR=mix(.88,.5,uWet); return; }
 float u=vU.x/100.,v=vU.y/100.-1.,W=vU.z/100.,H=vU.w/100.,fl=vS.y,sd=vS.z,side=mod(fl,4.); bool top=mod(floor(fl/8.),2.)>.5,gable=mod(floor(fl/16.),2.)>.5,hoog=mod(floor(fl/64.),2.)>.5; /* hoog: bovenbouw boven een plint die wel ramen heeft (tools/dichtmuren.py) */ sty(s); vec3 wc=brickCol(hb,vY,s); vec4 gv=gevelK(texture2D(uGevel,${inVak('vW.xz')})); if(s==4)wc=mix(vec3(.55,.54,.51),wc,.55); if(s==5&&hb<.38)wc=vec3(.60,.58,.54); if(s==6&&hb>=.45)wc=hb<.75?vec3(.36,.35,.33):vec3(.17,.17,.18); if(s==7&&hb<.6)wc=vec3(.42,.33,.24); if(s==8)wc=hb<.45?vec3(.46,.47,.48):hb<.75?vec3(.13,.15,.19):vec3(.52,.51,.47); if(s==9&&hs>=.45)wc=vec3(.18,.13,.09); if(s==10)wc=vec3(.10,.12,.14); if(s==11)wc=hb<.5?vec3(.56,.55,.52):vec3(.40,.38,.35); if(top&&H<3.4&&s<=3)wc=hs<.6?vec3(.58,.57,.54):vec3(.16,.15,.14); if(gv.a>.05&&(s<=8||s==12)&&!(top&&H<3.4))wc=mix(wc,clamp(gv.rgb*(.95+.10*hb),vec3(.035),vec3(.88)),smoothstep(.12,.52,gv.a)*.90); col=wc*(.80+.28*fbm(vec2(u*.5+sd,v*.4)));
 float px=max(fwidth(u),fwidth(v)); float nF=max(1.,floor((H+.45)/Sfh)),rL=H-nF*Sfh; if(s<=5&&!top&&rL>1.45){ nF+=1.; if(v>(nF-1.)*Sfh){ float kl=min(1.,(rL-.24)/(Ssill+Swh)); Ssill*=kl; Swh*=kl; } } float fi=floor(v/Sfh),vf=v-fi*Sfh,marg=W<Ssp*1.4?.1:.35,nc=max(1.,floor((W-2.*marg)/Ssp+.35)),cw=(W-2.*marg)/nc,ci=floor((u-marg)/cw),x=u-marg-(ci+.5)*cw; float ww=min(Sww,cw-.28); if(s==6||s==10||s==11)ww=cw-.1; float wn=(side>.5&&W>1.35&&v>0.&&v<nF*Sfh&&ci>=0.&&ci<nc&&Sww>.1&&(!top||hoog&&fi*Sfh>4.6)&&!gable&&s!=9)?1.:0.; float m=wn*blok(x,ww,px)*blok(vf-Ssill-Swh*.5,Swh,px); float kz=wn*blok(x,ww+.16,px)*blok(vf-Ssill-Swh*.5,Swh+.16,px); col=mix(col,vec3(Sframe*.5),clamp(kz-m,0.,1.)*.8); float cid=ci+fi*17.+sd*131.; float hc=h11(cid*.731); col=mix(col,vec3(.018,.021,.024)+vec3(.09)*step(.7,hc),m); gGl=m; gR=mix(.86,.10,m); float on=step(.58,h11(cid*11.3))*smoothstep(.25,.7,uNight+h11(cid*4.4)*.35-.12); if(s==7&&fi<.5)on=max(on,smoothstep(.01,.3,uNight)); gEm+=mix(vec3(1.,.70,.40),vec3(1.,.90,.74),h11(cid*6.1))*on*m*.55; if(mod(floor(fl/32.),2.)<.5){ if(v>H-.16&&s!=9&&!gable)col=mix(col,vec3(.42),.6); col*=mix(.8,1.,smoothstep(0.,.8,H-v)); } col*=mix(1.,.8,uWet); }
`;
