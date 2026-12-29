// Rekenwerk met vlakken en rasters. Maten in meters, x = oost, y = noord; in een raster is rij 0 het noorden.

/** toeval met een vast begin: dezelfde plek geeft altijd dezelfde stad */
export const toeval = z => () => {
  z = (z + 0x6d2b79f5) | 0;
  let t = Math.imul(z ^ (z >>> 15), 1 | z);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** oppervlakte van ring r, met een teken dat de draairichting aangeeft */
export const opp = r => {
  let s = 0;
  for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) s += r[j] * r[i + 1] - r[i] * r[j + 1];
  return s / 2;
};
/** omsluitende rechthoek van een stel ringen: kleinste x en y, grootste x en y */
export function doos(R) {
  let a = 1e9,
    b = 1e9,
    c = -1e9,
    d = -1e9;
  for (const r of R)
    for (let i = 0; i < r.length; i += 2) {
      const x = r[i],
        y = r[i + 1];
      if (x < a) a = x;
      if (x > c) c = x;
      if (y < b) b = y;
      if (y > d) d = y;
    }
  return [a, b, c, d];
}
/** zegt of punt x, y binnen de ringen ligt, gaten tellen mee */
export function binnen(R, x, y) {
  let in_ = false;
  for (const r of R)
    for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2)
      if (r[i + 1] > y !== r[j + 1] > y && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i])
        in_ = !in_;
  return in_;
}
/** zwaartepunt van ring r */
export function zwaar(r) {
  let a = 0,
    x = 0,
    y = 0;
  const X = r[0],
    Y = r[1];
  for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) {
    const k = (r[j] - X) * (r[i + 1] - Y) - (r[i] - X) * (r[j + 1] - Y);
    a += k;
    x += (r[j] + r[i] - 2 * X) * k;
    y += (r[j + 1] + r[i + 1] - 2 * Y) * k;
  }
  return Math.abs(a) < 1e-6 ? [X, Y] : [X + x / (3 * a), Y + y / (3 * a)];
}
/** kleinste rechthoek om een ring: { c: hoekpunt, u: lange richting, L, v: korte richting, B } */
export function rechthoek(r) {
  let b = null;
  for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) {
    let ux = r[i] - r[j],
      uy = r[i + 1] - r[j + 1];
    const l = Math.hypot(ux, uy);
    if (l < 0.3) continue;
    ux /= l;
    uy /= l;
    let a0 = 1e9,
      a1 = -1e9,
      b0 = 1e9,
      b1 = -1e9;
    for (let k = 0; k < n; k += 2) {
      const a = r[k] * ux + r[k + 1] * uy,
        q = -r[k] * uy + r[k + 1] * ux;
      if (a < a0) a0 = a;
      if (a > a1) a1 = a;
      if (q < b0) b0 = q;
      if (q > b1) b1 = q;
    }
    const A = (a1 - a0) * (b1 - b0);
    if (!b || A < b.A - 1e-6) b = { A, ux, uy, a0, a1, b0, b1 };
  }
  if (!b) return null;
  const { ux, uy, a0, a1, b0, b1 } = b,
    c = [ux * a0 - uy * b0, uy * a0 + ux * b0];
  return a1 - a0 >= b1 - b0
    ? { c, u: [ux, uy], v: [-uy, ux], L: a1 - a0, B: b1 - b0 }
    : { c: [c[0] + ux * (a1 - a0), c[1] + uy * (a1 - a0)], u: [-uy, ux], v: [-ux, -uy], L: b1 - b0, B: a1 - a0 };
}
/** punten weglaten die (bijna) op de lijn liggen; een gesloten ring blijft gesloten */
export function dun(p, tol, ring = false) {
  const n = p.length / 2;
  if (n < 3) return p;
  const houd = new Uint8Array(n),
    st = [];
  houd[0] = houd[n - 1] = 1;
  if (ring) {
    let k = 0,
      d = -1;
    for (let i = 1; i < n; i++) {
      const q = (p[i * 2] - p[0]) ** 2 + (p[i * 2 + 1] - p[1]) ** 2;
      if (q > d) {
        d = q;
        k = i;
      }
    }
    houd[k] = 1;
    st.push(0, k, k, n - 1);
  } else st.push(0, n - 1);
  while (st.length) {
    const b = st.pop(),
      a = st.pop(),
      ax = p[a * 2],
      ay = p[a * 2 + 1],
      dx = p[b * 2] - ax,
      dy = p[b * 2 + 1] - ay,
      l = dx * dx + dy * dy;
    let m = tol * tol,
      k = -1;
    for (let i = a + 1; i < b; i++) {
      const x = p[i * 2] - ax,
        y = p[i * 2 + 1] - ay,
        t = l ? Math.max(0, Math.min(1, (x * dx + y * dy) / l)) : 0,
        d = (x - dx * t) ** 2 + (y - dy * t) ** 2;
      if (d > m) {
        m = d;
        k = i;
      }
    }
    if (k > 0) {
      houd[k] = 1;
      st.push(a, k, k, b);
    }
  }
  const u = [];
  for (let i = 0; i < n; i++) if (houd[i]) u.push(p[i * 2], p[i * 2 + 1]);
  return u;
}

/** vlak in een raster zetten (het midden van een vakje telt). x0, y1 = linkerbovenhoek, res = maat van een vakje; f(index) of een getal */
const KR = [];
/** vult in raster A de cellen binnen de ringen met waarde v of roept functie v aan */
export function vul(A, w, h, x0, y1, res, R, v, doosje) {
  const [a, b, c, d] = doosje || doos(R),
    r0 = Math.max(0, Math.ceil((y1 - d) / res - 0.5)),
    r1 = Math.min(h - 1, Math.floor((y1 - b) / res - 0.5));
  if (r1 < r0 || c < x0 || a > x0 + w * res) return;
  const f = typeof v === 'function' ? v : null;
  const n = r1 - r0 + 1;
  for (let i = 0; i < n; i++)
    if (KR[i]) KR[i].length = 0;
    else KR[i] = [];
  for (const r of R)
    for (let i = 0, m = r.length, j = m - 2; i < m; j = i, i += 2) {
      let xa = r[j],
        ya = (y1 - r[j + 1]) / res - 0.5,
        xb = r[i],
        yb = (y1 - r[i + 1]) / res - 0.5;
      if (ya === yb) continue;
      if (ya > yb) {
        let t = xa;
        xa = xb;
        xb = t;
        t = ya;
        ya = yb;
        yb = t;
      }
      const s = (xb - xa) / (yb - ya);
      for (let q = Math.max(r0, Math.ceil(ya)), e = Math.min(r1, Math.ceil(yb) - 1); q <= e; q++)
        KR[q - r0].push(xa + s * (q - ya));
    }
  for (let i = 0; i < n; i++) {
    const k = KR[i];
    if (k.length < 2) continue;
    if (k.length === 2) {
      if (k[0] > k[1]) {
        const t = k[0];
        k[0] = k[1];
        k[1] = t;
      }
    } else k.sort((a, b) => a - b);
    const o = (r0 + i) * w;
    for (let q = 0; q + 1 < k.length; q += 2) {
      const s = Math.max(0, Math.ceil((k[q] - x0) / res - 0.5)),
        e = Math.min(w - 1, Math.ceil((k[q + 1] - x0) / res - 0.5) - 1);
      if (f) for (let c = s; c <= e; c++) f(o + c);
      else if (s <= e) A.fill(v, o + s, o + e + 1);
    }
  }
}
/** strook langs een lijn (halve breedte b), met ronde hoeken */
export function strook(p, b) {
  const u = [];
  for (let i = 0; i + 3 < p.length; i += 2) {
    let dx = p[i + 2] - p[i],
      dy = p[i + 3] - p[i + 1];
    const l = Math.hypot(dx, dy);
    if (l < 0.01) continue;
    dx *= b / l;
    dy *= b / l;
    u.push([
      [p[i] - dy, p[i + 1] + dx, p[i + 2] - dy, p[i + 3] + dx, p[i + 2] + dy, p[i + 3] - dx, p[i] + dy, p[i + 1] - dx],
    ]);
  }
  for (let i = 2; i + 3 < p.length; i += 2) {
    const c = [];
    for (let k = 0; k < 10; k++) c.push(p[i] + Math.cos(k * 0.6283) * b, p[i + 1] + Math.sin(k * 0.6283) * b);
    u.push([c]);
  }
  return u;
}

/** vloeiend maken: drie keer een lopend gemiddelde, dat komt dicht bij een klokvorm. s = straal in vakjes */
export function glad(A, w, h, s, keer = 3) {
  let a = A,
    b = new Float32Array(w * h);
  const n = 2 * s + 1;
  for (let k = 0; k < keer; k++) {
    for (let y = 0; y < h; y++) {
      const o = y * w;
      let t = 0;
      for (let i = -s; i <= s; i++) t += a[o + Math.max(0, Math.min(w - 1, i))];
      for (let x = 0; x < w; x++) {
        b[o + x] = t / n;
        t += a[o + Math.min(w - 1, x + s + 1)] - a[o + Math.max(0, x - s)];
      }
    }
    const c = k ? a : new Float32Array(w * h),
      som = new Float64Array(w);
    for (let i = -s; i <= s; i++) {
      const o = Math.max(0, Math.min(h - 1, i)) * w;
      for (let x = 0; x < w; x++) som[x] += b[o + x];
    }
    for (let y = 0; y < h; y++) {
      const o = y * w,
        p = Math.min(h - 1, y + s + 1) * w,
        m = Math.max(0, y - s) * w;
      for (let x = 0; x < w; x++) {
        c[o + x] = som[x] / n;
        som[x] += b[p + x] - b[m + x];
      }
    }
    a = c;
  }
  return a;
}
/** lege plekken (NaN) vullen vanuit de omgeving: steeds grover kijken tot er iets gemeten is */
export function vulLeeg(A, w, h) {
  let leeg = 0;
  for (let i = 0; i < A.length; i++) if (A[i] !== A[i]) leeg++;
  if (!leeg) return A;
  if (leeg === A.length) return A.fill(0);
  if (w < 2 && h < 2) return A;
  const W = (w + 1) >> 1,
    H = (h + 1) >> 1,
    B = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let s = 0,
        n = 0;
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 2; i++) {
          const a = x * 2 + i,
            b = y * 2 + j;
          if (a < w && b < h) {
            const v = A[b * w + a];
            if (v === v) {
              s += v;
              n++;
            }
          }
        }
      B[y * W + x] = n ? s / n : NaN;
    }
  vulLeeg(B, W, H);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = y * w + x;
      if (A[o] === A[o]) continue;
      const u = Math.max(0, Math.min(W - 1.001, x / 2 - 0.25)),
        v = Math.max(0, Math.min(H - 1.001, y / 2 - 0.25)),
        i = u | 0,
        j = v | 0,
        i1 = Math.min(W - 1, i + 1),
        j1 = Math.min(H - 1, j + 1),
        p = u - i,
        q = v - j;
      A[o] =
        (B[j * W + i] * (1 - p) + B[j * W + i1] * p) * (1 - q) + (B[j1 * W + i] * (1 - p) + B[j1 * W + i1] * p) * q;
    }
  return A;
}
/** een raster van w x h vakjes van `res` m met linkerbovenhoek (x0, y1), vloeiend uit te lezen */
export class Raster {
  constructor(A, w, h, x0, y1, res) {
    Object.assign(this, { A, w, h, x0, y1, res });
  }
  op(x, y) {
    const { A, w, h } = this,
      c = Math.max(0, Math.min(w - 1.001, (x - this.x0) / this.res - 0.5)),
      r = Math.max(0, Math.min(h - 1.001, (this.y1 - y) / this.res - 0.5)),
      i = c | 0,
      j = r | 0,
      u = c - i,
      v = r - j,
      k = j * w + i;
    return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + w] * (1 - u) + A[k + w + 1] * u) * v;
  }
  bij(x, y) {
    const c = Math.floor((x - this.x0) / this.res),
      r = Math.floor((this.y1 - y) / this.res);
    return c < 0 || r < 0 || c >= this.w || r >= this.h ? undefined : this.A[r * this.w + c];
  }
}
/** waarde uit lijst L op rang p tussen 0 en 1, zoals de mediaan bij 0,5 */
export const rang = (L, p) => {
  if (!L.length) return NaN;
  const a = Float64Array.from(L).sort();
  return a[Math.min(a.length - 1, Math.floor(p * a.length))];
};

// ---- vlak in driehoeken; naar mapbox/earcut (ISC), zonder de versnelling voor heel grote vlakken
const ged = (p, q, r) => (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y),
  zelfde = (p, q) => p.x === q.x && p.y === q.y,
  sg = Math.sign;
const inDrie = (ax, ay, bx, by, cx, cy, px, py) =>
  (cx - px) * (ay - py) >= (ax - px) * (cy - py) &&
  (ax - px) * (by - py) >= (bx - px) * (ay - py) &&
  (bx - px) * (cy - py) >= (cx - px) * (by - py);
const opLijn = (p, q, r) =>
  q.x <= Math.max(p.x, r.x) && q.x >= Math.min(p.x, r.x) && q.y <= Math.max(p.y, r.y) && q.y >= Math.min(p.y, r.y);
function kruist(p1, q1, p2, q2) {
  const a = sg(ged(p1, q1, p2)),
    b = sg(ged(p1, q1, q2)),
    c = sg(ged(p2, q2, p1)),
    d = sg(ged(p2, q2, q1));
  return (
    (a !== b && c !== d) ||
    (a === 0 && opLijn(p1, p2, q1)) ||
    (b === 0 && opLijn(p1, q2, q1)) ||
    (c === 0 && opLijn(p2, p1, q2)) ||
    (d === 0 && opLijn(p2, q1, q2))
  );
}
const weg = p => {
    p.next.prev = p.prev;
    p.prev.next = p.next;
  },
  erbij = (i, x, y, l) => {
    const p = { i, x, y, prev: null, next: null };
    if (!l) p.prev = p.next = p;
    else {
      p.next = l.next;
      p.prev = l;
      l.next.prev = p;
      l.next = p;
    }
    return p;
  };
const lokaal = (a, b) =>
  ged(a.prev, a, a.next) < 0
    ? ged(a, b, a.next) >= 0 && ged(a, a.prev, b) >= 0
    : ged(a, b, a.prev) < 0 || ged(a, a.next, b) < 0;
function midden(a, b) {
  let p = a,
    in_ = false;
  const x = (a.x + b.x) / 2,
    y = (a.y + b.y) / 2;
  do {
    if (p.y > y !== p.next.y > y && p.next.y !== p.y && x < ((p.next.x - p.x) * (y - p.y)) / (p.next.y - p.y) + p.x)
      in_ = !in_;
    p = p.next;
  } while (p !== a);
  return in_;
}
function snijdtRing(a, b) {
  let p = a;
  do {
    if (p.i !== a.i && p.next.i !== a.i && p.i !== b.i && p.next.i !== b.i && kruist(p, p.next, a, b)) return true;
    p = p.next;
  } while (p !== a);
  return false;
}
const mag = (a, b) =>
  a.next.i !== b.i &&
  a.prev.i !== b.i &&
  !snijdtRing(a, b) &&
  ((lokaal(a, b) && lokaal(b, a) && midden(a, b) && (ged(a.prev, a, b.prev) || ged(a, b.prev, b))) ||
    (zelfde(a, b) && ged(a.prev, a, a.next) > 0 && ged(b.prev, b, b.next) > 0));
function splits(a, b) {
  const c = { i: a.i, x: a.x, y: a.y },
    d = { i: b.i, x: b.x, y: b.y },
    n = a.next,
    p = b.prev;
  a.next = b;
  b.prev = a;
  c.next = n;
  n.prev = c;
  d.next = c;
  c.prev = d;
  p.next = d;
  d.prev = p;
  return d;
}
function schoon(a, e = a) {
  let p = a,
    nog;
  do {
    nog = false;
    if (zelfde(p, p.next) || ged(p.prev, p, p.next) === 0) {
      weg(p);
      p = e = p.prev;
      if (p === p.next) break;
      nog = true;
    } else p = p.next;
  } while (nog || p !== e);
  return e;
}
function oor(e) {
  const a = e.prev,
    b = e,
    c = e.next;
  if (ged(a, b, c) >= 0) return false;
  const x0 = Math.min(a.x, b.x, c.x),
    x1 = Math.max(a.x, b.x, c.x),
    y0 = Math.min(a.y, b.y, c.y),
    y1 = Math.max(a.y, b.y, c.y);
  for (let p = c.next; p !== a; p = p.next)
    if (
      p.x >= x0 &&
      p.x <= x1 &&
      p.y >= y0 &&
      p.y <= y1 &&
      !(p.x === a.x && p.y === a.y) &&
      inDrie(a.x, a.y, b.x, b.y, c.x, c.y, p.x, p.y) &&
      ged(p.prev, p, p.next) >= 0
    )
      return false;
  return true;
}
function knip(e, uit, ronde) {
  if (!e) return;
  let stop = e;
  while (e.prev !== e.next) {
    const p = e.prev,
      n = e.next;
    if (oor(e)) {
      uit.push(p.i, e.i, n.i);
      weg(e);
      e = n.next;
      stop = n.next;
      continue;
    }
    e = n;
    if (e !== stop) continue;
    if (!ronde) knip(schoon(e), uit, 1);
    else if (ronde === 1) {
      let q = (e = schoon(e));
      do {
        const a = q.prev,
          b = q.next.next;
        if (!zelfde(a, b) && kruist(a, q, q.next, b) && lokaal(a, b) && lokaal(b, a)) {
          uit.push(a.i, q.i, b.i);
          weg(q);
          weg(q.next);
          q = e = b;
        }
        q = q.next;
      } while (q !== e);
      knip(schoon(q), uit, 2);
    } else {
      let a = e;
      zoek: do {
        for (let b = a.next.next; b !== a.prev; b = b.next)
          if (a.i !== b.i && mag(a, b)) {
            let c = splits(a, b);
            a = schoon(a, a.next);
            c = schoon(c, c.next);
            knip(a, uit, 0);
            knip(c, uit, 0);
            break zoek;
          }
        a = a.next;
      } while (a !== e);
    }
    break;
  }
}
/** ringen (de eerste is de buitenrand) -> { p: punten achter elkaar, d: nummers per drie, tegen de klok in } */
export function driehoeken(R) {
  const P = [],
    uit = [];
  let e = null;
  const gaten = [];
  R.forEach((r, k) => {
    const om = opp(r) > 0 === (k === 0),
      b = P.length / 2;
    let l = null;
    for (let i = 0; i < r.length; i += 2) P.push(r[i], r[i + 1]);
    const n = r.length / 2;
    for (let i = 0; i < n; i++) {
      const j = b + (om ? i : n - 1 - i);
      l = erbij(j, P[j * 2], P[j * 2 + 1], l);
    }
    if (l && zelfde(l, l.next)) {
      weg(l);
      l = l.next;
    }
    if (!l || n < 3) return;
    if (!k) e = l;
    else {
      let p = l,
        m = l;
      do {
        if (p.x < m.x || (p.x === m.x && p.y < m.y)) m = p;
        p = p.next;
      } while (p !== l);
      gaten.push(m);
    }
  });
  if (!e || e.next === e.prev) return { p: P, d: uit };
  gaten.sort((a, b) => a.x - b.x || a.y - b.y);
  for (const g of gaten) {
    const br = brug(g, e);
    if (br) {
      const c = splits(br, g);
      schoon(c, c.next);
      e = schoon(br, br.next);
    }
  }
  knip(e, uit, 0);
  for (let i = 0; i < uit.length; i += 3) {
    const a = uit[i] * 2,
      b = uit[i + 1] * 2,
      c = uit[i + 2] * 2;
    if ((P[b] - P[a]) * (P[c + 1] - P[a + 1]) - (P[b + 1] - P[a + 1]) * (P[c] - P[a]) < 0) {
      const t = uit[i + 1];
      uit[i + 1] = uit[i + 2];
      uit[i + 2] = t;
    }
  }
  return { p: P, d: uit };
}
function brug(h, e) {
  let p = e,
    qx = -Infinity,
    m = null;
  if (zelfde(h, p)) return p;
  do {
    if (zelfde(h, p.next)) return p.next;
    if (h.y <= p.y && h.y >= p.next.y && p.next.y !== p.y) {
      const x = p.x + ((h.y - p.y) * (p.next.x - p.x)) / (p.next.y - p.y);
      if (x <= h.x && x > qx) {
        qx = x;
        m = p.x < p.next.x ? p : p.next;
        if (x === h.x) return m;
      }
    }
    p = p.next;
  } while (p !== e);
  if (!m) return null;
  const stop = m,
    mx = m.x,
    my = m.y;
  let tm = Infinity;
  p = m;
  do {
    if (
      h.x >= p.x &&
      p.x >= mx &&
      h.x !== p.x &&
      inDrie(h.y < my ? h.x : qx, h.y, mx, my, h.y < my ? qx : h.x, h.y, p.x, p.y)
    ) {
      const t = Math.abs(h.y - p.y) / (h.x - p.x);
      if (
        lokaal(p, h) &&
        (t < tm ||
          (t === tm && (p.x > m.x || (p.x === m.x && ged(m.prev, m, p.prev) < 0 && ged(p.next, m, m.next) < 0))))
      ) {
        m = p;
        tm = t;
      }
    }
    p = p.next;
  } while (p !== stop);
  return m;
}
