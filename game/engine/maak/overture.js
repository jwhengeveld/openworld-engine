// Gebouwen uit Overture Maps: een PMTiles-bestand van de hele wereld, met range-verzoeken rechtstreeks uit de browser gelezen (geen sleutel). Alleen de tegels van dit stuk.
// Opbouw van het bestand: https://github.com/protomaps/PMTiles (spec v3); de tegels zijn Mapbox Vector Tiles. Geeft gebouwen in de vorm van aanvullen.js.
/** waar de uitgaven staan: eerst de opslag van Overture zelf, dan het adres dat ze begin 2027 sloten (fout 410) */
const BASIS = [
    'https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/',
    'https://tiles.overturemaps.org/',
  ],
  CATALOGUS = 'https://stac.overturemaps.org/catalog.json',
  Z = 14;
/** de nieuwste uitgave, of deze als de catalogus niet antwoordt */ const UITGAVE = '2026-12-16.0';
/** een getal van variabele lengte; p.i schuift mee */
const getal = (b, p) => {
  let r = 0,
    s = 1,
    c;
  do {
    c = b[p.i++];
    r += (c & 127) * s;
    s *= 128;
  } while (c & 128);
  return r;
};
/** het nummer van tegel (z, x, y) in een PMTiles-bestand: eerst alle lagere lagen, dan de plek op de Hilbertkromme */
export function tegelNummer(z, x, y) {
  let voor = 0,
    d = 0;
  for (let i = 0; i < z; i++) voor += 4 ** i;
  for (let s = 2 ** (z - 1); s >= 1; s /= 2) {
    const rx = x & s ? 1 : 0,
      ry = y & s ? 1 : 0;
    d += s * s * ((3 * rx) ^ ry);
    if (!ry) {
      if (rx) [x, y] = [s - 1 - x, s - 1 - y];
      [x, y] = [y, x];
    }
    x &= s - 1;
    y &= s - 1;
  }
  return voor + d;
}
/** een uitgepakte map van het bestand: [{ id, aantal, lengte, plek }] */
export function leesMap(b) {
  const p = { i: 0 },
    n = getal(b, p);
  let id = 0;
  const E = Array.from({ length: n }, () => ({ id: (id += getal(b, p)) }));
  for (const e of E) e.aantal = getal(b, p);
  for (const e of E) e.lengte = getal(b, p);
  E.forEach((e, i) => {
    const v = getal(b, p);
    e.plek = v === 0 && i ? E[i - 1].plek + E[i - 1].lengte : v - 1;
  });
  return E;
}
const tekstje = new TextDecoder();
/** velden van een protobuf-bericht tussen p.i en eind: f(veld, soort, waarde of [begin, eind]) */
function velden(b, p, eind, f) {
  while (p.i < eind) {
    const k = getal(b, p),
      soort = k & 7,
      nr = Math.floor(k / 8);
    if (soort === 0) f(nr, soort, getal(b, p));
    else if (soort === 2) {
      const n = getal(b, p),
        a = p.i;
      f(nr, soort, [a, a + n]);
      p.i = a + n;
    } else {
      f(nr, soort, [p.i, p.i + (soort === 1 ? 8 : 4)]);
      p.i += soort === 1 ? 8 : 4;
    }
  }
}
function waarde(b, [a, e]) {
  let v = null;
  velden(b, { i: a }, e, (nr, soort, w) => {
    const dv = () => new DataView(b.buffer, b.byteOffset + w[0], w[1] - w[0]);
    if (nr === 1) v = tekstje.decode(b.subarray(...w));
    else if (nr === 2) v = dv().getFloat32(0, true);
    else if (nr === 3) v = dv().getFloat64(0, true);
    else if (nr === 6) v = w % 2 ? -(w + 1) / 2 : w / 2;
    else if (nr === 7) v = !!w;
    else v = w;
  });
  return v;
}
/** de ringen van een vlak, in punten van de tegel: [[x, y, x, y, ...]] */
function ringen(b, [a, e]) {
  const p = { i: a },
    R = [];
  let x = 0,
    y = 0,
    r = null;
  const stap = () => {
    const v = getal(b, p);
    return v % 2 ? -(v + 1) / 2 : v / 2;
  };
  while (p.i < e) {
    const c = getal(b, p),
      wat = c & 7;
    if (wat === 7) continue;
    for (let n = Math.floor(c / 8); n > 0; n--) {
      x += stap();
      y += stap();
      if (wat === 1) R.push((r = [x, y]));
      else r.push(x, y);
    }
  }
  return R;
}
/** de vlakken uit laag `naam` van een tegel: [{ tags, ringen }] en de maat van de tegel */
export function leesTegel(b, naam = 'building') {
  let uit = { maat: 4096, L: [] };
  velden(b, { i: 0 }, b.length, (nr, soort, w) => {
    if (nr !== 3 || soort !== 2) return;
    let laag = '',
      maat = 4096;
    const K = [],
      V = [],
      F = [];
    velden(b, { i: w[0] }, w[1], (k, s, v) => {
      if (k === 1) laag = tekstje.decode(b.subarray(...v));
      else if (k === 2) F.push(v);
      else if (k === 3) K.push(tekstje.decode(b.subarray(...v)));
      else if (k === 4) V.push(v);
      else if (k === 5) maat = v;
    });
    if (laag !== naam) return;
    const W = V.map(v => waarde(b, v));
    uit = {
      maat,
      L: F.map(([a, e]) => {
        const tags = {};
        let soort = 0,
          g = null;
        velden(b, { i: a }, e, (k, s, v) => {
          if (k === 2)
            for (const p = { i: v[0] }; p.i < v[1];) {
              const sl = getal(b, p);
              tags[K[sl]] = W[getal(b, p)];
            }
          else if (k === 3) soort = v;
          else if (k === 4) g = v;
        });
        return soort === 3 && g ? { tags, ringen: ringen(b, g) } : null;
      }).filter(Boolean),
    };
  });
  return uit;
}
/** een tegel als gebouwen: { lat, lon, m2, hoogte, verdiepingen, dakvorm, dakhoogte, kleur, ring: [[lon, lat]] als het gebouw niet door de tegelrand is gesneden } */
export function uitTegel(b, x, y, z = Z) {
  const { maat, L } = leesTegel(b),
    n = 2 ** z,
    lon = px => ((x + px / maat) / n) * 360 - 180,
    lat = py => (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + py / maat)) / n))) * 180) / Math.PI,
    uit = [];
  for (const { tags: t, ringen: R } of L) {
    const r = R[0];
    if (!r || r.length < 6 || t.is_underground) continue;
    let o = 0,
      cx = 0,
      cy = 0,
      heel = true;
    for (let i = 0; i < r.length; i += 2) {
      const j = (i + 2) % r.length,
        k = r[i] * r[j + 1] - r[j] * r[i + 1];
      o += k;
      cx += (r[i] + r[j]) * k;
      cy += (r[i + 1] + r[j + 1]) * k;
      if (r[i] <= 0 || r[i] >= maat || r[i + 1] <= 0 || r[i + 1] >= maat) heel = false;
    }
    if (!o) continue;
    cx /= 3 * o;
    cy /= 3 * o;
    // een stuk dat alleen in de rand buiten deze tegel ligt hoort bij de buurtegel
    if (cx < 0 || cx >= maat || cy < 0 || cy >= maat) continue;
    const ring = [];
    if (heel) for (let i = 0; i < r.length; i += 2) ring.push([lon(r[i]), lat(r[i + 1])]);
    uit.push({
      lat: lat(cy),
      lon: lon(cx),
      m2: Math.abs(o),
      hoogte: t.height,
      verdiepingen: t.num_floors,
      dakvorm: t.roof_shape,
      dakhoogte: t.roof_height,
      kleur: t.roof_color,
      ...(heel ? { ring } : {}),
    });
  }
  return uit;
}
const pakUit = async b =>
  new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
let open = null;
/** het bestand openen: welke uitgave, de kop en de hoofdmap. Eén keer per hulpdraad */
async function bestand(nr = 0) {
  const c = await fetch(CATALOGUS, { signal: AbortSignal.timeout(4000) })
      .then(r => r.json())
      .catch(() => null),
    url = `${BASIS[nr]}${/^[\d.-]+$/.test(c?.latest) ? c.latest : UITGAVE}/buildings.pmtiles`,
    stuk = async (a, n) => {
      // niet uit de tussenopslag van de browser: die voegt anders eigen koppen toe, en de server weigert de controle vooraf die daarbij hoort
      const r = await fetch(url, {
        cache: 'no-store',
        headers: { range: `bytes=${a}-${a + n - 1}` },
        signal: AbortSignal.timeout(12000),
      });
      if (r.status !== 206) throw Error('Overture ' + r.status);
      return new Uint8Array(await r.arrayBuffer());
    },
    kop = await stuk(0, 127).catch(e => {
      if (nr + 1 >= BASIS.length) throw e;
    });
  if (!kop) return bestand(nr + 1);
  const dv = new DataView(kop.buffer),
    op = o => Number(dv.getBigUint64(o, true)),
    mappen = new Map(),
    mapOp = async (a, n) => {
      let m = mappen.get(a);
      if (!m) mappen.set(a, (m = stuk(a, n).then(pakUit).then(leesMap)));
      return m;
    },
    blad = op(40),
    data = op(56),
    wortel = await mapOp(op(8), op(16));
  return async (x, y) => {
    const t = tegelNummer(Z, x, y);
    let D = wortel;
    for (let diep = 0; diep < 4; diep++) {
      let e = null;
      for (let a = 0, z = D.length - 1; a <= z;) {
        const m = (a + z) >> 1;
        if (D[m].id <= t) {
          e = D[m];
          a = m + 1;
        } else z = m - 1;
      }
      if (!e) return null;
      if (e.aantal) return t < e.id + e.aantal ? pakUit(await stuk(data + e.plek, e.lengte)) : null;
      D = await mapOp(blad + e.plek, e.lengte);
    }
    return null;
  };
}
/** de gebouwen in kader [zuid, west, noord, oost] */
export async function overture([s, w, n, o]) {
  open ??= bestand().catch(e => {
    open = null;
    throw e;
  });
  const tegel = await open,
    N = 2 ** Z,
    X = lo => Math.floor(((lo + 180) / 360) * N),
    Y = la => Math.floor(((1 - Math.asinh(Math.tan((la * Math.PI) / 180)) / Math.PI) / 2) * N),
    L = [];
  for (let y = Y(n); y <= Y(s); y++)
    for (let x = X(w); x <= X(o); x++) L.push(tegel(x, y).then(b => (b ? uitTegel(b, x, y) : [])));
  return (await Promise.all(L)).flat();
}
