// De materialen van de grond en de gebouwen: welke tegel, steen of gras op welke plek.
import { GRONDGAT, PANDGAT, STAD } from '../kern/stad.js';
import { GAT, breukWaarden } from '../effect/breukvlak.js';
import * as T from 'three';
import { inVak, G, TX0, TY0, patch } from '../kern/core.js';
import { STIJL, VER, GEVEL, DAK } from './gevelstijl.js';
import { BITS } from './world.js';
import { TB } from './stroom.js';

export const LAY = [
  'asphalt',
  'klinker',
  'tegel',
  'plein',
  'bodem',
  'grind',
  'ballast',
  'gras',
  'beton',
  'baksteen',
  'damwand',
  'hout',
  'dakpan',
  'bitumen',
];
export let groundMat, bldMat, verMat;
/** gaten uit de lijst als regel voor de shader */
export const gf = v => {
    const s = String(v);
    return s.includes('.') ? s : s + '.';
  },
  /** maakt shadercode die de grond binnen de opgegeven gaten weglaat */
  gatCode = L =>
    !L.length
      ? ';'
      : `if(${L.map(g => `(vW.x>${gf(g[0])}&&vW.x<${gf(g[1])}&&vW.z>${gf(g[2])}&&vW.z<${gf(g[3])}${g[4] === undefined ? '' : `&&vW.y<${gf(g[4])}`})`).join('||')})discard;`;
// ---- telefoonstand: dezelfde maten en kleuren, met een plaatje per beeldpunt in plaats van een stuk of zes en zonder de kleine slijtage
const PLAAT = 'uniform sampler2DArray tA; float gR; ';
/** waar zand strandzand is: de vakken in STAD.strand, of anders rond het heldere recreatiewater. Overal elders is het gewoon zand */
const STRANDEN = (
  STAD.strand || (STAD.helderWater || []).map(([x0, z0, x1, z1]) => [x0 - 90, z0 - 90, x1 + 90, z1 + 90])
).filter(v => Array.isArray(v) && v.length === 4 && v.every(Number.isFinite));
const STRAND = `float strandIn(vec2 w){ return ${STRANDEN.map(([x0, z0, x1, z1]) => `step(${gf(x0)},w.x)*step(w.x,${gf(x1)})*step(${gf(z0)},w.y)*step(w.y,${gf(z1)})`).join('+') || '0.'}; }`;
const grondEenvoudig = () => ({
  refl: 'gPud',
  snow: '.6',
  fNormal: '',
  fEnd: '',
  fHead: `flat in vec4 vC; flat in vec3 vAng; varying vec3 vGN; uniform sampler2D uOrtho; uniform sampler2D uStraat; ${PLAAT} ${STRAND} float gPud;`,
  fColor: /* glsl */ `{ int c=int(vC.a+.5); if(c>=64)c-=64; else ${gatCode(GRONDGAT)} vec2 p=vW.xz; if(abs(vGN.y)<.5){ p=vec2(dot(vW.xz,vec2(-vGN.z,vGN.x)),vW.y); }
 vec3 tint=pow(vC.rgb,vec3(2.2)); vec2 ouv=${inVak('vW.xz')}; float ca=cos(vAng.x),sa=sin(vAng.x); vec2 q=mat2(ca,sa,-sa,ca)*vec2(p.x,-p.y); float vlek=vn(vW.xz*.23), L=lum(tint), veg=0.; vec3 a;
 if(c==13){ vec3 og=textureLod(uOrtho,ouv,1.).rgb; veg=smoothstep(.0,.008,og.g-max(og.r,og.b)*.98+(.5-vlek)*.05); } else if(c==10||c==23||c==8||c==0||c==11||c==12)veg=1.;
 if(c==16){ float du=vn(vW.xz*.55); a=mix(mix(vec3(.25,.205,.145),vec3(.37,.315,.235),du),mix(vec3(.42,.35,.23),vec3(.56,.48,.34),du),strandIn(vW.xz))*(.90+.20*vn(vW.xz*3.7)); veg=0.; gPud=0.; gR=.92; diffuseColor.rgb=a; }
 else if(veg>.5){ a=texture(tA,vec3(p/2.6,7.)).rgb; a=a*(.62+a.g*2.)*mix(vec3(.62,.72,.40),vec3(.82,.82,.46),vlek)*(c==11||c==12?.7:1.); }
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
  a*=t; if(abs(vGN.y)<.78&&(c==1||c==2||c==5||c==14))a=vec3(.30,.29,.27);
  /* damwand: de golven van het staal, en nat en donker onderaan */ if(c==29&&abs(vGN.y)<.5&&tint.r>tint.b*1.3){ float w=fract(p.x/1.2)*4., h=clamp(w,0.,1.)-clamp(w-2.,0.,1.), s=step(w,1.)-step(2.,w)*step(w,3.); a*=mix(.86,mix(.62,1.,h)*(1.+.30*s),smoothstep(.5,.12,length(fwidth(p)))); a=mix(a,vec3(.030,.036,.018),.75*smoothstep(.8,.1,vW.y-uPeil)); } }
 a*=.88+.24*vlek; if(uAut>.01&&vGN.y>.9)a=mix(a,vec3(.34,.16,.035),uAut*step(.86-.2*veg,h21(floor(vW.xz*7.)))*smoothstep(.3,.7,vlek)*.8);
 gPud=uWet>.25&&veg<.5?smoothstep(.62,.74,vn(vW.xz*.31+4.))*uWet*step(.9,vGN.y):0.; a*=mix(1.,.6,uWet*(1.-veg*.6)); a=mix(a,a*.45,gPud); gR=mix(.9,.05,gPud); diffuseColor.rgb=a; }`,
  fRough: 'roughnessFactor=gR;',
  fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,1.);',
});
/** gaten in gevels (effect/breuk.js), alleen op muren */
const breukGat = () => (G.q?.snel ? '' : ` if(vK<.5){ ${GAT} }`);
const pandEenvoudig = () => ({
  refl: 'gGl',
  fEnd: '',
  fHead: `varying vec4 vU; flat in vec4 vS; flat in float vK; flat in float vY; varying vec3 vGN; uniform sampler2D uGevel; uniform sampler2D uGevelMat; ${PLAAT} vec3 gEm; float gGl; ${STIJL}${VER}`,
  fColor:
    gatCode(PANDGAT) +
    /* glsl */ ` gEm=vec3(0.); gGl=0.; gR=.85; ver(diffuseColor.rgb);
 if(vK<.5){ float u=vU.x/100.,v=vU.y/100.-1.,W=vU.z/100.,fl=vS.y,side=mod(fl,4.); int s=int(mod(vS.x,16.)+.5); if(gGl<.5)diffuseColor.rgb*=mix(1.,lum(texture(tA,vec3(vec2(u,-v)/vec2(1.76,.96),Swall<9.5?9.:8.)).rgb)/.2,.75);
  // voordeuren van rijtjeshuizen, op dezelfde plek als in het volle beeld
  if(s<=3&&side>.5&&side<1.5&&W>3.2&&v<2.5&&v>0.&&mod(floor(fl/8.),2.)<.5&&mod(floor(fl/16.),2.)<.5){ float hs=h11(vS.z*2.31+.7),nH=W>8.2?max(1.,floor(W/5.4+.35)):1.,hw=W/nH,hi=min(nH-1.,floor(u/hw)),lu=u-hi*hw,dx=mod(hi+step(.5,hs),2.)<.5?.48:hw-1.5; float dl=lu-dx; if(dl>-.09&&dl<1.11){ float d=h11(vS.z+hi*7.); diffuseColor.rgb=dl<0.||dl>1.02||v>2.06?vec3(.5,.49,.46):d<.3?vec3(.05,.12,.08):d<.55?vec3(.06,.09,.17):d<.8?vec3(.17,.08,.04):vec3(.42,.41,.38); gGl=v>2.14&&dl>0.&&dl<1.02||v>1.3&&v<1.85&&abs(dl-.51)<.18?.8:0.; diffuseColor.rgb*=1.-.8*gGl; } }
  if(fl>127.5&&v>0.&&v<2.42){ vec3 dm=deurM(s,W,Ssp,floor(vS.x/16.)); float z=abs(u-dm.x),hw=dm.y*.5; if(z<hw+.08){ float d=h11(vS.z+7.); bool glas=s>3&&s!=8&&s!=9&&s!=12; diffuseColor.rgb=z>hw||v>2.3?vec3(.30,.30,.29):glas?vec3(.02,.026,.03):d<.3?vec3(.05,.12,.08):d<.55?vec3(.06,.09,.17):d<.8?vec3(.17,.08,.04):vec3(.42,.41,.38); gGl=z<hw&&(glas&&v>.25&&v<2.3||s<9&&v>1.3&&v<1.85&&z<.18)?.7:0.; if(glas)gEm+=vec3(1.,.82,.58)*uNight*.4*gGl; } } }
 else diffuseColor.rgb*=.75+.25*lum(texture(tA,vec3(vU.xy/vec2(120.,-136.),vK>1.5?12.:13.)).rgb)/.2;` +
    breukGat(),
  fRough: 'roughnessFactor=gR;',
  fNormal: 'normal=normalize((viewMatrix*vec4(normalize(vGN)*(dot(vGN,cameraPosition-vW)<0.?-1.:1.),0.)).xyz);',
  fEmis: 'totalEmissiveRadiance+=gEm+diffuseColor.rgb*lampLight(vW+vGN*2.5,.3);',
});
/** maakt de materialen voor de grond en de gebouwen */
export function materialen(uni) {
  groundMat = G.groundMat = patch(new T.MeshStandardMaterial({ roughness: 1, metalness: 0 }), {
    key: 'ground',
    simpel: grondEenvoudig(),
    snow: 'gSn',
    envK: 'mix(.30,mix(.34,1.,gPud),uWet)',
    refl: 'smoothstep(.34,.16,gR)*step(.5,vGN.y)',
    uniforms: uni,
    vHead: BITS + 'attribute uvec2 aP; attribute uvec2 aN; flat out vec4 vC; flat out vec3 vAng; varying vec3 vGN;',
    vBegin:
      'vec2 q0=s16(aP.x),q1=s16(aP.y); vec4 q2=s8(aN.x); transformed=vec3(q0.x,q1.x,-q0.y)*.01; objectNormal=normalize(vec3(q2.x,q2.z,-q2.y)); vec4 q3=u8(aN.y); vC=vec4(q3.rgb/255.,q3.a); vAng=vec3(float(aN.x>>24u)*3.14159265/127.,float((aP.y>>16u)&255u),float(aP.y>>24u)/20.); vGN=objectNormal;',
    fHead: `flat in vec4 vC; flat in vec3 vAng; varying vec3 vGN; uniform sampler2D uOrtho; uniform sampler2D uStraat; uniform sampler2D uStraatMat; ${TB} ${STRAND} float gPud,gSn,gBos,gNat;`,
    glad: 'max(gPud*.97,gNat*.62)',
    fColor: /* glsl */ `{ int c=int(vC.a+.5); if(c>=64)c-=64; else ${gatCode(GRONDGAT)} float lyr=vAng.y,sc=vAng.z; vec2 p=vW.xz; if(abs(vGN.y)<.5){ p=vec2(dot(vW.xz,vec2(-vGN.z,vGN.x)),vW.y); }
 vec3 tint=pow(vC.rgb,vec3(2.2)); vec2 ouv=${inVak('vW.xz')}; vec3 og=texture2D(uOrtho,ouv+(h22(floor(vW.xz*3.))-.5)*.0002,3.).rgb; float dist=length(vW-uCam)+uIso*22.; gPud=0.;
 float ca=cos(vAng.x),sa=sin(vAng.x); vec2 q=mat2(ca,sa,-sa,ca)*vec2(p.x,-p.y); vec2 gx=dFdx(p),gy=dFdy(p); vec3 a,n; float r; float veg=0.; gSn=1.; gBos=c==11||c==12?1.:0.;
 if(c==13){ // erf: tuinen, groen of tegels volgens de luchtfoto
   float pc=h21(floor(vW.xz/7.)); float gr=og.g-max(og.r,og.b)*.98+(.5-fbm(vW.xz*.55))*.05; veg=smoothstep(.0,.008,gr); vec3 a2,n2; float r2; lay(pc<.5?2.:5.,q/1.8,a,n,r); vec2 stp=abs(fract(q/vec2(1.,.8))-.5); lay(7.,p/2.6,a2,n2,r2); tint=pc<.35?vec3(.24,.23,.21):pc<.6?vec3(.17,.085,.06):pc<.8?vec3(.30,.27,.21):vec3(.11,.11,.115); if(veg>.5&&pc>.7&&stp.x<.3&&stp.y<.34&&abs(fract(q.y/9.)-.5)<.06)veg=0.; a2*=mix(1.,.80+.2*step(.5,fract(vW.x*.9)),.6); a=mix(a/.23*tint,a2*vec3(.62,.72,.42),veg); n=normalize(mix(n,n2,veg)); r=mix(r,r2,veg); }
 else if(c==16&&strandIn(vW.xz)>.5){ // strand: goudgeel fijn zand met windribbels en een vochtige rand
   float duin=fbm(vW.xz*.07+3.), fijn=vn(vW.xz*34.), kor=h21(floor(vW.xz*42.)), rib=sin((vW.x*.82+vW.z*.57)*2.6+fbm(vW.xz*.35)*4.5)*.5+.5;
   a=mix(vec3(.44,.36,.24),vec3(.60,.51,.36),smoothstep(.25,.75,duin*.65+fijn*.35));
   a*=.90+.16*rib+.12*(kor-.5)*smoothstep(16.,3.,dist);
   // subtiele kwartssprankel dichtbij en donkerder vochtig zand dicht op een vlakke zandoever
   float vocht=smoothstep(.45,.08,fbm(vW.xz*.19+11.)); a*=mix(1.,.78,vocht*.42);
   n=normalize(vec3(cos((vW.x*.82+vW.z*.57)*2.6+fbm(vW.xz*.35)*4.5)*.14,(fijn-.5)*.12,1.));
   r=clamp(.88-.10*vocht-.08*step(.96,kor)*smoothstep(14.,3.,dist),.64,.96); veg=0.; gSn=1.; }
 else if(c==16){ // gewoon zand: zandbak, paadje, bouwgrond. Grijsbeige, met kluitjes, steentjes en hier en daar wat gras
   float vlak=fbm(vW.xz*.23+3.), fijn=vn(vW.xz*21.), kor=h21(floor(vW.xz*38.)), dicht=smoothstep(18.,4.,dist);
   a=mix(vec3(.25,.205,.145),vec3(.37,.315,.235),smoothstep(.3,.72,vlak*.7+fijn*.3)); a*=1.+.22*(kor-.5)*dicht; a=mix(a,vec3(.20,.19,.175),step(.965,kor)*dicht*.7);
   vec3 a2,n2; float r2; lay(7.,p/2.6,a2,n2,r2); float pol=smoothstep(.60,.74,fbm(vW.xz*.52+23.)); a=mix(a,a2*vec3(.62,.72,.42),pol*.75);
   n=normalize(vec3((vn(vW.xz*5.3)-.5)*.5,(vn(vW.xz*5.3+17.)-.5)*.5,1.)); r=.95; veg=pol*.5; gSn=1.; }
 else if(c==10||c==23||c==8||c==0){ if(c==8||dist>90.){ lay(c==8?1.:7.,p/2.6,a,n,r); } else layLos(7.,p/2.6,gx/2.6,gy/2.6,a,n,r); vec3 a2,n2; float r2; lay(7.,p.yx/11.3,a2,n2,r2); float big=fbm(vW.xz*.045); vec3 g=a*(.55+a2.g*2.1); g*=mix(vec3(.60,.68,.40),vec3(.74,.77,.45),smoothstep(.35,.75,big)); vec3 on=tint/max(lum(tint),.02); g*=mix(vec3(1.),clamp(on,vec3(.75),vec3(1.25)),.45); a=c==8?mix(a/.23*tint,g,.5):g; veg=1.; float mud=smoothstep(.70,.80,fbm(vW.xz*.21+9.)); vec3 s,sn; float sr; lay(4.,p/2.,s,sn,sr); a=mix(a,s*.55,mud*.55);
   // pollen, klaver, dorre plekken en madeliefjes: van dichtbij geen egaal tapijt
   float nabij=smoothstep(75.,14.,dist), pol=vn(vW.xz*1.7)*.62+vn(vW.xz*4.9)*.38; a*=mix(1.,.56+.9*pol,nabij*.85);
   float klaver=smoothstep(.62,.72,fbm(vW.xz*.34+17.)); a=mix(a,a*vec3(.62,.90,.72),klaver*.8);
   float dor=smoothstep(.62,.80,fbm(vW.xz*.13+41.))*(1.-uSpr*.7); a=mix(a,vec3(lum(a))*vec3(1.55,1.30,.62),dor*.55);
   n.xy*=mix(1.,.38,smoothstep(40.,8.,dist)); /* vlakbij staan er echte sprieten: de plaat is dan alleen nog de bodem eronder */ n.xy+=(vec2(vn(vW.xz*3.3),vn(vW.xz*3.3+19.))-.5)*.9*nabij;
   float bl=smoothstep(22.,7.,dist)*(1.-uAut)*(1.-uSnow); if(bl>.01){ vec2 bc=floor(vW.xz*6.), bf=fract(vW.xz*6.)-.5-(h22(bc)-.5)*.6; float bh=h21(bc+3.), veld=smoothstep(.55,.72,vn(vW.xz*.23+5.)); float stip=smoothstep(.17,.11,length(bf))*step(1.-.16*veld,bh); a=mix(a,h21(bc+8.)>.78?vec3(.55,.40,.012):vec3(.52,.53,.47),stip*bl*(1.-mud)); } }
 else if(c==11||c==12){ lay(4.,p/2.,a,n,r); vec3 a2,n2; float r2; lay(7.,p/2.6,a2,n2,r2); float m=smoothstep(.42,.62,fbm(vW.xz*.35)); a=mix(a*.62,a2*vec3(.45,.55,.30),m); n=normalize(mix(n,n2,m)); veg=1.; }
 else if(c==26){ lay(0.,p/3.,a,n,r); float wear=smoothstep(.30,.62,vn(vW.xz*7.)*.6+vn(vW.xz*23.)*.4); a=mix(tint*.22,tint*.86,wear*.75+.25); r=.6; n.xy*=.4; }
 else if(c==24){ lay(8.,vec2(p.x+p.y,vW.y)/2.,a,n,r); a=a/.23*tint*.82; float j=dot(vW.xz,vec2(.7071)); a*=1.-.35*smoothstep(.03,.0,abs(fract(j)-.5)*1.); }
 else if(c==25){ lay(11.,vec2(p.x,p.y)/1.2,a,n,r); a=a/.23*tint*.6; a*=mix(vec3(.45,.6,.35),vec3(1.),smoothstep(-.6,.5,vW.y-.2)); }
 else if(c==27){ lay(8.,p/2.4,a,n,r); a=a/.23*tint*.85; a*=.72+.4*fbm(vec2(p.x*.8,p.y*.25)); }
 else if(c==28){ lay(9.,p/1.5,a,n,r); a=mix(a,a/.17*tint,.62)*.86; a*=.78+.36*fbm(vec2(p.x*.7,p.y*.3)); }
 else if(c==29){ n=vec3(0.,0.,1.); r=.40+.2*fbm(p*3.); a=tint*(.90+.12*vn(p*1.7)); a*=.84+.22*fbm(vec2(p.x*3.1,p.y*.22)); float nd=abs(fract(p.x/1.25)-.5)*1.25; if(abs(vGN.y)<.5)a*=1.-.35*smoothstep(.012,.0,nd); float dw=step(1.3,tint.r/max(tint.b,.002)); if(dw>.5&&abs(vGN.y)<.5){ float dwW=fract(p.x/1.2)*4.,dwH=clamp(dwW,0.,1.)-clamp(dwW-2.,0.,1.),dwS=step(dwW,1.)-step(2.,dwW)*step(dwW,3.); n=normalize(vec3(dwS*.62,0.,1.)); a*=mix(.66,1.,dwH); /* verweerd staal: dof bruin, roestplekken en strepen omlaag, en een natte donkere rand met alg aan de voet */ a=mix(a,vec3(lum(a))*vec3(1.16,.98,.82),.45); float dwR=fbm(vec2(p.x*1.6,p.y*.5)),dwD=vn(vec2(p.x*9.,p.y*.35)); a=mix(a,vec3(.120,.060,.032),.6*smoothstep(.42,.70,dwR)); a*=.80+.32*dwD; a*=.90+.22*vn(p*11.); a=mix(a,vec3(.030,.036,.018),.78*(1.-smoothstep(.1,.85,vW.y-uPeil-.35*dwD))); r=.80; } }
 else if(c==30){ float pl=p.x/.145,pf=fract(pl); lay(11.,vec2(p.y,p.x)/1.2,a,n,r); a=a/.23*tint*.72; a*=.82+.36*h21(vec2(floor(pl),7.)); a*=1.-.7*smoothstep(.055,.0,min(pf,1.-pf)); }
 else if(c==31){ lay(13.,p/2.2,a,n,r); a=a/max(lum(a),.02)*mix(vec3(lum(tint)),tint,.55)*(.55+lum(a)*1.6)*.62; a*=.82+.3*fbm(vW.xz*.3); }
 else { if(c==1&&dist<90.)layLos(lyr,p/sc,gx/sc,gy/sc,a,n,r); else lay(lyr,(c==1||c==3||c==6||c==15?p:q)/sc,a,n,r); // verharding: per straat aangestuurd door Street View-kleur (uStraat) en -materiaal (uStraatMat)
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
${(STAD.regenboog || [])
  .map(([x, z, h, b, l]) => {
    const f = v => v.toFixed(4),
      bi = `mod(bi_*.5,6.)`;
    return `
   // regenboogzebrapad: midden (x, z), looprichting h, halve breedte b, halve lengte l
   if((c==1||c==3||c==4||c==26)&&abs(vW.x-(${f(x)}))<18.&&abs(vW.z-(${f(z)}))<18.){
     vec2 rbD=vW.xz-vec2(${f(x)},${f(z)}); float rbU=dot(rbD,vec2(${f(Math.cos(h))},${f(Math.sin(h))})); float rbV=dot(rbD,vec2(${f(-Math.sin(h))},${f(Math.cos(h))}));
     if(abs(rbU)<${f(b)}&&abs(rbV)<${f(l)}){
       float stp=mod(rbV+${f(l)},1.0); float bi_=floor(rbV+${f(l)}); float wear=smoothstep(.26,.64,vn(vW.xz*6.5)*.6+vn(vW.xz*21.)*.4);
       vec3 rc0=mod(bi_,2.)<.5?vec3(.78,.78,.77):(${bi}<1.?vec3(.58,.025,.02):${bi}<2.?vec3(.72,.16,.01):${bi}<3.?vec3(.70,.48,.015):${bi}<4.?vec3(.02,.24,.045):${bi}<5.?vec3(.018,.11,.46):vec3(.16,.035,.28));
       float edgeM=step(.06,stp)*step(stp,.94)*smoothstep(${f(b)},${f(b - 0.13)},abs(rbU));
       a=mix(a,rc0*(.68+.32*wear),edgeM*(.64+.20*wear)); r=mix(r,.58,edgeM*.6);
     }
   }`;
  })
  .join('')}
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
    float vlek=fbm(vW.xz*.42+71.); a*=1.-.17*smoothstep(.54,.72,vlek)+.12*smoothstep(.46,.28,vlek); float baan=vn(vec2(q.x*.035,q.y*1.05)); a*=.90+.20*baan; r=mix(r,r*.86,smoothstep(.55,.85,baan));
    // jaren gebruik, in de richting van de weg: naden tussen de stroken, dichtgegoten scheuren dwars erover, sleuven en remsporen (naar de slijtage in Tampere 2027, MIT)
    { float nb=smoothstep(.10,.02,ps), sl=q.x+.10*vn(q*vec2(.5,.9)), dw=q.y+.07*(vn(vec2(q.x*.7,3.))-.5);
     float nk=floor(dw/3.4), nd=abs(fract(dw/3.4)-.5)*3.4, nh=h21(vec2(nk,floor(sl/46.))); a=mix(a,vec3(.022),step(.42,nh)*smoothstep(.028+ps,.006,nd)*(.35+.4*vn(q*vec2(.8,2.)))*nb);
     vec2 kc2=vec2(floor(sl/19.),floor(dw/6.8)); float kx=(fract(sl/19.)-.5)*19.+(h21(kc2+3.)-.5)*9.+.55*(fbm(vec2(dw*.6,kc2.x*7.))-.5); a=mix(a,vec3(.019),step(.56,h21(kc2))*smoothstep(.055+ps,.022,abs(kx))*.72*nb); r=mix(r,.42,step(.56,h21(kc2))*smoothstep(.055+ps,.022,abs(kx))*nb*.6);
     vec2 sc2=vec2(floor(sl/38.),floor(dw/5.1)); float sh2=h21(sc2+17.); if(sh2>.70){ float sy=(fract(dw/5.1)-.5)*5.1+(h21(sc2+5.)-.5)*2.4, sx=abs((fract(sl/38.)-.5)*38.)-(7.+9.*h21(sc2+9.)), sb=.34+.34*h21(sc2+2.), in2=max(abs(sy)-sb,sx); float bin=smoothstep(ps,-ps,in2); a*=mix(1.,mix(.66,1.26,h21(sc2+4.)),bin*mix(.5,1.,nb)); a=mix(a,vec3(.021),smoothstep(.03+ps,.008,abs(in2))*.55*nb); }
     vec2 rc=vec2(floor(sl/27.),floor(dw/3.4)); if(h21(rc+41.)>.86){ float ry=(fract(dw/3.4)-.5)*3.4, rx=(fract(sl/27.)-.5)*27., spoor=smoothstep(.13,.07,abs(abs(ry+.0016*rx*rx*(h21(rc+6.)-.5))-.74)); a*=1.-.42*spoor*smoothstep(8.,2.,abs(rx)-(h21(rc+8.)*4.))*(.6+.4*vn(q*vec2(1.5,14.))); } } }
   if(c==1||c==2||c==5||c==6){ float gs=c==1?17.:11.; vec2 mi=floor(p/gs),mp=(fract(p/gs)-.5)*gs+(h22(mi)-.5)*gs*.5; float md=c==1?length(mp):max(abs(mp.x),abs(mp.y))*1.12,mr=c==1?.33:.26; if(h21(mi+9.)>.45&&md<mr){ float ring=smoothstep(.02,.0,abs(md-mr*.84)); vec2 g=abs(fract(mp*9.)-.5); float dm=step(.28,g.x+g.y*.6); a=mix(vec3(.055,.052,.05),vec3(.11,.105,.10),dm)*(1.-.7*ring); r=.42; n=normalize(vec3((fract(mp*9.)-.5)*(1.-dm)*.7,1.)); if(md>mr*.95)a*=.3; } }
   if(c==5||c==2||c==7||c==14){ float moss=smoothstep(.65,.84,fbm(vW.xz*.7+5.))*(c==14?.20:.55); a=mix(a,a*vec3(.68,.84,.44),moss*(1.-clamp(lum(a)*2.0,0.,1.))); float gum=smoothstep(.988,.996,vn(vW.xz*5.3)); a*=1.-.25*gum;
    // ingelopen vuil en ingewaaid zand, en steen voor steen een eigen kleur
    a*=1.-.24*smoothstep(.54,.76,fbm(vW.xz*.45+13.)); a=mix(a,vec3(lum(a)*1.2)*vec3(1.16,1.0,.74),.5*smoothstep(.60,.80,fbm(vW.xz*.8+29.))); if(c!=14)a*=.88+.24*h21(floor(q/vec2(.21,.105))+31.)*smoothstep(40.,12.,dist)+.12*(1.-smoothstep(40.,12.,dist)); }
   if(c==2||c==5||c==7){ // klinkers en tegels leven: opengebroken en net anders teruggelegd, mos in de voegen, ingereden banen
    float nab=smoothstep(70.,18.,dist); vec2 rs=floor(q/vec2(.21,.105))*vec2(.21,.105), sm_=vec2(15.,8.), si=floor(rs/sm_), sf=(fract(rs/sm_)-.5)*sm_; float sh=h21(si+51.);
    if(sh>.55){ bool sleuf=sh>.80; vec2 hm=sleuf?vec2(7.6,.30+.25*h21(si+5.)):vec2(.7+1.9*h21(si+5.),.5+1.1*h21(si+7.)); vec2 dd=abs(sf-(h22(si+2.)-.5)*vec2(sleuf?0.:6.,4.))-hm; float in_=step(max(dd.x,dd.y),0.); a*=mix(vec3(1.),mix(vec3(.76,.78,.82),vec3(1.17,1.10,1.02),h21(si+8.)),in_*.85); }
    float voeg=smoothstep(.80,.42,lum(a)/max(lum(t),.02)), groen=smoothstep(.50,.72,fbm(vW.xz*.27+61.)); a=mix(a,vec3(.050,.078,.020)*(.7+.7*vn(vW.xz*9.)),voeg*groen*.72*nab); r=mix(r,.95,voeg*groen*nab);
    if(c==2){ float baan=vn(vec2(q.x*.03,q.y*1.05+7.)); a*=.87+.22*baan; } }
   if((c==1||c==2)&&abs(vGN.y)>.9){ // witte drempelmarkering (pianostrepen) op woon- en wijkstraten
    vec2 dc=floor(q/vec2(26.,12.)); float dh=h21(dc+19.3);
    if(dh>.86){ vec2 dp=fract(q/vec2(26.,12.))*vec2(26.,12.)-vec2(13.,6.); float strip=smoothstep(.03,.0,abs(dp.x)-.38)*smoothstep(.02,.0,abs(fract(dp.y/.52)-.5)*.52-.12)*smoothstep(2.4,1.9,abs(dp.y))*smoothstep(75.,18.,dist); float sl=smoothstep(.25,.65,vn(vW.xz*11.)*.6+vn(vW.xz*31.)*.4); a=mix(a,vec3(.56,.55,.52),strip*(.58+.32*sl)); r=mix(r,.55,strip*.6); } }
   // half waterpas: plassen in de laagtes
   // voegen en kuiltjes lopen het eerst vol, met een rafelige rand
   gPud=smoothstep(.56,.70,fbm(vW.xz*.23+4.)+min(length(n.xy),.6)*.11+(vn(vW.xz*6.)-.5)*.035)*smoothstep(.25,.9,uWet)*step(.9,vGN.y);
 }
 if(uAut>.01){ vec2 lp=vW.xz*10.,ic=floor(lp),fc=fract(lp)-.5; float h=h21(ic),dn=uAut*smoothstep(.34,.74,fbm(vW.xz*.16+3.))*(veg>.5?.62:c==1||c==3?.16:.36)*step(.9,vGN.y); float an=h*50.; fc-=(h22(ic)-.5)*.4; fc=mat2(cos(an),sin(an),-sin(an),cos(an))*fc; vec3 lc=mix(vec3(.42,.20,.035),vec3(.24,.10,.035),h22(ic+7.).x); float nr=smoothstep(26.,9.,dist); float lf=step(h,dn)*smoothstep(1.,.75,length(fc*vec2(2.6,4.6))); a=mix(a,lc*(.7+.6*h22(ic).y),mix(dn*.55,lf,nr)); if(veg>.5)a*=vec3(1.06,.98,.85); }
 if(c==1||c==26||c==3||c==22||c==15)gSn=.10+.55*smoothstep(.52,.72,fbm(vW.xz*vec2(.45,.45)+20.)); else if(c==2||c==4||c==6||c==7||c==5||c==14||c==20)gSn=.18+.72*smoothstep(.42,.60,fbm(vW.xz*.5+11.)); if(uSnow>.01&&veg<.5)a*=1.-.3*uSnow;
 float w=uWet*(veg>.5?.35:.85); gNat=(1.-veg)*uWet*step(.9,vGN.y)*(c==10||c==23||c==0||c==8||c==11||c==12||c==16?0.:1.); a*=mix(1.,veg>.5?.56:.36,w); a=mix(a,max(vec3(0.),mix(vec3(lum(a)),a,1.35)),w); a=mix(a,a*.45,gPud); r=mix(r,r*.30,w); r=mix(r,.03,gPud); n.xy*=mix(1.,.45,w)*(1.-gPud); n.xy*=mix(1.,.25,smoothstep(8.,120.,dist));
 if(gPud>.01&&uWet>.5){ vec2 rp=vW.xz*3.; vec2 ic=floor(rp),fc=fract(rp)-.5; float ph=fract(uTime*1.3+h21(ic)); float d=length(fc-(h22(ic)-.5)*.4); n.xy+=normalize(fc+1e-4)*sin(d*50.-ph*22.)*.10*smoothstep(ph*.5+.05,ph*.5,d)*(1.-ph)*gPud; }
 diffuseColor.rgb=a; gN=normalize(n); gR=clamp(r,.03,1.);
 if(abs(vGN.y)>.5&&(c!=1&&c!=3&&c!=6&&c!=15&&c!=10&&c!=13&&c!=23&&c!=0&&c!=8&&c!=11&&c!=12&&c!=26&&c<27)){ gN.xy=vec2(ca*gN.x-sa*gN.y,sa*gN.x+ca*gN.y); } }`,
    fRough: 'roughnessFactor=gR;',
    fNormal: /* glsl */ `{ vec3 N=normalize(vGN),Tg,B; if(abs(N.y)<.5){Tg=normalize(vec3(-N.z,0.,N.x));B=vec3(0,1,0);}else{Tg=normalize(vec3(1,0,0)-N*N.x);B=normalize(cross(N,Tg));B=-B;B=-B;} vec3 nw=normalize(Tg*gN.x+(abs(N.y)<.5?B:vec3(0,0,-1))*gN.y+N*gN.z); normal=normalize((viewMatrix*vec4(nw,0.)).xyz); }`, // nat wegdek: de lampen staan als uitgerekte strepen in het water (drie hoogten langs de spiegelstraal in de lampkaart)
    fEmis: /* glsl */ `{ totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,1.)+uAmb*(gPud*uDek*.03);
 if(gBos>.5&&uNight<.5&&uDek<.5&&uSnow<.5){ // zonnevlekken op de bosgrond: de gaatjes tussen de blaadjes zijn te klein voor de schaduwkaart. Naar flecks.js van Tampere 2027 (MIT)
   vec3 L=uSun; vec2 ri=normalize(L.xz+1e-5), pl=vW.xz+vec2(sin(uTime*.9+vW.x*.2),cos(uTime*.7+vW.z*.2))*.05; pl=vec2(dot(pl,ri)*mix(1.,L.y,.75),dot(pl,vec2(-ri.y,ri.x)));
   float gat=fbm(pl*.16+5.), korr=vn(pl*1.9)*.55+vn(pl*4.7+7.)*.45, gr=mix(.74,.56,smoothstep(.35,.65,gat)), ver=smoothstep(35.,120.,length(vW-cameraPosition));
   float donker=smoothstep(.5,3.,textureLod(uZonH,${inVak('vW.xz')},0.).r-vW.y); totalEmissiveRadiance+=diffuseColor.rgb*uSunCol*.3183*max(L.y,0.)*.8*donker*mix(smoothstep(gr,gr+.09,korr),.14,ver); }
 if(uNight>.02&&uWet>.2&&vGN.y>.9){ vec3 V=normalize(cameraPosition-vW); vec3 nw=normalize((vec4(normal,0.)*viewMatrix).xyz); vec3 R=reflect(-V,nw); if(R.y>.02){ vec2 h=R.xz/max(R.y,.07); float l=0.; for(int i=0;i<4;i++){ vec2 u=(vW.xz+h*(3.6+float(i)*.9)-uLampR.xy)/uLampR.z+.5; float s=textureLod(uLampMap,clamp(u,.002,.998),0.).r*1.65; l+=s*s*s*s*s*s; }
   float fr=.03+.97*pow(1.-clamp(V.y,0.,1.),4.); totalEmissiveRadiance+=vec3(1.,.72,.40)*min(l,.9)*fr*uNight*(gPud*.22+uWet*.34*(1.-gPud))*mix(clamp(.25+lum(diffuseColor.rgb)*9.,.2,1.5),1.,gPud*.6)*smoothstep(.2,.8,uWet); } } }`,
  });
  const vh =
      BITS +
      'attribute uvec3 aP; attribute uvec3 aN; varying vec4 vU; flat out vec4 vS; flat out float vK; flat out float vY; varying vec3 vGN; ',
    vb =
      'vec2 q0=s16(aP.x),q1=s16(aP.y); vec4 q2=s8(aP.z); transformed=vec3(q0.x,q1.x,-q0.y)*.01; objectNormal=normalize(vec3(q2.x,q2.z,-q2.y)); vU=vec4(u16(aN.x),u16(aN.y)); vS=u8(aN.z); vK=q2.w; vY=u16(aP.y).y; vGN=objectNormal; ';
  bldMat = patch(new T.MeshStandardMaterial({ roughness: 1, metalness: 0, side: T.DoubleSide }), {
    key: 'bld',
    extra: breukWaarden(),
    simpel: pandEenvoudig(),
    envK: '(gR<.12?1.:.45)',
    refl: 'max(gGl,smoothstep(.5,.2,gR)*.8)',
    uniforms: uni,
    vHead: vh,
    vBegin: vb,
    fHead: `varying vec4 vU; flat in vec4 vS; flat in float vK; flat in float vY; varying vec3 vGN; uniform sampler2D uGevel; uniform sampler2D uGevelMat; ${TB} vec3 gEm; vec3 gNw; float gMet,gGl,gSh; ${STIJL}${GEVEL}${DAK}`,
    fMat: 'if(gGl>.01){ material.specularColor=mix(material.specularColor,vec3(.17),gGl); material.specularColorBlended=mix(material.specularColor,diffuseColor.rgb,metalnessFactor); }',
    fAo: 'reflectedLight.directDiffuse*=gSh; reflectedLight.directSpecular*=gSh;',
    fColor:
      '' +
      gatCode(PANDGAT) +
      ' gEm=vec3(0.);gMet=0.;gGl=0.;gSh=1.; if(vK<.5){ facade(diffuseColor.rgb); } else { roof(diffuseColor.rgb); }' +
      breukGat(),
    fRough: 'roughnessFactor=gR; metalnessFactor=gMet;',
    fNormal: 'normal=normalize((viewMatrix*vec4(gNw,0.)).xyz);',
    fEmis:
      'totalEmissiveRadiance+=gEm; if(vK<.5){ totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW+gNw*2.5,smoothstep(8.,1.,vU.y/100.-1.)*.55); }',
  });
  // verre stad: dezelfde maten en kleuren, maar gemiddeld waar een raam kleiner is dan een beeldpunt
  verMat = patch(new T.MeshStandardMaterial({ roughness: 1, metalness: 0, side: T.DoubleSide }), {
    key: 'ver',
    envK: 'mix(.45,1.,gGl)',
    snow: 'step(.5,vK)',
    cut: false,
    uniforms: uni,
    vHead: vh + 'attribute uint aT; uniform sampler2D uMask; flat out float vT; ',
    vBegin:
      vb +
      'uint tx=aT&255u,ty=aT>>8u; transformed+=vec3((float(tx)-127.5)*250.,0.,(127.5-float(ty))*250.); if(texelFetch(uMask,ivec2(int(tx)-' +
      (128 + TX0) +
      ',int(ty)-' +
      (128 + TY0) +
      '),0).r>.5){ transformed=vec3(0.,-60.,0.); } vT=float(aT);',
    fHead: `varying vec4 vU; flat in vec4 vS; flat in float vK; flat in float vY; varying vec3 vGN; uniform sampler2D uGevel; uniform sampler2D uGevelMat; vec3 gEm; float gR,gGl; ${STIJL}${VER}`,
    fColor: 'gEm=vec3(0.); gGl=0.; gR=.85; ver(diffuseColor.rgb);',
    fRough: 'roughnessFactor=gR;',
    fNormal:
      'vec3 vn0=normalize(vGN); if(dot(vn0,cameraPosition-vW)<0.)vn0=-vn0; normal=normalize((viewMatrix*vec4(vn0,0.)).xyz);',
    fEmis: 'totalEmissiveRadiance+=gEm; totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.42)*uNight*.10;',
  });
}
