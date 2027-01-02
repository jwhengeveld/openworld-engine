// Voertuigen in beeld: de modellen laden en alle autos, bussen en fietsen in een paar tekenopdrachten zetten.
// De modellen komen van CARLA (CC BY 4.0).
import { Veel, verweef, G } from '../kern/core.js';
import { px, ngm, maps } from '../bouw/modellen.js';
import { inSpiegel } from '../beeld/spiegel.js';
import { mats } from './wagenlak.js';
import { merkStuur } from './stuurwiel.js';
import { binnenkant } from './binnenkant.js';
import { zetHelm } from './motorrijder.js';
import { BEL } from './wagenbeeld.js';
import { WAGENS, FIETSEN } from './wagenlijst.js';
export { WAGENS, FIETSEN, kies, rijdtMee } from './wagenlijst.js';
export { busLijn } from './wagenbeeld.js';

export const AS = [0, 1, 2, 3, 4, 5, 6];
let wit;
/** geeft de gedeelde textuur van één pixel, eenmalig gemaakt */
export const WIT = () => (wit ??= px(0, 0, 0, 0, true));
const PL = {};
/** de texturen van een model; wagens met dezelfde platen delen ze */
const platen = (n, maat) => (PL[n] ??= maps('w_' + n, maat));
/** laadt één model; geeft { h, geo:{0,1,2,g}, a, g } */
export async function wagen(n) {
  const { h, m } = await ngm('w_' + n),
    t = h.tex
      ? { ...(await platen(WAGENS[n]?.tex || n, h.tex)) }
      : { C: px(255, 255, 255, 255, true), N: px(128, 128, 128, 0) };
  Object.assign(t, BEL[n]?.());
  const stuur = WAGENS[n]?.stuur;
  if (stuur) merkStuur(m[0], stuur);
  return { h, geo: m, ...mats(h, t, !heeftLampen(m[0]), stuur) };
}
/** heeft het model eigen achter- of koplampen? (een paar oude modellen niet) */
function heeftLampen(g) {
  const a = g?.attributes.aK;
  if (!a) return true;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i),
      k = x >> 4,
      f = x & 15;
    if ((k === 6 && f !== 3) || k === 8) return true;
  }
  return false;
}

// ---- tekenen: per model drie detailniveaus, alles in één keer per soort
let beeldNr = 0;
const EX = { kleur: true, vorig: true, extra: { iS: 1, iD: 4 } };
class Laag {
  constructor(scene, w, geo, cap, glas, schaduw, spiegel = true, castSh = true) {
    this.cap = cap;
    this.n = 0;
    const a = (this.a = new Veel(verweef(geo, ['aC', 'aK']), w.a, cap, EX));
    this.L = [a];
    a.castShadow = castSh && !schaduw;
    if (spiegel) inSpiegel(a);
    scene.add(a);
    if (glas) {
      const g = new Veel(verweef(glas, ['aC', 'aK']), w.g, cap, { deel: a });
      g.castShadow = false;
      g.renderOrder = 5;
      scene.add(g);
      this.L.push(g);
    }
    if (schaduw) {
      const s = new Veel(verweef(schaduw, ['aC', 'aK']), w.a, cap, { deel: a });
      s.layers.set(2);
      scene.add(s);
      this.L.push(s);
    }
  }
  put(M, col, dist, id, st, fl, L, o) {
    const a = this.a,
      i = this.n++,
      j = i * 16,
      k = i * 3,
      q = i * 5,
      E = a.E,
      K = a.K;
    M.toArray(a.A, j);
    if (o && o.vm && o.vf === beeldNr - 1) a.P.set(o.vm, j);
    else M.toArray(a.P, j);
    if (o) {
      M.toArray((o.vm ||= new Float32Array(16)), 0);
      o.vf = beeldNr;
    }
    K[k] = col[0];
    K[k + 1] = col[1];
    K[k + 2] = col[2];
    E[q] = dist;
    E[q + 1] = id;
    E[q + 2] = st;
    const s = o?.sch;
    E[q + 3] = s
      ? fl +
        16 *
          (Math.round(s[0] * 15) +
            16 * Math.round(s[1] * 15) +
            256 * Math.round(s[2] * 15) +
            4096 * Math.round(s[3] * 15))
      : fl;
    E[q + 4] = L;
  }
  end() {
    for (const m of this.L) m.klaar(this.n);
  }
}
const vloot = {},
  binnen = {}; // per model: hoe de binnenkant gemaakt wordt, en daarna de tekenlaag zelf
let KM = 900;
/** laadt alle modellen; caps: [dichtbij, midden, ver] */
export async function laadVloot(scene, TYPES, caps) {
  const fijn = { laag: 4, middel: 10, hoog: 16, ultra: 24 }[G.qn] || 10,
    mid = { laag: 20, middel: 32, hoog: 44, ultra: 60 }[G.qn] || 32;
  await Promise.all(
    [...Object.keys(WAGENS), ...Object.keys(FIETSEN)].map(async n => {
      const w = await wagen(n),
        h = w.h,
        g = w.geo,
        c = caps[n] || 40,
        f = FIETSEN[n],
        ax = i => h.wiel.filter(q => q.f === i).reduce((a, q, _, l) => a + q.c[0] / l.length, 0);
      if (g.helm) zetHelm(g.helm);
      vloot[n] = [
        new Laag(scene, w, g[0], f ? 14 : fijn, g.g, g[1]),
        new Laag(scene, w, g[1], f ? 40 : mid),
        new Laag(scene, w, g[2], c, null, null, false, false),
      ];
      if (!f) {
        const t = WAGENS[n];
        if (t.stuur)
          binnen[n] = { maak: y => new Laag(scene, w, binnenkant(g[0], y), 1, null, null, false, false), o: {} };
        TYPES[n] = {
          L: h.hi[0] - h.lo[0],
          w: Math.min(1.28, (h.hi[2] - h.lo[2]) / 2 - 0.1),
          wr: h.wiel[0].r,
          ax: [ax(1), ax(0)],
          H: h.hi[1],
          k: t.k,
          big: t.big,
          n: t.n,
          oog: t.oog || [ax(1) - 1.36, Math.min(h.hi[1] - 0.3, 1.95), -0.36],
          stuur: t.stuur,
        };
      }
    })
  );
}
/** begint een nieuw beeld: leegt de voertuiglijsten en berekent de camerafactor */
export function beginVloot() {
  beeldNr++;
  for (const n in vloot) for (const l of vloot[n]) l.n = 0;
  for (const n in binnen) if (binnen[n].laag) binnen[n].laag.n = 0;
  const c = G.R.cam;
  KM = (innerHeight * 0.5) / Math.tan((c.fov * Math.PI) / 360) / (c.zoom || 1);
}
/** M = matrix, o = voorwerp dat de vorige matrix onthoudt; kiest zelf het detailniveau naar grootte op het scherm en geeft het gekozen niveau terug (0/1/2 of -1) */
export function zetWagen(n, M, col, dist, id, st, fl = 0, L = -1, ref = 4.3, o = null) {
  const V = vloot[n];
  if (!V) return -1;
  const e = M.elements,
    c = G.R.cam.position,
    d0 = Math.hypot(e[12] - c.x, e[13] - c.y, e[14] - c.z),
    d = Math.max(
      0.1,
      G.kijkers ? Math.min(d0, ...G.kijkers.map(k => Math.hypot(e[12] - k.x, e[13] - k.y, e[14] - k.z))) : d0
    ),
    px = (ref / d) * KM,
    hiPx = { laag: 280, middel: 145, hoog: 110, ultra: 90 }[G.qn] || 145,
    midPx = { laag: 75, middel: 42, hoog: 34, ultra: 28 }[G.qn] || 42;
  let k = px > hiPx ? 0 : px > midPx ? 1 : 2;
  while (k < 3 && V[k].n >= V[k].cap) k++;
  if (k < 3) {
    V[k].put(M, col, dist, id, st, fl, L, o);
    return k;
  } else if (V[1].n < V[1].cap) {
    V[1].put(M, col, dist, id, st, fl, L, o);
    return 1;
  }
  return -1;
}
/** de binnenkant van je eigen auto (dak, raamlijsten), alleen voor wie uit eigen ogen kijkt; gemaakt zodra je hem nodig hebt */
export function zetBinnenkant(n, M, col, dist, id, oogH) {
  const b = binnen[n];
  if (!b) return;
  b.laag ??= b.maak(oogH - 0.2);
  if (!b.laag.n) b.laag.put(M, col, dist, id, 0, 0, -1, b.o);
}
/** rondt het tekenen van alle voertuigen van dit beeld af */
export function eindVloot() {
  for (const n in vloot) for (const l of vloot[n]) l.end();
  for (const n in binnen) binnen[n].laag?.end();
}
