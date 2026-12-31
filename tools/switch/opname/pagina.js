// Draait in het spel zelf (via opnemen.mjs): schrijft op wat de kleine tekenaar op een plek tekent, met de gegevens zoals ze op de videokaart staan.
// Alles krijgt een nummer naar inhoud, dus wat op twee plekken hetzelfde is komt er één keer in.
/** bewegende dingen: die zet de Switch zelf neer */
const LOS = /^(wagen|wagenglas|mens|dier|tramx|tramg|trami|treinbak|treinbinnen|treinglas|overweg|kiel|naam|grass|vrij\d|spul)/;
const S = () => NG.G.R.snel;
/** 64 bits over de inhoud, als tekst */
function som(a) {
  const n = a.byteLength >> 2,
    w = new Uint32Array(a.buffer, a.byteOffset, n);
  let h = 0x811c9dc5 ^ a.byteLength,
    k = 0x9e3779b9;
  for (let i = 0; i < n; i++) {
    h = Math.imul(h ^ w[i], 0x01000193);
    h ^= h >>> 15;
    k = Math.imul(k + w[i], 0x85ebca6b);
    k ^= k >>> 13;
  }
  for (let i = n * 4; i < a.byteLength; i++) h = Math.imul(h ^ a[i], 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0') + (k >>> 0).toString(16).padStart(8, '0');
}
const somT = t => som(new TextEncoder().encode(t.padEnd(Math.ceil(t.length / 4) * 4)));
/** stuur een stuk gegevens naar de schrijver */
async function stuur(soort, id, data, extra = '') {
  for (let i = 0; i < 5; i++)
    try {
      const r = await fetch(`${OPNAME}/${soort}/${id}${extra}`, { method: 'POST', body: data });
      if (r.ok) return;
    } catch {}
  throw new Error('schrijver antwoordt niet');
}
const er = new Set(),
  wacht = [];
/** hooguit vier tegelijk: een browser breekt anders verbindingen af */
const rijtje = [];
let bezig = 0;
const volgende = () => {
  while (bezig < 4 && rijtje.length) {
    const [f, ok, nee] = rijtje.shift();
    bezig++;
    f().then(ok, nee).finally(() => (bezig--, volgende()));
  }
};
const zend = (soort, id, data, extra) => {
  const k = soort + id;
  if (er.has(k)) return;
  er.add(k);
  wacht.push(new Promise((ok, nee) => (rijtje.push([() => stuur(soort, id, data, extra), ok, nee]), volgende())));
};

// ---- gegevensrijen en platen
const BUF = new WeakMap();
function rijVan(d) {
  let q = BUF.get(d);
  if (q && q.v === d.version) return q.id;
  const T = S(),
    gl = T.gl;
  let a = d.array;
  if (!a.length) {
    const b = T.bufs.get(d);
    if (!b) return null;
    a = new Uint8Array(b.n);
    gl.bindBuffer(gl.COPY_READ_BUFFER, b.b);
    gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, a);
    gl.bindBuffer(gl.COPY_READ_BUFFER, null);
  }
  const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength),
    id = som(u.byteOffset & 3 ? u.slice() : u);
  BUF.set(d, { v: d.version, id });
  zend('rij', id, u.slice());
  return id;
}
const PLAAT = new WeakMap();
let fbo = null;
/** leest een plaat terug van de videokaart; drijvende getallen blijven dat */
export function plaatVan(t, krimp = 0) {
  if (!t) return null;
  const T = S(),
    gl = T.gl,
    g = T.plaat(t);
  if (!g) return null;
  let q = PLAAT.get(t);
  if (q && q.v === t.version && !t.isRenderTargetTexture) return q.id;
  const kubus = !!t.isCubeTexture,
    lagen = !!(t.isDataArrayTexture || t.isArrayTexture),
    doel = kubus ? gl.TEXTURE_CUBE_MAP : lagen ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D,
    par = n => gl.getTexParameter(doel, gl[n]);
  T.vuil = true;
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(doel, g);
  const B = (T.r.backend.get(t).textureDescriptorGPU || {}),
    i = t.image || {},
    P = { min: par('TEXTURE_MIN_FILTER'), mag: par('TEXTURE_MAG_FILTER'), s: par('TEXTURE_WRAP_S'), t: par('TEXTURE_WRAP_T') };
  fbo ||= gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  // de echte maat staat niet altijd meer in three: vraag het de videokaart door te proberen
  const W = B.width || i.width || i.naturalWidth || 1,
    H = B.height || i.height || i.naturalHeight || 1,
    drijf = t.type === 1015 || t.type === 1016,
    een = t.format === 1028,
    delen = [];
  const M = globalThis.PLAATMAAT?.get(g) || [W, H, i.depth || 0, 0],
    D = lagen ? M[2] || 1 : 1;
  for (let l = 0; l < D; l++) {
    if (lagen) gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, g, 0, l);
    else gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, g, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      console.warn('plaat niet leesbaar', t.name, t.format, t.type);
      return null;
    }
    const p = drijf ? new Float32Array(M[0] * M[1] * 4) : new Uint8Array(M[0] * M[1] * 4);
    gl.readPixels(0, 0, M[0], M[1], gl.RGBA, drijf ? gl.FLOAT : gl.UNSIGNED_BYTE, p);
    delen.push(p);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(doel, null);
  T.vast = [];
  const u = new Uint8Array(delen.reduce((a, p) => a + p.byteLength, 0));
  let o = 0;
  for (const p of delen) (u.set(new Uint8Array(p.buffer), o), (o += p.byteLength));
  const kop = { w: M[0], h: M[1], d: lagen ? D : 0, vorm: M[3], drijf: +drijf, een: +een, twee: +(t.format === 1030), srgb: +(t.colorSpace === 'srgb'), mip: +!!t.generateMipmaps, ...P, naam: t.name || '' },
    id = som(u) + somT(JSON.stringify(kop)).slice(0, 4);
  PLAAT.set(t, { v: t.version, id });
  zend('plaat', id, u, '?' + encodeURIComponent(JSON.stringify(kop)));
  return id;
}

// ---- programma's, stoffen en dingen
const waarde = v => (v == null ? null : typeof v === 'number' || typeof v === 'boolean' ? [+v] : v.elements ? [...v.elements] : v.isColor ? [v.r, v.g, v.b] : v.toArray ? v.toArray() : Array.isArray(v) && typeof v[0] === 'object' ? v.flatMap(q => q.toArray()) : [...v]);
const waarden = (L, f) => {
  const w = {},
    p = {};
  for (const q of L) {
    const [u, v] = f(q);
    /* welke tegels er staan weet de Switch zelf */ if (v?.isTexture && v.image?.data && v.image.width < 64 && v.version > 2) p[u.naam] = 'masker';
    else if (u.vak !== undefined) p[u.naam] = plaatVan(v);
    else w[u.naam] = waarde(v);
  }
  return { w, p };
};
const PROG = new Map();
/** de bron van een programma; T.perBron heeft de tekst als sleutel */
function programmaVan(p) {
  if (PROG.has(p.p)) return PROG.get(p.p);
  let bron = '';
  for (const [k, v] of S().perBron) if (v.p === p.p) bron = k;
  const i = bron.indexOf('#version', 5),
    id = somT(bron);
  zend('programma', id, JSON.stringify({ sleutel: p.sleutel, vs: bron.slice(0, i), fs: bron.slice(i), A: p.A.map(a => [a[0], a[1], +a[2]]), U: p.U.map(u => [u.naam, u.s]) }));
  PROG.set(p.p, id);
  return id;
}
/** alles over één ding; per = ook de rijen die per stuk gaan */
export function ding(o, m, groep, per = true) {
  const T = S(),
    p = T.programma(o, m);
  if (!p) return null;
  if (!p.vast) (T.watVeranderde(NG.G.R.cam), T.gl.useProgram(p.p), T.perBeeld(p, NG.G.R.cam), (T.vuil = true));
  const g = o.geometry,
    A = [];
  for (const [naam, plek, heel] of p.A) {
    let a = g.attributes[naam],
      los = 0;
    if (o.isInstancedMesh) {
      if (naam.startsWith('iM')) ((a = o.instanceMatrix), (los = 1 + +naam[2]));
      else if (naam === 'iKl') a = o.instanceColor;
    }
    if (naam === 'color' && !(o.material.vertexColors ?? o.material[0]?.vertexColors) && !o.material.bron) a = null;
    if (!a) continue;
    const d = a.isInterleavedBufferAttribute ? a.data : a,
      b = d.array.BYTES_PER_ELEMENT,
      stuk = !!(los || a.isInstancedBufferAttribute || d.isInstancedInterleavedBuffer);
    if (stuk && !per) {
      A.push({ naam, plek, stuk: 1, n: los ? 4 : a.itemSize });
      continue;
    }
    A.push({ naam, plek, heel: +heel, stuk: +stuk, rij: rijVan(d), n: los ? 4 : a.itemSize, soort: d.array.constructor.name.replace('Array', ''), norm: +!!a.normalized, stap: a.isInterleavedBufferAttribute ? d.stride * b : los ? 64 : a.itemSize * b, van: los ? (los - 1) * 16 : (a.offset || 0) * b });
  }
  const ix = g.index,
    dr = g.drawRange,
    tot = g.userData.tot || (o.isVeel && o.userData.tot) || null,
    alle = ix ? ix.count : g.attributes.position?.count || 0,
    van = Math.max(tot ? 0 : dr.start, groep ? groep.start : 0),
    eind = Math.min(alle, tot ? alle : dr.start + dr.count, groep ? groep.start + groep.count : Infinity);
  if (!g.boundingSphere && g.attributes.position) g.computeBoundingSphere();
  const b = g.boundingSphere,
    eigen = waarden(p.vast, ([u, e]) => [u, e.value]),
    stof = waarden(p.perStof, ([u, f]) => [u, f(m)]),
    dingw = waarden(p.perDing, ([u, f]) => [u, f({ object: o, material: m })]);
  return {
    prog: programmaVan(p),
    sleutel: p.sleutel.split('|')[0],
    A,
    ix: ix ? { rij: rijVan(ix), b: ix.array.BYTES_PER_ELEMENT } : null,
    van,
    n: eind - van,
    tot: tot ? [...tot] : null,
    lijn: o.isLineSegments ? 1 : o.isLine ? 2 : o.isPoints ? 3 : 0,
    bol: b ? [b.center.x, b.center.y, b.center.z, b.radius] : null,
    knip: +!!o.frustumCulled,
    M: [...o.matrixWorld.elements],
    orde: o.renderOrder,
    w: { ...eigen.w, ...stof.w, ...dingw.w },
    p: { ...eigen.p, ...stof.p, ...dingw.p },
    kant: m.side === 2 ? 0 : m.side === 1 ? 2 : 1,
    meng: !m.transparent ? 0 : m.blending === 2 ? 2 : m.blending === 5 && m.blendSrc === 201 ? 3 : 1,
    diep: m.depthTest === false ? 0 : 1,
    schrijf: m.depthWrite === false ? 0 : 1,
    off: m.polygonOffset ? [m.polygonOffsetFactor, m.polygonOffsetUnits] : null,
    stuks: g.isInstancedBufferGeometry ? (Number.isFinite(g.instanceCount) ? g.instanceCount : 0) : o.isInstancedMesh ? o.count : 0,
    hoog: o.userData.hoog || 0,
    tegel: o.userData.hoog && o.userData.k !== undefined ? o.userData.k : null,
  };
}

// ---- een plek opnemen
const VEEL = new Map(),
  DING = new Set();
/** alles wat nu te zien is, ook achter de camera: [model, stof, groep] */
function alles() {
  const T = S(),
    L = [],
    oud = T.doeMee;
  T.doeMee = o => {
    const g = o.geometry,
      m = o.material;
    if (!m || (o.isVeel && !g.instanceCount) || (o.isInstancedMesh && !o.count) || (g.drawRange.count === 0 && !g.userData.tot)) return;
    if (Array.isArray(m)) for (const q of g.groups) m[q.materialIndex]?.visible && L.push([o, m[q.materialIndex], q]);
    else if (m.visible) L.push([o, m, null]);
  };
  T.loop(NG.G.R.scene, false, NG.G.R.cam);
  T.doeMee = oud;
  return L;
}
const stand = o => o.matrixWorld.elements.join() + (o.isVeel ? '' : Object.values(o.geometry.attributes).map(a => (a.data || a).version).join());
/** neemt op wat er rond (x, z) staat; wat tussen twee momenten beweegt slaan we over */
export async function plek(x, z) {
  const T = S(),
    rust = n => new Promise(r => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : r()); f(); }),
    eerst = new Map(alles().map(q => [q[0], stand(q[0])]));
  await rust(8);
  const zien = [];
  let nieuw = 0;
  for (const [o, m, groep] of alles()) {
    const p = T.programma(o, m);
    if (!p || LOS.test(p.sleutel) || LOS.test(o.name) || eerst.get(o) !== stand(o)) continue;
    if (o.isVeel) {
      stukken(o, m, x, z);
      continue;
    }
    const q = ding(o, m, groep);
    if (!q || !(q.n > 0)) continue;
    const d = q.bol ? afstand(q, x, z) : 0,
      t = JSON.stringify(q),
      id = somT(t);
    if (!DING.has(id)) (DING.add(id), zend('ding', id, t), nieuw++);
    zien.push([id, Math.round(d)]);
  }
  await Promise.all(wacht.splice(0));
  return { zien, nieuw };
}
function afstand({ bol: b, M }, x, z) {
  const X = M[0] * b[0] + M[4] * b[1] + M[8] * b[2] + M[12],
    Z = M[2] * b[0] + M[6] * b[1] + M[10] * b[2] + M[14],
    s = Math.hypot(M[0], M[1], M[2]);
  return Math.max(0, Math.hypot(X - x, Z - z) - b[3] * s);
}
/** exemplaren van een model dat vaak voorkomt: verzamelen, want alleen wat dichtbij is staat in de lijst */
function stukken(o, m, x, z, straal = 0) {
  let q = VEEL.get(o);
  if (!q) {
    const d = ding(o, m, null, false);
    if (!d) return;
    q = { d, nr: VEEL.size, L: new Map(), R: 0 };
    VEEL.set(o, q);
  }
  const n = o.count,
    A = o.A,
    K = o.K;
  for (let i = 0; i < n; i++) {
    const s = [...A.subarray(i * 16, i * 16 + 16), ...(K ? K.subarray(i * 3, i * 3 + 3) : [1, 1, 1])],
      k = s.slice(0, 16).map(v => v.toFixed(2)).join();
    if (!q.L.has(k)) q.L.set(k, s);
    q.R = Math.max(q.R, straal || Math.hypot(s[12] - x, s[14] - z));
  }
}
/** de losse voorwerpen (bouw/geo.js, Scatter) kennen hun hele lijst zelf */
export function strooi() {
  const Q = [1, 1, 1];
  for (const s of NG.G.scatters || []) {
    const o = s.mesh,
      P = S().programma(o, o.material);
    if (!P || LOS.test(P.sleutel)) continue;
    let q = VEEL.get(o);
    if (!q) {
      const d = ding(o, o.material, null, false);
      if (!d) continue;
      VEEL.set(o, (q = { d, nr: VEEL.size, L: new Map(), R: s.R }));
    }
    q.R = s.R;
    for (const l of s.c.values())
      for (const e of l) {
        if (e.uit) continue;
        const k = e.slice(0, 5).map(v => (v || 0).toFixed(2)).join('|');
        if (q.L.has(k)) continue;
        const sc = e[4] || 1,
          c = Math.cos(e[3] || 0) * sc,
          d = Math.sin(e[3] || 0) * sc;
        q.L.set(k, [c, 0, -d, 0, 0, sc, 0, 0, d, 0, c, 0, e[0], e[1], e[2], 1, ...(e[5] || Q)]);
      }
  }
}
export async function veelAf() {
  for (const q of VEEL.values()) {
    if (!q.L.size) continue;
    const F = new Float32Array(q.L.size * 19);
    let i = 0;
    for (const s of q.L.values()) F.set(s, i++ * 19);
    await stuur('veel', q.nr, F, '?' + encodeURIComponent(JSON.stringify({ d: q.d, R: q.R, n: q.L.size })));
  }
  return VEEL.size;
}
/** bomen en struiken van dichtbij: de natuur zelf laten uitzoeken wat er rond een punt hoort */
export async function bomen(x, z, natuur) {
  const U = NG.U,
    r = U.uNear.value;
  U.uNear.value = 60;
  natuur.updateNature(x, z);
  for (const [o, m] of alles()) if (o.isVeel && /^(bark|leaf)/.test(S().programma(o, m)?.sleutel || '')) stukken(o, m, x, z, 60);
  U.uNear.value = r;
}
// ---- waar je op staat en waar je tegenaan botst
const TEGELS = new Set();
export function tegels(core) {
  const uitT = [];
  for (const t of core.TG.values()) {
    if (TEGELS.has(t.k)) continue;
    TEGELS.add(t.k);
    const x0 = t.ix * 250,
      z0 = -(t.iy + 1) * 250,
      M = [];
    core.muren(x0 + 125, z0 + 125, 180, s => {
      const x = (s[0] + s[2]) / 2,
        z = (s[1] + s[3]) / 2;
      if (x >= x0 && x < x0 + 250 && z >= z0 && z < z0 + 250) M.push(s[0], s[1], s[2], s[3], s[4], s[5]);
    });
    const id = `${t.ix}_${t.iy}`;
    zend('hoogte', id, new Uint8Array(t.hoogte.buffer.slice(t.hoogte.byteOffset, t.hoogte.byteOffset + t.hoogte.byteLength)));
    if (t.dek) zend('dek', id, new Uint8Array(new Int16Array(t.dek).buffer));
    zend('klas', id, new Uint8Array(t.klas));
    if (t.top) zend('top', id, new Uint8Array(t.top));
    zend('muur', id, new Uint8Array(new Float32Array(M).buffer));
    uitT.push(id);
  }
  return uitT;
}
/** wat alle programma's delen: licht, seizoen en de vaste platen */
export function gedeeld() {
  const T = S(),
    w = {},
    p = {};
  T.watVeranderde(NG.G.R.cam);
  for (const [n, q] of T.gedeeld) {
    const v = q.w;
    if (v == null || /Matrix$|^cameraPosition$/.test(n)) continue;
    if (v.isTexture) p[n] = plaatVan(v);
    else w[n] = waarde(v);
  }
  return { w, p };
}
export const klaar = () => Promise.all(wacht.splice(0));

// ---- losse dingen: lucht en wolken, en elk voertuig op zijn drie maten
/** alles in de scene met een eigen shader, om te zien wat er is */
export const vrijen = () =>
  alles()
    .map(([o, m, g]) => [o, m, g, S().programma(o, m)?.sleutel || ''])
    .filter(q => /^vrij/.test(q[3]));
export async function lucht() {
  const L = [];
  for (const [o, m, g, s] of vrijen()) {
    const q = ding(o, m, g);
    if (q) L.push({ ...q, naam: o.name || o.type, volgt: Math.hypot(o.matrixWorld.elements[12] - NG.G.R.cam.position.x, o.matrixWorld.elements[14] - NG.G.R.cam.position.z) < 0.5 });
  }
  await klaar();
  return L;
}
export async function wagens(W, T3, TY) {
  const cam = NG.G.R.cam.position,
    uit = [];
  for (const n of [...Object.keys(W.WAGENS), ...Object.keys(W.FIETSEN)]) {
    const t = TY[n] || {},
      w = W.WAGENS[n] || {},
      K = [];
    for (const d of [3, 40, 220]) {
      W.beginVloot();
      const M = new T3.Matrix4().setPosition(cam.x, cam.y, cam.z - d);
      const k = W.zetWagen(n, M, [1, 1, 1], 0, 0, 0, 0);
      W.eindVloot();
      const L = [];
      for (const [o, m] of alles()) {
        const s = o.isVeel ? S().programma(o, m)?.sleutel || '' : '';
        if (/^wagen/.test(s) && o.layers.mask & 1) L.push({ glas: /glas/.test(s) || o.renderOrder === 5, d: ding(o, m, null, false) });
      }
      K.push({ k, L });
    }
    const { h } = await W.wagen(n),
      as = i => { const l = h.wiel.filter(q => q.f === i); return l.reduce((a, q) => a + q.c[0] / l.length, 0); };
    uit.push({ n, K, soort: w.k || 'fiets', deel: w.deel || 0, sport: w.sport || 0, groot: w.big || 0, L: h.hi[0] - h.lo[0], B: (h.hi[2] - h.lo[2]) / 2, H: h.hi[1], wr: h.wiel[0].r, voor: as(1), achter: as(0), oog: t.oog || [0, 1.2, 0], ax: t.ax || [1, -1], w: t.w || 0.9 });
  }
  await klaar();
  return uit;
}
/** alle houdingen die de Switch gebruikt, elk als één rij botten: [naam, aantal stappen] */
export const HOUDING = [['loop', 24], ['ren', 16], ['sprint', 16], ['sta', 16], ['fiets', 16]];
/** elke figuur in elke houding; de Switch kiest straks alleen een rij in plaats van botten uit te rekenen */
export async function mensen(Me, F, W, TY) {
  const cam = NG.G.R.cam.position,
    uit = [],
    rij = 28 * 12,
    R = [],
    zet = (h, pose, v, o) => {
      Me.beginMensen();
      // hoog in de lucht past niemand zijn voeten aan de grond aan; groot genoeg om niet weg te vallen
      Me.zetMens(h, cam.x, 250, cam.z - 3, 0, pose, v, 60, o);
      Me.eindMensen();
      return h.mn;
    },
    pak = st => (R.push(F.pal.slice(st.rij * rij, (st.rij + 1) * rij)), R.length - 1);
  const wagens = Object.entries(W.WAGENS).map(([n, w]) => [n, w, TY[n]]);
  for (const n of Me.figuren()) {
    const h = { fig: n, s: 1, eigen: 1 },
      f = { n, van: {}, pas: {} };
    zet(h, 0, 0);
    const st = h.mn,
      A = st.a;
    f.vrouw = +!!A.h.vrouw;
    f.kind = +!!A.h.kind;
    f.rol = F.FIG[n].rol || '';
    f.kans = F.FIG[n].g || 1;
    f.jas = +(!f.rol && A.h.zo[0] < 13 && A.h.lum[0] > 0.012);
    f.broek = +(!f.rol && A.h.zo[1] < 9 && A.h.lum[1] > 0.012);
    for (const [naam, m] of HOUDING) {
      const v = { loop: 1.35, ren: 3, sprint: 6.6, sta: 0, fiets: 5 }[naam];
      Object.assign(st, { stijl: naam === 'loop' ? 0.05 : 0.02, nrs: 0, geb: null, wissel: 1e9, nr: 0 });
      const o = i => (naam === 'fiets' ? { fiets: 'oma', dist: (i / m) * 0.7935 * 2 * Math.PI, stuur: 0 } : null);
      for (let i = 0; i < 50; i++) (Object.assign(st, { w: 1, prev: null, nw: 1 }), zet(h, naam === 'fiets' ? 1 : 0, v, o(0)));
      f.van[naam] = R.length;
      for (let i = 0; i < m; i++) {
        Object.assign(st, { w: 1, prev: null, nw: 1, pv: v, fase: i / m });
        if (naam === 'sta') st.ct = (i / m) * Math.min(6, st.cur?.[2] || 6);
        zet(h, naam === 'fiets' ? 1 : 0, v, o(i));
        pak(st);
      }
      // hoeveel meter één ronde van de beweging is
      f.pas[naam] = naam === 'fiets' ? 0.7935 * 2 * Math.PI : naam === 'sta' ? Math.min(6, st.cur?.[2] || 6) : (st.cur?.[3] || 0) * A.been;
    }
    f.stuur = {};
    if (uit.length < 6)
      for (const [w, , t] of wagens) {
        const u = t?.oog && t.stuur?.map((v, i) => (i < 3 ? v - t.oog[i] : v));
        st.nw = 1;
        zet(h, 3, 0, { auto: { oog: true, stuur: u }, stuur: 0 });
        f.stuur[w] = pak(st);
      }
    f.L = A.L.map(l => ding(l.im, l.im.material, null, false));
    uit.push(f);
  }
  const P = new Float32Array(R.length * rij);
  R.forEach((r, i) => P.set(r, i * rij));
  zend('los', 'houding', new Uint8Array(P.buffer));
  await klaar();
  return { rijen: R.length, bot: rij / 4, uit };
}

// ---- trams en karts
const beelden = n => new Promise(r => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : r()); f(); });
/** De drie soorten trambakken, elk met zijn buitenkant, glas en binnenkant, en de sporen met hun haltes. Elke richting krijgt een eigen regel op het bord. */
export async function trams(TR, V, R) {
  if (!R.tracks.length) return null;
  const spoor = R.tracks.map((t, k) => ({
    nr: R.NR[k],
    naar: R.DEST[k],
    p: t.p.map(q => [q.x, q.y, q.z, q.s]),
    st: t.st.map(q => [q.n, q.s, q.a, q.b, q.kant, q.w0, q.w1, +!!q.eind]),
  }));
  TR.trams.forEach((t, i) => i < spoor.length && Object.assign(t, { k: i, dest: R.DEST[i], sign: null, leeg: 0 }));
  V.label();
  await beelden(4);
  const soorten = [[], [], []];
  let nr = 0;
  // de bakken staan in de scene op volgorde: per soort buiten, glas, binnen
  for (const o of NG.G.R.scene.children) {
    const s = o.isVeel ? S().programma(o, o.material)?.sleutel || '' : '';
    if (/^tram[xgi]/.test(s)) soorten[(nr++ / 3) | 0]?.push({ glas: s[4] === 'g' ? 1 : s[4] === 'i' ? 2 : 0, d: ding(o, o.material, null, false) });
  }
  await klaar();
  return { spoor, soorten };
}
/** De tafel van de trambestuurder, met de neus op z = 0: alles wat vastzit in één vorm, en apart de hendel, de ruitenwissers en de (donkere) schermen. */
export async function cabine(C, T3) {
  const B = C.tramTafel(),
    sc = NG.G.R.scene,
    V = [B.vast, ...[...B.D].filter(([n]) => n !== 'hendel').map(([, b]) => b)],
    een = new C.Bak(),
    c = B.scherm.mesh.material.map.image.getContext('2d');
  for (const b of V) {
    const o = een.p.length / 3;
    for (const n of 'pncr') een[n] = een[n].concat(b[n]);
    een.i = een.i.concat(b.i.map(j => j + o));
  }
  c.fillStyle = '#101a24';
  c.fillRect(0, 0, 1200, 224);
  B.scherm.mesh.material.map.needsUpdate = true;
  B.wis(0.01, false, false);
  const wis = B.groep.children.find(o => o.frustumCulled === false),
    D = [een.mesh(), B.knop.get('hendel'), wis, B.scherm.mesh],
    G = new T3.Group();
  for (const o of D) ((o.frustumCulled = false), G.add(o));
  sc.add(G);
  await beelden(8);
  const uit = D.map(o => ding(o, o.material, null));
  await klaar();
  sc.remove(G);
  return uit;
}
/** de karts met hun losse delen, en elke baan met zijn wegdek, borden en banden */
export async function karts(KM, KB, core) {
  if (!KB.BANEN.length) return null;
  const sc = NG.G.R.scene,
    een = (o, per) => ding(o, o.material, null, per);
  KM.bouwKarts(sc);
  const K = sc.children.find(o => o.isGroup && o.children.filter(q => q.isVeel).length === 4 + KM.SOORTEN.length),
    romp = K.children.filter(o => o.isMesh && !o.isVeel),
    V = K.children.filter(o => o.isVeel);
  for (const r of romp) (r.matrix.identity(), (r.visible = true), (r.matrixWorldNeedsUpdate = true));
  for (const v of V) (v.zet(0, 0, 0, 0, 0), v.klaar(1));
  await beelden(6);
  const uit = { romp: romp.map(r => [een(r), ...r.children.map(c => een(c))]), los: V.slice(0, 4).map(v => een(v, false)), banen: [] };
  K.visible = false;
  for (const def of KB.BANEN) {
    const P = def.p.split(' ').map(q => q.split(',').map(v => v / 10)),
      m = [0, 1].map(j => (Math.min(...P.map(p => p[j])) + Math.max(...P.map(p => p[j]))) / 2);
    NG.G.nabij = Math.max(...P.map(p => Math.hypot(p[0] - m[0], p[1] - m[1]))) + 260;
    NG.place(m[0], m[1], 0);
    await NG.stroomKlaar(m[0], m[1]);
    await beelden(30);
    const eerst = new Set(sc.children);
    KB.bouwBaan(def, sc);
    const B = KB.baan,
      G = sc.children.find(o => o.isGroup && !eerst.has(o));
    for (let i = 0; i < 240 && !B.P.every(p => core.tegelOp(p.x, p.z)); i++) await beelden(15);
    for (let i = 0; i < 4; i++) (KB.herstelDek(B.N), await beelden(2));
    KB.stapBaan(0.016);
    await beelden(6);
    const dek = G.children[0],
      H = dek.geometry.attributes.position.array,
      kol = H.length / 3 / (B.N + 1),
      D = [];
    G.traverse(o => { if (o.isMesh && o !== B.vK && o !== B.vM && !B.lampen.includes(o)) D.push(een(o)); });
    uit.banen.push({
      naam: def.naam, L: B.L, mist: B.P.filter(p => !core.tegelOp(p.x, p.z)).length,
      rij: B.P.map(p => [p.x, p.y, p.z, p.w, p.h, p.k, p.wal, ...Array.from({ length: kol }, (_, j) => H[(p.i * kol + j) * 3 + 1])]),
      munt: B.munten.map(q => [q.x, q.y, q.z]), kist: B.kisten.map(q => [q.x, q.y, q.z]), plaat: B.platen.map(q => [q.x, q.y, q.z, q.h]), schans: B.schansen.map(q => [q.x, q.y, q.z, q.h]),
      dingen: D, vMunt: B.vM && een(B.vM, false), vKist: B.vK && een(B.vK, false),
    });
    await klaar();
  }
  KB.ruimBaan();
  return uit;
}
/** De treinen: per type vier bakken (kop en midden, van dichtbij en ver weg), de draaistellen, de slagbomen en de cabine. D: uit treindienst.mjs */
export async function treinen(TR, BK, BV, CA, T3, D) {
  const sc = NG.G.R.scene,
    B = new BK.Bakken(new T3.Group(), 1),
    p = NG.pl;
  sc.add(B.groep);
  for (const [naar, nr] of D.regels) BV.regelVan(naar, nr);
  for (const t of D.types) B.klaarzetten(t);
  B.begin();
  for (const v of B.v.values()) (B.leg(v, p.x + 6, p.y + 1, p.z, 0, 0), (v.frustumCulled = false));
  B.klaar();
  await beelden(10);
  const bak = n => { const v = B.v.get(n); return ding(v, v.material, null, false); },
    types = D.types.map(t => [t + 'K', t + 'M', t + 'KL', t + 'ML'].map(bak)),
    stel = ['stel', 'stelL'].map(bak);
  const over = TR.spoornet().over.map(q => {
    for (const m of [...q.bomen, ...q.lamp]) ((m.visible = true), m.updateMatrixWorld(true));
    return {
      wat: [q.x, q.z, q.c, q.s, q.w, q.l], punten: q.punten,
      bomen: q.bomen.map(m => [[m.position.x, m.position.y, m.position.z, m.rotation.y], ding(m, m.material, null)]), lamp: q.lamp.map(m => ding(m, m.material, null)),
    };
  });
  const C = CA.maakCabine();
  C.stand(0, 0, 0);
  C.teken({ kop: 'Volgende halte', klok: '13:00', naam: D.regels[0][0], afstand: '', aankomst: '', haltes: [], v: 0, mag: 80, straks: null, trek: 0, deuren: false, nood: false, eind: false });
  // de snelheid en het volgende station zet het programma er zelf op; wat hier stilstaat zou dan niet kloppen
  const m = C.groep.children.at(-1).material.map,
    c = m.image.getContext('2d');
  c.fillStyle = '#0d171e';
  c.fillRect(0, 0, 1200, 240);
  m.needsUpdate = true;
  C.groep.position.set(p.x, p.y, p.z);
  sc.add(C.groep);
  await beelden(10);
  C.groep.position.set(0, 0, 0);
  C.groep.updateMatrixWorld(true);
  const L = [];
  C.groep.traverse(o => o.isMesh && L.push(o));
  const [tafel, hendel, ...rest] = L,
    cabine = [tafel, hendel, ...rest].map(o => ding(o, o.material, null));
  await klaar();
  sc.remove(C.groep, B.groep);
  return { types, stel, over, cabine };
}
