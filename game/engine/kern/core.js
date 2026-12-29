// Laden, hoogte en ondergrond, botsingen. De gedeelde staat staat in staat.js, de materialen in mat.js.
import * as T from 'three';
import { STAD, STAD_ID, HOLTE, inGat, stadsbestand } from './stad.js'; import { G, GEB, TEGEL, clamp, lerp } from './staat.js'; import { Pak, uitpak, vlak8, vlak16, vlak24 } from '../wereld/tegel.js'; import { cacheGet, cachePut, cacheDel, cityPackGet, haalNet, geenPagina } from './cache.js';
export * from './staat.js'; import { eenmalig } from './geheugen.js'; export { eenmalig }; export { patch, COMMON, glsl, Veel, Vrij, eigenTex, eigenWaarde, perDing, variant, verweef } from '../beeld/mat.js';

// ---- laden met echte voortgang
const prog = { got: 0, net: 0, eind: 0, total: 61.2e6 }; /** wat er binnen is: got = alles, net = opgehaald van internet, total = schatting vooraf */ export { prog as stand }; export const klaarMetLaden = () => { prog.eind = G.geladen = prog.got; };
/** wat er straks nodig is alvast ophalen, zodat het laden niet telkens op het volgende bestand hoeft te wachten: de volgorde blijft, met een paar tegelijk */
const VOOR = new Map(); let lopend = 0; const rij = [], volgende = () => { while (lopend < 8 && rij.length) { const u = rij.shift(); if (VOOR.get(u) !== 0) continue; lopend++; const p = haal(u, 'low'); p.catch(() => {}).finally(() => { lopend--; volgende(); }); VOOR.set(u, p); } };
export function vooruit(urls) { if (window.PAK) return; for (const u of urls) if (!VOOR.has(u)) { VOOR.set(u, 0); rij.push(u); } volgende(); }
async function haal(url, priority = 'auto') {
  const isBin = url.endsWith('.bin');
  const prefix = `steden/${STAD_ID}/`; // een los geïnstalleerde stad staat in de browser zelf
  if (STAD._uitPakket && url.startsWith(prefix)) {
    const pHit = await cityPackGet(STAD_ID, url.slice(prefix.length));
    if (pHit) { G.cacheHits = (G.cacheHits || 0) + 1; if (!prog.eind) prog.got += pHit.byteLength; return pHit; }
  }
  if (isBin) { const hit = await cacheGet(url); if (hit) { G.cacheHits = (G.cacheHits || 0) + 1; if (!prog.eind) prog.got += hit.byteLength; return hit; } }
  const o = await haalNet(url, { priority }, n => { if (!prog.eind) { prog.got += n; prog.net += n; } }, 30000);
  if (isBin) { if (url.startsWith('pak/')) cachePut(url, o); else NIEUW.add(url); } return o;
}
const NIEUW = new Set(); // van het net: pas bewaren als het uit te pakken blijkt
/** ophalen en uitpakken. Is het bestand kapot (ook een eerder bewaard), dan uit de opslag gooien en nog een keer van het net */
async function uit(url) {
  for (let weer = 0; ; weer++) {
    const raw = await bytes(url);
    try { if (!geenPagina(raw)) throw new Error(url + ' is een webpagina'); const b = await uitpak(raw); if (NIEUW.delete(url)) cachePut(url, raw); return b; }
    catch (e) { NIEUW.delete(url); if (weer || window.PAK?.[url]) throw e; await cacheDel(url); }
  }
}
const pakken = {}; /** pakketten loslaten zodra het spel draait, dat scheelt geheugen */ export const losPak = () => { for (const k in pakken) delete pakken[k]; };
export async function bytes(url) { const p = window.PAK?.[url]; if (!p) { const v = VOOR.get(url); VOOR.delete(url); return v ? v.catch(() => haal(url)) : haal(url); } const u = await (pakken[p[0]] ||= haal('pak/' + p[0] + '.bin')); return u.slice(p[1], p[1] + p[2]); }
/** gedeeld bestand uit game/data: modellen, mensen, bewegingen */ export async function bin(name) { return uit('data/' + name + '.bin'); }
/** kaartbestand ophalen en uitpakken zonder hulpdraad */ export const uitpakUrl = async name => uit(stadsbestand(name + '.bin'));
/** kaartbestand van de stad: vlakken en punten */ export const pak = async name => new Pak(await uit(stadsbestand(name + '.bin')));
// losse voorwerpen en het wegennet
let NP = null; const plk = new Map(); export const laadNet = async () => NP = await pak('net');
/** plekken van een soort straatmeubilair: [x, y, z, richting, 1] per stuk */
export function plekken(n) { let a = plk.get(n); if (a) return a; if (!NP.heeft('i_' + n)) return new Float32Array(0); const q = NP.punten('i_' + n), m = q.length / 4; a = new Float32Array(m * 5); for (let i = 0; i < m; i++) { a[i * 5] = q[i * 4]; a[i * 5 + 1] = q[i * 4 + 2]; a[i * 5 + 2] = q[i * 4 + 1]; a[i * 5 + 3] = q[i * 4 + 3]; a[i * 5 + 4] = 1; } plk.set(n, a); return a; }
export const elk = (n, f) => { const a = plekken(n); for (let i = 0; i < a.length; i += 5) f(a[i], a[i + 1], a[i + 2], a[i + 3], i / 5); };
/** welk naambord hoort bij welke plek */
export function bordNr() { if (!NP.heeft('i_naam')) return new Int16Array(0); /* een kaart zonder naamborden */ NP.punten('i_naam'); const n = NP.h.s.i_naam[2], a = new Int16Array(n); vlak16(NP.b, NP.na, n, 1, a); return a; }
export const wegen = () => { const [o0, , n] = NP.deel('weg'), a = new Uint16Array(n * 4), k = new Uint8Array(n * 2); vlak8(NP.b, vlak16(NP.b, o0, n, 4, a), n, 2, k); const [p0, , m] = NP.deel('punt'), P = new Float32Array(m * 3), z = new Int16Array(m), r = new Uint8Array(m); vlak8(NP.b, vlak16(NP.b, vlak24(NP.b, p0, m, 2, P, 0, 3, .01), m, 1, z), m, 1, r); for (let i = 0; i < m; i++) { P[i * 3 + 1] = -P[i * 3 + 1]; P[i * 3 + 2] = z[i] / 100; } return { a, k, P, r }; };
/** gegevens van de stad */ export async function json(name) { return JSON.parse(new TextDecoder().decode(await bytes(stadsbestand(name + '.json')))); }
/** plaatje openen; met `o` (resizeWidth, resizeHeight) meteen op maat, dat gebeurt dan in een hulpdraad */
export async function image(url, o) { const b = await bytes(url), p = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }; return o ? opMaat(b, { ...p, resizeQuality: 'medium', ...o }) : createImageBitmap(new Blob([b]), p); }
let HULP = null, hulpNr = 0; const wacht = new Map();
function opMaat(b, o) {
  HULP ||= [0, 1, 2].map(() => { const w = new Worker(new URL('./plaatwerk.js', import.meta.url)); w.onmessage = ({ data: d }) => { const q = wacht.get(d.id); wacht.delete(d.id); d.p ? q[0](d.p) : q[1](Error(d.fout)); if (!wacht.size) { for (const h of HULP) h.terminate(); HULP = null; } }; return w; });
  return new Promise((ok, nee) => { const id = hulpNr++; wacht.set(id, [ok, nee]); HULP[id % 3].postMessage({ id, b, o }); });
}
export async function texture(url, o = {}) {
  const im = await image(url, G.q?.simpel && o.max && { resizeWidth: o.max }); let src = im;
  if (o.max && im.width > o.max) { src = await createImageBitmap(im, { resizeWidth: o.max, resizeHeight: Math.round(im.height * o.max / im.width), resizeQuality: 'high' }); im.close(); }
  const t = new T.Texture(src); t.flipY = false; t.colorSpace = o.linear ? T.NoColorSpace : T.SRGBColorSpace; t.wrapS = t.wrapT = o.clamp ? T.ClampToEdgeWrapping : T.RepeatWrapping; t.anisotropy = o.aniso ?? G.aniso ?? 8; t.name = url; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; return eenmalig(t);
}
export async function textureArray(names, size, linear) {
  const D = new Uint8Array(size * size * 4 * names.length), c = new OffscreenCanvas(size, size), g = c.getContext('2d', { willReadFrequently: true });
  const ims = await Promise.all(names.map(n => image(`tex/${n}.jpg`, G.q?.simpel && { resizeWidth: size, resizeHeight: size })));
  ims.forEach((im, i) => { g.drawImage(im, 0, 0, size, size); D.set(g.getImageData(0, 0, size, size).data, i * size * size * 4); im.close(); });
  const t = new T.DataArrayTexture(D, size, size, names.length); t.colorSpace = linear ? T.NoColorSpace : T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = G.aniso ?? 8; t.needsUpdate = true; return eenmalig(t);
}
/** een plaatje met n lagen onder elkaar als texture-array */
/** vel met even grote vakken naast en onder elkaar -> lagen van maat m */ export async function vakken(url, kol, n, m) { const im = await image(url), z = im.width / kol, c = new OffscreenCanvas(m, m), g = c.getContext('2d', { willReadFrequently: true }), d = new Uint8Array(m * m * 4 * n); g.imageSmoothingQuality = 'high'; for (let i = 0; i < n; i++) { g.clearRect(0, 0, m, m); g.drawImage(im, i % kol * z, (i / kol | 0) * z, z, z, 0, 0, m, m); d.set(g.getImageData(0, 0, m, m).data, m * m * 4 * i); if (i % 4 === 3) await new Promise(r => setTimeout(r, 0)); } im.close(); const t = new T.DataArrayTexture(d, m, m, n); t.colorSpace = T.SRGBColorSpace; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return eenmalig(t); }
export async function lagen(url, n, linear) { const im = await image(url), w = im.width, h = im.height / n, c = new OffscreenCanvas(w, im.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const t = new T.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, w, im.height).data.buffer), w, h, n); im.close(); t.colorSpace = linear ? T.NoColorSpace : T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return eenmalig(t); }

// ---- hoogte en ondergrond: precies in de geladen tegels, grof daarbuiten
/** geladen tegels: sleutel (ix+50)*100+iy+50 -> { ix, iy, klas, top, hoogte, dek } */
export const TG = new Map(), tk = (ix, iy) => (ix + 50) * 100 + iy + 50; const T0 = TEGEL; let KA, HO, RD, laatst = null; export const KN = GEB.w / 2, KM = GEB.h / 2, HN = GEB.w / 10, HM = GEB.h / 10, RN = GEB.w / 25, RM = GEB.h / 25;
/** tegels die niet binnenkwamen: alleen een effen vloer (hoogte als bij een tegel), tot ze er alsnog zijn; wereld/world.js vult dit */ export const GAT = new Map(); export const gatOp = (x, z) => GAT.size ? GAT.get(tk(Math.floor(x / T0), Math.floor(-z / T0))) : undefined;
export const kaart = () => KA, grof = () => HO; export function zetBasis(k, h, r) { KA = k; HO = h; RD = r; } export const tegelOp = (x, z) => { const ix = Math.floor(x / T0), iy = Math.floor(-z / T0); if (laatst && laatst.ix === ix && laatst.iy === iy && TG.has(laatst.k)) return laatst; const t = TG.get(tk(ix, iy)); if (t) laatst = t; return t; };
export function grofT(x, z) { const c = clamp((x - GEB.x) / 10 - .5, 0, HN - 1.001), r = clamp((z - GEB.z) / 10 - .5, 0, HM - 1.001), i = c | 0, j = r | 0, u = c - i, v = r - j, k = j * HN + i; return ((HO[k] * (1 - u) + HO[k + 1] * u) * (1 - v) + (HO[k + HN] * (1 - u) + HO[k + HN + 1] * u) * v) / 100; }
export function terrain(x, z) { const t = tegelOp(x, z) || gatOp(x, z); if (!t) return grofT(x, z); const c = (x - t.ix * T0) / 2 + .5, r = ((t.iy + 1) * T0 + z) / 2 + .5, i = c | 0, j = r | 0, u = c - i, v = r - j, k = j * 127 + i, H = t.hoogte; return ((H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + 127] * (1 - u) + H[k + 128] * u) * v) / 100; }
export function deck(x, z) { const t = tegelOp(x, z); if (!t || !t.dek) return null; const D = t.dek, c = x - t.ix * T0 + .5, r = (t.iy + 1) * T0 + z + .5, i = c | 0, j = r | 0, k = j * 252 + i, u = c - i, v = r - j; let s = 0, w = 0, q = D[k]; if (q > -32000) { const a = (1 - u) * (1 - v); s += q * a; w += a; } q = D[k + 1]; if (q > -32000) { const a = u * (1 - v); s += q * a; w += a; } q = D[k + 252]; if (q > -32000) { const a = (1 - u) * v; s += q * a; w += a; } q = D[k + 253]; if (q > -32000) { const a = u * v; s += q * a; w += a; } return w > .35 ? s / w / 100 : null; }
/** Dicht de kuil tussen de oprit en het brugdek. Het terrein zakt daar al naar de weg eronder terwijl het dek nog moet beginnen; zonder dit rijd je erin en klap je tegen de rand.
 *  Alleen op de weg, alleen in het verlengde van het dek, en alleen als er binnen vier meter weer gewone weg op dekhoogte ligt */
export function dichtBrug(t) {
  const D = t.dek; if (!D) return 0; const x0 = t.ix * T0 - .5, z0 = -(t.iy + 1) * T0 - .5, nu = [], ok = k => D[k] > -32000; let n = 0;
  for (let j = 2; j < 250; j++) for (let i = 2; i < 250; i++) { const k = j * 252 + i; if (!ok(k)) continue; const d = D[k] / 100;
    for (let q = 0; q < 8; q++) { const a = [1, 1, 0, -1, -1, -1, 0, 1][q], b = [0, 1, 1, 1, 0, -1, -1, -1][q]; if (ok(k + b * 252 + a) || !ok(k - b * 252 - a) || !ok(k - 2 * (b * 252 + a))) continue;
      for (let m = 1; m < 5; m++) { const ii = i + a * m, jj = j + b * m; if (ii < 1 || jj < 1 || ii > 250 || jj > 250) break; const x = x0 + ii, z = z0 + jj, h = terrain(x, z), c = cls(x, z); if (c < 1 || c > 9 || h > d + .4) break; if (h > d - .22) { for (let u = 1; u <= m; u++) nu.push((j + b * u) * 252 + i + a * u, Math.round((d + (h - d) * u / m) * 100)); break; } } } }
  for (let i = 0; i < nu.length; i += 2) if (!ok(nu[i])) { D[nu[i]] = nu[i + 1]; n++; } return n;
}
export const kaartKlas = (x, z) => { const c = Math.floor((x - GEB.x) / 2), r = Math.floor((z - GEB.z) / 2); return c < 0 || r < 0 || c >= KN || r >= KM ? 0 : KA[r * KN + c]; };
/** meters tot de rand van het speelgebied (de gemeentegrens met een strook eromheen); buiten het gebied negatief */
export function rand(x, z) { if (!RD) return 2400 - Math.hypot(x, z); const c = clamp((x - GEB.x) / 25 - .5, 0, RN - 1.001), r = clamp((z - GEB.z) / 25 - .5, 0, RM - 1.001), i = c | 0, j = r | 0, u = c - i, v = r - j, k = j * RN + i; return (RD[k] * (1 - u) + RD[k + 1] * u) * (1 - v) + (RD[k + RN] * (1 - u) + RD[k + RN + 1] * u) * v; }
/** houdt o (x, z) binnen de rand met marge m; geeft de richting naar buiten terug als er is bijgestuurd */
export function terug(o, m = 0) { let n = null; for (let i = 0; i < 4; i++) { const d = rand(o.x, o.z) - m; if (d >= 0) break; let gx = rand(o.x + 15, o.z) - rand(o.x - 15, o.z), gz = rand(o.x, o.z + 15) - rand(o.x, o.z - 15), l = Math.hypot(gx, gz); if (l < 1e-3) { gx = -o.x; gz = -o.z; l = Math.hypot(gx, gz) || 1; } gx /= l; gz /= l; o.x -= gx * d; o.z -= gz * d; n = { x: -gx, z: -gz }; } return n; }
export const cls = (x, z) => { const t = tegelOp(x, z); if (!t) return gatOp(x, z) ? 6 /* effen bestrating: niet zwemmen, geen gras */ : kaartKlas(x, z); return t.klas[Math.min(499, ((t.iy + 1) * T0 + z) * 2 | 0) * 500 + ((x - t.ix * T0) * 2 | 0)]; };
export const clsTop = (x, z) => { const t = tegelOp(x, z); return t?.top ? t.top[Math.min(499, ((t.iy + 1) * T0 + z) * 2 | 0) * 500 + ((x - t.ix * T0) * 2 | 0)] : 0; };
const OFF = new Float32Array(32); for (const [c, o] of [[1, -.1], [2, -.1], [3, -.07], [4, -.07], [7, -.08], [8, -.08], [9, -.03], [19, -.05], [10, .02]]) OFF[c] = o;
/** hoogte van de grond onder een voertuig/persoon op hoogte y (kiest brugdek of maaiveld) */
G.plats = []; // losse vlakken, zoals tramperrons
const pg = new Map(); let pn = 0; const PK = (x, z) => (Math.floor(x / 16) + 400) * 1000 + Math.floor(z / 16) + 400;
/** losse vloeren (perrons, bordessen) in een raster, zodat er per punt maar een paar bekeken worden */ function vloeren(x, z) { if (G.plats.length !== pn) { pg.clear(); pn = G.plats.length; for (const p of G.plats) { const r = Math.sqrt(p.r2 ||= (p.l + p.w) ** 2); for (let i = Math.floor((p.x - r) / 16); i <= Math.floor((p.x + r) / 16); i++) for (let j = Math.floor((p.z - r) / 16); j <= Math.floor((p.z + r) / 16); j++) { const k = (i + 400) * 1000 + j + 400, l = pg.get(k); if (l) l.push(p); else pg.set(k, [p]); } } } return pg.get(PK(x, z)); }
/** de vloer onder (x, z) voor voeten op hoogte y: de hoogste losse vloer die past, een helling (roltrap, trap) gaat voor de vloer er vlak boven; zonder y de begane grond */
/** overdekte straat van de stad, als die er is */ const HAL = STAD.hal || {}, CP = HAL.bereik || (() => false);
export function ground(x, z, y = 1e9) { const F = vloeren(x, z); if (F) { const laag = y >= 1e9 && CP(x, z); let b = null, bh = 0, hel = null, hh = 0; for (const p of F) { const dx = x - p.x, dz = z - p.z; if (dx * dx + dz * dz > p.r2) continue; const u = dx * p.c + dz * p.s; if (Math.abs(u) > p.l || Math.abs(-dx * p.s + dz * p.c) > p.w || y >= (p.max || 1e10)) continue; const h = p.h + (p.sl ? clamp(u / p.l * .5 + .5, 0, 1) * p.sl : 0); if (y <= h - 1 || laag && h < 2) continue; if (!b || (laag ? h < bh : h > bh)) { b = p; bh = h; } if (p.sl && (!hel || h > hh)) { hel = p; hh = h; } } if (hel && !laag && bh - hh < 1) { b = hel; bh = hh; } if (b) return { h: bh, c: b.cl ?? 14, deck: false, rol: b.rol || null }; } const t = terrain(x, z), d = deck(x, z); if (d !== null && y > d - 1.3 && d > t - 1) { const c = clsTop(x, z) || 6; return { h: d + OFF[c], c, deck: true }; } const c = cls(x, z); return { h: t + OFF[c], c, deck: false }; }

// ---- een dak boven de straat (winkelcentrum, station): de stad levert zelf de vorm in STAD.hal, zie docs/ENGINE.md
export const inKelder = HAL.kelder || (() => false);
/** onder de grond of onder een plein, met de voeten op hoogte y */ export const inGarage = (x, z, y) => { const g = inGat(HOLTE, x, z); return !!g && y < g[5] - .1; };
/** hoogte (NAP) van het eerste plafond boven (x, z) voor iemand op hoogte y; null in de open lucht */
export function plafond(x, z, y = 3) {
  { const g = inGat(HOLTE, x, z); if (g && y < g[5] - .05) return g[5]; } if (!CP(x, z)) return null;
  if (y < 6 && !inKelder(x, z, y)) { const F = vloeren(x, z); if (F) for (const p of F) if (p.h > 7 && !p.sl) { const dx = x - p.x, dz = z - p.z; if (Math.abs(dx * p.c + dz * p.s) < p.l && Math.abs(-dx * p.s + dz * p.c) < p.w) return p.h - .48; } }
  return HAL.plafond(x, z, y); }
/** staat dit punt droog: onder een dak of onder een brug? */
export const overdekt = (x, z, y = 3) => { if (inGarage(x, z, y)) return true; if (CP(x, z)) { const p = plafond(x, z, y - .1); return p !== null && y < p + 6; } const d = deck(x, z); return d !== null && d > y + 2.2; };

// ---- werk in kleine stukjes: een taak is een generator, die per beeld een paar milliseconden krijgt
// Voorrang (naar johnfewell/slop-toronto, MIT): vastgezet eerst, dan detailniveau, dan afstand met 0,75× kijkkegel-bonus.
const taken = [];
export const taak = (g, wie = null, opt = {}) => {
  taken.push({ g, wie, x: opt.x ?? wie?.ox, z: opt.z ?? wie?.oz, niveau: opt.niveau ?? 1, vast: !!opt.vast });
};
export const weesTaak = wie => { for (let i = taken.length - 1; i >= 0; i--) if (taken[i].wie === wie) taken.splice(i, 1); };
let nu = null;
const verte = t => {
  if (t.vast) return -1e9 + (t.niveau * 1e3);
  if (t.x === undefined || t.z === undefined) return t.niveau * 1e6 + 150;
  const dx = t.x - G.eye.x, dz = t.z - G.eye.z, d = Math.hypot(dx, dz);
  const cd = G.camDir;
  const voor = cd && d > 1 ? ((dx * cd.x + dz * cd.z) / d > .7 ? .75 : 1) : 1;
  return t.niveau * 1e6 + d * voor;
};
const kies = () => { let b = taken[0]; if (taken.length > 1) { let bd = verte(b); for (const t of taken) { const d = verte(t); if (d < bd - 1) { bd = d; b = t; } } } return b; };
/** werk een paar milliseconden aan de rij; een begonnen taak wordt eerst afgemaakt */
/* tot: alleen wat binnen zoveel meter hoort, de rest komt later; geeft terug hoeveel er nog moet */ export function werk(ms = 2, tot = 0) { const t0 = performance.now(), hier = G.pl || G.eye, ver = t => tot && t.x !== undefined && Math.hypot(t.x - hier.x, t.z - hier.z) > tot; while (taken.length) { if (tot && !taken.some(t => !ver(t))) return 0; if (!nu || !taken.includes(nu) || ver(nu)) nu = tot ? taken.find(t => !ver(t)) : kies(); if (nu.g.next().done) { taken.splice(taken.indexOf(nu), 1); nu = null; } if (performance.now() - t0 > ms) break; } return taken.length; }

// ---- muren als botsingslijnen in een raster van 8 m; een muur is [ax,az,bx,bz,onder,boven], per eigenaar (tegel) weer weg te halen
const grid = new Map(), van = new Map(), GC = 8, gk = (i, j) => (i + 500) * 1000 + j + 500;
export function addSeg(s, wie = 0) { let L = van.get(wie); if (!L) van.set(wie, L = new Set()); s.wie = wie; const x0 = Math.min(s[0], s[2]), x1 = Math.max(s[0], s[2]), z0 = Math.min(s[1], s[3]), z1 = Math.max(s[1], s[3]); for (let p = Math.floor((x0 - 1) / GC); p <= Math.floor((x1 + 1) / GC); p++) for (let q = Math.floor((z0 - 1) / GC); q <= Math.floor((z1 + 1) / GC); q++) { const k = gk(p, q); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(s); L.add(k); } }
export function wegSeg(wie) { const L = van.get(wie); if (!L) return; for (const k of L) { const l = grid.get(k).filter(s => s.wie !== wie); if (l.length) grid.set(k, l); else grid.delete(k); } van.delete(wie); }
/** duw een cirkel uit muren; geeft true bij contact. p = {x,z} */
/** een haag is zacht: een voertuig (door = true) rijdt erdoorheen; haag.t is het moment waarop dat het laatst gebeurde, haag.x/z de plek */
export const haag = { t: -9, x: 0, z: 0 };
export function collide(p, r, y, hgt = 1.6, out, door) {
  let hit = false; const l = grid.get(gk(Math.floor(p.x / GC), Math.floor(p.z / GC))); if (!l) return false; const kd = (y < 1 && inKelder(p.x, p.z, y)) || inGarage(p.x, p.z, y);
  for (let it = 0; it < 2; it++) for (const s of l) { if (y + hgt < s[4] || y + .35 > s[5] || kd && s.wie > 0) continue; const ax = s[0], az = s[1], dx = s[2] - ax, dz = s[3] - az, L = dx * dx + dz * dz; const t = clamp(((p.x - ax) * dx + (p.z - az) * dz) / L, 0, 1), ex = p.x - ax - dx * t, ez = p.z - az - dz * t, d = Math.hypot(ex, ez); if (d < r) { if (door && s.zacht) { haag.t = G.time; haag.x = ax + dx * t; haag.z = az + dz * t; continue; } let nx, nz; if (d > 1e-5) { nx = ex / d; nz = ez / d; } else { /* precies op de lijn: dwars eraf, terug naar waar je vandaan komt (of anders een vaste kant), niet erdoorheen */ const l = Math.sqrt(L), k = -dz * (p.vx || 0) + dx * (p.vz || 0) > 0 ? -1 : 1; nx = -dz / l * k; nz = dx / l * k; } p.x += nx * (r - d); p.z += nz * (r - d); hit = true; if (out) { out.x = nx; out.z = nz; } } }
  return hit;
}
/** eerste muur op een lijn (voor de camera): fractie 0..1; glas en leuningen (dun) tellen niet */
export function rayWalls(x0, y0, z0, x1, y1, z1) { let best = 1; const kd = inKelder(x0, z0, y0 - 1.5) || inGarage(x0, z0, y0 - 1.0); const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 4) + 1, seen = new Set(); for (let q = 0; q <= n; q++) { const l = grid.get(gk(Math.floor(lerp(x0, x1, q / n) / GC), Math.floor(lerp(z0, z1, q / n) / GC))); if (l) for (const s of l) { if (seen.has(s) || s.dun || kd && s.wie > 0) continue; seen.add(s); const ax = s[0], az = s[1], bx = s[2] - ax, bz = s[3] - az, dx = x1 - x0, dz = z1 - z0, den = dx * bz - dz * bx; if (Math.abs(den) < 1e-9) continue; const t = ((ax - x0) * bz - (az - z0) * bx) / den, u = ((ax - x0) * dz - (az - z0) * dx) / den; if (t > 0 && t < best && u >= 0 && u <= 1) { const y = lerp(y0, y1, t); if (y < s[5] && y > s[4] - 1) best = t; } } } return best; }
/** alle muren in de buurt */
export function muren(x, z, r, f) { const seen = new Set(); for (let i = Math.floor((x - r) / GC); i <= Math.floor((x + r) / GC); i++) for (let j = Math.floor((z - r) / GC); j <= Math.floor((z + r) / GC); j++) for (const s of grid.get(gk(i, j)) || []) if (!seen.has(s)) { seen.add(s); f(s); } }
/** ruimtelijk raster voor kleine obstakels (bomen, palen, auto's) */
export class Hash { constructor(c = 10) { this.c = c; this.m = new Map(); } k(x, z) { return (Math.floor(x / this.c) + 500) * 1000 + Math.floor(z / this.c) + 500; } add(o) { const k = this.k(o.x, o.z); let l = this.m.get(k); if (!l) this.m.set(k, l = []); l.push(o); o._k = k; } del(o) { const l = this.m.get(o._k); if (l) { const i = l.indexOf(o); if (i >= 0) l.splice(i, 1); } } move(o) { const k = this.k(o.x, o.z); if (k !== o._k) { this.del(o); this.add(o); } } near(x, z, r, f) { const c = this.c; for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++) for (let j = Math.floor((z - r) / c); j <= Math.floor((z + r) / c); j++) { const l = this.m.get((i + 500) * 1000 + j + 500); if (l) for (let q = l.length - 1; q >= 0; q--) f(l[q]); } } }
/** losse dingen op een vloer binnen: [x, z, straal]; .y is de hoogte van die vloer */ export const vloerObstakels = [];
