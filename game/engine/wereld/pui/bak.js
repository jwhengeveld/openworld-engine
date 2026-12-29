// De bouwdoos voor puien: vlakken, kozijnen, glas en letters verzamelen in een paar grote netten.
import * as T from 'three';
import { plek } from '../../bouw/logo.js';
import { stof, bakM } from '../shops.js';

/** zet een hexcode om naar een lijst van drie lineaire kleurwaarden */
export const lin = h => new T.Color('#' + h).toArray(),
  LAK = { alu: [[0.515, 0.578, 0.61], 1], eik: [[0.52, 0.37, 0.22], 2], antr: [[0.03, 0.032, 0.036], 0] };
/** stoffen van de vlakken: 1 geborsteld aluminium, 2 eiken, 3 altijd licht, 4 spiegelglas, 5 mat, 6 verlicht bord, 7 flatgevel, 8 strekmetaal, 9 planken, 10 metrotegels, 11 lamellen, 12 plantenwand, 13 plooidoek, 14 gaatjesplaat, 15 baksteen, 16 poster, 17 kaartenrek */
export const BAK = /* glsl */ `{ vec3 c=vS.rgb; float kd=floor(vS.w+.5),px=fwidth(vB.x)+fwidth(vB.y); vec3 fN=normalize((vec4(vNormal,0.)*viewMatrix).xyz),fV=normalize(cameraPosition-vW); if(dot(fN,fV)<0.)fN=-fN; gL=0.; gH=0.; gK=vec3(1.); gRu=.30; gMe=0.; gKe=.7; gRf=0.; gEm=vec3(0.);
 if(kd==1.){ float b=vn(vec2(vB.x*2.3,vB.y*310.))*.6+vn(vec2(vB.x*7.,vB.y*620.))*.4; c*=1.+(b-.5)*.22*smoothstep(.012,.002,px); float nd=.61-abs(fract(vB.x/1.22)-.5)*1.22; c*=1.-.6*smoothstep(.004+px,.001,nd); gRu=.36+.10*(b-.5); gMe=.82; gKe=1.; gRf=.6; }
 else if(kd==2.||kd==18.){ vec2 q=kd==2.?vB:vB.yx; float vl=.61-abs(fract(q.x/1.22+floor(q.y/.61)*.37)-.5)*1.22,hv=.305-abs(fract(q.y/.61)-.5)*.61,id=h21(floor(vec2(q.x/1.22+floor(q.y/.61)*.37,q.y/.61))+3.); q.y+=.012*sin(q.x*2.1+id*9.)+id*3.; float n=vn(vec2(q.x*1.7,q.y*46.))*.5+vn(vec2(q.x*6.,q.y*150.))*.3+.2*vn(vec2(q.x*24.,q.y*420.)),fl=smoothstep(.05,.006,px); c*=(.93+.14*id)*(1.+(n-.5)*.42*mix(.35,1.,fl))*(1.-.10*smoothstep(.62,.9,vn(vec2(q.x*.9,q.y*21.)))); c*=1.-.35*smoothstep(.0035+px,.0008,min(vl,hv))*fl; gRu=.55; gKe=.45; }
 else if(kd==4.){ c=vec3(.010,.013,.016); gRu=RUIT; gKe=1.; gRf=1.; gEm=vec3(1.,.72,.42)*uNight*(.05+.16*smoothstep(5.4,2.9,vB.y))*(.55+.45*vn(vec2(vB.x*1.9,vB.y*.6))); }
 else if(kd==5.){ gRu=.75; }
 else if(kd==7.){ vec2 ce=-vM.zw,id=floor(vB/ce),p=vB-id*ce; float ti=1.-step(.5,vM.y)*step(vM.y,1.5),h=h21(id+vM.x*7.3),hb=h21(id*1.7+vM.x+11.),lo=step(.5,fract((id.x+floor(vM.x*4.))*.25))*ti; vec3 tg=normalize(cross(vec3(0.,1.,0.),fN)),rd=vec3(-dot(fV,tg),-fV.y,max(dot(fV,fN),.06)); rd/=rd.z;
  vec2 tq=vB/.152,tf=abs(fract(tq)-.5),tc=(floor(tq)+.5)*.152; float pk=smoothstep(.11,.03,px),gb=step(length((vec2(mod(tc.x+vM.x*31.,47.)-23.5,tc.y-1.5)+vec2(2.5*sin(tc.y*.35),0.))/vec2(17.5,9.8)),1.);
  vec3 mu=mix(c,vec3(.235,.46,.66),gb*ti)*(.94+.12*mix(.5,h21(floor(tq)),pk)); mu*=mix(.90,1.-.50*smoothstep(.435,.47,max(tf.x,tf.y)),pk*ti); if(ti<.5&&p.y<.86&&h>.52)mu=vec3(.60,.235,.075);
  vec2 r=min(p,ce-p); mu*=1.-.75*smoothstep(.026+px*.6,.014,min(r.x,r.y)); mu*=.90+.16*vn(vec2(vB.x*.7,vB.y*.23)+vM.x); c=mu; gRu=mix(.55,.22,ti); gKe=.55;
  float ox=mix(mix(.74,1.02,lo),ce.x*.5-.13,1.-ti),cx=ce.x*.5; vec4 o=vec4(cx-ox,mix(.98,.26,lo),cx+ox,min(2.54,ce.y-.30));
  if(vM.y<1.5&&p.x>o.x&&p.x<o.z&&p.y>o.y&&p.y<o.w){ float aan=step(.52,hb)*uNight;
   if(lo<.5){ vec2 q=p+rd.xy*.11; float fr=min(min(q.x-o.x,o.z-q.x),min(q.y-o.y,o.w-q.y)),uu=fract((q.x-o.x)/(ox*.6667)),st=ti>.5?abs(q.x-cx):min(uu,1.-uu)*ox*.6667;
    if(fr<0.){ c=vec3(.62)*(q.y>o.w?.35:.75); gRu=.6; } else if(fr<.075||st<.045||abs(q.y-o.y-.48)<.032){ c=vec3(.72,.73,.73); gRu=.35; }
    else { float zij=step(ox-.36,abs(q.x-cx)),vit=step(.35,h)*step(h,.60),pl=.80+.20*sin(q.x*42.+h*20.),g=max(zij*step(h,.35),vit*.62); vec3 gk=mix(vec3(.50,.47,.42),vec3(.62,.63,.64),step(.5,hb))*pl; c=mix(vec3(.012,.015,.019),gk*.55,g); gRu=RUIT; gKe=1.; gRf=.9*(1.-g*.5); gEm=mix(vec3(1.,.70,.40),vec3(.9,.86,.80),step(.8,h))*aan*(.35+.9*g*pl)*.55; } }
   else { float fl=p.y-o.y; if(fl<1.04&&(fl>.97||fl<.07||abs(abs(p.x-cx)-ox+.03)<.03||abs(p.x-cx)<.022)){ c=vec3(.70); gRu=.4; }
    else { vec3 w=(vec3(rd.x>0.?o.z:o.x,rd.y>0.?o.w:o.y,1.45)-vec3(p,0.))/(rd+vec3(1e-4,1e-4,0.)); float t=min(w.x,min(w.y,w.z)); vec3 q=vec3(p,0.)+rd*t; float dp=q.z/1.45;
     if(t==w.z){ float dx=abs(q.x-cx-.30*sign(h-.5)),dr=step(dx,.66)*step(q.y,o.y+2.02),kz=dr*step(.03,abs(dx-.62))*step(.04,dx); c=mix(mix(vec3(.46,.46,.45),vec3(.66),dr),vec3(.02,.024,.03),kz); gEm=vec3(1.,.72,.42)*aan*kz*.40; } else if(t==w.y)c=rd.y>0.?vec3(.40):vec3(.17); else c=vec3(.40,.41,.42);
     c*=mix(.78,.20,smoothstep(0.,1.,dp)); if(fl<.97)c=mix(c,vec3(.42,.47,.50),.38); gRu=.7; gKe=.25; } } } }
 else if(kd==8.){ vec2 q=vB/vec2(.070,.030); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q)-.5; float gat=smoothstep(.50,.36,length(f*vec2(1.,1.15))); c*=mix(.62,mix(1.30,.16,gat)*(1.+.5*f.y),smoothstep(.055,.012,px)); gRu=.45; gMe=.45; gKe=.5; }
 else if(kd==9.){ float b=vB.x/.146+.9*sin(vB.x*2.3)+.6*sin(vB.x*5.1),id=floor(b),f=abs(fract(b)-.5),h=h11(id+7.),j=fract(h*7.13); vec3 k=h<.26?vec3(.50,.185,.065):h<.50?vec3(.33,.105,.040):h<.70?vec3(.58,.32,.17):h<.86?vec3(.42,.215,.10):vec3(.215,.085,.045); k*=.82+.36*j; float nf=vn(vec2(vB.x*85.,vB.y*1.1+id*3.7))*.6+vn(vec2(vB.x*230.,vB.y*4.+id))*.4; k*=1.+(nf-.5)*.42*smoothstep(.05,.006,px); k*=1.-.80*smoothstep(.44-px*2.2,.485,f)*smoothstep(.20,.04,px); k*=1.-.7*smoothstep(.012+px,.004,abs(abs(fract(vB.y/3.1+h*5.)-.5)*3.1-1.54))*smoothstep(.05,.01,px); c=k*c; gRu=.62; gKe=.45; }
 else if(kd==10.){ vec2 q=vB/vec2(.20,.10); q.x+=.5*mod(floor(q.y),2.); vec2 f=(.5-abs(fract(q)-.5))*vec2(.20,.10); float e=min(f.x,f.y); c*=mix(.95,mix(.45,1.,smoothstep(.002,.005,e))*(.96+.08*h21(floor(q))),smoothstep(.06,.015,px)); gRu=.14; gKe=.8; }
 else if(kd==11.){ float f=fract(vB.y/.115); c*=mix(.72,mix(.22,1.15,smoothstep(.05,.9,f))*(1.-.6*smoothstep(.10,.0,f)),smoothstep(.10,.02,px)); gRu=.5; }
 else if(kd==12.){ vec2 q=vB*9.; float a=vn(q),b=vn(q*2.7+5.),d=vn(vB*1.6+2.),e=vn(q*6.); c=mix(vec3(.004,.010,.004),mix(vec3(.022,.066,.014),vec3(.075,.135,.034),d*.8),smoothstep(.30,.92,a*.55+b*.45)); c*=.40+1.0*e*b+.25*a; gRu=.7; gKe=.25; }
 else if(kd==13.){ float f=sin(vB.x*58.+5.*vn(vec2(vB.x*3.,vB.y*.8))); c*=.66+.40*f; gRu=.95; gKe=.1; }
 else if(kd==14.){ vec2 q=fract(vB/.030)-.5; c*=mix(.88,1.-.60*smoothstep(.30,.20,length(q)),smoothstep(.022,.006,px)); gRu=.45; }
 else if(kd==15.){ vec2 q=vB/vec2(.22,.0665); q.x+=.5*mod(floor(q.y),2.); vec2 f=(.5-abs(fract(q)-.5))*vec2(.22,.0665); float j=smoothstep(.0085+px*.3,.004,min(f.x,f.y)),pk=smoothstep(.09,.012,px); vec3 k=c*(.74+.52*mix(.5,h21(floor(q)),pk))*(.90+.2*vn(vB*31.)); c=mix(k,vec3(.30,.285,.255),j*pk*.8+.10*(1.-pk)); gRu=.88; gKe=.3; }
 else if(kd==16.){ float s=step(.5,fract((vB.x+vB.y)*1.55)); c*=mix(.80,1.12,s); gRu=.5; }
 else if(kd==17.){ vec2 q=vB/vec2(.135,.185),id=floor(q),f=fract(q); float h=h21(id+3.),g=h21(id*1.3+9.),m=h21(id*2.1+21.),e=min(min(f.x,1.-f.x)*.135,min(f.y,1.-f.y)*.185); vec3 k=.5+.5*cos(6.2832*(vec3(h)+vec3(0.,.33,.67))); k=mix(k*k,vec3(.88,.86,.80),.30+.45*g); k=mix(k,.5+.5*cos(6.2832*(vec3(m)+vec3(0.,.33,.67))),smoothstep(.27,.21,length((f-vec2(.5,.56+.1*m))*vec2(1.,1.35)))*.85); k=mix(k,k*.35,step(abs(f.y-.20),.045)*step(abs(f.x-.5),.28)); c=mix(vec3(.38,.36,.34),mix(vec3(.04),k*(.72+.4*f.y),smoothstep(.009,.013,e)),smoothstep(.14,.04,px)); gRu=.28; }
 if(vM.z>0.){ vec2 q=(vB-vM.xy)/vM.zw,s=clamp(q*vec2(.5,-.5)+.5,0.,1.),t=mix(vL.xy,vL.zw,s); vec4 k=texture2D(tL,t); vec2 bu=max(abs(q)-1.,0.)*vM.zw; gL=k.a*step(bu.x+bu.y,1e-5); gK=k.rgb; if(kd==4.)gK=mix(gK,vec3(.90,.89,.86),smoothstep(.30,.10,lum(gK))); gH=textureLod(tL,t,4.5).a*exp(-9.*length(bu)); c=mix(c,gK*.95,gL); gRu=mix(gRu,.34,gL); gMe*=1.-gL; gRf*=1.-gL; }
 diffuseColor.rgb=c; }`;
/** het gewone model: metaal boven 2 is een stof: 2 beton, 4 hout met staande nerf, 6 hout met liggende nerf */
export const SPUL = /* glsl */ `gMt=vRM.y; if(vRM.y>1.5){ float kd=floor(vRM.y*.5+.01),a=vW.x*.83+vW.z*.91; gMt=vRM.y-2.*kd; vec3 N=normalize((vec4(normal,0.)*viewMatrix).xyz);
 if(kd<1.5){ float f=fbm(vec2(a*1.9+vW.y*.35,vW.y*1.25)),s=vn(vec2(a*11.,vW.y*.55)),q=vn(vec2(a*38.,vW.y*41.)); diffuseColor.rgb*=(.80+.32*f)*(1.-.20*smoothstep(.55,.95,s)*step(N.y,.5))*(1.-.16*smoothstep(.80,.92,q))*mix(1.,.78,smoothstep(.4,1.,N.y)); }
 else { vec2 q=kd<2.5?vec2(a,vW.y):vec2(vW.y,a); float n=vn(vec2(q.x*62.,q.y*1.7))*.6+vn(vec2(q.x*170.,q.y*5.))*.4; diffuseColor.rgb*=.74+.52*n; } }`;
/** lichtbakken en borden: vlakken met een kleur, een stof en eventueel een logo erop */
export class Bak {
  constructor() {
    this.p = [];
    this.n = [];
    this.u = [];
    this.s = [];
    this.l = [];
    this.m = [];
    this.i = [];
  }
  /** uv in meters; k = [kleur, stof], lg = [logo, midden x, midden y, halve breedte, halve hoogte]; zonder logo mag lg ook vier getallen voor de stof zijn */
  quad(P, N, UV, k, lg) {
    const o = this.p.length / 3,
      r = lg && typeof lg[0] === 'string' ? plek(lg[0]) : [0, 0, 0, 0],
      m = lg ? (r[2] ? lg.slice(1) : lg) : r;
    P.forEach(q => this.p.push(...q));
    for (let q = 0; q < P.length; q++) {
      this.n.push(...N);
      this.s.push(...k[0], k[1]);
      this.l.push(...r);
      this.m.push(...m);
    }
    UV.forEach(q => this.u.push(...q));
    for (let q = 1; q < P.length - 1; q++) this.i.push(o, o + q, o + q + 1);
    return this;
  }
  /** kist langs een gevel: voorkant met logo, boven- en onderkant en zijkanten; at(langs, hoog, uit) geeft de plek */
  bak(at, [tx, tz, nx, nz], d0, d1, v0, v1, o0, o1, k, lg) {
    const q = (...a) => this.quad(...a);
    q(
      [at(d0, v0, o1), at(d1, v0, o1), at(d1, v1, o1), at(d0, v1, o1)],
      [nx, 0, nz],
      [
        [d0, v0],
        [d1, v0],
        [d1, v1],
        [d0, v1],
      ],
      k,
      lg
    );
    q(
      [at(d0, v1, o1), at(d1, v1, o1), at(d1, v1, o0), at(d0, v1, o0)],
      [0, 1, 0],
      [
        [d0, 0.1],
        [d1, 0.1],
        [d1, 0],
        [d0, 0],
      ],
      k
    );
    q(
      [at(d0, v0, o0), at(d1, v0, o0), at(d1, v0, o1), at(d0, v0, o1)],
      [0, -1, 0],
      [
        [d0, 0],
        [d1, 0],
        [d1, 0.1],
        [d0, 0.1],
      ],
      k
    );
    q(
      [at(d0, v0, o0), at(d0, v0, o1), at(d0, v1, o1), at(d0, v1, o0)],
      [-tx, 0, -tz],
      [
        [0, v0],
        [0.1, v0],
        [0.1, v1],
        [0, v1],
      ],
      k
    );
    q(
      [at(d1, v0, o1), at(d1, v0, o0), at(d1, v1, o0), at(d1, v1, o1)],
      [tx, 0, tz],
      [
        [0.1, v0],
        [0, v0],
        [0, v1],
        [0.1, v1],
      ],
      k
    );
    return this;
  }
  geo() {
    const g = new T.BufferGeometry();
    for (const [n, a, k] of [
      ['position', this.p, 3],
      ['normal', this.n, 3],
      ['uv', this.u, 2],
      ['aS', this.s, 4],
      ['aL', this.l, 4],
      ['aM', this.m, 4],
    ])
      g.setAttribute(n, new T.Float32BufferAttribute(a, k));
    g.setIndex(this.i);
    return g;
  }
}
/** geeft het materiaal van de lichtbakken en reclame */
export const bakMat = () => bakM,
  /** geeft de materiaalwaarden van de stof met naam n */
  kleurStof = n => stof(n);
