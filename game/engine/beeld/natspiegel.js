// Nat wegdek dat de straat echt spiegelt: vanaf elk nat beeldpunt langs de weerkaatste straal door het dieptebeeld lopen en daar de kleur halen.
// Naar wetReflections uit CarWala (MIT, Vaibhav Gupta); de gladheid komt hier uit het materiaal zelf, via de alfa van het beeld.
import * as S from 'three/tsl';
import { glsl } from './mat.js';

// de diepte met texelFetch en de maat erbij: textureLod op een dieptebeeld geeft in WebGPU binnen een functie een verkeerde waarde (zie ook water.js)
// alfa 1 = droog, 0 = plas. Een plas is scherp, nat asfalt trekt de spiegeling in de lengte uit: per beeldpunt een andere plek in die streep, TRAA maakt daar een zachte veeg van
const STAP = /* glsl */ `uniform sampler2D tB,tD; uniform float uBeeld,uWet;
 float hh(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
 float diep(vec2 u){ return nab_*ver_/(ver_-texelFetch(tD,ivec2(clamp(u*maat_,vec2(0.),maat_-1.)),0).x*(ver_-nab_)); }
 vec2 plek(vec3 q){ vec4 c=pr_*vec4(q,1.); return vec2(c.x/c.w*.5+.5,.5-c.y/c.w*.5); }
 vec3 nat(vec2 u,vec2 fc,vec3 b){ vec3 uit=b;
  if(uWet>.03){ float glad=1.-textureLod(tB,u,0.).a; if(glad>.01){
   float z=diep(u); vec3 P=vec3((u.x*2.-1.)/pr_[0].x,(1.-u.y*2.)/pr_[1].y,-1.)*z; /* plek in het beeld van de camera */
   vec3 op=(zicht_*vec4(0.,1.,0.,0.)).xyz, V=normalize(P); float cv=max(-dot(V,op),0.);
   float fr=.025+.975*pow(1.-cv,5.), k=glad*fr*smoothstep(240.,90.,z);
   if(k>.006){
    float r1=hh(fc+5.588*uBeeld), r2=hh(fc.yx+17.+3.717*uBeeld), ruw=1.-smoothstep(.35,.95,glad);
    vec3 w=(terug_*vec4(P,1.)).xyz; vec2 g=vec2(sin(w.x*3.1+sin(w.z*2.3)*1.7),sin(w.z*3.7+sin(w.x*2.9)*1.3))*.006+(vec2(r1,r2)-.5)*vec2(.035,.16)*ruw;
    vec3 n=normalize(op+(zicht_*vec4(g.x,0.,g.y,0.)).xyz), R=reflect(V,n); if(dot(R,op)<.01)R=normalize(R+op*(.02-dot(R,op)));
    float t=0., st=.25+z*.012, t0=0., raak=0., klaar=0.; vec2 q=u; st*=.7+.6*r1;
    for(int i=0;i<18;i++){ if(klaar<.5){ t0=t; t+=st; vec3 p=P+op*.03+R*t; q=plek(p);
      if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||p.z>-nab_)klaar=1.; else { float d=-p.z-diep(q); if(d>0.&&d<st*.95+.5){ raak=1.; klaar=1.; } } st*=1.29; } }
    if(raak>.5){ float a=t0,c=t; for(int i=0;i<5;i++){ float m=(a+c)*.5; vec3 p=P+op*.03+R*m; vec2 v=plek(p); if(-p.z>diep(v)){ c=m; q=v; } else a=m; }
     float rand=smoothstep(0.,.07,min(min(q.x,1.-q.x),min(q.y,1.-q.y)));
     vec3 s=min(textureLod(tB,q,0.).rgb,vec3(9.)); uit=mix(b,s,clamp(k*rand*mix(1.25,1.,ruw),0.,.96)); }
   } } }
  return uit; }`;

/** legt de spiegeling over beeld c: beeld = het getekende beeld met de gladheid in de alfa, diepte = het dieptebeeld daarvan */
export function natteSpiegel(c, beeld, diepte, cam) {
  return S.Fn(() => {
    const b = S.vec4(c).toVar();
    return S.vec4(
      glsl(STAP, 'nat(uu_,fc_,b_)', {
        U: { tB: beeld, tD: diepte },
        namen: {
          uu_: S.uv(),
          fc_: S.screenCoordinate.xy,
          b_: b.rgb,
          maat_: S.screenSize,
          pr_: S.uniform(cam.projectionMatrix),
          zicht_: S.uniform(cam.matrixWorldInverse),
          terug_: S.uniform(cam.matrixWorld),
          nab_: S.uniform(cam.near).onRenderUpdate(() => cam.near),
          ver_: S.uniform(cam.far).onRenderUpdate(() => cam.far),
        },
      }),
      1
    );
  })();
}
