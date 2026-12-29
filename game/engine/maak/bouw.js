// Een hele stad van niets tot spelbestanden. Draait in de hulpdraad (werker.js), maar kent zelf geen browser: plaatjes, opslag en de verdeling over hulpdraden komen van buiten.
// Hier staat wat over de hele stad gaat: welk gebied, het wegennet, bus en tram, treinen, speelplekken. De grond en de gebouwen worden per vak gemaakt (vak.js).
import {
  plaats,
  naarRd,
  inNederland,
  kentBgt,
  ahnGrof,
  luchtfoto,
  nwb,
  osm,
  ovKaart,
  vertrektijden,
} from './bronnen.js';
import { zwaar, rang, Raster } from './meetkunde.js';
import { treinen } from './trein.js';
import { laadSpoorkaart } from '../spoor/kaart.js';
import { openbaarVervoer, straatspoor } from './ov.js';
import { DAGDELEN } from './ov/tijden.js';
import { wegen, lijnen } from './inrichting.js';
import { toeval } from './meetkunde.js';
import { plekken } from './plekken.js';
import { basis, water, geparkeerdBestand, net, hemel, verfKaart } from './bestanden.js';
import { straatlijst, gebied, aanvullen, controle } from './straten.js';
import { geheel } from './heel.js';
import { vak } from './vak.js';
const T = 250,
  VAK = 5, // tegels per vak: even groot als de bestanden met de verre stad, dan hoort elk bestand bij één vak
  STROOK = 50;
const json = o => new TextEncoder().encode(JSON.stringify(o));
/** het vierkant van m bij m om het beginpunt, in tegels */
const vierkant = m => {
  const a = Math.floor(m / T / 2),
    n = Math.round(m / T),
    L = [];
  for (let y = -a; y < n - a; y++) for (let x = -a; x < n - a; x++) L.push([x, y]);
  return L;
};
const venster = L => {
  const X = L.map(t => t[0]),
    Y = L.map(t => t[1]),
    x = Math.min(...X),
    y = Math.max(...Y);
  return { x: x * T, z: -(y + 1) * T, w: (Math.max(...X) + 1 - x) * T, h: (y + 1 - Math.min(...Y)) * T };
};
/** verdeelt de tegels in vakken, het vak van het beginpunt eerst; heel: alles in één keer (buiten Nederland) */
function verdeel(TL, heel) {
  const M = new Map();
  for (const t of TL) {
    const k = heel ? '' : Math.floor(t[0] / VAK) + '_' + Math.floor(t[1] / VAK);
    (M.get(k) || M.set(k, []).get(k)).push(t);
  }
  const L = [...M.values()].map(T_ => ({ T: T_, C: venster(T_) })),
    ver = q => Math.hypot(q.C.x + q.C.w / 2, q.C.z + q.C.h / 2),
    s = heel ? 0 : STROOK,
    er = new Set(TL.map(t => t.join('_')));
  for (const q of L) {
    q.V = { x: q.C.x - s, z: q.C.z - s, w: q.C.w + 2 * s, h: q.C.h + 2 * s };
    /* de zijden waar een buurvak ligt */ const kant = f => q.T.some(t => er.has(f(t).join('_')) && !q.T.some(u => u.join() === f(t).join())); // prettier-ignore
    q.naad = { x: [], y: [] };
    if (kant(t => [t[0] - 1, t[1]])) q.naad.x.push(q.C.x);
    if (kant(t => [t[0] + 1, t[1]])) q.naad.x.push(q.C.x + q.C.w);
    if (kant(t => [t[0], t[1] + 1])) q.naad.y.push(-q.C.z);
    if (kant(t => [t[0], t[1] - 1])) q.naad.y.push(-q.C.z - q.C.h);
  }
  return L.sort((a, b) => ver(a) - ver(b));
}
/** o: { id, la, lo, m: zijde in meters, of 0 voor de hele plaats, max: hoeveel tegels hooguit, naam } ;
 *  h: { stap(tekst, deel 0..1), foto(stukken) -> { w, h, d }, fotoJpeg(stukken), jpeg(w, h, rgba), schrijf(pad, bytes) -> aantal bytes, vakken(opdrachten, osm, stap) } -> { stad, tijd, mist, straten } */
export async function bouw({ id, la, lo, m, max = 400, naam, regio, px, versie = 1 }, h) {
  const T0 = Date.now(),
    tijd = {},
    mist = new Set();
  let nu = T0;
  const meet = n => {
      const t = Date.now();
      tijd[n] = t - nu;
      nu = t;
    },
    klok = (n, p) => {
      const t = Date.now();
      return p.finally(() => (tijd['haal ' + n] = Date.now() - t));
    };
  // ---- welk gebied
  h.stap('De plek opzoeken', 0.01);
  let rd = inNederland(la, lo) ? naarRd(la, lo).map(Math.round) : null,
    lijst = null;
  if (rd) {
    const [er, l] = await Promise.all([
      kentBgt(rd).catch(() => false),
      straatlijst(rd, la, lo).catch(() => (mist.add('straatnamen'), null)),
    ]);
    if (er) lijst = l;
    else rd = null; // net over de grens: daar kent Nederland geen kaart van
  }
  const P = plaats(la, lo, rd),
    G = !m && rd && lijst ? gebied(lijst.L, max) : null,
    // zonder straatlijst een vierkant dat elke computer aankan
    TL = G?.T || vierkant(m || (rd ? Math.min(3000, Math.floor(Math.sqrt(max)) * T) : max > 100 ? 2500 : 1000)),
    V = venster(TL),
    zaad = Math.abs(Math.round(la * 1e4) * 31 + Math.round(lo * 1e4)),
    VK = verdeel(TL, !rd),
    IN = new Set(TL.map(t => t.join('_'))),
    in_ = (x, y) => IN.has(Math.floor(x / T) + '_' + Math.floor(y / T));
  if (G && lijst.plaats) naam = lijst.plaats; // wie een straat zoekt, krijgt de hele plaats waar die straat ligt
  meet('gebied');
  // ---- ophalen wat de hele stad nodig heeft; de vakken halen intussen hun eigen stuk
  h.stap('De kaart ophalen', 0.02);
  let aangevuld = [[], []];
  const [grofR, kaartOsm] = [
      rd ? await klok('hoogte', ahnGrof(rd, V)).catch(() => null) : null,
      klok(
        'wegen',
        rd
          ? osm(P, V, false, 28).catch(() => (mist.add('wegen'), nwb(rd, V).catch(() => []))) // valt de kaartserver uit, dan de wegen van het Rijk; later nog eens proberen
          : osm(P, V, true, 55)
      ).then(O => {
        if (!O.some(e => e.tags?.highway) && !rd) throw Error('hier zijn geen straten');
        for (const e of O) if (/^(busway|bus_guideway)$/.test(e.tags?.highway)) e.tags.highway = 'service'; // een vrije busbaan hoort bij de weg
        if (lijst) aangevuld = aanvullen(O, lijst.L, in_);
        return O;
      }),
    ],
    fotoStad = rd && h.fotoJpeg ? klok('foto', luchtfoto(rd, V, px || 2048).then(h.fotoJpeg)).catch(() => null) : null,
    ovStad = kaartOsm.then(
      /* twee grote vragen tegelijk weigert de kaartserver soms */ L =>
        L.some(e => e.type === 'way' && e.nodes && e.id)
          ? Promise.all([
              klok('ov', ovKaart(P, V)).catch(() => (mist.add('ov'), null)),
              vertrektijden(P, V, DAGDELEN).catch(() => null),
            ])
          : null,
      () => null
    );
  let nul = 0;
  if (grofR || !rd) {
    let L = [];
    if (grofR) L = [...grofR.d].filter(z => z === z);
    const lo_ = L.length ? rang(L, 0.03) : 0,
      hi = L.length ? rang(L, 0.97) : 0;
    if (lo_ < -12 || hi > 25) nul = Math.round(lo_ - 2);
  } // het spel rekent rond nul: in een hoge streek zakt alles even ver
  const grofK = grofR && new Raster(grofR.d, grofR.w, grofR.h, V.x, -V.z, 10),
    grof = grofK
      ? (x, y) => {
          const z = grofK.bij(Math.max(V.x, Math.min(V.x + V.w - 1, x)), Math.max(-V.z - V.h + 1, Math.min(-V.z, y)));
          return z === z && z !== undefined ? z - nul : 0;
        }
      : () => 0;
  // ---- de vakken
  const N = VK.length,
    staat = new Array(N).fill(0),
    toon = (i, d) => {
      staat[i] = Math.min(1, d);
      const af = staat.filter(v => v >= 0.99).length,
        som = staat.reduce((a, b) => a + b, 0) / N;
      h.stap(N > 1 && af ? `${af} van de ${N} stukken klaar` : som < 0.3 ? 'De kaart ophalen' : 'Straten en gebouwen neerzetten', 0.04 + som * 0.82); // prettier-ignore
    },
    opdracht = VK.map((q, i) => ({ ...q, rd, la, lo, basis: nul, zaad: zaad + i * 7919, px: rd ? Math.min(2048, Math.round(((px || 2048) / 2000) * Math.max(q.V.w, q.V.h))) : 0 })); // prettier-ignore
  let L;
  if (h.vakken) L = await h.vakken(opdracht, kaartOsm, toon);
  else {
    L = [];
    for (const [i, o] of opdracht.entries())
      L.push(await vak(o, kaartOsm, { foto: h.foto, schrijf: h.schrijf, stap: d => toon(i, d) }));
  }
  for (const q of L) for (const n of q.mist) mist.add(n);
  const O = await kaartOsm;
  meet('vakken');
  for (const q of L) for (const n in q.tijd) tijd['vak ' + n] = (tijd['vak ' + n] || 0) + q.tijd[n];
  // ---- wat over de naden heen gaat
  h.stap('Wegen verbinden', 0.87);
  const K = geheel(V, L, grof),
    r = toeval(zaad);
  wegen(K, O);
  h.kijk?.(K, L, O);
  const straten = controle(K, O, lijst?.L, in_);
  Object.assign(straten, {
    plaats: lijst?.plaats,
    gebied: G?.hoe || 'vierkant',
    naam: aangevuld[0],
    nieuw: aangevuld[1].filter(n => K.names.includes(n)),
  });
  meet('wegennet');
  const OV = await Promise.race([ovStad, new Promise(r => setTimeout(r, 12e3, 'laat'))]); // hooguit 12 tellen op bus en tram wachten; daarna komt de stad er zonder
  if (OV === 'laat') mist.add('ov');
  let ov = null;
  if (OV?.[0] && OV !== 'laat')
    try {
      ov = openbaarVervoer(K, O, ...OV, naam, P.naar);
      if (ov.abri.length) (K.ding.abri ??= []).push(...ov.abri);
    } catch (e) {
      h.meld?.('bus en tram: ' + (e.stack || e)); // zonder bus en tram is het nog steeds een stad
    }
  meet('bus en tram');
  // ---- wegschrijven
  h.stap('Alles bewaren', 0.9);
  let bytes = L.reduce((s, q) => s + q.bytes, 0);
  const zet = async (p, b) => {
    bytes += (await h.schrijf(p, b)) || 0;
  };
  await zet('data/basis.bin', basis(K, L, TL, grofK && grof));
  await zet('data/water.bin', water(L.flatMap(q => q.water)));
  await zet('data/parked.bin', geparkeerdBestand(K));
  const LN = lijnen(K, { osm: O }, r);
  straatspoor(K, LN.rails);
  const [nb, wj] = net(
    K,
    LN,
    L.flatMap(q => q.ver)
  );
  if (LN.rails.length) {
    const spoor = rd && O.some(e => e.tags?.railway === 'rail' && e.p) ? await laadSpoorkaart().catch(() => null) : null; // prettier-ignore
    Object.assign(wj, treinen(K, O, LN.rails, spoor, rd));
  }
  if (ov?.ov) {
    Object.assign(wj, { lijnen: ov.lijnen, haltes: ov.haltes });
    await zet('data/ov.json', json(ov.ov));
  }
  await zet('data/net.bin', nb);
  await zet('data/world.json', json(wj));
  await zet('data/winkels.json', json({ merken: {}, puien: [], gangen: {}, vloer: [], eigen: [], leeg: {} }));
  await zet('data/kunst.json', json({ punten: [] }));
  h.stap('Licht en schaduw', 0.95);
  const [a, b] = hemel(K, L, grofK && grof);
  await zet('data/hemel.webp', a);
  await zet('data/hoog.webp', b);
  const foto = await fotoStad;
  if (foto) await zet('data/ortho.jpg', foto);
  else {
    if (rd) mist.add('foto');
    if (h.jpeg) await zet('data/ortho.jpg', await (L[0].verf && L.length === 1 ? h.jpeg(V.w, V.h, L[0].verf) : h.jpeg(V.w / 2, V.h / 2, verfKaart(K)))); // prettier-ignore
  }
  meet('bewaren');
  const zk = O.find(e => e.tags?.amenity === 'hospital' && (e.xy || e.p) && in_(...(e.xy || zwaar(e.p)))),
    zp = zk && (zk.xy || zwaar(zk.p)),
    aantal = L.reduce((s, q) => s + q.aantal.panden, 0),
    stad = {
      id,
      naam,
      regio,
      bron: rd ? 'nl' : 'osm',
      live: versie,
      versie: `${versie}.0.${Math.floor(T0 / 1000)}`,
      engineMin: '2.0.0',
      plek: [la, lo],
      ...(rd ? { rd } : {}),
      tegel: T,
      venster: V,
      ...plekken(K, naam, zp ? { x: zp[0], z: -zp[1] } : null, zaad),
      dichtheid: Math.round(aantal / (TL.length / 16)),
      lagen: [],
      ...(ov?.ov
        ? { ov: true, ovTijden: ov.ov.geschat ? (ov.verslag.echteTijden ? 'deels' : 'geschat') : 'echt' }
        : {}),
      ...(ov?.bussen.length ? { bussen: ov.bussen } : {}),
      ...(nul ? { nul } : {}),
      mist: [...mist],
      straten: { gebied: straten.gebied, bron: straten.bron, stad: straten.stad, mist: straten.mist },
      km2: TL.length / 16,
    };
  await zet('stad.json', json(stad));
  tijd.totaal = Date.now() - T0;
  return {
    stad,
    tijd,
    mist: stad.mist,
    bytes,
    straten,
    ov: ov?.verslag,
    aantal: {
      km2: TL.length / 16,
      vakken: N,
      tegels: TL.length,
      panden: aantal,
      bomen: K.boom.length,
      wegen: K.edges.length,
      autos: K.auto.length,
      struiken: L.reduce((s, q) => s + q.aantal.struiken, 0),
    },
  };
}
