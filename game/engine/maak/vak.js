// Eén vak van een stad, hooguit 1250 bij 1250 m: ophalen, bouwen en de tegels wegschrijven. Vakken weten niets van elkaar en kunnen dus tegelijk gemaakt worden (vakken.js);
// elk vak rekent met een strook van de buren mee, zodat er op de naad niets verspringt. Wat de hele stad nodig heeft (bouw.js) gaat als klein pakket terug.
import { plaats, bgt, ahn, luchtfoto, gebouwen3d, terrarium } from './bronnen.js';
import { toeval, rang, Raster } from './meetkunde.js';
import { klassen, hoogtes, kleurVlakken, grondTegel } from './grond.js';
import { vanBgt, vanOsm, pandenNl, pandenOsm, zee } from './vlakken.js';
import { panden } from './panden.js';
import { grind, perrongrond } from './trein.js';
import { laadSpoorkaart } from '../spoor/kaart.js';
import { wegen, strepen, zebras, dingen, groen, hekken, geparkeerd } from './inrichting.js';
import { verdeelTegels, tegelBestand, verte, basisVak, hemelVak, verfVak } from './bestanden.js';
import { stroken } from './heel.js';
const PAD = 20;
/** wat van de kaart in de buurt van dit vak ligt */
export function hier(O, V, pad = 60) {
  const x0 = V.x - pad,
    x1 = V.x + V.w + pad,
    y1 = -V.z + pad,
    y0 = -V.z - V.h - pad,
    raakt = p => {
      let a = 1e9,
        b = 1e9,
        c = -1e9,
        d = -1e9;
      for (let i = 0; i < p.length; i += 2) {
        if (p[i] < a) a = p[i];
        if (p[i] > c) c = p[i];
        if (p[i + 1] < b) b = p[i + 1];
        if (p[i + 1] > d) d = p[i + 1];
      }
      return a < x1 && c > x0 && b < y1 && d > y0;
    };
  return O.filter(e =>
    e.p ? raakt(e.p) : e.members ? e.members.some(m => m.p && raakt(m.p)) : e.xy ? raakt(e.xy) : false
  );
}
/** o: { V: rekenvenster, C: het vak zelf, T: [[ix, iy]], rd, la, lo, basis, naad, zaad, px, nr } ; osm: belofte met de kaart van heel het gebied ;
 *  h: { stap(deel 0..1), foto, schrijf } -> { C, T, rasters, dingen en tellingen } */
export async function vak(o, osm, h) {
  const { V, C, T, rd, la, lo } = o,
    P = plaats(la, lo, rd),
    mist = [],
    tijd = {},
    r = toeval(o.zaad),
    IN = new Set(T.map(t => t.join('_'))),
    in_ = (x, y) => IN.has(Math.floor(x / 250) + '_' + Math.floor(y / 250));
  let nu = Date.now(),
    deel = 0;
  const meet = n => {
      const t = Date.now();
      tijd[n] = t - nu;
      nu = t;
    },
    bij = d => h.stap?.((deel += d)),
    bron = (n, p, w) =>
      p.then(
        v => (bij(w), v),
        () => {
          bij(w);
          mist.push(n);
          return null;
        }
      ),
    twee = f => f().catch(() => f()); // één keer opnieuw, anders houdt de stad hier een gat
  let [B, G3, dtm, dsm, foto, O, terr] = rd
    ? await Promise.all([
        bron(
          'kaart',
          twee(() => bgt(rd, V)),
          0.1
        ),
        bron('pand', gebouwen3d(P, V), 0.1),
        bron('hoogte', ahn('dtm', rd, V, PAD), 0.1),
        bron('hoogte', ahn('dsm', rd, V, PAD), 0.1),
        h.foto ? bron('foto', luchtfoto(rd, V, o.px).then(h.foto), 0.1) : null,
        osm,
      ])
    : [null, null, null, null, null, await osm, await bron('hoogte', terrarium(P, V), 0.2)];
  O = hier(O, V);
  meet('ophalen');
  // ---- grond
  const nw = V.w + 2 * PAD,
    nh = V.h + 2 * PAD,
    K = { V, hek: [], basis: o.basis, dsm: !!dsm, naad: o.naad },
    D = dtm?.d || new Float32Array(nw * nh),
    S = dsm?.d;
  if (!dtm && (terr || dsm))
    for (let j = 0; j < nh; j++)
      for (let i = 0; i < nw; i++) D[j * nw + i] = terr ? terr(V.x - PAD + i + 0.5, -V.z + PAD - j - 0.5) : NaN;
  if (o.basis) {
    for (let i = 0; i < D.length; i++) D[i] -= o.basis;
    if (S) for (let i = 0; i < S.length; i++) S[i] -= o.basis;
  }
  if (foto) {
    const { w: fw, h: fh, d } = foto,
      sx = fw / V.w,
      sy = fh / V.h;
    K.foto = (x, y) => {
      const c = ((x - V.x) * sx) | 0,
        q = ((-V.z - y) * sy) | 0;
      if (x < V.x || y > -V.z || c >= fw || q >= fh) return null;
      const k = (q * fw + c) * 4;
      return [d[k], d[k + 1], d[k + 2]];
    };
  }
  let PD = null;
  const los = { osm: O, bgt: B, dsm: S, speel: [] };
  if (B) {
    K.vl = vanBgt(B);
    for (const f of B.functioneelgebied || [])
      if (/speel/.test(f.a.plus_type || f.a.type || '') && f.soort === 3) los.speel.push([f.g[0]]);
  } else {
    const q = vanOsm(O, V);
    K.vl = q.vl;
    los.speel = q.speel;
    const z = zee(K, q.kust);
    if (z) {
      K.vl.push(z);
      K.zee = true;
    }
    K.land = new Raster(D, nw, nh, V.x - PAD, -V.z + PAD, 1);
    if (!G3) PD = pandenOsm(K, O, V);
  }
  klassen(K);
  const spoor = rd && O.some(e => e.tags?.railway === 'rail' && e.p) ? await laadSpoorkaart().catch(() => null) : null;
  grind(K, O, spoor, rd);
  hoogtes(K, D, S, PAD);
  perrongrond(K, O);
  K.hoog = (x, y, k) => (k === 17 ? K.peil.op(x, y) : K.land.op(x, y));
  if (S) {
    const A = new Raster(S, nw, nh, V.x - PAD, -V.z + PAD, 1);
    K.dsmOp = v => {
      const [a, b, c, d] = v.d,
        L = [];
      for (let y = b + 0.5; y < d; y += Math.max(1, (d - b) / 12))
        for (let x = a + 0.5; x < c; x += Math.max(1, (c - a) / 12))
          if (K.op(x, y) === 18) {
            const z = A.bij(x, y);
            if (z === z && z !== undefined) L.push(z);
          }
      return L.length > 1 ? rang(L, 0.5) : NaN;
    };
  }
  kleurVlakken(K, r);
  meet('grond');
  bij(0.05);
  // ---- gebouwen, wegen en alles wat erlangs staat
  if (!PD) PD = pandenNl(K, G3, B, O);
  K.P = PD;
  panden(K, PD);
  meet('gebouwen');
  bij(0.1);
  wegen(K, O);
  zebras(K, O);
  dingen(K, los, r);
  hekken(K, los);
  geparkeerd(K, los, r);
  groen(K, los, r);
  meet('spullen');
  bij(0.1);
  // ---- wegschrijven: alleen wat in dit vak ligt, de strook eromheen doet de buurman
  const TG = new Map();
  for (const [x, y] of T) TG.set(x + '_' + y, grondTegel(K, x, y));
  strepen(K, (x, y) => TG.get(Math.floor(x / 250) + '_' + Math.floor(y / 250)));
  meet('straten');
  bij(0.15);
  K.boom = K.boom.filter(b => in_(b[0], b[1]));
  K.auto = K.auto.filter(b => in_(b[0], b[1]));
  for (const n in K.ding) K.ding[n] = K.ding[n].filter(b => in_(b[0], b[1]));
  verdeelTegels(K);
  const W = [];
  for (const [x, y] of T) W.push(h.schrijf(`data/t/${x}_${y}.bin`, tegelBestand(K, TG.get(x + '_' + y), x, y)));
  for (const k of [...K.pandT.keys()]) if (!IN.has(k)) K.pandT.delete(k);
  const ver = [];
  for (const [a, b, q] of verte(K)) {
    ver.push([a, b]);
    W.push(h.schrijf(`data/ver_${a}_${b}.bin`, q));
  }
  const uit = {
    C,
    T,
    V,
    mist: [...new Set(mist)],
    zee: !!K.zee,
    ver,
    water: T.map(([x, y]) => {
      const w = TG.get(x + '_' + y).W;
      return w.nv ? { t: [x, y], nv: w.nv, ni: w.ix.length, b: w.water() } : null;
    }).filter(Boolean),
    basis: basisVak(K, C),
    hemel: hemelVak(K, C),
    verf: rd ? null : verfVak(K, C),
    ding: K.ding,
    auto: K.auto,
    boom: K.boom,
    aantal: {
      panden: PD.filter(p => p.s !== undefined && in_(...p.c)).length,
      struiken: K.struik.filter(b => in_(b[0], b[1])).length,
    },
    ...stroken(K),
  };
  meet('bewaren');
  uit.tijd = tijd;
  uit.bytes = (await Promise.all(W)).reduce((s, n) => s + n, 0);
  meet('opslaan');
  bij(0.1);
  return uit;
}
/** alles in een uitkomst dat verhuisd kan worden in plaats van gekopieerd */
export const verhuis = u =>
  [u.kl, u.top, u.land?.A, u.peil?.A, u.dek?.A, u.basis.A, u.basis.H, u.basis.nat, u.hemel.I, u.hemel.O, u.verf]
    .filter(Boolean)
    .map(a => a.buffer);
