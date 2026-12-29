// Eén materiaal voor alles wat langs het spoor stilstaat: gras, akkers, water, ballast, gevels, daken en perrons.
// Het kijkt per hoekpunt naar de soort (vel.js) en tekent het patroon zelf, zodat een hele streek in weinig tekenopdrachten past.
import * as T from 'three';
import { G, patch } from '../kern/core.js';

let stof = null;
/** het gedeelde materiaal; maak het tijdens het laden, niet tijdens het spelen */
export const spoorStof = () =>
  (stof ||= patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), {
    key: 'spoorland',
    envK: '.45',
    vHead: 'attribute vec3 aS; varying vec3 vS;',
    vBegin: 'vS=aS;',
    fHead: 'varying vec3 vS;',
    fColor: `float kk=floor(vS.x+.5), va=vS.x+.5-kk; vec2 q=vS.yz; float ver=length(vW-cameraPosition); vec3 kc=diffuseColor.rgb; vec2 fw=abs(dFdx(q))+abs(dFdy(q));
if(kk<.5){ kc*=.88+.24*fbm(q*.9); }
else if(kk<1.5){ float ga=fbm(q*.021), gb=fbm(q*.37), gc=fbm(q*3.1); float gd=smoothstep(30.,220.,ver); kc*=.52+.62*ga+.30*mix(gb,.5,gd*.6)+.26*mix(gc,.5,gd); kc=mix(kc,kc*vec3(1.42,1.16,.66),smoothstep(.46,.78,vn(q*.053+9.))*.55); kc=mix(kc,kc*vec3(1.5,1.05,.6),uAut*.25); }
else if(kk<2.5){ float gr=abs(fract(q.x/.75)-.5)*2.; float fd=clamp(1.-fw.x*1.5,0.,1.); float sp=smoothstep(.93,1.,abs(fract(q.x/24.)-.5)*2.); kc*=mix(1.,.62+.72*gr,fd)*(.72+.5*fbm(q*.06))*(1.-.35*sp); }
else if(kk<3.5){ kc=mix(kc*.7,kc*1.35,fbm(q*.05)); }
else if(kk<4.5){ float st=fbm(q*9.), sg=fbm(q*2.3); float fd=clamp(1.3-fw.x*1.1,0.,1.); kc*=.55+.8*mix(.5,st,fd)+.25*sg; float br=1.-smoothstep(1.24,1.30,abs(q.y)); float bi=smoothstep(.24,.29,abs(fract(q.x/.6)-.5)); vec3 bl=vec3(.31,.30,.285)*(.8+.35*fbm(vec2(floor(q.x/.6)*3.7,q.y*4.))); kc=mix(kc,mix(kc,mix(bl,mix(kc,bl,.42),1.-fd),mix(.45,bi,fd)),br); kc=mix(kc,kc*vec3(1.2,.86,.66),(1.-smoothstep(.05,.5,abs(abs(q.y)-.75)))*.55); }
else if(kk<5.5){ kc*=.82+.36*fbm(q*.8); }
else if(kk<6.5){ vec2 ce=vec2(q.x/2.6,(q.y-.15)/2.85), id=floor(ce), f=ce-id; vec2 w=fw/vec2(2.6,2.85); float br=mix(.18,.36,va), pui=step(.75,va)*step(id.y,.5); float hr=mix(.23,.36,pui), hm=mix(.56,.44,pui); br=mix(br,.43,pui); float rz=(1.-smoothstep(br-w.x,br+w.x,abs(f.x-.5)))*(1.-smoothstep(hr-w.y,hr+w.y,abs(f.y-hm))); rz*=step(0.,q.y); rz=mix(rz,.28,smoothstep(.45,1.1,max(w.x,w.y))); float kz=(1.-smoothstep(br+.04-w.x,br+.04+w.x,abs(f.x-.5)))*(1.-smoothstep(hr+.04-w.y,hr+.04+w.y,abs(f.y-hm)))*step(0.,q.y); kz=mix(kz,.12,smoothstep(.45,1.1,max(w.x,w.y))); float vo=1.-.16*clamp(1.-fw.y*9.,0.,1.)*step(.82,fract(q.y*14.)); kc*=vo*(.82+.36*fbm(q*.5)); kc=mix(kc,vec3(.55,.54,.51),kz*.8); kc=mix(kc,vec3(.035,.045,.055),rz); }
else if(kk<7.5){ float pr=abs(fract(q.x/.3)-.5)*2., pq=fract(q.y/.36); float fd=clamp(1.-max(fw.x/.3,fw.y/.36),0.,1.); kc*=(.8+.4*fbm(q*.45))*mix(1.,.72+.38*pr*(.6+.4*pq),fd); }
else if(kk<8.5){ float fd=clamp(1.-max(fw.x,fw.y)*2.4,0.,1.); float vg=max(step(.96,fract(q.x/.6)),step(.96,fract(q.y/.6))); kc*=(.84+.3*fbm(q*1.1))*(1.-.35*vg*fd); float wi=smoothstep(.0,.02,q.x)*(1.-smoothstep(.10,.12,q.x)); kc=mix(kc,vec3(.75),wi); float ge=smoothstep(.78,.80,q.x)*(1.-smoothstep(1.38,1.40,q.x)); float nop=.8+.35*step(.5,fract(q.x*8.))*step(.0,fract(q.y*8.)); kc=mix(kc,vec3(.62,.60,.56)*mix(1.,nop,fd),ge); }
else if(kk<9.5){ float rs=max(1.-smoothstep(.0,.07+fw.x,abs(fract(q.x/1.6)-.5)),1.-smoothstep(.0,.06+fw.y,abs(fract(q.y/1.1)-.5))); kc=mix(kc*vec3(.62,.72,.74),vec3(.5),rs*.5*clamp(1.-fw.x*.6,0.,1.)); }
else if(kk>11.5){ vec2 ce=vec2(q.x/3.6,q.y/3.5), id=floor(ce), f=ce-id; vec2 w=fw/vec2(3.6,3.5); float st=smoothstep(.03,.06+w.x*3.,.5-abs(fract(f.x*3.)-.5)); float ra=1.-smoothstep(.37-w.x,.37+w.x,abs(f.x-.5)); float rz=(1.-smoothstep(.23-w.y,.23+w.y,abs(f.y-.56)))*mix(st,ra,step(.5,va))*step(0.,q.y); rz=mix(rz,.4,smoothstep(.45,1.1,max(w.x,w.y))); float vo=smoothstep(.0,.012+w.y,abs(f.y-.12)); kc*=(.86+.26*fbm(q*.35))*mix(.86,1.,vo); kc=mix(kc,vec3(.05,.066,.076)*(.7+.9*h21(id+7.)),rz); }
else { kc*=.92+.16*fbm(q*1.7); }
diffuseColor.rgb=kc*mix(1.,.72,uWet*step(.5,abs(kk-3.)));`,
    fRough:
      'float kr=floor(vS.x+.5); roughnessFactor=kr==3.?.07:kr==9.?.12:kr==10.?.38:kr==6.?.8:kr==12.?.6:mix(.95,.55,uWet);',
    fNormal: G.q?.simpel
      ? ''
      : 'if(floor(vS.x+.5)==3.){ vec2 wq=vS.yz*.9+vec2(uTime*.35,uTime*.22); float w0=fbm(wq),w1=fbm(wq+vec2(.12,0.)),w2=fbm(wq+vec2(0.,.12)); float dm=.34*(1.-smoothstep(60.,420.,length(vW-cameraPosition))); normal=normalize(normal+(viewMatrix*vec4((w0-w1)*dm*2.,0.,(w2-w0)*dm*2.,0.)).xyz); }',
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
