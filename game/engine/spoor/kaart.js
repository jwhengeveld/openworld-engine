// De spoorkaart: stations, het net ertussen en de treinen van een gewone werkdag. Alleen rekenen, geen beeld; werkt ook in een los script.
// Het bestand (data/spoor.json) maakt tools/spoorkaart.py. Coördinaten zijn Rijksdriehoek in meters: x naar het oosten, y naar het noorden.

/** punten uit het bestand: halve meters, elk ten opzichte van het vorige */
export const punten = d => {
  const uit = new Float64Array(d.length);
  let x = 0,
    y = 0;
  for (let i = 0; i < d.length; i += 2) {
    uit[i] = (x += d[i]) / 2;
    uit[i + 1] = (y += d[i + 1]) / 2;
  }
  return uit;
};
const gewoon = s =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9]/g, '');
/** 'S81' is een sprinter, 'IC25' een intercity */
const soortVan = lijn => (/^(IC|Intercity|EC|EUR|NJ|Nightjet|ES|RE)/i.test(lijn) ? 'intercity' : 'sprinter');

export class Spoorkaart {
  constructor(j) {
    this.bron = j.bron;
    this.stations = j.stations.map((s, i) => ({ i, c: s.c, n: s.n, x: s.x, y: s.y, t: s.t, ruw: s }));
    this.lijnen = j.lijnen;
    this.via = j.via;
    this.buur = this.stations.map(() => []);
    this.paar = new Map();
    j.lijnen.forEach((l, k) => {
      /* gemiddelde snelheid van dit stuk, voor de reistijd */ let t = 0;
      l.v.forEach(([s, v], i) => (t += (((l.v[i + 1]?.[0] ?? l.l) - s) / v) * 3.6));
      l.t = t;
      this.buur[l.a].push({ naar: l.b, k, om: false, t });
      this.buur[l.b].push({ naar: l.a, k, om: true, t });
      this.paar.set(l.a + ',' + l.b, { k, om: false }).set(l.b + ',' + l.a, { k, om: true });
    });
    this.diensten = j.dienst.map(([lijn, h, t, van], k) => {
      let nu = 0;
      return { k, lijn, soort: soortVan(lijn), h, t, van: van.map(d => (nu += d)) };
    });
    this.langs = this.stations.map(() => []);
    for (const d of this.diensten) d.h.forEach((s, i) => this.langs[s].push([d, i]));
  }
  get km() {
    return this.lijnen.reduce((a, l) => a + l.l, 0) / 1000;
  }
  /** punten van een lijnstuk, in de gevraagde richting */
  lijn(k, om) {
    const l = this.lijnen[k],
      p = (l.pt ||= punten(l.p));
    if (!om) return p;
    const u = new Float64Array(p.length);
    for (let i = 0; i < p.length; i += 2) {
      u[i] = p[p.length - 2 - i];
      u[i + 1] = p[p.length - 1 - i];
    }
    return u;
  }
  /** geen station maar een plek onderweg waar de trein omdraait (Blauwkapel, op weg naar Utrecht Maliebaan): zonder perron en geen bestemming */
  keerpunt(i) {
    return !!this.stations[i].ruw.k;
  }
  /** perrons ({ spoor, vlak, p }) en sporen (rijen punten) op het station zelf */
  emplacement(i) {
    const s = this.stations[i];
    s.perrons ||= s.ruw.p.map(([spoor, vlak, p]) => ({ spoor, vlak: !!vlak, p: punten(p) }));
    s.sporen ||= s.ruw.s.map(punten);
    return s;
  }
  /** het dichtstbijzijnde station binnen `max` meter, met de afstand in d */
  bij(x, y, max = Infinity) {
    let b = null,
      d = max;
    for (const s of this.stations) {
      if (s.ruw.k) continue;
      const q = Math.hypot(s.x - x, s.y - y);
      if (q < d) {
        d = q;
        b = s;
      }
    }
    return b && { s: b, d };
  }
  /** alle stations binnen `max` meter, dichtbij eerst */
  rond(x, y, max) {
    return this.stations
      .filter(s => !s.ruw.k)
      .map(s => ({ s, d: Math.hypot(s.x - x, s.y - y) }))
      .filter(q => q.d < max)
      .sort((a, b) => a.d - b.d);
  }
  vind(naam) {
    const z = gewoon(naam);
    return (
      this.stations.find(s => s.c === naam || gewoon(s.n) === z) ||
      this.stations.filter(s => gewoon(s.n).startsWith(z)).sort((a, b) => b.t - a.t)[0] ||
      null
    );
  }
  /** snelste weg over het net: { via: stationsnummers, stukken: [{ k, om }], m, s } of null */
  route(a, b) {
    if (a === b) return null;
    const best = new Map([[a, 0]]),
      uit = new Map(),
      klaar = new Set();
    for (;;) {
      let n = -1,
        t = Infinity;
      for (const [i, q] of best)
        if (q < t && !klaar.has(i)) {
          t = q;
          n = i;
        }
      if (n < 0) return null;
      if (n === b) break;
      klaar.add(n);
      for (const e of this.buur[n]) {
        const q = t + e.t;
        if (q < (best.get(e.naar) ?? Infinity)) {
          best.set(e.naar, q);
          uit.set(e.naar, { van: n, k: e.k, om: e.om });
        }
      }
    }
    const via = [b],
      stukken = [];
    for (let n = b; n !== a;) {
      const u = uit.get(n);
      stukken.unshift({ k: u.k, om: u.om });
      via.unshift((n = u.van));
    }
    return this.maat(via, stukken);
  }
  maat(via, stukken) {
    return {
      via,
      stukken,
      m: stukken.reduce((q, e) => q + this.lijnen[e.k].l, 0),
      s: stukken.reduce((q, e) => q + this.lijnen[e.k].t, 0),
    };
  }
  /** de weg die een trein rijdt langs deze haltes, met de stations die hij voorbijrijdt erbij; valt terug op de snelste weg */
  overHaltes(H) {
    const via = [H[0]],
      stukken = [];
    for (let i = 1; i < H.length; i++) {
      const a = H[i - 1],
        b = H[i];
      if (a === b) continue;
      const v = this.via[a + ',' + b],
        rij = [a, ...(v || []), b],
        E = rij.slice(1).map((n, q) => this.paar.get(rij[q] + ',' + n));
      if (E.every(Boolean)) {
        stukken.push(...E);
        via.push(...rij.slice(1));
      } else {
        const r = this.route(a, b);
        if (!r) return null;
        stukken.push(...r.stukken);
        via.push(...r.via.slice(1));
      }
    }
    return stukken.length ? this.maat(via, stukken) : null;
  }
  /** waar je zonder overstap heen kunt: Map van stationsnummer naar { d: dienst, i, j, min, keer } (de snelste; keer = treinen per dag); soort: alleen stoptreinen of alleen intercity's */
  rechtstreeks(a, soort) {
    const uit = new Map();
    for (const [d, i] of this.langs[a]) {
      if (soort && d.soort !== soort) continue;
      for (let j = i + 1; j < d.h.length; j++) {
        const b = d.h[j];
        if (b === a) break;
        const min = d.t[2 * j - 1] - d.t[2 * i],
          o = uit.get(b);
        if (!o) uit.set(b, { d, i, j, min, keer: d.van.length });
        else {
          o.keer += d.van.length;
          /* een trein die maar één keer per dag gaat wint niet van de gewone */ const wint =
            d.van.length >= 6 === o.d.van.length >= 6 ? min < o.min : d.van.length >= 6;
          if (wint) Object.assign(o, { d, i, j, min });
        }
      }
    }
    return uit;
  }
  /** de trein van a naar b waar je na minuut `m` het vroegst mee aankomt: { d, i, j, min, wacht } of null */
  trein(a, b, soort, m) {
    let uit = null;
    for (const [d, i] of this.langs[a]) {
      const j = d.h.indexOf(b, i + 1);
      if (j < 0 || (soort && d.soort !== soort) || d.h.slice(i + 1, j).includes(a)) continue;
      const min = d.t[2 * j - 1] - d.t[2 * i];
      if (min <= 0) continue;
      const wacht = Math.min(...d.van.map(v => (((v + d.t[2 * i] - m) % 1440) + 1440) % 1440));
      if (!uit || wacht + min < uit.wacht + uit.min) uit = { d, i, j, min, wacht };
    }
    return uit;
  }
  /** de eerstvolgende vertrekken vanaf minuut `m` van de dag: { m, d, i, naar, via } */
  vertrekken(a, m, n = 6) {
    const L = [];
    for (const [d, i] of this.langs[a]) {
      if (i === d.h.length - 1) continue;
      for (const v of d.van) {
        const t = v + d.t[2 * i],
          w = (((t - m) % 1440) + 1440) % 1440;
        if (w < 180) L.push({ m: t % 1440, w, d, i, naar: d.h.at(-1), via: d.h.slice(i + 1, -1) });
      }
    }
    return L.sort((p, q) => p.w - q.w).slice(0, n);
  }
  /** een reis met zo weinig mogelijk overstappen: [{ d, i, j, min }] of null */
  reis(a, b) {
    let laag = [[a, []]];
    const gezien = new Set([a]);
    for (let k = 0; k < 4 && laag.length; k++) {
      let best = null;
      const volg = new Map();
      for (const [n, weg] of laag) {
        const R = this.rechtstreeks(n);
        const min = weg.reduce((q, r) => q + r.min + 6, 0);
        for (const [z, r] of R) {
          const t = min + r.min;
          if (z === b) {
            if (!best || t < best.t) best = { t, weg: [...weg, r] };
          } else if (!gezien.has(z) && (!volg.has(z) || t < volg.get(z)[0])) volg.set(z, [t, [...weg, r]]);
        }
      }
      if (best) return best.weg;
      laag = [];
      for (const [z, [, weg]] of volg) {
        gezien.add(z);
        laag.push([z, weg]);
      }
    }
    return null;
  }
}
let wacht = null;
/** haalt het vaste bestand één keer op */
export const laadSpoorkaart = () =>
  (wacht ||= fetch(new URL('../../data/spoor.json', import.meta.url))
    .then(r => {
      if (!r.ok) throw new Error('spoorkaart ' + r.status);
      return r.json();
    })
    .then(j => new Spoorkaart(j))
    .catch(e => {
      wacht = null;
      throw e;
    }));
