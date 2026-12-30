// Wegennet, bomen, straatmeubilair, hekken en geparkeerde auto's. Wat de kaart kent staat op zijn echte plek; lantaarns en straatnaamborden komen zo nodig volgens vaste regels langs de weg (als in tools/aanvullen.py).
import { RAILHOOG } from './trein.js';
import { vul, strook, rechthoek, binnen, zwaar, glad, opp, doos } from './meetkunde.js';
import { streep } from './grond.js';
import { t as tekst } from '../taal/index.js';
export const SOORT = {
  motorway: 0,
  motorway_link: 0,
  trunk: 0,
  trunk_link: 0,
  primary: 0,
  primary_link: 0,
  secondary: 1,
  secondary_link: 1,
  tertiary: 2,
  tertiary_link: 2,
  unclassified: 3,
  residential: 4,
  living_street: 5,
  service: 6,
  cycleway: 7,
  footway: 8,
  pedestrian: 9,
  path: 10,
  steps: 10,
  track: 10,
  bridleway: 10,
};
/** verharding: daar kan een straat liggen */
export const HARD = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 14, 15, 16]);
const RIJ = new Set([1, 2, 3, 4, 7, 8]),
  KANT = new Set([5, 6, 10, 11, 12, 14, 15, 16, 23, 2, 13]);
/** punten om de `stap` m langs een lijn (de hoeken blijven staan) */
export function verdeel(p, stap) {
  const u = [p[0], p[1]];
  for (let i = 0; i + 3 < p.length; i += 2) {
    const dx = p[i + 2] - p[i],
      dy = p[i + 3] - p[i + 1],
      n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / stap));
    for (let k = 1; k <= n; k++) u.push(p[i] + (dx * k) / n, p[i + 1] + (dy * k) / n);
  }
  return u;
}
const lang = p => {
  let l = 0;
  for (let i = 0; i + 3 < p.length; i += 2) l += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]);
  return l;
};
/** het langste stuk van een lijn waarvoor f(x, y) klopt */
function langste(p, f) {
  let b = [],
    q = [];
  for (let i = 0; i < p.length; i += 2) {
    if (f(p[i], p[i + 1])) q.push(p[i], p[i + 1]);
    else q = [];
    if (q.length > b.length) b = q;
  }
  return b.length > 3 ? b : null;
}
/** alle stukken van een lijn waarvoor f(x, y) klopt: een straat die het gebied uit gaat en weer terugkomt, heeft er meer dan een */
function stukken(p, f) {
  const uit = [];
  let q = [];
  for (let i = 0; i <= p.length; i += 2) {
    if (i < p.length && f(p[i], p[i + 1])) q.push(p[i], p[i + 1]);
    else {
      if (q.length > 3) uit.push(q);
      q = [];
    }
  }
  return uit;
}
const zOp = (K, x, y, brug) => {
  if (brug && K.dek) {
    const d = K.dek.op(x, y);
    if (d === d) return d;
  }
  return K.land.op(x, y);
};
/** zoveel ruimte is er naast het midden van een weg (soort k, richting dx, dy) tot de eerste muur, min de halve weg */
const ruimte = (K, x, y, dx, dy, k) => {
  let d = 3.4;
  for (let s = 0.5; s < 3.4; s += 0.25)
    if (K.wie(x - dy * s, y + dx * s) || K.wie(x + dy * s, y - dx * s)) {
      d = s - 0.1;
      break;
    }
  return Math.max(0, Math.min(2.5, d - (k <= 6 ? 0.86 : k === 7 ? 0.42 : 0.36)));
};
/** hoogte en ruimte van een punt op het wegennet, zoals `wegen` ze ook geeft: voor een vak dat later klaar is dan het net */
export const netpunt = (K, x, y, dx, dy, k, brug) => [zOp(K, x, y, brug), ruimte(K, x, y, dx, dy, k)];

/** zet de wegen uit de kaartgegevens om naar het wegennet met knopen en namen */
export function wegen(K, W) {
  const { V } = K,
    in_ = m =>
      K.binnen
        ? (x, y) => K.binnen(x - m, y - m) && K.binnen(x + m, y + m) && K.binnen(x - m, y + m) && K.binnen(x + m, y - m)
        : (x, y) => x > V.x + m && x < V.x + V.w - m && -y > V.z + m && -y < V.z + V.h - m,
    erin = in_(4),
    tel = new Map(),
    L = [];
  /** dwars door een huis kan niet; van een straat met een naam blijven de stukken ervoor en erachter staan */
  const omPand = (q, nm) => {
    let n = 0;
    const f = verdeel(q, 1);
    for (let i = 0; i < f.length; i += 2) if (K.wie(f[i], f[i + 1])) n++;
    return n <= 4 ? [q] : nm ? stukken(verdeel(q, 2), (x, y) => !K.wie(x, y)).filter(s => lang(s) > 8) : [];
  };
  K.names = [''];
  K.edges = [];
  const NM = new Map([['', 0]]),
    KN = new Map(),
    knoop = (x, y) => {
      const k = Math.round(x * 2) + ',' + Math.round(y * 2);
      let i = KN.get(k);
      if (i === undefined) KN.set(k, (i = KN.size));
      return i;
    };
  for (const w of W) {
    const t = w.tags;
    if (
      w.type !== 'way' ||
      !w.p ||
      !(t.highway in SOORT) ||
      t.area === 'yes' ||
      t.indoor ||
      /^(yes|building_passage|covered)$/.test(t.tunnel || '') ||
      +t.layer < 0
    )
      continue;
    const k = SOORT[t.highway];
    if (k < 6 && !t.name && /^(no|private)$/.test(t.access || t.motor_vehicle || '')) continue;
    L.push([w, k]);
    for (const n of w.nodes || []) tel.set(n, (tel.get(n) || 0) + 1);
  }
  for (const [w, k] of L) {
    const t = w.tags,
      snel = /^motorway/.test(t.highway),
      nm = t.name || (snel && t.ref ? t.ref.split(';')[0].replace(/ /g, '') : '');
    if (!NM.has(nm)) {
      NM.set(nm, K.names.length);
      K.names.push(nm);
    }
    const een = t.oneway === '-1' ? -1 : /^(yes|1|true)$/.test(t.oneway || '') || t.junction === 'roundabout' ? 1 : 0,
      brug = !!t.bridge && t.bridge !== 'no';
    const N = w.nodes || [],
      P = w.p,
      n = P.length / 2;
    let b = 0;
    for (let i = 1; i < n; i++) {
      if (i < n - 1 && !(tel.get(N[i]) > 1)) continue;
      const heel = P.slice(b * 2, i * 2 + 2);
      b = i;
      if (lang(heel) < 0.3) continue;
      /* waar de grond nog niet gemaakt is, is de hoogte een schatting op 10 m: daar volstaan minder punten */ const stap =
        !K.gemaakt || K.gemaakt(heel[0], heel[1]) || K.gemaakt(heel.at(-2), heel.at(-1)) ? 6 : 24;
      for (let q of stukken(verdeel(heel, stap), erin).flatMap(q => omPand(q, nm))) {
        if (een < 0) {
          const r = [];
          for (let i = q.length - 2; i >= 0; i -= 2) r.push(q[i], q[i + 1]);
          q = r;
        }
        const p = [],
          r = [];
        for (let i = 0; i < q.length; i += 2) {
          const j = Math.min(i, q.length - 4),
            dx = q[j + 2] - q[j],
            dy = q[j + 3] - q[j + 1],
            l = Math.hypot(dx, dy) || 1;
          p.push(q[i], q[i + 1], zOp(K, q[i], q[i + 1], brug));
          r.push(ruimte(K, q[i], q[i + 1], dx / l, dy / l, k));
        }
        /* een brug waar het dek nog niet van bekend is, gaat recht van oever naar oever */ if (stap > 6 && brug)
          for (let i = 3; i + 3 < p.length; i += 3) p[i + 2] = p[2] + ((p.at(-1) - p[2]) * i) / (p.length - 3);
        K.edges.push({
          a: knoop(q[0], q[1]),
          b: knoop(q[q.length - 2], q[q.length - 1]),
          k,
          o: een ? 1 : 0,
          n: NM.get(nm),
          q,
          p,
          r,
          brug,
          snel,
        });
      }
    }
  }
  K.nodes = KN.size;
  // waar de wegen liggen, op een halve meter en per tegel: pas getekend als iemand ernaar vraagt, want een grote stad past niet in een keer
  const BT = new Map(),
    BP = new Map(),
    N = 500;
  for (const e of K.edges) {
    const b = e.k <= 6 ? (e.o ? 0.1 : e.k <= 2 ? 1.75 : e.k === 6 ? 0.9 : 1.4) + 1.25 : e.k === 7 ? 1.4 : 0.95;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; // prettier-ignore
    for (let i = 0; i < e.q.length; i += 2) {
      x0 = Math.min(x0, e.q[i]);
      x1 = Math.max(x1, e.q[i]);
      y0 = Math.min(y0, e.q[i + 1]);
      y1 = Math.max(y1, e.q[i + 1]);
    }
    for (let i = Math.floor((x0 - b - 1) / 250); i <= Math.floor((x1 + b + 1) / 250); i++)
      for (let j = Math.floor((y0 - b - 1) / 250); j <= Math.floor((y1 + b + 1) / 250); j++) {
        const k = i * 4096 + j;
        (BT.get(k) || BT.set(k, []).get(k)).push([e, b]);
      }
  }
  let bk = NaN,
    bb = null;
  K.baan = (x, y) => {
    if (x < V.x || y > -V.z || x >= V.x + V.w || y <= -V.z - V.h) return 1;
    const i = Math.floor(x / 250),
      j = Math.floor(y / 250),
      k = i * 4096 + j;
    if (k !== bk) {
      bk = k;
      bb = BP.get(k);
      if (!bb) {
        BP.set(k, (bb = new Uint8Array(N * N)));
        for (const [e, b] of BT.get(k) || []) for (const s of strook(e.q, b)) vul(bb, N, N, i * 250, (j + 1) * 250, 0.5, s, 1); // prettier-ignore
        if (BP.size > 400) BP.delete(BP.keys().next().value);
      }
    }
    return bb[Math.min(N - 1, (((j + 1) * 250 - y) * 2) | 0) * N + (((x - i * 250) * 2) | 0)];
  };
  const G = new Map();
  K.edges.forEach((e, i) => {
    for (let j = 0; j + 3 < e.q.length; j += 2) {
      const k = Math.floor(e.q[j] / 20) * 100000 + Math.floor(e.q[j + 1] / 20);
      (G.get(k) || G.set(k, []).get(k)).push(e, j);
    }
  });
  /** dichtstbijzijnde weg die aan f voldoet: { e, x, y, d, dx, dy } */ K.dichtst = (x, y, f, max = 30) => {
    let b = null,
      m = max;
    const n = Math.ceil(max / 20),
      cx = Math.floor(x / 20),
      cy = Math.floor(y / 20);
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++) {
        const l = G.get((cx + i) * 100000 + cy + j);
        if (l)
          for (let k = 0; k < l.length; k += 2) {
            const e = l[k],
              o = l[k + 1],
              q = e.q;
            if (!f(e)) continue;
            const dx = q[o + 2] - q[o],
              dy = q[o + 3] - q[o + 1],
              ll = dx * dx + dy * dy || 1,
              t = Math.max(0, Math.min(1, ((x - q[o]) * dx + (y - q[o + 1]) * dy) / ll)),
              X = q[o] + dx * t,
              Y = q[o + 1] + dy * t,
              d = Math.hypot(X - x, Y - y);
            if (d < m) {
              m = d;
              const s = Math.sqrt(ll);
              b = { e, x: X, y: Y, d, dx: dx / s, dy: dy / s };
            }
          }
      }
    return b;
  };
}
/** strepen op het midden van de weg; T(x, y) = tegel */
export function strepen(K, T) {
  const asf = (e, x, y) => (e.brug ? K.opTop(x, y) || K.op(x, y) : K.op(x, y)) === 1;
  for (const e of K.edges) {
    if (e.k > 4 || e.o) continue;
    const q = verdeel(e.q, 1.5),
      st = e.k === 4 ? 4 : 6;
    // in de VS en Canada scheidt een dubbele gele doorgetrokken streep de twee richtingen
    for (let i = 4; i + 7 < q.length; i += K.geel ? 4 : st * 2) {
      const a = [q[i], q[i + 1]],
        b = [q[i + 4], q[i + 5]],
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        l = Math.hypot(dx, dy);
      if (l < 1.5) continue;
      const nx = -dy / l,
        ny = dx / l;
      let ok = true;
      for (const p of [a, b]) for (const s of [-2.6, 0, 2.6]) if (!asf(e, p[0] + nx * s, p[1] + ny * s)) ok = false;
      if (ok) {
        const t = T(a[0], a[1]);
        if (t && !K.geel) streep(K, t, a, b, 0.1, e.brug);
        else if (t)
          for (const s of [-0.12, 0.12])
            streep(K, t, [a[0] + nx * s, a[1] + ny * s], [b[0] + nx * s, b[1] + ny * s], 0.11, e.brug, [222, 166, 40]);
      }
    }
  }
}
/** Zebra's als vlakken in de grond (klasse 26): zo liggen ze precies op de straat, ook als die bol of schuin is. Na `klassen` en `wegen`, voor `grondTegel`.
 *  Dezelfde oversteek staat vaak twee of drie keer op de kaart (stoep, fietspad, andere rijbaan): die krijgt er één */
export function zebras(K, punten) {
  const er = [];
  for (const o of punten) {
    if (
      o.tags?.highway !== 'crossing' ||
      !(
        o.tags['crossing:markings'] === 'zebra' ||
        o.tags.crossing_ref === 'zebra' ||
        /^(zebra|marked|uncontrolled)$/.test(o.tags.crossing || '')
      )
    )
      continue;
    const [x, y] = o.xy,
      w = K.dichtst(x, y, e => e.k < 7, 6);
    if (!w || er.some(q => Math.abs((x - q[0]) * q[2] + (y - q[1]) * q[3]) < 5.5 && Math.abs((y - q[1]) * q[2] - (x - q[0]) * q[3]) < 8)) continue; // prettier-ignore
    er.push([x, y, w.dx, w.dy]);
    const brug = w.e.brug && K.opTop(x, y),
      op = brug ? K.opTop : K.op,
      weg = (a, b) => [1, 2].includes(op(a, b)),
      punt = (s, t) => [x - w.dy * s + w.dx * t, y + w.dx * s + w.dy * t];
    for (let s = -7; s <= 7; s++)
      if ([-1.9, 0, 1.9].every(t => weg(...punt(s - 0.25, t)) && weg(...punt(s + 0.25, t)))) {
        const R = [[...punt(s - 0.25, -1.9), ...punt(s - 0.25, 1.9), ...punt(s + 0.25, 1.9), ...punt(s + 0.25, -1.9)]];
        if (opp(R[0]) < 0) R[0] = R[0].flatMap((_, i) => (i % 2 ? [] : [R[0][6 - i], R[0][7 - i]]));
        K.vl.push({ R, k: 26, n: brug ? 1 : 0, d: doos(R), kl: [232, 232, 228], ho: 0, vast: 1 });
      }
  }
}

/** richting naar de dichtstbijzijnde plek met klasse in S */ function kijk(K, x, y, S, max = 14) {
  for (let d = 0.75; d < max; d += 0.75)
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      if (S.has(K.op(x + Math.cos(a) * d, y + Math.sin(a) * d))) return a > Math.PI ? a - 2 * Math.PI : a;
    }
  return 0;
}
const WEG = new Set([1, 2]),
  GAAN = new Set([1, 2, 3, 4, 7]);
/** staat het punt in de weg, dan een stukje opzij; null als er geen plek is */
function vrij(K, x, y, stap = 1.8) {
  const ok = (x, y) => !K.baan(x, y) && !K.wie(x, y) && K.op(x, y) !== 17 && K.op(x, y) !== 18;
  if (ok(x, y)) return [x, y];
  for (let d = 0.5; d <= stap; d += 0.4)
    for (let i = 0; i < 12; i++) {
      const a = i * 0.5236,
        X = x + Math.cos(a) * d,
        Y = y + Math.sin(a) * d;
      if (ok(X, Y)) return [X, Y];
    }
  return null;
}

/** vult K.ding: { lamp: [[x, y, z, richting, naam?]], ... } */
export function dingen(K, los, r) {
  const F = (K.ding = {}),
    zet = (n, x, y, S = WEG, a = null, extra) => {
      const p = vrij(K, x, y);
      if (!p || K.opTop(...p)) return false;
      (F[n] ??= []).push([p[0], p[1], K.land.op(...p), a ?? kijk(K, ...p, S), ...(extra !== undefined ? [extra] : [])]);
      return true;
    };
  const BM = {
      lichtmast: 'lamp',
      afsluitpaal: 'paaltje',
      vlaggenmast: 'vlag',
      verkeersregelinstallatiepaal: 'verkeerslicht',
      verkeersbord: 'bord',
      fietsenrek: 'fietsenrek',
      bank: 'bank',
      abri: 'abri',
      brievenbus: 'brievenbus',
      speelvoorziening: 'speel',
      kunstobject: 'kunst',
      afvalbak: 'prullenbak',
    },
    OM = {
      bench: 'bank',
      waste_basket: 'prullenbak',
      recycling: 'container',
      bicycle_parking: 'fietsenrek',
      post_box: 'brievenbus',
    },
    buiten = new Set(['bank', 'fietsenrek']),
    wegen = e => (e.n && e.k <= 5) || (e.n && e.k === 9);
  for (const l of ['paal', 'bord', 'straatmeubilair', 'kast', 'mast'])
    for (const f of los.bgt?.[l] || []) {
      const [x, y] = f.soort === 3 ? zwaar(f.g[0]) : f.g[0],
        t = f.a.plus_type;
      if (t === 'straatnaambord') {
        const w = K.dichtst(x, y, wegen, 25);
        if (w) zet('naam', x, y, WEG, null, K.names[w.e.n]);
        continue;
      }
      const n = l === 'kast' ? 'kast' : l === 'mast' ? 'mast' : BM[t];
      if (n) zet(n, x, y, buiten.has(n) ? GAAN : WEG);
    }
  const ver = (n, x, y, d) => !(F[n] || []).some(q => Math.hypot(q[0] - x, q[1] - y) < d);
  for (const o of los.osm) {
    if (!o.xy || o.type !== 'node') continue;
    const t = o.tags || {},
      n =
        OM[t.amenity] ||
        (t.barrier === 'bollard'
          ? 'paaltje'
          : t.tourism === 'artwork'
            ? 'kunst'
            : t.highway === 'street_lamp'
              ? 'lamp'
              : t.highway === 'traffic_signals'
                ? 'verkeerslicht'
                : t.highway === 'bus_stop' && t.shelter === 'yes'
                  ? 'abri'
                  : null);
    if (!n || !ver(n, ...o.xy, 5)) continue;
    if (n === 'verkeerslicht') {
      const w = K.dichtst(...o.xy, e => e.k < 7, 8),
        q = w && (berm(K, w.x, w.y, w.dy, -w.dx) || berm(K, w.x, w.y, -w.dy, w.dx));
      if (q) zet(n, ...q);
    } else zet(n, ...o.xy, buiten.has(n) ? GAAN : WEG);
  }
  const E = K.edges.filter(e => e.k <= 5 || e.k === 9),
    km = E.reduce((s, e) => s + lang(e.q), 0) / 1000;
  if ((F.lamp?.length || 0) < 8 * km) {
    const M = new Map(),
      k = (x, y) => Math.floor(x / 30) + ',' + Math.floor(y / 30),
      bij = q => (M.get(k(q[0], q[1])) || M.set(k(q[0], q[1]), []).get(k(q[0], q[1]))).push(q);
    for (const q of F.lamp || []) bij(q);
    let n = 0;
    for (const e of [...E].sort((a, b) => a.k - b.k)) {
      if (e.brug) continue;
      const q = verdeel(e.q, 4),
        af = e.k < 5 ? 29 : 23;
      for (let i = 2; i + 3 < q.length; i += 2) {
        const x = q[i],
          y = q[i + 1];
        let bezet = false;
        for (const a of [-30, 0, 30])
          for (const b of [-30, 0, 30])
            for (const p of M.get(k(x + a, y + b)) || []) if (Math.hypot(p[0] - x, p[1] - y) < af) bezet = true;
        if (bezet) continue;
        const l = Math.hypot(q[i + 2] - x, q[i + 3] - y) || 1,
          dx = (q[i + 2] - x) / l,
          dy = (q[i + 3] - y) / l,
          s = n++ & 1 || e.k > 3 ? 1 : -1;
        for (const g of [s, -s]) {
          const p = berm(K, x, y, dy * g, -dx * g);
          if (p && zet('lamp', ...p, WEG, Math.atan2(dx * g, -dy * g))) {
            bij(F.lamp.at(-1));
            break;
          }
        }
      }
    }
  }
  if ((F.naam?.length || 0) < 3 * km) {
    const KN = new Map(),
      vol = new Map();
    for (const e of E)
      for (const [a, o] of [
        [e.a, 0],
        [e.b, 1],
      ])
        (KN.get(a) || KN.set(a, []).get(a)).push([e, o]);
    for (const l of KN.values()) {
      if (l.length < 3) continue;
      for (const [e, o] of l) {
        const nm = K.names[e.n],
          q = verdeel(e.q, 1),
          m = q.length;
        if (!nm || m < 8) continue;
        const i = Math.min(7, (m / 4) | 0) * 2,
          j = o ? m - 2 - i : i,
          x = q[j],
          y = q[j + 1],
          u = o ? j - 2 : j + 2,
          ll = Math.hypot(q[u] - x, q[u + 1] - y) || 1,
          dx = (q[u] - x) / ll,
          dy = (q[u + 1] - y) / ll,
          v = vol.get(nm) || vol.set(nm, []).get(nm);
        if (v.some(p => Math.hypot(p[0] - x, p[1] - y) < 110)) continue;
        for (const g of [1, -1]) {
          const p = berm(K, x, y, dy * g, -dx * g);
          if (p && zet('naam', ...p, WEG, Math.atan2(dx * g, -dy * g), nm)) {
            v.push([x, y]);
            break;
          }
        }
      }
    }
  }
  if ((F.speel?.length || 0) < 3)
    for (const R of los.speel) {
      const q = rechthoek(R[0]);
      if (!q) continue;
      const n = Math.max(2, Math.min(7, (opp(R[0]) / 70) | 0)),
        O = [];
      for (let i = 0; i < 80 && O.length < n; i++) {
        const a = r() * q.L,
          b = r() * q.B,
          x = q.c[0] + q.u[0] * a + q.v[0] * b,
          y = q.c[1] + q.u[1] * a + q.v[1] * b;
        if (binnen(R, x, y) && O.every(p => Math.hypot(p[0] - x, p[1] - y) > 5) && zet('speel', x, y)) O.push([x, y]);
      }
    }
}
/** eerste plek naast de rijbaan vanaf (x, y) in de richting (nx, ny); in een smalle straat vlak voor de gevel */
function berm(K, x, y, nx, ny, breed = 10) {
  let v = null;
  for (let w = 1.25; w < breed; w += 0.25) {
    const a = x + nx * w,
      b = y + ny * w,
      c = K.op(a, b);
    if (c === 0) return null;
    if (c === 18 || K.wie(a, b)) return w > 2.4 ? v : null;
    if (!RIJ.has(c)) {
      const p = [x + nx * (w + 0.45), y + ny * (w + 0.45)];
      return KANT.has(K.op(...p)) && !K.wie(p[0] + nx * 0.4, p[1] + ny * 0.4) ? p : w > 2.4 ? v : null;
    }
    v = [x + nx * (w - 0.35), y + ny * (w - 0.35)];
  }
  return null;
}

/** K.boom: [x, y, z, hoogte, straal, soort, kleur] en K.struik: [x, y, z, hoogte, toeval] */
export function groen(K, los, r) {
  const { V } = K,
    B = (K.boom = []),
    S = (K.struik = []),
    G = new Map(),
    kr = (x, y) => Math.floor(x / 6) * 100000 + Math.floor(y / 6),
    dichtbij = (x, y, d) => {
      for (let i = -1; i < 2; i++)
        for (let j = -1; j < 2; j++)
          for (const b of G.get(kr(x + i * 6, y + j * 6)) || []) if (Math.hypot(b[0] - x, b[1] - y) < d) return true;
      return false;
    };
  const plant = (x, y, h, R, sm) => {
    if (x < V.x + 1 || y > -V.z - 1 || x > V.x + V.w - 1 || y < -V.z - V.h + 1) return;
    const p = vrij(K, x, y, 1.6);
    if (!p || K.opTop(...p)) return;
    let d = 9;
    for (let a = 0; a < 12; a++)
      for (let s = 0.5; s < Math.min(d, R + 0.5); s += 0.5)
        if (K.wie(p[0] + Math.cos(a * 0.5236) * s, p[1] + Math.sin(a * 0.5236) * s)) {
          d = s;
          break;
        }
    if (d < 0.6) return;
    R = Math.min(R, Math.max(d * 1.05, 0.9));
    const c = K.foto?.(...p) || [88 + r() * 16, 108 + r() * 16, 62 + r() * 12],
      srt = sm ?? (h < 5.5 ? 2 : c[2] > c[0] * 1.02 && R < 0.24 * h ? 3 : r() < 0.22 ? 1 : 0),
      b = [p[0], p[1], K.land.op(...p), h, R, srt, c];
    B.push(b);
    const k = kr(...p);
    (G.get(k) || G.set(k, []).get(k)).push(b);
  };
  if (los.dsm) {
    const w = V.w + 2 * K.pad,
      h = V.h + 2 * K.pad,
      A = new Float32Array(w * h),
      L = K.land.A;
    for (let i = 0; i < A.length; i++) {
      const z = los.dsm[i] - L[i];
      if (!(z > 0 && z < 45)) continue;
      const x = V.x - K.pad + (i % w) + 0.5,
        y = -V.z + K.pad - ((i / w) | 0) - 0.5;
      if (K.opTop(x, y)) continue;
      let dak = false;
      for (const [a, b] of [
        [0, 0],
        [1.2, 0],
        [-1.2, 0],
        [0, 1.2],
        [0, -1.2],
      ])
        if (K.wie(x + a, y + b) || K.op(x + a, y + b) === 18) dak = true;
      if (!dak) A[i] = z;
    }
    const maat = (x, y) => {
      const c = Math.round(x - V.x + K.pad - 0.5),
        q = Math.round(-V.z + K.pad - y - 0.5);
      let m = 0,
        n = 0,
        v = 0;
      for (let a = -6; a <= 6; a++)
        for (let b = -6; b <= 6; b++) {
          const z = A[(q + a) * w + c + b];
          if (Math.abs(a) < 3 && Math.abs(b) < 3 && z > m) m = z;
          if (z > 2.2) {
            n++;
            if (Math.abs(a) < 2 && Math.abs(b) < 2) v++;
          }
        }
      return [m, Math.sqrt(n / Math.PI), v];
    };
    for (const f of los.bgt?.vegetatieobject || [])
      if (f.soort === 1) {
        const [x, y] = f.g[0],
          [m, R] = maat(x, y),
          H = m < 2.2 ? 4.5 + r() * 2.5 : Math.max(3.5, Math.min(31, m));
        plant(x, y, H, Math.max(Math.min(6, Math.max(1.2, R), 0.42 * H), 0.2 * H));
      }
    const M = glad(A, w, h, 1, 2),
      OK = new Set([10, 11, 12, 13, 14, 16, 23, 5, 15]);
    for (let y = 4; y < h - 4; y++)
      for (let x = 4; x < w - 4; x++) {
        const i = y * w + x,
          z = M[i];
        if (z < 3.1) continue;
        let top = true;
        for (let a = -3; a <= 3 && top; a++)
          for (let b = -3; b <= 3; b++)
            if (M[i + a * w + b] > z) {
              top = false;
              break;
            }
        if (!top) continue;
        const X = V.x - K.pad + x + 0.5,
          Y = -V.z + K.pad - y - 0.5;
        if (!OK.has(K.op(X, Y)) || dichtbij(X, Y, 3.4)) continue;
        const [m, R, v] = maat(X, Y);
        if (v < 5) continue;
        const H = Math.min(31, Math.max(3.2, m));
        plant(X, Y, H, Math.max(1.1, Math.min(5.5, R, 0.4 * H)));
      }
    for (let y = 1; y < h - 1; y += 2)
      for (let x = 1; x < w - 1; x += 2) {
        const i = y * w + x,
          z = A[i];
        if (z < 0.45 || z > 2.6) continue;
        const X = V.x - K.pad + x + 0.5 + (r() - 0.5) * 1.4,
          Y = -V.z + K.pad - y - 0.5 + (r() - 0.5) * 1.4,
          k = K.op(X, Y);
        if (![10, 11, 12, 13, 23].includes(k) || r() > (k === 13 ? 0.4 : 0.75) || K.baan(X, Y) || K.wie(X, Y)) continue;
        let n = 0;
        for (const j of [i - 1, i + 1, i - w, i + w]) if (A[j] > 0.45 && A[j] < 2.6) n++;
        if (n > 1) S.push([X, Y, K.land.op(X, Y), Math.max(0.5, Math.min(2.6, z)), (r() * 255) | 0]);
      }
  }
  for (const o of los.osm)
    if (o.tags?.natural === 'tree' && o.xy && !dichtbij(...o.xy, los.dsm ? 3.4 : 1.5)) {
      const H = Math.max(3, Math.min(31, parseFloat(o.tags.height) || 6 + r() * 7));
      plant(...o.xy, H, H * (0.28 + r() * 0.1), /needle/.test(o.tags.leaf_type || '') ? 3 : undefined);
    }
  let veel = 0;
  if (!los.dsm)
    for (const v of K.vl) if (v.bomen && v.n <= 0) veel += Math.min(Math.abs(opp(v.R[0])), V.w * V.h) / v.bomen ** 2;
  const ijl = Math.max(1, Math.sqrt(veel / 18000)); // een berg vol bos krijgt ruimere stappen: het spel tekent elke boom
  if (!los.dsm)
    for (const v of K.vl)
      if (v.bomen && v.n <= 0) {
        const [a, b, c, d] = v.d,
          s = v.bomen * ijl;
        for (let y = Math.max(b, -V.z - V.h); y < Math.min(d, -V.z); y += s)
          for (let x = Math.max(a, V.x); x < Math.min(c, V.x + V.w); x += s) {
            const X = x + r() * s * 0.9,
              Y = y + r() * s * 0.9;
            if (r() < 0.8 && K.op(X, Y) === v.k && binnen(v.R, X, Y) && !dichtbij(X, Y, 3)) {
              const H = v.k === 12 ? 9 + r() * 9 : 4.5 + r() * 7;
              plant(X, Y, H, H * (0.24 + r() * 0.12), v.naald && r() < 0.8 ? 3 : undefined);
            }
          }
      }
}

/** hekken, muurtjes en hagen: K.hek [x0, y0, z0, x1, y1, z1, hoogte, soort] ; waar een baan doorheen gaat blijft het open */
export function hekken(K, los) {
  const lijn = (p, h, s) => {
    const q = verdeel(p, 0.5);
    let b = 0;
    const uit = (i, j) => {
      if (j - i < 2) return;
      for (let k = i; k < j; k += 12) {
        const e = Math.min(j, k + 12),
          a = [q[k * 2], q[k * 2 + 1]],
          c = [q[e * 2], q[e * 2 + 1]];
        K.hek.push([...a, K.land.op(...a), ...c, K.land.op(...c), h, s]);
      }
    };
    const n = q.length / 2;
    for (let i = 0; i <= n; i++)
      if (i === n || K.baan(q[i * 2], q[i * 2 + 1]) || K.opTop(q[i * 2], q[i * 2 + 1])) {
        uit(b, i - 1);
        b = i + 1;
      }
  };
  const as = R => {
    const q = rechthoek(R[0]);
    if (!q) return null;
    if (q.B > 1.6) return [...R[0], R[0][0], R[0][1]];
    const f = a => [q.c[0] + q.u[0] * a + (q.v[0] * q.B) / 2, q.c[1] + q.u[1] * a + (q.v[1] * q.B) / 2];
    return [...f(0), ...f(q.L)];
  };
  for (const f of los.bgt?.scheiding || []) {
    const s = { hek: [1.1, 0], muur: [1.5, 1], geluidsscherm: [2.6, 2] }[f.a.type];
    if (!s || f.a.relatieve_hoogteligging) continue;
    if (f.soort === 2) for (const p of f.g) lijn(p, ...s);
    else {
      const p = as(f.g);
      if (p) lijn(p, ...s);
    }
  }
  for (const f of los.bgt?.vegetatieobject || [])
    if (f.a.plus_type === 'haag') {
      if (f.soort === 2) for (const p of f.g) lijn(p, 1.3, 3);
      else if (f.soort === 3) {
        const p = as(f.g);
        if (p) lijn(p, 1.3, 3);
      }
    }
  for (const o of los.osm) {
    const b = o.tags?.barrier;
    if (!o.p || !b || b === 'bollard' || (los.bgt && b !== 'hedge')) continue;
    lijn(
      o.p,
      Math.max(0.5, Math.min(3, parseFloat(o.tags.height) || (b === 'hedge' ? 1.4 : b === 'wall' ? 1.5 : 1.2))),
      b === 'hedge' ? 3 : b === 'wall' ? 1 : 0
    );
  }
  for (const [a, b, c, d] of K.tuin) lijn([a, b, c, d], 1.8, 4);
}
/** auto's in de parkeervakken; buiten Nederland ook langs de stoep van woonstraten */
export function geparkeerd(K, los, r) {
  const C = (K.auto = []),
    G = new Map(),
    zet = (x, y, a) => {
      const c = Math.cos(a),
        s = Math.sin(a);
      for (const [u, v] of [
        [0, 0],
        [2.2, 0.9],
        [-2.2, 0.9],
        [2.2, -0.9],
        [-2.2, -0.9],
      ]) {
        const X = x + c * u - s * v,
          Y = y + s * u + c * v;
        if (K.wie(X, Y) || [0, 17, 18, 19, 20].includes(K.op(X, Y)) || K.opTop(X, Y)) return;
      }
      if (K.baan(x, y)) return;
      const k = Math.floor(x / 5) * 100000 + Math.floor(y / 5);
      for (let i = -1; i < 2; i++)
        for (let j = -1; j < 2; j++)
          for (const p of G.get(k + i * 100000 + j) || []) if (Math.hypot(p[0] - x, p[1] - y) < 2.2) return;
      const q = [x, y, K.land.op(x, y) - 0.08, a];
      (G.get(k) || G.set(k, []).get(k)).push(q);
      C.push(q);
    };
  for (const v of K.vl) {
    if (v.k !== 7 || v.n > 0) continue;
    const q = rechthoek(v.R[0]);
    if (!q || q.B < 1.6 || q.L < 4.2 || Math.abs(opp(v.R[0])) / (q.L * q.B) < 0.35) continue;
    const naast = q.B < 3.4,
      st = naast ? 5.8 : 2.5,
      m = q.B < 9 ? 1 : Math.min(12, (q.B / 5.2) | 0);
    for (let i = 0; i < m; i++) {
      if (m > 2 && i % 3 === 1) continue;
      const o = m === 1 ? q.B / 2 : ((i + 0.5) * q.B) / m;
      for (let t = st / 2; t < q.L - st / 2 + 0.3; t += st) {
        const x = q.c[0] + q.u[0] * t + q.v[0] * o,
          y = q.c[1] + q.u[1] * t + q.v[1] * o;
        if (r() < 0.62 && binnen(v.R, x, y)) {
          const u = naast ? q.u : q.v;
          zet(
            x + (r() - 0.5) * 0.2,
            y + (r() - 0.5) * 0.2,
            Math.atan2(u[1], u[0]) + (r() < 0.35 ? Math.PI : 0) + (r() - 0.5) * 0.04
          );
        }
      }
    }
  }
  if (!los.bgt)
    for (const e of K.edges) {
      if (e.k !== 4 || e.brug || e.o) continue;
      const q = verdeel(e.q, 6.5),
        s = e.a & 1 ? 1 : -1;
      for (let i = 4; i + 5 < q.length; i += 2) {
        if (r() > 0.5) continue;
        const l = Math.hypot(q[i + 2] - q[i], q[i + 3] - q[i + 1]) || 1,
          dx = (q[i + 2] - q[i]) / l,
          dy = (q[i + 3] - q[i + 1]) / l,
          a = q[i] - dy * s * 3.75,
          b = q[i + 1] + dx * s * 3.75;
        if ([1, 2, 5].includes(K.op(a, b))) zet(a, b, Math.atan2(dy, dx));
      }
    }
}
/** spoor, vaarroutes en bezorgadressen voor world.json */
export function lijnen(K, los, r) {
  const { V } = K,
    in_ = (x, y) => x > V.x + 3 && x < V.x + V.w - 3 && -y > V.z + 3 && -y < V.z + V.h - 3,
    af = v => Math.round(v * 100) / 100,
    rails = [],
    vaar = [],
    addr = [],
    keer = new Map();
  for (const o of los.osm) {
    const t = o.tags || {};
    if (!o.p) continue;
    if (t.railway && !t.tunnel) {
      const q = langste(verdeel(o.p, 4.5), in_);
      if (!q || q.length < 6) continue;
      const z = [];
      for (let i = 0; i < q.length; i += 2)
        z.push(zOp(K, q[i], q[i + 1], !!t.bridge) + (t.railway === 'rail' ? RAILHOOG : 0));
      for (let k = 0; k < 4; k++) for (let i = 1; i < z.length - 1; i++) z[i] = (z[i - 1] + 2 * z[i] + z[i + 1]) / 4;
      rails.push(z.flatMap((h, i) => [af(q[i * 2]), af(q[i * 2 + 1]), af(h)]));
    } else if (/^(river|canal)$/.test(t.waterway || '') && !t.tunnel) {
      const br = (x, y) => {
          for (let d = 1; d < 40; d += 1.5)
            for (let i = 0; i < 8; i++)
              if (K.op(x + Math.cos(i * 0.7854) * d, y + Math.sin(i * 0.7854) * d) !== 17) return d;
          return 40;
        },
        q = langste(verdeel(o.p, 12), (x, y) => in_(x, y) && br(x, y) > 5);
      if (!q || q.length < 24) continue;
      const b = [];
      for (let i = 0; i < q.length; i += 2) b.push(br(q[i], q[i + 1]));
      b.sort((a, c) => a - c);
      const p = [];
      for (let i = 0; i < q.length; i += 2) p.push(af(q[i]), af(-q[i + 1]), af(K.peil.op(q[i], q[i + 1])));
      vaar.push({ n: t.name || tekst('bouw.water'), p, b: af(b[(b.length / 10) | 0]) });
    }
  }
  const A = los.osm.filter(o => o.tags?.['addr:housenumber'] && o.xy);
  for (let i = A.length - 1; i > 0; i--) {
    const j = (r() * (i + 1)) | 0;
    [A[i], A[j]] = [A[j], A[i]];
  }
  for (const o of A) {
    const s = o.tags['addr:street'],
      n = keer.get(s) || 0;
    if (n > 2 || !in_(...o.xy)) continue;
    const w = K.dichtst(...o.xy, e => e.k >= 2 && e.k <= 5, 28);
    if (!w) continue;
    keer.set(s, n + 1);
    addr.push([s, o.tags['addr:housenumber'], Math.round(w.x * 10) / 10, Math.round(w.y * 10) / 10]);
  }
  if (addr.length < 12)
    for (const e of K.edges) {
      const s = K.names[e.n];
      if (!s || e.k < 2 || e.k > 5 || (keer.get(s) || 0) > 2 || e.q.length < 8) continue;
      keer.set(s, (keer.get(s) || 0) + 1);
      const i = ((e.q.length / 4) | 0) * 2;
      addr.push([s, String(1 + ((r() * 60) | 0)), Math.round(e.q[i] * 10) / 10, Math.round(e.q[i + 1] * 10) / 10]);
    }
  return { rails, vaar, addr };
}
