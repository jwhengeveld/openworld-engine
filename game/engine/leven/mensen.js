// Mensen: gescande figuren met opgenomen bewegingen (Microsoft Rocketbox, MIT). Elke persoon wordt per beeld geposeerd: overvloeiende bewegingen, handen aan het stuur, voeten op de trappers, kijken en praten.
// Procedurele voet-IK, bekken-vering en romp-inertie geïnspireerd door PabloMesquida/three-procedural-locomotion (MIT).
import * as T from 'three'; import { G, bin, image, patch, losPak, clamp, lerp, angDiff, ground, Veel, eigenTex, eigenWaarde, variant, verweef } from '../kern/core.js'; import { contact } from '../beeld/contact.js'; import { unpack, cv, dt as dtex } from '../bouw/modellen.js'; import { inSpiegel } from '../beeld/spiegel.js';
const NB = 28, PA = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 9, 9, 11, 3, 13, 14, 15, 16, 16, 18, 0, 20, 21, 22, 0, 24, 25, 26], MAX = 384, PI = Math.PI;
export const BOT = { bekken: 0, rug: 3, nek: 4, hoofd: 5, L: 9, R: 16, voetL: 22, voetR: 26 };
// ---- wie er rondloopt: s = seizoen (z alleen zomer, w niet in de zomer), rol, g = kans
const FIG = { fa01: { s: 'z', g: 3 }, fa02: { g: 2 }, fa03: { s: 'z', g: 2 }, fa04: { g: 3 }, fa05: { g: 2 }, fa06: { g: 3 }, fa07: { s: 'w', g: 3 }, fa08: { s: 'z', g: 3 }, fa09: { g: 3 }, fa12: { s: 'z', g: 2 }, fa13: { s: 'z', g: 3 }, fa14: { g: 3 }, fa15: { g: 2 }, fa17: { s: 'z', g: 3 }, ma01: { s: 'z', g: 3 }, ma02: { g: 3 }, ma03: { g: 3 }, ma04: { g: 2 }, ma05: { g: 1.5 }, ma06: { g: 1.2 }, ma07: { g: 3 }, ma08: { g: 2 }, ma09: { s: 'z', g: 3 }, ma10: { g: 2 }, ma12: { g: 3 }, ma13: { g: 3 }, ma14: { g: 2 }, ma16: { s: 'z', g: 2 }, ma17: { g: 3 }, ma18: { g: 2 }, mhout: { s: 'w', g: 2 }, mpet: { g: 2 }, fb01: { g: .8 }, fb02: { g: 1.2 }, fb03: { g: .8 }, mb02: { g: .8 }, mb04: { g: .7 }, mb07: { g: 1 },
  mk01: { rol: 'kind' }, mk02: { rol: 'kind', s: 'z' }, fk01: { rol: 'kind' }, fk02: { rol: 'kind' }, mbouw: { rol: 'bouw' }, fbouw: { rol: 'bouw' }, mb06: { rol: 'chauffeur' }, mboa: { rol: 'boa' }, fboa: { rol: 'boa' }, farts: { rol: 'arts' }, mbrand: { rol: 'brandweer' }, mloop: { rol: 'loper' }, fsport: { rol: 'loper' }, mvoet: { rol: 'voetbal' }, mtuin: { rol: 'tuin' } };
export const EERST = ['ma06', 'fa09', 'ma12', 'fa14', 'ma02', 'fa04', 'ma17', 'fa06', 'mb06', 'fk01', 'mk01', 'mbouw', 'mboa', 'fboa', 'mbrand', 'farts', 'ma13', 'fb02', 'fa13', 'ma07'], AV = {}; let CL, CQ, CY, scene, pal, palT, KM = 900, frame = 0, seizoen = () => 'zomer';
const LET = 'mv', keuze = a => a[Math.random() * a.length | 0];
const VS = `uniform sampler2D tB; attribute vec4 aB,aW,aK,iR,iT; vec3 kl(float p){ vec3 c=vec3(floor(p/65536.),mod(floor(p/256.),256.),mod(p,256.))/255.; return c*c; } vec4 rij(float b,int r,int k){ return texelFetch(tB,ivec2(int(b+.5)*3+k,r),0); } vec4 huid(vec4 b,vec4 w,int r,int k){ return rij(b.x,r,k)*w.x+rij(b.y,r,k)*w.y+rij(b.z,r,k)*w.z+rij(b.w,r,k)*w.w; }`;
let mensM = null; /** alle figuren delen een shader; alleen de platen verschillen */
function stof(h, C, N) { mensM ||= patch(new T.MeshStandardMaterial({ roughness: .8, side: T.DoubleSide }), { key: 'mens', cut: false, snow: '0.', uniforms: { tC: eigenTex('tC'), tN: eigenTex('tN'), tB: { value: palT }, uLum: eigenWaarde('uLum', new T.Vector4(.1, .1, 0, 0), 'vec4') }, vHead: VS + 'varying vec2 vT; flat out vec4 vT1,vT2; flat out float vKl,vZo; varying float vAo;',
    vNormal: 'int rb=int(iR.x+.5); vec4 s0=huid(aB,aW,rb,0),s1=huid(aB,aW,rb,1),s2=huid(aB,aW,rb,2); objectNormal=vec3(dot(s0.xyz,objectNormal),dot(s1.xyz,objectNormal),dot(s2.xyz,objectNormal));', vBegin: 'vT=uv; vT1=vec4(kl(iT.x),iT.y); vT2=vec4(kl(iT.z),iT.w); vKl=aK.x; vZo=iR.w; vAo=aK.w/255.; { vec3 gz=position; gz.y-=aK.z/255.*iR.y*.0105+aK.y/255.*iR.z*.013; gz.x-=aK.y/255.*iR.z*.004; vec4 p4=vec4(gz,1.); transformed=vec3(dot(s0,p4),dot(s1,p4),dot(s2,p4)); }',
    fHead: 'uniform sampler2D tC,tN; uniform vec4 uLum; varying vec2 vT; flat in vec4 vT1,vT2; flat in float vKl,vZo; varying float vAo; float gR,gHuid; vec2 gN;', fColor: `vec4 tc=texture2D(tC,vT),tn=texture2D(tN,vT); gN=(tn.xy*2.-1.)*1.05; gR=tn.z; gHuid=0.; vec3 k=tc.rgb;
 if(vKl>1.5&&vKl<2.5){ if(tc.a<.18+.42*rooster(gl_FragCoord.xy))discard; gR=.78; gN=vec2(0.); }
 else if(vKl<.5){ float z=tc.a,lu=dot(k,vec3(.2126,.7152,.0722)); vec4 t=z>.65?vT2:z>.22?vT1:vec4(0.); float m=z>.65?uLum.y:uLum.x; if(t.a>.01&&m>.004)k=mix(k,t.rgb*clamp(lu/m,.12,2.6),t.a); if(z<.05)gHuid=smoothstep(.02,.12,k.r-k.b)*.8; }
 else if(vKl<1.5){ gHuid=smoothstep(.015,.10,k.r-k.b)*step(.25,k.r+k.g); gR=mix(.62,.50,gHuid); }
 else { gR=.10; gN=vec2(0.); }
 if(vZo>.5){ float hv=vKl>1.5?0.:clamp(max(gHuid*1.6,vKl<.5&&tc.a<.05?.75:0.),0.,1.),lu=dot(k,vec3(.2126,.7152,.0722)),r1=vn(vT*34.+vZo*7.),r2=vn(vT*11.+vZo*3.); k=mix(k,lu*vec3(.74,.86,.60)*mix(.55,1.05,r1),hv); k*=mix(1.,mix(.35,1.,smoothstep(.30,.62,r2*.6+r1*.4)),.85); k=mix(k,vec3(.045,.012,.008),smoothstep(.66,.80,r2+.25*r1-.12)*.8); gHuid*=.15; gR=mix(gR,.85,.5); } diffuseColor.rgb=k;`, fRough: 'roughnessFactor=mix(gR,gR*.62,uWet*step(vKl,1.5));',
    fNormal: `if(dot(gN,gN)>.0002){ vec3 dp1=dFdx(vW),dp2=dFdy(vW),wn=normalize((vec4(normal,0.)*viewMatrix).xyz); vec2 d1=dFdx(vT),d2=dFdy(vT); vec3 q1=cross(dp2,wn),q0=cross(wn,dp1),tT=q1*d1.x+q0*d2.x,tB_=q1*d1.y+q0*d2.y; float dt=max(dot(tT,tT),dot(tB_,tB_)); if(dt>0.){ float sc=inversesqrt(dt)*(gl_FrontFacing?1.:-1.); wn=normalize(wn*sqrt(max(.05,1.-dot(gN,gN)))+(tT*gN.x+tB_*gN.y)*sc); normal=normalize((viewMatrix*vec4(wn,0.)).xyz); } }`, fEmis: 'totalEmissiveRadiance+=diffuseColor.rgb*lampLight(vW,.7)*vAo;',
    fMat: 'material.specularColor*=mix(1.,.8,gHuid);', fAo: `{ float ao=vAo; if(vKl>1.5&&vKl<2.5){ reflectedLight.indirectSpecular*=.10; reflectedLight.directSpecular*=.35; } reflectedLight.indirectDiffuse*=ao*mix(vec3(1.),vec3(1.22,.98,.90),gHuid*(1.-ao)); reflectedLight.indirectSpecular*=ao*ao; reflectedLight.directDiffuse*=mix(1.,ao,.45);
 vec3 hn=normalize((vec4(normal,0.)*viewMatrix).xyz); float hl=dot(hn,uSun),hw=clamp(hl*.55+.45,0.,1.); reflectedLight.indirectDiffuse+=gHuid*diffuseColor.rgb*vec3(.30,.075,.035)*uSunCol*.10*hw*(1.-clamp(hl,0.,1.))*ao; }` });
  return variant(mensM, { tC: C, tN: N, uLum: new T.Vector4(h.lum[0], h.lum[1], 0, 0) }); }
const pakKl = c => (Math.round(Math.sqrt(Math.min(1, c[0])) * 255) << 16) + (Math.round(Math.sqrt(Math.min(1, c[1])) * 255) << 8) + Math.round(Math.sqrt(Math.min(1, c[2])) * 255);
class Groep { constructor(g, m, cap, sp = true) { this.cap = cap; const im = this.im = new Veel(verweef(g, ['aB', 'aW', 'aK']), m, cap, { vorig: true, extra: { iR: 4, iT: 4 } }); if (sp) inSpiegel(im); scene.add(im); this.n = 0; }
  put(M, st) { const m = this.im, i = this.n++, E = m.E, j = i * 8; M.toArray(m.A, i * 16); if (st.vor && st.vf === frame - 1) m.P.set(st.vor, i * 16); else { st.vor ||= new Float32Array(16); M.toArray(m.P, i * 16); } M.toArray(st.vor, 0); st.vf = frame; E[j] = st.rij; E[j + 1] = st.oog; E[j + 2] = st.mond; E[j + 3] = st.zo || 0; E[j + 4] = st.t1 ? pakKl(st.t1) : 0; E[j + 5] = st.t1 ? st.t1[3] : 0; E[j + 6] = st.t2 ? pakKl(st.t2) : 0; E[j + 7] = st.t2 ? st.t2[3] : 0; }
  end() { this.im.klaar(this.n); } }
async function laadFig(n) { const buf = await bin('m_' + n), { h, m } = unpack(buf), lg = G.qn === 'laag', f = Math.min(1, (lg ? 640 : n === 'ma06' ? 1600 : 1200) / h.tex[1]), W = Math.round(h.tex[0] * f / 4) * 4, H = Math.round(h.tex[1] * f / 4) * 4, [c, nn, mm] = await Promise.all(['c', 'n', 'm'].map(k => image(`tex/m_${n}_${k}.webp`, G.q.simpel && (k === 'n' ? { resizeWidth: W / 2, resizeHeight: H / 2 } : { resizeWidth: W, resizeHeight: H })))); const C = cv(c, W, H), M = cv(mm, W, H), N = cv(nn, W / 2, H / 2); for (let i = 0; i < C.length; i += 4) C[i + 3] = M[i];
  const ma = stof(h, dtex(new Uint8Array(C.buffer), W, H, true, 8), dtex(new Uint8Array(N.buffer), W / 2, H / 2, false, 4)), HB = new Float32Array(NB * 3), BB = new Float32Array(NB * 4); h.H.forEach((q, i) => HB.set(q, i * 3)); h.B.forEach((q, i) => BB.set([-q[0], -q[1], -q[2], q[3]], i * 4));
  const el = b => Math.hypot(HB[b * 3] - HB[PA[b] * 3], HB[b * 3 + 1] - HB[PA[b] * 3 + 1], HB[b * 3 + 2] - HB[PA[b] * 3 + 2]); const hand = s => { const w = s ? 16 : 9, a = v(HB, w), b = v(HB, w + 2), t = v(HB, w + 1), f = nrm(sub(b, a)); let d2 = nrm(sub(t, a)); d2 = nrm(sub(d2, mul(f, dot(d2, f)))); return [f, d2, crs(f, d2)]; };
  AV[n] = { n, h, HB, BB, been: HB[1] / .895, l: [el(21), el(22), el(8), el(9)], hand: [hand(0), hand(1)], L: [new Groep(m[0], ma, lg ? 6 : 10), new Groep(m[1], ma, 20), new Groep(m[2], ma, 40, false)], mat: ma, g: h.vrouw ? 'f_' : 'm_' }; }
/** laadt bewegingen en de eerste figuren; de rest volgt tijdens het spelen */
export async function laadMensen(sc, szn, alles) { scene = sc; seizoen = szn; pal = new Float32Array(NB * 12 * MAX); palT = new T.DataTexture(pal, NB * 3, MAX, T.RGBAFormat, T.FloatType); palT.needsUpdate = true;
  const u = new Uint8Array(await bin('beweeg')), jl = new DataView(u.buffer).getUint32(0, true), J = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + jl))), n = J.n, D = 4 + jl; CL = J.c; CQ = new Float32Array(n * NB * 4); CY = new Float32Array(n * 3); const rd = (o, k, A, s) => { for (let c = 0; c < k; c++) { let a = 0; const p = o + c * n * 2, q = p + n; for (let i = 0; i < n; i++) { const z = u[p + i] | u[q + i] << 8; a = (a + ((z >>> 1) ^ -(z & 1))) & 65535; A[i * k + c] = (a << 16 >> 16) * s; } } }; rd(D, NB * 4, CQ, 1 / 4095); rd(D + n * NB * 8, 3, CY, 1e-4); for (const k in CL) CL[k].n = k;
  const lijst = alles || EERST; await Promise.all(lijst.map(laadFig)); }
let bezig = false; /** haalt in de achtergrond de overige figuren op */ export async function laadRest() { if (bezig) return; bezig = true; for (const n in FIG) if (!AV[n]) { await laadFig(n).catch(() => {}); await new Promise(r => setTimeout(r, 60)); } losPak(); }
// ---- rekenen
const v = (A, i) => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], qa = (x, y, z, w) => { const s = Math.sin(w / 2); return [x * s, y * s, z * s, Math.cos(w / 2)]; }, qr = (q, p) => { const [x, y, z, w] = q, a = 2 * (y * p[2] - z * p[1]), b = 2 * (z * p[0] - x * p[2]), c = 2 * (x * p[1] - y * p[0]); return [p[0] + w * a + y * c - z * b, p[1] + w * b + z * a - x * c, p[2] + w * c + x * b - y * a]; };
const m3 = (a, b, c) => { const t = a[0] + b[1] + c[2]; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(b[2] - c[1]) / s, (c[0] - a[2]) / s, (a[1] - b[0]) / s, s / 4]; } else if (a[0] > b[1] && a[0] > c[2]) { const s = Math.sqrt(1 + a[0] - b[1] - c[2]) * 2; q = [s / 4, (b[0] + a[1]) / s, (c[0] + a[2]) / s, (b[2] - c[1]) / s]; } else if (b[1] > c[2]) { const s = Math.sqrt(1 + b[1] - a[0] - c[2]) * 2; q = [(b[0] + a[1]) / s, s / 4, (c[1] + b[2]) / s, (c[0] - a[2]) / s]; } else { const s = Math.sqrt(1 + c[2] - a[0] - b[1]) * 2; q = [(c[0] + a[2]) / s, (c[1] + b[2]) / s, s / 4, (a[1] - b[0]) / s]; } return q; }; // kolommen a, b, c
const basis = (A, B) => qm(m3(...B), (q => [-q[0], -q[1], -q[2], q[3]])(m3(...A))), as = (d, n0) => { const n = nrm(sub(n0, mul(d, dot(n0, d)))); return [d, n, crs(d, n)]; };
// ---- houding van één persoon in deze werkruimte
const Q = new Float32Array(NB * 4), Q2 = new Float32Array(NB * 4), S = new Float32Array(NB * 4), PO = new Float32Array(NB * 3), RT = [0, 0, 0], RT2 = [0, 0, 0];
function monster(c, t, Q, R) { const [o, n, dur, , lus] = c; let f = (lus ? (t % dur + dur) % dur : Math.min(t, dur)) / dur * (n - 1); const i = Math.min(n - 2, f | 0), a = f - i, A = (o + i) * NB * 4, B = A + NB * 4; for (let k = 0; k < NB * 4; k++) Q[k] = CQ[A + k] * (1 - a) + CQ[B + k] * a; const y = (o + i) * 3; for (let k = 0; k < 3; k++) R[k] = CY[y + k] * (1 - a) + CY[y + 3 + k] * a; }
function meng(A, B, w, van = 0, tot = NB) { for (let b = van; b < tot; b++) { const k = b * 4, s = A[k] * B[k] + A[k + 1] * B[k + 1] + A[k + 2] * B[k + 2] + A[k + 3] * B[k + 3] < 0 ? -w : w; for (let j = 0; j < 4; j++) A[k + j] = A[k + j] * (1 - w) + B[k + j] * s; } }
const gS = b => [S[b * 4], S[b * 4 + 1], S[b * 4 + 2], S[b * 4 + 3]], zS = (b, q) => { S[b * 4] = q[0]; S[b * 4 + 1] = q[1]; S[b * 4 + 2] = q[2]; S[b * 4 + 3] = q[3]; };
function huid(a) { for (let b = 0; b < NB; b++) { const k = b * 4; let x = Q[k], y = Q[k + 1], z = Q[k + 2], w = Q[k + 3]; const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w || 1); x *= l; y *= l; z *= l; w *= l; const X = a.BB[k], Y = a.BB[k + 1], Z = a.BB[k + 2], W = a.BB[k + 3]; S[k] = w * X + x * W + y * Z - z * Y; S[k + 1] = w * Y - x * Z + y * W + z * X; S[k + 2] = w * Z + x * Y - y * X + z * W; S[k + 3] = w * W - x * X - y * Y - z * Z; } }
function keten(a, van = 1) { const H = a.HB; for (let b = van; b < NB; b++) { const p = PA[b], k = p * 4, x = S[k], y = S[k + 1], z = S[k + 2], w = S[k + 3], dx = H[b * 3] - H[p * 3], dy = H[b * 3 + 1] - H[p * 3 + 1], dz = H[b * 3 + 2] - H[p * 3 + 2], A = 2 * (y * dz - z * dy), B = 2 * (z * dx - x * dz), C = 2 * (x * dy - y * dx); PO[b * 3] = PO[p * 3] + dx + w * A + y * C - z * B; PO[b * 3 + 1] = PO[p * 3 + 1] + dy + w * B + z * A - x * C; PO[b * 3 + 2] = PO[p * 3 + 2] + dz + w * C + x * B - y * A; } }
/** twee botten naar een doel buigen; pool = kant waar knie of elleboog heen wijst */
function buig(a, b1, doel, pool, rustPool) { const b2 = b1 + 1, b3 = b1 + 2, H = a.HB, p = v(PO, b1), l1 = Math.hypot(...sub(v(H, b2), v(H, b1))), l2 = Math.hypot(...sub(v(H, b3), v(H, b2))); let d = sub(doel, p), L = Math.hypot(...d); const mx = (l1 + l2) * .9985; if (L > mx) { d = mul(d, mx / L); L = mx; } const e = nrm(d), n = nrm(sub(pool, mul(e, dot(pool, e)))), c = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), s = Math.sqrt(1 - c * c), k = add(p, add(mul(e, l1 * c), mul(n, l1 * s))), d1 = nrm(sub(k, p)), d2 = nrm(sub(add(p, d), k)), r1 = nrm(sub(v(H, b2), v(H, b1))), r2 = nrm(sub(v(H, b3), v(H, b2)));
  zS(b1, basis(as(r1, rustPool), as(d1, n))); zS(b2, basis(as(r2, rustPool), as(d2, n))); for (let i = 0; i < 3; i++) { PO[b2 * 3 + i] = k[i]; PO[b3 * 3 + i] = p[i] + d[i]; } }
/** hand richten: f = vingers, d = duim (wereldrichtingen), greep = hoe ver de vingers dicht zijn */
function grijp(a, k, f, d, greep) { const w = k ? 16 : 9, B = a.hand[k], D = nrm(sub(d, mul(f, dot(d, f)))), q = basis(B, [f, D, crs(f, D)]); zS(w, q); const as_ = crs(f, D), krul = (h) => qa(...D, (dot(as_, qr(q, B[2])) > 0 ? 1 : -1) * h * (k ? 1 : -1)); zS(w + 2, qm(krul(greep * 1.05), q)); zS(w + 3, qm(krul(greep * 2.3), q)); zS(w + 1, qm(krul(greep * .35), q)); }
const AF = [-1, 0, 0], VOOR = [1, 0, 0];
/** beide armen naar het wapen, romp en hoofd mee met de richting (doelen uit wapens.js, voor een schouderhoogte van 1,42 m) */
function wapenArmen(A, w) { const m = w.mik, l = (.10 + (w.zwaar ? .06 : 0)) * m - w.pitch * m * .55; for (const b of [1, 2, 3]) zS(b, qm(qa(0, 0, 1, -l / 3 * b), gS(b))); if (m > .02) { const d = [4, 5]; for (const b of d) zS(b, qm(qa(0, 0, 1, w.pitch * m * (b === 5 ? .85 : .6)), gS(b))); } for (const b of [6, 13]) zS(b, qm(qa(0, 0, 1, -l), gS(b))); keten(A); const k = A.HB[14 * 3 + 1] / 1.42; for (const [s, q] of [[1, w.R], [0, w.L]]) if (q) { const zt = s ? 1 : -1; buig(A, s ? 14 : 7, [q.p[0], q.p[1] * k, q.p[2]], [-.35, -1, zt * (w.zwaar ? .55 : .35)], AF); grijp(A, s, nrm(q.f), q.d, q.g); } keten(A, 6); } function voeten(a, k, doel, hel, pool) { const b = k ? 24 : 20; buig(a, b, doel, pool || [1, .25, k ? .12 : -.12], VOOR); const q = qa(0, 0, 1, hel); zS(b + 2, q); zS(b + 3, q); }
/** ondode: rug krom, hoofd scheef, armen naar je toe; h.reik 0..1, h.sla 1→0 tijdens een uithaal */
function zombHouding(A, h, v) { const t = G.time, n = h.nrz * 6.28, l = h.lig ? 0 : .34 + (h.kind === 'renner' ? .22 : 0) + (h.wankel || 0) * -1.5 - (h.tik || 0) * 1.4, sch = h.nrz < .5 ? -1 : 1, s0 = h.sla || 0, u = s0 > 0 ? 1 - s0 : 0, op = s0 > 0 ? Math.sin(Math.min(1, u / .5) * PI / 2) * (u < .5 ? 1 : 0) : 0, neer = s0 > 0 && u >= .5 ? Math.sin((u - .5) * 2 * PI) : 0;
  for (const b of [1, 2, 3]) zS(b, qm(qm(qa(1, 0, 0, Math.sin(t * 1.6 + n) * .05 * sch), qa(0, 0, 1, -(l + neer * .5 - op * .25) / 3 * (b * .6 + .4))), gS(b))); zS(4, qm(qa(0, 0, 1, l * .15), gS(4))); zS(5, qm(qm(qa(1, 0, 0, sch * (.30 + Math.sin(t * 1.1 + n) * .12)), qa(0, 0, 1, l * .55 + Math.sin(t * 2.3 + n) * .06)), gS(5))); keten(A, 1); if (h.lig && !h.dead) return;
  for (const s of [0, 1]) { const zt = s ? 1 : -1, r = h.dead ? 0 : (h.reik || 0) * (s === (h.nrz * 7 & 1) ? 1 : .55), w = Math.sin(t * 2.1 + n + s * 2) * .05, d = h.dead ? [.02, .95 + (s ? .25 : -.05), zt * .52] : [.20 + .36 * r - op * .22 + neer * .16, .92 + .38 * r + w + op * .42 - neer * .30, zt * (.30 - .10 * r - neer * .10)]; buig(A, s ? 14 : 7, d, [-.35, -.8, zt * .6], AF); grijp(A, s, nrm([1, h.dead ? 0 : -.55 + r * .4, zt * -.1]), [0, .1, -zt], .22); } }
const romp = (l, kop = .3) => { zS(0, qa(0, 0, 1, -l * .55)); zS(1, qa(0, 0, 1, -l * .75)); zS(2, qa(0, 0, 1, -l * .95)); zS(3, qa(0, 0, 1, -l * 1.08)); zS(4, qa(0, 0, 1, -l * .7)); zS(5, qa(0, 0, 1, -l * kop)); for (const b of [6, 13]) zS(b, qa(0, 0, 1, -l)); };
// ---- vaste houdingen op en in voertuigen: zadel, stuur, voeten (in voertuigassen)
const RIJ = { oma: { z: [-.33, 1.005], l: .06, g: [.07, 1.035, .20], t: [-.0905, .3165, .115, .165], pols: .25 }, cross: { z: [-.235, .965], l: .52, g: [.335, .985, .345], t: [-.067, .293, .10, .15], pols: .1 }, race: { z: [-.215, 1.0], l: .80, g: [.47, .955, .175], t: [-.0865, .303, .11, .17], pols: -.1 }, vespa: { z: [-.27, .80], l: .05, g: [.29, 1.02, .30], voet: [.17, .30, .13], pols: .1 } };
function opFiets(a, st, k, dist, stuur) { const r = RIJ[k], sc = a.h.kind ? .82 : 1, zh = r.z[1] + .085; romp(r.l + Math.sin(dist * .6) * .01, k === 'race' ? .12 : .2); PO[0] = r.z[0] + .02; PO[1] = a.h.kind ? zh - .12 : zh; PO[2] = Math.sin(dist * 1.26) * .008; keten(a); const cs = Math.cos(stuur), sn = Math.sin(stuur);
  for (const s of [0, 1]) { const zt = s ? 1 : -1; if (r.t) { const hk = -dist / .7935 + (s ? 0 : PI), px = r.t[0] + Math.cos(hk) * r.t[3], py = r.t[1] + Math.sin(hk) * r.t[3], hel = -.18 + Math.sin(hk) * .16, H = a.HB, b = s ? 26 : 22, tn = qr(qa(0, 0, 1, hel), sub(v(H, b + 1), v(H, b))); voeten(a, s, [px - tn[0] + .01, py - tn[1] + .062, zt * r.t[2]], hel, [1, .35, zt * .06]); } else voeten(a, s, [r.voet[0], r.voet[1] + .085, zt * r.voet[2]], 0, [1, .6, zt * .5]);
    const gx = r.g[0], gz = zt * r.g[2], px = .28, X = px + (gx - px) * cs + gz * sn, Z = gz * cs - (gx - px) * sn, f = nrm([1, -.35 - r.pols, -zt * .12]), po = [X - .085 * f[0], r.g[1] + .035 - .085 * f[1], Z - .02 * zt]; buig(a, s ? 14 : 7, po, [-.45, -1, zt * (k === 'cross' ? 1.1 : .55)], AF); grijp(a, s, f, [0, .15, -zt], .85); } }
function opStoel(a, st, stuur, o) { const l = o.l ?? -.18, hx = o.oog ? .07 : 0, hy = o.oog ? (a.h.vrouw ? -.61 : -.70) : 0; romp(l, -.08); PO[0] = hx; PO[1] = hy; PO[2] = 0; keten(a); for (const s of [0, 1]) { const zt = s ? 1 : -1; voeten(a, s, [hx + (o.vx ?? .64), hy + (o.vy ?? -.16), zt * .12], .42, [.3, 1, zt * .25]); if (o.pass) { buig(a, s ? 14 : 7, [hx + .24, hy + .04, zt * .17], [-.25, -1, zt * .5], AF); grijp(a, s, nrm([.8, -.2, -zt * .2]), [0, 1, 0], .35); } else { const hk = stuur * 2.2 + (s ? .35 : PI - .35), R = o.r ?? .17, X = hx + (o.sx ?? .44) - Math.sin(hk) * R * .32, Y = hy + (o.sy ?? .34) + Math.sin(hk) * R, Z = Math.cos(hk) * R; buig(a, s ? 14 : 7, [X - .06, Y - .02, Z], [-.2, -1, zt * .6], AF); grijp(a, s, nrm([.75, .45, -zt * .35]), [-.2, .8, -zt * .3], .8); } } }
function opZwem(a, st, v) {
  const moving = v > .25, t = G.time * (v > 3.0 ? 7.2 : 4.8);
  if (moving) {
    romp(1.18, -.45);
    PO[0] = 0; PO[1] = .88 + Math.sin(t * 2) * .03; PO[2] = 0;
    keten(a);
    for (const s of [0, 1]) {
      const zt = s ? 1 : -1, ph = t + (s ? PI : 0);
      const ax = .32 + Math.cos(ph) * .38, ay = .98 + Math.sin(ph) * .16, az = zt * (.36 + Math.max(0, -Math.sin(ph)) * .16);
      buig(a, s ? 14 : 7, [ax, ay, az], [-.35, -.3, zt * .9], AF);
      grijp(a, s, nrm([1, -.1, -zt * .15]), [0, 1, 0], .15);
      const kp = t * 2 + (s ? PI : 0);
      voeten(a, s, [-.72, .84 + Math.sin(kp) * .16, zt * .14], -.9, [0, -1, zt * .1]);
    }
  } else {
    romp(.18, 0);
    PO[0] = 0; PO[1] = .96 + Math.sin(G.time * 2.4) * .03; PO[2] = 0;
    keten(a);
    for (const s of [0, 1]) {
      const zt = s ? 1 : -1, ph = G.time * 2.8 + (s ? PI : 0);
      buig(a, s ? 14 : 7, [.24 + Math.cos(ph) * .16, 1.02 + Math.sin(ph) * .06, zt * (.38 + Math.sin(ph) * .08)], [-.2, -1, zt * .7], AF);
      grijp(a, s, nrm([.6, -.3, -zt * .6]), [0, 1, 0], .1);
      voeten(a, s, [.08 + Math.sin(ph) * .12, .22 + Math.cos(ph) * .08, zt * .16], .2, [1, .3, zt * .2]);
    }
  }
}
// ---- toestand per persoon
const JAS = [[.03, .05, .10], [.02, .02, .022], [.10, .11, .12], [.18, .03, .03], [.05, .10, .06], [.24, .17, .09], [.05, .14, .24], [.42, .38, .32], [.30, .20, .04], [.12, .04, .10], [.55, .54, .52], [.36, .12, .05]], BROEK = [[.035, .055, .11], [.03, .045, .09], [.018, .018, .02], [.09, .09, .10], [.20, .16, .10], [.06, .08, .13]];
export function kiesFig(rol, r = Math.random(), vrouw) { const z = seizoen(), K = Object.keys(AV).filter(n => { const f = FIG[n]; if (rol ? f.rol !== rol : f.rol) return false; if (vrouw != null && !!AV[n].h.vrouw !== vrouw) return false; return !(f.s === 'z' && (z === 'winter' || z === 'herfst')) && !(f.s === 'w' && z === 'zomer'); }); if (!K.length) return rol ? kiesFig(null, r) : 'ma06'; const t = K.reduce((a, n) => a + (FIG[n].g || 1), 0); let q = r * t; for (const n of K) if ((q -= FIG[n].g || 1) < 0) return n; return K[0]; }
/** kiest liefst een figuur dat hier in de buurt nog niet rondloopt */
function nieuw(h, x, z) { let n = h.fig && AV[h.fig] ? h.fig : null; if (!n) { const rol = h.rol || (h.jog && Math.random() < .6 ? 'loper' : null); for (let k = 0; k < 7; k++) { n = kiesFig(rol, k ? Math.random() : undefined, h.fr); let vrijig = true; for (const q of wie) if (q.a === AV[n] && (q.x - x) ** 2 + (q.z - z) ** 2 < 230) { vrijig = false; break; } if (vrijig) break; } } const a = AV[n], st = { a, rij: -1, laatst: 0, t: G.time, fase: Math.random(), cur: null, ct: Math.random() * 5, w: 1, prev: null, pt: 0, oog: 0, mond: 0, bl: Math.random() * 4, nr: Math.random(), kop: 0, stijl: Math.random(), wissel: 3 + Math.random() * 8, stil: 0 };
  if (!h.rol && !h.eigen && !FIG[n].rol) { if (a.h.zo[0] < 13 && a.h.lum[0] > .012 && Math.random() < .62) st.t1 = [...keuze(JAS), .93]; if (a.h.zo[1] < 9 && a.h.lum[1] > .012 && Math.random() < .5) st.t2 = [...keuze(BROEK), .92]; } if (h.t1) st.t1 = h.t1; if (h.t2) st.t2 = h.t2; if (h.zomb) st.zo = 1 + h.nrz; return h.mn = st; }
/** andere figuur of kleding kiezen */ export function kleed(h, fig, t1, t2) { h.fig = fig ?? h.fig; h.t1 = t1; h.t2 = t2; const o = h.mn; h.mn = null; if (o && o.rij >= 0) { vrij.push(o.rij); wie.delete(o); } }
export const figuren = () => Object.keys(AV); export const figInfo = n => AV[n];
const vrij = Array.from({ length: MAX }, (_, i) => MAX - 1 - i), wie = new Set(); export const mensTel = () => { let n = 0; for (const q of wie) if (q.laatst === frame) n++; return [n, wie.size, MAX]; };
const clip = (g, ...L) => { for (const n of L) { const c = CL[g + n] || CL[(g === 'f_' ? 'm_' : 'f_') + n]; if (c) return c; } return CL.m_idle_neutral_01; };
const LOOP = { m_: ['walk_neutral_01', 'walk_neutral_02', 'walk_neutral_03', 'walk_stroll_01', 'walk_neutral_02', 'walk_cool_01'], f_: ['walk_neutral_01', 'walk_neutral_02', 'walk_neutral_03', 'walk_stroll_01', 'walk_self-assured', 'walk_neutral_01'] };
const STA = ['idle_neutral_01', 'idle_neutral_03', 'idle_breathe_01', 'idle_look_around_01', 'idle_waiting_01', 'idle_touch_hair_01'], DANS = ['dancing_silly', 'dancing_cool', 'dancing_neutral'];
const ACT = { praat: ['gestic_talk_neutral_01', 'gestic_talk_relaxed_01', 'gestic_talk_excited_01'], luister: ['gestic_listen_neutral_01', 'gestic_listen_accept_01'], lach: ['gestic_laugh_low'], bel: ['cell_phone_talk_01'], app: ['cell_phone_textmessage'], werk: ['work_mid'], tafel: ['work_table'], drink: ['drink_idle'], foto: ['take_picture'], boos: ['gestic_talk_angry_01', 'gestic_talk_angry_02'], krant: ['newspaper_hand_idle'], hurk: ['crouch_gestic', 'crouch_idle'], klap: ['claphands_01'], juich: ['cheer_01', 'cheer_03'], zwaai: ['wave_01'], schouders: ['gestic_shrug_01'], dronken: ['idle_drunk_01'], dans: DANS, slok: ['drink_drinking'], schater: ['gestic_laugh_loud'] };
/** eenmalig gebaar: zwaai, juich, schouders, lach, foto, slok, schater */ export const gebaar = (h, n) => { if (h.mn && ACT[n]) { h.mn.geb = clip(h.mn.a.g, keuze(ACT[n])); h.mn.gt = 0; } };
function doel(h, st, pose, v) { const g = st.a.g; if (pose === 3) { const T_ = h.ter; return clip(g, ...(T_ ? st.stijl < .5 ? ['sit_table_idle_neutral_01'] : ['sit_table_breathe_01', 'sit_table_idle_touch_hair'] : st.stijl < .4 ? ['sit_chair_idle_neutral_01'] : st.stijl < .75 ? ['sit_chair_idle_relaxed_01'] : ['sit_chair_idle_look_around'])); }
  if (h.zomb && v > .14 && v < 2.25) return clip('m_', 'walk_drunk'); if (h.zomb && v <= .14) return clip(g, 'idle_drunk_01');
  const grens = h === G.pl ? 2.85 : 2.25; /* zelf stap je flink door zonder te gaan rennen */ if (v > grens || (st.ren && v > grens - .3)) { st.ren = true; return v < 3.6 ? clip(g, 'run_slow_01') : v < 4.9 ? clip(g, 'run_neutral_01') : clip(g, 'run_fast_01'); } st.ren = false;
  if (v > .14) { if (h.gek) return clip(g, 'walk_funny_01'); if (h.dronken) return clip('m_', 'walk_drunk'); if (h.old) return clip(g, 'walk_slow_01'); return v > 1.62 ? clip(g, 'walk_fast_01') : v < .8 ? clip(g, 'walk_slow_01') : clip(g, LOOP[g][st.stijl * 6 | 0]); }
  if (h.act) { st.anr ??= Math.random(); const L = ACT[h.act]; return clip(g, L[st.anr * L.length | 0], L[0]); } if (pose === 2) return clip(g, st.stijl < .5 ? 'work_table' : 'work_mid'); st.nrs ??= st.stijl * 5 | 0; return clip(g, STA[st.nrs]); }
/** hoogteverschil onder een voet: meer dan een stoeprand of traptrede is een andere vloer (winkel, tram, lift), dan blijft de voet vlak */ const trede = d => Math.abs(d) > .3 ? 0 : clamp(d, -.24, .24);
const M = new T.Matrix4(), E = new T.Euler(), QT = new T.Quaternion(), P = new T.Vector3(), SV = new T.Vector3(); export let spreekt = () => false; export const zetSpreekt = f => spreekt = f;
export function beginMensen() { frame++; const c = G.R.cam; KM = innerHeight * .5 / Math.tan(c.fov * PI / 360) / (c.zoom || 1); for (const n in AV) for (const l of AV[n].L) l.n = 0; }
/** o: { fiets, dist, stuur, helling, auto } */
export function zetMens(h, x, y, z, a, pose, v, sc = 1, o = null) { const cam = (G.portalEye && y < 200) ? G.portalEye : G.R.cam.position, d = Math.max(.2, Math.hypot(x - cam.x, y + 1 - cam.y, z - cam.z)), px = 1.8 * sc / d * KM; if (px < 5) return; const st = h.mn || nieuw(h, x, z), A = st.a, dt = clamp(G.time - st.t, 0, .1); st.t = G.time; if (st.rij < 0) { if (!vrij.length) { let o = null; for (const q of wie) if (!o || q.laatst < o.laatst) o = q; if (!o || o.laatst >= frame - 1) return; vrij.push(o.rij); o.rij = -1; wie.delete(o); } st.rij = vrij.pop(); wie.add(st); st.laatst = frame; st.nw = 1; } st.laatst = frame; st.x = x; st.z = z; const s = (h.s > 5 ? h.s - 10 : h.s || 1), S1 = (o?.auto ? clamp(s, .93, 1.01) : clamp(s, .9, 1.1)) * sc; h.mens = st;
  E.set(o?.helling || 0, a, o?.pitch || 0, 'YZX'); QT.setFromEuler(E); P.set(x, y, z); SV.setScalar(S1); M.compose(P, QT, SV); st.M ??= new T.Matrix4(); st.M.copy(M);
  if (st.nw || px > 70 || (frame + st.rij) % (px > 30 ? 2 : px > 22 ? 4 : 6) === 0) { st.nw = 0; const dts = px > 70 ? dt : dt * (px > 30 ? 2 : px > 22 ? 4 : 6); poseer(h, st, A, pose, v, dts, x, y, z, a, o, px); }
  if (px > 34 && !o?.auto && !o?.swim) o?.fiets ? contact(x, y, z, a, 0, .82, .13, .5) : contact(x, y, z, a, 0, .20, .21, .62 * Math.min(1, px / 80));
  const lg = G.qn === 'laag'; let l = px > (lg ? 460 : 230) ? 0 : px > (lg ? 120 : 62) ? 1 : 2; while (l < 3 && A.L[l].n >= A.L[l].cap) l++; if (l < 3) A.L[l].put(M, st); }
function poseer(h, st, A, pose, v, dt, x, y, z, a, o, px) {
  if (o?.fiets) opFiets(A, st, o.fiets, o.dist || 0, o.stuur || 0); else if (o?.auto) { opStoel(A, st, o.stuur || 0, o.auto); } else if (o?.swim) { opZwem(A, st, o.swimV ?? v); } else {
    const c = doel(h, st, pose, v), gang = c[3] > 0; if (c !== st.cur) { if (st.cur) { st.prev = st.cur; st.pt = st.ct; st.w = 0; } st.cur = c; if (!gang) st.ct = st.stijl * c[2]; } st.w = Math.min(1, st.w + dt / (pose === 3 ? .5 : .28)); const w = st.w * st.w * (3 - 2 * st.w);
    const loop = c => { const r = c[3] * A.been * clamp(h.s > 5 ? h.s - 10 : h.s || 1, .5, 1.1); return clamp(v / r, .25, 2.4); }; if (gang) st.fase += dt * loop(c); else { st.ct += dt; if (pose !== 3 && !h.act && (st.wissel -= dt) < 0) { st.wissel = 5 + Math.random() * 9; st.nrs = Math.random() * 6 | 0; } }
    monster(c, gang ? st.fase * c[2] : st.ct, Q, RT); if (w < 1 && st.prev) { const p = st.prev; st.pt += dt; monster(p, p[3] > 0 ? st.fase * p[2] : st.pt, Q2, RT2); meng(Q, Q2, 1 - w); for (let i = 0; i < 3; i++) RT[i] = lerp(RT2[i], RT[i], w); }
    if (st.geb) { st.gt += dt; const g = st.geb, k = Math.min(1, st.gt / .25, (g[2] - st.gt) / .3); if (k <= 0 && st.gt > .3) st.geb = null; else { monster(g, st.gt, Q2, RT2); meng(Q, Q2, clamp(k, 0, 1), gang || pose === 3 ? 1 : 0, 20); } }
    // bovenlijf: paraplu, telefoon, tas
    st.pw = clamp((st.pw || 0) + (h.pl ? dt * 4 : -dt * 4), 0, 1); if (st.pw > 0) { monster(clip(A.g, 'umbrella_idle_01'), st.ct, Q2, RT2); meng(Q, Q2, st.pw, 13, 20); } if (h.tel && gang) { monster(clip(A.g, h.tel === 2 ? 'cell_phone_talk_01' : 'cell_phone_textmessage'), G.time + st.nr * 9, Q2, RT2); meng(Q, Q2, 1, 4, 20); }
    huid(A); PO[0] = RT[0] * A.been; PO[1] = RT[1] * A.been; PO[2] = RT[2] * A.been; keten(A);
    if (pose === 3) { const zt = (h.zt ?? .45) / Math.max(.6, (h.s > 5 ? h.s - 10 : h.s || 1)), dy = zt + .115 - PO[1]; if (Math.abs(dy) > .004) { const vl = v3(22), vr = v3(26); PO[1] += dy; keten(A); for (const [k, b, f] of [[0, 20, vl], [1, 24, vr]]) { const kn = sub(v3(b + 1), v3(b)); buig(A, b, f, [kn[0], kn[1] + .25, kn[2]], VOOR); } } }
    else {
      // Procedurele romp-inertie: acceleratie-leun, bocht-banking, kijk-/draai-anticipatie en ademen
      const dtt = Math.max(dt, .016), acc = clamp((v - (st.pv ?? v)) / dtt, -8, 8), yawRate = clamp(angDiff(st.pa ?? a, a) / dtt, -6, 6);
      st.pv = v; st.pa = a;
      const sm = 1 - Math.exp(-dtt * 9);
      let squash = st.squash || 0;
      if (h === G.pl) { if (h.land > 0) { squash = Math.max(squash, h.land); h.land = 0; } squash *= Math.exp(-dtt * 8.5); st.squash = squash; }
      const breathe = v < .12 ? Math.sin(G.time * 2.1 + st.nr * 9) * .015 : 0;
      st.leanF = lerp(st.leanF || 0, clamp(v * .028 + acc * .022, -.12, .22) + squash * .16 + breathe, sm);
      st.bank = lerp(st.bank || 0, clamp(-yawRate * Math.min(v, 5) * .018, -.16, .16), sm);
      st.turnLead = lerp(st.turnLead || 0, clamp(yawRate * .14, -.28, .28), sm);
      if (Math.abs(st.leanF) > .002 || Math.abs(st.bank) > .002 || Math.abs(st.turnLead) > .002) {
        const ws = [.28, .34, .38];
        for (let i = 0; i < 3; i++) {
          const b = i + 1, w = ws[i];
          const qr_ = qm(qa(0, 1, 0, st.turnLead * w), qm(qa(1, 0, 0, st.bank * w), qa(0, 0, 1, -st.leanF * w)));
          zS(b, qm(qr_, gS(b)));
        }
        keten(A, 1);
      }
      // Landing-demping op het bekken
      if (squash > .004) { PO[1] -= squash * .14; keten(A, 1); }
      // Realtime terrein-voet-IK: ondergrond onder beide voeten meten, bekken soepel verlagen, knieën via buig() oplossen
      const doIK = !h.lig && y < 200 && !(h === G.pl && h.mode === 'tram') && (h === G.pl || px > 65) && !(h === G.pl && h.air > .12) && !(h.kit === 'rollator' || h.kit === 'kinderwagen');
      if (!doIK && st.pelvY) st.pelvY = 0;
      if (doIK) {
        const sc = clamp(h.s > 5 ? h.s - 10 : h.s || 1, .9, 1.1), co = Math.cos(a), si = -Math.sin(a);
        const l0 = PO[22 * 3], l1 = PO[22 * 3 + 1], l2 = PO[22 * 3 + 2];
        const r0 = PO[26 * 3], r1 = PO[26 * 3 + 1], r2 = PO[26 * 3 + 2];
        const wxL = x + (l0 * co - l2 * si) * sc, wzL = z + (l0 * si + l2 * co) * sc;
        const wxR = x + (r0 * co - r2 * si) * sc, wzR = z + (r0 * si + r2 * co) * sc;
        const ghL = trede((ground(wxL, wzL, y + .6).h - y) / sc);
        const ghR = trede((ground(wxR, wzR, y + .6).h - y) / sc);
        const wL = 1 - clamp((l1 - .09) / .14, 0, 1), wR = 1 - clamp((r1 - .09) / .14, 0, 1);
        const wantDrop = Math.min(0, Math.min(ghL * wL, ghR * wR));
        st.pelvY = lerp(st.pelvY || 0, wantDrop, 1 - Math.exp(-dtt * 14));
        if (Math.abs(st.pelvY) > .003) { PO[1] += st.pelvY; keten(A, 1); }
        const fL = v3(22), fR = v3(26);
        if (wL > .08 && Math.abs(ghL) > .008) { const kL = sub(v3(21), v3(20)); buig(A, 20, [fL[0], Math.max(l1, ghL + .085), fL[2]], [kL[0], Math.max(.1, kL[1]), kL[2]], VOOR); }
        if (wR > .08 && Math.abs(ghR) > .008) { const kR = sub(v3(25), v3(24)); buig(A, 24, [fR[0], Math.max(r1, ghR + .085), fR[2]], [kR[0], Math.max(.1, kR[1]), kR[2]], VOOR); }
      }
    }
    if (h.zomb) zombHouding(A, h, v); if (h === G.pl && !h.geenWapen) { const w = G.wapenHanden?.(); if (w) wapenArmen(A, w); }
    if (h.kit === 'rollator' || h.kit === 'kinderwagen') { const g = h.kit === 'rollator' ? [.34, .93, .23] : [.42, .99, .16]; for (const s of [0, 1]) { const zt = s ? 1 : -1; buig(A, s ? 14 : 7, [g[0] - .09, g[1] + .03, zt * g[2]], [-.6, -1, zt * .4], AF); grijp(A, s, nrm([1, -.35, 0]), [0, .1, -zt], .8); } } }
  // hoofd draait mee naar wie er tegen je praat
  let yaw = 0; const pl = G.pl; if (px > 90 && pl && h !== pl && !o?.auto) { const dx = pl.x - x, dz = pl.z - z, dd = Math.hypot(dx, dz); if (dd < 4.2 && dd > .3) { yaw = angDiff(a, Math.atan2(-dz, dx)); if (Math.abs(yaw) > 1.75) yaw = 0; yaw = clamp(yaw, -1.05, 1.05) * (st.nr < .8 ? 1 : .2); } } else if (o?.auto && !o.auto.pass) yaw = clamp((o.stuur || 0) * .45, -.35, .35); else if (h === pl && G.kijk != null && !o) yaw = clamp(angDiff(a, G.kijk), -.9, .9) * (v > 2 ? .4 : .75); st.kop = lerp(st.kop, yaw, 1 - Math.exp(-dt * 5)); if (Math.abs(st.kop) > .01) { zS(4, qm(qa(0, 1, 0, st.kop * .35), gS(4))); zS(5, qm(qa(0, 1, 0, st.kop * .9), gS(5))); keten(A, 5); } else if (o) keten(A, 5); // handen en voeten zijn net gedraaid: vingers en tenen horen mee te gaan
  // knipperen en praten
  if (px > 120) { st.bl -= dt; if (st.bl < -.14) st.bl = 1.5 + Math.random() * 4.5; st.oog = st.bl < 0 ? Math.sin(-st.bl / .14 * PI) : 0; const pr = spreekt(h) || h.act === 'praat' || h.act === 'bel' || h.act === 'boos'; st.mond = lerp(st.mond, pr ? Math.max(0, Math.sin(G.time * 13 + st.nr * 9) * .6 + Math.sin(G.time * 21.7) * .5) : 0, .45); }
  const H = A.HB; let k = st.rij * NB * 12; for (let b = 0; b < NB; b++) { const i = b * 4, X = S[i], Y = S[i + 1], Z = S[i + 2], W = S[i + 3], h0 = H[b * 3], h1 = H[b * 3 + 1], h2 = H[b * 3 + 2], a0 = 1 - 2 * (Y * Y + Z * Z), a1 = 2 * (X * Y - Z * W), a2 = 2 * (X * Z + Y * W), b0 = 2 * (X * Y + Z * W), b1 = 1 - 2 * (X * X + Z * Z), b2 = 2 * (Y * Z - X * W), c0 = 2 * (X * Z - Y * W), c1 = 2 * (Y * Z + X * W), c2 = 1 - 2 * (X * X + Y * Y); pal[k++] = a0; pal[k++] = a1; pal[k++] = a2; pal[k++] = PO[b * 3] - a0 * h0 - a1 * h1 - a2 * h2; pal[k++] = b0; pal[k++] = b1; pal[k++] = b2; pal[k++] = PO[b * 3 + 1] - b0 * h0 - b1 * h1 - b2 * h2; pal[k++] = c0; pal[k++] = c1; pal[k++] = c2; pal[k++] = PO[b * 3 + 2] - c0 * h0 - c1 * h1 - c2 * h2; }
}
const v3 = b => v(PO, b), BM = new T.Matrix4();
/** wereldmatrix van een bot (stand volgens de rusthouding: x vooruit, y omhoog); plek = punt in rusthouding t.o.v. het bot */
export function botM(h, b, uit = BM, dx = 0, dy = 0, dz = 0) { const st = h.mn; if (!st || st.rij < 0) return null; const k = st.rij * NB * 12 + b * 12, H = st.a.HB, x = H[b * 3] + dx, y = H[b * 3 + 1] + dy, z = H[b * 3 + 2] + dz, p = pal; uit.set(p[k], p[k + 1], p[k + 2], p[k] * x + p[k + 1] * y + p[k + 2] * z + p[k + 3], p[k + 4], p[k + 5], p[k + 6], p[k + 4] * x + p[k + 5] * y + p[k + 6] * z + p[k + 7], p[k + 8], p[k + 9], p[k + 10], p[k + 8] * x + p[k + 9] * y + p[k + 10] * z + p[k + 11], 0, 0, 0, 1); return uit.premultiply(st.M); }
/** midden van de handpalm in de wereld */ export function palm(h, k, uit) { const st = h.mn; if (!st) return null; const f = st.a.hand[k][0], M = botM(h, k ? 16 : 9, BM, f[0] * .085, f[1] * .085, f[2] * .085); if (!M) return null; return uit.setFromMatrixPosition(M); }
export function eindMensen() { for (const n in AV) for (const l of AV[n].L) l.end(); palT.needsUpdate = true; if (frame % 20 === 0) for (const st of wie) if (st.laatst < frame - 12) { vrij.push(st.rij); st.rij = -1; wie.delete(st); } }
