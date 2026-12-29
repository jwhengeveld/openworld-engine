// Hoogte en soort van de grond, de rand van het gebied, bruggen, vloeren en plafonds.
// Precies in de geladen tegels, grof daarbuiten.
import { STAD, HOLTE, inGat } from './stad.js';
import { TEGEL, GEB, clamp, G } from './staat.js';

// ---- hoogte en ondergrond: precies in de geladen tegels, grof daarbuiten
/** geladen tegels: sleutel (ix+500)*1000+iy+500 -> { ix, iy, klas, top, hoogte, dek } */
export const TG = new Map(),
  /** maakt van tegelnummers ix en iy één getal als sleutel */
  tk = (ix, iy) => (ix + 500) * 1000 + iy + 500;
const T0 = TEGEL;
let KA,
  HO,
  RD,
  laatst = null;
/** meters per punt van de grove kaart: 2, en in een heel grote live stad 4 */
export const KS = STAD.kaartStap || 2,
  KN = GEB.w / KS,
  KM = GEB.h / KS,
  HN = GEB.w / 10,
  HM = GEB.h / 10,
  RN = GEB.w / 25,
  RM = GEB.h / 25;
/** tegels die niet binnenkwamen: alleen een effen vloer (hoogte als bij een tegel), tot ze er alsnog zijn; wereld/world.js vult dit */
export const GAT = new Map();
/** geeft de gatmarkering van de tegel op x, z, als die er is */
export const gatOp = (x, z) => (GAT.size ? GAT.get(tk(Math.floor(x / T0), Math.floor(-z / T0))) : undefined);
/** geeft de grove kaart met grondsoorten terug */
export const kaart = () => KA,
  /** geeft de grove hoogtekaart terug */
  grof = () => HO;
/** bewaart de grove grondsoortkaart, hoogtekaart en afstanden tot de gebiedsrand */
export function zetBasis(k, h, r) {
  KA = k;
  HO = h;
  RD = r;
}
/** een vak van een live stad in de grove kaart zetten: soorten per 2 m en hoogtes per 10 m over de rechthoek { x, z, w, h } (meters), alleen in de tegels T */
export function lapBasis(C, T, A, H) {
  const w = C.w / 2,
    n = C.w / 10,
    s = KS / 2;
  for (const [ix, iy] of T) {
    const x = ix * T0,
      z = -(iy + 1) * T0,
      c0 = (x - GEB.x) / KS,
      r0 = (z - GEB.z) / KS,
      o = ((z - C.z) / 2) * w + (x - C.x) / 2;
    for (let r = Math.ceil(r0); r < Math.min(KM, r0 + T0 / KS); r++)
      for (let c = Math.ceil(c0); c < Math.min(KN, c0 + T0 / KS); c++)
        if (r > 0 && c > 0 && r < KM - 1 && c < KN - 1) KA[r * KN + c] = A[o + (r - r0) * s * w + (c - c0) * s];
    const a0 = (x - GEB.x) / 10,
      b0 = (z - GEB.z) / 10,
      p = ((z - C.z) / 10) * n + (x - C.x) / 10;
    for (let r = 0; r < 25; r++)
      for (let c = 0; c < 25; c++)
        if (b0 + r > 0 && a0 + c > 0 && b0 + r < HM - 1 && a0 + c < HN - 1)
          HO[(b0 + r) * HN + a0 + c] = H[p + r * n + c];
  }
}
/** geeft de geladen tegel op x, z en onthoudt de laatst gevonden */
export const tegelOp = (x, z) => {
  const ix = Math.floor(x / T0),
    iy = Math.floor(-z / T0);
  if (laatst && laatst.ix === ix && laatst.iy === iy && TG.has(laatst.k)) return laatst;
  const t = TG.get(tk(ix, iy));
  if (t) laatst = t;
  return t;
};
/** hoogte van de grond op x, z in meters uit de grove hoogtekaart */
export function grofT(x, z) {
  const c = clamp((x - GEB.x) / 10 - 0.5, 0, HN - 1.001),
    r = clamp((z - GEB.z) / 10 - 0.5, 0, HM - 1.001),
    i = c | 0,
    j = r | 0,
    u = c - i,
    v = r - j,
    k = j * HN + i;
  return ((HO[k] * (1 - u) + HO[k + 1] * u) * (1 - v) + (HO[k + HN] * (1 - u) + HO[k + HN + 1] * u) * v) / 100;
}
/** hoogte van het maaiveld op x, z in meters, zo mogelijk uit de fijne tegel */
export function terrain(x, z) {
  const t = tegelOp(x, z) || gatOp(x, z);
  if (!t) return grofT(x, z);
  const c = (x - t.ix * T0) / 2 + 0.5,
    r = ((t.iy + 1) * T0 + z) / 2 + 0.5,
    i = c | 0,
    j = r | 0,
    u = c - i,
    v = r - j,
    k = j * 127 + i,
    H = t.hoogte;
  return ((H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + 127] * (1 - u) + H[k + 128] * u) * v) / 100;
}
/** hoogte van het brugdek op x, z in meters, of null zonder brug */
export function deck(x, z) {
  const t = tegelOp(x, z);
  if (!t || !t.dek) return null;
  const D = t.dek,
    c = x - t.ix * T0 + 0.5,
    r = (t.iy + 1) * T0 + z + 0.5,
    i = c | 0,
    j = r | 0,
    k = j * 252 + i,
    u = c - i,
    v = r - j;
  let s = 0,
    w = 0,
    q = D[k];
  if (q > -32000) {
    const a = (1 - u) * (1 - v);
    s += q * a;
    w += a;
  }
  q = D[k + 1];
  if (q > -32000) {
    const a = u * (1 - v);
    s += q * a;
    w += a;
  }
  q = D[k + 252];
  if (q > -32000) {
    const a = (1 - u) * v;
    s += q * a;
    w += a;
  }
  q = D[k + 253];
  if (q > -32000) {
    const a = u * v;
    s += q * a;
    w += a;
  }
  return w > 0.35 ? s / w / 100 : null;
}
/** Dicht de kuil tussen de oprit en het brugdek. Het terrein zakt daar al naar de weg eronder terwijl het dek nog moet beginnen; zonder dit rijd je erin en klap je tegen de rand.
 *  Alleen op de weg, alleen in het verlengde van het dek, en alleen als er binnen vier meter weer gewone weg op dekhoogte ligt */
export function dichtBrug(t) {
  const D = t.dek;
  if (!D) return 0;
  const x0 = t.ix * T0 - 0.5,
    z0 = -(t.iy + 1) * T0 - 0.5,
    nu = [],
    ok = k => D[k] > -32000;
  let n = 0;
  for (let j = 2; j < 250; j++)
    for (let i = 2; i < 250; i++) {
      const k = j * 252 + i;
      if (!ok(k)) continue;
      const d = D[k] / 100;
      for (let q = 0; q < 8; q++) {
        const a = [1, 1, 0, -1, -1, -1, 0, 1][q],
          b = [0, 1, 1, 1, 0, -1, -1, -1][q];
        if (ok(k + b * 252 + a) || !ok(k - b * 252 - a) || !ok(k - 2 * (b * 252 + a))) continue;
        for (let m = 1; m < 5; m++) {
          const ii = i + a * m,
            jj = j + b * m;
          if (ii < 1 || jj < 1 || ii > 250 || jj > 250) break;
          const x = x0 + ii,
            z = z0 + jj,
            h = terrain(x, z),
            c = cls(x, z);
          if (c < 1 || c > 9 || h > d + 0.4) break;
          if (h > d - 0.22) {
            for (let u = 1; u <= m; u++)
              nu.push((j + b * u) * 252 + i + a * u, Math.round((d + ((h - d) * u) / m) * 100));
            break;
          }
        }
      }
    }
  for (let i = 0; i < nu.length; i += 2)
    if (!ok(nu[i])) {
      D[nu[i]] = nu[i + 1];
      n++;
    }
  return n;
}
/** grondsoort op x, z uit de grove kaart, 0 buiten het gebied */
export const kaartKlas = (x, z) => {
  const c = Math.floor((x - GEB.x) / KS),
    r = Math.floor((z - GEB.z) / KS);
  return c < 0 || r < 0 || c >= KN || r >= KM ? 0 : KA[r * KN + c];
};
/** meters tot de rand van het speelgebied (de gemeentegrens met een strook eromheen); buiten het gebied negatief */
export function rand(x, z) {
  if (!RD) return 2400 - Math.hypot(x, z);
  const c = clamp((x - GEB.x) / 25 - 0.5, 0, RN - 1.001),
    r = clamp((z - GEB.z) / 25 - 0.5, 0, RM - 1.001),
    i = c | 0,
    j = r | 0,
    u = c - i,
    v = r - j,
    k = j * RN + i;
  return (RD[k] * (1 - u) + RD[k + 1] * u) * (1 - v) + (RD[k + RN] * (1 - u) + RD[k + RN + 1] * u) * v;
}
/** houdt o (x, z) binnen de rand met marge m; geeft de richting naar buiten terug als er is bijgestuurd */
export function terug(o, m = 0) {
  let n = null;
  for (let i = 0; i < 4; i++) {
    const d = rand(o.x, o.z) - m;
    if (d >= 0) break;
    let gx = rand(o.x + 15, o.z) - rand(o.x - 15, o.z),
      gz = rand(o.x, o.z + 15) - rand(o.x, o.z - 15),
      l = Math.hypot(gx, gz);
    if (l < 1e-3) {
      gx = -o.x;
      gz = -o.z;
      l = Math.hypot(gx, gz) || 1;
    }
    gx /= l;
    gz /= l;
    o.x -= gx * d;
    o.z -= gz * d;
    n = { x: -gx, z: -gz };
  }
  return n;
}
/** grondsoort op x, z, uit de tegel of anders de grove kaart */
export const cls = (x, z) => {
  const t = tegelOp(x, z);
  if (!t) return gatOp(x, z) ? 6 /* effen bestrating: niet zwemmen, geen gras */ : kaartKlas(x, z);
  return t.klas[Math.min(499, (((t.iy + 1) * T0 + z) * 2) | 0) * 500 + (((x - t.ix * T0) * 2) | 0)];
};
/** grondsoort van de bovenste laag op x, z, of 0 */
export const clsTop = (x, z) => {
  const t = tegelOp(x, z);
  return t?.top ? t.top[Math.min(499, (((t.iy + 1) * T0 + z) * 2) | 0) * 500 + (((x - t.ix * T0) * 2) | 0)] : 0;
};
const OFF = new Float32Array(32);
for (const [c, o] of [
  [1, -0.1],
  [2, -0.1],
  [3, -0.07],
  [4, -0.07],
  [7, -0.08],
  [8, -0.08],
  [9, -0.03],
  [19, -0.05],
  [10, 0.02],
])
  OFF[c] = o;
/** hoogte van de grond onder een voertuig/persoon op hoogte y (kiest brugdek of maaiveld) */
G.plats = []; // losse vlakken, zoals tramperrons
const pg = new Map();
let pn = 0;
const PK = (x, z) => (Math.floor(x / 16) + 4000) * 10000 + Math.floor(z / 16) + 4000;
/** losse vloeren (perrons, bordessen) in een raster, zodat er per punt maar een paar bekeken worden */ function vloeren(
  x,
  z
) {
  if (G.plats.length !== pn) {
    pg.clear();
    pn = G.plats.length;
    for (const p of G.plats) {
      const r = Math.sqrt((p.r2 ||= (p.l + p.w) ** 2));
      for (let i = Math.floor((p.x - r) / 16); i <= Math.floor((p.x + r) / 16); i++)
        for (let j = Math.floor((p.z - r) / 16); j <= Math.floor((p.z + r) / 16); j++) {
          const k = (i + 4000) * 10000 + j + 4000,
            l = pg.get(k);
          if (l) l.push(p);
          else pg.set(k, [p]);
        }
    }
  }
  return pg.get(PK(x, z));
}
/** overdekte straat van de stad, als die er is */ const HAL = STAD.hal || {},
  CP = HAL.bereik || (() => false);
/** de vloer onder (x, z) voor voeten op hoogte y: de hoogste losse vloer die past, een helling (roltrap, trap) gaat voor de vloer er vlak boven; zonder y de begane grond */
export function ground(x, z, y = 1e9) {
  const F = vloeren(x, z);
  if (F) {
    const laag = y >= 1e9 && CP(x, z);
    let b = null,
      bh = 0,
      hel = null,
      hh = 0;
    for (const p of F) {
      const dx = x - p.x,
        dz = z - p.z;
      if (dx * dx + dz * dz > p.r2) continue;
      const u = dx * p.c + dz * p.s;
      if (Math.abs(u) > p.l || Math.abs(-dx * p.s + dz * p.c) > p.w || y >= (p.max || 1e10)) continue;
      const h = p.h + (p.sl ? clamp((u / p.l) * 0.5 + 0.5, 0, 1) * p.sl : 0);
      if (y <= h - 1 || (laag && h < 2)) continue;
      if (!b || (laag ? h < bh : h > bh)) {
        b = p;
        bh = h;
      }
      if (p.sl && (!hel || h > hh)) {
        hel = p;
        hh = h;
      }
    }
    if (hel && !laag && bh - hh < 1) {
      b = hel;
      bh = hh;
    }
    if (b) return { h: bh, c: b.cl ?? 14, deck: false, rol: b.rol || null };
  }
  const t = terrain(x, z),
    d = deck(x, z);
  /* kun je eronderdoor (een tunnelmond, waar het dek schuin naar de weg zakt), dan sta je er niet zomaar bovenop */
  if (d !== null && y > d - (d - t > 1.2 ? 0.9 : 1.3) && d > t - 1) {
    const c = clsTop(x, z) || 6;
    return { h: d + OFF[c], c, deck: true };
  }
  const c = cls(x, z);
  return { h: t + OFF[c], c, deck: false };
}

// ---- een dak boven de straat (winkelcentrum, station): de stad levert zelf de vorm in STAD.hal, zie docs/ENGINE.md
export const inKelder = HAL.kelder || (() => false);
/** onder de grond of onder een plein, met de voeten op hoogte y */
export const inGarage = (x, z, y) => {
  const g = inGat(HOLTE, x, z);
  return !!g && y < g[5] - 0.1;
};
/** hoogte (NAP) van het eerste plafond boven (x, z) voor iemand op hoogte y; null in de open lucht */
export function plafond(x, z, y = 3) {
  {
    const g = inGat(HOLTE, x, z);
    if (g && y < g[5] - 0.05) return g[5];
  }
  if (!CP(x, z)) return null;
  if (y < 6 && !inKelder(x, z, y)) {
    const F = vloeren(x, z);
    if (F)
      for (const p of F)
        if (p.h > 7 && !p.sl) {
          const dx = x - p.x,
            dz = z - p.z;
          if (Math.abs(dx * p.c + dz * p.s) < p.l && Math.abs(-dx * p.s + dz * p.c) < p.w) return p.h - 0.48;
        }
  }
  return HAL.plafond(x, z, y);
}
/** staat dit punt droog: onder een dak of onder een brug? */
export const overdekt = (x, z, y = 3) => {
  if (inGarage(x, z, y)) return true;
  if (CP(x, z)) {
    const p = plafond(x, z, y - 0.1);
    return p !== null && y < p + 6;
  }
  const d = deck(x, z);
  return d !== null && d > y + 2.2;
};
