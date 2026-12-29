// De dienstregeling van een live stad: uit de vertrektijden rond de stad (bronnen.js, vertrektijden), en anders geschat.
import { VAAK } from './lijn.js';

/** Dagdelen: het uur dat bij de bron gevraagd wordt, en de uren waarin het spel dat uur herhaalt. dag: w = maandag t/m vrijdag, z = weekend */
export const DAGDELEN = [
  { dag: 'w', vraag: 11, van: 9, tot: 19 },
  { dag: 'w', vraag: 8, van: 6, tot: 9 },
  { dag: 'w', vraag: 20, van: 19, tot: 24 },
  { dag: 'z', vraag: 13, van: 8, tot: 24 },
];
/** lijnnummer zonder spaties en voorloopnullen; bij een tram ook zonder de letter T */
export const nummer = (n, tram) => {
  const k = String(n ?? '').replace(/\s/g, '').toUpperCase().replace(/^0+(?=\d)/, ''); // prettier-ignore
  return tram ? k.replace(/^T(RAM)?(?=\d)/, '') : k;
};
/** losse vertrekken [{ deel, id, lijn, tram, naar, t, x, y, n }] naar ritten per lijn: Map van 'tram|1' -> [{ deel, naar, st: [{ t, x, y }] }] */
export function ritten(L) {
  const R = new Map(),
    uit = new Map();
  for (const v of L) {
    const k = v.deel + '|' + v.id;
    let r = R.get(k);
    if (!r) {
      R.set(k, (r = { deel: v.deel, naar: v.naar, st: [] }));
      const l = (v.tram ? 'tram|' : 'bus|') + nummer(v.lijn, v.tram);
      (uit.get(l) || uit.set(l, []).get(l)).push(r);
    }
    r.st.push(v);
  }
  for (const r of R.values()) r.st.sort((a, b) => a.t - b.t);
  return uit;
}
/** welke haltes van patroon H ([{ x, y }]) doet deze rit aan: [[halte, tijd], ...], in volgorde */
function past(r, H) {
  const uit = [];
  let k = 0;
  for (const q of r.st) {
    let b = -1,
      bd = 70;
    for (let i = k; i < H.length; i++) {
      const d = Math.hypot(H[i].x - q.x, H[i].y - q.y);
      if (d < bd) [bd, b] = [d, i];
    }
    if (b < 0) continue;
    uit.push([b, q.t]);
    k = b + 1;
  }
  return uit;
}
/** Verdeelt de ritten van een lijn over zijn patronen [{ H }]: elk patroon krijgt `echt` = [{ deel, m: [[halte, tijd]] }] */
export function verdeelRitten(A, R) {
  for (const a of A) a.echt = [];
  for (const r of R) {
    let b = null,
      bw = 0;
    for (const a of A) {
      const m = past(r, a.H),
        w = m.length * 2 - Math.abs(m.length - a.H.length) * 0.1 + (m.length && a.kop && r.naar && a.kop.toLowerCase().includes(r.naar.toLowerCase().split(/[ ,]/)[0]) ? 1 : 0); // prettier-ignore
      if (m.length > (r.st.length > 1 ? 1 : 0) && w > bw) [bw, b] = [w, { a, m }];
    }
    if (b) b.a.echt.push({ deel: r.deel, naar: r.naar, m: b.m });
  }
}
const midden = L => L.sort((a, b) => a - b)[L.length >> 1];
/** Rijtijden van een patroon uit zijn echte ritten: [[aankomst, vertrek], ...] vanaf de eerste halte. T = de schatting, voor stukken die niet in de bron staan; D = meters per halte */
export function echteTijden(echt, T, D) {
  const n = T.length,
    S = Array.from({ length: n }, () => []),
    uit = [[0, 0]];
  for (const { m } of echt)
    for (let i = 1; i < m.length; i++)
      for (let k = m[i - 1][0] + 1; k <= m[i][0]; k++) {
        const d = D[m[i][0]] - D[m[i - 1][0]] || 1; // een overgeslagen halte ligt er naar afstand tussenin
        S[k].push(((m[i][1] - m[i - 1][1]) * (D[k] - D[k - 1])) / d);
      }
  let som = 0,
    ges = 0;
  for (let k = 1; k < n; k++)
    if (S[k].length) {
      som += midden([...S[k]]);
      ges += T[k][1] - T[k - 1][1];
    }
  const f = ges ? Math.max(0.6, Math.min(1.7, som / ges)) : 1;
  let t = 0;
  for (let k = 1; k < n; k++) {
    t += Math.max((D[k] - D[k - 1]) / 15 + 4, S[k].length ? midden(S[k]) : (T[k][1] - T[k - 1][1]) * f);
    uit.push([Math.round(t), Math.round(t)]);
  }
  return uit;
}
/** Begintijden (seconden na middernacht) van een patroon met echte ritten: elk gevraagd uur wordt herhaald in zijn dagdeel. Geeft { w, z } */
export function vertrekken(echt, T) {
  const uit = { w: [], z: [] };
  DAGDELEN.forEach((dd, i) => {
    const M = new Set();
    for (const { deel, m } of echt)
      if (deel === i) M.add(Math.round((((m[0][1] - T[m[0][0]][1]) % 3600) + 3600) / 60) % 60);
    for (let u = dd.van; u < dd.tot; u++) for (const q of M) uit[dd.dag].push(u * 3600 + q * 60);
  });
  for (const k in uit) uit[k].sort((a, b) => a - b);
  return uit;
}
/** Geschatte begintijden: om de `min` minuten, 's avonds en in het weekend half zo vaak; een nachtbus alleen na middernacht */
export function geschat(soort, min, begin = 0) {
  const uit = { w: [], z: [] };
  min = Math.max(4, Math.min(120, min || VAAK[soort] || 20));
  const zet = (k, van, tot, m) => { for (let t = van * 60 + (begin % m); t < tot * 60; t += m) uit[k].push(Math.round(t * 60)); }; // prettier-ignore
  if (soort === 'nacht') {
    for (const k of ['w', 'z']) zet(k, 0, 5, min);
    return uit;
  }
  const rustig = Math.min(60, min * 2);
  zet('w', 6, 19, min);
  zet('w', 19, 24, Math.max(min, rustig));
  zet('z', 8, 24, Math.max(min, rustig));
  return uit;
}
