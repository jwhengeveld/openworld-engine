// De rijlijnen: gladgestreken sporen met haltes, gedeelde stukken, bochten en hoe hard je er mag.
import { STAD } from '../kern/stad.js';
import { lerp, clamp, G, angDiff } from '../kern/core.js';
import { perrons } from './perron.js';
import { LEN } from './tramvorm.js';

// sporen: per lijn twee, eerst heen en dan terug. Nieuwegein: 0 en 1 zijn lijn 20, 2 en 3 lijn 21, heen is vanuit Utrecht. Een stad uit tools/bronnen/ov_spoor.py zet nummer en bestemming zelf in world.json.
export const TR = STAD.tram || {},
  DEST = TR.eindpunt?.slice() || [STAD.naam, 'Centraal', STAD.naam, 'Centraal'],
  /** geeft de korte naam van halte n, of n zelf */
  kort = n => TR.kort?.[n] || n;
export const NR = ['20', '20', '21', '21'];
export let tracks = [];
/** de haltes en de eindbestemming van een spoor (0 en 1: lijn 20 heen en terug, 2 en 3: lijn 21) */
export const spoorHaltes = k => tracks[k]?.st.map(q => q.n) || [],
  /** geeft de eindbestemming van spoor k */
  spoorNaar = k => DEST[k];
// ================= spoor
// ================= vloeiend spoor
/** golfjes en knikken uit een lijn halen zonder hem korter of krapper te maken (om en om inzakken en terugduwen); begin en eind blijven liggen, en geen punt schuift meer dan 35 cm */
function strijk(L) {
  const n = L.length / 3;
  if (n < 4) return;
  const X = [0, 1].map(j => Float64Array.from({ length: n }, (_, i) => L[i * 3 + j])),
    O = X.map(a => a.slice()),
    N = new Float64Array(n);
  for (let r = 0; r < 8; r++)
    for (const a of X) {
      const f = r & 1 ? -0.53 : 0.5;
      for (let i = 1; i < n - 1; i++) N[i] = a[i] + f * ((a[i - 1] + a[i + 1]) / 2 - a[i]);
      for (let i = 1; i < n - 1; i++) a[i] = N[i];
    }
  for (let i = 1; i < n - 1; i++) {
    const dx = X[0][i] - O[0][i],
      dy = X[1][i] - O[1][i],
      k = Math.min(1, 0.35 / (Math.hypot(dx, dy) || 1));
    L[i * 3] += dx * k;
    L[i * 3 + 1] += dy * k;
  }
}
/** Naast een perron ligt het spoor precies op instapafstand, en dat verschil loopt in de gegevens binnen 50 meter weer weg: van achter het stuur een zichtbare slinger. Hier een lange flauwe boog in plaats daarvan, waar het spoor recht genoeg is. Vult D met verplaatsingen. */
function uitloop(r, pr, D, vast) {
  const n = r.length / 3,
    S = new Float64Array(n),
    boog = new Uint8Array(n);
  for (let i = 1; i < n; i++) S[i] = S[i - 1] + Math.hypot(r[i * 3] - r[i * 3 - 3], r[i * 3 + 1] - r[i * 3 - 2]);
  const bij = s => {
    let i = 1;
    while (i < n - 1 && S[i] < s) i++;
    const u = (s - S[i - 1]) / (S[i] - S[i - 1] || 1);
    return [0, 1].map(j => lerp(r[i * 3 - 3 + j], r[i * 3 + j], u));
  };
  for (const [, a, b] of pr)
    for (const om of [1, -1])
      for (const L of [180, 150, 120, 90, 70]) {
        const s0 = om > 0 ? b + 1 : a - 1 - L,
          s1 = s0 + L;
        if (s0 < 5 || s1 > S[n - 1] - 5 || pr.some(q => q[1] < s1 && q[2] > s0 && !(q[1] === a && q[2] === b)))
          continue;
        const A = bij(s0),
          B = bij(s1),
          g = 4,
          ta = bij(s0 + (om > 0 ? 0 : g)).map((v, j) => ((v - bij(s0 - (om > 0 ? g : 0))[j]) / g) * L),
          tb = bij(s1 + (om > 0 ? g : 0)).map((v, j) => ((v - bij(s1 - (om > 0 ? 0 : g))[j]) / g) * L),
          Z = [];
        let mx = 0;
        for (let i = 0; i < n; i++) {
          if (S[i] <= s0 || S[i] >= s1) continue;
          const u = (S[i] - s0) / L,
            v = u * u,
            w = v * u,
            q = [0, 1].map(
              j =>
                (2 * w - 3 * v + 1) * A[j] +
                (w - 2 * v + u) * ta[j] +
                (3 * v - 2 * w) * B[j] +
                (w - v) * tb[j] -
                r[i * 3 + j]
            );
          mx = Math.max(mx, Math.hypot(...q));
          Z.push([i, q]);
        }
        if (mx > 0.8) continue;
        if (Z.some(([i]) => vast[i])) break;
        /* hier neemt hij de boog van de andere lijn over */ for (const [i, q] of Z) {
          D[i * 2] = q[0];
          D[i * 2 + 1] = q[1];
          boog[i] = 1;
        }
        break;
      }
  /* waar een lijn het gedeelde spoor verlaat de verplaatsing geleidelijk laten uitlopen; langs de perrons blijft alles liggen */ for (
    let k = 0;
    k < 40;
    k++
  )
    for (let i = 1; i < n - 1; i++)
      if (!vast[i] && !boog[i] && !pr.some(q => S[i] > q[1] - 2 && S[i] < q[2] + 2))
        for (const j of [i * 2, i * 2 + 1]) D[j] = (D[j - 2] + D[j] * 2 + D[j + 2]) / 4;
}
/** Voor alles gebouwd wordt: rijlijnen en rails gladstrijken, lijnen die hetzelfde spoor delen precies op elkaar leggen, en de rails daaronder. Lijn 20 en 21 lagen in de gegevens vlak na Batau-Noord 25 cm naast elkaar, en de rails sprongen om de paar meter van de ene naar de andere. */
export function gladSpoor(W) {
  const V = new Map(),
    sl = (x, y) => (Math.floor(x / 8) + 4096) * 8192 + Math.floor(y / 8) + 4096;
  const trek = r => {
      strijk(r);
      const D = new Float64Array((r.length / 3) * 2),
        vast = new Uint8Array(r.length / 3);
      for (let i = 0; i < r.length; i += 3) {
        const x = r[i],
          y = r[i + 1],
          v = Math.max(0, i - 3),
          w = Math.min(r.length - 3, i + 3),
          tx = r[w] - r[v],
          ty = r[w + 1] - r[v + 1],
          tl = Math.hypot(tx, ty) || 1;
        let b = 0.7,
          n = null,
          k = 0;
        for (let a = -1; a < 2; a++)
          for (let c = -1; c < 2; c++)
            for (const q of V.get(sl(x + a * 8, y + c * 8)) || []) {
              const u = clamp(((x - q[0]) * q[2] + (y - q[1]) * q[3]) / (q[2] * q[2] + q[3] * q[3] || 1), 0, 1),
                d = Math.hypot(q[0] + q[2] * u - x, q[1] + q[3] * u - y);
              if (d < b) {
                b = d;
                n = q;
                k = u;
              }
            }
        if (n) {
          const h = Math.abs(tx * n[3] - ty * n[2]) / tl / (Math.hypot(n[2], n[3]) || 1),
            f = clamp((0.7 - b) / 0.3, 0, 1) * clamp((0.09 - h) / 0.04, 0, 1);
          /* een aftakkend spoor blijft waar het ligt */ r[i] = lerp(x, n[0] + n[2] * k, f);
          r[i + 1] = lerp(y, n[1] + n[3] * k, f);
          D[(i / 3) * 2] = lerp(n[4], n[6], k) * f;
          D[(i / 3) * 2 + 1] = lerp(n[5], n[7], k) * f;
          vast[i / 3] = f > 0;
        }
      }
      return [D, vast];
    },
    leg = (r, D) => {
      for (let i = 0; i < r.length / 3; i++) {
        r[i * 3] += D[i * 2];
        r[i * 3 + 1] += D[i * 2 + 1];
      }
    };
  const R = [
      ...(W.lijnen || []).flatMap(l => (l.r || []).map((r, d) => [r, l.p?.[d]])),
      ...(W.treinen || []).map(t => [t.r, t.p]),
    ],
    K = [];
  for (const [r, p] of R) {
    const [D, vast] = trek(r);
    uitloop(r, p || [], D, vast);
    K.push([r, D]);
    for (let i = 0; i + 5 < r.length; i += 3) {
      const e = (i / 3) * 2,
        q = [r[i], r[i + 1], r[i + 3] - r[i], r[i + 4] - r[i + 1], D[e], D[e + 1], D[e + 2], D[e + 3]];
      if (Math.hypot(q[2], q[3]) > 12) continue;
      for (const k of new Set([0, 0.5, 1].map(u => sl(q[0] + q[2] * u, q[1] + q[3] * u))))
        V.has(k) ? V.get(k).push(q) : V.set(k, [q]);
    }
  }
  for (const r of W.rails || []) leg(r, trek(r)[0]);
  for (const [r, D] of K) leg(r, D);
}
/** rijlijn met haltes uit de gegevens; lijn 20 en 21 delen een stuk spoor en daar ook de perrons */
function maakSpoor(l, k, r, H) {
  const p = [];
  let L = 0;
  for (let i = 0; i < r.length; i += 3) {
    const q = { x: r[i], y: r[i + 2], z: -r[i + 1] },
      o = p[p.length - 1];
    if (o) {
      const d = Math.hypot(q.x - o.x, q.z - o.z);
      if (d < 0.05) continue;
      L += d;
    }
    q.s = L;
    p.push(q);
  }
  const t = { k, p, L };
  t.st = H.map(([n, a, b, kant, w0, w1], i) => {
    n = kort(n);
    const s = Math.min((a + b) / 2 + LEN / 2, b - 1.5, L - 2.5),
      c = tp(t, (a + b) / 2);
    let P_ = perrons.find(q => q.r === (k & 1) && Math.hypot(q.x - c[0], q.z - c[2]) < (l.soort ? 3 : 9));
    const eind = l.soort ? !!l.eind?.[k & 1] && i === H.length - 1 : k === 0 && i === H.length - 1;
    if (!P_) perrons.push((P_ = { n, r: k & 1, x: c[0], z: c[2], y: c[1], t, a, b, kant, w0, w1, w: [], eind }));
    return { n, i, k, s, a, b, kant, w0, w1, P: P_, eind };
  });
  t.eind = !!t.st.at(-1)?.eind;
  return t;
}
/** tot waar (vanaf het begin, of met om=1 vanaf het eind) twee rijlijnen over hetzelfde spoor gaan */
const samen = (a, b, om) => {
  let d = 0;
  for (; d < Math.min(a.L, b.L); d += 5) {
    const p = tp(a, om ? a.L - d : d),
      q = tp(b, om ? b.L - d : d);
    if (Math.hypot(p[0] - q[0], p[2] - q[2]) > 1.3) break;
  }
  return d;
};
export let HEEN = 0,
  TERUG = 0,
  BLOK = [],
  nieuw = false;
/* spoor k begint bij een eindpunt: de tram van k^1 komt daar aan en keert */
/** geeft aan of het andere spoor van deze lijn bij een eindpunt eindigt */
export const kop = k => !!tracks[k ^ 1]?.eind;
/** Lijnen die een stuk spoor delen (alle steden behalve Nieuwegein, dat zijn eigen regeling heeft): waar op spoor a ligt meter s van spoor b? NaN als ze daar niet samen lopen. */
export const DEEL = new Map(),
  /** afstand langs spoor a waar het samenvalt met spoor b op afstand s */
  op = (a, b, s) => {
    const k = a * 64 + b;
    let D = DEEL.get(k);
    if (!D) {
      const A = tracks[a],
        B = tracks[b],
        n = Math.ceil(B.L / 5) + 1;
      D = new Float32Array(n).fill(NaN);
      let i = 0;
      const V = new Map(),
        v = (x, z) => Math.floor(x / 12) * 8192 + Math.floor(z / 12);
      for (const p of A.p) {
        const q = v(p.x, p.z);
        V.has(q) ? V.get(q).push(i) : V.set(q, [i]);
        i++;
      }
      for (let j = 0; j < n; j++) {
        const [x, , z] = tp(B, j * 5),
          w = tp(B, j * 5 + 3);
        let b = 1.3;
        for (let u = -1; u < 2; u++)
          for (let t = -1; t < 2; t++)
            for (const i of V.get(v(x + u * 12, z + t * 12)) || []) {
              const p = A.p[i],
                q = A.p[i + 1];
              if (!q) continue;
              const dx = q.x - p.x,
                dz = q.z - p.z,
                l = dx * dx + dz * dz || 1,
                f = clamp(((x - p.x) * dx + (z - p.z) * dz) / l, 0, 1),
                e = Math.hypot(p.x + dx * f - x, p.z + dz * f - z);
              if (e < b && (w[0] - x) * dx + (w[2] - z) * dz >= 0) {
                b = e;
                D[j] = p.s + (q.s - p.s) * f;
              }
            }
      }
      DEEL.set(k, D);
    }
    return s < 0 || s > tracks[b].L ? NaN : D[Math.round(s / 5)];
  };
/** punt x, y, z op spoor t na s meter */
export const tp = (t, s) => {
  const P = t.p;
  s = clamp(s, 0, t.L);
  let lo = 0,
    hi = P.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    P[m].s <= s ? (lo = m) : (hi = m);
  }
  const a = P[lo],
    b = P[hi],
    u = (s - a.s) / (b.s - a.s || 1);
  return [a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.z + (b.z - a.z) * u];
};
/** punt naast het spoor: s langs, w naar rechts */
export const side = (t, s, w) => {
  const a = tp(t, s - 1),
    b = tp(t, s + 1),
    L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1,
    fx = (b[0] - a[0]) / L,
    fz = (b[2] - a[2]) / L,
    c = tp(t, s);
  return { x: c[0] - fz * w, y: c[1], z: c[2] + fx * w, h: Math.atan2(-fz, fx) };
};
/** hoogste snelheid op spoor t na s meter, lager in scherpe bochten */
export const lim = (t, s) => {
  const g = d => {
    const a = tp(t, s + d),
      b = tp(t, s + d + 14);
    return Math.atan2(b[2] - a[2], b[0] - a[0]);
  };
  const c = Math.abs(angDiff(g(0), g(14)));
  return clamp(17 - c * 66, 4.5, 17) * (G.tramTurbo || 1);
};
/** de tramlijnen van deze stad: nummer, spoor heen (terug is k + 1) en de twee bestemmingen */
export const spoorLijnen = () =>
  tracks.filter(t => !(t.k & 1)).map(t => ({ n: NR[t.k], k: t.k, naar: [DEST[t.k], DEST[t.k + 1]] }));
/** dichtstbijzijnde plek op spoor k: { s meter langs het spoor, d afstand tot het spoor, L lengte }, of null */
export function spoorPlek(k, x, z) {
  const t = tracks[k];
  if (!t) return null;
  let d = 1e9,
    s = 0;
  for (let i = 1; i < t.p.length; i++) {
    const a = t.p[i - 1],
      b = t.p[i],
      vx = b.x - a.x,
      vz = b.z - a.z,
      u = clamp(((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz || 1), 0, 1),
      e = Math.hypot(a.x + vx * u - x, a.z + vz * u - z);
    if (e < d) {
      d = e;
      s = a.s + (b.s - a.s) * u;
    }
  }
  return { s, d, L: t.L };
}
/** de rijlijnen uit world.json: per lijn een spoor heen en een terug */
export function bouwLijnen(W) {
  tracks = [];
  // een stad zonder ov rijdt geen trams, ook niet als de geleende kaart de lijnen kent
  const lijnen = (STAD.ov && W.lijnen) || [];
  nieuw = lijnen.some(l => l.soort);
  lijnen
    .filter(l => l.r?.length > 1 && l.p?.[0]?.length && l.p[1]?.length)
    .slice(0, 12)
    .forEach((l, i) => {
      if (l.soort) {
        NR[i * 2] = NR[i * 2 + 1] = l.n;
        DEST[i * 2] = kort(l.naar[0]);
        DEST[i * 2 + 1] = kort(l.naar[1]);
      }
      l.r.slice(0, 2).forEach((r, d) => tracks.push(maakSpoor(l, i * 2 + d, r, l.p[d])));
    });
  const nl = tracks.length / 2;
  if (!nl) return;
  HEEN = nl > 1 && !nieuw ? samen(tracks[0], tracks[2]) : 0;
  TERUG = nl > 1 && !nieuw ? samen(tracks[1], tracks[3], 1) : 0;
  for (let k = 0; k < tracks.length; k++) {
    const d = [tracks[k ^ 1], tracks[k]];
    let q = 0;
    for (; q < 600; q += 4) {
      const a = tp(d[0], q),
        b = tp(d[1], d[1].L - q);
      if (Math.hypot(a[0] - b[0], a[2] - b[2]) > 1.3) break;
    }
    BLOK[k] = { uit: q + LEN + 8, voor: d[1].L - q - 12 };
  } /* per aankomstspoor: tot waar de vertrekkende tram in de weg staat, en waar je daarop wacht */
}
// ================= te voet bij het spoor: niemand loopt langs of over de rails, behalve recht over achter een halte als er niets aankomt
let RAILS = null;
const vakje = (x, z) => (Math.floor(x / 12) + 4096) * 8192 + Math.floor(z / 12) + 4096;
/** geeft aan of punt x, z binnen r meter van de rails ligt */
export function bijRails(x, z, r) {
  if (!RAILS) {
    RAILS = new Map();
    for (const t of tracks)
      for (let i = 1; i < t.p.length; i++) {
        const a = t.p[i - 1],
          b = t.p[i],
          n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 8) || 1;
        for (let j = 0; j <= n; j++) {
          const k = vakje(lerp(a.x, b.x, j / n), lerp(a.z, b.z, j / n));
          let L = RAILS.get(k);
          if (!L) RAILS.set(k, (L = new Set()));
          L.add(a);
          a.na = b;
        }
      }
  }
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++)
      for (const a of RAILS.get(vakje(x + i * 12, z + j * 12)) || []) {
        const b = a.na,
          vx = b.x - a.x,
          vz = b.z - a.z,
          u = clamp(((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz || 1), 0, 1);
        if (Math.hypot(a.x + vx * u - x, a.z + vz * u - z) < r) return true;
      }
  return false;
}
/** komt de rechte lijn van het ene naar het andere punt op het spoor? */
export const overSpoor = (x0, z0, x1, z1) => {
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.6) || 1;
  for (let i = 0; i <= n; i++) if (bijRails(lerp(x0, x1, i / n), lerp(z0, z1, i / n), 1.4)) return true;
  return false;
};
/** bocht in het spoor: draaiing per meter, met teken */
export const bochtOp = (t, s) => {
  const a = tp(t, s - 8),
    b = tp(t, s),
    c = tp(t, s + 8);
  return angDiff(Math.atan2(b[2] - a[2], b[0] - a[0]), Math.atan2(c[2] - b[2], c[0] - b[0])) / 8;
};
