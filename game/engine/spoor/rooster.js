// Welke trein van het vertrekbord rijdt op welk spoor? Zo komt er in de stad een trein aan op de tijd die op het bord staat, en rijdt hij de goede kant op.
// Zonder beeld, dus los te proeven. Coördinaten: x naar het oosten en y naar het noorden, in meters op de landkaart.
import { stelVoor } from './soorten.js';

/** de richting (eenheidsvector) waarin een trein het station uit rijdt, gemeten na een paar honderd meter */
export function uitrichting(kaart, stuk) {
  const p = kaart.lijn(stuk.k, stuk.om);
  let i = 2;
  while (i < p.length - 2 && Math.hypot(p[i] - p[0], p[i + 1] - p[1]) < 400) i += 2;
  const dx = p[i] - p[0],
    dy = p[i + 1] - p[1],
    l = Math.hypot(dx, dy) || 1;
  return [dx / l, dy / l];
}
/** alle treinen langs station i op een dag: { m: minuut waarop hij vertrekt of voorbijkomt, d: dienst, h: richting, door: stopt niet } */
export function treinenLangs(kaart, i) {
  const uit = [],
    weg = new Map(),
    langs = (a, b) => {
      /* gaat een trein van a naar b zonder te stoppen door dit station? */ const s = a + ',' + b;
      if (weg.has(s)) return weg.get(s);
      const r = kaart.overHaltes([a, b]),
        j = r ? r.via.indexOf(i, 1) : -1;
      let q = null;
      if (j > 0 && j < r.via.length - 1) {
        const T = r.stukken.map(e => kaart.lijnen[e.k].t);
        q = { deel: T.slice(0, j).reduce((x, t) => x + t, 0) / r.s, h: uitrichting(kaart, r.stukken[j]) };
      }
      weg.set(s, q);
      return q;
    };
  for (const [d, j] of kaart.langs[i]) {
    if (j === d.h.length - 1) continue;
    const r = kaart.overHaltes([i, d.h[j + 1]]);
    if (!r) continue;
    const h = uitrichting(kaart, r.stukken[0]);
    for (const v of d.van) uit.push({ m: (v + d.t[2 * j]) % 1440, d, h, door: false });
  }
  for (const d of kaart.diensten) {
    if (d.h.includes(i)) continue;
    for (let j = 1; j < d.h.length; j++) {
      const q = langs(d.h[j - 1], d.h[j]);
      if (!q) continue;
      const a = d.t[2 * j - 2],
        m = a + (d.t[2 * j - 1] - a) * q.deel;
      for (const v of d.van) uit.push({ m: (v + m) % 1440, d, h: q.h, door: true });
      break;
    }
  }
  return uit.sort((p, q) => p.m - q.m);
}
/** welk type trein rijdt deze dienst, en hoe lang is hij? */
export const stelVan = (kaart, d) =>
  (d.stel ||= stelVoor(d.soort, d.lijn, d.h.map(i => kaart.stations[i].n), d.van.length)); // prettier-ignore
/** stations: [{ i }]; sporen: `treinen` uit world.json ({ r: x, y, hoogte…, p: perrons [naam, van, tot, …] }); rd: het midden van de stad.
 *  Geeft een Map van spoornummer naar zijn treinen (ov/trein.js: zetRooster), of null als er niets rijdt */
export function roosterVan(kaart, stations, sporen, rd) {
  const uit = new Map(),
    van = new Map(); /* spoor → station: ligt een spoor langs twee stations, dan telt het eerste */
  for (const S of stations) {
    const st = kaart.stations[S.i],
      hier = [];
    sporen.forEach((t, ti) => {
      if (van.has(ti)) return;
      /* waar komt dit spoor het dichtst bij het station, en welke kant op? */ let s = 0,
        b = null,
        d = 140;
      const P = [];
      for (let i = 0; i < t.r.length; i += 3) {
        if (i) s += Math.hypot(t.r[i] - t.r[i - 3], t.r[i + 1] - t.r[i - 2]);
        P.push(s);
        const e = Math.hypot(t.r[i] + rd[0] - st.x, t.r[i + 1] + rd[1] - st.y);
        if (e < d) {
          d = e;
          b = i;
        }
      }
      const j = (t.p || []).findIndex(p => p[0] === st.n);
      if (j >= 0) {
        const m = (t.p[j][1] + t.p[j][2]) / 2;
        b =
          3 *
          Math.max(
            0,
            P.findIndex(s => s >= m)
          );
      }
      if (b == null) return;
      const a = Math.max(0, b - 30),
        e = Math.min(t.r.length - 3, b + 30),
        dx = t.r[e] - t.r[a],
        dy = t.r[e + 1] - t.r[a + 1],
        l = Math.hypot(dx, dy) || 1;
      hier.push({ ti, j, s: P[b / 3], h: [dx / l, dy / l] });
      van.set(ti, S.i);
    });
    for (const { ti } of hier) uit.set(ti, []);
    for (const q of treinenLangs(kaart, S.i)) {
      let K = hier.filter(o => (q.door || o.j >= 0) && o.h[0] * q.h[0] + o.h[1] * q.h[1] > 0.2);
      /* wie niet stopt neemt het liefst een spoor zonder perron */ if (q.door && K.some(o => o.j < 0)) K = K.filter(o => o.j < 0); // prettier-ignore
      if (!K.length) continue;
      const o = K[[...q.d.lijn].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % K.length];
      uit.get(o.ti).push({ m: q.m, ic: q.d.soort === 'intercity', stel: stelVan(kaart, q.d), naar: kaart.stations[q.d.h.at(-1)].n, door: q.door, j: Math.max(0, o.j), s: o.s }); // prettier-ignore
    }
  }
  return [...uit.values()].some(L => L.length) ? uit : null;
}
