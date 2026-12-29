// De lak en de lampen van voertuigen in de tekenkaart.
import * as T from 'three';
import { G, patch, eigenTex, eigenWaarde, variant } from '../kern/core.js';
import { AS, WIT } from './wagens.js';
import { AMBU_VLAK } from './ambulak.js';

const VH = `attribute vec4 aC,aK; attribute float iS; attribute vec4 iD; uniform vec4 uA0,uA1,uA2,uA3,uA4,uA5,uA6; uniform vec3 uL; varying vec3 vNo; flat out float vL; varying vec2 vT; varying vec4 vC; varying vec3 vO; varying vec2 vMA; flat out vec2 vK; flat out vec3 vI;
vec4 asw(int k){ return k<2?uA0:k<3?uA1:k<4?uA2:k<5?uA3:uA4; }
vec3 draaias(vec3 v,vec3 a,float s){ return v*cos(s)+cross(a,v)*sin(s)+a*dot(a,v)*(1.-cos(s)); }
vec3 rol(vec3 q,float a){ float c=cos(a),s=sin(a); return vec3(c*q.x-s*q.y,s*q.x+c*q.y,q.z); }
vec3 wiel(vec3 p,float pl,int k,float iS_,float st,float wl){ float l=st>5.?10.:st<-5.?-10.:0.,s=st-l,vw=0.; vec3 q=p; if(k<8){ vec4 x=asw(k); vw=step(x.w,0.); float r=abs(x.w); q=rol(q-x.xyz*pl,-iS_/r); if(vw>.5&&uA6.w<.5)q=vec3(q.x*cos(s)+q.z*sin(s),q.y,q.z*cos(s)-q.x*sin(s)); q+=x.xyz*pl; }
 else if(k==21){ q=rol(q-uA5.xyz*pl,-iS_/uA5.w)+uA5.xyz*pl; }
 if(k==22||k==23){ float kz=k==22?-1.:1.,h=kz*2.05*min(1.,fract(wl)/.9); vec3 o=vec3(uA5.x,0.,uA5.z*kz)*pl; q-=o; q=vec3(q.x*cos(h)+q.z*sin(h),q.y,q.z*cos(h)-q.x*sin(h))+o; } else if(k==24&&wl>9.95)q=vec3(-1.,1.,0.)*pl; // achterdeuren van de ambulance; de brancard is weg als hij buiten staat
 if(uA6.w>.5&&(k==20||vw>.5)){ q=draaias(q-uA6.xyz*pl,vec3(-.32,.9474,0.),s)+uA6.xyz*pl; } return q; }`;
// blikschade: vier getallen van 0 tot 15 (voor, achter, rechts, links) meegepakt boven op de knipperlichtstand
const DK = `vec4 schade(float f){ float q=floor((f+.5)/16.); return vec4(mod(q,16.),mod(floor(q/16.),16.),mod(floor(q/256.),16.),floor(q/4096.))/15.; }
vec4 plekS(vec3 p,vec4 s,vec3 L){ float x=p.x/L.x,z=(p.z-L.y)/.95,m=1.-pow(min(abs(x),1.),4.); return s*vec4(smoothstep(.38,1.,x),smoothstep(.38,1.,-x),smoothstep(.35,.95,z)*m,smoothstep(.35,.95,-z)*m); }
vec3 deukP(vec3 p,vec4 s,vec3 L){ vec4 w=plekS(p,s,L); float r=.5+.5*sin(p.y*8.3+p.z*6.1+s.x*4.)*sin(p.x*5.7+p.y*4.9+s.z*5.),e=.5+.5*sin(p.z*13.+p.x*11.)*sin(p.y*15.); vec3 q=p; q.x-=(w.x-w.y)*(.10+.24*r+.07*e); q.z-=(w.z-w.w)*(.05+.15*r+.05*e); q.y-=(w.x+w.y)*.07*r*step(.45,p.y); return q; }
vec3 deukN(vec3 p,vec3 n,vec4 s,vec3 L){ vec4 w=plekS(p,s,L); float k=min(1.,w.x+w.y+w.z+w.w); return normalize(n+k*.55*vec3(sin(p.y*13.+p.z*9.),sin(p.x*12.+p.z*11.),sin(p.x*10.+p.y*14.))); }`;
const VN =
  'int wk=int(aK.y+.5); if(wk>0)objectNormal=wiel(objectNormal,0.,wk,iS,iD.y,iD.w); else if(iD.z>15.5)objectNormal=deukN(position,objectNormal,schade(iD.z),uL);';
const VB =
  'vT=uv; vC=aC; vK=vec2(floor(aK.x/16.+.001),mod(aK.x+.1,16.)); vMA=aK.zw/255.; vO=position; vI=vec3(iD.x,iD.y>5.?1.:iD.y<-5.?-1.:0.,iD.z); vL=iD.w; vNo=normal; if(wk>0)transformed=wiel(position,1.,wk,iS,iD.y,iD.w); else if(iD.z>15.5)transformed=deukP(position,schade(iD.z),uL);';
const FH = `uniform sampler2D tC,tN,tP,tL; uniform vec3 uL; uniform vec4 uBel,uRas,uNood; varying vec3 vNo; flat in float vL; varying vec2 vT; varying vec4 vC; varying vec3 vO; varying vec2 vMA; flat in vec2 vK; flat in vec3 vI; float gR,gM,gC,gAl,gF,gW; vec3 gE; vec2 gN;
float vlak(vec2 p,vec2 b,float r){vec2 d=abs(p)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
vec3 kent(vec2 u,float id,out float g){ // geel kenteken met echte letters
 vec2 m=vec2(u.x*.52,u.y*.11); vec3 c=vec3(.86,.55,.020); g=.32; float r=vlak(m-vec2(.26,.055),vec2(.2535,.0485),.006),w=max(.0005,.6*fwidth(m.y)); c=mix(c,vec3(.012),smoothstep(-w,w,r)*(1.-smoothstep(.002-w,.002+w,r))*min(1.,.0016/w));
 if(m.x<.046&&r<0.){ c=vec3(.004,.045,.33); vec2 q=m-vec2(.0255,.036); float a=atan(q.y,q.x),st=abs(fract(a/6.2831853*12.)-.5)*.0084; c=mix(c,vec3(.9,.65,.02),smoothstep(.0021,.0012,length(vec2(st,length(q)-.0125)))); vec2 n=(m-vec2(.012,.066))/vec2(.027,.030); if(n.x>0.&&n.x<1.&&n.y>0.&&n.y<1.){ vec2 k=vec2(n.x*2.,n.y); float i=k.x<1.?23.:21.; c=mix(c,vec3(.85),texture2D(tP,(vec2(mod(i,8.),floor(i/8.))+vec2(fract(k.x)*.86+.07,k.y))/vec2(8.,5.)).r); } }
 float x=(m.x-.066)/.0545,y=(m.y-.016)/.078,s=floor(x); if(s>=0.&&s<8.&&y>0.&&y<1.){ float md=floor(h11(id*31.7)*4.),h=h11(floor(id*7919.)+s*17.3); bool st=md<1.?(s==2.||s==6.):md<2.?(s==1.||s==5.):md<3.?(s==2.||s==5.):(s==1.||s==4.); if(st){ if(abs(y-.5)<.055&&fract(x)>.24&&fract(x)<.76)c=vec3(.012); } else { bool dg=md<1.?(s>2.&&s<6.):md<2.?(s>5.||s<1.):md<3.?(s<2.||s>5.):(s>4.||s<1.); float i=dg?floor(h*9.99)+24.:floor(h*18.99); c=mix(c,vec3(.010),texture2D(tP,(vec2(mod(i,8.),floor(i/8.))+vec2(fract(x)*.96+.02,y))/vec2(8.,5.)).r); } }
 return c; }`;
const FC = `gE=vec3(0.); gN=vec2(0.); int K=int(vK.x+.5); float fn=vK.y,id=fract(vI.x),fl; vec4 tc=texture2D(tC,vT),tn=texture2D(tN,vT); vec3 lak=vColor.rgb,col=vC.rgb*vC.rgb; gR=vC.a; gM=vMA.x; gC=0.; gAl=1.; gF=0.; gW=0.; float aan=step(-.5,vI.y),rem=step(.5,vI.y),nacht=uNight*aan; fl=mod(floor(vI.z+.5),16.); vec4 sch=vI.z>15.5?schade(vI.z):vec4(0.),wS=plekS(vO,sch,uL); float dS=min(1.,wS.x+wS.y+wS.z+wS.w); float kn=(fl==1.&&vO.z<uL.y)||(fl==2.&&vO.z>uL.y)||fl==3.?step(.5,fract(uTime*1.45+id)):0.;
 if(K==10&&tc.a<.42)discard; if(K==1||K==3||K==8||K==10){ gN=tn.xy*2.-1.; gR=tn.z; gM=tn.w; col=tc.rgb; }
 if(K==2||K==3){ float mt=step(.32,fract(id*7.31))*(1.-uNood.w),ms=K==3?tc.a:1.; vec3 lk=lak; vec3 fw=fwidth(vO); float sp=h21(floor(vO.xy*420.)+floor(vO.z*420.)); lk*=1.+mt*(sp-.5)*.22*clamp(1.3-max(fw.x,max(fw.y,fw.z))*420.,0.,1.); float nk=clamp(dot(normalize((vec4(normal,0.)*viewMatrix).xyz),normalize(cameraPosition-vW)),0.,1.); lk*=mix(1.,mix(.62,1.22,nk*nk),mt); col=K==3?mix(tc.rgb,lk,ms):lk; gF=mt*ms; gW=ms; gM=mix(K==3?tn.w:0.,mt*.62,ms); gR=mix(K==3?max(tn.z,.2):.4,mix(.42,.33,mt),ms); gC=ms;
  if(vL>-.5&&abs(vL-9.)>.25&&uBel.z>uBel.x){ vec2 b=(vO.xy-uBel.xy)/(uBel.zw-uBel.xy); if(b.x>0.&&b.y>0.&&b.x<1.&&b.y<1.&&abs(vNo.z)>.4){ if(vO.z<uL.y)b.x=1.-b.x; vec4 bl=texture2D(tL,(vec2(mod(vL,uRas.x),floor(vL/uRas.x))+vec2(b.x,1.-b.y))*uRas.zw); col=mix(col,bl.rgb/max(bl.a,.01),bl.a*ms); gM*=1.-bl.a; } }
  if(abs(vL-9.)<.25&&uNood.w<.5&&ms>.1){ // politie: banen die naar voren hellen, van de middenstijl tot de koplamp; rechts blauw boven rood, links rood boven blauw
    vec3 pB=vec3(.004,.040,.42),pR=vec3(.72,.010,.008),pW=vec3(.90,.91,.92),pc=pW; float bus=step(1.8,uL.z),zc=vO.z-uL.y,pk=0.,re=step(0.,zc); vec4 tx=vec4(0.); vec2 q=vec2(-1.);
    if(abs(vNo.z)>.42&&vO.y<mix(1.02,1.42,bus)){ float yM=mix(.64,.86,bus),k=mix(.80,.92,bus),x0=mix(-.12,.30,bus),d=(vO.x-x0-(vO.y-yM)*.92)/k,g=fract(d),aa=max(.004,fwidth(d));
      float in_=smoothstep(-aa,aa,g-.02)*(1.-smoothstep(-aa,aa,g-.52))*step(x0,vO.x)*step(vO.x,uL.x-.16)*step(mix(.20,.34,bus),vO.y),bo=smoothstep(-.004,.004,vO.y-yM); pc=mix(pW,mix(mix(pB,pR,bo),mix(pR,pB,bo),re),in_); pk=1.;
      vec4 B=mix(vec4(-1.17,.70,-.17,.95),vec4(-1.75,.98,.18,1.46),bus); q=(vO.xy-B.xy)/(B.zw-B.xy); if(re<.5)q.x=1.-q.x; q.y=(1.-q.y)*.5; if(q.y>.5)q.x=-1.; }
    else if(vNo.y>.42&&vO.x>uL.x-1.45&&vO.x<uL.x-.02&&vO.y>mix(.74,.95,bus)&&vO.y<mix(1.15,1.5,bus)){ float v=(vO.x-(uL.x-mix(.36,.16,bus)))/-mix(.36,.30,bus),u=-zc/.74,aa=max(.008,fwidth(u)); pk=1.; if(v<1.){ float e1=mix(-.24,-.68,v),e2=mix(.40,.03,v);
        pc=mix(pR,pB,smoothstep(-aa,aa,u-e1)); pc=mix(pc,v>.45?mix(pR,pW,smoothstep(-aa,aa,u-mix(.10,.36,(v-.45)/.55))):pW,smoothstep(-aa,aa,u-e2)); pc=mix(pc,pR,smoothstep(-aa,aa,u-mix(.40,.74,v))); }
      q=vec2(u*.74/.80+.5,.5+.5*(vO.x-(uL.x-mix(1.14,.78,bus)))/.24); if(q.y<.5||q.y>1.)q.x=-1.; }
    else if(vNo.x<-.30){ pk=1.; if(vO.y>mix(.56,.80,bus)&&vO.y<mix(.93,1.22,bus)){ float d=(zc-(vO.y-.6)*.62+.34)/.40,g=fract(d),aa=max(.01,fwidth(d)); pc=mix(pW,floor(d)<-.5?pB:pR,smoothstep(-aa,aa,g-.02)*(1.-smoothstep(-aa,aa,g-.54))); } }
    if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)tx=texture2D(tL,(vec2(mod(vL,uRas.x),floor(vL/uRas.x))+q)*uRas.zw);
    pc=mix(pc,tx.rgb/max(tx.a,.01),tx.a); col=mix(col,pc,pk*ms); gM*=1.-pk; gR=mix(gR,.28,pk*.6*ms); gC=mix(gC,.35,pk*.6*ms); }
  if(uNood.w>.5&&ms>.1){ // ambulance: de plaat van ambulak.js, weerkaatsend in het donker
    float zc=vO.z-uL.y; vec2 q=vec2(-1.);
    ${AMBU_VLAK}
    if(q.x>=0.){ vec4 bl=texture2D(tL,q); col=mix(col,bl.rgb/max(bl.a,.01),bl.a*ms); gM*=1.-bl.a; gF*=1.-bl.a; gE+=col*uNight*.05; } }
  float v=smoothstep(.62,.10,vO.y)*(.35+.65*fbm(vec2(vO.x*2.3+id*19.,vO.y*3.+vO.z)))+.10*smoothstep(.55,.8,fbm(vO.xz*1.7+id*7.)); v*=(.18+.55*h11(id*91.3))*(1.+.9*uWet); v=min(v,1.); gF*=1.-v; col=mix(col,vec3(.115,.098,.078),v*.75); gC*=1.-v*.85; gR=mix(gR,.75,v); gM*=1.-v; }
 else if(K==4){ col=vec3(.008,.012,.014); gR=.02; gAl=.55; gW=1.; } else if(K==5){ col=vec3(.009,.011,.012); gR=.025; gAl=.32; gW=1.; }
 if((K==4||K==5)&&vO.y<1.05&&(vO.x>uL.x-.6||vO.x<uNood.x+.45)){ col=vec3(.012); gAl=.26; gW=0.; }
 if(uNood.w>.5&&K==4&&vO.x<1.05&&vO.y>1.2){ col=vec3(.006,.009,.012); gAl=.74; } // ambulance: donker glas in de zorgruimte
 if(K==4||K==5){ float gS=max(max(sch.x,sch.y),max(sch.z,sch.w)); if(gS>.45){ float br=abs(fbm(vec2(vO.z*7.+vO.x*3.,vO.y*8.+vO.x*4.))-.47); br=smoothstep(.030*gS,.0,br); col=mix(col,vec3(.62,.68,.70),br); gAl=mix(gAl,.85,br); gR=mix(gR,.5,br); } }
 if(K==6){ float on=fn<1.5?max(nacht*2.,rem*5.5):fn<2.5?rem*5.5:fn<3.5?kn*5.:fn<4.5?nacht*6.5:aan*(.7+nacht*1.8); vec3 lc=fn<2.5?vec3(1.,.018,.008):fn<3.5?vec3(1.,.28,.01):vec3(1.,.94,.84); float st=.65+.7*dot(col,vec3(.3,.6,.1)); gE=lc*on*(fn>3.5?1.7:1.9)*st; gR=.07; gC=1.; col*=.7; float kp=vO.x>0.?sch.x:sch.y; if(kp>.42){ gE=vec3(0.); col*=.35; gR=.6; } }
 else if(K==7){ col=kent(vT,id,gR); gM=0.; if(fn<.5)gE=col*nacht*.30; }
 else if(K==9&&fn>.5){ // ambulance: 1-8 blauwe flitsers (links en rechts om de beurt, elk een dubbele flits), 12 markering, 13 lamp binnen, 14 werklicht, 15 derde remlicht
   float open=step(.02,fract(vL)); gR=.1; gC=1.;
   if(fn<8.5){ float g=mod(fn-.5,4.),t=fract(uTime*1.7+id+(fn>4.5?.5:0.)+(g>1.&&g<2.?.5:0.)+(g>2.?.25:0.)); gE=vec3(.03,.15,1.)*step(7.5,fl)*(step(t,.10)+step(.17,t)*step(t,.27))*(9.+6.*(1.-uNight)); }
   else if(fn<12.5)gE=col*aan*(.3+2.6*uNight); else if(fn<13.5)gE=col*(open*(1.+1.2*uNight)+.5*uNight*aan); else if(fn<14.5)gE=vec3(1.,.96,.88)*open*(.6+4.*uNight); else gE=vec3(1.,.02,.01)*rem*6.; }
 else if(K==9){ float s=step(.5,fract(uTime*2.1))*step(.3,fract(uTime*8.4)); float z=vO.z>uL.y?s:step(.5,fract(uTime*2.1+.5))*step(.3,fract(uTime*8.4)); col=vec3(.005,.02,.25); gR=.08; gE=vec3(.02,.10,1.)*step(7.5,fl)*z*9.; }
 else if(K==11){ vec4 bl=texture2D(tL,(vec2(mod(vL,uRas.x),floor(vL/uRas.x))+vT)*uRas.zw); col=bl.rgb; gR=.42; gM=0.; float v=smoothstep(2.2,1.5,vO.y)*fbm(vO.xy*1.6+id*9.)*.35; col=mix(col,vec3(.13,.11,.09),v); }
 else if(K==12){ vec2 q=vec2(vT.x,vT.y); float i=floor(id*uRas.y); vec4 bl=texture2D(tL,vec2(q.x*.5+mod(i,2.)*.5,(floor(i/2.)+q.y)/(uRas.y*.5))); col=vec3(.004); gR=.25; gE=vec3(1.,.42,.02)*bl.r*(1.2+1.4*uNight); }
 if(K==8){ float lm=dot(tc.rgb,vec3(.3,.6,.1)); gR=.06; gM=0.; gC=1.; if(fn>3.5)gE=vec3(1.,.93,.80)*nacht*6.*smoothstep(.30,.85,lm); else { float rd=smoothstep(.02,.25,tc.r-tc.g); gE=vec3(1.,.015,.006)*rd*max(nacht*2.,rem*6.); if(rd<.2)gE+=vec3(1.,.27,.01)*kn*(1.+4.*lm); } if(fn>3.5&&tc.b>tc.r*.45)col=vec3(lm); }
 if(uNood.z>.5&&(K==1||(K==3&&tc.a<.5))){ float zz=abs(vO.z-uL.y)/uNood.y; if(zz>.42&&zz<.97){ if(vO.x<uNood.x+.45&&vNo.x<-.5&&vO.y>.5&&vO.y<1.2){ float rd=smoothstep(.03,.18,tc.r-tc.g); gE+=vec3(1.,.012,.005)*rd*max(nacht*1.5,rem*6.); col*=1.-.6*rd*aan*max(uNight,rem); } if(vO.x>uL.x-.5&&vNo.x>.55&&vO.y>.58&&vO.y<.92&&zz>.5)gE+=vec3(1.,.93,.80)*nacht*3.5*smoothstep(.16,.5,dot(tc.rgb,vec3(.3,.6,.1))); } }
 if(uNood.w>.5&&K==0&&vO.y>.72&&vO.x<1.&&vO.y<2.68)gE=col*vMA.y*(.10+uNight*(.05+.55*step(.02,fract(vL)))); // de zorgruimte is verlicht
 if((K==0&&uNood.w<.5)||K==1||K==10){ float v=smoothstep(.55,.05,vO.y)*fbm(vec2(vO.x*4.+id*9.,vO.y*5.))*.55; col=mix(col,vec3(.105,.09,.072),v*(1.-gM*.6)); gR=mix(gR,.85,v); }
 if(dS>.04&&K<4){ float kr=fbm(vec2(vO.x*9.+vO.z*13.,vO.y*21.)); float b=smoothstep(.62-.25*dS,.70,kr)*dS; col=mix(col,vec3(.16,.155,.15),b*.8); gC*=1.-b*.8; gR=mix(gR,.55,b); col*=1.-.35*dS; }
 if(gM>.6&&gR<.45&&gC<.5)gR*=.6; if(K!=4&&K!=5&&K!=7&&uWet>.01){ gC=max(gC,uWet*.55); col*=1.-.18*uWet*(1.-gM); }
 diffuseColor.rgb=col;`;
const FN = `if(dot(gN,gN)>.0002){ vec3 dp1=dFdx(vW),dp2=dFdy(vW),wn=normalize((vec4(normal,0.)*viewMatrix).xyz); vec2 d1=dFdx(vT),d2=dFdy(vT); vec3 q1=cross(dp2,wn),q0=cross(wn,dp1),tT=q1*d1.x+q0*d2.x,tB=q1*d1.y+q0*d2.y; float dt=max(dot(tT,tT),dot(tB,tB)); if(dt>0.){ float sc=inversesqrt(dt)*(gl_FrontFacing?1.:-1.); wn=normalize(wn*sqrt(max(.05,1.-dot(gN,gN)))+(tT*gN.x+tB*gN.y)*sc); normal=normalize((viewMatrix*vec4(wn,0.)).xyz); } }`;
// regendruppels van dichtbij; verdwijnen geleidelijk zodra ze kleiner dan een beeldpunt worden
const DR = `if(uWet>.15&&gW>.2){ vec3 c=vO*48.; float f=clamp(1.6-length(fwidth(c))*1.5,0.,1.); if(f>0.){ vec3 i=floor(c),q=fract(c)-.5-(vec3(h21(i.xy+i.z),h21(i.yz+3.1+i.x),h21(i.zx+7.7+i.y))-.5)*.4; float m=step(.72,h21(i.xz+i.y*3.7))*(1.-smoothstep(.17,.26,length(q))); normal=normalize(normal+(viewMatrix*vec4(q*(m*uWet*f*2.6),0.)).xyz); } }`;
// metallic: elke schilfer kantelt de onderlaag een beetje (de blanke lak erboven blijft glad)
const SC = `if(gF>.01){ vec3 c=vO*260.; float f=clamp(1.3-length(fwidth(c))*.9,0.,1.); if(f>0.){ vec3 i=floor(c); vec3 q=vec3(h21(i.xy+i.z*7.13),h21(i.yz+3.1+i.x*5.7),h21(i.zx+7.7+i.y*3.3))-.5; normal=normalize(normal+(viewMatrix*vec4(q*(.13*gF*f),0.)).xyz); } }`;
// schitteringen waar de zon in de lak spiegelt; op afstand gaat dit over in zijn gemiddelde
const GL = `if(gF>.01&&uNight<.9){ vec3 nw=normalize((vec4(normal,0.)*viewMatrix).xyz),R=reflect(normalize(vW-cameraPosition),nw); float s=pow(max(dot(R,uSun),0.),18.); if(s>.01){ vec3 c=vO*190.; float f=clamp(1.5-length(fwidth(c))*.8,0.,1.); float h=h21(floor(c.xy)+floor(c.z)*7.13); outgoingLight+=uSunCol*(diffuseColor.rgb*.8+.12)*(s*gF*(1.-uNight)*zonvrij(vW)*mix(.20,step(.93,h)*2.8,f)); } }`;
const AO = `{ float ao_=vMA.y,nv=clamp(dot(normalize((vec4(normal,0.)*viewMatrix).xyz),normalize(cameraPosition-vW)),0.,1.); vec3 aA=mix(ao_*vec3(1.),vec3(1.),.25*diffuseColor.rgb); reflectedLight.indirectDiffuse*=ao_*aA; float so=clamp(pow(nv+ao_,exp2(-16.*roughnessFactor-1.))-1.+ao_,0.,1.); reflectedLight.indirectSpecular*=so; reflectedLight.directDiffuse*=mix(1.,ao_,.35); ccIndirect*=smoothstep(.05,.55,ao_); }`;
let platen;
function plaat() {
  // letters voor de kentekens: 0-18 letters, 21 L, 23 N, 24-33 cijfers
  if (platen) return platen;
  const c = document.createElement('canvas'),
    W = 96,
    H = 128;
  c.width = W * 8;
  c.height = H * 5;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const L = 'BDFGHJKLNPRSTVXZMWC'.padEnd(21) + 'L N' + '0123456789';
  [...L].forEach((t, i) => {
    if (t === ' ') return;
    g.save();
    g.translate(((i % 8) + 0.5) * W, (Math.floor(i / 8) + 1) * H - 14);
    g.font = `700 ${H * 1.12}px Overpass, Arial, sans-serif`;
    const w = g.measureText(t).width;
    g.scale(Math.min(1, (W * 0.84) / w), 1);
    g.fillText(t, 0, 0);
    g.restore();
  });
  platen = new T.CanvasTexture(c);
  platen.flipY = false;
  platen.anisotropy = G.aniso || 8;
  platen.generateMipmaps = true;
  platen.minFilter = T.LinearMipmapLinearFilter;
  return platen;
}
/** materiaal voor carrosserie en alles wat ondoorzichtig is, en het glas; alle wagens delen twee shaders */
let lakM = null,
  glasM = null;
function basisM() {
  const un = {
    tC: eigenTex('tC'),
    tN: eigenTex('tN'),
    tL: eigenTex('tL'),
    tP: { value: plaat() },
    uBel: eigenWaarde('uBel', new T.Vector4(), 'vec4'),
    uRas: eigenWaarde('uRas', new T.Vector4(1, 1, 1, 1), 'vec4'),
    uL: eigenWaarde('uL', new T.Vector3(), 'vec3'),
    uNood: eigenWaarde('uNood', new T.Vector4(), 'vec4'),
  };
  for (const i of AS) un['uA' + i] = eigenWaarde('uA' + i, new T.Vector4(0, 0, 0, 1), 'vec4');
  lakM = patch(new T.MeshPhysicalMaterial({ roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.04 }), {
    key: 'wagen',
    cut: false,
    refl: '1.',
    snow: 'step(vI.y,-.5)*step(.45,vO.y)*step(vK.x,4.5)',
    vHead: VH + DK,
    vNormal: VN,
    vBegin: VB,
    fHead: DK + FH,
    fColor: FC,
    fRough: 'roughnessFactor=mix(gR,gR*.65,uWet);',
    fNormal: FN + SC + DR,
    fEnd: GL,
    fEmis:
      'metalnessFactor=gM; totalEmissiveRadiance+=gE; totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,.55)*vMA.y*(.30+.70*clamp((vec4(normal,0.)*viewMatrix).y,0.,1.));',
    fMat: 'material.clearcoat=gC; material.clearcoatRoughness=mix(.045,.03,uWet);',
    fAo: AO,
    uniforms: un,
    simpel: {
      refl: '.4',
      fRough: 'roughnessFactor=max(.45,gR);',
      fNormal: '',
      fEnd: '',
      fEmis: 'metalnessFactor=gM*.6; totalEmissiveRadiance+=gE;',
    },
  });
  glasM = patch(
    new T.MeshStandardMaterial({
      roughness: 0.03,
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
    }),
    {
      refl: '1.',
      key: 'wagenglas',
      cut: false,
      snow: '0.',
      vHead: VH + DK,
      vNormal: VN,
      vBegin: VB,
      fHead: DK + FH,
      fColor: FC,
      fRough: 'roughnessFactor=gR;',
      fNormal: DR,
      fEmis:
        'metalnessFactor=0.; totalEmissiveRadiance+=gE; { float nv=clamp(dot(normalize((vec4(normal,0.)*viewMatrix).xyz),normalize(cameraPosition-vW)),0.,1.); diffuseColor.a=clamp(gAl+(1.-gAl)*smoothstep(.62,.0,nv)*.62,0.,1.); diffuseColor.rgb*=diffuseColor.a; }',
      uniforms: un,
      simpel: { refl: '.5', fRough: 'roughnessFactor=max(.3,gR);', fNormal: '' },
    }
  );
}
/** maakt de lak- en glasmaterialen voor een voertuig met zijn wielen, lampen en zwaailicht */
export function mats(h, t, nood) {
  if (!lakM) basisM();
  const p = {
    tC: t.C,
    tN: t.N,
    tL: t.L || WIT(),
    uBel: new T.Vector4(...(t.bel || [0, 0, 0, 0])),
    uRas: new T.Vector4(...(t.ras || [1, 1, 1, 1])),
    uL: new T.Vector3(h.hi[0], (h.lo[2] + h.hi[2]) / 2, h.hi[1]),
    uNood: new T.Vector4(h.lo[0], (h.hi[2] - h.lo[2]) / 2, nood ? 1 : 0, 0),
  };
  for (const i of AS.slice(0, 5)) {
    const w = h.wiel[i];
    p['uA' + i] = w ? new T.Vector4(...w.c, w.f ? -w.r : w.r) : new T.Vector4(0, 0, 0, 1);
  }
  p.uA5 = new T.Vector4(0, 0, 0, 1);
  p.uA6 = new T.Vector4(0, 0, 0, 0);
  if (h.deur) {
    p.uNood.w = 1;
    p.uA5.set(h.deur[0], 0, h.deur[1], 1);
  }
  if (h.trap) p.uA5.set(...h.trap, 0.345 * 2.3);
  if (h.stuur) p.uA6.set(...h.stuur, 1);
  return { a: variant(lakM, p), g: variant(glasM, p) };
}
