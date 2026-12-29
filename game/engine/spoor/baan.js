// Van een route over de spoorkaart naar een vloeiende spoorlijn: op elke afstand s een plek, richting, bocht, hoogte en snelheid.
// Alleen rekenen, geen beeld. x en y zijn Rijksdriehoek; h is de richting in radialen, tegen de klok in vanaf het oosten.

const STAP = 10,
  /** zo hoog ligt het spoor gewoon boven het land, en op een lang viaduct of een rivierbrug */
  LAAG = 0.9,
  VIADUCT = 6.4,
  RIVIER = 8.6,
  HELLING = 0.012,
  /** zo diep ligt het spoor in een tunnel, en hoe steil het daarheen gaat (echte treintunnels: 2,5%) */
  DIEP = -7.6,
  STEIL = 0.026;
const trap = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** voortschrijdend gemiddelde over n stappen aan weerszijden; de einden blijven liggen */
function vlak(A, n, keer = 3) {
  const N = A.length;
  for (let q = 0; q < keer; q++) {
    const S = new Float64Array(N + 1);
    for (let i = 0; i < N; i++) S[i + 1] = S[i] + A[i];
    for (let i = 1; i < N - 1; i++) {
      const k = Math.min(n, i, N - 1 - i);
      A[i] = (S[i + k + 1] - S[i - k]) / (2 * k + 1);
    }
  }
  return A;
}

export class Baan {
  /** kaart: Spoorkaart; weg: { via, stukken }; haltes: Set van stationsnummers waar de trein stopt */
  constructor(kaart, weg, haltes = new Set([weg.via[0], weg.via.at(-1)])) {
    // ---- punten om de tien meter; `bron` is de afstand op de kaart, om alles wat aan het spoor ligt terug te vinden
    const X = [],
      Y = [],
      naad = [],
      soort = [];
    this.keer = [];
    const V = [],
      K = [],
      O = [],
      Nb = [],
      Dz = [],
      stations = [];
    let bron0 = 0;
    weg.stukken.forEach((e, q) => {
      const l = kaart.lijnen[e.k],
        p = kaart.lijn(e.k, e.om);
      naad.push(X.length);
      stations.push({ i: weg.via[q], n: X.length });
      let over = 0,
        s = 0;
      X.push(p[0]);
      Y.push(p[1]);
      for (let i = 2; i < p.length; i += 2) {
        const dx = p[i] - p[i - 2],
          dy = p[i + 1] - p[i - 1],
          L = Math.hypot(dx, dy);
        for (let d = STAP - over; d <= L; d += STAP) {
          X.push(p[i - 2] + (dx * d) / L);
          Y.push(p[i - 1] + (dy * d) / L);
          s += STAP;
        }
        over = (over + L) % STAP;
      }
      const n0 = naad[q],
        nn = X.length - n0,
        op = v => n0 + Math.min(nn - 1, Math.max(0, (e.om ? l.l - v : v) / l.l) * (nn - 1));
      l.v.forEach(([a, v], i) => {
        const b = l.v[i + 1]?.[0] ?? l.l;
        V.push([Math.min(op(a), op(b)), Math.max(op(a), op(b)), v / 3.6]);
      });
      for (const [a, b, t] of l.k || []) K.push([Math.min(op(a), op(b)), Math.max(op(a), op(b)), t]);
      for (const a of l.o || []) O.push(op(a));
      l.n.forEach(([a, li, re], i) => {
        const b = l.n[i + 1]?.[0] ?? l.l;
        Nb.push([Math.min(op(a), op(b)), Math.max(op(a), op(b)), e.om ? re : li, e.om ? li : re]);
      });
      if (l.d) Dz.push([n0, X.length - 1]);
      bron0 += l.l;
    });
    this.bron = bron0;
    stations.push({ i: weg.via.at(-1), n: X.length - 1 });
    // ---- op een station springt de kaart soms naar een ander spoor: dat verschil uitsmeren over een paar honderd meter
    const stuk = [0];
    for (let q = 1; q < naad.length; q++) {
      const n = naad[q],
        hv = Math.atan2(Y[n - 1] - Y[Math.max(naad[q - 1], n - 9)], X[n - 1] - X[Math.max(naad[q - 1], n - 9)]),
        m = Math.min(X.length - 1, n + 8),
        hn = Math.atan2(Y[m] - Y[n], X[m] - X[n]);
      if (Math.cos(hn - hv) < -0.3) {
        stuk.push(n); // kopstation: de trein rijdt terug zoals hij kwam
        continue;
      }
      const dx = X[n] - X[n - 1],
        dy = Y[n] - Y[n - 1],
        R = 28,
        eind = naad[q + 1] ?? X.length;
      for (let i = 0; i < R; i++) {
        const w = 0.5 * (1 - trap(i / R));
        if (n - 1 - i > naad[q - 1]) {
          X[n - 1 - i] += dx * w;
          Y[n - 1 - i] += dy * w;
        }
        if (n + i < eind - 1) {
          X[n + i] -= dx * w;
          Y[n + i] -= dy * w;
        }
      }
    }
    stuk.push(X.length);
    // ---- hoeken eruit, en opnieuw meten hoe lang het is
    this.x = new Float64Array(X.length);
    this.y = new Float64Array(X.length);
    this.s = new Float64Array(X.length);
    for (let q = 0; q < stuk.length - 1; q++) {
      const a = stuk[q],
        b = stuk[q + 1];
      this.x.set(vlak(Float64Array.from(X.slice(a, b)), 5), a);
      this.y.set(vlak(Float64Array.from(Y.slice(a, b)), 5), a);
    }
    for (let i = 1; i < X.length; i++)
      this.s[i] =
        this.s[i - 1] +
        (stuk.includes(i) ? 0.001 : Math.max(0.001, Math.hypot(this.x[i] - this.x[i - 1], this.y[i] - this.y[i - 1])));
    this.L = this.s.at(-1);
    const naarS = n => {
      const i = Math.min(X.length - 2, Math.max(0, Math.floor(n)));
      return this.s[i] + (this.s[i + 1] - this.s[i]) * (n - i);
    };
    this.keer = stuk.slice(1, -1).map(naarS);
    this.stukken = stuk;
    this.stations = stations.map((q, k) => ({
      i: q.i,
      naam: kaart.stations[q.i].n,
      s: naarS(q.n),
      stop: haltes.has(q.i) || !k || k === stations.length - 1,
    }));
    this.bruggen = [];
    for (const [a, b, t] of K.sort((p, q) => p[0] - q[0])) {
      const q = { a: naarS(a), b: naarS(b), tunnel: t === 2 },
        v = this.bruggen.at(-1);
      if (v && v.tunnel === q.tunnel && q.a - v.b < 25) v.b = Math.max(v.b, q.b);
      else this.bruggen.push(q);
    }
    this.overwegen = O.map(naarS).sort((a, b) => a - b);
    this.naast = Nb.map(([a, b, l, r]) => ({ a: naarS(a), b: naarS(b), l, r }));
    /** stukken zonder bovenleiding: daar rijden dieseltreinen */ this.kaal = Dz.map(([a, b]) => ({
      a: naarS(a),
      b: naarS(b),
    }));
    // ---- hoogte: op lange bruggen omhoog, bij een overweg laag, nooit steiler dan een trein aankan
    const H = new Float64Array(X.length).fill(LAAG);
    for (const q of this.bruggen) {
      const l = q.b - q.a;
      if (q.tunnel || l < 60) continue;
      for (let i = this.nr(q.a - 5); i < H.length && this.s[i] < q.b + 5; i++)
        H[i] = Math.max(H[i], l > 280 ? RIVIER : VIADUCT);
    }
    for (let i = 1; i < H.length; i++) H[i] = Math.max(H[i], H[i - 1] - HELLING * (this.s[i] - this.s[i - 1]));
    for (let i = H.length - 2; i >= 0; i--) H[i] = Math.max(H[i], H[i + 1] - HELLING * (this.s[i + 1] - this.s[i]));
    const dichtbij = new Float64Array(X.length).fill(1e9);
    for (const o of this.overwegen) dichtbij[this.nr(o)] = 0;
    for (let i = 1; i < H.length; i++) dichtbij[i] = Math.min(dichtbij[i], dichtbij[i - 1] + this.s[i] - this.s[i - 1]);
    for (let i = H.length - 2; i >= 0; i--)
      dichtbij[i] = Math.min(dichtbij[i], dichtbij[i + 1] + this.s[i + 1] - this.s[i]);
    for (let i = 0; i < H.length; i++) H[i] = Math.min(H[i], LAAG + HELLING * Math.max(0, dichtbij[i] - 30));
    // ---- een lange tunnel gaat onder de grond door. De helling begint pas na het laatste station, de laatste overweg of brug ervoor; is het spoor bij de mond nog niet diep genoeg, dan begint het dak later
    const laagst = new Float64Array(X.length).fill(1e9),
      aanloop = z => (z - DIEP) / STEIL + 110,
      vast = [
        ...this.stations.map(o => [o.s - 130, o.s + 130, 0, o.s]),
        ...this.overwegen.map(o => [o - 40, o + 40, 0]),
        ...this.bruggen.filter(o => !o.tunnel && o.b - o.a >= 60).map(o => [o.a, o.b, H[this.nr((o.a + o.b) / 2)]]),
      ];
    for (const q of this.bruggen) {
      if (!q.tunnel || q.b - q.a < 250) continue;
      let { a, b } = q;
      const M = (a + b) / 2;
      for (const [v, t, z, st] of vast) {
        if (st > q.a - 60 && st < q.b + 60) continue;
        if ((v + t) / 2 < M) a = Math.max(a, t + aanloop(z || LAAG));
        else b = Math.min(b, v - aanloop(z || LAAG));
      }
      if (b - a < 200 || vast.some(([, , , st]) => st > q.a - 60 && st < q.b + 60 && (st < a - 60 || st > b + 60)))
        continue;
      Object.assign(q, { a, b, diep: true });
      for (let i = 0; i < H.length; i++) laagst[i] = Math.min(laagst[i], DIEP + STEIL * Math.max(0, a - 25 - this.s[i], this.s[i] - b - 25)); // prettier-ignore
    }
    for (let i = 0; i < H.length; i++) H[i] = Math.min(H[i], laagst[i]);
    this.h = vlak(H, 6, 2);
    /** waar het spoor onder het maaiveld ligt en er geen dak boven zit: { a, b }, een open bak met wanden */
    this.bakken = [];
    for (let i = 0; i < H.length; i++) {
      if (this.h[i] >= 0.5) continue;
      let j = i;
      while (j + 1 < H.length && this.h[j + 1] < 0.5) j++;
      let van = Math.floor(this.s[i] / 20) * 20;
      const tot = Math.ceil(this.s[j] / 20) * 20;
      for (const q of this.bruggen.filter(q => q.diep && q.b > van && q.a < tot)) {
        if (q.a > van) this.bakken.push({ a: van, b: q.a });
        van = Math.max(van, q.b);
      }
      if (tot > van) this.bakken.push({ a: van, b: tot });
      i = j;
    }
    this.bruggen = this.bruggen.filter(q => q.diep || !q.tunnel || !this.bak((q.a + q.b) / 2));
    // ---- toegestane snelheid: het bord langs de lijn, en in krappe bogen minder
    this.v = new Float64Array(X.length).fill(80 / 3.6);
    for (const [a, b, v] of V) for (let i = Math.ceil(a); i <= b && i < X.length; i++) this.v[i] = v;
    for (let i = 0; i < X.length; i++) {
      const k = Math.abs(this.bocht(this.s[i]));
      if (k > 1e-4) this.v[i] = Math.min(this.v[i], Math.max(40 / 3.6, Math.sqrt(1.05 / k)));
    }
    this.borden = [];
    let nu = 0;
    for (let i = 0; i < X.length; i += 5) {
      const v = Math.round((Math.min(...this.v.subarray(i, i + 30)) * 3.6) / 10) * 10;
      if (v !== nu && (!this.borden.length || this.s[i] - this.borden.at(-1).s > 250 || v < nu)) {
        this.borden.push({ s: this.s[i], v });
        nu = v;
      }
    }
  }
  /** nummer van het punt vlak voor s */
  nr(s) {
    const S = this.s;
    if (s <= 0) return 0;
    if (s >= this.L) return S.length - 2;
    let a = 0,
      b = S.length - 1;
    const g = Math.floor((s / this.L) * b);
    if (S[g] <= s) a = g;
    else b = g;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (S[m] <= s) a = m;
      else b = m;
    }
    return a;
  }
  /** plek op s: { x, y, z: hoogte, h: richting }; voor en na de lijn loopt het rechtdoor */
  op(s, uit = {}) {
    const i = this.nr(s),
      j = i + 1,
      u = (s - this.s[i]) / (this.s[j] - this.s[i]),
      { x, y, h } = this;
    // een kromme door de vier punten eromheen, zodat ook de richting vloeiend loopt
    const heel = u >= 0 && u <= 1,
      a = heel && this.zelfde(i - 1, j) ? i - 1 : i,
      b = heel && this.zelfde(i, j + 1) ? j + 1 : j,
      t = u * u,
      f = (P, d) => {
        const m0 = (P[j] - P[a]) / (j - a),
          m1 = (P[b] - P[i]) / (b - i);
        return d
          ? 6 * (t - u) * P[i] + (3 * t - 4 * u + 1) * m0 + 6 * (u - t) * P[j] + (3 * t - 2 * u) * m1
          : (2 * t * u - 3 * t + 1) * P[i] + (t * u - 2 * t + u) * m0 + (3 * t - 2 * t * u) * P[j] + (t * u - t) * m1;
      };
    if (heel) {
      uit.x = f(x, 0);
      uit.y = f(y, 0);
      uit.h = Math.atan2(f(y, 1), f(x, 1));
      uit.z = h[i] + (h[j] - h[i]) * u;
    } else {
      uit.x = x[i] + (x[j] - x[i]) * u;
      uit.y = y[i] + (y[j] - y[i]) * u;
      uit.h = Math.atan2(y[j] - y[i], x[j] - x[i]);
      uit.z = u < 0 ? h[i] : h[j];
    }
    return uit;
  }
  /** liggen de punten a en b in hetzelfde stuk zonder keren? */
  zelfde(a, b) {
    if (a < 0 || b >= this.s.length) return false;
    for (const k of this.stukken) if (a < k && k <= b) return false;
    return true;
  }
  /** kromming in 1/m, positief naar links */
  bocht(s) {
    const i = this.nr(s),
      a = Math.max(0, i - 3),
      b = Math.min(this.s.length - 1, i + 4),
      m = (a + b) >> 1;
    if (!this.zelfde(a, b) || m === a || m === b) return 0;
    const h0 = Math.atan2(this.y[m] - this.y[a], this.x[m] - this.x[a]),
      h1 = Math.atan2(this.y[b] - this.y[m], this.x[b] - this.x[m]);
    return Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)) / ((this.s[b] - this.s[a]) / 2);
  }
  helling(s) {
    const i = this.nr(s);
    return (this.h[i + 1] - this.h[i]) / (this.s[i + 1] - this.s[i] || 1);
  }
  mag(s) {
    return this.v[this.nr(s)];
  }
  /** hoeveel sporen er links en rechts naast liggen */
  sporen(s) {
    for (const q of this.naast) if (s >= q.a && s < q.b) return q;
    return { l: 0, r: 0 };
  }
  /** de open bak waar het spoor op s in ligt, of null */
  bak(s) {
    return this.bakken.find(q => s >= q.a && s <= q.b) || null;
  }
  brug(s) {
    return this.bruggen.find(q => s >= q.a && s <= q.b) || null;
  }
}
