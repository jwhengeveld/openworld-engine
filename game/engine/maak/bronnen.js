// Ophalen van open kaartgegevens, rechtstreeks in de browser en zonder sleutel. Alles komt terug in meters rond het midden van de stad (x = oost, y = noord).
// Nederland: BGT, 3D Basisvoorziening (Kadaster), AHN (hoogte) en de luchtfoto, allemaal via PDOK. Overal: OpenStreetMap via Overpass. Buiten Nederland de hoogte uit Terrain Tiles.
import { haalNet } from '../kern/cache.js';
import { mvt, tiff, glb, maal } from './lezers.js';
const RAD = Math.PI / 180;

// ---- coördinaten
/** lengte- en breedtegraad naar Rijksdriehoek en terug (benadering van Schreutelkamp en Strang van Hees, op een paar decimeter) */
export function naarRd(la, lo) {
  const a = 0.36 * (la - 52.1551744),
    b = 0.36 * (lo - 5.38720621);
  return [
    155000 +
      190094.945 * b -
      11832.228 * a * b -
      114.221 * a * a * b -
      32.391 * b ** 3 -
      0.705 * a -
      2.34 * a ** 3 * b -
      0.608 * a * b ** 3 -
      0.008 * b * b +
      0.148 * a * a * b ** 3,
    463000 +
      309056.544 * a +
      3638.893 * b * b +
      73.077 * a * a -
      157.984 * a * b * b +
      59.788 * a ** 3 +
      0.433 * b -
      6.439 * a * a * b * b -
      0.032 * a * b +
      0.092 * b ** 4 -
      0.054 * a * b ** 4,
  ];
}
/** zet Rijksdriehoekscoördinaten X en Y om naar breedte- en lengtegraad */
export function vanRd(X, Y) {
  const a = (X - 155000) * 1e-5,
    b = (Y - 463000) * 1e-5;
  return [
    52.1551744 +
      (3235.65389 * b -
        32.58297 * a * a -
        0.2475 * b * b -
        0.84978 * a * a * b -
        0.0655 * b ** 3 -
        0.01709 * a * a * b * b -
        0.00738 * a +
        0.0053 * a ** 4 -
        0.00039 * a * a * b ** 3 +
        0.00033 * a ** 4 * b -
        0.00012 * a * b) /
        3600,
    5.38720621 +
      (5260.52916 * a +
        105.94684 * a * b +
        2.45656 * a * b * b -
        0.81885 * a ** 3 +
        0.05594 * a * b ** 3 -
        0.05607 * a ** 3 * b +
        0.01199 * b -
        0.00256 * a ** 3 * b * b +
        0.00128 * a * b ** 4 +
        0.00022 * b * b -
        0.00022 * a * a +
        0.00026 * a ** 5) /
        3600,
  ];
}
/** het vaste land van Nederland, ruim genomen; of er echt gegevens zijn blijkt bij het ophalen */
export const inNederland = (la, lo) => la > 50.74 && la < 53.6 && lo > 3.3 && lo < 7.25;
/** rekent om tussen graden en meters rond (la0, lo0); met `rd` volgens Rijksdriehoek, anders op het raakvlak */
export function plaats(la0, lo0, rd) {
  if (rd)
    return {
      la0,
      lo0,
      rd,
      naar: (la, lo) => {
        const p = naarRd(la, lo);
        return [p[0] - rd[0], p[1] - rd[1]];
      },
      van: (x, y) => vanRd(x + rd[0], y + rd[1]),
    };
  const s = Math.sin(la0 * RAD),
    n = 6378137 / Math.sqrt(1 - 0.00669438 * s * s),
    ky = ((n * (1 - 0.00669438)) / (1 - 0.00669438 * s * s)) * RAD,
    kx = n * Math.cos(la0 * RAD) * RAD;
  return {
    la0,
    lo0,
    rd: null,
    naar: (la, lo) => [(lo - lo0) * kx, (la - la0) * ky],
    van: (x, y) => [la0 + y / ky, lo0 + x / kx],
  };
}
/** omsluitende grenzen van gebied V na omrekenen met P, met een extra rand pad */
export function hoeken(P, V, pad = 0) {
  const L = [
    [V.x - pad, -V.z + pad],
    [V.x + V.w + pad, -V.z + pad],
    [V.x - pad, -(V.z + V.h) - pad],
    [V.x + V.w + pad, -(V.z + V.h) - pad],
  ].map(q => P.van(...q));
  return [
    Math.min(...L.map(q => q[0])),
    Math.min(...L.map(q => q[1])),
    Math.max(...L.map(q => q[0])),
    Math.max(...L.map(q => q[1])),
  ];
}

/** ophalen met een grens op de tijd en één nieuwe poging */
async function haal(url, { keer = 2, sec = 20, ...o } = {}) {
  for (let i = 1; ; i++)
    try {
      return await Promise.race([
        haalNet(url, o, null, sec * 1000),
        new Promise((_, nee) => setTimeout(() => nee(Error('te traag: ' + new URL(url).host)), sec * 1500)),
      ]);
    } catch (e) {
      if (i >= keer || /\b(400|404)\b/.test(e.message)) throw e;
      await new Promise(r => setTimeout(r, 400 * i));
    }
}
/** ophalen wat meer vakken van een stad nodig hebben: een hulpdraad vraagt het via `deler.haal` aan de draad die de vakken verdeelt, dan gaat elk stuk maar één keer over het net */
export const deler = { haal: null };
const samen = u => (deler.haal ? deler.haal(u) : haal(u));
/** hetzelfde stuk maar één keer ophalen: `n` tegelijk, en de laatste `mb` megabyte blijft bij de hand */
export function deelHaal(n = 24, mb = 150) {
  const M = new Map(),
    R = [];
  let open = 0,
    vol = 0;
  const door = () => {
    while (open < n && R.length) {
      const [u, ok, nee] = R.shift();
      open++;
      haal(u)
        .then(b => {
          vol += b.length;
          for (const [k, q] of M) {
            if (vol <= mb * 1e6) break;
            if (q.b && k !== u) {
              vol -= q.b;
              M.delete(k);
            }
          }
          const q = M.get(u);
          if (q) q.b = b.length;
          ok(b);
        }, nee)
        .finally(() => {
          open--;
          door();
        });
    }
  };
  return u => {
    let q = M.get(u);
    if (!q) {
      M.set(u, (q = { b: 0 }));
      q.p = new Promise((ok, nee) => R.push([u, ok, nee]));
      q.p.catch(() => M.delete(u));
      door();
    }
    return q.p;
  };
}
/** haalt een tekst op */
export const tekst = async (u, o) => new TextDecoder().decode(await haal(u, o));
const tekstSamen = async u => new TextDecoder().decode(await samen(u));
/** een lijst afwerken met hooguit n tegelijk */
export async function rij(L, n, f) {
  const uit = new Array(L.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, L.length) }, async () => {
      while (i < L.length) {
        const k = i++;
        uit[k] = await f(L[k], k);
      }
    })
  );
  return uit;
}

// ---- Nederland
const BGT = 'https://api.pdok.nl/kadaster/bgt/ogc/v1/tiles/NetherlandsRDNewQuad/12/',
  BM = 215.04;
export const BGTLAGEN = new Set([
  'wegdeel',
  'ondersteunendwegdeel',
  'spoor',
  'onbegroeidterreindeel',
  'begroeidterreindeel',
  'waterdeel',
  'ondersteunendwaterdeel',
  'pand',
  'overigbouwwerk',
  'overbruggingsdeel',
  'kunstwerkdeel',
  'scheiding',
  'vegetatieobject',
  'bord',
  'kast',
  'mast',
  'paal',
  'straatmeubilair',
  'functioneelgebied',
]);
/** Een kaartblad loopt een stukje door over zijn rand. Hier wordt alles precies op de rand (0 tot 1) afgeknipt: punten erbuiten vervallen, lijnen worden stukken, vlakken blijven dicht.
 *  Losse hoekpunten naar de rand schuiven mag niet: dan draait elke schuine kant mee en ligt een weg bij de naad als een punt over zijn buren */
export function opBlad(g, soort) {
  const uit = [];
  for (const p of g) {
    if (soort === 1) {
      const q = [];
      for (let i = 0; i < p.length; i += 2)
        if (p[i] >= 0 && p[i] < 1 && p[i + 1] >= 0 && p[i + 1] < 1) q.push(p[i], p[i + 1]);
      if (q.length) uit.push(q);
      continue;
    }
    if (p.every(v => v >= 0 && v <= 1)) {
      uit.push(p.slice());
      continue;
    }
    if (soort === 2) {
      let q = [];
      for (let i = 0; i + 3 < p.length; i += 2) {
        const a = [p[i], p[i + 1]],
          d = [p[i + 2] - a[0], p[i + 3] - a[1]];
        let t0 = 0,
          t1 = 1;
        for (const k of [0, 1]) {
          if (!d[k]) {
            if (a[k] < 0 || a[k] > 1) t1 = -1;
            continue;
          }
          const u = -a[k] / d[k],
            v = (1 - a[k]) / d[k];
          t0 = Math.max(t0, Math.min(u, v));
          t1 = Math.min(t1, Math.max(u, v));
        }
        if (t1 > t0) {
          if (t0 > 0 || !q.length) {
            if (q.length) uit.push(q);
            q = [a[0] + d[0] * t0, a[1] + d[1] * t0];
          }
          q.push(a[0] + d[0] * t1, a[1] + d[1] * t1);
        }
        if (t1 < 1 && q.length) {
          uit.push(q);
          q = [];
        }
      }
      if (q.length) uit.push(q);
      continue;
    }
    let q = p;
    for (const [k, rand, om] of [
      [0, 0, 1],
      [0, 1, -1],
      [1, 0, 1],
      [1, 1, -1],
    ]) {
      const r = [];
      for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) {
        const a = (q[j + k] - rand) * om,
          b = (q[i + k] - rand) * om;
        if (a >= 0 !== b >= 0) {
          const t = a / (a - b),
            c = [q[j] + (q[i] - q[j]) * t, q[j + 1] + (q[i + 1] - q[j + 1]) * t];
          c[k] = rand;
          r.push(c[0], c[1]);
        }
        if (b >= 0) r.push(q[i], q[i + 1]);
      }
      q = r;
    }
    if (q.length >= 6) uit.push(q);
  }
  return uit;
}
/** de Basisregistratie Grootschalige Topografie: per laag [{ soort, a, g }] in meters. `rand` = zijden die op de grens van een kaartblad liggen, bestaan alleen op papier */
export async function bgt(rd, V, tel) {
  const c0 = Math.floor((rd[0] + V.x + 285401.92) / BM),
    c1 = Math.floor((rd[0] + V.x + V.w + 285401.92) / BM),
    r0 = Math.floor((903401.92 - rd[1] + V.z) / BM),
    r1 = Math.floor((903401.92 - rd[1] + V.z + V.h) / BM),
    L = [];
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) L.push([r, c]);
  const uit = {};
  let mis = 0;
  await rij(L, 12, async ([r, c]) => {
    let m;
    try {
      m = mvt(await samen(`${BGT}${r}/${c}?f=mvt`), BGTLAGEN);
    } catch (e) {
      mis++;
      return;
    } finally {
      tel?.(1 / L.length);
    }
    const x = c * BM - 285401.92 - rd[0],
      y = 903401.92 - r * BM - rd[1];
    for (const n in m)
      for (const f of m[n]) {
        if (f.a.status && f.a.status !== 'bestaand') continue;
        const g = opBlad(f.g, f.soort);
        if (!g.length) continue;
        for (const q of g)
          for (let i = 0; i < q.length; i += 2) {
            q[i] = x + q[i] * BM;
            q[i + 1] = y - q[i + 1] * BM;
          }
        (uit[n] ??= []).push({ soort: f.soort, a: f.a, g });
      }
  });
  if (mis > L.length * 0.3) throw Error('de kaart van PDOK antwoordt niet');
  uit.mis = mis;
  return uit;
}
/** kent de Nederlandse kaart deze plek? Net over de grens zijn de bladen leeg */
export async function kentBgt(rd) {
  const L = await bgt(rd, { x: -100, z: -100, w: 200, h: 200 });
  return !!(L.wegdeel?.length || L.waterdeel?.length || L.begroeidterreindeel?.length);
}
/** de grond op 10 m, voor een heel gebied in één keer: { w, h, d } */
export const ahnGrof = (rd, V) =>
  haal(
    `https://service.pdok.nl/rws/ahn/wcs/v1_0?service=WCS&version=2.0.1&request=GetCoverage&coverageId=dtm_05m&format=image/tiff&subset=x(${rd[0] + V.x},${rd[0] + V.x + V.w})&subset=y(${rd[1] - V.z - V.h},${rd[1] - V.z})&scaleFactor=0.05`,
    { sec: 20 }
  ).then(tiff);
/** Actueel Hoogtebestand Nederland op 1 m: { w, h, d } vanaf (V.x - pad, noord) */
export const ahn = (soort, rd, V, pad) => {
  const x = rd[0] + V.x - pad,
    y = rd[1] - V.z - V.h - pad;
  return haal(
    `https://service.pdok.nl/rws/ahn/wcs/v1_0?service=WCS&version=2.0.1&request=GetCoverage&coverageId=${soort}_05m&format=image/tiff&subset=x(${x},${x + V.w + 2 * pad})&subset=y(${y},${y + V.h + 2 * pad})&scaleFactor=0.5`,
    { sec: 25 }
  ).then(tiff);
};
/** luchtfoto in n x n stukken (de dienst geeft hooguit 2048 punten per keer): { n, L: [[kolom, rij, jpeg]] } */
export const luchtfoto = (rd, V, px) => {
  const n = px > 2048 ? 2 : 1,
    w = V.w / n,
    h = V.h / n,
    lang = Math.max(V.w, V.h),
    mw = Math.round((px * V.w) / lang / n),
    mh = Math.round((px * V.h) / lang / n),
    L = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) L.push([c, r]);
  return Promise.all(
    L.map(async ([c, r]) => {
      const b = await haal(
        `https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0?service=WMS&version=1.3.0&request=GetMap&layers=Actueel_orthoHR&styles=&crs=EPSG:28992&bbox=${rd[0] + V.x + c * w},${rd[1] - V.z - (r + 1) * h},${rd[0] + V.x + (c + 1) * w},${rd[1] - V.z - r * h}&width=${mw}&height=${mh}&format=image/jpeg`,
        { sec: 25 }
      );
      if (b[0] !== 255) throw Error('geen luchtfoto');
      return [c, r, b];
    })
  ).then(L => ({ n, L }));
};
const B3 = 'https://api.pdok.nl/kadaster/3d-basisvoorziening/ogc/v1/collections/gebouwen/3dtiles';
/** gebouwmodellen met dakvorm: Map van BAG-nummer -> { jaar, gz: maaiveld, t: driehoeken [x, y, z ...] } ; hoogte nog boven de ellipsoïde */
export async function gebouwen3d(P, V, tel) {
  const [s, w, n, e] = hoeken(P, V, 30).map(v => v * RAD),
    L = [];
  const loop = async (t, basis, m) => {
    const r = t.boundingVolume.region,
      k = t.transform ? maal(m, t.transform) : m;
    if (r && (r[0] > e || r[2] < w || r[1] > n || r[3] < s)) return;
    let u = t.content?.uri || t.content?.url;
    const W = [];
    if (u) {
      u = new URL(u, basis).href;
      if (/\.json/.test(u.split('?')[0])) W.push(tekstSamen(u).then(q => loop(JSON.parse(q).root, u, k)));
      else if (!t.children?.length) L.push([u, k]);
    }
    for (const c of t.children || []) W.push(loop(c, basis, k));
    await Promise.all(W);
  };
  await loop(JSON.parse(await tekstSamen(B3)).root, B3 + '/', [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const uit = new Map();
  let mis = 0;
  await rij(L, 8, async ([u, k]) => {
    try {
      const g = glb(await samen(u)),
        op = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1],
        id = g.tabel('identificatie'),
        jaar = g.tabel('oorspronkelijkBouwjaar'),
        gz = g.tabel('rf_h_ground'),
        st = g.tabel('status');
      for (const p of g.prim.length > 1 ? g.prim.slice(1) : g.prim) {
        // het eerste stuk is alleen de plattegrond
        const M = maal(maal(k, op), p.m),
          q = p.punt,
          X = new Float32Array(q.length),
          s =
            q instanceof Float32Array
              ? 1
              : q instanceof Int16Array
                ? 1 / 32767
                : q instanceof Int8Array
                  ? 1 / 127
                  : q instanceof Uint16Array
                    ? 1 / 65535
                    : 1 / 255,
          norm = g.j.accessors[g.j.meshes[0].primitives[0].attributes.POSITION].normalized,
          f = norm ? s : 1;
        for (let i = 0; i < q.length; i += 3) {
          const a = q[i] * f,
            b = q[i + 1] * f,
            c = q[i + 2] * f,
            [la, lo, h] = bol(
              M[0] * a + M[4] * b + M[8] * c + M[12],
              M[1] * a + M[5] * b + M[9] * c + M[13],
              M[2] * a + M[6] * b + M[10] * c + M[14]
            ),
            l = P.naar(la, lo);
          X[i] = l[0];
          X[i + 1] = l[1];
          X[i + 2] = h;
        }
        const per = new Map();
        for (let i = 0; i < p.ix.length; i += 3) {
          const n = p.id[p.ix[i]];
          let l = per.get(n);
          if (!l) per.set(n, (l = []));
          l.push(p.ix[i], p.ix[i + 1], p.ix[i + 2]);
        }
        for (const [n, l] of per) {
          const nr = (id?.[n] || 'x' + n).slice(-16);
          if (uit.has(nr) || /gesloopt|niet gerealiseerd|ingetrokken/i.test(st?.[n] || '')) continue;
          const a = X[l[0] * 3],
            b = X[l[0] * 3 + 1];
          if (a < V.x - 30 || a > V.x + V.w + 30 || -b < V.z - 30 || -b > V.z + V.h + 30) continue;
          const t = new Float32Array(l.length * 3);
          for (let i = 0; i < l.length; i++) {
            const o = l[i] * 3;
            t[i * 3] = X[o];
            t[i * 3 + 1] = X[o + 1];
            t[i * 3 + 2] = X[o + 2];
          }
          uit.set(nr, { jaar: jaar?.[n] || 1980, gz: gz?.[n], t });
        }
      }
    } catch (e) {
      mis++;
    }
    tel?.(1 / L.length);
  });
  if (L.length && mis === L.length) throw Error('de gebouwen van PDOK antwoorden niet');
  return uit;
}
/** aardvast stelsel naar breedte, lengte en hoogte (WGS84) */
function bol(x, y, z) {
  const a = 6378137,
    e = 0.00669437999014,
    p = Math.hypot(x, y);
  let la = Math.atan2(z, p * (1 - e)),
    n = a;
  for (let i = 0; i < 3; i++) {
    const s = Math.sin(la);
    n = a / Math.sqrt(1 - e * s * s);
    la = Math.atan2(z + e * n * s, p);
  }
  return [la / RAD, Math.atan2(y, x) / RAD, p / Math.cos(la) - n];
}
/** terugval voor het wegennet: Nationaal Wegenbestand (Rijkswaterstaat, CC0), in dezelfde vorm als de wegen uit OpenStreetMap. De dienst geeft hooguit 1000 wegvakken per keer */
export async function nwb(rd, V) {
  const N = 1000,
    F = [],
    blad = async i =>
      JSON.parse(
        await tekst(
          `https://service.pdok.nl/rws/nationaal-wegenbestand-wegen/wfs/v1_0?service=WFS&version=2.0.0&request=GetFeature&typeNames=wegvakken&outputFormat=application/json&srsName=EPSG:28992&count=${N}&startIndex=${i * N}&bbox=${rd[0] + V.x},${rd[1] - V.z - V.h},${rd[0] + V.x + V.w},${rd[1] - V.z},EPSG:28992`
        )
      ).features;
  for (let i = 0; i < 30; i += 4) {
    const L = await Promise.all([0, 1, 2, 3].map(k => blad(i + k)));
    for (const l of L) F.push(...l);
    if (L.some(l => l.length < N)) break;
  }
  return F.flatMap(f => {
    const a = f.properties,
      L = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates,
      fiets = /fiets/i.test(a.wgtypeOms || '') || a.bstCode === 'FP';
    return L.map(c => ({
      type: 'way',
      tags: {
        highway: fiets
          ? 'cycleway'
          : a.wegbehsrt === 'R'
            ? 'motorway'
            : a.wegbehsrt === 'P'
              ? 'secondary'
              : +a.frc < 5
                ? 'tertiary'
                : 'residential',
        name: a.sttNaam || '',
        oneway: a.rijrichtng === 'H' ? 'yes' : a.rijrichtng === 'T' ? '-1' : 'no',
      },
      nodes: c.map(q => Math.round(q[0]) + ',' + Math.round(q[1])),
      p: c.flatMap(q => [q[0] - rd[0], q[1] - rd[1]]),
    }));
  });
}

// ---- overal: OpenStreetMap
const OVER = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
/** servers waar geen verbinding mee te krijgen was, of die om rust vroegen: tot wanneer we ze overslaan */
const DICHT = new Map();
/**
 * Eerst de hoofdserver; blijft die stil of is hij te druk, dan komt er steeds een spiegel bij. Wie het eerst antwoordt wint. Zijn ze allemaal vol, dan met
 * `nogeens` na een steeds langere pauze opnieuw, tot `sec` om is: een volle server heeft vaak een paar tellen later weer plaats
 */
function overpass(q, sec, nogeens) {
  return new Promise((ok, nee) => {
    let k = 0,
      ronde = 0,
      open = 0,
      klaar = false,
      klok;
    const af = [],
      stop = () => {
        klaar = true;
        clearTimeout(klok);
        for (const a of af) a.abort();
      },
      volg = () => {
        clearTimeout(klok);
        if (klaar) return;
        if (k >= OVER.length) {
          if (!open) {
            if (nogeens) {
              k = 0;
              klok = setTimeout(volg, Math.min(12000, 4000 * ++ronde));
              return;
            }
            stop();
            nee(Error('OpenStreetMap antwoordt niet'));
          }
          return;
        }
        const server = OVER[k++];
        if (DICHT.get(server) > Date.now()) return volg();
        const a = new AbortController();
        af.push(a);
        open++;
        fetch(server, {
          method: 'POST',
          body: 'data=' + encodeURIComponent(q),
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          signal: a.signal,
        })
          .then(async r => {
            // te vaak gevraagd: deze server een tijdje met rust laten
            if (r.status === 429) DICHT.set(server, Date.now() + 1e3 * Math.min(120, +r.headers.get('retry-after') || 30)); // prettier-ignore
            if (!r.ok) throw Error('bezet');
            // deze server levert: geen spiegel erbij terwijl het antwoord binnenkomt, in een grote stad is dat honderden megabytes
            clearTimeout(klok);
            const j = await r.json();
            if (!j.elements || (!j.elements.length && /error|timed out/i.test(j.remark || ''))) throw Error('leeg');
            if (!klaar) {
              stop();
              ok(j.elements);
            }
          })
          .catch(e => {
            if (e instanceof TypeError && !klaar) DICHT.set(server, Date.now() + 120e3); // geen verbinding: iets anders dan vol
            open--;
            volg();
          });
        // een grote vraag rekent lang voor het antwoord begint: dan niet al na 7 tellen drie servers tegelijk aan het werk zetten
        klok = setTimeout(volg, Math.max(7000, (sec * 1000) / 4));
      };
    setTimeout(() => {
      if (!klaar) {
        stop();
        nee(Error('OpenStreetMap antwoordt niet'));
      }
    }, sec * 1000);
    volg();
  });
}
/** antwoorden van OpenStreetMap klaarzetten: punten in meters, en geen tekens die in het spel als opmaak werken (iedereen kan namen invullen) */
function klaarzetten(P, L) {
  for (const e of L) {
    for (const k in e.tags) if (/[<>]/.test(e.tags[k])) e.tags[k] = e.tags[k].replace(/[<>]/g, '');
    if (e.geometry) e.p = lijn(P, e.geometry);
    if (e.members) for (const m of e.members) if (m.geometry) m.p = lijn(P, m.geometry);
    const c = e.center || e;
    if (c.lat !== undefined) e.xy = P.naar(c.lat, c.lon);
    delete e.geometry;
  }
  return L;
}
const vak_ = (P, V, pad) =>
  hoeken(P, V, pad)
    .map(v => v.toFixed(6))
    .join(',');
/** Alles wat over de hele plaats gaat, in één vraag: wegen, sporen, water en bos in grote lijnen, winkels en losse dingen. Adressen alleen rond het begin (S); een hele stad heeft er te veel.
 *  Met `bomen` ook losse bomen (in Nederland komen die uit de hoogtekaart) */
export async function osm(P, V, S, sec = 60, stoep = true) {
  // in een wereldstad zijn de losse voetpaden een derde van het antwoord: dan alleen rond het begin, verder weg per stuk (osmVlakken)
  const wegen = stoep ? 'way[highway];' : `(way[highway][highway!~"^(${VOET})$"];way[highway~"^(${VOET})$"](${vak_(P, S, 200)}););`; // prettier-ignore
  const L = await overpass(
    `[out:json][timeout:${sec - 5}][bbox:${vak_(P, V, 20)}];${wegen}out body geom qt;(way[railway~"^(rail|tram|light_rail)$"];way[waterway~"^(river|canal|stream|ditch)$"];way[barrier~"^(hedge|fence|wall)$"];way[natural=coastline];way[leisure=pitch][sport];);out tags geom qt;(way[natural~"^(water|wood)$"];relation[natural~"^(water|wood)$"][type=multipolygon];way[landuse~"^(forest|residential|industrial|commercial|retail)$"];);out tags geom qt;(node[highway~"^(traffic_signals|crossing|street_lamp|bus_stop)$"];node[amenity~"^(bench|waste_basket|recycling|bicycle_parking|post_box)$"];node[barrier=bollard];node[tourism=artwork];node[playground];);out tags qt;(nwr[shop][name];nwr[amenity~"^(${HORECA})$"][name];nwr[amenity=hospital];);out tags center qt;nwr["addr:housenumber"]["addr:street"](${vak_(P, S, 0)});out tags center ${Math.round(Math.min(6000, Math.max(900, S.w * S.h * 2e-4)))};`,
    sec,
    true
  );
  return klaarzetten(P, L);
}
const VOET = 'footway|path|steps';
const HORECA = 'restaurant|cafe|pub|bar|fast_food|ice_cream|pharmacy|bank|cinema|theatre|library|post_office|dentist|doctors|clinic|kindergarten|driving_school'; // prettier-ignore
/** buiten Nederland: gebouwen, grond, water en groen van een stuk van de plaats */
export async function osmVlakken(P, V, sec = 60, voet = false) {
  return klaarzetten(
    P,
    await overpass(
      `[out:json][timeout:${sec - 5}][bbox:${vak_(P, V, 70)}];${voet ? `way[highway~"^(${VOET})$"];out body geom qt;` : ''}(way[building];relation[building];way["building:part"];way[natural~"^(water|wood|scrub|grassland|heath|sand|beach|bare_rock|wetland|glacier)$"];relation[natural~"^(water|wood|scrub|grassland|sand|beach)$"];way[landuse];relation[landuse~"^(forest|grass|meadow|reservoir|basin)$"];way[leisure~"^(park|garden|pitch|playground|golf_course|track|swimming_pool)$"];relation[leisure=park];way[amenity=parking];way["area:highway"];way[waterway=riverbank];relation[waterway=riverbank];way[place=square];way[man_made=pier];);out body geom qt;node[natural=tree];out tags qt;`,
      sec,
      true
    )
  );
}
/** de landcode (ISO 3166-1, twee hoofdletters) uit een antwoord van Nominatim, of undefined */
export const landCode = j => /^[a-z]{2}$/i.exec(j?.address?.country_code || '')?.[0].toUpperCase();
/** in welk land ligt dit punt? Voor als er geen plaatsgrens gevraagd is */
export const land = async (la, lo) =>
  landCode(
    JSON.parse(
      await tekst(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=3&lat=${la}&lon=${lo}`, {
        keer: 2,
        sec: 8,
      })
    )
  );
/** De grens van een plaats buiten Nederland volgens OpenStreetMap: { naam, R: [[x, y, ...] per stuk] } in meters, of null. Eén vraag, alleen bij het maken */
export async function plaatsgrens(P, la, lo) {
  const j = JSON.parse(
    await tekst(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=nl&polygon_geojson=1&polygon_threshold=0.0005&lat=${la}&lon=${lo}`,
      { keer: 2, sec: 12 }
    )
  );
  const g = j.geojson;
  if (!g || !/Polygon$/.test(g.type)) return { R: null, land: landCode(j) };
  return {
    land: landCode(j),
    naam: String(j.name || '').replace(/[<>&"]/g, ''),
    R: (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map(q => q[0].flatMap(([o, a]) => P.naar(a, o))),
  };
}
/** Waarvoor een pand gebruikt wordt en hoeveel adressen erin zitten, uit de BAG: Map van BAG-nummer -> { doel, n } */
export async function gebruik(rd, V) {
  const uit = new Map(),
    blad = async i =>
      JSON.parse(
        await tekst(
          `https://service.pdok.nl/lv/bag/wfs/v2_0?service=WFS&version=2.0.0&request=GetFeature&typeNames=bag:pand&outputFormat=application/json&srsName=EPSG:28992&count=1000&startIndex=${i * 1000}&propertyName=identificatie,gebruiksdoel,aantal_verblijfsobjecten&bbox=${rd[0] + V.x},${rd[1] - V.z - V.h},${rd[0] + V.x + V.w},${rd[1] - V.z},EPSG:28992`
        )
      ).features;
  for (let i = 0; i < 12; i++) {
    const L = await blad(i);
    for (const { properties: p } of L) uit.set(p.identificatie, { doel: p.gebruiksdoel || '', n: +p.aantal_verblijfsobjecten || 0 }); // prettier-ignore
    if (L.length < 1000) break;
  }
  return uit;
}
/** de lijnen van bus en tram door het gebied (van langeafstandsbussen niet), met hun haltes. De wegen zelf zitten al in het antwoord van `osm` */
export async function ovKaart(P, V, sec = 20) {
  const b = hoeken(P, V)
      .map(v => v.toFixed(6))
      .join(','),
    L = await overpass(
      `[out:json][timeout:${sec - 4}];rel[type=route][route~"^(bus|tram|light_rail|trolleybus|subway|ferry)$"]["service"!~"^(long_distance|international|school|tourism)$"]["network"!~"flix",i]["operator"!~"flix",i](${b})->.r;.r out body;rel(br.r)[type=route_master];out body;node(r.r)(${b});out body;way(r.r:"platform","platform_entry_only","platform_exit_only")(${b});out tags center;`,
      sec
    );
  for (const e of L) {
    for (const k in e.tags) if (/[<>]/.test(e.tags[k])) e.tags[k] = e.tags[k].replace(/[<>]/g, '');
    const c = e.center || e;
    if (c.lat !== undefined) [e.la, e.lo] = [c.lat, c.lon];
  }
  return L;
}
/** Vertrektijden rond de stad uit Transitous (gemeenschapsdienst, vrij voor open en niet-commerciële projecten die zuinig vragen; voorwaarden: transitous.org/api, bronnen: transitous.org/sources).
 *  Vier vragen per stad, alleen bij het bouwen: van elk dagdeel (ov/tijden.js) een uur, alle haltes in één keer. Geeft [{ deel, id, lijn, tram, naar, t, la, lo }]; t in seconden na middernacht, plaatselijke tijd */
export async function vertrektijden(P, V, delen, sec = 9) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + ((9 - d.getUTCDay()) % 7 || 7)); // de eerstvolgende dinsdag
  const [la, lo] = P.van(V.x + V.w / 2, -V.z - V.h / 2),
    straal = Math.round(Math.hypot(V.w, V.h) / 2),
    uit = [];
  let zone = null,
    schuif = Math.round(lo / 15) * 60;
  const vraag = async (dd, i) => {
    const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (dd.dag === 'z' ? 2 : 0), dd.vraag, -schuif)); // prettier-ignore
    const j = JSON.parse(
      await tekst(
        `https://api.transitous.org/api/v1/stoptimes?center=${la.toFixed(5)},${lo.toFixed(5)}&radius=${straal}&exactRadius=true&time=${t.toISOString().slice(0, 19)}Z&n=1&window=3600&mode=BUS,TRAM&withAlerts=false`,
        { keer: 1, sec }
      )
    );
    for (const q of j.stopTimes || []) {
      const p = q.place,
        ms = Date.parse(p.scheduledDeparture || p.scheduledArrival);
      if (!ms || q.cancelled || q.tripCancelled) continue;
      if (!zone) {
        zone = p.tz || 'UTC';
        schuif = verschil(zone, ms);
      }
      const l = new Date(ms + schuif * 6e4);
      uit.push({ deel: i, id: q.tripId, lijn: q.routeShortName, tram: q.mode === 'TRAM', naar: String(q.headsign || '').replace(/[<>]/g, ''), t: l.getUTCHours() * 3600 + l.getUTCMinutes() * 60, la: p.lat, lo: p.lon }); // prettier-ignore
    }
  };
  await vraag(delen[0], 0); // hieruit volgt de tijdzone; antwoordt hij niet, dan de rest ook niet vragen
  if (uit.length) await Promise.all(delen.slice(1).map((dd, i) => vraag(dd, i + 1).catch(() => {})));
  return uit;
}
/** minuten die de klok in deze tijdzone voorloopt op UTC */
const verschil = (zone, ms) => {
  try {
    const q = {};
    for (const p of new Intl.DateTimeFormat('en-GB', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(ms)) q[p.type] = +p.value; // prettier-ignore
    return Math.round((Date.UTC(q.year, q.month - 1, q.day, q.hour, q.minute) - ms) / 6e4);
  } catch {
    return 0;
  }
};
const lijn = (P, g) => {
  const u = [];
  for (const q of g) if (q) u.push(...P.naar(q.lat, q.lon));
  return u;
};
/** vlakken van een weg of een relatie: [[buitenrand, gat, gat], ...] ; losse stukken rand worden aan elkaar gelegd */
export function ringen(e) {
  if (e.p) {
    const p = e.p,
      n = p.length;
    if (n < 8) return [];
    return [[Math.hypot(p[0] - p[n - 2], p[1] - p[n - 1]) < 0.05 ? p.slice(0, -2) : p]];
  }
  const los = r => {
    const S = (e.members || []).filter(m => m.p?.length >= 4 && (m.role === 'inner') === r).map(m => m.p),
      uit = [];
    while (S.length) {
      let a = S.pop();
      for (let door = true; door;) {
        door = false;
        const n = a.length;
        if (Math.hypot(a[0] - a[n - 2], a[1] - a[n - 1]) < 0.1) break;
        for (let i = 0; i < S.length; i++) {
          const b = S[i],
            m = b.length;
          const bij = (x, y) => Math.hypot(a[n - 2] - x, a[n - 1] - y) < 0.1;
          if (bij(b[0], b[1])) a = a.concat(b.slice(2));
          else if (bij(b[m - 2], b[m - 1])) {
            const o = [];
            for (let k = m - 4; k >= 0; k -= 2) o.push(b[k], b[k + 1]);
            a = a.concat(o);
          } else continue;
          S.splice(i, 1);
          door = true;
          break;
        }
      }
      if (a.length >= 8)
        uit.push(Math.hypot(a[0] - a[a.length - 2], a[1] - a[a.length - 1]) < 0.1 ? a.slice(0, -2) : a);
    }
    return uit;
  };
  const B = los(false),
    G = los(true);
  return B.length ? [[...B, ...G]] : [];
}
/** hoogte buiten Nederland: Mapterhorn (tegels van 512 punten, vaak fijner gemeten), anders Terrain Tiles van AWS (o.a. SRTM).
 *  Allebei open data in terrarium-codering. Geeft een functie (x, y) -> meters, met .bron als Mapterhorn geleverd heeft */
export async function terrarium(P, V, z = 14) {
  // een tegel van 512 op z - 1 is even fijn als een van 256 op z; buiten de gebieden met fijne metingen houdt Mapterhorn op bij 12
  for (const n of new Set([z - 1, Math.min(z - 1, 12)]))
    try {
      const f = await tegels(P, V, n, 512, (x, y) => `https://tiles.mapterhorn.com/${n}/${x}/${y}.webp`);
      f.bron = { id: 'mapterhorn', naam: 'Mapterhorn', licentie: '© Mapterhorn (mapterhorn.com/attribution)' };
      return f;
    } catch {}
  return tegels(P, V, z, 256, (x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`);
}
/** de hoogtetegels van gebied V op niveau z, van `px` punten breed */
async function tegels(P, V, z, px, adres) {
  const n = 2 ** z,
    [s, w, no, e] = hoeken(P, V, 60),
    X = lo => ((lo + 180) / 360) * n,
    Y = la => ((1 - Math.asinh(Math.tan(la * RAD)) / Math.PI) / 2) * n,
    x0 = Math.floor(X(w)),
    x1 = Math.floor(X(e)),
    y0 = Math.floor(Y(no)),
    y1 = Math.floor(Y(s)),
    W = (x1 - x0 + 1) * px,
    H = (y1 - y0 + 1) * px,
    A = new Float32Array(W * H),
    L = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) L.push([x, y]);
  await rij(L, 6, async ([x, y]) => {
    const im = await createImageBitmap(new Blob([await haal(adres(x, y))]), {
        colorSpaceConversion: 'none',
        premultiplyAlpha: 'none',
      }),
      c = new OffscreenCanvas(px, px).getContext('2d', { willReadFrequently: true });
    c.drawImage(im, 0, 0);
    const d = c.getImageData(0, 0, px, px).data;
    for (let r = 0; r < px; r++)
      for (let k = 0; k < px; k++) {
        const o = (r * px + k) * 4;
        A[((y - y0) * px + r) * W + (x - x0) * px + k] = d[o] * 256 + d[o + 1] + d[o + 2] / 256 - 32768;
      }
  });
  return (x, y) => {
    const [la, lo] = P.van(x, y),
      u = Math.max(0, Math.min(W - 1.001, (X(lo) - x0) * px - 0.5)),
      v = Math.max(0, Math.min(H - 1.001, (Y(la) - y0) * px - 0.5)),
      i = u | 0,
      j = v | 0,
      p = u - i,
      q = v - j,
      k = j * W + i;
    return (A[k] * (1 - p) + A[k + 1] * p) * (1 - q) + (A[k + W] * (1 - p) + A[k + W + 1] * p) * q;
  };
}
