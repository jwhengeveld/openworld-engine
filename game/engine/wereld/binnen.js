// De winkel in: de kamer achter de pui bouwen, naar binnen en naar buiten gaan, het licht binnen en de kijk naar buiten.
import * as T from 'three';
import { perDing, G, U, clamp, hash2 } from '../kern/core.js';
import { GB } from '../bouw/geo.js';
import { warenVel } from '../bouw/waren.js';
import { bordVel, waarM } from './markt.js';
import { logoVel } from '../bouw/logo.js';
import { etiketten, drukwerk } from './kamer/drukwerk.js';
import { maakGeo } from './kamer/vormen.js';
import { bouwKamer } from './kamer/bouwen.js';
import { celBij } from './woning/omtrek.js';
import { houdBinnen, kruist, totLijn } from './woning/lopen.js';
export { kleed } from './kamer/vormen.js';

export const inside = { S: null, on: false, box: [], npc: [], W: 9, D: 11 };
let grp,
  inMat,
  glasM,
  rt,
  rtB,
  uOutRef,
  etiket,
  schaduw,
  druk,
  portalCam,
  portalTel = 0,
  staat = null,
  kijkAchter = false;
const Y0 = 400;

// ---- materiaal: eigen licht, zodat het binnen altijd warm en helder is, wat voor weer het buiten ook is. Alle kamers delen een shader; maten en kleuren staan per voorwerp in userData.
const KOPB = /* glsl */ `uniform vec4 uWD,uLa; uniform vec3 uWarm,uWand,uDag; uniform float uBel; uniform sampler2D uOut;
/* wat een glanzend vlak in de kamer weerkaatst: wanden met spullen, lampen in een raster, en licht door de etalage */
vec3 kaats(vec3 p,vec3 R,float ro){ vec3 iv=1./(R+vec3(1e-5)); float tx=((R.x>0.?uWD.x*.5:-uWD.x*.5)-p.x)*iv.x,ty=((R.y>0.?3.2:0.)-p.y)*iv.y,tz=((R.z>0.?uWD.y:0.)-p.z)*iv.z; float t=max(0.,min(tx,min(ty,tz))); vec3 q=p+R*t; vec3 c=uWand*.78; if(t>=ty-.001){ if(R.y>0.){ vec2 ce=vec2(uWD.x,uWD.y)/uLa.xy,g=abs(fract(vec2(q.x/ce.x+uLa.x*.5,q.z/ce.y))-.5)*ce; float pa=uLa.w<.5?smoothstep(.22+ro*.8,.12-ro*.2,g.x)*smoothstep(.75+ro*.8,.6-ro*.2,g.y):smoothstep(.24+ro*.9,.05-ro*.05,length(g))*1.1; c=vec3(uLa.w<.5?.42:.10)+3.4*pa; } else c=uWand*.36; }
 else { float k=vn(vec2(q.x+q.z,q.y*1.7)*2.6); c*=mix(.72,1.15,k)*smoothstep(-.6,1.5,q.y); if(tz<=tx&&R.z<0.) c=uWD.w>.5?uDag*(.55+.45*smoothstep(0.,2.2,q.y))*step(q.y,2.9):textureLod(uOut,vec2(.5-q.x/uWD.x,1.-clamp((q.y-.1)/2.8,.02,.98)),ro*7.).rgb*step(q.y,2.95); } return c; }`;
const per = () => ({
  uWD: perDing('uWD', new T.Vector4(9, 11, 3.2, 0)),
  uLa: perDing('uLa', new T.Vector4(2, 3, 2.95, 0)),
  uWarm: perDing('uWarm', new T.Color(1, 0.95, 0.87)),
  uWand: perDing('uWand', new T.Color(0.6, 0.6, 0.6)),
  uDag: perDing('uDag', new T.Color(0.5, 0.5, 0.5)),
  uMO: perDing('uMO', new T.Vector3()),
  uMT: perDing('uMT', new T.Vector4(1, 0, 0, 1)),
  uBel,
  uOut: uOutRef,
});
/** licht dat door de etalage valt: in de hal en buiten. Belichting: 's nachts staat het oog verder open, dan mag de winkel wat lager */
export const dagHal = new T.Color(0.5, 0.45, 0.4),
  dagBuiten = new T.Color(0.6, 0.6, 0.65);
const uBel = { value: 1 };
/** stemt de lichtkleuren binnen en buiten af op het huidige daglicht */
export function binnenLicht() {
  const e = G.R?.r?.toneMappingExposure || 0.97,
    h = U.uHal.value,
    a = U.uAmb.value;
  uBel.value = clamp(0.99 / e, 0.5, 1.25) * (1 + 0.1 * G.night);
  dagHal.setRGB(h.x * 1.5 + a.r * 0.5, h.y * 1.5 + a.g * 0.5, h.z * 1.5 + a.b * 0.5);
  dagBuiten.setRGB(a.r * 1.7 + 0.02, a.g * 1.7 + 0.018, a.b * 1.7 + 0.015);
}
/** maakt de groep, tekendoelen en materialen voor het binnenzicht van winkels */
export function buildInside(scene, uni) {
  grp = new T.Group();
  grp.visible = false;
  scene.add(grp);
  const mkRt = () =>
    new T.RenderTarget(1024, 512, {
      type: T.HalfFloatType,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
    });
  rt = mkRt();
  rtB = mkRt();
  uOutRef = { value: rt.texture };
  etiket = etiketten();
  druk = drukwerk();
  const sc = document.createElement('canvas');
  sc.width = 768;
  sc.height = 512;
  schaduw = new T.CanvasTexture(sc);
  schaduw.flipY = false;
  schaduw.colorSpace = T.NoColorSpace;
  inMat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      ...per(),
      tA: uni.tA,
      tN: uni.tN,
      uEt: { value: etiket },
      uDr: { value: druk },
      uLo: { value: logoVel() },
      uSc: { value: schaduw },
      uWa: { value: warenVel() },
      uBo: { value: (waarM(uni), bordVel()) },
      uPl: perDing('uPl', new T.Vector4(0, 0, 1, 1)),
    },
    vertexShader:
      'attribute vec4 aC,aR; uniform vec3 uMO; uniform vec4 uMT; varying vec3 vN,vC,vP,vL,vO; varying vec4 vR; flat out float vK; void main(){ vL=position; vN=normal; vC=aC.rgb*aC.rgb; vR=aR; vK=aC.a*255.; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vec3 d=cameraPosition-uMO; vO=vec3(dot(d.xz,uMT.xy),d.y,dot(d.xz,uMT.zw)); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader:
      KOPB +
      /* glsl */ `uniform sampler2DArray tA; uniform sampler2DArray tN; uniform sampler2D uEt,uSc,uWa,uBo,uDr,uLo; uniform vec4 uPl; varying vec3 vN,vC,vP,vL,vO; varying vec4 vR; flat in float vK;
vec3 pcol(float h){ return h<.16?vec3(.62,.07,.05):h<.30?vec3(.80,.55,.08):h<.44?vec3(.08,.28,.55):h<.58?vec3(.12,.42,.16):h<.72?vec3(.72,.70,.66):h<.84?vec3(.55,.20,.42):vec3(.10,.10,.12); }
/* stof met een patroon: 1 strepen, 2 verticaal, 3 ruit, 4 stippen, 5 bloemen, 6 denim, 7 luipaard, 8 kabels, 9 krijtstreep */
vec3 stof(vec3 a,float p,vec2 u,float ds){ vec3 b=ds>.5?vec3(.80,.78,.73):a*.28; float px=fwidth(u.x)+fwidth(u.y),z=clamp(1.3-px*26.,0.,1.); if(p<1.5)return mix(a,b,smoothstep(.45-px*14.,.45+px*14.,abs(fract(u.y*18.)-.5)*1.4)*z+.35*(1.-z)); if(p<2.5)return mix(a,b,smoothstep(.45-px*14.,.45+px*14.,abs(fract(u.x*22.)-.5)*1.4)*z+.35*(1.-z)); if(p<3.5){ vec2 f=abs(fract(u*9.)-.5); vec3 c=mix(a,b,.5*step(.27,f.x)); c=mix(c,b,.5*step(.27,f.y)); return mix(c,vec3(.75,.55,.12),.6*step(.482,max(f.x,f.y))*z); } if(p<4.5){ vec2 g=u*24.; g.x+=.5*mod(floor(g.y),2.); return mix(a,b,smoothstep(.30,.22,length(fract(g)-.5))*z+.16*(1.-z)); }
 if(p<5.5){ vec2 g=u*13.,i=floor(g),f=fract(g)-.5-(h22(i)-.5)*.5; float h=h21(i+3.),r=length(f),t=atan(f.y,f.x); vec3 k=h<.35?vec3(.75,.10,.14):h<.6?vec3(.85,.55,.10):h<.8?vec3(.80,.72,.66):vec3(.20,.30,.62); vec3 c=mix(a,vec3(.05,.16,.06),.8*step(.62,vn(u*40.))*z); return mix(c,k,smoothstep(.02,-.02,r-.24-.07*cos(t*5.+h*9.))*step(.18,h21(i+9.))*(.4+.6*z)); }
 if(p<6.5)return a*(.72+.5*vn(u*vec2(420.,70.))*z+.28*(1.-z))*(.85+.35*vn(u*5.)); if(p<7.5){ float n=vn(u*34.),m=vn(u*34.+31.); return mix(mix(a,a*.55,smoothstep(.50,.62,m)),vec3(.03,.022,.018),smoothstep(.60,.66,n)*z+.3*(1.-z)); } if(p<8.5)return a*(.66+.5*abs(sin(u.x*75.+sin(u.y*60.)*1.4))*z+.3*(1.-z)); return mix(a,vec3(.55),.55*step(.47,abs(fract(u.x*30.)-.5))*z); }
void main(){ if(uCut>.01){ vec2 ch=normalize(cameraPosition.xz-uPlayer.xz+vec2(1e-4)); if(vP.y>uPlayer.y+2.5||(vP.y>uPlayer.y+.95&&dot(vP.xz-uPlayer.xz,ch)>.55))discard; }
 vec3 V=normalize(vO-vL),N0=normalize(vN); if(dot(N0,V)<0.)N0=-N0; vec3 N=N0,a=vC,n=vec3(0.,0.,1.); int P=int(vK+.5); float em=0.,ro=vR.x,ao=1.,me=0.; vec2 uv=abs(N0.y)>.6?vL.xz:abs(N0.x)>.6?vL.zy:vL.xy;
 if(P==6){ gl_FragColor=vec4(texture2D(uOut,vec2(vR.y,1.-vR.z)).rgb,1.); return; }
 if(P==0){ me=vR.y; em=vR.z*8.; }
 else if(P==1){ float pl=floor(vL.x/.18),e=floor(vL.z/1.6+h11(pl)*5.); vec3 q=vec3(vec2(vL.x,vL.z*.5)/1.2+vec2(h11(pl*3.+e),h11(e+pl*7.))*3.,11.); a*=mix(vec3(1.),texture(tA,q).rgb/.2,.72)*(.84+.30*h21(vec2(pl,e))); n=texture(tN,q).rgb*2.-1.; ro=.34+.20*h21(vec2(e,pl)); float fx=min(fract(vL.x/.18),1.-fract(vL.x/.18))*.18,fz=fract(vL.z/1.6+h11(pl)*5.),px=fwidth(vL.x)+.0006; a*=mix(1.,.45,smoothstep(.0022+px,.0008,fx)*clamp(.006/px,0.,1.)); a*=1.-.5*step(min(fz,1.-fz)*1.6,.0016); n.xy*=.12; }
 else if(P==2){ vec2 t=vL.xz/.6,c=floor(t),f=abs(fract(t)-.5); float j=max(f.x,f.y),px=fwidth(vL.x)+fwidth(vL.z); a*=(.92+.11*h21(c))*(.90+.18*fbm(vL.xz*4.+c*3.)); n=vec3((h22(c)-.5)*.010,1.); ro=.10+.06*vn(vL.xz*3.); float vg=smoothstep(.4940-px*.5,.4965,j)*clamp(.012/(px+.001),0.,1.); a*=1.-.42*vg; ro=mix(ro,.8,vg); }
 else if(P==3){ vec3 q=vec3(uv/2.2,8.); a*=mix(vec3(1.),texture(tA,q).rgb/.25,.16); n=texture(tN,q).rgb*2.-1.; n.xy*=.22; ro=.85; if(vL.y<.09){ a=mix(a,vec3(.60,.59,.57),.75); ro=.4; if(vL.y>.082)a*=.5; } }
 else if(P==12){ vec3 q=vec3(uv/1.35,9.); a=texture(tA,q).rgb*vC*2.1; n=texture(tN,q).rgb*2.-1.; ro=.85; if(vL.y<.09){ a=vec3(.05); ro=.35; } }
 else if(P==4){ vec2 f=abs(fract(vL.xz/.6)-.5); a*=.94+.10*h21(floor(vL.xz*90.)); if(max(f.x,f.y)>.482)a=vec3(.74); }
 else if(P==5){ float s=floor(vL.y/.33),fy=fract(vL.y/.33),g=floor(uv.x/.36),fw=fwidth(uv.x)/.019; ro=.5; vec3 gat=vec3(.018,.013,.010);
  if(fy<.07){ a=vec3(.27,.17,.09); } else { float x=uv.x/.019,b=floor(x),p=floor(b*.5),dik=step(.52,h21(vec2(p,s+2.))),id=mix(b,p*2.+.5,dik),fx=mix(fract(x),fract(x*.5),dik),h=.60+.28*h21(vec2(floor(id/7.),s))*(.8+.2*h21(vec2(id,s+3.))),kl=h21(vec2(id,s)); vec3 k=kl>.62?mix(vec3(.70,.67,.60),vec3(.05,.05,.06),step(.84,kl)):pcol(kl/.62); k*=.75+.4*h21(vec2(s,id)); float ti=step(.52,vn(vec2(fy*85.,id*7.3)))*step(.30,fx)*step(fx,.70)*step(.20,fy)*step(fy,.30+.32*h21(vec2(id,9.))); k=mix(k,dot(k,vec3(.33))>.3?vec3(.04):vec3(.80,.74,.55),ti*.85*clamp(1.4-fw*2.2,0.,1.)); k*=mix(.72,mix(.25,1.,smoothstep(0.,.16,min(fx,1.-fx))),clamp(1.4-fw,0.,1.)); a=fy>h+.07?gat:k; n.x=(fx-.5)*1.2*clamp(1.4-fw,0.,1.); } }
 else if(P==7){ em=1.; } else if(P==8){ float t=step(.6,vn(vec2(uv.x*26.,floor(vL.y*12.)*7.)))*step(.35,fract(vL.y*12.)); a=mix(vec3(.02),vec3(.8,.75,.62),t); em=.22*t; }
 else if(P==9){ a=texture2D(uEt,vR.yz).rgb; ro=.32; }
 else if(P==10){ float pa=floor(vR.y*16.+.5),w=vn(uv*vec2(30.,3.)+vC.xy*40.); if(pa>.5)a=stof(a,pa,uv,vR.z); a*=(.76+.42*w)*(.94+.12*step(.5,fract(uv.y*260.))*clamp(1.5-fwidth(uv.y)*300.,0.,1.)); n.x=(w-.5)*.6; ro=.96; }
 else if(P==11||P==18){ vec3 q=P==18?vec3(uv.xy*vec2(.45,1.)/1.1+vec2(floor(uv.x/.078)*.37,vC.y*9.+floor(uv.x/.078)*.21),11.):vec3(uv.yx*vec2(.45,1.)/1.1+vC.xy*9.,11.); vec3 h=texture(tA,q).rgb; a*=mix(vec3(1.),h/.2,.62); n=texture(tN,q).rgb*2.-1.; n.xy*=.3; } else if(P==13){ me=1.; ro=.03; a=vec3(.90,.92,.93); }
 else if(P==17){ float q=fract((vL.y-.068)/.37)*.37/.034,x=uv.x/.118,c=floor(x),f=fract(x); a*=.62; if(f>.16&&f<.80&&q>.06&&q<.94){ a=h21(vec2(c,floor(vL.y/.37)))>.82?vec3(.90,.72,.05):vec3(.86,.85,.82); float t=step(.45,vn(vec2(uv.x*330.,c*3.+floor(q*2.6))))*step(.26,f)*step(f,f>.5?.72:.44)*step(.24,q)*step(q,.80); a=mix(a,vec3(.04),t*clamp(1.6-fwidth(uv.x)*260.,0.,1.)); } ro=.35; }
 else if(P==16){ a=texture2D(uEt,vR.yz).rgb; em=.42; ro=.1; } else if(P==14)a*=texture2D(uWa,vR.yz).rgb*1.15; else if(P==28){ a*=lum(texture2D(uWa,vR.yz).rgb)*2.5; ro=.93; } else if(P==15){ a=texture2D(uBo,vR.yz).rgb; ro=.6; }
 else if(P==19||P==20){ vec4 l=texture2D(uLo,vR.yz); if(l.a<.45)discard; a=max(l.rgb,vec3(.004)); em=P==20?.34:0.; ro=.35; }
 else if(P==21||P==22){ a=texture2D(uDr,vR.yz).rgb; ro=P==22?.12:.42; em=P==22?.40*vC.r:0.; }
 else if(P==23){ vec2 t=vec2(uv.x/.152,uv.y/.076); t.x+=.5*mod(floor(t.y),2.); vec2 f=min(fract(t),1.-fract(t))*vec2(.152,.076); float d=min(f.x,f.y),px=fwidth(uv.x)+fwidth(uv.y),vg=smoothstep(.0022+px*.6,.0010,d)*clamp(.008/(px+.0005),0.,1.); a*=.93+.10*h21(floor(t)); a=mix(a,a*.45+.10,vg); ro=mix(.08,.8,vg); n.xy=(h22(floor(t))-.5)*.03; }
 else if(P==24){ float w=vn(vL.xz*260.),q=vn(vL.xz*41.); a*=mix(.95,.62+.5*w+.22*q,clamp(1.6-fwidth(vL.x)*180.,0.,1.))*(.9+.2*fbm(vL.xz*1.3)); ro=1.; }
 else if(P==25){ float f=fbm(vL.xz*.8+3.),g=fbm(vL.xz*7.); a*=.72+.38*f+.18*g; a*=1.-.18*smoothstep(.62,.75,vn(vL.xz*31.)); ro=.22+.25*g; }
 else if(P==27){ float g=fbm(uv*9.),l=vn(uv*46.),k=vn(uv*19.+7.); a=mix(vec3(.010,.030,.012),vec3(.10,.24,.06),smoothstep(.25,.8,l*.55+k*.45))*(.55+.8*g); n.x=(l-.5)*1.4; n.y=(k-.5)*1.4; ro=.75; }
 else if(P==29){ vec2 g=uv*42.,i=floor(g); float d0=9.; vec2 b0=i; for(int k=0;k<9;k++){ float fk=float(k); vec2 q=i+vec2(mod(fk,3.)-1.,floor(fk/3.)-1.),c=q+.5+(h22(q)-.5)*.7; float d=length(g-c); if(d<d0){ d0=d; b0=q; } } float h=h21(b0+7.); vec3 k=h<.2?vec3(.75,.05,.08):h<.38?vec3(.90,.55,.05):h<.54?vec3(.85,.80,.70):h<.68?vec3(.10,.45,.15):h<.82?vec3(.80,.20,.45):vec3(.10,.25,.65); a=mix(k,vC,vR.y)*(1.15-.9*d0*d0); ro=.18; n.xy=(g-b0-.5)*.7; }
 N=normalize(abs(N0.y)>.6?N0+vec3(n.x,0.,n.y):abs(N0.x)>.6?N0+vec3(0.,n.y,n.x):N0+vec3(n.x,n.y,0.)); vec2 fl=vec2(vL.x/uWD.x+.5,vL.z/uWD.y); float sc=texture2D(uSc,uPl.xy+clamp(fl,.012,.988)*uPl.zw).r; if(abs(N0.y)>.6&&vL.y<.02)ao=mix(.22,1.,sc); else ao=mix(.55+.45*sc,1.,smoothstep(0.,.5,vL.y));
 float hk=min(uWD.x*.5-abs(vL.x),min(uWD.y-vL.z,vL.z+(uWD.w>.5?2.:.3))); ao*=.62+.38*smoothstep(0.,.55,abs(N0.y)>.6?hk:min(vL.y,3.2-vL.y)+.12);
 vec3 L=vec3(.27)*(.72+.28*N.y)+vec3(.50,.485,.46)*max(-N.y,0.),sp=vec3(0.); vec2 g=fl*uLa.xy-.5,g0=floor(g); float al=max(ro*ro,.012); vec3 Nr=ro<.13?N:normalize(mix(N0,N,.12));
 for(int i=0;i<4;i++){ float fi=float(i); vec2 c=g0+vec2(mod(fi,2.),floor(fi*.5)),o=c-g,w=max(vec2(0.),1.-o*o); if(c.x>-.5&&c.y>-.5&&c.x<uLa.x-.5&&c.y<uLa.y-.5){ vec3 d=vec3((c.x+.5)/uLa.x*uWD.x-uWD.x*.5,uLa.z,(c.y+.5)/uLa.y*uWD.y)-vL; float r2=dot(d,d); vec3 l=d/sqrt(r2); float nl=max(dot(N,l),0.),I=max(l.y,.12)*3.1/(1.+r2*.30)*w.x*w.x*w.y*w.y; L+=vec3(nl*I); vec3 h=normalize(l+V); float nh=max(dot(Nr,h),0.),dd=nh*nh*(al*al-1.)+1.; sp+=vec3(min(al*al/(dd*dd),60.)*.012*nl*I); } }
 /* spotjes die op de wanden en de schappen staan gericht */
 { float dz=uWD.x*.5-abs(vL.x),da=uWD.y-vL.z,dw=min(dz,da); vec3 l=dz<da?normalize(vec3(-sign(vL.x)*.75,.85,.12)):normalize(vec3(.10,.85,-.75)); float u=dz<da?vL.z:vL.x,I=smoothstep(1.7,.25,dw)*(.72+.28*cos(u*5.0))*smoothstep(3.2,2.3,vL.y); float nl=max(dot(N,l),0.); L+=vec3(1.25)*nl*I; vec3 h=normalize(l+V); float nh=max(dot(Nr,h),0.),dd=nh*nh*(al*al-1.)+1.; sp+=vec3(min(al*al/(dd*dd),40.)*.010*nl*I); }
 L*=uWarm; vec3 dag=uWD.w>.5?uDag:textureLod(uOut,vec2(.5,.42),8.).rgb; vec3 wd=vec3(clamp(vL.x,-uWD.x*.38,uWD.x*.38),1.7,.0)-vL; float w2=dot(wd,wd)+.05; vec3 wl=wd/sqrt(w2); L+=dag*max(dot(N,wl)*.85+.15,0.)*max(-wl.z,0.)*uWD.x*2.2/(w2+uWD.x*1.2)*.9; L*=ao;
 float F=.04+.96*pow(1.-max(dot(N,V),0.),5.); F*=1.-ro*.75; vec3 rf=kaats(vL,reflect(-V,ro<.13?N:normalize(mix(N0,N,.12))),ro)*(.35+.65*ao); 
 vec3 f0=mix(vec3(F),a*(.72+.28*F)+.06*F,me); gl_FragColor=vec4((a*L*(1.-me)*1.12+sp*mix(vec3(1.),a*6.,me)*uWarm+rf*f0+a*em*3.4*uWarm)*uBel,1.); }`,
  });
  G.inMat = inMat;
  // glas: helder architectonisch etalageglas met contrast-afhankelijke binnenreflectie, randtint, lichte veeg en regendruppels
  glasM = new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    blendSrcAlpha: T.OneFactor,
    blendDstAlpha: T.OneMinusSrcAlphaFactor,
    uniforms: per(),
    vertexShader:
      'attribute vec4 aC; uniform vec3 uMO; uniform vec4 uMT; varying vec3 vN,vP,vL,vO,vW; varying vec4 vC; void main(){ vL=position; vN=normal; vC=aC; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vW=vec3(uMT.x*normal.x+uMT.z*normal.z,normal.y,uMT.y*normal.x+uMT.w*normal.z); vec3 d=cameraPosition-uMO; vO=vec3(dot(d.xz,uMT.xy),d.y,dot(d.xz,uMT.zw)); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader:
      KOPB +
      /* glsl */ `varying vec3 vN,vP,vL,vO,vW; varying vec4 vC; void main(){ if(uCut>.01&&vP.y>uPlayer.y+.95&&distance(vP.xz,uPlayer.xz)<9.)discard;
 vec3 V=normalize(vO-vL),N=normalize(vN),W=normalize(vW),Q=normalize(cameraPosition-vP); if(dot(N,V)<0.){N=-N;W=-W;}
 bool bui=vC.a>.5; float ndv=max(dot(N,V),0.), F=(bui?.038:.048)+(bui?.68:.76)*pow(1.-ndv,5.);
 float rainSpec=0.;
 if(bui&&uWet>.15){
   // Organische regendruppels en lopende strepen in twee verspringende lagen
   float wetK=smoothstep(.15,.85,uWet);
   float col1=floor(vL.x*19.), h1=h11(col1*17.3+3.1), spd1=.35+h1*.55;
   float y1=vL.y*6.5+uTime*spd1+h1*13., iy1=floor(y1), fy1=fract(y1)-.5, hr1=h21(vec2(col1,iy1));
   float fx1=fract(vL.x*19.)-.5-(hr1-.5)*.58;
   float d1=smoothstep(.16+hr1*.08,.04,length(vec2(fx1,fy1*1.9)))*step(.68,hr1);
   float st1=smoothstep(.045,.008,abs(fx1))*smoothstep(.05,.45,fract(y1*.5+hr1))*smoothstep(.95,.55,fract(y1*.5+hr1))*step(.76,hr1);
   float col2=floor(vL.x*37.+5.7), h2=h11(col2*29.1+7.4), spd2=.18+h2*.32;
   float y2=vL.y*13.+uTime*spd2+h2*9., iy2=floor(y2), fy2=fract(y2)-.5, hr2=h21(vec2(col2,iy2));
   float fx2=fract(vL.x*37.+5.7)-.5-(hr2-.5)*.52;
   float d2=smoothstep(.15,.03,length(vec2(fx2,fy2*1.4)))*step(.66,hr2);
   float rm=clamp((d1+d2*.65+st1*.38)*wetK,0.,1.);
   N=normalize(N+vec3((fx1*d1+fx2*d2)*.85,(fy1*d1+fy2*d2)*.55,0.));
   rainSpec=rm*(.18+.22*lum(uDag));
 }
 vec3 c; float reflVis=1.;
 if(bui&&vO.z<0.){
   c=omg(vP,reflect(-Q,W),.025);
 } else {
   float dagL=lum(uDag);
   reflVis=bui?mix(.86,.22,smoothstep(.08,.55,dagL)):1.;
   c=kaats(vL,reflect(-V,N),.04)*uBel*reflVis;
 }
 vec3 edgeTint=bui?mix(vec3(1.),vec3(.88,.99,.94),pow(1.-ndv,3.)*.38):vec3(1.);
 float veeg=bui?.006*smoothstep(.52,.94,fbm(vL.xy*2.3)):0.;
 vec3 wash=bui?vec3(0.):vC.rgb*vC.rgb*uBel*.08;
 vec3 outCol=c*F*edgeTint+wash+vec3(veeg+rainSpec)*(bui?max(uDag,vec3(.08)):vec3(.45));
 float alpha=clamp(F*(bui?.42:.74)+(bui?.015:.048)+veeg+rainSpec*.20,0.,.78);
 gl_FragColor=vec4(outCol,alpha); }`,
  });
}
/** plek voor de zachte vloerschaduw: 6 kamers op een plaat */
const vakSc = i => new T.Vector4((i % 3) / 3, ((i / 3) | 0) / 2, 1 / 3, 1 / 2);
function vloerSchaduw(K, i) {
  const c = schaduw.image,
    g = c.getContext('2d'),
    M = 256,
    X = (i % 3) * M,
    Y = ((i / 3) | 0) * M;
  g.save();
  g.beginPath();
  g.rect(X, Y, M, M);
  g.clip();
  g.fillStyle = '#fff';
  g.fillRect(X, Y, M, M);
  g.fillStyle = '#000';
  g.shadowColor = '#000';
  g.shadowOffsetX = 2000;
  for (const [bl, al] of [
    [13, 0.42],
    [4, 0.5],
  ]) {
    g.shadowBlur = bl;
    g.globalAlpha = al;
    for (const q of K.box)
      if (!q.dun)
        g.fillRect(
          X + ((q.x - q.w / 2) / K.W + 0.5) * M - 2000,
          Y + ((q.z - q.d / 2) / K.D) * M,
          (q.w / K.W) * M,
          (q.d / K.D) * M
        );
  }
  g.restore();
  schaduw.needsUpdate = true;
}

/** ruimte op maat: eerst het glas dat het dichtst bij is; bij een gewone kamer een lage zoom */
export const maakGroep = (K, i, extra) => {
  const g = new T.Group(),
    M = new T.Vector4(K.W, K.D, 3.2, K.echt ? 1 : 0),
    L = new T.Vector4(...K.lamp),
    wa = new T.Color(...K.warm),
    wd = new T.Color(...K.wand),
    pl = vakSc(i);
  vloerSchaduw(K, i);
  for (const [geo, mat] of [...K.geo.map(q => [q, inMat]), ...(K.glas ? [[K.glas, glasM]] : [])]) {
    geo.computeBoundingSphere();
    const m = new T.Mesh(geo, mat);
    m.userData = {
      uWD: M,
      uLa: L,
      uWarm: wa,
      uWand: wd,
      uPl: pl,
      uDag: new T.Color(0.5, 0.5, 0.5),
      uMO: new T.Vector3(),
      uMT: new T.Vector4(1, 0, 0, 1),
      ...extra,
    };
    m.matrixAutoUpdate = false;
    if (mat === glasM) m.renderOrder = 4;
    g.add(m);
  }
  return g;
};
// ---- losse kamer op hoogte Y0, voor puien waar je niet echt in kunt
/** rekent plek a, b ten opzichte van de winkelpui om naar wereld x, z */
export const toW = (a, b) => {
  const S = inside.S;
  return [S.x + S.tx * a - S.nx * b, S.z + S.tz * a - S.nz * b];
};
const vanaf = (S, x, z) => {
  const dx = x - S.x,
    dz = z - S.z;
  return [dx * S.tx + dz * S.tz, -(dx * S.nx + dz * S.nz)];
};
/** rekent wereld x, z om naar plek langs en achter de winkelpui */
export const toL = (x, z) => vanaf(inside.S, x, z);
/** Door welke gevel kijk je naar buiten? Een woning (inside.huis) heeft ook ramen aan de achterkant: dan telt de kant waar de camera heen kijkt */
function uitzicht(cam) {
  const S = inside.S;
  if (!inside.huis) return S;
  if (cam.matrixWorld) {
    const e = cam.matrixWorld.elements,
      v = -(e[8] * S.nx + e[10] * S.nz);
    if (Math.abs(v) > 0.12) kijkAchter = v < 0;
  }
  return kijkAchter ? inside.huis.achterkant : S;
}
const pM = new T.Matrix4(),
  pE = new T.Vector3();
/** rendert de echte 3D-straat buiten via een off-axis frustum op de etalageruit van de losse winkel */
export function updateBinnenUit(R, cam, force = false) {
  if (!inside.on || !inside.S || !rt || !R) return;
  if (!force && ++portalTel & 1) return;
  const S = uitzicht(cam),
    W = inside.W,
    r_ = R.r;
  portalCam ||= new T.PerspectiveCamera(62, 2, 0.2, 2600);
  const [ex, ez] = vanaf(S, cam.position.x, cam.position.z);
  const ey = clamp(cam.position.y - Y0, 0.6, 2.75);
  const ezC = Math.max(0.3, ez),
    d = ezC + 0.18;
  portalCam.position.set(S.x + S.tx * ex - S.nx * ezC, S.y + ey, S.z + S.tz * ex - S.nz * ezC);
  pM.makeBasis(new T.Vector3(-S.tx, 0, -S.tz), new T.Vector3(0, 1, 0), new T.Vector3(-S.nx, 0, -S.nz));
  portalCam.quaternion.setFromRotationMatrix(pM);
  portalCam.projectionMatrix.makePerspective(ex - W / 2, ex + W / 2, 2.9 - ey, 0.1 - ey, d, 2600);
  portalCam.projectionMatrixInverse.copy(portalCam.projectionMatrix).invert();
  portalCam.updateMatrixWorld(true);
  const prevVis = grp.visible,
    zs = G.sky?.showSunDisc,
    s0 = zs?.value,
    sp = G.sky?.position.clone();
  const prevTarget = r_.getRenderTarget();
  // Ping-pong tussen rt en rtB zodat uOut nooit gelijktijdig RenderAttachment en TextureBinding is (WebGPU!)
  const wRt = uOutRef.value === rt.texture ? rtB : rt;
  grp.visible = false;
  G.csm?.stil();
  if (sp) {
    G.sky.position.copy(portalCam.position);
    G.sky.updateMatrixWorld();
    if (zs) zs.value = 0;
  }
  // zelfde beeldvorm (kleur + beweging) als het hoofdbeeld, zodat alle materialen van de straat al klaarstaan
  const mrt = R.pass?.getMRT() || null,
    m0 = r_.getMRT();
  if (mrt && wRt.textures.length < 2) {
    const v = wRt.textures[0].clone();
    v.name = 'velocity';
    v.generateMipmaps = false;
    v.minFilter = T.LinearFilter;
    wRt.textures[0].name = 'output';
    wRt.textures.push(v);
  }
  r_.setRenderTarget(wRt);
  r_.setMRT(mrt);
  r_.render(R.scene, portalCam);
  r_.setMRT(m0);
  r_.setRenderTarget(prevTarget);
  uOutRef.value = wRt.texture;
  if (sp) {
    G.sky.position.copy(sp);
    G.sky.updateMatrixWorld();
    if (zs) zs.value = s0;
  }
  grp.visible = prevVis;
}
/** zet kamer K klaar op hoogte Y0, achter gevel S; wat er stond wordt opgeruimd */
function zetKamer(K, S) {
  if (staat === K) return;
  staat = K;
  while (grp.children.length) {
    const m = grp.children[0];
    m.geometry.dispose();
    grp.remove(m);
  }
  const M = new T.Matrix4()
      .makeBasis(new T.Vector3(S.tx, 0, S.tz), new T.Vector3(0, 1, 0), new T.Vector3(-S.nx, 0, -S.nz))
      .setPosition(S.x, Y0, S.z),
    g = maakGroep(K, 5, { uMO: new T.Vector3(S.x, Y0, S.z), uMT: new T.Vector4(S.tx, S.tz, -S.nx, -S.nz) });
  for (const m of [...g.children]) {
    m.matrix.copy(M);
    m.matrixWorldNeedsUpdate = true;
    m.frustumCulled = false;
    grp.add(m);
  }
}
/** Zet een woning alvast klaar terwijl de speler nog voor de deur wacht, zodat de tekenkaart alles kent voor hij binnenstapt. Met null gaat hij weer uit beeld */
export function zetKlaar(w) {
  if (inside.on) return;
  if (w) zetKamer(w.K, w.S);
  grp.visible = !!w;
}
/** Een woning in: K, S, P en veld uit woning/bouwen.js, bij = [a, b] waar je binnenkomt, deur = de deur (van buiten) waardoor je kwam. Geeft de vloerhoogte terug */
export function enterHuis({ K, S, P, veld }, R, bij, deur) {
  const n = P.D,
    wand = [...P.buiten, ...P.muren];
  Object.assign(inside, { S, on: true, W: P.W, D: P.D, box: [], npc: [], till: null, uit: deur, flip: 0 });
  inside.huis = {
    P,
    veld,
    wand,
    vakken: K.box,
    goed: [...bij],
    achterkant: { x: S.x - S.nx * n, z: S.z - S.nz * n, y: S.y, tx: -S.tx, tz: -S.tz, nx: -S.nx, nz: -S.nz },
  };
  /** kan de camera op plek (a, b) staan, h meter boven de vloer, zonder dat er een muur tussen hem en de speler zit? */
  inside.zicht = (a, b, h, van) => {
    const c = celBij(P.R, a, b);
    return (
      h < 2.55 &&
      c >= 0 &&
      P.R.cel[c] === 1 &&
      !wand.some(m => kruist(van[0], van[1], a, b, m) || totLijn(a, b, m)[0] < 0.16)
    );
  };
  G.portalEye = { x: deur.x, y: deur.y + 1.6, z: deur.z }; // hier hoor je de straat
  kijkAchter = false;
  zetKamer(K, S);
  binnenLicht();
  grp.visible = true;
  updateBinnenUit(R, { position: pE.set(S.x - S.nx * 1.7, Y0 + 1.64, S.z - S.nz * 1.7) }, true);
  return Y0;
}
/** bouwt de losse winkelkamer voor pui S en geeft de vloerhoogte terug */
export function enterShop(S, R, outfit) {
  const doos = G.doos,
    big = !doos && ['super', 'warenhuis', 'gym', 'boeken'].includes(S.kind),
    W = big ? 14 : 8.5,
    D = big ? 17 : 11;
  Object.assign(inside, { S, on: true, W, D, box: [], npc: [], huis: null, zicht: null, uit: null });
  G.portalEye = { x: S.x, y: S.y + 1.6, z: S.z };
  const K = { S, W, D, da: 0, dw: 1.5, op: [-W / 2, W / 2], hg: 2.95, echt: false, licht: G.mobile || G.q?.laag };
  for (const _ of bouwKamer(K));
  kamerPui(K);
  zetKamer(K, S);
  binnenLicht();
  grp.visible = true;
  // Direct eerste live portal-frame renderen
  updateBinnenUit(R, { position: pE.set(S.x - S.nx * 1.7, Y0 + 1.64, S.z - S.nz * 1.7) }, true);
  const E = 0.28;
  inside.box = K.box
    .filter(q => !q.dun)
    .map(q => [q.x - q.w / 2 - E, q.z - q.d / 2 - E, q.x + q.w / 2 + E, q.z + q.d / 2 + E]);
  inside.till = K.till ? [K.till.x, K.till.z] : [0, D - 2.4];
  inside.flip = 0;
  for (const p of K.npc) {
    const [x, z] = toW(p.x, p.z),
      wx = S.tx * p.dx - S.nx * p.dz,
      wz = S.tz * p.dx - S.nz * p.dz;
    inside.npc.push({
      ...outfit(),
      x,
      z,
      y: Y0 + (p.y || 0) - (p.pose === 3 ? 0.42 : 0),
      h: Math.atan2(-wz, wx),
      ph: hash2(p.x * 9, p.z) * 6,
      pose: p.pose || 0,
      v: 0,
      vis: 1,
    });
  }
  return Y0;
}
/** voorkant van de losse kamer: live 3D-portalruit + echt transparant etalageglas ervoor, stijlen en deur */
function kamerPui(K) {
  const b = new GB(),
    gl = new GB(),
    w2 = K.W / 2,
    y1 = 2.9,
    H = 3.2,
    o = 0;
  for (const [x, y, u, v] of [
    [-w2, 0.1, 0, 0.02],
    [w2, 0.1, 1, 0.02],
    [w2, y1, 1, 0.98],
    [-w2, y1, 0, 0.98],
  ]) {
    b.p.push(x, y, 0.012);
    b.n.push(0, 0, 1);
    b.c.push(1, 1, 1);
    b.r.push(0.5, 1 - u, v);
    b.a.push(6);
  }
  b.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  // echt transparant glas (glasM, a = 255 => buitenruit) voor Fresnel-reflectie en regendruppels over het portal heen
  for (const [x, y] of [
    [-w2, 0.1],
    [w2, 0.1],
    [w2, y1],
    [-w2, y1],
  ]) {
    gl.p.push(x, y, 0.025);
    gl.n.push(0, 0, 1);
    gl.c.push(0.35, 0.4, 0.4);
    gl.r.push(0.4, 0, 0);
    gl.a.push(255);
  }
  gl.i.push(0, 1, 2, 0, 2, 3);
  b.col([0.03, 0.032, 0.035]).mat(0.4, 0.3);
  for (let k = 0; k <= Math.round(K.W / 2.1); k++)
    b.at(-w2 + (k * K.W) / Math.round(K.W / 2.1), H / 2, 0.03).box(0.07, H, 0.1);
  b.at(0, 3.05, 0.04).box(K.W, 0.3, 0.12);
  b.at(0, 0.05, 0.04).box(K.W, 0.1, 0.1);
  b.at(0, 2.33, 0.04).box(K.W, 0.06, 0.1);
  K.geo.push(maakGeo(b));
  K.glas = maakGeo(gl);
}
/** verbergt de winkelkamer en geeft de pui terug waar je binnenging */
export function exitShop() {
  inside.on = false;
  grp.visible = false;
  G.portalEye = null;
  const S = inside.uit || inside.S;
  inside.huis = inside.zicht = inside.uit = null;
  inside.W = inside.D = 0;
  return S;
}
/** botsing binnen de losse kamer */
export function inCollide(p, r = 0.3) {
  let [a, b] = toL(p.x, p.z);
  if (inside.huis) {
    const q = inside.huis;
    q.goed = houdBinnen(q.P.R, q.wand, q.vakken, [a, b], q.goed);
    [p.x, p.z] = toW(...q.goed);
    return;
  }
  const w = inside.W / 2 - r - 0.05;
  a = clamp(a, -w, w);
  b = clamp(b, r + 0.15, inside.D - r - 0.05);
  for (const q of inside.box)
    if (a > q[0] && a < q[2] && b > q[1] && b < q[3]) {
      const d = [a - q[0], q[2] - a, b - q[1], q[3] - b],
        m = d.indexOf(Math.min(...d));
      m === 0 ? (a = q[0]) : m === 1 ? (a = q[2]) : m === 2 ? (b = q[1]) : (b = q[3]);
    }
  [p.x, p.z] = toW(a, b);
}
