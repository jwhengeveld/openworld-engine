// Een bus- of tramlijn uit OpenStreetMap tot één nette rijlijn maken: de wegen in volgorde, geknipt op de rand, met de haltes erop en rijtijden ertussen.
// Alleen rekenen: geen kaart en geen netwerk (toetsen in tools/test/los/maakov.test.mjs). Een punt is [x, y] in meters.
const ver = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** meters vanaf het begin, bij elk punt */
export function meters(P) {
  const s = [0];
  for (let i = 1; i < P.length; i++) s.push(s[i - 1] + ver(P[i - 1], P[i]));
  return s;
}
/** punt op s meter, met de richting (dx, dy) daar */
export function opMeter(P, S, s) {
  let a = 0,
    b = P.length - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    S[m] <= s ? (a = m) : (b = m);
  }
  const l = S[b] - S[a] || 1,
    u = Math.max(0, Math.min(1, (s - S[a]) / l)),
    dx = (P[b][0] - P[a][0]) / l,
    dy = (P[b][1] - P[a][1]) / l;
  return { x: P[a][0] + dx * u * l, y: P[a][1] + dy * u * l, dx, dy, i: a };
}
/** de lijn van s0 tot s1 */
export function deel(P, S, s0, s1) {
  const a = opMeter(P, S, s0),
    b = opMeter(P, S, s1),
    uit = [[a.x, a.y]];
  for (let i = 0; i < P.length; i++) if (S[i] > s0 + 0.05 && S[i] < s1 - 0.05) uit.push(P[i]);
  uit.push([b.x, b.y]);
  return uit;
}

// ---- wegen in volgorde
const ring = w => w.n.length > 3 && w.n[0] === w.n.at(-1);
/** een stuk van weg w, van knoop a naar knoop b; over een rotonde in de rijrichting */
function stuk(w, a, b) {
  const R = ring(w),
    n = R ? w.n.length - 1 : w.n.length,
    i = w.n.indexOf(a),
    j = w.n.indexOf(b),
    loop = (r, tot) => {
      const uit = [];
      for (let k = i, c = 0; c <= n; c++, k = (k + r + n) % n) {
        uit.push(w.p[k]);
        if (k === tot && (c || i === j)) break;
      }
      return uit;
    };
  if (!R) return i <= j ? w.p.slice(i, j + 1) : w.p.slice(j, i + 1).reverse();
  if (i === j) return [w.p[i]];
  if (w.een) return loop(w.een, j);
  const [q, r] = [loop(1, j), loop(-1, j)];
  return meters(q).at(-1) <= meters(r).at(-1) ? q : r;
}
/** mag je over w van a naar b? */
const mag = (w, a, b) => ring(w) || !w.een || (w.n.indexOf(b) - w.n.indexOf(a)) * w.een >= 0;
/** het eind van w waar je uitkomt als je er bij c op kwam (c leeg: volg de rijrichting) */
const uiteind = (w, c) => {
  const [a, b] = [w.n[0], w.n.at(-1)];
  if (c === undefined) return w.een < 0 ? a : b;
  if (ring(w)) return c;
  if (c === a) return b;
  if (c === b) return a;
  if (w.een) return w.een > 0 ? b : a;
  const i = w.n.indexOf(c),
    s = meters(w.p);
  return s[i] > s.at(-1) / 2 ? a : b;
};
/** Zet de wegen van een lijn achter elkaar in de rijrichting. W: [{ id, n: knopen, p: punten, een: 0 | 1 | -1, buiten }] in de volgorde van de bron; `buiten` ligt niet op de kaart.
 *  Een weg die op de verkeerde plek in de rij staat wordt opgezocht, een gat gaat over het wegennet (`net`, zie wegennet) en anders begint een nieuw stuk.
 *  Geeft [{ p, begin, eind, los, gat }]: begin en eind = daar begint of eindigt de lijn echt, los = de rijrichting is niet zeker, gat = zoveel meter overbrugd */
/** langer dan dit wordt een gat in een lijn niet over het wegennet overbrugd, in meters */
const MAXGAT = 450;
export function ordenen(W, net) {
  const over = W.map((w, i) => ({ ...w, i })),
    uit = [];
  let nu = null,
    v = null,
    c;
  const plak = P => {
      for (const q of P) if (!nu.p.length || ver(nu.p.at(-1), q) > 0.05) nu.p.push(q);
    },
    sluit = () => {
      if (v) {
        const e = uiteind(v, c);
        plak(stuk(v, c ?? (e === v.n[0] ? v.n.at(-1) : v.n[0]), e));
        nu.eind = v.i === W.length - 1;
        nu.los = nu.n === 1 && !v.een;
        if (nu.p.length > 1) uit.push(nu);
      }
      v = nu = null;
      c = undefined;
    },
    begin = w => {
      nu = { p: [], begin: w.i === 0, eind: false, gat: 0, n: 1 };
      v = w;
      c = undefined;
    };
  while (over.length) {
    let w = over.shift();
    if (w.buiten) {
      sluit();
      continue;
    }
    if (!v) {
      begin(w);
      continue;
    }
    let S = v.n.filter(n => w.n.includes(n));
    if (!S.length) {
      // staat de volgende weg verderop in de rij?
      const ends = c === undefined ? [v.n[0], v.n.at(-1)] : [uiteind(v, c)],
        j = over.findIndex((q, k) => k < 12 && !q.buiten && q.id !== v.id && ends.some(e => q.n.includes(e)));
      if (j >= 0) {
        over.unshift(w);
        w = over.splice(j + 1, 1)[0];
        S = v.n.filter(n => w.n.includes(n));
      }
    }
    const x = over.find(q => !q.buiten);
    if (S.length) {
      let best = null,
        bs = 1e9;
      for (const n of new Set(S)) {
        if (n === c && S.some(q => q !== c)) continue;
        const heen = c === undefined ? 0 : meters(stuk(v, c, n)).at(-1),
          door = x && w.n.some(q => q !== n && x.n.includes(q)),
          score =
            heen +
            (c !== undefined && !mag(v, c, n) ? 500 : 0) +
            (n === w.n[0] || n === w.n.at(-1) || ring(w) ? 0 : 60) +
            (n === v.n[0] || n === v.n.at(-1) || ring(v) ? 0 : 60) +
            (x && !door ? 200 : 0);
        if (score < bs) [bs, best] = [score, n];
      }
      if (w.id === v.id && !ring(v)) best = uiteind(v, c); // heen en terug over dezelfde weg: eerst helemaal erin
      if (c === undefined) c = ring(v) ? best : v.n[0] === best ? v.n.at(-1) : v.n.at(-1) === best ? v.n[0] : uiteind({ ...v, een: -v.een || 0 }, best); // prettier-ignore
      if (best !== c || nu.n === 1) plak(stuk(v, c, best));
      v = w;
      c = best;
      nu.n++;
      continue;
    }
    // een gat: kort is een tekenfoutje, langer gaat over het wegennet
    const e = c === undefined ? [v.n[0], v.n.at(-1)].sort((a, b) => dicht(v, a, w) - dicht(v, b, w))[0] : uiteind(v, c),
      E = v.p[v.n.indexOf(e)],
      doel = [w.n[0], w.n.at(-1)].filter(n => !w.een || ring(w) || n === (w.een > 0 ? w.n[0] : w.n.at(-1))),
      q = doel.map(n => [ver(E, w.p[w.n.indexOf(n)]), n]).sort((a, b) => a[0] - b[0])[0],
      pad =
        q[0] < 15
          ? { p: [w.p[w.n.indexOf(q[1])]], n: q[1], l: q[0] }
          : net?.(e, doel, Math.min(MAXGAT, 60 + q[0] * 2.5));
    if (!pad || pad.l > MAXGAT) {
      sluit();
      begin(w);
      continue;
    }
    plak(stuk(v, c ?? (e === v.n[0] ? v.n.at(-1) : v.n[0]), e));
    plak(pad.p);
    nu.gat += pad.l;
    nu.n++;
    v = w;
    c = pad.n;
  }
  sluit();
  return uit;
}
const dicht = (v, a, w) => Math.min(...[w.p[0], w.p.at(-1)].map(q => ver(v.p[v.n.indexOf(a)], q)));
/** kortste weg over het net van knoop `van` naar een van `doel`, in de rijrichting: { p, n, l } of null */
export function wegennet(W) {
  let B = null;
  return (van, doel, max = 400) => {
    if (!B) {
      B = new Map();
      for (const w of W) w.n.forEach((n, i) => (B.get(n) || B.set(n, []).get(n)).push([w, i]));
    }
    // alleen knopen die nog aan de beurt komen staan in de hoop: in een grote stad is zoeken door alle knopen veel te traag
    const D = new Map([[van, [0, null, null]]]),
      H = [[0, van]],
      wil = new Set(doel);
    while (H.length) {
      const [d, k] = eraf(H);
      if (d > D.get(k)[0]) continue; // intussen korter gevonden
      if (wil.has(k)) {
        const p = [];
        for (let n = k; n !== null; n = D.get(n)[1]) if (D.get(n)[2]) p.push(D.get(n)[2]);
        return { p: p.reverse(), n: k, l: d };
      }
      for (const [w, i] of B.get(k) || [])
        for (const j of [i - 1, i + 1]) {
          if (j < 0 || j >= w.n.length || (w.een && (j - i) * w.een < 0)) continue;
          const l = d + ver(w.p[i], w.p[j]);
          if (l <= max && !(D.get(w.n[j])?.[0] <= l)) {
            D.set(w.n[j], [l, k, w.p[j]]);
            erbij(H, [l, w.n[j]]);
          }
        }
    }
    return null;
  };
}
/** een hoop met het kleinste vooraan: [[afstand, knoop]] */
function erbij(H, q) {
  let i = H.push(q) - 1;
  for (; i && H[(i - 1) >> 1][0] > q[0]; i = (i - 1) >> 1) H[i] = H[(i - 1) >> 1];
  H[i] = q;
}
function eraf(H) {
  const uit = H[0],
    q = H.pop();
  if (H.length) {
    let i = 0;
    for (let j = 1; j < H.length; j = 2 * i + 1) {
      if (j + 1 < H.length && H[j + 1][0] < H[j][0]) j++;
      if (H[j][0] >= q[0]) break;
      H[i] = H[j];
      i = j;
    }
    H[i] = q;
  }
  return uit;
}

// ---- knippen
/** De stukken van een lijn binnen de rechthoek [x0, y0, x1, y1], precies tot op de rand: [{ p, begin, eind }]; begin en eind zijn waar als daar niet geknipt is */
export function knip(P, [x0, y0, x1, y1]) {
  const uit = [];
  let nu = null;
  for (let i = 1; i < P.length; i++) {
    const [a, b] = [P[i - 1], P[i]],
      dx = b[0] - a[0],
      dy = b[1] - a[1];
    let t0 = 0,
      t1 = 1;
    for (const [d, q] of [
      [-dx, a[0] - x0],
      [dx, x1 - a[0]],
      [-dy, a[1] - y0],
      [dy, y1 - a[1]],
    ]) {
      if (!d) {
        if (q < 0) t0 = 2;
      } else if (d < 0) t0 = Math.max(t0, q / d);
      else t1 = Math.min(t1, q / d);
    }
    if (t0 >= t1) {
      nu = null;
      continue;
    }
    if (!nu) uit.push((nu = { p: [[a[0] + dx * t0, a[1] + dy * t0]], begin: i === 1 && t0 === 0, eind: false }));
    nu.p.push([a[0] + dx * t1, a[1] + dy * t1]);
    if (t1 < 1) nu = null;
    else if (i === P.length - 1) nu.eind = true;
  }
  return uit;
}
/** haalt uit een lijn de stukken langer dan `lang` meter waar f(x, y) waar is (een gebouw, een tunnel): wat overblijft, in dezelfde vorm als knip */
export function zonder(k, f, lang = 5) {
  const S = meters(k.p),
    L = S.at(-1),
    G = [];
  let s0 = -1;
  for (let s = 0; s <= L + 1; s++) {
    const q = s <= L && opMeter(k.p, S, s),
      in_ = q && f(q.x, q.y);
    if (in_ && s0 < 0) s0 = s;
    if (!in_ && s0 >= 0) {
      if (s - s0 > lang) G.push([s0, s]);
      s0 = -1;
    }
  }
  if (!G.length) return [k];
  const uit = [];
  let a = 0;
  for (const [g0, g1] of [...G, [L, L]]) {
    if (g0 - a > 10) uit.push({ p: deel(k.p, S, a, g0), begin: k.begin && a === 0, eind: k.eind && g0 === L });
    a = g1;
  }
  return uit;
}

// ---- haltes
/** de plekken waar de lijn langs punt q komt, hooguit max meter ernaast: [{ s, d, zij }], zij positief = rechts */
export function langs(P, S, q, max = 25) {
  const L = [];
  for (let i = 1; i < P.length; i++) {
    const [a, b] = [P[i - 1], P[i]],
      l = S[i] - S[i - 1];
    if (!l) continue;
    const dx = (b[0] - a[0]) / l,
      dy = (b[1] - a[1]) / l,
      u = Math.max(0, Math.min(l, (q[0] - a[0]) * dx + (q[1] - a[1]) * dy)),
      x = q[0] - a[0] - dx * u,
      y = q[1] - a[1] - dy * u,
      d = Math.hypot(x, y);
    if (d < max) L.push({ s: S[i - 1] + u, d, zij: x * dy - y * dx });
  }
  L.sort((a, b) => a.d - b.d);
  const uit = [];
  for (const c of L) if (uit.length < 4 && uit.every(o => Math.abs(o.s - c.s) > 40)) uit.push(c);
  return uit;
}
/** legt de haltes H ([{ stop, perron }], in de volgorde van de bron) op de lijn, steeds verder vooruit: [{ h, s, d, zij }]. Wat niet past blijft weg */
export function opLijn(P, H, max = 25) {
  const S = meters(P),
    K = [];
  H.forEach((h, i) => {
    for (const c of langs(P, S, h.stop || h.perron, h.stop ? Math.min(max, 15) : max))
      K.push({ ...c, h, i, w: 100 - c.d });
  });
  let top = null;
  for (const a of K) {
    a.t = a.w;
    for (const b of K) {
      if (b.i >= a.i) break;
      if (b.s < a.s - 25 && b.t + a.w > a.t) [a.t, a.v] = [b.t + a.w, b];
    }
    if (!top || a.t > top.t) top = a;
  }
  const uit = [];
  for (let a = top; a; a = a.v) uit.push({ h: a.h, s: a.s, d: a.d, zij: a.zij });
  return uit.reverse();
}

// ---- tijd
/** "00:15", "00:15:00", "PT15M", "15" of "10-20" naar seconden; 0 als het niets is */
export function duur(t) {
  t = String(t || '').trim();
  let m = /^(\d+):(\d\d)(?::(\d\d))?$/.exec(t);
  if (m) return m[1] * 3600 + m[2] * 60 + +(m[3] || 0);
  m = /^PT(?:(\d+)H)?(?:(\d+)M)?$/i.exec(t);
  if (m) return (m[1] || 0) * 3600 + (m[2] || 0) * 60;
  m = /^(\d+)(?:\s*-\s*(\d+))?(?:\s*min.*)?$/.exec(t);
  return m ? ((+m[1] + +(m[2] || m[1])) / 2) * 60 : 0;
}
/** Geschatte seconden vanaf het begin bij elke halte: [[aankomst, vertrek], ...]. D: meters per halte; snel(a, b): hoe hard je daar gemiddeld mag (km/u); per: bekende tijd per halte uit de bron, of 0 */
export function schat(D, snel, soort = 'bus', per = 0) {
  const stil = soort === 'tram' ? 22 : 15,
    R = D.slice(1).map((d, i) => (d - D[i]) / ((Math.max(15, Math.min(80, snel(D[i], d))) / 3.6) * 0.62) + 8);
  if (per && R.length) {
    const nu = R.reduce((a, b) => a + b + stil, 0) / R.length,
      f = Math.max(0.6, Math.min(1.8, per / nu));
    for (let i = 0; i < R.length; i++) R[i] = Math.max(R[i] * f, (D[i + 1] - D[i]) / 14 + 5);
  }
  const T = [[0, 0]];
  for (const r of R) {
    const a = T.at(-1)[1] + r;
    T.push([a, a + stil]);
  }
  return T.map(q => q.map(Math.round));
}
/** hoe vaak een lijn rijdt als niemand het zegt, in minuten: tram, stadsbus, streekbus, nachtbus */
export const VAAK = { tram: 10, stad: 15, streek: 30, nacht: 60 };
