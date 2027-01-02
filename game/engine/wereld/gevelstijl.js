// Gevels en daken in de tekenkaart: metselwerk, kozijnen, ramen met kamers erachter, dakpannen.
import { inVak } from '../kern/core.js';
import { LAND } from '../kern/land.js';

const v3 = (a, f) => {
  const c = Array.isArray(a) && a.length === 3 ? a : f;
  return `vec3(${c.map(x => Number(x).toFixed(3)).join(',')})`;
};
const _ST = LAND.gevels?.stenen || [];
const _DK = LAND.gevels?.dak || {};
const _PAN_A = v3(_DK.antraciet, [0.046, 0.045, 0.047]),
  _PAN_B = v3(_DK.bruin, [0.098, 0.062, 0.048]),
  _PAN_R = v3(_DK.rood, [0.255, 0.088, 0.044]);
const _S0 = v3(_ST[0], [0.205, 0.105, 0.07]),
  _S1 = v3(_ST[1], [0.265, 0.125, 0.08]),
  _S2 = v3(_ST[2], [0.15, 0.09, 0.068]),
  _S3 = v3(_ST[3], [0.33, 0.245, 0.155]),
  _S4 = v3(_ST[4], [0.115, 0.085, 0.075]),
  _S5 = v3(_ST[5], [0.4, 0.34, 0.26]);

// ================= GEVELS: baksteen/beton/plaat met echte maten; ramen met negge, kozijn, spiegelend glas en een kamer erachter
export const STIJL = /* glsl */ `float Sfh,Ssp,Sww,Swh,Ssill,Swall,Sframe; vec4 Sa; vec3 Sb;
void sty(int s){ // maten per bouwstijl: verdiepingshoogte, raamafstand, raambreedte, raamhoogte, borstwering, materiaal, kozijnkleur
 if(s==0){ Sa=vec4(3.1,2.1,1.0,1.75); Sb=vec3(.75,9.,.95); } else if(s==1){ Sa=vec4(2.75,2.75,2.05,1.32); Sb=vec3(.90,9.,.90); } else if(s==2){ Sa=vec4(2.8,2.3,1.25,1.5); Sb=vec3(.85,9.,.92); } else if(s==3){ Sa=vec4(3.,2.2,1.25,2.2); Sb=vec3(.35,9.,.10); } else if(s==4){ Sa=vec4(2.8,3.4,2.7,1.55); Sb=vec3(.85,8.,.85); } else if(s==5){ Sa=vec4(3.,3.0,1.9,2.35); Sb=vec3(.25,9.,.12); } else if(s==6){ Sa=vec4(3.5,1.8,1.62,1.95); Sb=vec3(.95,8.,.30); } else if(s==7){ Sa=vec4(4.,3.6,3.2,2.9); Sb=vec3(.35,9.,.12); } else if(s==8){ Sa=vec4(4.5,6.,2.4,1.1); Sb=vec3(2.4,10.,.2); } else if(s==9){ Sa=vec4(2.6,3.,.0,.0); Sb=vec3(1.,11.,.9); } else if(s==10){ Sa=vec4(4.,1.5,1.44,3.55); Sb=vec3(.2,8.,.35); } else if(s==11){ Sa=vec4(3.7,2.4,2.2,1.9); Sb=vec3(.95,8.,.8); } else if(s==12){ Sa=vec4(9.,4.2,1.5,5.5); Sb=vec3(2.,9.,.6); } else { Sa=vec4(3.5,3.,1.6,1.6); Sb=vec3(1.,9.,.3); }
 Sfh=Sa.x;Ssp=Sa.y;Sww=Sa.z;Swh=Sa.w;Ssill=Sb.x;Swall=Sb.y;Sframe=Sb.z; }
// losse deur (vlag 128): midden, breedte en breedte van zijn vak; zelfde regel als losseDeur() in gevelbouw.js. Eerst sty(s)
vec3 deurM(int s,float W,float st,float k){ if(s==8||s==9)return vec3(W<2.4?W*.5:.9+(W-1.8)*k/15.,1.,0.); float m=W<st*1.4?.1:.35,nc=max(1.,floor((W-2.*m)/st+.35)),cw=(W-2.*m)/nc; return vec3(m+(floor(k/15.*(nc-1.)+.5)+.5)*cw,s<=3?min(1.02,cw-.2):min(s<6?cw-.3:cw-.12,1.9),cw); }
// dakpannen naar de luchtfoto en landpalet: rood pas als het dak daar echt rood is, anders bruin of antraciet
vec3 panKleur(float w){ return mix(mix(${_PAN_A},${_PAN_B},smoothstep(1.08,1.26,w)),${_PAN_R},smoothstep(1.42,1.62,w)); }
// de gemeten gevelkleur is een gemiddelde per buurt; lichte buurten (stuc, gele en witte steen) worden daardoor te flets
vec4 gevelK(vec4 g){ float li=smoothstep(.19,.30,dot(g.rgb,vec3(.21,.72,.07)))*step(.05,g.a); g.rgb*=1.+.75*li; g.a=max(g.a,.55*li); return g; }
vec3 brickCol(float h,float y,int s){ // gevelkleuren per land (LAND.gevels) en bouwperiode
 vec3 a=${_S0},b=${_S1},c=${_S2},d=${_S3},e=${_S4},f=${_S5};
 if(s==0)return h<.6?mix(b,vec3(.24,.095,.06),h):c; if(y>2005.)return h<.35?e:h<.55?f:h<.8?vec3(.22,.13,.095):d; if(y>1988.)return h<.4?d:h<.7?b:a; return h<.30?a:h<.52?b:h<.74?c:h<.9?d:e;}`;
export const GEVEL = /* glsl */ `float blk(vec2 p,vec2 m,vec2 h){return step(abs(p.x-m.x),h.x)*step(abs(p.y-m.y),h.y);} // vlakje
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
 float u=vU.x/100.,v=vU.y/100.-1.,W=vU.z/100.,H=vU.w/100.; int s=int(mod(vS.x,16.)+.5); float fl=vS.y,sd=vS.z,bk=vS.w; float side=mod(fl,4.); bool top=mod(floor(fl/8.),2.)>.5,gable=mod(floor(fl/16.),2.)>.5,hoog=mod(floor(fl/64.),2.)>.5; /* hoog: bovenbouw boven een plint die wel ramen heeft (tools/dichtmuren.py) */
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
 // losse deur in een gevel zonder rijtjesstramien: bij woningen dezelfde voordeur, anders een glazen, stalen of houten deur
 vec3 dm=vec3(0.); bool pui=false; if(fl>127.5&&!top){ dm=deurM(s,W,Ssp,floor(vS.x/16.)); float z=abs(u-dm.x); if(fi<.5&&z<dm.z*.5)win=false; if(s<=3){ if(z<dm.y*.5+.09&&v<2.54){ win=false; door=true; dw=dm.y; dx=dm.x-dw*.5; lu=u; hi=0.; } } else pui=v>0.&&z<dm.y*.5+.06&&v<(s==12?2.1+sqrt(max(0.,1.-z*z))*.85:s==8?2.12:s==9?2.05:2.42); }
 if(s==9&&side<1.5&&side>.5&&!pui){ // garagedeur voor brede garages; losse houten bergingdeur voor voortuinbergingen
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
 if(pui){ float z=u-dm.x,az=abs(z),hw_=dm.y*.5; nt=vec3(0.,0.,1.); gR=.42; gMet=0.; gGl=0.;
   if(s==9){ float pl=fract((z+.5)/.11); col=(hs<.35?vec3(.055,.115,.072):hs<.68?vec3(.045,.050,.056):vec3(.18,.11,.062))*(.84+.16*smoothstep(.0,.08,pl)); if(az>hw_-.05||v>1.98)col=vec3(.54,.53,.50); else if(abs(z-.33)<.035&&abs(v-.98)<.05){ col=vec3(.58,.60,.62); gMet=.9; gR=.28; } }
   else if(s==8){ col=hs<.4?vec3(.06,.10,.17):hs<.7?vec3(.30,.31,.32):vec3(.05,.13,.09); col*=.94+.1*vn(vec2(u*2.,v*3.)); if(az>hw_-.05||v>2.05){ col=vec3(.10,.105,.11); } else if(az<.19&&abs(v-1.52)<.22){ col=vec3(.02,.028,.034); gR=.06; gGl=.5; gEm+=vec3(1.,.82,.55)*uNight*.35; } else if(abs(z-.33)<.07&&abs(v-1.02)<.02){ col=vec3(.62,.64,.66); gMet=1.; gR=.25; } }
   else if(s==12){ float pl=fract(z/.14); col=vec3(.105,.058,.032)*(.8+.3*smoothstep(.0,.09,pl))*(.85+.3*vn(vec2(u*9.,v*1.4))); if(az<.018)col*=.25; if(abs(fract(v/.95)-.55)<.035&&az<hw_-.1){ col=vec3(.03); gR=.5; } if(az>hw_-.03)col=vec3(.34,.33,.31); }
   else { bool mid=dm.y>1.35; vec3 kz=s==4&&hb>.5?vec3(.56,.55,.51):vec3(.05,.055,.06); // glazen toegangsdeur met een hal erachter
     float ed=min(hw_-az,min(v-.05,2.36-v)); if(ed<.055||abs(v-2.08)<.03||(mid&&az<.04)){ col=kz; }
     else if(v<.24){ col=vec3(.34,.35,.36); gMet=.7; gR=.4; }
     else { col=mix(vec3(.030,.036,.040),vec3(.10,.095,.085),smoothstep(1.1,.2,v)*.5); gR=.05; gGl=.6; gEm+=(vec3(.10,.095,.085)*uSunCol*.05+vec3(1.,.82,.58)*uNight*.55)*(.55+.45*smoothstep(0.,2.,v)); }
     float gz=mid?abs(az-.11):abs(z-hw_+.17); if(gz<.018&&v>.85&&v<1.45){ col=vec3(.60,.62,.64); gMet=1.; gR=.25; gGl=0.; gEm=vec3(0.); } } }
 else if(door){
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
 if((s==4||s==5)&&dm.y>0.){ vec2 bp=vec2(u-dm.x-dm.y*.5-.21,v-1.42); if(abs(bp.x)<.09&&abs(bp.y)<.24){ col=vec3(.42,.43,.44); gMet=.8; gR=.35; gGl=0.; gEm=vec3(0.); nt=vec3(0.,0.,1.); vec2 kn=fract(bp/vec2(.06,.055))-.5; if(bp.y<.11&&length(kn)<.26){ col=vec3(.08); gMet=0.; } } } // bellenbord
 // --- extra's per stijl
 if(s==1&&side>.5&&!top&&!gable&&W>2.6&&fi>.5&&v<nF*Sfh){ // Nieuwegeinse jaren-70/80 borstwerings- en rabatpanelen (uitgelijnd op huisstramien)
   float pan=isBay?step(vf,sl-.02)*step(.04,vf)*step(.28,lu)*step(lu,hw-.28):step(vf,sl-.02)*step(.04,vf)*step(.18,x)*step(x,cw-.18);
   if(pan>.5&&hb<.92){ vec3 pc=(hb<.62||gm.g>.46)?vec3(.68,.66,.62):hb<.82?vec3(.07,.075,.08):hb<.90?vec3(.055,.088,.064):vec3(.18,.115,.070); float rb=smoothstep(.0,.022,fract(v/.14)); col=pc*(.78+.22*rb); gR=hb>=.90?.68:.50; nt=normalize(vec3(0.,(1.-rb)*.35,1.)); col*=mix(.80,1.,smoothstep(.0,.10,sl-vf))*mix(.88,1.,smoothstep(.0,.22,vf)); col*=1.-.26*smoothstep(.45,.85,vn(vec2(u*7.+sd,v*.5)))*smoothstep(.1,.9,vf); col=mix(col,col*vec3(.80,.90,.72),.6*smoothstep(.55,.8,fbm(vec2(u*.9+sd*5.,v*1.7)))); } } // panelen: stof onder de dorpel, regenstrepen en een groene waas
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
export const DAK = /* glsl */ `
vec3 dk(float c){ return pow(vec3(floor(c/2048.)/31.,floor(mod(c,2048.)/32.)/63.,mod(c,32.)/31.),vec3(2.2)); }
void roof(inout vec3 col){ vec3 p=dk(vY); float u=vU.x/100.,v=vU.y/100.,W=vU.z/100.,H=vU.w/100.,hel=vS.y/3.,hb=h11(vS.w*1.37+.3),hs=h11(vS.z*2.31+.7); vec3 N=normalize(vGN); if(N.y<0.)N=-N; float dist=length(vW-uCam)+uIso*22.; vec3 a,n; float r; int s=int(mod(vS.x,16.)+.5); float gl=lum(p);
 if(vK>1.5&&!(s>5&&hel<24.)&&hel>9.){ // dakpannen, rijen evenwijdig aan de goot
  vec2 h=normalize(vec2(N.x,N.z)+1e-5); vec3 Tg=vec3(-h.y,0.,h.x),D=normalize(cross(N,Tg)); if(D.y>0.)D=-D; vec2 q=vec2(u,-v); lay(12.,q/vec2(1.2,1.36),a,n,r); float pan=smoothstep(140.,20.,dist); float wm=p.r/max(p.b,.01); vec4 gmr=texture2D(uGevelMat,${inVak('vW.xz')}); vec3 tc=panKleur(wm); tc=mix(tc,p*.62,.18); float ti=h21(floor(q/vec2(.30,.34))); col=tc*(lum(a)/.21)*(.80+.40*ti*pan);
  col*=mix(1.,.55,smoothstep(.80,.92,h21(floor(q/vec2(.30,.34))+7.))*.7*pan); float fijn=smoothstep(.075,.022,max(fwidth(u),fwidth(v))); float rij=fract(q.y/.34),kol=fract(q.x/.30); col*=1.-.42*fijn*smoothstep(.22,.0,rij); col*=1.+.16*fijn*smoothstep(.72,.98,rij); col*=1.+.13*fijn*sin(kol*6.283); /* golfpannen: schaduw onder elke rij, licht op de bol */ col*=.86+.24*fbm(vec2(u*1.3+hs*40.,v*.35)); float moss=smoothstep(.55,.80,fbm(vW.xz*.6+vS.w))*smoothstep(.3,-.9,N.z); col=mix(col,vec3(.075,.095,.035)*(.6+lum(a)*2.),moss*.55); gR=r; float rd=H-v; // nokvorst en onderste rij
  if(rd<.17&&hel>14.){ float k=(rd-.08)/.09; n=vec3(0.,k*.8,.7); col=tc*(.85+.3*h11(floor(u/.33)))*mix(.45,1.,smoothstep(.0,.02,abs(fract(u/.33)-.5)*.33)); gR=.7; } if(v<.06){col*=.55;} n.xy*=pan; n.x+=.34*fijn*cos(kol*6.283); gNw=normalize(Tg*n.x-D*n.y+N*n.z); }
 else if(vK>1.5||(s==8&&hb<.45)){ // stalen dak met felsnaden
  float z=fract(u/.50)-.5; col=mix(vec3(.30,.31,.32),p*.9,.55)*(.85+.25*fbm(vec2(u*.4,v*.15)+hs*30.)); float nd=smoothstep(.055,.02,abs(z))*smoothstep(90.,15.,dist); col*=1.-.35*nd; n=vec3(sign(z)*nd*.7,0.,1.); gR=.42; gMet=.55; vec2 h=normalize(vec2(N.x,N.z)+vec2(1e-4,0.)); vec3 Tg=vec3(-h.y,0.,h.x); gNw=normalize(N+Tg*n.x); }
 else { float e=min(min(u,W-u),min(v,H-v)); bool groen=p.g>max(p.r,p.b)*1.06&&gl<.3,nieuw=s==3||s==5; /* sedum alleen waar het pand erbij past (nieuw, kantoor, ziekenhuis): groen op de luchtfoto is elders meestal een boom erboven */ bool veg=groen&&(nieuw||s==6||s==11); if(groen&&!veg)p=vec3(gl); vec2 uw=vec2(u,v);
  if(veg&&e>.45){ lay(7.,vW.xz/2.2,a,n,r); col=mix(a*vec3(.9,.95,.45),vec3(.15,.09,.055)*(a.g*5.),smoothstep(.45,.62,fbm(vW.xz*.4+hb*9.))); }
  else if((hb<.30&&gl>.08)||veg){ lay(5.,uw/1.6,a,n,r); col=a*mix(vec3(1.),p/max(gl,.02),.35)*mix(.45,.85,smoothstep(.06,.35,gl))*(.8+.4*fbm(uw*.3+hs*20.)); }
  else { lay(13.,uw/2.,a,n,r); col=mix(vec3(.045),vec3(.22,.215,.205),smoothstep(.10,.50,gl))*mix(vec3(1.),p/max(gl,.02),.25)*(lum(a)/.2); float bn=fract(u)-.5; col*=1.-.35*smoothstep(.03,.0,abs(bn))*smoothstep(120.,30.,dist); col*=.90+.20*h21(vec2(floor(u+.5),floor(v/6.+hs*3.))); }
  vec2 lap=floor(uw/vec2(2.7,1.6)+hb*9.); col*=1.-.16*step(.90,h21(lap))+.10*step(h21(lap+5.),.06); col*=mix(.76,1.,smoothstep(.12,1.1,e+.5*vn(uw*1.7))); /* reparatielappen en vuil langs de rand */
  float pud=smoothstep(.62,.74,fbm(vW.xz*.16+hb*20.)); col*=1.-.32*pud; col*=.86+.24*fbm(uw*.12+hs*9.); r=mix(r,.22,pud*max(uWet,.25)); n.xy*=.8*(1.-pud*uWet); if(e<.14&&W>3.&&H>3.){ col=hs<.5?vec3(.42,.42,.41):vec3(.07,.07,.075); r=.45; n=vec3(0.,0.,1.); } else if(e<.42&&W>3.&&H>3.){ col*=.72; } gNw=normalize(vec3(n.x,1.,-n.y)); gR=r; }
 col*=mix(1.,.68,uWet); gR=mix(gR,gR*.5,uWet); }
`;
export const VER = /* glsl */ `
vec3 dk(float c){ return pow(vec3(floor(c/2048.)/31.,floor(mod(c,2048.)/32.)/63.,mod(c,32.)/31.),vec3(2.2)); }
float blok(float x,float b,float w){ float p=max(w,1e-4); return clamp((b*.5-abs(x))/p+.5,0.,1.); } // vlakje met breedte b, gemiddeld over w
void ver(inout vec3 col){ int s=int(mod(vS.x,16.)+.5); float hb=h11(vS.w*1.37+.3),hs=h11(vS.z*2.31+.7); vec4 gmv=texture2D(uGevelMat,${inVak('vW.xz')}); if(vK>.5){ vec3 p=dk(vY); float gl=lum(p),v=vU.y/100.,H=vU.w/100.; col=p*mix(.72,.55,smoothstep(.2,.6,gl)); if(vK>1.5){ float wm=p.r/max(p.b,.01); vec3 tc=panKleur(wm); col=mix(tc,p*.62,.18); col*=.9+.2*h21(floor(vec2(vU.x,vU.y)/vec2(140.,68.))); } col*=.88+.22*fbm(vU.xy*.004+hs*9.); col*=mix(1.,.7,uWet); gR=mix(.88,.5,uWet); return; }
 float u=vU.x/100.,v=vU.y/100.-1.,W=vU.z/100.,H=vU.w/100.,fl=vS.y,sd=vS.z,side=mod(fl,4.); bool top=mod(floor(fl/8.),2.)>.5,gable=mod(floor(fl/16.),2.)>.5,hoog=mod(floor(fl/64.),2.)>.5; /* hoog: bovenbouw boven een plint die wel ramen heeft (tools/dichtmuren.py) */ sty(s); vec3 wc=brickCol(hb,vY,s); vec4 gv=gevelK(texture2D(uGevel,${inVak('vW.xz')})); if(s==4)wc=mix(vec3(.55,.54,.51),wc,.55); if(s==5&&hb<.38)wc=vec3(.60,.58,.54); if(s==6&&hb>=.45)wc=hb<.75?vec3(.36,.35,.33):vec3(.17,.17,.18); if(s==7&&hb<.6)wc=vec3(.42,.33,.24); if(s==8)wc=hb<.45?vec3(.46,.47,.48):hb<.75?vec3(.13,.15,.19):vec3(.52,.51,.47); if(s==9&&hs>=.45)wc=vec3(.18,.13,.09); if(s==10)wc=vec3(.10,.12,.14); if(s==11)wc=hb<.5?vec3(.56,.55,.52):vec3(.40,.38,.35); if(top&&H<3.4&&s<=3)wc=hs<.6?vec3(.58,.57,.54):vec3(.16,.15,.14); if(gv.a>.05&&(s<=8||s==12)&&!(top&&H<3.4))wc=mix(wc,clamp(gv.rgb*(.95+.10*hb),vec3(.035),vec3(.88)),smoothstep(.12,.52,gv.a)*.90); col=wc*(.80+.28*fbm(vec2(u*.5+sd,v*.4)));
 float px=max(fwidth(u),fwidth(v)); float nF=max(1.,floor((H+.45)/Sfh)),rL=H-nF*Sfh; if(s<=5&&!top&&rL>1.45){ nF+=1.; if(v>(nF-1.)*Sfh){ float kl=min(1.,(rL-.24)/(Ssill+Swh)); Ssill*=kl; Swh*=kl; } } float fi=floor(v/Sfh),vf=v-fi*Sfh,marg=W<Ssp*1.4?.1:.35,nc=max(1.,floor((W-2.*marg)/Ssp+.35)),cw=(W-2.*marg)/nc,ci=floor((u-marg)/cw),x=u-marg-(ci+.5)*cw; float ww=min(Sww,cw-.28); if(s==6||s==10||s==11)ww=cw-.1; float wn=(side>.5&&W>1.35&&v>0.&&v<nF*Sfh&&ci>=0.&&ci<nc&&Sww>.1&&(!top||hoog&&fi*Sfh>4.6)&&!gable&&s!=9)?1.:0.; if(fl>127.5&&fi<.5){ vec3 dm=deurM(s,W,Ssp,floor(vS.x/16.)); wn*=step(dm.z*.5,abs(u-dm.x)); } float m=wn*blok(x,ww,px)*blok(vf-Ssill-Swh*.5,Swh,px); float kz=wn*blok(x,ww+.16,px)*blok(vf-Ssill-Swh*.5,Swh+.16,px); col=mix(col,vec3(Sframe*.5),clamp(kz-m,0.,1.)*.8); float cid=ci+fi*17.+sd*131.; float hc=h11(cid*.731); col=mix(col,vec3(.018,.021,.024)+vec3(.09)*step(.7,hc),m); gGl=m; gR=mix(.86,.10,m); float on=step(.58,h11(cid*11.3))*smoothstep(.25,.7,uNight+h11(cid*4.4)*.35-.12); if(s==7&&fi<.5)on=max(on,smoothstep(.01,.3,uNight)); gEm+=mix(vec3(1.,.70,.40),vec3(1.,.90,.74),h11(cid*6.1))*on*m*.55; if(mod(floor(fl/32.),2.)<.5){ if(v>H-.16&&s!=9&&!gable)col=mix(col,vec3(.42),.6); col*=mix(.8,1.,smoothstep(0.,.8,H-v)); } col*=mix(1.,.8,uWet); }
`;
