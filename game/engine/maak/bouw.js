// Een hele stad van niets tot spelbestanden. Draait in de hulpdraad (werker.js), maar kent zelf geen browser: plaatjes, opslag en de verdeling over hulpdraden komen van buiten.
// Hier staat wat over de hele stad gaat: welk gebied, het wegennet, bus en tram, treinen, speelplekken. De grond en de gebouwen worden per vak gemaakt (vak.js).
// Eerst komen de vakken rond het beginpunt: dan kan er gespeeld worden. Van de andere vakken wordt hier de opdracht klaargezet (bouw/a_b.bin); doorbouwen.js maakt ze daarna een voor een.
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
  plaatsgrens,
  land as welkLand,
  terrarium,
  vertrektijden,
} from './bronnen.js';
import { zwaar, rang, Raster, binnen, strook, vul } from './meetkunde.js';
import { treinen } from './trein.js';
import { laadSpoorkaart } from '../spoor/kaart.js';
import { openbaarVervoer, straatspoor } from './ov.js';
import { DAGDELEN } from './ov/tijden.js';
import { wegen, lijnen, SOORT } from './inrichting.js';
import { toeval } from './meetkunde.js';
import { plekken } from './plekken.js';
import { basis, water, geparkeerdBestand, net, hemel, verfKaart } from './bestanden.js';
import { straatlijst, gebied, aanvullen, controle } from './straten.js';
import { ringen } from './bronnen.js';
import { geheel } from './heel.js';
import { vak, hier } from './vak.js';
import { details, samen } from './doorbouwen.js';
import { opTijd } from './optijd.js';
import { t as tekst } from '../taal/index.js';
const T = 250,
  VAK = 5, // tegels per vak: even groot als de bestanden met de verre stad, dan hoort elk bestand bij één vak
  STROOK = 50,
  /** zo ver om het beginpunt staat alles er al voordat het spel begint, in meters: gewoon en op een tablet of telefoon */ EERST =
    [1300, 350],
  /** buiten Nederland: hooguit zo ver van het beginpunt af, ook als de gemeente groter is */ VERSTE = 12000,
  /** buiten Nederland: boven zoveel vierkante meter komen de voetpaden niet voor de hele plaats tegelijk */ GROOT = 1e8,
  /** 300 km²: de hele plaats van bijna elke stad; meer straten kan het wegennet van het spel niet aan */ MEEST = 4800;
const json = o => new TextEncoder().encode(JSON.stringify(o));
/** het vierkant van m bij m om het beginpunt, in tegels */
const vierkant = m => {
  const a = Math.floor(m / T / 2),
    n = Math.round(m / T),
    L = [];
  for (let y = -a; y < n - a; y++) for (let x = -a; x < n - a; x++) L.push([x, y]);
  return L;
};
/** het venster om een lijst tegels; `rond`: afgerond op zoveel tegels, zodat de grove kaarten van een grote stad met ruimere stappen precies passen */
const venster = (L, rond = 1) => {
  let [x, y, X, Y] = [1e9, 1e9, -1e9, -1e9];
  for (const t of L) {
    x = Math.min(x, t[0]);
    y = Math.min(y, t[1]);
    X = Math.max(X, t[0] + 1);
    Y = Math.max(Y, t[1] + 1);
  }
  [x, y] = [x, y].map(v => Math.floor(v / rond) * rond);
  [X, Y] = [X, Y].map(v => Math.ceil(v / rond) * rond);
  return { x: x * T, z: -Y * T, w: (X - x) * T, h: (Y - y) * T };
};
/** verdeelt de tegels in vakken, het vak van het beginpunt eerst */
function verdeel(TL) {
  const M = new Map();
  for (const t of TL) {
    const k = Math.floor(t[0] / VAK) + '_' + Math.floor(t[1] / VAK);
    (M.get(k) || M.set(k, []).get(k)).push(t);
  }
  const L = [...M].map(([k, T_]) => ({ a: +k.split('_')[0], b: +k.split('_')[1], T: T_, C: venster(T_) })),
    /** meters van het beginpunt tot het vak */ ver = q => Math.hypot(Math.max(q.C.x, 0, -q.C.x - q.C.w), Math.max(q.C.z, 0, -q.C.z - q.C.h)), // prettier-ignore
    mid = q => Math.hypot(q.C.x + q.C.w / 2, q.C.z + q.C.h / 2),
    s = STROOK,
    er = new Set(TL.map(t => t.join('_')));
  for (const q of L) {
    q.ver = ver(q);
    q.V = { x: q.C.x - s, z: q.C.z - s, w: q.C.w + 2 * s, h: q.C.h + 2 * s };
    /* de zijden waar een buurvak ligt */ const kant = f => q.T.some(t => er.has(f(t).join('_')) && !q.T.some(u => u.join() === f(t).join())); // prettier-ignore
    q.naad = { x: [], y: [] };
    if (kant(t => [t[0] - 1, t[1]])) q.naad.x.push(q.C.x);
    if (kant(t => [t[0] + 1, t[1]])) q.naad.x.push(q.C.x + q.C.w);
    if (kant(t => [t[0], t[1] + 1])) q.naad.y.push(-q.C.z);
    if (kant(t => [t[0], t[1] - 1])) q.naad.y.push(-q.C.z - q.C.h);
  }
  return L.sort((a, b) => a.ver - b.ver || mid(a) - mid(b));
}
/** De plaats in grote lijnen, 4 m per punt, uit wegen, water en bos: zo weten de kaart, de bussen en de boten al hoe het erbij ligt waar nog niets gebouwd is */
function schetsVan(O, V) {
  const w = Math.ceil(V.w / 4),
    h = Math.ceil(V.h / 4),
    A = new Uint8Array(w * h).fill(10),
    zet = (R, k) => vul(A, w, h, V.x, -V.z, 4, R, k),
    soort = t =>
      t.natural === 'water' ? 17 : t.natural === 'wood' || t.landuse === 'forest' ? 12 : t.landuse === 'residential' ? 13 : /^(industrial|commercial|retail)$/.test(t.landuse || '') ? 15 : 0; // prettier-ignore
  for (const k of [13, 15, 12, 17]) for (const e of O) if (e.tags && soort(e.tags) === k) for (const R of ringen(e)) zet(R, k); // prettier-ignore
  for (const e of O)
    if (e.p && /^(river|canal)$/.test(e.tags?.waterway || '') && !e.tags.tunnel) for (const R of strook(e.p, 5)) zet(R, 17); // prettier-ignore
  for (const e of O) {
    const t = e.tags || {},
      k = SOORT[t.highway];
    if (!e.p || k === undefined || (t.tunnel && t.tunnel !== 'no') || t.area === 'yes') continue;
    for (const R of strook(e.p, k < 3 ? 4.2 : k < 6 ? 3 : 2)) zet(R, k < 7 ? 1 : k === 7 ? 3 : 5);
  }
  return (x, y) => {
    const c = ((x - V.x) / 4) | 0,
      r = ((-V.z - y) / 4) | 0;
    return x < V.x || y > -V.z || c >= w || r >= h ? 0 : A[r * w + c];
  };
}
/** ligt (x, y) in zee? Van een kustlijn ligt het water rechts; zonder kust in de buurt: nee */
export function inZee(kust, x, y) {
  let m = 1e18,
    schuin = 0,
    zee = false;
  for (const p of kust)
    for (let i = 0; i + 3 < p.length; i += 2) {
      const dx = p[i + 2] - p[i],
        dy = p[i + 3] - p[i + 1],
        t = Math.max(0, Math.min(1, ((x - p[i]) * dx + (y - p[i + 1]) * dy) / (dx * dx + dy * dy || 1))),
        d = Math.hypot(p[i] + dx * t - x, p[i + 1] + dy * t - y),
        kant = (dx * (y - p[i + 1]) - dy * (x - p[i])) / (Math.hypot(dx, dy) || 1);
      // is een hoekpunt het dichtst bij, dan zijn twee stukken even ver: het stuk dat er het meest naar toe gekeerd ligt weet de goede kant
      if (d < m - 1e-6 || (d < m + 1e-6 && Math.abs(kant) > schuin)) {
        m = Math.min(m, d);
        schuin = Math.abs(kant);
        zee = kant < 0;
      }
    }
  return zee;
}
/** loopt er gewone weg door dit vak? Dan is het geen zee, wat de kustlijn ook zegt */
const heeftWeg = (O, V) => hier(O.filter(e => e.p && e.tags?.highway && !e.tags.bridge && !e.tags.tunnel), V, 0).length > 2; // prettier-ignore
/** de plaats buiten Nederland: de straten met een naam binnen de grens uit OpenStreetMap, in dezelfde vorm als de lijst van de BAG */
const lijstUit = (O, R) => {
  const M = new Map();
  for (const w of O) {
    const t = w.tags || {};
    if (w.type !== 'way' || !w.p || !t.name || !(SOORT[t.highway] <= 9) || SOORT[t.highway] === 0) continue;
    const i = (w.p.length >> 2) * 2;
    if (R && !R.some(r => binnen([r], w.p[i], w.p[i + 1]))) continue;
    (M.get(t.name) || M.set(t.name, []).get(t.name)).push(w.p);
  }
  return [...M].map(([n, g]) => ({ n, g }));
};
/** o: { id, la, lo, m: zijde in meters, of 0 voor de hele plaats, naam, zuinig: tablet of telefoon } ;
 *  h: { stap(tekst, deel 0..1), foto(stukken) -> { w, h, d }, fotoJpeg(stukken), jpeg(w, h, rgba), schrijf(pad, bytes) -> aantal bytes, vakken(opdrachten, osm(opdracht), stap) } -> { stad, tijd, mist, straten, later: opdrachten die nog moeten } */
export async function bouw(
  { id, la, lo, m, max = MEEST, naam, regio, px, zuinig, versie = 1, land: gegeven, landUrl },
  h
) {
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
  h.stap(tekst('bouw.stap.plek'), 0.01);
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
    om = { x: -1600, z: -1600, w: 3200, h: 3200 },
    /** kleinigheden rechttrekken: een vrije busbaan hoort bij de weg */ netjes = O => {
      for (const e of O) if (/^(busway|bus_guideway)$/.test(e.tags?.highway)) e.tags.highway = 'service';
      return O;
    };
  let grens = null,
    eerder = null,
    /* een wereldstad: de losse voetpaden komen dan per stuk in plaats van allemaal tegelijk */ groot = false;
  if (!rd && !m) {
    // buiten Nederland zegt OpenStreetMap waar de plaats ophoudt; de straten met een naam daarbinnen zijn de lijst
    h.stap(tekst('bouw.stap.grens'), 0.02);
    grens = await plaatsgrens(P, la, lo).catch(() => null);
    const r = grens?.R.flat() || [-2500, -2500, 2500, 2500],
      kap = v => Math.max(-VERSTE, Math.min(VERSTE, v));
    let [a, b, c, d] = [1e9, 1e9, -1e9, -1e9];
    for (let i = 0; i < r.length; i += 2) [a, b, c, d] = [Math.min(a, r[i]), Math.min(b, r[i + 1]), Math.max(c, r[i]), Math.max(d, r[i + 1])]; // prettier-ignore
    [a, b, c, d] = [a, b, c, d].map(kap);
    if (!(c - a > 500 && d - b > 500)) [a, b, c, d] = [-2500, -2500, 2500, 2500];
    h.stap(tekst('bouw.stap.straten'), 0.03);
    const Vg = { x: a, z: -d, w: c - a, h: d - b };
    groot = Vg.w * Vg.h > GROOT;
    eerder = netjes(await klok('wegen', osm(P, Vg, om, 150, !groot)));
    if (!eerder.some(e => e.tags?.highway)) throw Error('hier zijn geen straten');
    const L = lijstUit(eerder, grens?.R);
    L.bron = 'OpenStreetMap';
    if (L.length > 5) lijst = { plaats: grens?.naam, L };
  }
  const G = !m && lijst ? gebied(lijst.L, max) : null,
    // zonder straatlijst een vierkant dat elke computer aankan
    TL = G?.T || vierkant(m || (rd ? 3000 : 2500)),
    V = venster(TL, TL.length > 100 ? 4 : 1),
    zaad = Math.abs(Math.round(la * 1e4) * 31 + Math.round(lo * 1e4)),
    VK = verdeel(TL),
    IN = new Set(TL.map(t => t.join('_'))),
    in_ = (x, y) => IN.has(Math.floor(x / T) + '_' + Math.floor(y / T)),
    // wat er staat voordat het spel begint; blijft er daarna bijna niets over, dan gaat dat mee
    // in een wereldstad is elk stuk zwaar: daar alleen wat vlak om de speler ligt
    ruim = VK.filter(q => m || q.ver < EERST[zuinig || groot ? 1 : 0]).length,
    eerst = VK.length - ruim <= (zuinig || groot ? 0 : 2) ? VK.length : Math.max(1, ruim),
    // meters per punt van de grove kaart en van de kaart met hemellicht
    kaartStap = V.w * V.h > (zuinig ? 70e6 : 200e6) ? 4 : 2,
    lichtStap = 2 * Math.max(1, Math.ceil(Math.max(V.w, V.h) / (zuinig ? 2048 : 4096) / 2 - 0.5));
  if (G && lijst.plaats) naam = lijst.plaats; // wie een straat zoekt, krijgt de hele plaats waar die straat ligt
  // het land bepaalt borden, kentekens en strepen
  const land = rd ? 'NL' : gegeven || grens?.land || (await welkLand(la, lo).catch(() => undefined));
  meet('gebied');
  // ---- ophalen wat de hele stad nodig heeft; de vakken halen intussen hun eigen stuk
  h.stap(tekst('bouw.stap.straten'), 0.04);
  let aangevuld = [[], []];
  const S = venster(VK.slice(0, eerst).flatMap(q => q.T)),
    [grofR, kaartOsm] = [
      rd ? await klok('hoogte', ahnGrof(rd, V)).catch(() => null) : null,
      eerder
        ? Promise.resolve(eerder)
        : klok(
            'wegen',
            osm(P, V, S, rd ? 45 : 90).catch(e => {
              if (!rd) throw e;
              mist.add('wegen');
              return nwb(rd, V).catch(() => []); // valt de kaartserver uit, dan de wegen van het Rijk; later nog eens proberen
            })
          ).then(O => {
            if (!O.some(e => e.tags?.highway) && !rd) throw Error('hier zijn geen straten');
            netjes(O);
            if (lijst) aangevuld = aanvullen(O, lijst.L, in_);
            return O;
          }),
    ],
    fotoStad = rd && h.fotoJpeg ? klok('foto', luchtfoto(rd, V, px || 2048).then(h.fotoJpeg)).catch(() => null) : null,
    ovStad = kaartOsm.then(
      /* twee grote vragen tegelijk weigert de kaartserver soms */ L =>
        L.some(e => e.type === 'way' && e.nodes && e.id)
          ? Promise.all([
              klok('ov', ovKaart(P, V, 45)).catch(() => (mist.add('ov'), null)),
              vertrektijden(P, V, DAGDELEN).catch(() => null),
            ])
          : null,
      () => null
    ),
    // buiten Nederland ook de hoogte van de hele plaats, uit dezelfde kaart als de vakken
    grofT = rd ? null : await terrarium(P, V, Math.max(V.w, V.h) > 6000 ? 12 : 14).catch(() => null);
  let nul = 0;
  if (grofR || grofT) {
    const L = [];
    if (grofR) for (let i = 0; i < grofR.d.length; i += Math.ceil(grofR.d.length / 2e5)) grofR.d[i] === grofR.d[i] && L.push(grofR.d[i]); // prettier-ignore
    else for (let i = 0; i < 2500; i++) L.push(grofT(V.x + ((i % 50) + 0.5) * (V.w / 50), -V.z - (((i / 50) | 0) + 0.5) * (V.h / 50))); // prettier-ignore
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
      : grofT
        ? (x, y) => grofT(x, y) - nul
        : () => 0;
  // ---- de vakken
  let begonnen = false;
  const N = eerst,
    staat = new Array(N).fill(0),
    toon = (i, d, wat) => {
      if (begonnen) return; // een vak dat te laat is rekent nog even door
      staat[i] = Math.min(1, d);
      const som = staat.reduce((a, b) => a + b, 0) / N,
        af = staat.filter(v => v >= 0.99).length;
      h.stap(
        (wat || tekst('bouw.stap.vak')) + (N > 1 && af ? ` ${tekst('bouw.stukken', { af, n: N })}` : ''),
        0.06 + som * 0.78
      );
    },
    opdracht = VK.map((q, i) => ({
      ...q,
      rd,
      la,
      lo,
      land,
      landUrl,
      basis: nul,
      zaad: zaad + i * 7919,
      licht: Math.min(8, lichtStap),
      px: rd ? Math.min(2048, Math.round(1.3 * Math.max(q.V.w, q.V.h))) : 0,
    }));
  if (!rd) {
    // OpenStreetMap wordt per vier vakken tegelijk gevraagd: dat zijn een paar grote vragen in plaats van honderd kleine
    const M = new Map();
    for (const q of opdracht) {
      const k = Math.floor(q.a / 2) + '_' + Math.floor(q.b / 2);
      (M.get(k) || M.set(k, []).get(k)).push(q);
    }
    for (const [k, l] of M) for (const q of l) q.groep = { k, V: venster(l.flatMap(q => q.T)) };
    const O = await kaartOsm,
      kust = O.filter(e => e.tags?.natural === 'coastline' && e.p).map(e => e.p);
    if (kust.length)
      for (const q of opdracht) if (!hier(kust.map(p => ({ p })), q.V, 0).length) q.zee = inZee(kust, q.C.x + q.C.w / 2, -q.C.z - q.C.h / 2) && !heeftWeg(O, q.V); // prettier-ignore
  }
  const meer = details(P, groot),
    /** de kaart rond een vak: wat over de hele plaats opgehaald is, en buiten Nederland de gebouwen en de grond erbij */ osmBij =
      async q => {
        const [O, D] = await Promise.all([kaartOsm, q.groep ? meer(q.groep) : null]);
        return samen(hier(O, q.V), D && hier(D, q.V));
      };
  let rij = Promise.resolve();
  const maak = h.vakken
      ? h.vakken(opdracht.slice(0, eerst), osmBij, toon)
      : i =>
          // zonder hulpdraden na elkaar
          (rij = rij
            .catch(() => {})
            .then(() => {
              if (begonnen) throw Error('later');
              const o = opdracht[i];
              return vak(o, osmBij(o), { foto: h.foto, schrijf: h.schrijf, stap: (d, wat) => toon(i, d, wat) });
            })),
    uit = await opTijd(eerst, maak, { t0: T0, meld: h.meld }),
    L = uit.filter(Boolean),
    vast = opdracht.filter((q, i) => uit[i]);
  begonnen = true;
  for (const q of L) for (const n of q.mist) mist.add(n);
  const O = await kaartOsm;
  meet('vakken');
  for (const q of L) for (const n in q.tijd) tijd['vak ' + n] = (tijd['vak ' + n] || 0) + q.tijd[n];
  // ---- wat over de naden heen gaat
  h.stap(tekst('bouw.stap.verbind'), 0.86);
  const later = opdracht.filter(q => !vast.includes(q)),
    K = geheel(V, L, grof, IN, later.length ? schetsVan(O, V) : null),
    r = toeval(zaad);
  if (later.length)
    K.af = (x, y) => vast.some(q => q.a === Math.floor(x / (VAK * T)) && q.b === Math.floor(y / (VAK * T)));
  wegen(K, O);
  h.kijk?.(K, L, O);
  const straten = controle(K, O, lijst?.L, in_);
  Object.assign(straten, {
    plaats: lijst?.plaats,
    gebied: G?.hoe || 'vierkant',
    grens: grens?.naam,
    naam: aangevuld[0],
    nieuw: aangevuld[1].filter(n => K.names.includes(n)),
  });
  meet('wegennet');
  const OV = await Promise.race([ovStad, new Promise(r => setTimeout(r, 45e3, 'laat'))]); // hooguit 45 tellen op bus en tram wachten; daarna komt de stad er zonder
  if (OV === 'laat') mist.add('ov');
  let ov = null;
  if (OV?.[0] && OV !== 'laat')
    try {
      ov = openbaarVervoer(K, O, ...OV, naam, P.naar);
      for (const [x, y, z, a] of ov.abri) {
        const q = K.gemaakt(x, y) ? null : later.find(q => q.T.some(t => t[0] === Math.floor(x / T) && t[1] === Math.floor(y / T))); // prettier-ignore
        if (q) (q.abri ??= []).push([x, y, a]);
        else (K.ding.abri ??= []).push([x, y, z, a]);
      }
    } catch (e) {
      h.meld?.('bus en tram: ' + (e.stack || e)); // zonder bus en tram is het nog steeds een stad
    }
  meet('bus en tram');
  // ---- wegschrijven
  h.stap(tekst('bouw.stap.bewaar'), 0.9);
  let bytes = L.reduce((s, q) => s + q.bytes, 0);
  const zet = async (p, b) => {
    bytes += (await h.schrijf(p, b)) || 0;
  };
  await zet('data/basis.bin', basis(K, L, TL, (grofK || grofT) && grof, kaartStap));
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
  await zet(
    'data/winkels.json',
    json({ merken: {}, puien: L.flatMap(q => q.puien), gangen: {}, vloer: [], eigen: {}, leeg: {} })
  );
  await zet('data/kunst.json', json({ punten: [] }));
  h.stap(tekst('bouw.stap.schaduw'), 0.95);
  const [a, b] = hemel(K, L, (grofK || grofT) && grof, lichtStap);
  await zet('data/hemel.webp', a);
  await zet('data/hoog.webp', b);
  const foto = await fotoStad;
  if (foto) await zet('data/ortho.jpg', foto);
  else {
    if (rd) mist.add('foto');
    if (h.jpeg) await zet('data/ortho.jpg', await h.jpeg(V.w / kaartStap, V.h / kaartStap, verfKaart(K))); // prettier-ignore
  }
  // ---- de opdrachten voor de rest van de plaats
  if (later.length) {
    h.stap(tekst('bouw.stap.rest'), 0.97);
    const M = new Map(),
      over = [];
    for (const q of later) {
      q.later = true;
      q.punten = [];
      for (const t of q.T) M.set(t.join('_'), q);
    }
    let i = 0;
    for (const e of K.edges)
      for (let j = 0; j < e.p.length; j += 3, i++) {
        const q = M.get(Math.floor(e.p[j] / T) + '_' + Math.floor(e.p[j + 1] / T));
        if (!q) continue;
        const a = Math.min(j, e.p.length - 6),
          dx = e.p[a + 3] - e.p[a],
          dy = e.p[a + 4] - e.p[a + 1],
          l = Math.hypot(dx, dy) || 1;
        q.punten.push(i, Math.round(e.p[j] * 100) / 100, Math.round(e.p[j + 1] * 100) / 100, Math.round((dx / l) * 1e3) / 1e3, Math.round((dy / l) * 1e3) / 1e3, e.k, e.brug ? 1 : 0); // prettier-ignore
      }
    for (const q of later) over.push(h.schrijf(`bouw/${q.a}_${q.b}.bin`, json({ o: q, osm: hier(O, q.V) })));
    for (const b of await Promise.all(over)) bytes += b || 0;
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
      ...(land ? { land } : {}),
      live: versie,
      versie: `${versie}.0.${Math.floor(T0 / 1000)}`,
      engineMin: '2.0.0',
      plek: [la, lo],
      ...(rd ? { rd } : {}),
      tegel: T,
      venster: V,
      ...plekken(K, naam, zp ? { x: zp[0], z: -zp[1] } : null, zaad),
      dichtheid: Math.round(aantal / (L.reduce((s, q) => s + q.T.length, 0) / 16)),
      lagen: [],
      ...(kaartStap > 2 ? { kaartStap } : {}),
      ...(later.length ? { vakken: { alle: VK.map(q => [q.a, q.b]), vast: vast.map(q => [q.a, q.b]) } } : {}),
      ...(ov?.ov
        ? { ov: true, ovTijden: ov.ov.geschat ? (ov.verslag.echteTijden ? 'deels' : 'geschat') : 'echt' }
        : {}),
      ...(ov?.bussen.length ? { bussen: ov.bussen } : {}),
      ...(nul ? { nul } : {}),
      ...(groot ? { voet: true } : {}),
      mist: [...mist],
      // wat er naast OpenStreetMap gebruikt is, voor de bronvermelding in de stad
      ...(rd ? {} : { bronnen: [...new Map([...L.flatMap(q => q.bronnen), ...(grofT?.bron ? [grofT.bron] : [])].map(b => [b.id, b])).values()] }), // prettier-ignore
      straten: { gebied: straten.gebied, bron: straten.bron, stad: straten.stad, mist: straten.mist },
      km2: TL.length / 16,
    };
  await zet('stad.json', json(stad));
  tijd.totaal = Date.now() - T0;
  return {
    stad,
    tijd,
    mist: stad.mist,
    later: later.map(q => [q.a, q.b]),
    bytes,
    straten,
    ov: ov?.verslag,
    aantal: {
      km2: TL.length / 16,
      vakken: VK.length,
      eerst: vast.length,
      tegels: TL.length,
      panden: aantal,
      echt: L.reduce((s, q) => s + q.aantal.echt, 0),
      bomen: K.boom.length,
      wegen: K.edges.length,
      autos: K.auto.length,
      ...Object.fromEntries(['struiken', 'zaken', 'velden', 'doelen', 'spullen', 'straten'].map(n => [n, L.reduce((s, q) => s + q.aantal[n], 0)])), // prettier-ignore
    },
  };
}
