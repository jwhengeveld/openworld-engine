// Van kaartgegevens naar grondvlakken { R: ringen, k: klasse, n: laag (0 maaiveld, 1 en hoger een brug) } en naar panden. Klassen: zie docs/ENGINE.md en tools/rasters.py.
import { opp, strook, doos, zwaar, rechthoek, rang } from './meetkunde.js';
import { blok, VULLING } from './panden.js';
import { ringen } from './bronnen.js';
import { gebouwen, buurthoogte, bekend, meter } from './gebouwen.js';
import { aanvullen } from './aanvullen.js';
import { SOORT } from './inrichting.js';

// ---- Nederland: de BGT
const wegdeel = a => {
  const f = a.functie || '',
    v = a.fysiek_voorkomen || '',
    op = v === 'open verharding';
  if (f.startsWith('rijbaan') || f.startsWith('OV') || f === 'verkeersdrempel') return op ? 2 : 1;
  if (f === 'fietspad') return op ? 4 : 3;
  if (f === 'parkeervlak') return v.includes('half') ? 8 : 7;
  if (f === 'inrit') return 9;
  if (f.includes('trap')) return 21;
  if (f === 'voetgangersgebied') return 14;
  if (f.startsWith('voetpad')) return op ? 5 : v.includes('half') || v.startsWith('on') ? 16 : 6;
  if (f === 'spoorbaan') return 19;
  return op ? 2 : 1;
};
const BGT = {
  wegdeel,
  ondersteunendwegdeel: a => {
    const v = a.fysiek_voorkomen || '';
    return v.includes('groen') ? 10 : v.startsWith('open') ? 5 : v.startsWith('ges') ? 15 : 16;
  },
  begroeidterreindeel: a => {
    const v = a.fysiek_voorkomen || '',
      q = a.plus_fysiek_voorkomen || '';
    return /bos|houtwal/.test(v) || q === 'bosplantsoen'
      ? 12
      : /struik/.test(v) || /^(heesters|planten|bodembedekkers|struikrozen)$/.test(q)
        ? 11
        : 10;
  },
  onbegroeidterreindeel: a => {
    const v = a.fysiek_voorkomen || '',
      q = a.plus_fysiek_voorkomen || '';
    return v === 'erf'
      ? 13
      : q === 'kunststof'
        ? 22
        : v.startsWith('open')
          ? 14
          : v.startsWith('gesl')
            ? 15
            : q === 'grasklinkers'
              ? 8
              : 16;
  },
  ondersteunendwaterdeel: () => 23,
  waterdeel: a => ((a.type || '').includes('greppel') ? 23 : 17),
  kunstwerkdeel: a => (/^(perron|steiger)$/.test(a.type) ? 20 : a.relatieve_hoogteligging ? 0 : 15),
  scheiding: a => (a.relatieve_hoogteligging ? 0 : 15),
  overigbouwwerk: a => (a.relatieve_hoogteligging || a.type === 'overkapping' ? 0 : 15),
};
/** maakt grondvlakken en panden uit de gegevens van de basisregistratie */
export function vanBgt(b) {
  const L = [];
  for (const l in BGT)
    for (const f of b[l] || []) {
      if (f.soort !== 3) continue;
      const k = BGT[l](f.a),
        n = f.a.relatieve_hoogteligging || 0;
      if (k) for (const R of delen(f.g)) L.push({ R, k, n: n > 0 ? n : Math.min(0, n), id: f.a.lokaal_id });
    }
  for (const f of b.pand || [])
    if (f.soort === 3 && !(f.a.relatieve_hoogteligging < 0))
      for (const R of delen(f.g)) L.push({ R, k: 18, n: 0, nr: f.a.bag_pnd });
  return L;
}
/** een kenmerk kan uit meer vlakken bestaan: de draairichting van een ring zegt of het een nieuw vlak of een gat is */
function delen(g) {
  const U = [];
  let t = 0;
  for (const r of g) {
    if (r.length < 6) continue;
    const a = opp(r);
    if (!U.length) t = Math.sign(a);
    if (Math.sign(a) === t || !U.length) U.push([r]);
    else U.at(-1).push(r);
  }
  return U;
}
/** panden uit het 3D-bestand op hun plaats leggen: hoogte van ellipsoïde naar NAP en de laatste decimeters schuiven naar de BGT. Wat geen model heeft wordt een blok */
export function pandenNl(K, B, bgt, osm) {
  const P = [],
    perNr = new Map();
  for (const v of K.vl)
    if (v.k === 18 && v.nr) {
      const l = perNr.get(v.nr);
      if (l) l.push(v);
      else perNr.set(v.nr, [v]);
    }
  if (B?.size) {
    const dz = [],
      dx = [],
      dy = [];
    for (const [nr, p] of B) {
      const t = p.t;
      let lo = 1e9,
        d = [1e9, 1e9, -1e9, -1e9];
      for (let i = 0; i < t.length; i += 3) {
        if (t[i + 2] < lo) lo = t[i + 2];
        if (t[i] < d[0]) d[0] = t[i];
        if (t[i] > d[2]) d[2] = t[i];
        if (t[i + 1] < d[1]) d[1] = t[i + 1];
        if (t[i + 1] > d[3]) d[3] = t[i + 1];
      }
      p.lo = lo;
      if (p.gz > -20 && p.gz < 400) dz.push(lo - p.gz);
      const l = perNr.get(nr);
      if (l?.length === 1) {
        const v = l[0],
          q = (v.d ??= doos(v.R));
        if (Math.abs(q[2] - q[0] - d[2] + d[0]) < 0.4 && Math.abs(q[3] - q[1] - d[3] + d[1]) < 0.4) {
          dx.push((q[0] + q[2] - d[0] - d[2]) / 2);
          dy.push((q[1] + q[3] - d[1] - d[3]) / 2);
        }
      }
    }
    const sx = dx.length > 5 ? rang(dx, 0.5) : 0,
      sy = dy.length > 5 ? rang(dy, 0.5) : 0,
      sz = dz.length ? rang(dz, 0.5) : 43;
    K.schuif = [sx, sy, sz];
    for (const [nr, p] of B) {
      const t = p.t;
      for (let i = 0; i < t.length; i += 3) {
        t[i] += sx;
        t[i + 1] += sy;
        t[i + 2] -= sz + K.basis;
      }
      P.push({
        nr: +nr.slice(-9) || 1,
        t,
        jaar: p.jaar,
        gz: p.gz > -20 && p.gz < 400 ? p.gz - K.basis : undefined,
        bag: nr,
      });
    }
  }
  const heeft = new Set(P.map(p => p.bag));
  let n = 0;
  for (const [nr, l] of perNr) {
    if (heeft.has(nr)) continue;
    for (const v of l) {
      const m2 = Math.abs(opp(v.R[0]));
      if (m2 < 9) continue;
      const c = zwaar(v.R[0]),
        z = K.land.op(...c),
        H = K.dsm ? K.dsmOp(v) - z : 0;
      P.push({
        nr: +nr.slice(-9) || ++n,
        t: blok(v.R, z, 0, H > 2.2 && H < 120 ? H : m2 < 40 ? 2.9 : 7),
        jaar: 2020,
        gz: z,
      });
    }
  }
  for (const o of osm)
    if (/^(church|chapel|cathedral|mosque|hospital)$/.test(o.tags?.building || '') && o.xy)
      for (const p of P) {
        const t = p.t;
        if (Math.abs(t[0] - o.xy[0]) < 60 && Math.abs(t[1] - o.xy[1]) < 60) {
          let d = 1e9;
          for (let i = 0; i < t.length; i += 9) d = Math.min(d, Math.hypot(t[i] - o.xy[0], t[i + 1] - o.xy[1]));
          if (d < 9 && p.t.length > 200) p.soort = o.tags.building;
        }
      }
  return P;
}

// ---- buiten Nederland: OpenStreetMap. Wegen zijn daar lijnen, dus die krijgen een breedte
const BREED = {
  motorway: 11,
  motorway_link: 6,
  trunk: 10,
  trunk_link: 6,
  primary: 9,
  primary_link: 6,
  secondary: 8,
  secondary_link: 6,
  tertiary: 7,
  tertiary_link: 5.5,
  unclassified: 6,
  residential: 6.4,
  living_street: 5.5,
  service: 3.8,
  cycleway: 2.6,
  footway: 2,
  pedestrian: 6,
  path: 1.6,
  steps: 2.4,
  track: 2.8,
  bridleway: 1.8,
};
const klinker = t => /paving_stones|sett|cobble|brick/.test(t.surface || '');
function wegklasse(t) {
  const h = t.highway;
  // rode fietspaden zijn iets Nederlands: elders alleen waar de kaart rood zegt
  if (h === 'cycleway') return klinker(t) ? 4 : /red/.test(t['surface:colour'] || '') ? 3 : 6;
  if (h === 'steps') return 21;
  if (h === 'pedestrian') return 14;
  if (h === 'footway')
    return /asphalt|concrete/.test(t.surface || '')
      ? 6
      : /gravel|ground|dirt|sand|compacted|unpaved|grass/.test(t.surface || '')
        ? 16
        : 5;
  if (h === 'path' || h === 'track' || h === 'bridleway')
    return /asphalt|concrete|paved/.test(t.surface || '') ? 6 : 16;
  return klinker(t) || h === 'living_street' ? 2 : 1;
}
/** [klasse, volgorde, afstand tussen bomen] */
function terrein(t) {
  if (t.natural === 'water' || t.waterway === 'riverbank' || /^(reservoir|basin)$/.test(t.landuse || ''))
    return [17, 8];
  if (t.amenity === 'parking' && t.parking !== 'underground' && t.parking !== 'multi-storey') return [7, 6];
  if (t.place === 'square' || t['area:highway']) return [14, 6];
  if (t.man_made === 'pier') return [20, 9];
  if (t.natural === 'wood' || t.landuse === 'forest') return [12, 4, 5.5];
  if (t.natural === 'scrub') return [11, 4, 14];
  if (/^(sand|beach|bare_rock)$/.test(t.natural || '')) return [16, 4];
  if (/^(pitch|track)$/.test(t.leisure || ''))
    return [/tennis|basketball|athletics|multi/.test(t.sport || '') ? 22 : 10, 7];
  if (t.leisure === 'playground') return [16, 7];
  if (t.leisure === 'swimming_pool') return [17, 8];
  if (t.leisure === 'garden') return [10, 5, 11];
  if (
    t.leisure === 'park' ||
    t.landuse === 'cemetery' ||
    t.landuse === 'village_green' ||
    t.landuse === 'recreation_ground'
  )
    return [10, 3, 12];
  if (t.leisure === 'golf_course') return [10, 3, 22];
  if (
    /^(grassland|heath|wetland|glacier)$/.test(t.natural || '') ||
    /^(grass|meadow|farmland|orchard|vineyard|allotments|flowerbed)$/.test(t.landuse || '')
  )
    return [10, 4, t.landuse === 'orchard' ? 7 : undefined];
  if (/^(residential|farmyard)$/.test(t.landuse || '')) return [13, 1, 15];
  if (
    /^(commercial|retail|industrial|railway|construction|garages|brownfield|religious|education|institutional)$/.test(
      t.landuse || ''
    )
  )
    return [t.landuse === 'railway' || t.landuse === 'construction' || t.landuse === 'brownfield' ? 16 : 15, 1];
  return null;
}
/** maakt grondvlakken en andere kaartonderdelen uit openstreetmapgegevens binnen gebied V */
export function vanOsm(osm, V) {
  const L = [],
    O = [],
    S = [],
    G = [],
    M = [],
    x0 = V.x - 5,
    x1 = V.x + V.w + 5,
    y1 = -V.z + 5,
    y0 = -V.z - V.h - 5;
  L.push({ R: [[x0, y0, x1, y0, x1, y1, x0, y1]], k: 10, n: 0, vast: 1 });
  const dorp = osm.some(e => e.tags?.landuse === 'residential');
  for (const e of osm) {
    const t = e.tags || {};
    if (t.building) continue;
    const h = t.highway,
      k = !h || t.area === 'yes' ? terrein(h ? { place: 'square' } : t) : null;
    if (k)
      for (const R of ringen(e))
        O.push({
          R,
          k: k[0],
          n: 0,
          o: k[1],
          bomen: k[2],
          naald: /needle/.test(t.leaf_type || ''),
          vast: k[0] === 13 || k[0] === 10 || k[0] === 12 ? 1 : 0,
        });
    if (!e.p || (t.tunnel && t.tunnel !== 'no') || +t.layer < 0 || t.indoor || t.area === 'yes') continue;
    const brug = t.bridge && t.bridge !== 'no' ? 1 : 0;
    if (h in BREED) {
      const b = breed(t),
        kl = wegklasse(t),
        W = kl === 1 || kl === 2;
      if (
        W &&
        /^(primary|secondary|tertiary|unclassified|residential|living_street)$/.test(h) &&
        t.sidewalk !== 'no' &&
        (dorp || t.sidewalk)
      )
        for (const R of strook(e.p, b / 2 + (t.sidewalk === 'none' ? 0 : 1.9)))
          S.push({ R, k: 5, n: brug, o: 10, vast: 1 });
      (W ? M : G).push(
        ...strook(e.p, b / 2).map(R => ({ R, k: kl, n: brug, o: W ? 20 - (SOORT[h] ?? 0) / 20 : 12, vast: 1 }))
      );
    } else if (t.railway) G.push(...strook(e.p, 1.9).map(R => ({ R, k: 19, n: brug, o: 15, vast: 1 })));
    else if (t.waterway && !/dam|weir/.test(t.waterway))
      O.push(
        ...strook(
          e.p,
          Math.min(40, parseFloat(t.width) || { river: 12, canal: 9, stream: 1.6, ditch: 1.4 }[t.waterway] || 1.5) / 2
        ).map(R => ({ R, k: 17, n: 0, o: 8, vast: 1 }))
      );
  }
  O.sort((a, b) => a.o - b.o);
  M.sort((a, b) => a.o - b.o);
  const speel = osm.filter(e => e.tags?.leisure === 'playground').flatMap(ringen);
  return {
    vl: [...L, ...O, ...S, ...G, ...M],
    speel,
    kust: osm.filter(e => e.tags?.natural === 'coastline' && e.p).map(e => e.p),
  };
}
const breed = t => {
  const w = parseFloat(t.width),
    l = +t.lanes;
  return w > 1 && w < 30
    ? w
    : l > 1 && l < 9 && !/^(cycleway|footway|path|steps)$/.test(t.highway)
      ? l * 3.1 + 0.6
      : t.oneway === 'yes' && /^(residential|tertiary|unclassified|living_street)$/.test(t.highway)
        ? 4.8
        : BREED[t.highway];
};
const TINT = {
    black: '333333',
    white: 'dddddd',
    gray: '888888',
    grey: '888888',
    red: '9c4a3a',
    brown: '6e4b3a',
    green: '5f7f64',
    blue: '5a6f8c',
    yellow: 'c9b36a',
    orange: 'b8683c',
    silver: 'b4b8bc',
  },
  DAKPAN = [
    [122, 68, 52],
    [134, 78, 60],
    [108, 62, 50],
    [96, 74, 64],
    [90, 86, 86],
    [142, 86, 64],
  ],
  PLAT = [
    [112, 112, 110],
    [126, 124, 120],
    [98, 98, 98],
    [138, 134, 128],
  ];
const kleur = s => {
  s = TINT[s] || (s || '').replace('#', '');
  return /^[0-9a-f]{6}$/i.test(s) ? [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16)) : null;
};
/** opgetrokken uit de plattegrond: hoogte uit de kaart als die er staat, anders naar soort en grootte */
export function pandenOsm(K, osm, V, extra = [], naar) {
  const P = [],
    // de bronnen staan in volgorde: wat de eerste invult blijft staan
    L = extra.reduce((L, G) => aanvullen(L, G, naar), gebouwen(osm)),
    buurt = buurthoogte(L);
  for (const q0 of L) {
    const { e, t, R, van } = q0;
    {
      const m2 = Math.abs(opp(R[0])),
        c = zwaar(R[0]);
      if (m2 < 5 || c[0] < V.x || c[0] > V.x + V.w || -c[1] < V.z || -c[1] > V.z + V.h) continue;
      const nr = e.id % 1e9,
        h1 = ((nr * 7919) % 997) / 997,
        eigen = van ? (t['building:part'] !== 'yes' ? t['building:part'] : van.building) : t.building,
        klein = /^(shed|garage|garages|carport|hut|greenhouse|kiosk|roof)$/.test(eigen) || (!van && eigen === 'yes' && m2 < 38), // prettier-ignore
        kerk = /church|chapel|cathedral|mosque/.test(eigen),
        /* waar een onderdeel begint: een opbouw of een poort */ onder = meter(t.min_height) || (+t['building:min_level'] || 0) * 3 || 0, // prettier-ignore
        wijk = !klein && !kerk && !van && m2 > 60 && !(bekend(t) > 0) ? buurt(...c) : NaN;
      let nok = meter(t.height),
        vh = meter(t['roof:height']);
      const lagen = +t['building:levels'],
        dl = +t['roof:levels'] || 0,
        q = R.length === 1 ? rechthoek(R[0]) : null,
        net = q && m2 / (q.L * q.B) > VULLING,
        vorm = t['roof:shape'] || '',
        schuin = vorm
          ? !/flat/.test(vorm)
          : (!klein &&
              !van &&
              net &&
              m2 < 420 &&
              !(lagen > 5) &&
              !(wijk > 11) &&
              !/apartments|industrial|office|retail|commercial|supermarket|warehouse/.test(eigen)) ||
            (kerk && net && !van);
      if (!(vh > 0)) vh = schuin && q ? Math.min(kerk ? 9 : 5, Math.max(1.4, q.B * 0.38)) : 0;
      if (!(nok > 1))
        nok =
          lagen > 0
            ? lagen * 3 + (dl || schuin ? vh : 0.5)
            : klein
              ? 2.7
              : kerk
                ? 15
                : wijk > 0
                  ? wijk * (0.85 + h1 * 0.3)
                  : m2 > 900
                    ? 9
                    : m2 > 350
                      ? 10 + h1 * 3
                      : 6 + h1 * 1.4 + vh;
      if (nok > 640 || nok <= onder) continue;
      // een hoog gebouw zonder soort is in de stad vrijwel altijd een kantoor- of woontoren
      const s = eigen === 'yes' && nok > 40 ? 'office' : eigen;
      const goot = Math.max(1.8, nok - vh);
      let z = 1e9;
      for (let i = 0; i < R[0].length; i += 2) z = Math.min(z, K.land.op(R[0][i], R[0][i + 1]));
      const zweef = onder >= 2.5;
      let mid = K.land.op(...c);
      if (mid - z > 3) z = mid - 3;
      const dak = !schuin
          ? 'plat'
          : /mansard|gambrel/.test(vorm)
            ? 'knik'
            : /skillion|lean_to/.test(vorm)
              ? 'half'
              : /hipped/.test(vorm)
                ? 'schild'
                : /pyramid|dome|cone|onion/.test(vorm)
                  ? 'tent'
                  : 'zadel',
        jaar =
          parseInt(t.start_date) ||
          (kerk
            ? 1890
            : [1905, 1935, 1965, 1978, 1995, 2012][
                (Math.floor(c[0] / 140) * 31 + Math.floor(c[1] / 140) * 17 + 9000) % 6
              ]);
      P.push({
        nr,
        t: blok(R, z + onder, Math.max(zweef ? 0.2 : 1.8, goot - onder), nok - onder, dak),
        jaar,
        gz: zweef ? z + onder : z + (mid - z) * 0.5,
        zweef,
        echt: bekend(t) > 0,
        soort: t.amenity === 'hospital' ? 'hospital' : s,
        dakkl: kleur(t['roof:colour']) || (schuin ? DAKPAN : PLAT)[nr % (schuin ? 6 : 4)],
      });
      if (!zweef) K.vl.push({ R, k: 18, n: 0, vast: 1 });
    }
  }
  return P;
}
/**
 * Zee in een vak. De kustlijn deelt het vak in stukken; van elk stuk telt hoeveel kust er het water (rechts van de lijn) heeft en hoeveel het land.
 * De meeste stemmen gelden, zodat een smalle steiger of een foutje in de lijn niet een hele wijk onder water zet.
 */
export function zee(K, kust) {
  if (!kust.length) return null;
  const { V } = K,
    w = V.w,
    h = V.h,
    A = new Int32Array(w * h), // 0 nog niets, 1 kustlijn, vanaf 2 het nummer van een stuk
    stem = [0, 0],
    q = [],
    vak = (x, y) => {
      const c = Math.floor(x - V.x),
        r = Math.floor(-V.z - y);
      return c < 0 || r < 0 || c >= w || r >= h ? -1 : r * w + c;
    },
    langs = (stap, f) => {
      for (const p of kust)
        for (let i = 0; i + 3 < p.length; i += 2) {
          const dx = p[i + 2] - p[i],
            dy = p[i + 3] - p[i + 1],
            l = Math.hypot(dx, dy) || 1;
          for (let s = 0; s <= l; s += stap) f(p[i] + (dx * s) / l, p[i + 1] + (dy * s) / l, dx / l, dy / l);
        }
    };
  langs(0.4, (x, y) => {
    for (const i of [vak(x, y), vak(x + 0.5, y)]) if (i >= 0) A[i] = 1;
  });
  for (let b = 0; b < A.length; b++) {
    if (A[b]) continue;
    const nr = stem.push(0) - 1;
    A[b] = nr;
    q.push(b);
    while (q.length) {
      const i = q.pop(),
        x = i % w;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w])
        if (j >= 0 && j < A.length && !A[j]) {
          A[j] = nr;
          q.push(j);
        }
    }
  }
  langs(2, (x, y, dx, dy) => {
    for (const k of [1, -1]) {
      const i = vak(x + dy * 2 * k, y - dx * 2 * k);
      if (i >= 0 && A[i] > 1) stem[A[i]] += k;
    }
  });
  for (let i = 0; i < A.length; i++) if (A[i] > 1) A[i] = stem[A[i]] > 0 ? 2 : 0;
  // als stroken van een meter hoog: dat zijn gewone vlakken, de kustlijn zelf trekt de rand glad
  const R = [];
  for (let r = 0; r < h; r += 1) {
    let b = -1;
    for (let c = 0; c <= w; c++) {
      const z = (c < w && A[r * w + c] === 2) || (c < w && A[r * w + c] === 1 && c && A[r * w + c - 1] === 2);
      if (z && b < 0) b = c;
      else if (!z && b >= 0) {
        R.push([V.x + b, -V.z - r - 1, V.x + c, -V.z - r - 1, V.x + c, -V.z - r, V.x + b, -V.z - r]);
        b = -1;
      }
    }
  }
  return R.length ? { R, k: 17, n: 0, vast: 1, zee: 1 } : null;
}
