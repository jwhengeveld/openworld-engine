// Een hele stad van niets tot spelbestanden. Draait in de hulpdraad (werker.js), maar kent zelf geen browser: plaatjes en opslag komen van buiten.
import {
  plaats,
  naarRd,
  inNederland,
  bgt,
  ahn,
  luchtfoto,
  gebouwen3d,
  nwb,
  osm,
  terrarium,
  ovKaart,
  vertrektijden,
} from './bronnen.js';
import { toeval, zwaar, rang, Raster } from './meetkunde.js';
import { klassen, hoogtes, kleurVlakken, grondTegel } from './grond.js';
import { vanBgt, vanOsm, pandenNl, pandenOsm, zee } from './vlakken.js';
import { panden } from './panden.js';
import { treinen, grind, perrongrond } from './trein.js';
import { laadSpoorkaart } from '../spoor/kaart.js';
import { openbaarVervoer, straatspoor } from './ov.js';
import { DAGDELEN } from './ov/tijden.js';
import { wegen, strepen, dingen, groen, hekken, geparkeerd, lijnen } from './inrichting.js';
import { plekken } from './plekken.js';
import { verdeelTegels, tegelBestand, basis, water, verte, geparkeerdBestand, net, hemel, verf } from './bestanden.js';
const PAD = 20;
const json = o => new TextEncoder().encode(JSON.stringify(o));
/** o: { id, la, lo, m: zijde in meters, naam } ; h: { stap(tekst, deel 0..1), klaar(naam, ms), foto(stukken) -> {w, h, d: rgba, jpg}, jpeg(w, h, rgba), schrijf(pad, bytes) } -> { stad, tijd, mist } */
export async function bouw({ id, la, lo, m, naam, regio, versie = 1 }, h) {
  const T0 = Date.now(),
    tijd = {},
    mist = [],
    af = Math.floor(m / 250 / 2) * 250,
    V = { x: -af, z: -af, w: m, h: m },
    nl = inNederland(la, lo);
  let nu = T0;
  const meet = n => {
    const t = Date.now();
    tijd[n] = t - nu;
    nu = t;
  };
  let rd = nl ? naarRd(la, lo).map(Math.round) : null,
    P = plaats(la, lo, rd);
  const zo = T0 % 1e9 && Math.abs(Math.round(la * 1e4) * 31 + Math.round(lo * 1e4));
  const r = toeval(zo);
  // ---- ophalen, alles tegelijk. De balk telt mee met wat er binnenkomt
  const bij = {},
    deel = (n, v) => {
      bij[n] = Math.min(1, (bij[n] || 0) + v);
      const W = nl ? { kaart: 3, pand: 3, hoogte: 2, foto: 1, wegen: 2 } : { wegen: 8, hoogte: 1 };
      let a = 0,
        b = 0;
      for (const k in W) {
        a += W[k];
        b += W[k] * (bij[k] || 0);
      }
      return b / a;
    },
    wat = {
      kaart: 'Straten en water ophalen',
      pand: 'Gebouwen ophalen',
      hoogte: 'Hoogte van de grond ophalen',
      foto: 'Kleuren ophalen',
      wegen: nl ? 'Wegen en bomen ophalen' : 'Straten en gebouwen ophalen',
      ov: 'Bus en tram ophalen',
    };
  const bron = (n, p, nodig) => {
      const t = Date.now();
      return p.then(
        v => {
          tijd['haal ' + n] = Date.now() - t;
          const q = deel(n, 1),
            open = Object.keys(wat).find(k => (nl || k === 'wegen' || k === 'hoogte' || k === 'ov') && !(bij[k] >= 1));
          h.stap(wat[open || n], q * 0.55);
          return v;
        },
        e => {
          tijd['haal ' + n] = Date.now() - t;
          deel(n, 1);
          if (nodig) throw e;
          mist.push(n);
          return null;
        }
      );
    },
    tel = n => v => h.stap(wat[n], deel(n, v) * 0.55),
    /** bus en tram, zodra de wegen er zijn: twee grote vragen tegelijk weigert de kaartserver soms */ vervoer = L =>
      L?.some(e => e.type === 'way' && e.nodes && e.id)
        ? Promise.all([bron('ov', ovKaart(P, V)), vertrektijden(P, V, DAGDELEN).catch(() => null)])
        : null;
  h.stap(nl ? wat.kaart : wat.wegen, 0.01);
  let B = null,
    G3 = null,
    dtm = null,
    dsm = null,
    foto = null,
    O = null,
    terr = null,
    OV = null;
  if (nl) {
    const half = v => {
        deel('hoogte', 0.5);
        return v;
      },
      eerst = await Promise.all([
        bron('kaart', bgt(rd, V, tel('kaart'))),
        bron('pand', gebouwen3d(P, V, tel('pand'))),
        bron(
          'hoogte',
          Promise.all([
            ahn('dtm', rd, V, PAD).then(half),
            ahn('dsm', rd, V, PAD)
              .then(half)
              .catch(() => null),
          ])
        ),
        h.foto ? bron('foto', luchtfoto(rd, V, h.px || 2048)) : null,
        bron(
          'wegen',
          osm(P, V, false, 28).catch(() => nwb(rd, V))
        ).then(L => {
          OV = vervoer(L);
          return L;
        }),
      ]);
    B = eerst[0];
    G3 = eerst[1];
    [dtm, dsm] = eerst[2] || [];
    O = eerst[4] || [];
    if (eerst[3]) foto = eerst[3];
    if (B && !B.wegdeel?.length && !B.waterdeel?.length) B = null; // net over de grens: daar kent Nederland geen kaart van
    if (!B) {
      rd = null;
      P = plaats(la, lo, null);
      G3 = dtm = dsm = foto = null;
      bij.wegen = bij.hoogte = 0;
    }
  }
  if (!B) {
    [O, terr] = await Promise.all([
      bron('wegen', osm(P, V, true, 55), true).then(L => {
        OV ??= vervoer(L);
        return L;
      }),
      bron('hoogte', terrarium(P, V)),
    ]);
    if (!O.some(e => e.tags?.highway)) throw Error('hier zijn geen straten');
  }
  // is de rest er al, dan hooguit 12 tellen op bus en tram wachten; daarna komt de stad er zonder
  OV = await Promise.race([OV, new Promise(r => setTimeout(r, 12e3, 'laat'))]);
  if (OV === 'laat') {
    OV = null;
    if (!mist.includes('ov')) mist.push('ov');
  }
  for (const e of O) if (/^(busway|bus_guideway)$/.test(e.tags?.highway)) e.tags.highway = 'service'; // een vrije busbaan hoort bij de weg
  meet('ophalen');
  // ---- grond
  h.stap('De grond neerleggen', 0.56);
  const n = m + 2 * PAD,
    K = { V, hek: [], basis: 0, dsm: !!dsm };
  if (!dtm) {
    dtm = { d: new Float32Array(n * n) };
    if (terr) {
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) dtm.d[j * n + i] = terr(V.x - PAD + i + 0.5, -V.z + PAD - j - 0.5);
    }
  }
  const D = dtm.d,
    S = dsm?.d;
  {
    const L = [];
    for (let i = 0; i < D.length; i += 97) if (D[i] === D[i]) L.push(D[i]);
    const lo = L.length ? rang(L, 0.03) : 0,
      hi = L.length ? rang(L, 0.97) : 0;
    if (lo < -12 || hi > 25) {
      K.basis = Math.round(lo - 2);
      for (let i = 0; i < D.length; i++) D[i] -= K.basis;
      if (S) for (let i = 0; i < S.length; i++) S[i] -= K.basis;
    }
  } // het spel rekent rond nul: in een hoge streek zakt alles even ver
  if (foto) {
    const f = await h.foto(foto).catch(() => null);
    if (f) {
      foto = f.jpg;
      const { w: fw, h: fh, d } = f,
        s = fw / V.w;
      K.foto = (x, y) => {
        const c = ((x - V.x) * s) | 0,
          q = ((-V.z - y) * s) | 0;
        if (x < V.x || y > -V.z || c >= fw || q >= fh) return null;
        const o = (q * fw + c) * 4;
        return [d[o], d[o + 1], d[o + 2]];
      };
    }
  }
  let los = { osm: O, bgt: B, dsm: S, speel: [] },
    PD = null;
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
    const T = new Raster(D, n, n, V.x - PAD, -V.z + PAD, 1);
    K.land = T;
    PD = pandenOsm(K, O, V);
  }
  klassen(K);
  const spoor = rd && O.some(e => e.tags?.railway === 'rail' && e.p) ? await laadSpoorkaart().catch(() => null) : null;
  grind(K, O, spoor, rd);
  meet('vlakken');
  hoogtes(K, D, S, PAD);
  perrongrond(K, O);
  K.hoog = (x, y, k) => (k === 17 ? K.peil.op(x, y) : K.land.op(x, y));
  if (S) {
    const A = new Raster(S, n, n, V.x - PAD, -V.z + PAD, 1);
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
  meet('hoogte en kleur');
  // ---- gebouwen
  h.stap('Gebouwen neerzetten', 0.64);
  if (B) PD = pandenNl(K, G3, B, O);
  K.P = PD;
  const aantal = panden(K, PD);
  meet('gebouwen');
  if (nl && !G3) mist.includes('pand') || mist.push('pand');
  // ---- wegen en alles wat erlangs staat
  h.stap('Wegen verbinden', 0.74);
  wegen(K, O);
  if (!K.edges.length && rd) {
    O.push(...(await nwb(rd, V).catch(() => [])));
    wegen(K, O);
  }
  dingen(K, los, r);
  hekken(K, los);
  geparkeerd(K, los, r);
  let ov = null;
  if (OV?.[0])
    try {
      ov = openbaarVervoer(K, O, ...OV, naam, P.naar);
      if (ov.abri.length) (K.ding.abri ??= []).push(...ov.abri);
    } catch (e) {
      h.meld?.('bus en tram: ' + (e.stack || e)); // zonder bus en tram is het nog steeds een stad
    }
  meet('bus en tram');
  meet('wegen en spullen');
  h.stap('Bomen planten', 0.8);
  groen(K, los, r);
  meet('bomen');
  // ---- wegschrijven
  const TL = [],
    TG = new Map();
  for (let y = -af / 250; y < (m - af) / 250; y++) for (let x = -af / 250; x < (m - af) / 250; x++) TL.push([x, y]);
  let k = 0,
    bytes = 0;
  const zet = async (p, b) => {
    bytes += b.length;
    await h.schrijf(p, b);
  };
  for (const [x, y] of TL) {
    h.stap('Straten leggen', 0.83 + (0.12 * k++) / TL.length);
    TG.set(x + '_' + y, grondTegel(K, x, y));
  }
  strepen(K, (x, y) => TG.get(Math.floor(x / 250) + '_' + Math.floor(y / 250)), O);
  meet('straten');
  h.stap('Alles bewaren', 0.95);
  verdeelTegels(K);
  for (const [x, y] of TL) await zet(`data/t/${x}_${y}.bin`, tegelBestand(K, TG.get(x + '_' + y), x, y));
  await zet('data/basis.bin', basis(K, TL));
  await zet('data/water.bin', water(TL.map(([x, y]) => [x, y, TG.get(x + '_' + y).W])));
  TG.clear();
  const ver = [];
  for (const [a, b, q] of verte(K)) {
    ver.push([a, b]);
    await zet(`data/ver_${a}_${b}.bin`, q);
  }
  await zet('data/parked.bin', geparkeerdBestand(K));
  const L = lijnen(K, los, r);
  straatspoor(K, L.rails);
  const [nb, wj] = net(K, L, ver);
  if (L.rails.length) Object.assign(wj, treinen(K, los.osm, L.rails, spoor, rd));
  if (ov?.ov) {
    Object.assign(wj, { lijnen: ov.lijnen, haltes: ov.haltes });
    await zet('data/ov.json', json(ov.ov));
  }
  await zet('data/net.bin', nb);
  await zet('data/world.json', json(wj));
  await zet('data/winkels.json', json({ merken: {}, puien: [], gangen: {}, vloer: [], eigen: [], leeg: {} }));
  await zet('data/kunst.json', json({ punten: [] }));
  meet('bewaren');
  h.stap('Licht en schaduw', 0.98);
  const [a, b] = hemel(K);
  await zet('data/hemel.webp', a);
  await zet('data/hoog.webp', b);
  if (K.foto) await zet('data/ortho.jpg', foto);
  else if (h.jpeg) await zet('data/ortho.jpg', await h.jpeg(m, m, verf(K)));
  meet('licht');
  const zk = O.find(e => e.tags?.amenity === 'hospital' && (e.xy || e.p)),
    zp = zk && (zk.xy || zwaar(zk.p)),
    stad = {
      id,
      naam,
      regio,
      bron: B ? 'nl' : 'osm',
      live: versie,
      versie: `${versie}.0.${Math.floor(T0 / 1000)}`,
      engineMin: '2.0.0',
      plek: [la, lo],
      ...(rd ? { rd } : {}),
      tegel: 250,
      venster: V,
      ...plekken(
        K,
        naam,
        zp && Math.abs(zp[0]) < m / 2 && Math.abs(zp[1]) < m / 2 ? { x: zp[0], z: -zp[1] } : null,
        zo
      ),
      dichtheid: Math.round(aantal / ((m * m) / 1e6)),
      lagen: [],
      ...(ov?.ov
        ? { ov: true, ovTijden: ov.ov.geschat ? (ov.verslag.echteTijden ? 'deels' : 'geschat') : 'echt' }
        : {}),
      ...(ov?.bussen.length ? { bussen: ov.bussen } : {}),
      ...(K.basis ? { nul: K.basis } : {}),
      mist,
    };
  await zet('stad.json', json(stad));
  tijd.totaal = Date.now() - T0;
  return {
    stad,
    tijd,
    mist,
    bytes,
    ov: ov?.verslag,
    aantal: {
      panden: aantal,
      bomen: K.boom.length,
      wegen: K.edges.length,
      autos: K.auto.length,
      struiken: K.struik.length,
      tegels: TL.length,
    },
  };
}
