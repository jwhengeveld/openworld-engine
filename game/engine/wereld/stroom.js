// De stad rond de speler: tegels laden, plaatsen, verfijnen en weer opruimen.
import * as T from 'three';
import {
  G,
  TG,
  TEGEL,
  grofT,
  tegelOp,
  terrain,
  TX0,
  TY0,
  TNX,
  tk,
  GAT,
  dichtBrug,
  addSeg,
  wegSeg,
  taak,
} from '../kern/core.js';
import { cel } from './gevel.js';
import { POOL, vraagOp, bezig, klaar, haal } from './werkers.js';
import { masker, scene, bestaat } from './world.js';
import { vakStap, vakKlaar } from './vakken.js';
import { groundMat, bldMat } from './grond.js';

/** seintje bij het laden en opruimen van een tegel */
export const opTegel = [],
  afTegel = [];
export const TB = /* glsl */ `uniform sampler2DArray tA; uniform sampler2DArray tN; vec3 gN; float gR;
void lay(float l,vec2 uv,out vec3 a,out vec3 n,out float r){float lb=uIso*.9+uTop*.9; a=texture(tA,vec3(uv,l),lb).rgb;vec3 q=texture(tN,vec3(uv,l),lb).rgb;n=vec3(q.xy*2.-1.,0.);n.z=sqrt(max(.05,1.-dot(n.xy,n.xy)));r=q.z;}
// dezelfde laag zonder zichtbare herhaling: lappen van zo'n anderhalve meter, elk gedraaid en verschoven, met de lichtste spriet of steen bovenop.
// Naar ground-variety.ts van RheineWelt (MIT, Lucas Elias Kuepper Siebel).
vec4 lhash(ivec2 p){ vec2 q=vec2(p); return vec4(h22(q+3.7),h22(q*1.31+19.3)); }
void layLos(float l,vec2 uv,vec2 gx,vec2 gy,out vec3 a,out vec3 n,out float r){ float lb=exp2(uIso*.9+uTop*.9); vec2 g=vec2(uv.x*1.35-uv.y*.77942,uv.y*1.55885); vec2 c=floor(g),f=g-c; float op=step(1.,f.x+f.y); ivec2 b=ivec2(c);
 vec3 w=mix(vec3(1.-f.x-f.y,f.x,f.y),vec3(f.x+f.y-1.,1.-f.y,1.-f.x),op); w=max(w-.12,0.); w*=w*w; w/=w.x+w.y+w.z; a=vec3(0.); vec3 m=vec3(0.); float som=0.;
 for(int i=0;i<3;i++){ float wi=i==0?w.x:i==1?w.y:w.z; if(wi>.01){ ivec2 k=i==0?b+ivec2(int(op)):i==1?b+ivec2(1,0):b+ivec2(0,1); vec4 h=lhash(k); float co=cos(h.z*6.2832),si=sin(h.z*6.2832); mat2 dr=mat2(co,si,-si,co); vec2 u=dr*uv+h.xy; vec3 t=textureGrad(tA,vec3(u,l),dr*gx*lb,dr*gy*lb).rgb; vec3 q=textureGrad(tN,vec3(u,l),dr*gx*lb,dr*gy*lb).rgb; float kr=wi*(.05+lum(t)); a+=t*kr; m+=vec3((q.xy*2.-1.)*dr,q.z)*kr; som+=kr; } }
 a/=som; m/=som; n=vec3(m.xy,sqrt(max(.05,1.-dot(m.xy,m.xy)))); r=m.z; } `;
/** geometrie uit een blok van 32-bits woorden: 'position' en 'normal' zijn verpakte getallen, de shader pakt ze uit */
export const woorden = (v, ix, delen) => {
  const g = new T.BufferGeometry(),
    b = new T.InterleavedBuffer(
      v instanceof Uint32Array ? v : new Uint32Array(v),
      delen.reduce((a, d) => a + d[1], 0)
    );
  let o = 0;
  for (const [n, k] of delen) {
    const a = new T.InterleavedBufferAttribute(b, k, o);
    g.setAttribute(n, a);
    if (n === 'position') g.setAttribute('aP', a);
    if (n === 'normal') g.setAttribute('aN', a);
    o += k;
  }
  g.setIndex(new T.BufferAttribute(ix, 1));
  return g;
};
/** in het vliegtuig, hoog boven de daken: geveldetails zie je dan niet, die wachten tot je weer laag bent */
const hoogVliegen = () => G.pl?.mode === 'plane' && G.eye.y > 55;
/** geveldetails van een vak van 50 m, liefst uit de hulpdraad die de tegel bewaart */
export const celDetail = async (t, c, s) => {
  while (hoogVliegen() && TG.has(t.k)) await new Promise(r => setTimeout(r, 250));
  return !TG.has(t.k)
    ? null
    : t.via && t.wIdx >= 0 && POOL[t.wIdx]
      ? POOL[t.wIdx].dood
        ? null /* de gevelgegevens zijn met de werker weg */
        : vraagOp(t.wIdx, { soort: 'cel', k: t.k, c, s, licht: !!G.q.simpel })
      : cel(t, c, s);
};
const afst = (ix, iy, x, z) => {
  const dx = Math.max(ix * TEGEL - x, 0, x - (ix + 1) * TEGEL),
    dz = Math.max(-(iy + 1) * TEGEL - z, 0, z + iy * TEGEL);
  return Math.hypot(dx, dz);
};
const mislukt = new Map();
let geladen = false; // tegels die niet binnenkomen: hoe vaak geprobeerd en tot wanneer overslaan
// ---- een tegel die niet binnenkomt laat geen donker gat met zwevende bomen achter, maar een effen vlak op de hoogte van de buren; alles wat daar van de hele stad al stond gaat zolang weg
/** iets weghalen boven zo'n vlak: f(x0, x1, z0, z1) haalt het weg en geeft een functie terug die het weer neerzet */
export const opGat = [];
opGat.push((x0, x1, z0, z1) => {
  const L = [];
  for (const s of G.scatters || [])
    for (const l of s.c.values())
      for (const q of l)
        if (!q.uit && q[0] >= x0 && q[0] < x1 && q[2] >= z0 && q[2] < z1) {
          q.uit = 1;
          L.push(q);
          s.x = 1e9;
        }
  return () => {
    for (const q of L) q.uit = 0;
    for (const s of G.scatters || []) s.x = 1e9;
  };
});
let gatMat;
/** de grove hoogtekaart zonder uitschieters van sloten en taluds */
const vlakH = (x, z) => {
  const a = [];
  for (let i = -40; i <= 40; i += 40) for (let j = -40; j <= 40; j += 40) a.push(grofT(x + i, z + j));
  return a.sort((p, q) => p - q)[4];
};
/** het vlak spannen tussen zijn vier randen: waar een buurtegel ligt diens hoogte (maar geen sloot mee naar binnen), anders de grove kaart */
function vormGat(g) {
  const x0 = g.ix * TEGEL,
    z0 = -(g.iy + 1) * TEGEL,
    N = 125,
    E = TEGEL,
    h = (x, z, bx, bz) => {
      const m = vlakH(x, z);
      return tegelOp(bx, bz) ? Math.max(terrain(bx, bz), m - 0.3) : m;
    },
    n = [],
    s = [],
    w = [],
    o = [];
  for (let k = 0; k <= N; k++) {
    const d = (k * E) / N;
    n.push(h(x0 + d, z0, x0 + d, z0 - 1));
    s.push(h(x0 + d, z0 + E, x0 + d, z0 + E + 1));
    w.push(h(x0, z0 + d, x0 - 1, z0 + d));
    o.push(h(x0 + E, z0 + d, x0 + E + 1, z0 + d));
  }
  const c00 = (n[0] = w[0] = (n[0] + w[0]) / 2),
    c10 = (n[N] = o[0] = (n[N] + o[0]) / 2),
    c01 = (s[0] = w[N] = (s[0] + w[N]) / 2),
    c11 = (s[N] = o[N] = (s[N] + o[N]) / 2);
  const op = (a, u) => {
      const i = Math.min(N - 1, (u * N) | 0),
        f = u * N - i;
      return a[i] * (1 - f) + a[i + 1] * f;
    },
    H = (u, v) =>
      op(n, u) * (1 - v) +
      op(s, u) * v +
      op(w, v) * (1 - u) +
      op(o, v) * u -
      (c00 * (1 - u) * (1 - v) + c10 * u * (1 - v) + c01 * (1 - u) * v + c11 * u * v);
  const kl = v => Math.min(1, Math.max(0, v));
  for (let j = 0; j < 127; j++)
    for (let i = 0; i < 127; i++)
      g.hoogte[j * 127 + i] = Math.round(H(kl(((i - 0.5) * 2) / E), kl(((j - 0.5) * 2) / E)) * 100);
  const P = g.m.geometry.attributes.position;
  for (let j = 0, q = 0; j <= N; j++)
    for (let i = 0; i <= N; i++, q++) P.setXYZ(q, x0 + (i * E) / N, H(i / N, j / N), z0 + (j * E) / N);
  P.needsUpdate = true;
  g.m.geometry.computeVertexNormals();
  g.m.geometry.computeBoundingSphere();
}
const zetMasker = (ix, iy, v) => {
  masker.image.data[(iy - TY0) * TNX + ix - TX0] = v;
  masker.needsUpdate = true;
};
function maakGat(ix, iy) {
  const k = tk(ix, iy);
  if (GAT.has(k) || TG.has(k)) return;
  const N = 125,
    I = new Uint16Array(N * N * 6);
  for (let j = 0, q = 0; j < N; j++)
    for (let i = 0; i < N; i++, q += 6) {
      const a = j * (N + 1) + i;
      I.set([a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2], q);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array((N + 1) ** 2 * 3), 3));
  geo.setIndex(new T.BufferAttribute(I, 1));
  const m = new T.Mesh(geo, (gatMat ||= new T.MeshStandardMaterial({ color: 0x77756f, roughness: 1, metalness: 0 })));
  m.matrixAutoUpdate = false;
  m.receiveShadow = true;
  m.layers.enable(1);
  m.layers.enable(4);
  const g = { ix, iy, m, hoogte: new Int16Array(127 * 127) };
  vormGat(g);
  scene.add(m);
  GAT.set(k, g);
  zetMasker(ix, iy, 254); /* de verre grond en verre stad wijken */
  const x0 = ix * TEGEL,
    z0 = -(iy + 1) * TEGEL;
  g.terug = opGat.map(f => f(x0, x0 + TEGEL, z0, z0 + TEGEL));
  G.schaduwNu = 1;
}
function wisGat(k) {
  const g = GAT.get(k);
  if (!g) return;
  GAT.delete(k);
  scene.remove(g.m);
  g.m.geometry.dispose();
  for (const f of g.terug) f?.();
  zetMasker(g.ix, g.iy, 0);
}
/** een buur kwam of ging: de randen van de vlakken ernaast opnieuw */
const buurGat = (ix, iy) => {
  if (GAT.size)
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const g = GAT.get(tk(ix + a, iy + b));
      if (g) vormGat(g);
    }
};
const straks = [];
let spreid = false,
  rust = 0; // spreiden tijdens het spelen: elk beeld hooguit een deel van een tegel naar de videokaart
function plaats(t) {
  const k = tk(t.ix, t.iy);
  if (TG.has(k)) return;
  wisGat(k);
  geladen = true;
  t.k = k;
  t.m = [];
  TG.set(k, t);
  dichtBrug(t);
  buurGat(t.ix, t.iy);
  const y = g => new T.Sphere(new T.Vector3(0, (g.y0 + g.y1) / 2, 0), Math.hypot(g.r * 1.42, (g.y1 - g.y0) / 2)),
    mesh = (g, delen, mat) => {
      const q = woorden(g.v, g.ix, delen);
      q.boundingSphere = y(g);
      const m = new T.Mesh(q, mat);
      m.position.set(t.ox, 0, t.oz);
      m.updateMatrix();
      m.matrixAutoUpdate = false;
      m.receiveShadow = true;
      m.layers.enable(1);
      m.layers.enable(4);
      scene.add(m);
      t.m.push(m);
      return m;
    };
  if (t.grond)
    mesh(
      t.grond,
      [
        ['position', 2],
        ['normal', 2],
      ],
      groundMat
    );
  if (t.pand) {
    const m = mesh(
      t.pand,
      [
        ['position', 3],
        ['normal', 3],
      ],
      bldMat
    );
    m.castShadow = true;
    if (spreid) {
      m.visible = false;
      straks.push(m);
    }
  }
  if (t.muur)
    for (let i = 0; i < t.muur.length; i += 6) {
      const s = t.muur.subarray(i, i + 6);
      s.pand = true; // een gevel: daar kan een gat in (effect/breuk.js)
      addSeg(s, k);
    }
  masker.image.data[(t.iy - TY0) * TNX + t.ix - TX0] = 255;
  masker.needsUpdate = true;
  for (const f of opTegel) f(t);
  if (later.length) kijkLater();
  if (!spreid || afst(t.ix, t.iy, G.eye.x, G.eye.z) < 200) G.schaduwNu = 1;
  /* verre tegels wachten op de gewone schaduwbeurt */ t.grond && (t.grond.v = t.grond.ix = null);
}
function ruimOp(t) {
  for (const m of t.m) {
    scene.remove(m);
    m.geometry.dispose();
  }
  wegSeg(t.k);
  for (const f of afTegel) f(t);
  TG.delete(t.k);
  if (t.via && t.wIdx >= 0 && POOL[t.wIdx]) POOL[t.wIdx].w.postMessage({ soort: 'weg', k: t.k });
  zetMasker(t.ix, t.iy, 0);
  buurGat(t.ix, t.iy);
}
/** iets neerzetten zodra de grond op die plek en rondom precies bekend is (tegels komen onderweg pas binnen); f mag een generator zijn */
const later = [];
/** voert f uit zodra de tegels rond x, z geladen zijn */
export function bij(x, z, f, r = 40) {
  const n = new Set();
  for (const a of [-r, r])
    for (const b of [-r, r]) n.add(tk(Math.floor((x + a) / TEGEL), Math.floor(-(z + b) / TEGEL)));
  later.push({ n: [...n], f, x, z });
  kijkLater();
}
function kijkLater() {
  for (let i = later.length - 1; i >= 0; i--) {
    const l = later[i];
    if (!l.n.every(k => TG.has(k) || !bestaat.has(k))) continue;
    later.splice(i, 1);
    taak(
      (function* () {
        const g = l.f();
        if (g?.next) yield* g;
      })(),
      null,
      l
    );
  }
}
/** zorgen dat de tegels rond een punt er staan; nu = alles meteen plaatsen */
const tegelBytes = t =>
  (t.grond?.v?.byteLength || 0) +
  (t.grond?.ix?.byteLength || 0) +
  (t.pand?.v?.byteLength || 0) +
  (t.pand?.ix?.byteLength || 0);
/** laadt en ruimt tegels rond x, z op en geeft terug hoeveel er nog komen */
export function stroom(x, z, nu) {
  if (!nu) vakStap(x, z);
  const vx = G.pl?.vx || 0,
    vz = G.pl?.vz || 0;
  // Max 250 m vooruitkijken + extra laadstraal op grotere vlieghoogte (naar johnfewell/slop-toronto, MIT)
  // In het vliegtuig schuift het laadgebied ver naar voren (je kijkt vooruit) en is het maar iets groter: verder weg staat de eenvoudige verre stad
  const lucht = !nu && G.pl?.mode === 'plane',
    sp = Math.hypot(vx, vz),
    lk = nu ? 0 : lucht ? Math.min(300, sp * 3.5) : Math.min(120, sp * 1.5),
    lkF = sp > 0.1 ? lk / sp : 0;
  const px = x + vx * lkF,
    pz = z + vz * lkF;
  const altBonus = lucht ? Math.max(0, Math.min(60, (G.pl.y - 20) * 1.5)) : 0;
  const R = (G.nabij || G.q?.nabij || 330) + altBonus,
    r = Math.ceil(R / TEGEL),
    cx = Math.floor(px / TEGEL),
    cy = Math.floor(-pz / TEGEL),
    L = [],
    rx = r + Math.ceil(Math.max(0, lk + 120 - R) / TEGEL);
  for (let i = -rx; i <= rx; i++)
    for (let j = -rx; j <= rx; j++) {
      const ix = cx + i,
        iy = cy + j,
        k = tk(ix, iy);
      if (!bestaat.has(k) || TG.has(k) || bezig.has(k) || mislukt.get(k)?.tot > performance.now()) continue;
      const d = afst(ix, iy, px, pz);
      if (d < R) L.push([d, ix, iy, k]);
      else if (lk && afst(ix, iy, x, z) < 120) L.push([0, ix, iy, k]);
    }
  L.sort((a, b) => a[0] - b[0]);
  const maxB = nu ? 14 : lucht ? 4 : G.desktop || G.qn === 'ultra' ? 8 : 4;
  for (const [, ix, iy, k] of L) {
    if (bezig.size >= maxB) break;
    bezig.add(k);
    haal(`t/${ix}_${iy}`).then(
      t => {
        mislukt.delete(k);
        klaar.push(t);
      } /* blijft in bezig tot hij staat, anders wordt hij nog eens gevraagd */,
      e => {
        console.warn('tegel', ix, iy, e);
        maakGat(ix, iy);
        const m = mislukt.get(k) || { n: 0, tot: 0 };
        mislukt.set(k, m);
        if (++m.n < 3) setTimeout(() => bezig.delete(k), 1500 * m.n);
        else {
          /* opgeven: een gat in de kaart, later nog eens kijken */ m.tot =
            performance.now() + Math.min(120, 30 * (m.n - 2)) * 1000;
          bezig.delete(k);
        }
      }
    );
  }
  if (klaar.length > 1) klaar.sort((a, b) => afst(a.ix, a.iy, x, z) - afst(b.ix, b.iy, x, z));
  // Upload-bytebudget per beeld (altijd minstens 1 tegel)
  const budget = nu ? 1e9 : G.desktop ? 3.5e6 : 1.5e6;
  let used = 0,
    placed = 0;
  // eerst de gebouwen van de vorige tegel tonen (dan pas gaan ze naar de videokaart); zolang dat loopt komt er geen nieuwe bij
  const bezet = !nu && straks.length > 0;
  if (nu) {
    for (const m of straks) m.visible = true;
    straks.length = 0;
  } else if (bezet) straks.shift().visible = true;
  spreid = !nu;
  if (rust > 0) rust--;
  while (klaar.length && (nu || (!bezet && !rust && (placed === 0 || used < budget)))) {
    const t = klaar.shift();
    bezig.delete(tk(t.ix, t.iy));
    if (afst(t.ix, t.iy, x, z) < R + 220 || afst(t.ix, t.iy, px, pz) < R + 90) {
      used += tegelBytes(t);
      plaats(t);
      placed++;
      if (lucht) rust = 3;
    }
    if (!nu && placed >= (lucht ? 1 : G.desktop ? 3 : 2)) break;
  }
  spreid = false;
  // weg mag alleen wat ver van jou én van het punt vooruit ligt, anders wordt een net geladen tegel meteen weer opgeruimd
  for (const t of TG.values())
    if (afst(t.ix, t.iy, x, z) > R + 150 && afst(t.ix, t.iy, px, pz) > R + 150) {
      ruimOp(t);
      break;
    }
  for (const [k, g] of GAT)
    if (afst(g.ix, g.iy, x, z) > R + 150 && afst(g.ix, g.iy, px, pz) > R + 150) {
      wisGat(k);
      break;
    }
  return L.length + bezig.size;
}
/** wachten tot alles rond een punt geladen is, maar nooit eindeloos: wat dan ontbreekt komt later. Alleen als er nog nooit een tegel kwam is het een fout */
export async function stroomKlaar(x, z) {
  await vakKlaar(x, z);
  const tot = performance.now() + (geladen ? 20000 : 60000);
  while (stroom(x, z, true) && performance.now() < tot) await new Promise(r => setTimeout(r, 15));
  if (!geladen && mislukt.size) throw new Error('geen enkele tegel kwam binnen');
}
