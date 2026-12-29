// Eén materiaal voor alles wat langs het spoor stilstaat: gras, akkers, water, ballast, gevels, daken en perrons.
// Het kijkt per hoekpunt naar de soort (vel.js) en tekent het patroon zelf, zodat een hele streek in weinig tekenopdrachten past.
import * as T from 'three';
import { positionView } from 'three/tsl';
import { G, patch } from '../kern/core.js';

let stof = null;
/** de platen van de stad: 0 asfalt, 2 tegel, 4 aarde, 6 ballast, 7 gras, 8 beton, 9 baksteen, 11 hout, 12 dakpan. `lees` geeft de kleur rond 1, zodat de kleur per hoekpunt de baas blijft */
const KOP = /* glsl */ `varying vec3 vS; uniform sampler2DArray tA; uniform sampler2DArray tN; vec3 gN; float gR;
vec3 lees(float l,vec2 u,float k){ vec3 a=texture(tA,vec3(u,l)).rgb; vec3 q=texture(tN,vec3(u,l)).rgb; gN=vec3((q.xy*2.-1.)*k,1.); gR=q.z; return a; }
vec3 platen(float l,vec2 u){ return texture(tA,vec3(u,l)).rgb; }`;
const KLEUR = /* glsl */ `gN=vec3(0.,0.,1.); gR=.95; float kk=floor(vS.x+.5), va=vS.x+.5-kk; vec2 q=vS.yz; float ver=length(vPV); vec3 kc=diffuseColor.rgb; vec2 fw=abs(dFdx(q))+abs(dFdy(q)); float dicht=smoothstep(90.,20.,ver);
vec3 wn=(vec4(normal,0.)*viewMatrix).xyz;
if(kk<.5){ vec2 p=abs(wn.y)>.6?vW.xz:vec2(dot(vW.xz,vec2(-wn.z,wn.x)),vW.y); vec3 a=lees(8.,p/2.4,.5); kc*=(.55+.45*lum(a)/.242)*(.84+.32*fbm(p*.6)); if(abs(wn.y)<.6)kc*=.9+.2*vn(vec2(p.x*2.6,p.y*.25)); }
else if(kk<1.5){
  float ga=fbm(q*.021), gd=smoothstep(25.,200.,ver); vec3 a=lees(7.,q/2.6,.9), b=platen(7.,q.yx/11.3);
  vec3 g=mix(a/vec3(.178,.228,.090),b/vec3(.178,.228,.090),.35+.35*gd); g=mix(g,vec3(1.),gd*.55);
  kc*=g*(.80+.62*ga); kc*=mix(1.,.68+.64*(vn(q*1.7)*.62+vn(q*4.9)*.38),dicht*.8);
  kc=mix(kc,kc*vec3(1.44,1.16,.62),smoothstep(.46,.78,vn(q*.053+9.))*.6); kc=mix(kc,kc*vec3(.66,.90,.74),smoothstep(.56,.72,fbm(q*.11+31.))*.6);
  float zand=smoothstep(.72,.80,fbm(q*.19+9.)); kc=mix(kc,platen(4.,q/2.2)*.8,zand*.35*(1.-gd));
  float bl=smoothstep(60.,14.,ver)*(1.-uAut)*(1.-uSnow); if(bl>.01){ vec2 bc=floor(q*4.),bf=fract(q*4.)-.5-(h22(bc)-.5)*.6; float veld=smoothstep(.52,.72,vn(q*.11+5.)); float st=smoothstep(.20,.10,length(bf))*step(1.-.20*veld,h21(bc+3.)); kc=mix(kc,h21(bc+8.)>.6?vec3(.52,.40,.02):vec3(.50,.51,.46),st*bl); }
  kc=mix(kc,kc*vec3(1.5,1.05,.6),uAut*.25); gN.xy*=1.-gd; }
else if(kk<2.5){ float gr=abs(fract(q.x/.75)-.5)*2.; float fd=clamp(1.-fw.x*1.5,0.,1.); float sp=smoothstep(.93,1.,abs(fract(q.x/24.)-.5)*2.); vec3 a=lees(4.,q/2.4,1.); vec3 gg=kc; kc*=mix(1.,.45+.55*lum(a)/.10,.55*smoothstep(120.,15.,ver)); kc*=mix(1.,.58+.80*gr,fd)*(.72+.5*fbm(q*.06))*(1.-.35*sp); kc=mix(kc,vec3(.060,.105,.026)*(.7+.6*vn(q*3.)),smoothstep(.55,.95,gr)*fd*step(gg.r,gg.g)*.75); gN.x+=(fract(q.x/.75)-.5)*1.1*fd; }
else if(kk<3.5){ kc=mix(kc*.6,kc*1.1,fbm(q*.05)); gR=.14; }
else if(kk<4.5||kk>12.5){
  vec3 a=lees(6.,q/1.45,1.25); float fd=clamp(1.25-max(fw.x,fw.y)*2.2,0.,1.); float gr=lum(a)/.092; kc*=mix(1.,.30+.70*gr,mix(.35,1.,fd))*(.80+.40*fbm(q*.7)); kc=mix(kc,kc*vec3(1.10,.96,.82),vn(q*.35)); gN.xy*=.35+.65*fd;
  if(kk<4.5){ float ra=abs(abs(q.y)-.7535); float sx=fract(q.x/.6)-.5, id=floor(q.x/.6); float bx=1.-smoothstep(.20,.215+fw.x,abs(sx)); float by=1.-smoothstep(1.24,1.27+fw.y,abs(q.y)); float bi=bx*by; float ff=clamp(1.3-fw.x*1.5,0.,1.);
    vec3 be=platen(8.,vec2(q.x/1.3+id*.37,q.y/1.3))/.242*vec3(.30,.288,.268)*(.80+.34*h21(vec2(id,3.)));
    /* het midden van een ligger is smaller en ligt lager */ be*=1.-.28*smoothstep(.46,.36,abs(q.y))*step(.12,abs(sx));
    be*=1.-.5*smoothstep(.15,.205,abs(sx)); be=mix(be,vec3(.045,.043,.040),(1.-smoothstep(.085,.10,abs(ra-.115)))*(1.-smoothstep(.09,.10,abs(sx)))*.9); be=mix(be,vec3(.16,.15,.14),1.-smoothstep(.02,.035,length(vec2(ra-.115,sx*.6))));
    float sch=smoothstep(.33,.21,abs(sx))*(1.-bx)*by; kc*=1.-.45*sch*ff;
    kc=mix(kc,mix(mix(kc,be,.36),be,ff),mix(by*.9,bi,ff)); gN=mix(gN,normalize(vec3(sign(sx)*smoothstep(.15,.21,abs(sx))*.7,0.,1.)),bi*ff); gR=mix(gR,.86,bi);
    /* remstof en roest naast de staven, olie ertussen */ kc=mix(kc,kc*vec3(1.16,.80,.58),(1.-smoothstep(.04,.34,ra))*.7); kc*=1.-.22*smoothstep(.5,.1,abs(q.y)); } }
else if(kk<5.5){ vec3 a=lees(0.,q/3.,.7); kc*=(.35+.65*lum(a)/.231)*(.84+.34*fbm(q*.5)); kc*=.92+.16*vn(vec2(q.x*.05,q.y*1.3)); }
else if(kk<6.5){ vec2 ce=vec2(q.x/2.6,(q.y-.15)/2.85), id=floor(ce), f=ce-id; vec2 w=fw/vec2(2.6,2.85); float br=mix(.18,.36,va), pui=step(.75,va)*step(id.y,.5); float hr=mix(.23,.36,pui), hm=mix(.56,.44,pui); br=mix(br,.43,pui); float weg=smoothstep(.45,1.1,max(w.x,w.y)); vec2 d=vec2(abs(f.x-.5)-br,abs(f.y-hm)-hr);
  float rz=(1.-smoothstep(-w.x,w.x,d.x))*(1.-smoothstep(-w.y,w.y,d.y))*step(0.,q.y); float kz=(1.-smoothstep(.04-w.x,.04+w.x,d.x))*(1.-smoothstep(.04-w.y,.04+w.y,d.y))*step(0.,q.y);
  float glad=step(.40,lum(kc)); vec3 a=lees(glad>.5?8.:9.,glad>.5?q/2.4:q/vec2(1.76,.96),.8); float fd=clamp(1.2-fw.y*5.,0.,1.); kc*=mix(1.,.30+.70*lum(a)/.231,mix(.4,1.,fd)*(glad>.5?.6:1.)); kc*=.84+.32*fbm(q*.4); kc*=1.-.22*smoothstep(1.1,.0,q.y);
  /* rollaag boven het raam, dorpel eronder en de schaduw daarvan */ float zij=1.-smoothstep(.05,.07,d.x); float rol=zij*step(hr+.04,f.y-hm)*step(f.y-hm,hr+.12)*step(0.,q.y); kc=mix(kc,kc*(.78+.35*step(.5,fract(q.x*9.))),rol*(1.-weg)); float dor=zij*step(hr+.015,hm-f.y)*step(hm-f.y,hr+.055)*step(0.,q.y); kc=mix(kc,vec3(.42,.41,.39),dor*(1.-weg)); kc*=1.-.35*zij*step(hr+.055,hm-f.y)*step(hm-f.y,hr+.10)*(1.-weg)*step(0.,q.y);
  vec3 koz=h21(floor(vColor.rg*900.))>.35?vec3(.60,.59,.56):vec3(.10,.13,.12); kc=mix(kc,koz,mix(kz,.12,weg)*.92);
  float sp=max(1.-smoothstep(.012,.012+w.x*1.5,abs(f.x-.5)),1.-smoothstep(.010,.010+w.y*1.5,abs(f.y-hm-hr*.45))); float bin=(1.-smoothstep(-.022-w.x,-.022+w.x,d.x))*(1.-smoothstep(-.02-w.y,-.02+w.y,d.y))*step(0.,q.y);
  float gor=step(.45,h21(id+17.))*smoothstep(.45,.62,abs(f.x-.5)/max(br,.01)); vec3 gl=mix(vec3(.030,.040,.050),vec3(.30,.29,.27),gor*.55); gl*=1.-.45*smoothstep(.72,1.,(f.y-hm)/hr); gl=mix(gl,koz,sp*.9*(1.-weg)*step(pui,.5)); rz=mix(bin,.26,weg); kc=mix(kc,gl,rz); gR=mix(gR,.10,rz*(1.-weg)*(1.-sp)); gN=mix(gN,vec3(0.,0.,1.),rz); }
else if(kk<7.5){ vec3 a=lees(12.,vec2(q.x,-q.y)/vec2(1.2,1.36),1.1); float fd=clamp(1.2-max(fw.x/.3,fw.y/.34)*.8,0.,1.); kc*=mix(1.,.25+.75*lum(a)/.205,mix(.4,1.,fd))*(.80+.42*fbm(q*.45)); kc=mix(kc,kc*vec3(.80,.98,.66),smoothstep(.55,.8,fbm(q*.6+7.))*.35); gN.xy*=fd; }
else if(kk<8.5){ float fd=clamp(1.-max(fw.x,fw.y)*1.6,0.,1.); vec3 a=lees(2.,q/1.8,.9); vec3 tg=mix(vec3(1.),a/.229,mix(.5,1.,fd)); kc*=tg*(.80+.34*fbm(q*.8)); kc*=1.-.16*smoothstep(.60,.78,fbm(q*.33+13.));
  /* langs het spoor: de betonnen rand, een gele streep, en de witte ribbels voor wie niet ziet */ float ra=smoothstep(-.02,.0,q.x)*(1.-smoothstep(.50,.50+fw.x,q.x)); vec3 bt=platen(8.,q/2.4)/.242; kc=mix(kc,vec3(.40,.39,.37)*bt*(1.-.45*step(.985,fract(q.y))*fd),ra); float gs=smoothstep(.54,.54+fw.x,q.x)*(1.-smoothstep(.70,.70+fw.x,q.x)); kc=mix(kc,vec3(.62,.40,.022)*(.72+.35*lum(bt)),gs*.94);
  float ge=smoothstep(1.02,1.03,q.x)*(1.-smoothstep(1.62,1.63,q.x)); float nop=smoothstep(.18,.32,abs(fract(q.x/.075)-.5))*(1.-.6*step(.95,fract(q.y/.3))); kc=mix(kc,vec3(.60,.59,.55)*mix(.86,.62+.42*nop,fd)*(.8+.25*fbm(q*1.3)),ge); gR=mix(gR,.75,.5); }
else if(kk<9.5){ float rs=max(1.-smoothstep(.0,.035+fw.x,abs(fract(q.x/1.6)-.5)),1.-smoothstep(.0,.035+fw.y,abs(fract(q.y/1.1)-.5))); kc=mix(kc*vec3(.42,.52,.55),vec3(.16,.18,.19),rs*.85*clamp(1.-fw.x*.6,0.,1.)); gR=mix(.08,.4,rs); }
else if(kk>11.5&&kk<12.5){ vec2 ce=vec2(q.x/3.6,q.y/3.5), id=floor(ce), f=ce-id; vec2 w=fw/vec2(3.6,3.5); float st=smoothstep(.03,.06+w.x*3.,.5-abs(fract(f.x*3.)-.5)); float ra=1.-smoothstep(.37-w.x,.37+w.x,abs(f.x-.5)); float rz=(1.-smoothstep(.23-w.y,.23+w.y,abs(f.y-.56)))*mix(st,ra,step(.5,va))*step(0.,q.y); float weg=smoothstep(.45,1.1,max(w.x,w.y)); rz=mix(rz,.4,weg); float vo=smoothstep(.0,.012+w.y,abs(f.y-.12)); float st2=step(kc.b*1.7,kc.r); vec3 a=lees(st2>.5?9.:8.,st2>.5?q/vec2(1.76,.96):q/2.4,.7); kc*=mix(1.,.35+.65*lum(a)/.235,clamp(1.2-fw.y*5.,.3,1.)); kc*=(.86+.26*fbm(q*.35))*mix(.80,1.,vo); vec3 gl=vec3(.045,.060,.072)*(.6+.9*h21(id+7.)); gl=mix(gl,vec3(.34,.34,.32),step(.62,h21(id+3.))*step(.56+.18*h21(id+5.),f.y)*.6); kc=mix(kc,gl,rz); gR=mix(.8,.09,rz*(1.-weg)); gN=mix(gN,vec3(0.,0.,1.),rz); }
else if(kk>9.5&&kk<10.5){ kc*=.90+.20*fbm(q*1.7); gR=.42; }
else { kc*=.92+.16*fbm(q*1.7); }
if(abs(kk-3.)>.5&&abs(kk-9.)>.5&&abs(kk-10.)>.5)gR=mix(clamp(gR,.05,1.),min(gR,.5),uWet);
diffuseColor.rgb=kc*mix(1.,.72,uWet*step(.5,abs(kk-3.)));`;
/** de oneffenheid uit de plaat, langs de richting waarin de meters op het vlak oplopen */
const BOBBEL = /* glsl */ `{ vec3 dp1=dFdx(vPV), dp2=dFdy(vPV), n0=normal; vec2 u1=dFdx(vS.yz), u2=dFdy(vS.yz); vec3 a1=cross(dp2,n0), a2=cross(n0,dp1); vec3 tt=a1*u1.x+a2*u2.x, bb=a1*u1.y+a2*u2.y; float mm=max(dot(tt,tt),dot(bb,bb)); if(mm>1e-14){ float iv=sign(dot(dp1,a1))/sqrt(mm); float kn=smoothstep(110.,12.,length(vPV))*mix(1.,.5,uWet); normal=normalize(n0+(tt*gN.x+bb*gN.y)*iv*kn); } }
if(floor(vS.x+.5)==3.){ vec2 wq=vS.yz*.9+vec2(uTime*.35,uTime*.22); float w0=fbm(wq),w1=fbm(wq+vec2(.12,0.)),w2=fbm(wq+vec2(0.,.12)); float dm=.34*(1.-smoothstep(60.,420.,length(vPV))); normal=normalize(normal+(viewMatrix*vec4((w0-w1)*dm*2.,0.,(w2-w0)*dm*2.,0.)).xyz); }`;
/** het gedeelde materiaal; maak het tijdens het laden, niet tijdens het spelen */
export const spoorStof = () =>
  (stof ||= patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), {
    key: 'spoorland',
    envK: '(abs(vS.x-3.)<.5?.2:gR<.2?1.:.45)',
    uniforms: G.grondPlaten,
    /* de plek gezien vanuit de camera: de getallen van de wereld zelf zijn hier te groot om fijn mee te rekenen */ extra:
      { vPV: positionView },
    vHead: 'attribute vec3 aS; varying vec3 vS;',
    vBegin: 'vS=aS;',
    fHead: KOP,
    fColor: KLEUR,
    fRough: 'roughnessFactor=gR;',
    fNormal: G.q?.simpel ? '' : BOBBEL,
    fEmis:
      'metalnessFactor=floor(vS.x+.5)==10.?.65:0.; if(floor(vS.x+.5)==6.&&uNight>.02){ vec2 ce=vec2(vS.y/2.6,(vS.z-.15)/2.85), id=floor(ce), f=ce-id; float aan=step(.62,h21(id+floor(diffuseColor.rg*40.)+floor(vColor.rg*900.))); float rz=(1.-step(.27,abs(f.x-.5)))*(1.-step(.23,abs(f.y-.56)))*step(0.,vS.z); totalEmissiveRadiance+=vec3(1.,.66,.34)*aan*rz*uNight*1.5; } if(floor(vS.x+.5)==12.&&uNight>.02){ vec2 ce=vec2(vS.y/3.6,vS.z/3.5), id=floor(ce), f=ce-id; float aan=step(.7,h21(id+floor(vColor.rg*900.))); float rz=(1.-step(.37,abs(f.x-.5)))*(1.-step(.23,abs(f.y-.56)))*step(0.,vS.z); totalEmissiveRadiance+=vec3(1.,.86,.66)*aan*rz*uNight*1.1; } if(floor(vS.x+.5)==9.)totalEmissiveRadiance+=vec3(1.,.62,.3)*uNight*.35; if(floor(vS.x+.5)==11.)totalEmissiveRadiance+=vColor.rgb*vS.y;',
  }));
/** maakt van de getallenrijen van een Vel een vorm */
export function vorm(v) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(v.p, 3));
  g.setAttribute('normal', new T.BufferAttribute(v.n, 3));
  g.setAttribute('color', new T.BufferAttribute(v.c, 3));
  g.setAttribute('aS', new T.BufferAttribute(v.s, 3));
  g.setIndex(new T.BufferAttribute(v.i, 1));
  g.computeBoundingSphere();
  return g;
}
