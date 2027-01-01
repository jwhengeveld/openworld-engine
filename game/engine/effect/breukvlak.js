// Gaten in gevels, het deel voor de tekenkaart: de plekken van de gaten en de shader die ze uit de muur knipt. Het slaan van een gat staat in breuk.js.
// De rand volgt break-ring.js van Base Reality (MIT, (c) 2026 doctorartin and Malmö Junction contributors).
import * as T from 'three';
import * as S from 'three/tsl';
import { G } from '../kern/staat.js';

/** zoveel gaten zijn er hoogstens tegelijk; daarna wordt het oudste weer heel */
export const MAX = 24;
/** per gat: midden en straal; dan de richting van de muur, het zaadje en of het gat meetelt */
export const A = Array.from({ length: MAX }, () => new T.Vector4(0, -999, 0, 0)),
  B = Array.from({ length: MAX }, () => new T.Vector4(1, 0, 0, 0)),
  aantal = S.uniform(0);
/** waarden voor de shader van de gebouwen; op de kleine tekenaar (?snel) doen we niet mee */
export const breukWaarden = () =>
  G.q?.snel ? null : { uBrA: S.uniformArray(A, 'vec4'), uBrB: S.uniformArray(B, 'vec4'), uBrN: aantal };
/** straal van de rand in richting h, als deel van de hele straal. Dezelfde som staat in GAT */
export const rand = (h, z) => 0.84 + 0.09 * Math.sin(3 * h + z) + 0.06 * Math.sin(7 * h + 2.3 * z) + 0.05 * Math.sin(13 * h + 5.1 * z); // prettier-ignore
/** shader: knip de gaten uit de gevel, steen voor steen, met kaal metselwerk en stof langs de rand. Moet ná het lezen van alle platen */
export const GAT = /* glsl */ `if(uBrN>.5){ float weg=0.; for(int i=0;i<${MAX};i++){ vec4 b=uBrA[i],e=uBrB[i]; vec3 d=vW-b.xyz; if(b.w>.01&&abs(dot(d.xz,e.xy))<.45&&dot(d,d)<b.w*b.w*5.){
 vec2 q=vec2(dot(d.xz,vec2(-e.y,e.x)),d.y); float rij=floor(q.y/.066),hg=atan(q.y,q.x); vec2 st=vec2((floor(q.x/.22+.5*mod(rij,2.))+.5-.5*mod(rij,2.))*.22,(rij+.5)*.066);
 float hs=atan(st.y,st.x),rr=.84+.09*sin(3.*hs+e.z)+.06*sin(7.*hs+2.3*e.z)+.05*sin(13.*hs+5.1*e.z); float los=h21(st*7.+e.z),a=length(st)/b.w-rr;
 if(a<(los-.5)*.07)weg=1.; float kaal=step(a,.05+.10*los*los); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.20,.085,.055),vec3(.25,.22,.19),step(.72,los))*(.7+.5*los),kaal);
 float stof=smoothstep(.75,.05,a)*(.35+.65*vn(q*3.+e.z)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.195,.17),stof*.55); gR=mix(gR,.95,max(kaal,stof)); gGl*=1.-max(kaal,stof); } } if(weg>.5)discard; }`;
/** hetzelfde gat voor wat er aan de gevel vastzit, zoals raamdorpels en regenpijpen: gewoon weg, zonder stenen */
export const GAT_LOS = /* glsl */ ` if(uBrN>.5){ float weg=0.; for(int i=0;i<${MAX};i++){ vec4 b=uBrA[i],e=uBrB[i]; vec3 d=vW-b.xyz; if(b.w>.01&&abs(dot(d.xz,e.xy)-.4)<.9&&dot(d,d)<b.w*b.w*5.){
 vec2 q=vec2(dot(d.xz,vec2(-e.y,e.x)),d.y); float h=atan(q.y,q.x); if(length(q)<b.w*(.84+.09*sin(3.*h+e.z)+.06*sin(7.*h+2.3*e.z)+.05*sin(13.*h+5.1*e.z)))weg=1.; } } if(weg>.5)discard; }`;
