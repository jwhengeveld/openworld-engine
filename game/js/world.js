// Grond, water, panden, daken: alles uit de BGT, de 3D Basisvoorziening en de luchtfoto.
import { collect } from './detail.js'; import * as T from 'three'; import { G, U, bin, texture, textureArray, patch, HALF, terrain } from './core.js';
const LAY = ['asphalt', 'klinker', 'tegel', 'plein', 'bodem', 'grind', 'ballast', 'gras', 'beton', 'baksteen', 'damwand', 'hout', 'dakpan', 'bitumen'];
const Z_UP = new T.Matrix4().makeRotationX(-Math.PI / 2);
const TB = /* glsl */`uniform mediump sampler2DArray tA; uniform mediump sampler2DArray tN;
vec3 gN; float gR;
void lay(float l,vec2 uv,out vec3 a,out vec3 n,out float r){float lb=uIso*3.2+uTop*.9; a=texture(tA,vec3(uv,l),lb).rgb;vec3 q=texture(tN,vec3(uv,l),lb).rgb;n=vec3(q.xy*2.-1.,0.);n.z=sqrt(max(.05,1.-dot(n.xy,n.xy)));r=q.z;}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float wetness(){return uWet;} `;
function chunkMesh(ox, oy, geo, mat, bs) { const m = new T.Mesh(geo, mat); m.matrixAutoUpdate = false; m.matrix.makeTranslation(ox, 0, -oy).multiply(Z_UP).multiply(new T.Matrix4().makeScale(.01, .01, .01)); m.matrixWorldNeedsUpdate = true; geo.boundingSphere = bs; return m; }
function split(buf) { const n = new DataView(buf).getUint32(0, true); return [JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), 4 + n]; }
function sphere(P, st) { let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i += st) for (let k = 0; k < 3; k++) { const v = P[i + k]; if (v < a[k]) a[k] = v; if (v > b[k]) b[k] = v; } const c = new T.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return new T.Sphere(c, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2); }

export async function buildWorld(scene) {
  const sz = G.mobile ? 512 : 1024, [tA, tN, ortho] = await Promise.all([textureArray(LAY, sz), textureArray(LAY.map(l => l + '_n'), sz, true), texture('data/ortho.jpg', { clamp: true, max: G.mobile ? 2048 : 4096 })]);
  U.uOrtho.value = ortho; const uni = { tA: { value: tA }, tN: { value: tN }, uOrtho: U.uOrtho };
  await Promise.all([groundMesh(scene, uni), buildings(scene, uni), water(scene)]); return uni;
}

// ================= GROND
//            klasse:  0  1  2  3  4  5  6  7  8  9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27
const gLay = [2, 0, 1, 0, 1, 2, 0, 1, 1, 2, 7, 4, 4, 2, 3, 0, 5, 5, 8, 6, 2, 8, 0, 7, 8, 8, 0, 8], gSc = [1.8, 3, 1.6, 3, 1.6, 1.8, 3, 1.6, 1.6, 1.8, 2.6, 2, 2, 1.8, 2.4, 3, 2.2, 2, 2, 1.6, 1.8, 2, 3, 2.6, 2, 2, 3, 2.4];
async function groundMesh(scene, uni) {
  const buf = await bin('ground'), [H, o0] = split(buf); const f = a => `float[28](${a.map(x => x.toFixed(2)).join()})`;
  const mat = patch(new T.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: .6 }), { key: 'ground', snow: 'gSn', envK: 'mix(.30,1.,uWet)', refl: 'smoothstep(.34,.16,gR)*step(.5,vGN.y)', uniforms: uni,
    vHead: 'attribute vec4 aC; attribute float aAng; flat out vec4 vC; flat out float vAng; varying vec3 vGN;', vBegin: 'vC=vec4(aC.rgb/255.,aC.a); vAng=aAng*3.14159265/127.;', vNormal: 'vGN=normalize(mat3(modelMatrix)*normal);',
    fHead: `flat in vec4 vC; flat in float vAng; varying vec3 vGN; uniform sampler2D uOrtho; ${TB}
const float GL[28]=${f(gLay)}; const float GS[28]=${f(gSc)}; float gPud,gSn;`,
    fColor: /* glsl */`{ int c=int(vC.a+.5); float lyr=GL[c],sc=GS[c]; vec2 p=vW.xz; if(abs(vGN.y)<.5){ p=vec2(dot(vW.xz,vec2(-vGN.z,vGN.x)),vW.y); }
 vec3 tint=pow(vC.rgb,vec3(2.2)); vec2 ouv=(vW.xz+1200.)/2400.; vec3 og=texture2D(uOrtho,ouv+(h22(floor(vW.xz*3.))-.5)*.0004,4.).rgb; float dist=length(vW-uCam)+uIso*55.; gPud=0.;
 float ca=cos(vAng),sa=sin(vAng); vec2 q=mat2(ca,sa,-sa,ca)*vec2(p.x,-p.y); vec3 a,n; float r; float veg=0.; gSn=1.;
 if(c==13){ // erf: tuinen, groen of tegels volgens de luchtfoto
   float pc=h21(floor(vW.xz/7.)); float gr=og.g-max(og.r,og.b)*.98+(.5-fbm(vW.xz*.55))*.05; veg=smoothstep(.0,.008,gr); vec3 a2,n2; float r2; lay(pc<.5?2.:5.,q/1.8,a,n,r); vec2 stp=abs(fract(q/vec2(1.,.8))-.5); lay(7.,p/2.6,a2,n2,r2); tint=pc<.35?vec3(.24,.23,.21):pc<.6?vec3(.17,.085,.06):pc<.8?vec3(.30,.27,.21):vec3(.11,.11,.115); if(veg>.5&&pc>.7&&stp.x<.3&&stp.y<.34&&abs(fract(q.y/9.)-.5)<.06)veg=0.; a2*=mix(1.,.80+.2*step(.5,fract(vW.x*.9)),.6); a=mix(a/.23*tint,a2*vec3(.62,.72,.42),veg); n=normalize(mix(n,n2,veg)); r=mix(r,r2,veg); }
 else if(c==10||c==23||c==8||c==0){ lay(c==8?1.:7.,p/2.6,a,n,r); vec3 a2,n2; float r2; lay(7.,p.yx/11.3,a2,n2,r2); float big=fbm(vW.xz*.045); vec3 g=a*(.55+a2.g*2.1); g*=mix(vec3(.62,.70,.40),vec3(.80,.80,.45),smoothstep(.35,.75,big)); vec3 on=tint/max(lum(tint),.02); g*=mix(vec3(1.),clamp(on,vec3(.75),vec3(1.25)),.45); a=c==8?mix(a/.23*tint,g,.5):g; veg=1.; float mud=smoothstep(.70,.80,fbm(vW.xz*.21+9.)); vec3 s,sn; float sr; lay(4.,p/2.,s,sn,sr); a=mix(a,s*.55,mud*.55); }
 else if(c==11||c==12){ lay(4.,p/2.,a,n,r); vec3 a2,n2; float r2; lay(7.,p/2.6,a2,n2,r2); float m=smoothstep(.42,.62,fbm(vW.xz*.35)); a=mix(a*.62,a2*vec3(.45,.55,.30),m); n=normalize(mix(n,n2,m)); veg=1.; }
 else if(c==26){ lay(0.,p/3.,a,n,r); float wear=smoothstep(.30,.62,vn(vW.xz*7.)*.6+vn(vW.xz*23.)*.4); a=mix(tint*.22,tint*.86,wear*.75+.25); r=.6; n.xy*=.4; }
 else if(c==24){ lay(8.,vec2(p.x+p.y,vW.y)/2.,a,n,r); a=a/.23*tint*.82; float j=dot(vW.xz,vec2(.7071)); a*=1.-.35*smoothstep(.03,.0,abs(fract(j)-.5)*1.); }
 else if(c==25){ lay(11.,vec2(p.x,p.y)/1.2,a,n,r); a=a/.23*tint*.6; a*=mix(vec3(.45,.6,.35),vec3(1.),smoothstep(-.6,.5,vW.y-.2)); }
 else if(c==27){ lay(8.,p/2.4,a,n,r); a=a/.23*tint*.85; a*=.72+.4*fbm(vec2(p.x*.8,p.y*.25)); }
 else { lay(lyr,(c==1||c==3||c==6||c==15?p:q)/sc,a,n,r); // verharding: echte kleur uit de luchtfoto, mediaan per vlak
   float L=lum(tint); vec3 t=tint; { float bl=smoothstep(.98,1.25,t.b/max(t.r,.004)); t=mix(t,vec3(L)*vec3(1.10,1.,.88),bl); t*=max(1.,.10/max(L,.004)); L=lum(t); } if(c==3||c==4){ t=mix(t,vec3(.215,.075,.055),.55);} if(c==1){t=mix(vec3(L),t,.35)*.80;} if(c==22){t=mix(t,vec3(.30,.09,.06),.35);} t=mix(vec3(lum(t)),t,1.12); a=a/.23*clamp(t,.02,.55)*.66; float st=fbm(vW.xz*.12); a*=.80+.36*st;
   if(c==1||c==3||c==6){ float patchy=step(.66,vn(floor(q*vec2(.11,.33))+.5)); a*=1.-.12*patchy; a*=.93+.14*vn(q*vec2(.05,1.1)); }
   if(c==1){ // rijbaan: teernaden, reparaties, olie, putdeksels en slijtsporen
    float cr=abs(vn(p*.55+vec2(fbm(p*.7)*3.))-.5); float cm=smoothstep(.55,.75,fbm(p*.035+3.)); a=mix(a,vec3(.012),smoothstep(.014,.004,cr)*cm*.85); r=mix(r,.35,smoothstep(.014,.004,cr)*cm);
    vec2 pi=floor(q/vec2(9.,5.)),pf=fract(q/vec2(9.,5.)); if(h21(pi)>.82){ vec2 d=abs(pf-.5)*vec2(9.,5.)-vec2(1.+2.2*h21(pi+3.),.5+1.2*h21(pi+5.)); float e=max(d.x,d.y); a*=e<0.?.72:1.; a=mix(a,vec3(.010),smoothstep(.05,.02,abs(e))); }
    float oil=smoothstep(.80,.92,vn(p*.8+40.))*smoothstep(.4,.7,vn(p*4.)); a*=1.-.45*oil; r=mix(r,.42,oil*.6); }
   if(c==1||c==2||c==5||c==6){ float gs=c==1?17.:11.; vec2 mi=floor(p/gs),mp=(fract(p/gs)-.5)*gs+(h22(mi)-.5)*gs*.5; float md=c==1?length(mp):max(abs(mp.x),abs(mp.y))*1.12,mr=c==1?.33:.26; if(h21(mi+9.)>.45&&md<mr){ float ring=smoothstep(.02,.0,abs(md-mr*.84)); vec2 g=abs(fract(mp*9.)-.5); float dm=step(.28,g.x+g.y*.6); a=mix(vec3(.055,.052,.05),vec3(.11,.105,.10),dm)*(1.-.7*ring); r=.42; n=normalize(vec3((fract(mp*9.)-.5)*(1.-dm)*.7,1.)); if(md>mr*.95)a*=.3; } }
   if(c==5||c==2||c==7||c==14){ float tv=h21(floor(q*vec2(3.3,3.3))); a*=.88+.24*tv; float moss=smoothstep(.62,.80,fbm(vW.xz*.7+5.))*(c==14?.3:.8); a=mix(a,a*vec3(.62,.80,.38),moss*(1.-clamp(lum(a)*2.2,0.,1.))); float gum=smoothstep(.985,.995,vn(vW.xz*5.3)); a*=1.-.3*gum; }
   // half waterpas: plassen in de laagtes
   gPud=smoothstep(.56,.72,fbm(vW.xz*.23+4.))*smoothstep(.25,.9,uWet)*step(.9,vGN.y);
 }
 if(uAut>.01){ vec2 lp=vW.xz*10.,ic=floor(lp),fc=fract(lp)-.5; float h=h21(ic),dn=uAut*smoothstep(.34,.74,fbm(vW.xz*.16+3.))*(veg>.5?.62:c==1||c==3?.16:.36)*step(.9,vGN.y); float an=h*50.; fc-=(h22(ic)-.5)*.4; fc=mat2(cos(an),sin(an),-sin(an),cos(an))*fc; vec3 lc=mix(vec3(.42,.20,.035),vec3(.24,.10,.035),h22(ic+7.).x); float nr=smoothstep(26.,9.,dist); float lf=step(h,dn)*smoothstep(1.,.75,length(fc*vec2(2.6,4.6))); a=mix(a,lc*(.7+.6*h22(ic).y),mix(dn*.55,lf,nr)); if(veg>.5)a*=vec3(1.06,.98,.85); }
 if(c==1||c==26||c==3||c==22||c==15)gSn=.10+.55*smoothstep(.52,.72,fbm(vW.xz*vec2(.45,.45)+20.)); else if(c==2||c==4||c==6||c==7||c==5||c==14||c==20)gSn=.18+.72*smoothstep(.42,.60,fbm(vW.xz*.5+11.)); if(uSnow>.01&&veg<.5)a*=1.-.3*uSnow;
 float w=uWet*(veg>.5?.35:.85); a*=mix(1.,.56,w*(1.-gPud*.0)); a=mix(a,a*.45,gPud); r=mix(r,r*.42,w); r=mix(r,.03,gPud); n.xy*=mix(1.,.45,w)*(1.-gPud); n.xy*=mix(1.,.25,smoothstep(8.,120.,dist));
 if(gPud>.01&&uWet>.5){ vec2 rp=vW.xz*3.; vec2 ic=floor(rp),fc=fract(rp)-.5; float ph=fract(uTime*1.3+h21(ic)); float d=length(fc-(h22(ic)-.5)*.4); n.xy+=normalize(fc+1e-4)*sin(d*50.-ph*22.)*.10*smoothstep(ph*.5+.05,ph*.5,d)*(1.-ph)*gPud; }
 diffuseColor.rgb=a; gN=normalize(n); gR=clamp(r,.03,1.);
 if(abs(vGN.y)>.5&&(c!=1&&c!=3&&c!=6&&c!=15&&c!=10&&c!=13&&c!=23&&c!=0&&c!=8&&c!=11&&c!=12&&c!=26&&c!=27)){ gN.xy=vec2(ca*gN.x-sa*gN.y,sa*gN.x+ca*gN.y); } }`,
    fRough: 'roughnessFactor=gR;', fNormal: /* glsl */`{ vec3 N=normalize(vGN),Tg,B; if(abs(N.y)<.5){Tg=normalize(vec3(-N.z,0.,N.x));B=vec3(0,1,0);}else{Tg=normalize(vec3(1,0,0)-N*N.x);B=normalize(cross(N,Tg));B=-B;B=-B;} vec3 nw=normalize(Tg*gN.x+(abs(N.y)<.5?B:vec3(0,0,-1))*gN.y+N*gN.z); normal=normalize((viewMatrix*vec4(nw,0.)).xyz); }`,
    fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,1.);' });
  G.groundMat = mat; let o = o0;
  for (const c of H) { const n = c.nv, i16 = new Int16Array(buf.slice(o, o + n * 16)), i8 = new Int8Array(i16.buffer), u8 = new Uint8Array(i16.buffer); o += n * 16; const ix = new Uint32Array(buf.slice(o, o + c.ni * 4)); o += c.ni * 4;
    const P = new Int16Array(n * 4), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), A = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const a = i * 4; P[a] = i16[i * 8]; P[a + 1] = i16[i * 8 + 1]; P[a + 2] = i16[i * 8 + 2]; for (let k = 0; k < 4; k++) C[a + k] = u8[i * 16 + 12 + k]; N[a] = i8[i * 16 + 8]; N[a + 1] = i8[i * 16 + 9]; N[a + 2] = i8[i * 16 + 10]; A[a] = u8[i * 16 + 11]; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 4)); g.setAttribute('normal', new T.BufferAttribute(N, 4, true)); g.setAttribute('aC', new T.BufferAttribute(C, 4)); g.setAttribute('aAng', new T.BufferAttribute(A, 4)); g.setIndex(new T.BufferAttribute(ix, 1));
    const m = chunkMesh(c.ox, c.oy, g, mat, sphere(P, 4)); m.receiveShadow = true; m.castShadow = false; scene.add(m); }
  // onderlaag die kieren vult en het landschap naar de horizon doortrekt
  const S = 160, R = 1200, g = new T.PlaneGeometry(2 * R, 2 * R, S, S).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Z = p.getZ(i); let m = 1e9; for (let a = -18; a <= 18; a += 4) for (let b = -18; b <= 18; b += 4) m = Math.min(m, terrain(T.MathUtils.clamp(X + a, -1199, 1199), T.MathUtils.clamp(Z + b, -1199, 1199))); p.setY(i, m - .5); }
  const um = patch(new T.MeshStandardMaterial({ roughness: 1 }), { key: 'under', envK: '.2', uniforms: { uOrtho: U.uOrtho }, fHead: 'uniform sampler2D uOrtho;', fColor: 'vec2 ou=(vW.xz+1200.)/2400.; vec3 oc=max(abs(vW.x),abs(vW.z))<1199.?texture2D(uOrtho,ou).rgb:vec3(.075,.092,.045)*(.7+.6*fbm(vW.xz*.012)); oc=mix(vec3(dot(oc,vec3(.2,.7,.1))),oc,.55); diffuseColor.rgb=oc*.6;' });
  const under = new T.Mesh(g, um); under.receiveShadow = true; scene.add(under); const far = new T.Mesh(new T.RingGeometry(1150, 6000, 64, 1).rotateX(-Math.PI / 2), um); far.position.y = -.9; scene.add(far);
}

// ================= WATER
async function water(scene) {
  const b = await bin('water'), d = new DataView(b), nv = d.getUint32(0, true), ni = d.getUint32(4, true), p = new Float32Array(b, 8, nv * 3), ix = new Uint32Array(b.slice(8 + nv * 12)); const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) { P[i * 3] = p[i * 3]; P[i * 3 + 1] = p[i * 3 + 2]; P[i * 3 + 2] = -p[i * 3 + 1]; N[i * 3 + 1] = 1; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setIndex(new T.BufferAttribute(ix, 1));
  const m = patch(new T.MeshPhysicalMaterial({ color: 0x1c2a20, roughness: .09, metalness: 0, ior: 1.33, envMapIntensity: .85 }), { key: 'water', snow: '0.', envK: '.62', refl: '1.', fHead: /* glsl */`vec2 wg(vec2 p,float s){float e=.06;float a=fbm(p),b=fbm(p+vec2(e,0)),c=fbm(p+vec2(0,e));return vec2(a-b,a-c)/e*s;}`,
    fColor: 'float mud=fbm(vW.xz*.03); diffuseColor.rgb=mix(vec3(.012,.022,.014),vec3(.030,.036,.020),mud);',
    fNormal: /* glsl */`{ float d=length(vW-cameraPosition); float t=uTime; vec2 p=vW.xz; vec2 q=wg(p*.55+vec2(t*.16,t*.07),.040)*mix(1.,.25,smoothstep(40.,260.,d))+wg(p*1.7+vec2(-t*.24,t*.29),.028)*smoothstep(90.,15.,d)+wg(p*5.+vec2(t*.5,-t*.4),.014)*smoothstep(35.,6.,d); q*=mix(.35,1.3,uWind); 
 if(uWet>.6){vec2 rp=p*2.2,ic=floor(rp),fc=fract(rp)-.5;float ph=fract(uTime*1.1+h21(ic));float dd=length(fc);q+=normalize(fc+1e-4)*sin(dd*46.-ph*20.)*.13*smoothstep(ph*.5+.04,ph*.5,dd)*(1.-ph);} normal=normalize((viewMatrix*vec4(normalize(vec3(q.x,1.,q.y)),0.)).xyz); }`,
    fEmis: 'totalEmissiveRadiance+=lampLight(vW,.05);' });
  const w = new T.Mesh(g, m); w.receiveShadow = true; scene.add(w); G.water = w;
}

// ================= PANDEN
async function buildings(scene, uni) {
  const [buf, r0, r1] = await Promise.all([bin('buildings'), texture('data/roofs0.jpg', { clamp: true, max: G.mobile ? 2048 : 4096 }), texture('data/roofs1.jpg', { clamp: true, max: G.mobile ? 2048 : 4096 })]); const [H, o0] = split(buf);
  const mat = patch(new T.MeshStandardMaterial({ roughness: 1, metalness: 0, side: T.DoubleSide }), { key: 'bld', envK: '(gR<.12?1.:.45)', refl: 'max(gGl,smoothstep(.5,.2,gR)*.8)', uniforms: { ...uni, uR0: { value: r0 }, uR1: { value: r1 } },
    vHead: 'attribute vec4 aU; attribute vec4 aS; attribute vec2 aT; attribute float aK; attribute float aY; varying vec4 vU; varying vec2 vT; flat out vec4 vS; flat out float vK; flat out float vY; varying vec3 vGN;', vNormal: 'vGN=normalize(mat3(modelMatrix)*normal);', vBegin: 'vU=aU;vS=aS;vT=aT/100.;vK=aK;vY=aY;',
    fHead: `varying vec4 vU; varying vec2 vT; flat in vec4 vS; flat in float vK; flat in float vY; varying vec3 vGN; uniform sampler2D uR0,uR1; ${TB} vec3 gEm; vec3 gNw; float gMet,gGl,gSh; ${FACADE}`,
    fMat: 'if(gGl>.01){ material.specularColor=mix(material.specularColor,vec3(.17),gGl); material.specularColorBlended=mix(material.specularColor,diffuseColor.rgb,metalnessFactor); }', fAo: 'reflectedLight.directDiffuse*=gSh; reflectedLight.directSpecular*=gSh;', fColor: 'gEm=vec3(0.);gMet=0.;gGl=0.;gSh=1.; if(vK<.5) facade(diffuseColor.rgb); else roof(diffuseColor.rgb);', fRough: 'roughnessFactor=gR;', fNormal: 'normal=normalize((viewMatrix*vec4(gNw,0.)).xyz);',
    fEmis: 'metalnessFactor=gMet; totalEmissiveRadiance+=gEm; if(vK<.5) totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW+gNw*2.5,smoothstep(8.,1.,vU.y/100.-1.)*.55);' });
  G.bldMat = mat; let o = o0; const S = H.stride; G.glow = [];
  for (const c of H.chunks) { const n = c.nv, raw = buf.slice(o, o + n * S); o += n * S; const ix = new Uint32Array(buf.slice(o, o + c.ni * 4)); o += c.ni * 4; const i16 = new Int16Array(raw), u16 = new Uint16Array(raw), i8 = new Int8Array(raw), u8 = new Uint8Array(raw), s2 = S / 2;
    const P = new Int16Array(n * 4), N = new Int8Array(n * 4), Q = new Uint16Array(n * 4), St = new Uint8Array(n * 4), Tt = new Int16Array(n * 2), K = new Uint8Array(n * 4), Yr = new Uint16Array(n * 2);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) { if (k < 3) { P[i * 4 + k] = i16[i * s2 + k]; N[i * 4 + k] = i8[i * S + 8 + k]; } Q[i * 4 + k] = u16[i * s2 + 6 + k]; St[i * 4 + k] = u8[i * S + 20 + k]; } Yr[i * 2] = i16[i * s2 + 3]; K[i * 4] = i8[i * S + 11]; Tt[i * 2] = i16[i * s2 + 12]; Tt[i * 2 + 1] = i16[i * s2 + 13]; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 4)); g.setAttribute('normal', new T.BufferAttribute(N, 4, true)); g.setAttribute('aU', new T.BufferAttribute(Q, 4)); g.setAttribute('aS', new T.BufferAttribute(St, 4)); g.setAttribute('aT', new T.BufferAttribute(Tt, 2)); g.setAttribute('aK', new T.BufferAttribute(K, 4)); g.setAttribute('aY', new T.BufferAttribute(Yr, 2)); g.setIndex(new T.BufferAttribute(ix, 1));
    for (let t = 0; t < ix.length; t += 3) { const v = [ix[t], ix[t + 1], ix[t + 2]].filter(i => K[i * 4] === 0 && Q[i * 4 + 1] < 260); if (v.length !== 2) continue; const [i, j] = v, s = St[i * 4]; if (s !== 7 && s !== 10 && s !== 6 && s !== 5) continue; const x0 = P[i * 4] / 100 + c.ox, y0 = P[i * 4 + 1] / 100 + c.oy, x1 = P[j * 4] / 100 + c.ox, y1 = P[j * 4 + 1] / 100 + c.oy, L = Math.hypot(x1 - x0, y1 - y0); if (L < 2 || Math.abs(Q[i * 4] - Q[j * 4]) < 150) continue; for (let d = 2; d < L; d += 4) G.glow.push([x0 + (x1 - x0) * d / L + N[i * 4] / 127 * 1.5, y0 + (y1 - y0) * d / L + N[i * 4 + 1] / 127 * 1.5, s === 7 ? .5 : s === 10 ? .42 : .2]); }
    collect(c, P, N, Q, St, K, Yr, ix); const m = chunkMesh(c.ox, c.oy, g, mat, sphere(P, 4)); m.castShadow = m.receiveShadow = true; scene.add(m); }
}
// Gevels: baksteen/beton/plaat met echte maten; ramen met negge, kozijn, spiegelend glas en een kamer erachter (interior mapping).
const FACADE = /* glsl */`
struct Sty{float fh,sp,ww,wh,sill,wall,frame;}; 
Sty sty(int s){
 if(s==0)return Sty(3.1,2.1,1.0,1.75,.75,9.,.95); if(s==1)return Sty(2.75,2.75,2.05,1.32,.90,9.,.90); if(s==2)return Sty(2.8,2.3,1.25,1.5,.85,9.,.92); if(s==3)return Sty(3.,2.2,1.25,2.2,.35,9.,.10);
 if(s==4)return Sty(2.8,3.4,2.7,1.55,.85,8.,.85); if(s==5)return Sty(3.,3.0,1.9,2.35,.25,9.,.12); if(s==6)return Sty(3.5,1.8,1.62,1.95,.95,8.,.30); if(s==7)return Sty(4.,3.6,3.2,2.9,.35,9.,.12);
 if(s==8)return Sty(4.5,6.,2.4,1.1,2.4,10.,.2); if(s==9)return Sty(2.6,3.,.0,.0,1.,11.,.9); if(s==10)return Sty(4.,1.5,1.44,3.55,.2,8.,.35); if(s==11)return Sty(3.7,2.4,2.2,1.9,.95,8.,.8); if(s==12)return Sty(9.,4.2,1.5,5.5,2.,9.,.6); return Sty(3.5,3.,1.6,1.6,1.,9.,.3);}
vec3 brickCol(float h,float y,int s){ // Nieuwegeinse baksteen: jaren 70/80 bruin en rood, daarna geler
 vec3 a=vec3(.205,.105,.070),b=vec3(.265,.125,.080),c=vec3(.150,.090,.068),d=vec3(.330,.245,.155),e=vec3(.115,.085,.075),f=vec3(.40,.34,.26);
 if(s==0)return h<.6?mix(b,vec3(.24,.095,.06),h):c; if(y>2005.)return h<.35?e:h<.55?f:h<.8?vec3(.22,.13,.095):d; if(y>1988.)return h<.4?d:h<.7?b:a; return h<.30?a:h<.52?b:h<.74?c:h<.9?d:e;}
vec3 room(vec3 rd,vec2 p,vec2 sz,float id,out float lit){ // kijk een kamer in
 float dp=3.2+2.*h11(id*3.1); vec3 ro=vec3(p,0.); vec3 bx=vec3(sz,dp); vec3 inv=1./(rd+vec3(1e-5)); vec3 t2=max((bx-ro)*inv,(vec3(0.)-ro)*inv); float t=min(min(t2.x,t2.y),t2.z); vec3 h=ro+rd*t;
 vec3 wc=mix(vec3(.62,.58,.52),mix(vec3(.5,.42,.34),vec3(.55,.6,.6),h11(id*7.7)),h11(id*5.3)); vec3 c; if(t==t2.y)c=rd.y<0.?vec3(.28,.20,.13)*(.8+.4*step(.5,fract(h.x*4.))):vec3(.75); else if(t==t2.z){c=wc; vec2 q=h.xy/sz; float pic=step(abs(q.x-.35-.3*h11(id)),.13)*step(abs(q.y-.62),.11); c=mix(c,vec3(.15,.2,.25)*h11(id*9.)*2.,pic); float sofa=step(q.y,.30)*step(abs(q.x-.5),.34); c=mix(c,vec3(h11(id*2.1),h11(id*2.7),h11(id*3.3))*.3+.05,sofa);} else {c=wc*.8;}
 float fall=1.-.55*h.z/dp; lit=step(.58,h11(id*11.3)); return c*fall;}
void facade(inout vec3 col){
 vec3 N=normalize(vGN); vec3 V=normalize(cameraPosition-vW); if(dot(N,V)<0.)N=-N; vec3 Up=vec3(0,1,0),Tg=normalize(cross(Up,N)); 
 float u=vU.x/100.,v=vU.y/100.-1.,W=vU.z/100.,H=vU.w/100.; int s=int(vS.x+.5); float fl=vS.y,sd=vS.z,bk=vS.w; float side=mod(fl,4.); bool top=mod(floor(fl/8.),2.)>.5,gable=mod(floor(fl/16.),2.)>.5;
 Sty S=sty(s); float hb=h11(bk*1.37+.3),hs=h11(sd*2.31+.7); float dist=length(vW-uCam)+uIso*55.; float px=max(fwidth(u),fwidth(v))+1e-4;
 vec3 rd=-vec3(dot(V,Tg),dot(V,Up),-dot(V,N)); rd.z=max(rd.z,.02); // z = naar binnen
 // --- wandmateriaal
 float wl=S.wall; vec3 wc=brickCol(hb,vY,s); vec2 wuv; vec2 bs=vec2(1.76,.96);
 if(s==4){ wl=(fract(v/S.fh)<.13)?8.:(hb<.55?9.:8.); wc=wl<8.5?vec3(.42,.40,.36):brickCol(h11(bk*3.),1975.,1); }
 if(s==5){ if(hb<.35){wl=8.;wc=vec3(.60,.58,.54);} } if(s==6){ if(hb<.45){wl=9.;} else wc=hb<.75?vec3(.36,.35,.33):vec3(.17,.17,.18); } if(s==7){ if(hb<.6)wc=vec3(.42,.33,.24); }
 if(s==8){ wc=hb<.4?vec3(.42,.43,.44):hb<.7?vec3(.12,.15,.19):vec3(.50,.49,.45); if(v<1.1){wl=9.;wc=brickCol(.8,1980.,1);} } if(s==9){ if(hs<.45){wl=9.;wc=brickCol(hb,1978.,1);} else wc=mix(vec3(.13,.09,.06),vec3(.26,.20,.14),h11(sd*5.)); }
 if(s==10)wc=vec3(.10,.12,.14); if(s==11)wc=hb<.5?vec3(.56,.55,.52):vec3(.40,.38,.35);
 if(top&&H<3.4&&(s<=3)){ wl=11.; wc=hs<.6?vec3(.58,.57,.54):vec3(.16,.15,.14); }
 float sc=wl>8.5&&wl<9.5?1.:0.; wuv=sc>.5?vec2(u,v)/bs:wl>10.5?vec2(u,v)/1.2:wl>9.5?vec2(u,v)/1.:vec2(u,v)/2.4; vec3 a,n; float r; lay(wl,vec2(wuv.x,-wuv.y),a,n,r); n.xy*=smoothstep(70.,8.,dist)*.85;
 col=a/.23*wc*(sc>.5?.92:.9); gR=r;
 if(sc>.5){ vec2 bq=vec2(u/.22,v/.0625); bq.x+=.5*mod(floor(bq.y),2.); float near=smoothstep(26.,7.,dist); vec2 bi=floor(bq),bf=fract(bq); float bh=h21(bi+hb*37.); col*=mix(1.,.80+.42*bh,.75); col=mix(col,col*vec3(1.12,.92,.80),step(.86,h21(bi+3.))*.6); if(bh>.965)col*=.55; vec2 e=min(bf,1.-bf)*vec2(.22,.0625); float mo=smoothstep(.0045,.0085,min(e.x,e.y)); col=mix(col,mix(col,vec3(.36,.34,.30)*(.7+.5*bh)*(s==0?.62:1.),.42),(1.-mo)*near); vec2 bn=vec2(bf.x<.5?-1.:1.,bf.y<.5?-1.:1.)*(1.-smoothstep(.006,.014,min(e.x,e.y)))*vec2(step(e.x,e.y),step(e.y,e.x)); n.xy=n.xy*.8+bn*.30*near; gR=mix(gR,.93,(1.-mo)*near); } gMet=wl>9.5&&wl<10.5?.35:0.;
 if(wl<8.5&&s!=10){ vec2 pn=vec2(fract(u/3.6),fract(v/S.fh)); float j=min(min(pn.x,1.-pn.x)*3.6,min(pn.y,1.-pn.y)*S.fh); col*=mix(.55,1.,smoothstep(.008,.02+px,j)); }
 // vervuiling: druip en opspattend vuil
 col*=.84+.26*fbm(vec2(u*.7+sd,v*.22)); col*=mix(.72,1.,smoothstep(-.1,.9,v+.25*vn(vec2(u*2.,1.)))); if(sc>.5&&vY<1995.){float gr=smoothstep(1.4,0.,v)*fbm(vec2(u*1.3,v*2.)+sd); col=mix(col,vec3(.05,.06,.035),gr*.35);}
 vec3 nt=n;
 // --- raamindeling
 float Hw=H; float nF=max(1.,floor((Hw+.45)/S.fh)); float fi=floor(v/S.fh); float vf=v-fi*S.fh; float marg=W<S.sp*1.4?0.1:.35; float n0=floor((W-2.*marg)/S.sp+.35); float nc=max(1.,n0); float cw=(W-2.*marg)/nc; float ci=floor((u-marg)/cw); float x=u-marg-ci*cw;
 float ww=min(S.ww,cw-.28),wh=S.wh,sl=S.sill; if(s==6||s==10||s==11){ww=cw-(s==11?.12:.08);} bool win=side>.5&&W>1.35&&v>0.&&v<nF*S.fh&&ci>=0.&&ci<nc&&S.ww>.1; if(top){win=W>1.5&&H>1.1&&H<9.; if(H<3.4){sl=.35+max(0.,v-vf);nF=1.;fi=0.;vf=v; float b0=vU.w; }}
 float cid=ci+fi*17.+sd*131.; float hc=h11(cid*.731);
 if(s==1){ if(side>1.5&&fi<.5){wh=2.05;sl=.12;} if(mod(ci+floor(hb*2.),2.)>.5&&fi>.5&&hb>.35){ww*=.55;} if(fi<.5&&side<1.5){ww=min(2.4,cw-.3);wh=1.5;sl=.72;} }
 if(gable&&s<=3){ win=win&&nc>=1.&&ci==floor(nc*.5)&&hs>.45; ww=.75; wh=1.; sl=1.05; }
 if(s==7&&fi>.5){ win=win&&hb<.45; ww=min(1.7,cw-.5); wh=1.6; sl=1.2; } if(s==8){ win=win&&hc>.35&&side<2.5; }
 if(s==9)win=false;
 bool door=false; float dw=.98; if(!top&&fi<.5&&side>.5&&side<1.5&&s<=3&&W>3.2&&!gable){ float dx=hs<.5?.55:W-.55-dw; if(u>dx-.12&&u<dx+dw+.12){win=false; if(u>dx&&u<dx+dw&&v<2.28&&v>.04)door=true; else if(v<2.36){col=vec3(.62,.61,.58);gR=.45;nt=vec3(0,0,1);} } else if(u>dx-.35&&u<dx+dw+.35&&v>2.42&&v<2.56){col=vec3(.5);} 
   else { float a0=hs<.5?dx+dw+.3:marg, a1=hs<.5?W-marg:dx-.3; float w0=min(a1-a0,s==0?1.5:2.7); float c0=(a0+a1)*.5; x=u-c0; if(abs(x)<w0*.5&&w0>.7){ww=w0;cw=w0+.001;x+=cw*.5;win=true;}else win=false; } }
 if(s==9&&side<1.5&&side>.5&&W>2.3&&v<2.12&&v>.03&&u>.15&&u<W-.15){ // garagedeur
   float r0=fract(v/.42); vec3 gc=hs<.5?vec3(.55,.54,.51):h11(sd*4.)<.5?vec3(.08,.16,.10):vec3(.10,.13,.22); col=gc*(.9+.2*vn(vec2(u,v)*2.)); col*=smoothstep(0.,.05,r0)*.35+.65; nt=vec3(0.,(r0<.07?.5:0.),1.);gR=.42; }
 if(s==12){ float ax=abs(x-cw*.5)/(ww*.5); float topc=sl+wh-ww*.5; if(vf>topc&&length(vec2((x-cw*.5),vf-topc))>ww*.5)win=false; }
 float x0=(cw-ww)*.5; vec2 q=vec2(x-x0,vf-sl); // positie in raamopening
 if(door){ float dx=hs<.5?.55:W-.55-dw; vec2 d=vec2(u-dx,v)/vec2(dw,2.28); vec3 dc=h11(bk*7.)<.3?vec3(.05,.12,.07):h11(bk*7.)<.55?vec3(.16,.025,.02):h11(bk*7.)<.8?vec3(.045,.06,.12):vec3(.45,.44,.41); if(s==3)dc=vec3(.045); col=dc; gR=.35; nt=vec3(0,0,1); if(d.y>.62&&d.y<.9&&abs(d.x-.5)<.28){col=vec3(.02,.025,.03);gR=.05; gEm+=vec3(1.,.75,.45)*uNight*.35*step(.5,hs);} if(abs(d.y-.45)<.012&&abs(d.x-.5)<.13){col=vec3(.5);gMet=.9;gR=.3;} if(d.x>.86&&d.x<.93&&abs(d.y-.47)<.03){col=vec3(.6);gMet=1.;gR=.25;} }
 else if(win){ float ax=px*.8; float inx=smoothstep(-ax,ax,min(q.x,ww-q.x)),iny=smoothstep(-ax,ax,min(q.y,wh-q.y)); float m=inx*iny;
  if(m>.01){ float rv=(s==10||s==6||s==7)?.05:.11; vec2 g=q+rd.xy/rd.z*rv; vec3 fc=vec3(S.frame*.62); if(s==1&&hb<.42)fc=vec3(.16,.09,.055); if(s==2&&hb>.6)fc=vec3(.05,.10,.075); vec3 wcCol; float wr=.4; vec3 wn=vec3(0,0,1);
   vec3 sl=vec3(dot(uSun,Tg),dot(uSun,Up),dot(uSun,N)); if(sl.z>.02){ vec2 so=sl.xy/sl.z*rv; float sw=.012+px; float sx=so.x>0.?smoothstep(-sw,sw,ww-g.x-so.x):smoothstep(-sw,sw,g.x+so.x),sy=smoothstep(-sw,sw,wh-g.y-so.y); gSh=mix(1.,sx*sy,m); }
   bool rev=g.x<0.||g.y<0.||g.x>ww||g.y>wh; 
   if(rev){ gSh=1.; wcCol=(g.y<0.)?vec3(.33,.32,.30):col*.62; wr=.8; if(g.y>wh)wcCol*=.40; wn=g.y<0.?vec3(0.,.9,.45):g.x<0.?vec3(.9,0.,.45):g.x>ww?vec3(-.9,0.,.45):vec3(0.,-.9,.45); }
   else { float fw=s==10?.035:.075; float mu=1e3; float mm=.5*ww; if(s==0){mu=min(abs(g.x-mm)-.0,abs(g.y-wh*.66));mu=mu<.03?0.:1e3;} else if(s==7||s==6||s==10||s==11){mu=1e3;} else if(ww>1.7){ float mx=hc<.5?ww*.3:ww*.7; mu=abs(g.x-mx)<.045?0.:1e3; } else if(ww>1.05&&hc>.5){mu=abs(g.x-mm)<.04?0.:1e3;}
    float ed=min(min(g.x,ww-g.x),min(g.y,wh-g.y)); float fr=1.-smoothstep(fw-ax,fw+ax,min(ed,mu)); float dg=min(ed,mu)-fw; float rub=smoothstep(.011+ax,.004,dg)*step(0.,dg)*(1.-smoothstep(.004,.02,px)); vec2 bv=vec2(0.); if(fr>.5&&ed>fw-.022&&px<.02){ bv=ed==g.x?vec2(1.,0.):ed==ww-g.x?vec2(-1.,0.):ed==g.y?vec2(0.,1.):vec2(0.,-1.); }
    float lit; vec2 rs=vec2(max(cw,2.6),2.6); vec3 rm=room(rd,vec2(g.x+(rs.x-ww)*.5,min(g.y+sl,2.5)),rs,cid+.5,lit); 
    float cur=h11(cid*1.9); vec3 day=(uAmb*.55+uSunCol*.05)*.32; float drap=0.; if(s<=5&&s!=0||s==0){ float cwid=cur<.35?.16:cur<.55?.32:.0; drap=(step(g.x/ww,cwid)+step(1.-cwid,g.x/ww)); drap=min(drap,1.); if(cur>.86)drap=step(.45,g.y/wh); }
    vec3 cc=mix(vec3(.62,.60,.55),mix(vec3(.10+.42*h11(cid*3.)),vec3(h11(cid*3.),h11(cid*5.)*.85,h11(cid*6.)*.75)*.45+.08,.38),step(.6,h11(cid*8.)))*(.72+.28*sin(g.x*62.)); rm=mix(rm,cc,drap); 
    float on=lit*smoothstep(.25,.7,uNight+h11(cid*4.4)*.35-.12); if(s==7&&fi<.5){on=max(on,max(.10,smoothstep(.01,.30,uNight))*.9);rm=mix(rm,rm*1.6,.6);} if(s==11||s==6)on*=.8; vec3 lc=mix(vec3(1.,.70,.40),vec3(1.,.90,.74),h11(cid*6.1));
    vec3 ins=rm*day+rm*lc*on*(drap>.5?.55:1.15); wcCol=vec3(.006,.008,.009); wr=.035+.02*hc; float pane=floor(cid)+step(ww*.5,g.x)*.37; wn=normalize(vec3((h11(pane*3.7)-.5)*.022+(vn(g*1.3+cid)-.5)*.020+(g.x/ww-.5)*.012,(h11(pane*5.1)-.5)*.018+(vn(g*1.3+cid+31.)-.5)*.020+(g.y/wh-.5)*.012,1.)); float lam=(s==6||s==11||s==5)&&h11(cid*2.3)<.55?step(wh*(1.-h11(cid*9.1)*.85),g.y):0.; if(lam>.5){ float lf=fract(g.y/.05); rm=mix(rm,vec3(.60,.59,.56)*(.45+.65*lf)*(1.-.5*smoothstep(.02,.0,abs(g.x-ww*.5))),.90); drap=1.; }
    if(s==10){ // Stadshuis: gezeefdrukt driehoekspatroon in blauw en grijs op het buitenglas
      vec2 tp=vec2(u,v)*mat2(1.,0.,-.577,1.155)/2.4; vec2 ti=floor(tp),tf=fract(tp); float up=step(1.,tf.x+tf.y); float th=h21(ti*1.7+up*13.); vec3 tc=th<.30?vec3(.20,.34,.46):th<.55?vec3(.42,.48,.52):th<.72?vec3(.08,.17,.27):vec3(0.); float te=th<.72?.62:0.; float edg=min(min(tf.x,tf.y),abs(tf.x+tf.y-1.)); te*=smoothstep(.02,.03,edg); wcCol=mix(wcCol,tc*.55,te); ins*=1.-te*.75; wr=mix(wr,.16,te); ins+=lc*0.; }
    float fre=.80*(1.-pow(1.-clamp(dot(N,V),0.,1.),4.)); gEm+=ins*(1.-fr)*(1.-rub)*m*fre; gGl=(1.-fr)*(1.-rub)*m; wcCol=mix(wcCol,fc*(.92+.12*vn(g*vec2(9.,2.))),fr); wcCol=mix(wcCol,vec3(.012),rub); wr=mix(wr,.42,max(fr,rub)); if(fr>.5&&dot(bv,bv)>.1)wn=normalize(vec3(bv*.8,1.)); if(fr>.5)gMet=0.;
    // slagschaduw van de negge
    float ao=smoothstep(0.,.16,wh-g.y)*smoothstep(0.,.08,min(g.x,ww-g.x)); wcCol*=mix(.45,1.,ao); }
   if(side>.5&&s<=5&&q.y<0.){} col=mix(col,wcCol,m); gR=mix(gR,wr,m); nt=normalize(mix(nt,wn,m)); gMet*=1.-m; }
  // lekstrepen onder de hoeken van de dorpel
  if(q.y<-.08&&q.y>-1.25&&s!=10&&s!=6&&s!=11){ float ex=min(abs(q.x+.02),abs(q.x-ww-.02)); float st=smoothstep(.13,.0,ex)*(.5+.7*vn(vec2(u*34.,v*1.3)))*smoothstep(-1.25,-.12,q.y); col*=1.-.42*st*step(.25,hc); }
  // raamdorpel
  if(q.y<0.&&q.y>-.075&&q.x>-.06&&q.x<ww+.06&&s!=10&&s!=6){ col=(s==0||s==2)?vec3(.34,.33,.31):vec3(.20,.11,.08); gR=.6; nt=vec3(0,.35,1); } if(q.y<-.075&&q.y>-.16&&q.x>-.04&&q.x<ww+.04)col*=.62;
  if(s==0||s==2){ if(q.y>wh&&q.y<wh+.21&&q.x>-.1&&q.x<ww+.1){ float rk=fract(q.x/.062); col*=.8+.35*step(.14,rk);} } }
 // --- extra's per stijl
 if(s==4&&side<1.5&&side>.5&&v<nF*S.fh&&fi>.5){ // galerij/balkon: hekwerk en schaduw van de plaat
   if(vf<1.05&&vf>.06){ float bar=step(.45,fract(u/.11)); vec3 pc=hb<.33?vec3(.10,.20,.30):hb<.66?vec3(.42,.40,.36):vec3(.30,.12,.07); if(hb<.5){col=mix(col,pc,.9);gR=.5;gEm*=.1;} else if(bar>.5||vf>.98){col=vec3(.22);gR=.4;gEm*=.2;} } if(vf>S.fh-.42)col*=.42; }
 if(s==5&&side<1.5&&fi>.5&&v<nF*S.fh&&mod(ci,2.)<.5){ if(vf<1.05&&vf>.05){ float bar=step(.5,fract(u/.1)); if(bar>.5||vf>1.){col=vec3(.03);gR=.35;gEm*=.25;} } if(vf<.05)col=vec3(.4); }
 if(s==7&&v>3.25&&v<3.95&&side>.5&&W>3.){ vec3 sg=mix(vec3(.10,.105,.11),vec3(.30,.29,.27),h11(sd*3.)); col=sg; gR=.35; nt=vec3(0,0,1); gEm+=sg*uNight*.12; }
 if(s!=9&&v>H-.16&&v<H+.02&&!gable&&W>1.&&!top){ col=s<=3?vec3(.52,.51,.48):vec3(.20,.20,.21); gR=.5; nt=vec3(0,0,1);} // goot / daktrim
 col*=mix(.80,1.,smoothstep(0.,.55,H-v)); // schaduwrand onder overstek
 if(s<=3&&abs(u-.07)<.045&&!top&&side<2.5&&v>0.){col=vec3(.30);gR=.45;nt=normalize(vec3((u-.07)*16.,0,1));} // regenpijp
 gR=mix(gR,gR*.72,uWet*.5); col*=mix(1.,.80,uWet); gNw=normalize(Tg*nt.x+Up*nt.y+N*max(nt.z,.2)); }
void roof(inout vec3 col){ vec2 uv=vU.xy/65535.; vec3 p=vU.z<.5?texture2D(uR0,uv,3.6).rgb:texture2D(uR1,uv,3.6).rgb; float hb=h11(vS.w*1.37+.3); vec3 N=normalize(vGN); if(N.y<0.)N=-N; float dist=length(vW-uCam)+uIso*55.; vec3 a,n; float r; col=p*.78; int s=int(vS.x+.5);
 if(vK>1.5){ vec2 h=normalize(vec2(N.x,N.z)+1e-5); vec3 Tg=vec3(-h.y,0.,h.x),D=normalize(cross(N,Tg)); if(D.y>0.)D=-D; vec2 q=vec2(dot(vW,Tg),dot(vW,D)); lay(12.,q/vec2(1.2,1.36),a,n,r); float pan=smoothstep(140.,20.,dist); float wm=p.r/max(p.b,.01); vec3 tc=wm>1.32?vec3(.29,.105,.055):wm>1.12?vec3(.17,.085,.06):vec3(.062,.064,.070); tc=mix(tc,p*.7,.30); float ti=h21(floor(q/vec2(.30,.34))); col=tc*(lum(a)/.21)*(.84+.32*ti*pan); float moss=smoothstep(.55,.80,fbm(vW.xz*.6+vS.w))*smoothstep(.3,-.9,N.z*1.); col=mix(col,vec3(.075,.095,.035)*(.6+lum(a)*2.),moss*.55); n.xy*=pan; gR=r; gNw=normalize(Tg*n.x-D*n.y+N*n.z); }
 else { float gl=lum(p); if(hb<.30&&gl>.10){ lay(6.,vW.xz/1.6,a,n,r); col=a*mix(vec3(1.),p/max(gl,.02),.3)*.62; } else if(hb>.93||(p.g>max(p.r,p.b)*1.06)){ lay(7.,vW.xz/2.2,a,n,r); col=mix(a*vec3(.9,.95,.45),vec3(.24,.075,.045)*(a.g*5.),smoothstep(.45,.62,fbm(vW.xz*.4+hb*9.))); } else { lay(13.,vW.xz/2.,a,n,r); col=mix(vec3(.045),vec3(.20,.195,.185),smoothstep(.12,.50,gl))*(lum(a)/.2); vec2 b0=vW.xz*mat2(.8,.6,-.6,.8); float sm=min(abs(fract(b0.x)-.5),.5); col*=1.-.35*smoothstep(.03,.0,abs(fract(b0.x)-.5)); col*=.92+.16*h21(vec2(floor(b0.x+.5),floor(b0.y/6.))); } float pud=smoothstep(.62,.74,fbm(vW.xz*.16+hb*20.)); col*=1.-.32*pud; r=mix(r,.25,pud*uWet); n.xy*=.8; gNw=normalize(vec3(n.x,1.,-n.y)*vec3(1,1.,1)); }
 col*=mix(1.,.68,uWet); gR=mix(gR,gR*.5,uWet); }
`;
