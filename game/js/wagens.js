// Wagenpark: echte modellen (CARLA, CC BY 4.0) met lak, glas, chroom, lampen, Nederlandse kentekens en draaiende wielen.
import * as T from 'three'; import { G, patch, Veel, eigenTex, eigenWaarde, variant, verweef } from './core.js'; import { ngm, maps, px } from './modellen.js'; import { inSpiegel } from './spiegel.js';
// deel = kans in het verkeer; k = soort voor de spelregels; oog = plek van de chauffeursogen
export const WAGENS = { c3: { n: 'Citroën C3', k: 'hatch', deel: 13 }, micra: { n: 'Nissan Micra', k: 'hatch', deel: 11 }, leon: { n: 'Seat Leon', k: 'hatch', deel: 17 }, a2: { n: 'Audi A2', k: 'hatch', deel: 6 }, mini: { n: 'Mini Cooper S', k: 'hatch', deel: 4 }, mini21: { n: 'Mini Cooper S', k: 'hatch', deel: 4, oog: [.01, 1.42, -.36] }, gran: { n: 'BMW 2 Gran Tourer', k: 'estate', deel: 10 }, prius: { n: 'Toyota Prius', k: 'estate', deel: 8 }, tesla: { n: 'Tesla Model 3', k: 'estate', deel: 9, oog: [.10, 1.18, -.38] }, merc: { n: 'Mercedes C-klasse coupé', k: 'estate', deel: 4, oog: [.05, 1.15, -.36] }, etron: { n: 'Audi e-tron', k: 'suv', deel: 7 }, patrol: { n: 'Nissan Patrol', k: 'suv', deel: 1.6, oog: [.02, 1.48, -.38] }, tt: { n: 'Audi TT', k: 'hatch', deel: 1.6 }, sprinter: { n: 'Mercedes Sprinter', k: 'van', deel: 7, oog: [.90, 1.82, -.46] },
  t221: { n: 'Volkswagen T1', k: 'van', deel: .3, oog: [.98, 1.59, -.40] }, t2: { n: 'Volkswagen T2', k: 'van', deel: .3, oog: [.95, 1.64, -.42] }, isetta: { n: 'BMW Isetta', k: 'hatch', deel: .3, oog: [-.28, 1.10, -.22] }, mustang: { n: 'Ford Mustang uit 1966', k: 'estate', deel: .3, oog: [-.15, 1.02, -.36] }, bus: { n: 'stadsbus', k: 'big', big: 1, deel: 0, oog: [4.05, 1.92, -.62] }, hgv: { n: 'vrachtwagen', k: 'big', big: 1, deel: 0, oog: [2.75, 2.62, -.62] }, brand: { n: 'brandweerwagen', k: 'big', big: 1, deel: 0, oog: [2.75, 2.62, -.62] }, cola: { n: 'colatruck', k: 'big', big: 1, deel: 0, oog: [1.2, 2.0, -.55] } };
export const FIETSEN = { oma: 1, cross: 1, race: 1, vespa: 1 };
const KANS = Object.entries(WAGENS).filter(q => q[1].deel); const KT = KANS.reduce((a, q) => a + q[1].deel, 0); /** soort kiezen met r in 0..1 */ export const kies = r => { let a = r * KT; for (const [n, w] of KANS) if ((a -= w.deel) < 0) return n; return 'leon'; };
const VH = `attribute vec4 aC,aK; attribute float iS; attribute vec4 iD; uniform vec4 uA0,uA1,uA2,uA3,uA4,uA5,uA6; varying vec3 vNo; flat out float vL; varying vec2 vT; varying vec4 vC; varying vec3 vO; varying vec2 vMA; flat out vec2 vK; flat out vec3 vI;
vec4 asw(int k){ return k<2?uA0:k<3?uA1:k<4?uA2:k<5?uA3:uA4; }
vec3 draaias(vec3 v,vec3 a,float s){ return v*cos(s)+cross(a,v)*sin(s)+a*dot(a,v)*(1.-cos(s)); }
vec3 rol(vec3 q,float a){ float c=cos(a),s=sin(a); return vec3(c*q.x-s*q.y,s*q.x+c*q.y,q.z); }
vec3 wiel(vec3 p,float pl,int k,float iS_,float st){ float l=st>5.?10.:st<-5.?-10.:0.,s=st-l,vw=0.; vec3 q=p; if(k<8){ vec4 x=asw(k); vw=step(x.w,0.); float r=abs(x.w); q=rol(q-x.xyz*pl,-iS_/r); if(vw>.5&&uA6.w<.5)q=vec3(q.x*cos(s)+q.z*sin(s),q.y,q.z*cos(s)-q.x*sin(s)); q+=x.xyz*pl; }
 else if(k==21){ q=rol(q-uA5.xyz*pl,-iS_/uA5.w)+uA5.xyz*pl; }
 if(uA6.w>.5&&(k==20||vw>.5)){ q=draaias(q-uA6.xyz*pl,vec3(-.32,.9474,0.),s)+uA6.xyz*pl; } return q; }`;
const VN = 'int wk=int(aK.y+.5); if(wk>0)objectNormal=wiel(objectNormal,0.,wk,iS,iD.y);';
const VB = 'vT=uv; vC=aC; vK=vec2(floor(aK.x/16.+.001),mod(aK.x+.1,16.)); vMA=aK.zw/255.; vO=position; vI=vec3(iD.x,iD.y>5.?1.:iD.y<-5.?-1.:0.,iD.z); vL=iD.w; vNo=normal; if(wk>0)transformed=wiel(position,1.,wk,iS,iD.y);';
const FH = `uniform sampler2D tC,tN,tP,tL; uniform vec3 uL; uniform vec4 uBel,uRas; varying vec3 vNo; flat in float vL; varying vec2 vT; varying vec4 vC; varying vec3 vO; varying vec2 vMA; flat in vec2 vK; flat in vec3 vI; float gR,gM,gC,gAl; vec3 gE; vec2 gN;
float vlak(vec2 p,vec2 b,float r){vec2 d=abs(p)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
vec3 kent(vec2 u,float id,out float g){ // geel kenteken met echte letters
 vec2 m=vec2(u.x*.52,u.y*.11); vec3 c=vec3(.86,.55,.020); g=.32; float r=vlak(m-vec2(.26,.055),vec2(.2535,.0485),.006),w=max(.0005,.6*fwidth(m.y)); c=mix(c,vec3(.012),smoothstep(-w,w,r)*(1.-smoothstep(.002-w,.002+w,r))*min(1.,.0016/w));
 if(m.x<.046&&r<0.){ c=vec3(.004,.045,.33); vec2 q=m-vec2(.0255,.036); float a=atan(q.y,q.x),st=abs(fract(a/6.2831853*12.)-.5)*.0084; c=mix(c,vec3(.9,.65,.02),smoothstep(.0021,.0012,length(vec2(st,length(q)-.0125)))); vec2 n=(m-vec2(.012,.066))/vec2(.027,.030); if(n.x>0.&&n.x<1.&&n.y>0.&&n.y<1.){ vec2 k=vec2(n.x*2.,n.y); float i=k.x<1.?23.:21.; c=mix(c,vec3(.85),texture2D(tP,(vec2(mod(i,8.),floor(i/8.))+vec2(fract(k.x)*.86+.07,k.y))/vec2(8.,5.)).r); } }
 float x=(m.x-.066)/.0545,y=(m.y-.016)/.078,s=floor(x); if(s>=0.&&s<8.&&y>0.&&y<1.){ float md=floor(h11(id*31.7)*4.),h=h11(floor(id*7919.)+s*17.3); bool st=md<1.?(s==2.||s==6.):md<2.?(s==1.||s==5.):md<3.?(s==2.||s==5.):(s==1.||s==4.); if(st){ if(abs(y-.5)<.055&&fract(x)>.24&&fract(x)<.76)c=vec3(.012); } else { bool dg=md<1.?(s>2.&&s<6.):md<2.?(s>5.||s<1.):md<3.?(s<2.||s>5.):(s>4.||s<1.); float i=dg?floor(h*9.99)+24.:floor(h*18.99); c=mix(c,vec3(.010),texture2D(tP,(vec2(mod(i,8.),floor(i/8.))+vec2(fract(x)*.96+.02,y))/vec2(8.,5.)).r); } }
 return c; }`;
const FC = `gE=vec3(0.); gN=vec2(0.); int K=int(vK.x+.5); float fn=vK.y,id=fract(vI.x),fl; vec4 tc=texture2D(tC,vT),tn=texture2D(tN,vT); vec3 lak=vColor.rgb,col=vC.rgb*vC.rgb; gR=vC.a; gM=vMA.x; gC=0.; gAl=1.; float aan=step(-.5,vI.y),rem=step(.5,vI.y),nacht=uNight*aan; fl=floor(vI.z+.5); float kn=(fl==1.&&vO.z<uL.y)||(fl==2.&&vO.z>uL.y)||fl==3.?step(.5,fract(uTime*1.45+id)):0.;
 if(K==10&&tc.a<.42)discard; if(K==1||K==3||K==8||K==10){ gN=tn.xy*2.-1.; gR=tn.z; gM=tn.w; col=tc.rgb; }
 if(K==2||K==3){ float mt=step(.32,fract(id*7.31)),ms=K==3?tc.a:1.; vec3 lk=lak; vec3 fw=fwidth(vO); float sp=h21(floor(vO.xy*420.)+floor(vO.z*420.)); lk*=1.+mt*(sp-.5)*.22*clamp(1.3-max(fw.x,max(fw.y,fw.z))*420.,0.,1.); col=K==3?mix(tc.rgb,lk,ms):lk; gM=mix(K==3?tn.w:0.,mt*.62,ms); gR=mix(K==3?max(tn.z,.2):.4,mix(.42,.33,mt),ms); gC=ms;
  if(vL>-.5&&uBel.z>uBel.x){ vec2 b=(vO.xy-uBel.xy)/(uBel.zw-uBel.xy); if(b.x>0.&&b.y>0.&&b.x<1.&&b.y<1.&&abs(vNo.z)>.4){ if(vO.z<uL.y)b.x=1.-b.x; vec4 bl=texture2D(tL,(vec2(mod(vL,uRas.x),floor(vL/uRas.x))+vec2(b.x,1.-b.y))*uRas.zw); col=mix(col,bl.rgb/max(bl.a,.01),bl.a*ms); gM*=1.-bl.a; } }
  if(abs(vL-9.)<.25&&ms>.1){ // Nederlandse Nationale Politie 2019+ OOV-striping (koningsblauw + helder rood + wit)
    vec3 pBlu=vec3(.004,.052,.34),pRed=vec3(.70,.009,.006),pWit=vec3(.90,.91,.92),pDrk=vec3(.002,.020,.14);
    float isVan=step(2.,uL.z),zc=vO.z-uL.y;
    // zijkant: brede schuine OOV-banen (onder-voor naar boven-achter op beide zijden)
    if(abs(vNo.z)>.42){
      float yLo=mix(.20,.34,isVan),yHi=mix(.60,1.02,isVan),per=mix(.52,.66,isVan);
      float yIn=smoothstep(yLo-.015,yLo+.01,vO.y)*smoothstep(yHi+.015,yHi-.01,vO.y)*smoothstep(uBel.x-.30,uBel.x-.12,vO.x)*smoothstep(uBel.z+.35,uBel.z+.15,vO.x);
      if(yIn>.01){
        float dS=(vO.x+vO.y*.92)/per,fS=fract(dS),aa=max(.008,fwidth(dS)*.8);
        vec3 sc=mix(pWit,pBlu,smoothstep(.0,aa,fS)*(1.-smoothstep(.38-aa,.38+aa,fS)));
        sc=mix(sc,pRed,smoothstep(.50-aa,.50+aa,fS)*(1.-smoothstep(.88-aa,.88+aa,fS)));
        float sill=smoothstep(yLo+.055,yLo+.035,vO.y);
        sc=mix(sc,pDrk,sill*.92);
        col=mix(col,sc,yIn*ms*.96); gM*=1.-yIn*.92; gR=mix(gR,.28,yIn*.6); gC=mix(gC,.28,yIn*.65);
      }
    }
    // motorkap: symmetrische schuine OOV-flanken + POLITIE-tekst in het midden
    if(vNo.y>.42&&vO.x>uL.x-1.62&&vO.x<uL.x-.08&&abs(zc)<.86){
      if(abs(zc)>.34){
        float dH=(abs(zc)+vO.x*.52)/.42,fH=fract(dH),aa=max(.01,fwidth(dH)*.8);
        vec3 sc=mix(pWit,pBlu,smoothstep(.0,aa,fH)*(1.-smoothstep(.38-aa,.38+aa,fH)));
        sc=mix(sc,pRed,smoothstep(.50-aa,.50+aa,fH)*(1.-smoothstep(.88-aa,.88+aa,fH)));
        col=mix(col,sc,ms*.96); gM*=1.-ms*.92; gC=mix(gC,.22,ms*.7);
      } else if(vO.x>uL.x-1.08&&vO.x<uL.x-.60&&abs(zc)<.34){
        float hu=mix(.30,.90,clamp((.34-zc)/.68,0.,1.));
        float hv=mix(.20,.43,clamp((vO.x-(uL.x-1.08))/.48,0.,1.));
        vec4 blH=texture2D(tL,(vec2(mod(vL,uRas.x),floor(vL/uRas.x))+vec2(hu,hv))*uRas.zw);
        col=mix(col,blH.rgb/max(blH.a,.01),blH.a*ms*.98); gM*=1.-blH.a; gC=mix(gC,.22,blH.a*.7);
      }
    }
    // achterzijde: brede V-chevrons op de onderbumper/onderklep + schone witte bovenklep met POLITIE
    if(vNo.x<-.42&&abs(zc)<.88){
      float cLo=mix(.22,.36,isVan),cHi=mix(.58,.96,isVan);
      float inC=smoothstep(cLo-.02,cLo+.01,vO.y)*smoothstep(cHi+.02,cHi-.01,vO.y);
      if(inC>.01){
        float dR=(abs(zc)-vO.y*.82)/.46,fR=fract(dR),aa=max(.01,fwidth(dR)*.8);
        vec3 sc=mix(pWit,pBlu,smoothstep(.0,aa,fR)*(1.-smoothstep(.38-aa,.38+aa,fR)));
        sc=mix(sc,pRed,smoothstep(.50-aa,.50+aa,fR)*(1.-smoothstep(.88-aa,.88+aa,fR)));
        col=mix(col,sc,inC*ms*.96); gM*=1.-inC*.92; gR=mix(gR,.28,inC*.5); gC=mix(gC,.26,inC*.65);
      }
      float tLo=mix(.60,1.02,isVan),tHi=mix(.79,1.25,isVan),tW=mix(.36,.44,isVan);
      if(vO.y>tLo&&vO.y<tHi&&abs(zc)<tW){
        float ru=mix(.30,.90,clamp((zc+tW)/(tW*2.),0.,1.));
        float rv=mix(.20,.43,clamp((tHi-vO.y)/(tHi-tLo),0.,1.));
        vec4 blR=texture2D(tL,(vec2(mod(vL,uRas.x),floor(vL/uRas.x))+vec2(ru,rv))*uRas.zw);
        col=mix(col,blR.rgb/max(blR.a,.01),blR.a*ms*.98); gM*=1.-blR.a; gC=mix(gC,.22,blR.a*.7);
      }
    }
  }
  float v=smoothstep(.62,.10,vO.y)*(.35+.65*fbm(vec2(vO.x*2.3+id*19.,vO.y*3.+vO.z)))+.10*smoothstep(.55,.8,fbm(vO.xz*1.7+id*7.)); v*=.18+.55*h11(id*91.3); col=mix(col,vec3(.115,.098,.078),v*.75); gC*=1.-v*.85; gR=mix(gR,.75,v); gM*=1.-v; }
 else if(K==4){ col=vec3(.012,.016,.018); gR=.025; gAl=.26; } else if(K==5){ col=vec3(.012); gR=.03; gAl=.16; }
 else if(K==6){ float on=fn<1.5?max(nacht*.9,rem*3.2):fn<2.5?rem*3.6:fn<3.5?kn*3.:fn<4.5?nacht*5.:aan*(.55+nacht*1.6); vec3 lc=fn<2.5?vec3(1.,.018,.008):fn<3.5?vec3(1.,.28,.01):vec3(1.,.94,.84); gE=lc*on*(fn>3.5?1.7:1.9); gR=.22; col*=.8; }
 else if(K==7){ col=kent(vT,id,gR); gM=0.; if(fn<.5)gE=col*nacht*.30; }
 else if(K==9){ float s=step(.5,fract(uTime*2.1))*step(.3,fract(uTime*8.4)); float z=vO.z>uL.y?s:step(.5,fract(uTime*2.1+.5))*step(.3,fract(uTime*8.4)); col=vec3(.005,.02,.25); gR=.08; gE=vec3(.02,.10,1.)*step(7.5,fl)*z*9.; }
 else if(K==11){ vec4 bl=texture2D(tL,(vec2(mod(vL,uRas.x),floor(vL/uRas.x))+vT)*uRas.zw); col=bl.rgb; gR=.42; gM=0.; float v=smoothstep(2.2,1.5,vO.y)*fbm(vO.xy*1.6+id*9.)*.35; col=mix(col,vec3(.13,.11,.09),v); }
 else if(K==12){ vec2 q=vec2(vT.x,vT.y); float i=floor(id*uRas.y); vec4 bl=texture2D(tL,vec2(q.x*.5+mod(i,2.)*.5,(floor(i/2.)+q.y)/(uRas.y*.5))); col=vec3(.004); gR=.25; gE=vec3(1.,.42,.02)*bl.r*(1.2+1.4*uNight); }
 if(K==8){ float lm=dot(tc.rgb,vec3(.3,.6,.1)); gR=.06; gM=0.; gC=1.; if(fn>3.5)gE=vec3(1.,.93,.80)*nacht*3.4*smoothstep(.30,.85,lm); else { float rd=smoothstep(.02,.25,tc.r-tc.g); gE=vec3(1.,.015,.006)*rd*(nacht*.7+rem*3.4); if(rd<.2)gE+=vec3(1.,.27,.01)*kn*2.*lm; } if(fn>3.5&&tc.b>tc.r*.45)col=vec3(lm); }
 if(K==0||K==1||K==10){ float v=smoothstep(.55,.05,vO.y)*fbm(vec2(vO.x*4.+id*9.,vO.y*5.))*.55; col=mix(col,vec3(.105,.09,.072),v*(1.-gM*.6)); gR=mix(gR,.85,v); }
 diffuseColor.rgb=col;`;
const FN = `if(dot(gN,gN)>.0002){ vec3 dp1=dFdx(vW),dp2=dFdy(vW),wn=normalize((vec4(normal,0.)*viewMatrix).xyz); vec2 d1=dFdx(vT),d2=dFdy(vT); vec3 q1=cross(dp2,wn),q0=cross(wn,dp1),tT=q1*d1.x+q0*d2.x,tB=q1*d1.y+q0*d2.y; float dt=max(dot(tT,tT),dot(tB,tB)); if(dt>0.){ float sc=inversesqrt(dt)*(gl_FrontFacing?1.:-1.); wn=normalize(wn*sqrt(max(.05,1.-dot(gN,gN)))+(tT*gN.x+tB*gN.y)*sc); normal=normalize((viewMatrix*vec4(wn,0.)).xyz); } }`;
const AO = `{ float ao_=vMA.y,nv=clamp(dot(normalize((vec4(normal,0.)*viewMatrix).xyz),normalize(cameraPosition-vW)),0.,1.); vec3 aA=mix(ao_*vec3(1.),vec3(1.),.25*diffuseColor.rgb); reflectedLight.indirectDiffuse*=ao_*aA; float so=clamp(pow(nv+ao_,exp2(-16.*roughnessFactor-1.))-1.+ao_,0.,1.); reflectedLight.indirectSpecular*=so; reflectedLight.directDiffuse*=mix(1.,ao_,.35); ccIndirect*=smoothstep(.05,.55,ao_); }`;
let platen; function plaat() { // letters voor de kentekens: 0-18 letters, 21 L, 23 N, 24-33 cijfers
  if (platen) return platen; const c = document.createElement('canvas'), W = 96, H = 128; c.width = W * 8; c.height = H * 5; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const L = 'BDFGHJKLNPRSTVXZMWC'.padEnd(21) + 'L N' + '0123456789'; [...L].forEach((t, i) => { if (t === ' ') return; g.save(); g.translate((i % 8 + .5) * W, (Math.floor(i / 8) + 1) * H - 14); g.font = `700 ${H * 1.12}px Overpass, Arial, sans-serif`; const w = g.measureText(t).width; g.scale(Math.min(1, W * .84 / w), 1); g.fillText(t, 0, 0); g.restore(); });
  platen = new T.CanvasTexture(c); platen.flipY = false; platen.anisotropy = G.aniso || 8; platen.generateMipmaps = true; platen.minFilter = T.LinearMipmapLinearFilter; return platen; }
/** materiaal voor carrosserie en alles wat ondoorzichtig is, en het glas; alle wagens delen twee shaders */
let lakM = null, glasM = null; const AS = [0, 1, 2, 3, 4, 5, 6];
function basisM() { const un = { tC: eigenTex('tC'), tN: eigenTex('tN'), tL: eigenTex('tL'), tP: { value: plaat() }, uBel: eigenWaarde('uBel', new T.Vector4(), 'vec4'), uRas: eigenWaarde('uRas', new T.Vector4(1, 1, 1, 1), 'vec4'), uL: eigenWaarde('uL', new T.Vector3(), 'vec3') }; for (const i of AS) un['uA' + i] = eigenWaarde('uA' + i, new T.Vector4(0, 0, 0, 1), 'vec4');
  lakM = patch(new T.MeshPhysicalMaterial({ roughness: .4, clearcoat: 1, clearcoatRoughness: .04 }), { key: 'wagen', refl: '1.', snow: 'step(vI.y,-.5)*step(.45,vO.y)*step(vK.x,4.5)', vHead: VH, vNormal: VN, vBegin: VB, fHead: FH, fColor: FC, fRough: 'roughnessFactor=mix(gR,gR*.65,uWet);', fNormal: FN, fEmis: 'metalnessFactor=gM; totalEmissiveRadiance+=gE; totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,.55)*vMA.y*(.30+.70*clamp((vec4(normal,0.)*viewMatrix).y,0.,1.));', fMat: 'material.clearcoat=gC; material.clearcoatRoughness=mix(.045,.03,uWet);', fAo: AO, uniforms: un });
  glasM = patch(new T.MeshStandardMaterial({ roughness: .03, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }), { refl: '1.', key: 'wagenglas', snow: '0.', vHead: VH, vNormal: VN, vBegin: VB, fHead: FH, fColor: FC, fRough: 'roughnessFactor=gR;', fEmis: 'metalnessFactor=0.; totalEmissiveRadiance+=gE; { float nv=clamp(dot(normalize((vec4(normal,0.)*viewMatrix).xyz),normalize(cameraPosition-vW)),0.,1.); diffuseColor.a=clamp(gAl+(1.-gAl)*smoothstep(.58,.0,nv)*.46,0.,1.); diffuseColor.rgb*=diffuseColor.a; }', uniforms: un }); }
function mats(h, t) { if (!lakM) basisM(); const p = { tC: t.C, tN: t.N, tL: t.L || WIT(), uBel: new T.Vector4(...(t.bel || [0, 0, 0, 0])), uRas: new T.Vector4(...(t.ras || [1, 1, 1, 1])), uL: new T.Vector3(h.hi[0], (h.lo[2] + h.hi[2]) / 2, h.hi[1]) };
  for (const i of AS.slice(0, 5)) { const w = h.wiel[i]; p['uA' + i] = w ? new T.Vector4(...w.c, w.f ? -w.r : w.r) : new T.Vector4(0, 0, 0, 1); } p.uA5 = new T.Vector4(0, 0, 0, 1); p.uA6 = new T.Vector4(0, 0, 0, 0); if (h.trap) p.uA5.set(...h.trap, .345 * 2.3); if (h.stuur) p.uA6.set(...h.stuur, 1); return { a: variant(lakM, p), g: variant(glasM, p) }; }
let wit; const WIT = () => wit ??= px(0, 0, 0, 0, true);
// ---- belettering: verzonnen bedrijven, plus politie en ambulance
const doek = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }, ctex = (c, s = true) => { const t = new T.CanvasTexture(c); t.flipY = false; if (s) t.colorSpace = T.SRGBColorSpace; t.anisotropy = G.aniso || 8; return t; };
const TX = (g, t, x, y, px, k, w = 700, al = 'center', mw = 1e4) => { g.font = `${w} ${px}px Overpass, Arial, sans-serif`; g.fillStyle = k; g.textAlign = al; g.textBaseline = 'middle'; const b = g.measureText(t).width; g.save(); g.translate(x, y); if (b > mw) g.scale(mw / b, mw / b); g.fillText(t, 0, 0); g.restore(); };
const tulp = (g, x, y, s, k) => { g.fillStyle = '#2f6b34'; g.fillRect(x - s * .04, y, s * .08, s * 1.1); g.beginPath(); g.ellipse(x + s * .22, y + s * .72, s * .11, s * .42, .5, 0, 7); g.ellipse(x - s * .22, y + s * .8, s * .1, s * .38, -.5, 0, 7); g.fill(); g.fillStyle = k; g.beginPath(); g.moveTo(x - s * .3, y - s * .42); g.quadraticCurveTo(x - s * .15, y - s * .2, x, y - s * .5); g.quadraticCurveTo(x + s * .15, y - s * .2, x + s * .3, y - s * .42); g.quadraticCurveTo(x + s * .42, y + s * .12, x, y + s * .16); g.quadraticCurveTo(x - s * .42, y + s * .12, x - s * .3, y - s * .42); g.fill(); };
function truckBeeld() { const W = 1024, H = 416, [c, g] = doek(W * 2, H * 4), L = [
  ['#f3f1ea', () => { g.fillStyle = '#0b3a6b'; g.fillRect(0, 300, W, 116); g.beginPath(); g.moveTo(80, 220); g.lineTo(170, 120); g.lineTo(260, 220); g.fill(); g.fillRect(105, 215, 130, 85); g.fillStyle = '#f3f1ea'; g.fillRect(150, 240, 40, 60); TX(g, 'VAN DER GEIJN', 640, 130, 104, '#0b3a6b', 900, 'center', 660); TX(g, 'verhuizingen', 640, 222, 60, '#c8281e', 600); TX(g, 'Wij tillen er niet zwaar aan', 512, 358, 52, '#ffffff', 600); }],
  ['#f0c95a', () => { g.fillStyle = '#7a3c12'; g.beginPath(); g.ellipse(230, 215, 170, 98, -.12, 0, 7); g.fill(); g.strokeStyle = '#f7dca0'; g.lineWidth = 13; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(125 + i * 62, 150 - i * 6); g.quadraticCurveTo(150 + i * 62, 205, 128 + i * 62, 262 - i * 6); g.stroke(); } TX(g, 'Geinbrood', 700, 165, 132, '#5a2708', 900, 'center', 580); TX(g, 'ambachtelijke bakkerij', 700, 262, 48, '#5a2708', 600); TX(g, 'Vers van gisternacht', 700, 338, 42, '#a02014', 600); }],
  ['#0d5a3a', () => { g.fillStyle = '#f4c21b'; g.fillRect(0, 330, W, 26); for (let i = 0; i < 9; i++) tulp(g, 70 + i * 34, 190 + (i % 3) * 22, 88, ['#e8412f', '#f7b21b', '#f28bb0'][i % 3]); TX(g, 'Jutphaas', 700, 130, 118, '#ffffff', 900); TX(g, 'bloemen & planten', 700, 236, 58, '#f4c21b', 600); TX(g, 'Ook voor als u iets goed te maken heeft', 512, 384, 34, '#ffffff', 500); }],
  ['#d9d9d6', () => { g.fillStyle = '#8d8d88'; g.fillRect(70, 130, 270, 190); g.fillStyle = '#6d6d68'; for (let i = 0; i < 4; i++) g.fillRect(90 + i * 64, 150, 40, 170); g.fillStyle = '#4a7ea8'; g.fillRect(40, 320, 330, 34); TX(g, 'PLOFSLUIS', 690, 140, 122, '#34342f', 900, 'center', 600); TX(g, 'transport & opslag', 690, 236, 56, '#34342f', 600); TX(g, 'Sinds 1937 in het Kanaal in de weg', 690, 330, 36, '#8a1c14', 600); }],
  ['#ffffff', () => { const q = g.createLinearGradient(0, 0, W, 0); q.addColorStop(0, '#0a7fc2'); q.addColorStop(1, '#083a78'); g.fillStyle = q; g.fillRect(0, 0, W, H); g.fillStyle = '#ffffff'; for (const [x, y, r] of [[150, 150, 52], [240, 235, 34], [110, 280, 26], [290, 130, 22]]) { g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.lineWidth = 9; g.strokeStyle = '#fff'; g.stroke(); } TX(g, 'Merwede Koelvers', 665, 170, 92, '#ffffff', 800, 'center', 660); TX(g, 'vis, ijs en koude handen', 665, 272, 48, '#bfe4ff', 500); }],
  ['#7c1622', () => { g.fillStyle = '#f2c14e'; for (let i = 0; i < 5; i++) { const x = 90 + i * 66; g.fillRect(x, 170, 40, 160); g.beginPath(); g.moveTo(x, 172); g.quadraticCurveTo(x + 4, 140, x + 13, 120); g.lineTo(x + 13, 86); g.lineTo(x + 27, 86); g.lineTo(x + 27, 120); g.quadraticCurveTo(x + 36, 140, x + 40, 172); g.fill(); } TX(g, 'Lek & Linge', 715, 150, 112, '#ffffff', 900, 'center', 560); TX(g, 'drankengroothandel', 715, 245, 50, '#f2c14e', 600); TX(g, 'De chauffeur drinkt thee', 715, 330, 38, '#ffffff', 500); }],
  ['#ff7a12', () => { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(60, 250); g.lineTo(230, 90); g.lineTo(215, 185); g.lineTo(330, 170); g.lineTo(150, 340); g.lineTo(168, 238); g.fill(); TX(g, 'GeinExpress', 690, 160, 122, '#ffffff', 900, 'center', 600); TX(g, 'Vandaag besteld, morgen verdwaald', 690, 268, 40, '#3a1602', 600, 'center', 600); }],
  ['#f6f6f4', () => { for (let i = 0; i < 4; i++) { g.fillStyle = ['#e4002b', '#ffffff', '#003da5', '#e4002b'][i]; g.fillRect(0, 340 + i * 19, W, 19); } g.fillStyle = '#e4002b'; g.beginPath(); g.arc(190, 180, 120, 0, 7); g.fill(); TX(g, '030', 190, 186, 118, '#ffffff', 900); TX(g, 'Bouwstoffen Zuilenstein', 660, 140, 74, '#222', 800, 'center', 640); TX(g, 'zand, grind en goede raad', 660, 232, 48, '#003da5', 600); }]];
  L.forEach(([bg, f], i) => { g.save(); g.translate(i % 2 * W, (i >> 1) * H); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.fillStyle = bg; g.fillRect(0, 0, W, H); f(); g.restore(); }); return ctex(c); }
let film = null; function busBeeld() { const R = ['74  Nieuwegein Centrum', '77  Utrecht Centraal', '65  IJsselstein', '48  Vianen Lekbrug', '74  Fokkesteeg via Zuilenstein', '80  Houten Station', 'Geen dienst', '99  Verkeerde Kant Op', '47  Stadshuis', '66  Galecop P+R'], [c, g] = doek(2048, 128 * 16); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); const [d, k] = doek(168, 21), schrijf = (t, i) => { k.fillStyle = '#000'; k.fillRect(0, 0, 168, 21); k.fillStyle = '#fff'; k.font = '700 19px Overpass, Arial, sans-serif'; k.textBaseline = 'middle'; const w = k.measureText(t).width; k.save(); if (w > 164) k.scale(164 / w, 1); k.fillText(t, 2, 12); k.restore(); const D = k.getImageData(0, 0, 168, 21).data; const x0 = i % 2 * 1024, y0 = (i >> 1) * 128; g.fillStyle = '#000'; g.fillRect(x0, y0, 1024, 128); /* eerst leeg, anders schemeren de randjes van de vorige lijn door */ for (let y = 0; y < 21; y++) for (let x = 0; x < 168; x++) { const v = D[(y * 168 + x) * 4]; g.fillStyle = v > 110 ? '#fff' : '#0d0d0d'; g.beginPath(); g.arc(x0 + 8 + (x + .5) * 6, y0 + 1 + (y + .5) * 6, 2.5, 0, 7); g.fill(); } }; for (let i = 0; i < 32; i++) schrijf(R[i % 10], i); const tx = ctex(c, false); film = { tx, schrijf, L: new Map(), n: 0 }; return tx; }
/** tekst op de lijnfilm van een echte lijnbus; geeft het nummer waarmee de bus dat vak kiest. De laatste 22 vakken van de film zijn vrij voor lijnen die nu rijden */
export function busLijn(t) { if (!film) return .5; let i = film.L.get(t); if (i === undefined) { if (film.L.size < 22) i = 10 + film.L.size; else { const [k, v] = film.L.entries().next().value; film.L.delete(k); i = v; } film.schrijf(t, i); film.tx.needsUpdate = true; } else film.L.delete(t); film.L.set(t, i); return ((i + .5) / 32 - .001) / .998; }
const VAN = [['Lek & Zn.', 'loodgieters', 'Druppelt het? Bel. Stroomt het? Ren.', '#0b4f9e'], ['De Kwast', 'schilderwerken', 'Nooit geverfd, altijd geschilderd', '#b3261e'], ['Kapitein Klus', 'klusbedrijf', 'Hij komt echt. Dinsdag. Denk ik.', '#e07a10'], ['GeinNet', 'glasvezel', 'Sneller dan de sneltram', '#6a1b9a'], ['De Nok', 'dakdekkers', 'Wij zitten er bovenop', '#2b2b2b'], ['Dichtbij', 'thuiszorg', 'Met koffie en aandacht', '#1c8a6a'], ['Bezorgd!', 'pakketdienst', 'U was weer niet thuis', '#ee5a00'], ['Gras & Zo', 'hoveniers', 'Uw tuin, onze modder', '#3a7d1e']];
function vanBeeld() { const W = 1024, H = 512, [c, g] = doek(W * 2, H * 5); VAN.forEach(([a, b, d, k], i) => { g.save(); g.translate(i % 2 * W, (i >> 1) * H); TX(g, a, 512, 170, 190, k, 900, 'center', 960); TX(g, b, 512, 318, 88, '#3a3a3a', 600, 'center', 900); g.fillStyle = k; g.fillRect(60, 385, 904, 7); TX(g, d, 512, 440, 48, k, 600, 'center', 900); g.restore(); });
  const st = (x0, y0, w, h, B) => { g.save(); g.translate(x0, y0); g.beginPath(); g.rect(0, 0, w, h); g.clip(); for (let i = -2; i < 12; i++) { const x = i * w / 9; B.forEach((k, j) => { g.fillStyle = k; g.beginPath(); const o = x + j * w / 24; g.moveTo(o, h); g.lineTo(o + w / 26, h); g.lineTo(o + w / 26 + h * .8, 0); g.lineTo(o + h * .8, 0); g.fill(); }); } g.restore(); };
  g.save(); g.translate(0, H * 4); st(0, 330, W, 150, ['#0033a0', '#e4002b']); TX(g, 'AMBULANCE', 512, 190, 168, '#0033a0', 900, 'center', 940); g.restore();
  // Nederlandse Nationale Politie — bovenflank: embleem + strak POLITIE-woordmerk + 0900-8844 (striping scherp in shader)
  g.save(); g.translate(W, H * 4); g.clearRect(0, 0, W, H);
  // gestileerd Politie-embleem (wetboek + vlam in koningsblauw/goud/wit, gecorrigeerd voor zij-projectie)
  g.save(); g.translate(185, 165); g.scale(.56, 1.0);
  g.fillStyle = '#003082'; g.beginPath(); g.roundRect(-62, -74, 124, 148, 22); g.fill();
  g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.stroke();
  g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-42, 42); g.lineTo(-42, -10); g.quadraticCurveTo(0, -2, 0, -10); g.lineTo(0, 42); g.quadraticCurveTo(-21, 50, -42, 42); g.fill();
  g.beginPath(); g.moveTo(42, 42); g.lineTo(42, -10); g.quadraticCurveTo(0, -2, 0, -10); g.lineTo(0, 42); g.quadraticCurveTo(21, 50, 42, 42); g.fill();
  g.fillStyle = '#f5b800'; g.beginPath(); g.moveTo(0, -58); g.quadraticCurveTo(26, -32, 16, -8); g.quadraticCurveTo(8, 6, 0, 12); g.quadraticCurveTo(-8, 6, -16, -8); g.quadraticCurveTo(-26, -32, 0, -58); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(0, -34); g.quadraticCurveTo(11, -18, 6, -4); g.quadraticCurveTo(0, 4, -6, -4); g.quadraticCurveTo(-11, -18, 0, -34); g.fill();
  g.restore();
  TX(g, 'POLITIE', 615, 162, 144, '#003082', 900, 'center', 620);
  TX(g, '0900-8844', 615, 250, 38, '#003082', 700, 'center', 360);
  g.restore(); return ctex(c); }
let vb; const brandBeeld = () => { const [c, g] = doek(1024, 128); g.fillStyle = '#b3100c'; g.fillRect(0, 0, 1024, 128); TX(g, 'BRANDWEER', 512, 70, 112, '#ffffff', 900, 'center', 980); return ctex(c); }; const BEL = { brand: () => ({ L: brandBeeld(), bel: [-3.6, 2.78, -1.2, 3.08] }), hgv: () => ({ L: truckBeeld(), ras: [2, 4, .5, .25] }), bus: () => ({ L: busBeeld(), ras: [2, 32, .5, .0625] }), sprinter: () => ({ L: vb ??= vanBeeld(), ras: [2, 5, .5, .2], bel: [-2.85, .52, 1.70, 1.92] }), gran: () => ({ L: vb ??= vanBeeld(), ras: [2, 5, .5, .2], bel: [-2.05, .34, 1.85, 1.05] }), merc: () => ({ L: vb ??= vanBeeld(), ras: [2, 5, .5, .2], bel: [-2.05, .32, 1.75, .94] }), tesla: () => ({ L: vb ??= vanBeeld(), ras: [2, 5, .5, .2], bel: [-2.08, .32, 1.80, .96] }), etron: () => ({ L: vb ??= vanBeeld(), ras: [2, 5, .5, .2], bel: [-2.12, .36, 1.85, 1.06] }) };
/** laadt één model; geeft { h, geo:{0,1,2,g}, a, g } */
export async function wagen(n) { const { h, m } = await ngm('w_' + n), t = h.tex ? await maps('w_' + n, h.tex) : { C: px(255, 255, 255, 255, true), N: px(128, 128, 128, 0) }; Object.assign(t, BEL[n]?.()); return { h, geo: m, ...mats(h, t) }; }

// ---- tekenen: per model drie detailniveaus, alles in één keer per soort
let beeldNr = 0; const EX = { kleur: true, vorig: true, extra: { iS: 1, iD: 4 } };
class Laag { constructor(scene, w, geo, cap, glas, schaduw, spiegel = true, castSh = true) { this.cap = cap; this.n = 0; const a = this.a = new Veel(verweef(geo, ['aC', 'aK']), w.a, cap, EX); this.L = [a]; a.castShadow = castSh && !schaduw; if (spiegel) inSpiegel(a); scene.add(a);
    if (glas) { const g = new Veel(verweef(glas, ['aC', 'aK']), w.g, cap, { deel: a }); g.castShadow = false; g.renderOrder = 5; scene.add(g); this.L.push(g); } if (schaduw) { const s = new Veel(verweef(schaduw, ['aC', 'aK']), w.a, cap, { deel: a }); s.layers.set(2); scene.add(s); this.L.push(s); } }
  put(M, col, dist, id, st, fl, L, o) { const a = this.a, i = this.n++, j = i * 16, k = i * 3, q = i * 5, E = a.E, K = a.K; M.toArray(a.A, j); if (o && o.vm && o.vf === beeldNr - 1) a.P.set(o.vm, j); else M.toArray(a.P, j); if (o) { M.toArray(o.vm ||= new Float32Array(16), 0); o.vf = beeldNr; } K[k] = col[0]; K[k + 1] = col[1]; K[k + 2] = col[2]; E[q] = dist; E[q + 1] = id; E[q + 2] = st; E[q + 3] = fl; E[q + 4] = L; }
  end() { for (const m of this.L) m.klaar(this.n); } }
export const vloot = {}; let KM = 900;
/** laadt alle modellen; caps: [dichtbij, midden, ver] */
export async function laadVloot(scene, TYPES, caps) { const fijn = { laag: 4, middel: 10, hoog: 16, ultra: 24 }[G.qn] || 10, mid = { laag: 20, middel: 32, hoog: 44, ultra: 60 }[G.qn] || 32; await Promise.all([...Object.keys(WAGENS), ...Object.keys(FIETSEN)].map(async n => { const w = await wagen(n), h = w.h, g = w.geo, c = caps[n] || 40, f = FIETSEN[n], ax = i => h.wiel.filter(q => q.f === i).reduce((a, q, _, l) => a + q.c[0] / l.length, 0); vloot[n] = [new Laag(scene, w, g[0], f ? 14 : fijn, g.g, g[1]), new Laag(scene, w, g[1], f ? 40 : mid), new Laag(scene, w, g[2], c, null, null, false, false)]; if (!f) { const t = WAGENS[n]; TYPES[n] = { L: h.hi[0] - h.lo[0], w: Math.min(1.28, (h.hi[2] - h.lo[2]) / 2 - .10), wr: h.wiel[0].r, ax: [ax(1), ax(0)], H: h.hi[1], k: t.k, big: t.big, n: t.n, oog: t.oog || [ax(1) - 1.36, Math.min(h.hi[1] - .30, 1.95), -.36] }; } })); }
export function beginVloot() { beeldNr++; for (const n in vloot) for (const l of vloot[n]) l.n = 0; const c = G.R.cam; KM = innerHeight * .5 / Math.tan(c.fov * Math.PI / 360) / (c.zoom || 1); }
/** M = matrix, o = voorwerp dat de vorige matrix onthoudt; kiest zelf het detailniveau naar grootte op het scherm en geeft het gekozen niveau terug (0/1/2 of -1) */
export function zetWagen(n, M, col, dist, id, st, fl = 0, L = -1, ref = 4.3, o = null) { const V = vloot[n]; if (!V) return -1; const e = M.elements, c = G.R.cam.position, d = Math.max(.1, Math.hypot(e[12] - c.x, e[13] - c.y, e[14] - c.z)), px = ref / d * KM, hiPx = { laag: 280, middel: 145, hoog: 110, ultra: 90 }[G.qn] || 145, midPx = { laag: 75, middel: 42, hoog: 34, ultra: 28 }[G.qn] || 42; let k = px > hiPx ? 0 : px > midPx ? 1 : 2; while (k < 3 && V[k].n >= V[k].cap) k++; if (k < 3) { V[k].put(M, col, dist, id, st, fl, L, o); return k; } else if (V[1].n < V[1].cap) { V[1].put(M, col, dist, id, st, fl, L, o); return 1; } return -1; }
export function eindVloot() { for (const n in vloot) for (const l of vloot[n]) l.end(); }
