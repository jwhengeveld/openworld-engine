// Telefoonstand: grote vaste modellen (een heel gebouw of een markt in een stuk) in vakken knippen, zodat wat naast of achter je staat niet wordt getekend, en onderdelen van een paar beeldpunten weglaten.
// De hoekpunten blijven op de videokaart staan waar ze stonden; ieder vak krijgt een eigen lijst driehoeken, van grote naar kleine onderdelen. Verder weg tekenen is dan alleen: eerder stoppen in die lijst.
import * as T from 'three';
import { G, TG, tk } from '../kern/core.js';
import { eerst } from '../kern/geheugen.js';
import { SOORTEN, VAK, maat, vakknip } from './vakknip.js';
const KLEIN = 6000,
  delen = [],
  gezien = new WeakSet(),
  P = new T.Vector3();
let beurt = 0,
  vorig = 0,
  begonnen = false;
const rij = new Set();
/** de hoekpunten van een grondtegel uitpakken: zie vBegin van de grond in world.js */ function los(a) {
  const S = new Int16Array(a.array.buffer, a.array.byteOffset, a.array.length * 2),
    n = a.count,
    st = a.data.stride * 2,
    o = new Float32Array(n * 3);
  for (let i = 0, k = 0; i < n; i++, k += st) {
    o[i * 3] = S[k] / 100;
    o[i * 3 + 1] = S[k + 2] / 100;
    o[i * 3 + 2] = -S[k + 1] / 100;
  }
  return o;
}
/** een model in vakken knippen; het rekenwerk staat in vakknip.js, want de hulpdraden doen het ook */
function knip(g, water) {
  const A = g.attributes.position,
    grond = !(A.array instanceof Float32Array);
  g.boundingSphere || g.computeBoundingSphere();
  const { center: c, radius: r } = g.boundingSphere;
  return alsVakken(
    g,
    vakknip(
      g.index.array,
      grond ? los(A) : A.array,
      grond ? 3 : A.isInterleavedBufferAttribute ? A.data.stride : A.itemSize,
      grond ? 0 : A.offset || 0,
      grond ? 84 : water ? 640 : r > VAK ? VAK : 1e6,
      c.x,
      c.z,
      grond
    )
  );
}
/** de stukken van vakknip als modellen die hun hoekpunten met g delen */
const alsVakken = (g, L) =>
  L.map(v => {
    const h = new T.BufferGeometry();
    for (const k in g.attributes) h.setAttribute(k, g.attributes[k]);
    h.setIndex(new T.BufferAttribute(v.I, 1));
    h.boundingBox = new T.Box3(new T.Vector3(...v.b), new T.Vector3(...v.b.slice(3)));
    h.boundingSphere = h.boundingBox.getBoundingSphere(new T.Sphere());
    h.userData.tot = v.tot;
    return h;
  });
/** een nieuw model waarvan een hulpdraad de stukken al maakte */
export function zetVakken(m, L) {
  m.geometry.userData.vakken = alsVakken(m.geometry, L);
  deel(m);
}
/** een model grover maken: hoekpunten die in hetzelfde blokje van `cel` meter vallen worden er een. Voor ronde, dichte vormen zoals dieren; dunne stangen verdwijnen ervan */
export function vergroof(g, cel) {
  const p = g.attributes.position,
    n = p.count,
    wie = new Map(),
    naar = new Uint32Array(n),
    I = g.index.array,
    uit = [];
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(p.getX(i) / cel)},${Math.round(p.getY(i) / cel)},${Math.round(p.getZ(i) / cel)}`,
      a = wie.get(k);
    if (a === undefined) wie.set(k, i);
    naar[i] = a ?? i;
  }
  for (let i = 0; i < I.length; i += 3) {
    const a = naar[I[i]],
      b = naar[I[i + 1]],
      c = naar[I[i + 2]];
    if (a !== b && b !== c && a !== c) uit.push(a, b, c);
  }
  g.setIndex(new T.BufferAttribute(new I.constructor(uit), 1));
  return g;
}
/** de verre stad per tegel van 250 m: wat buiten beeld of achter de kijker ligt valt dan weg. Zeven woorden per hoekpunt, het laatste is de tegel */
export function verPerTegel(g, mat) {
  const I = g.index.array,
    W = g.attributes.aT.data.array,
    S = new Int16Array(W.buffer, W.byteOffset, W.length * 2),
    per = new Map();
  for (let i = 0; i < I.length; i += 3) {
    const t = W[I[i] * 7 + 6];
    let q = per.get(t);
    if (!q) per.set(t, (q = { I: [], a: 1e9, b: -1e9 }));
    for (let k = 0; k < 3; k++) {
      const y = S[I[i + k] * 14 + 2];
      q.I.push(I[i + k]);
      if (y < q.a) q.a = y;
      if (y > q.b) q.b = y;
    }
  }
  return [...per].map(([t, q]) => {
    const h = new T.BufferGeometry(),
      x = (t & 255) - 128,
      y = (t >>> 8) - 128;
    for (const k in g.attributes) h.setAttribute(k, g.attributes[k]);
    h.setIndex(new T.BufferAttribute(new I.constructor(q.I), 1));
    h.boundingSphere = new T.Sphere(
      new T.Vector3((x + 0.5) * 250, (q.a + q.b) / 200, -(y + 0.5) * 250),
      Math.hypot(200, (q.b - q.a) / 200)
    );
    const m = new T.Mesh(h, mat);
    m.userData.hoog = Math.max(6, (q.b - q.a) / 100);
    m.userData.k = tk(x, y);
    return m;
  });
}
/** staan de gegevens nog in het werkgeheugen? geheugen.js laat ze los zodra ze op de videokaart staan */ const vol =
  g => g.index.array.length >= g.index.count && g.attributes.position.array.length > 0;
/** kan dit model in vakken? Alleen vaste modellen met gewone hoekpunten */
const kan = m =>
  m.isMesh &&
  !m.isVeel &&
  !m.isInstancedMesh &&
  !m.isSkinnedMesh &&
  !gezien.has(m) &&
  m.geometry.index?.count > KLEIN * 3 &&
  vol(m.geometry) &&
  (m.geometry.attributes.position.array instanceof Float32Array || m.material === G.groundMat) &&
  !m.geometry.isInstancedBufferGeometry &&
  !m.geometry.groups.length &&
  m.geometry.drawRange.count === Infinity &&
  !Array.isArray(m.material) &&
  !m.material.transparent &&
  (m.geometry.boundingSphere || (m.geometry.computeBoundingSphere(), m.geometry.boundingSphere)).radius <
    (/^water/.test(m.material.ng?.id) ? 2000 : 200);
const veel = [];
/** van een model dat vaak voorkomt alleen de volgorde veranderen: grote onderdelen eerst */
function orden(m) {
  gezien.add(m);
  const g = m.geometry,
    k = new T.BufferGeometry();
  if (
    !(g.index?.count > 2700) ||
    !g.attributes.aRM ||
    !vol(g) ||
    !(g.attributes.position.array instanceof Float32Array)
  )
    return;
  k.setAttribute('position', g.attributes.position);
  k.setIndex(g.index);
  k.boundingSphere = new T.Sphere(P.set(0, 0, 0), 1);
  const [h] = knip(k);
  g.index.array.set(h.index.array);
  g.index.needsUpdate = true; /* dezelfde lijst, want hij staat al op de videokaart */
  m.userData.tot = h.userData.tot;
  veel.push(m);
}
function deel(m) {
  const t0 = performance.now();
  gezien.add(m);
  const g = m.geometry,
    H = (g.userData.vakken ||= knip(g, /^water/.test(m.material.ng?.id)));
  g.setDrawRange(0, 0);
  g.addEventListener('dispose', () => {
    for (const h of H) h.dispose();
    g.userData.vakken = null;
  });
  for (const h of H) {
    const k = new T.Mesh(h, m.material);
    k.matrixAutoUpdate = false;
    k.layers.mask = m.layers.mask;
    k.renderOrder = m.renderOrder;
    k.receiveShadow = m.receiveShadow;
    k.frustumCulled = m.frustumCulled;
    k.userData = m.userData;
    gezien.add(k);
    m.add(k);
    k.updateMatrixWorld(true);
    delen.push(k);
  }
  m.layers.mask = 0; /* zelf niets meer tekenen; de kinderen wel */
  G.deelMs = (G.deelMs || 0) + performance.now() - t0;
}
/** alles wat er nu staat in vakken knippen; tijdens het laden, want een groot gebouw kost een paar tellen van een trage telefoon */
export function deelAlles(scene) {
  if (!G.q.simpel) return;
  const L = [];
  scene.traverse(m => {
    if (m.isVeel) {
      if (!gezien.has(m)) orden(m);
    } else if (kan(m)) L.push(m);
  });
  for (const m of L) deel(m);
  return L.length;
}
/** Hoogstens zoveel driehoeken per beeld. Dat is niet alleen snelheid: een telefoonchip bewaart alle driehoeken van een beeld in een vast stuk geheugen, en op een Mali-chip valt met WebGPU boven ruim anderhalf miljoen de rest van het beeld gewoon weg (de straat of de lucht wordt zwart). `grof` schuift de grens voor klein spul mee. */
const MEEST = 1e6;
let grof = 1;
/** elk beeld een zesde van de vakken nalopen, en af en toe kijken of er iets nieuws staat */
export function updateAfstand(scene, cam, r) {
  if (!begonnen) {
    begonnen = true;
    deelAlles(scene);
    eerst.f = m => {
      if (!kan(m)) return false;
      rij.add(m);
      return true;
    };
  }
  const nu = performance.now();
  if (nu - vorig > 1000) {
    vorig = nu;
    for (let i = delen.length - 1; i >= 0; i--) {
      let o = delen[i];
      while (o.parent) o = o.parent;
      if (o !== scene) delen.splice(i, 1);
    }
  }
  for (const m of rij) {
    rij.delete(m);
    if (kan(m)) deel(m);
    if (performance.now() - nu > 9) break;
  }
  const e = cam.matrixWorld.elements;
  beurt = (beurt + 1) % 6;
  if (beurt === 0) {
    const n = r.drie || 0;
    if (n > MEEST) grof = Math.min(8, grof * (n > MEEST * 1.3 ? 1.4 : 1.12));
    else if (n < MEEST * 0.8) grof = Math.max(1, grof * 0.97);
  }
  for (let i = beurt; i < delen.length; i += 6) {
    const k = delen[i],
      h = k.geometry,
      b = h.boundingSphere,
      d =
        P.copy(b.center)
          .applyMatrix4(k.matrixWorld)
          .distanceTo(T_.set(e[12], e[13], e[14])) - b.radius,
      klein = Math.max(0, d) * 0.011 * grof;
    let s = SOORTEN - 1;
    while (s > 0 && maat(s) < klein) s--;
    const n = h.userData.tot[s];
    k.visible = n > 0;
    h.drawRange.count = n;
  }
  for (let i = beurt; i < veel.length; i += 6) {
    const m = veel[i],
      M = m.A,
      n = m.count;
    if (!n) continue;
    let d = 1e12;
    for (let k = 0; k < n; k++) {
      const o = k * 16;
      d = Math.min(d, (M[o + 12] - e[12]) ** 2 + (M[o + 13] - e[13]) ** 2 + (M[o + 14] - e[14]) ** 2);
    }
    const klein = Math.max(0, Math.sqrt(d) - 3) * 0.011 * grof;
    let s = SOORTEN - 1;
    while (s > 0 && maat(s) < klein) s--;
    m.geometry.drawRange.count = Math.max(3, m.userData.tot[s]);
  }
  // de verre stad: alleen huizen die van hier hoger zijn dan een paar beeldpunten, en niet waar de echte tegel al staat
  if (G.ver && beurt === 0)
    for (const m of G.ver) {
      const b = m.geometry.boundingSphere,
        d = Math.hypot(b.center.x - e[12], b.center.z - e[14]) - 200;
      m.visible =
        !TG.has(m.userData.k) &&
        m.userData.hoog + Math.max(0, e[13] - 15) * 0.5 > d * 0.011 * Math.min(2.2, Math.sqrt(grof));
    }
  // verre bomen net zo; de donkere vlekken onder de bomen zijn alleen van dichtbij te zien
  if (beurt === 3) {
    const hoger = Math.max(0, e[13] - 15);
    for (const m of G.bos || []) m.visible = van(m, e) < 1700 + hoger * 60;
    if (G.grass) G.grass.layers.mask = G.grass.children[0].layers.mask = hoger > 12 ? 0 : 1;
    for (const m of G.vlekken || []) m.visible = van(m, e) < 40;
    /* van hoog boven de stad is het spoor een zwarte streep */ const laag = hoger < 150;
    for (const m of G.spoor || []) m.visible = laag && van(m, e) < (m.isLine ? 160 : 260) + hoger * 4;
    for (const m of G.spoorbed || []) m.visible = laag && van(m, e) < 260 + hoger * 4;
  }
}
const T_ = new T.Vector3(),
  van = (m, e) => {
    const b = m.geometry.boundingSphere;
    return b ? Math.hypot(b.center.x - e[12], b.center.z - e[14]) - b.radius : 0;
  };
