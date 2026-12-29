// De officiële lijst met straten van een woonplaats (BAG, via de Locatieserver van PDOK): bepaalt welk gebied gemaakt wordt, vult straten aan die op de kaart ontbreken en controleert achteraf of alles er staat.
import { tekst, rij } from './bronnen.js';
import { HARD } from './inrichting.js';
const LS = 'https://api.pdok.nl/bzk/locatieserver/search/v3_1/',
  T = 250,
  vak = (x, y) => Math.floor(x / T) + '_' + Math.floor(y / T);
/** de BAG kort titels af, OpenStreetMap schrijft ze uit */
const VOL = { dr: 'doctor', drs: 'doctorandus', mr: 'meester', ds: 'dominee', burg: 'burgemeester', prof: 'professor', ir: 'ingenieur', ing: 'ingenieur', st: 'sint', pres: 'president', past: 'pastoor', kard: 'kardinaal', kon: 'koningin', pr: 'prins', gen: 'generaal', jhr: 'jonkheer', dir: 'directeur', min: 'minister', weth: 'wethouder', dokter: 'doctor', oz: 'oostzijde', wz: 'westzijde', nz: 'noordzijde', zz: 'zuidzijde' }; // prettier-ignore
/** een straatnaam zonder hoofdletters, accenten, leestekens, spaties en afkortingen, om te vergelijken */
export const kaal = n =>
  String(n)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[a-z]+/g, w => VOL[w] || w)
    .replace(/[^a-z0-9]/g, '');
/** alle straten van de woonplaats op deze plek: { plaats, L: [{ n, g: [lijnen in meters rond rd] }] }, of null */
export async function straatlijst(rd, la, lo) {
  const w = JSON.parse(
    await tekst(`${LS}reverse?lat=${la}&lon=${lo}&rows=1&type=woonplaats&fl=identificatie,woonplaatsnaam&distance=1500`)
  ).response.docs[0];
  if (!/^\d{4}$/.test(w?.identificatie || '')) return null;
  const blad = async s =>
      JSON.parse(
        await tekst(
          `${LS}free?q=*:*&fq=type:weg&fq=woonplaatscode:${w.identificatie}&rows=100&start=${s}&sort=id%20asc&fl=straatnaam,geometrie_rd,centroide_rd`
        )
      ).response,
    een = await blad(0),
    D = [...een.docs],
    P = [];
  for (let s = 100; s < Math.min(een.numFound, 6000); s += 100) P.push(s);
  for (const b of await rij(P, 6, blad)) D.push(...b.docs);
  const L = D.map(d => ({ n: String(d.straatnaam || '').replace(/[<>]/g, ''), g: lijnen(d.geometrie_rd || d.centroide_rd, rd) })); // prettier-ignore
  return { plaats: w.woonplaatsnaam, L: L.filter(q => q.n && q.g.length) };
}
const lijnen = (t, rd) =>
  (String(t || '').match(/\([\d., -]+\)/g) || []).map(r =>
    r
      .slice(1, -1)
      .split(',')
      .flatMap(p =>
        p
          .trim()
          .split(/\s+/)
          .map((v, i) => +v - rd[i])
      )
  );
/** f(x, y) om de `stap` meter langs een lijn */
const langs = (p, stap, f) => {
  if (p.length < 4) return f(p[0], p[1]);
  for (let i = 0; i + 3 < p.length; i += 2) {
    const dx = p[i + 2] - p[i],
      dy = p[i + 3] - p[i + 1],
      n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / stap));
    for (let k = i ? 1 : 0; k <= n; k++) f(p[i] + (dx * k) / n, p[i + 1] + (dy * k) / n);
  }
};
const los = k => k.split('_').map(Number),
  buren = (k, d = 1) => {
    const [x, y] = los(k),
      L = [];
    for (let i = -d; i <= d; i++) for (let j = -d; j <= d; j++) if (i || j) L.push(x + i + '_' + (y + j));
    return L;
  };
/** De vakken van 250 m die gemaakt worden: de hele plaats als dat past, anders de bebouwde kom, en van een grote stad de `max` vakken rond het beginpunt.
 *  Geeft { T: [[ix, iy]], hoe: 'heel' | 'kom' | 'deel' } */
export function gebied(L, max) {
  const S = new Map();
  for (const s of L)
    for (const p of s.g)
      langs(p, 40, (x, y) => {
        const k = vak(x, y);
        (S.get(k) || S.set(k, new Set()).get(k)).add(s.n);
      });
  if (!S.size) return null;
  const ver = k => {
      const [x, y] = los(k);
      return Math.hypot(x + 0.5, y + 0.5);
    },
    /* gaten dichten en rafels gladtrekken: een park of een plas midden in de plaats hoort erbij */ dicht = V => {
      const U = new Set(V);
      for (let n = 0; n < 3; n++)
        for (const k of new Set([...U].flatMap(k => buren(k))))
          if (!U.has(k) && buren(k).filter(b => U.has(b)).length >= 5) U.add(k);
      const X = [...U].map(k => los(k)[0]),
        Y = [...U].map(k => los(k)[1]),
        [a, b, c, d] = [Math.min(...X) - 1, Math.min(...Y) - 1, Math.max(...X) + 1, Math.max(...Y) + 1],
        buiten = new Set([a + '_' + b]);
      for (const k of buiten) {
        const [x, y] = los(k);
        for (const [i, j] of [
          [x + 1, y],
          [x - 1, y],
          [x, y + 1],
          [x, y - 1],
        ])
          if (i >= a && j >= b && i <= c && j <= d && !U.has(i + '_' + j)) buiten.add(i + '_' + j);
      }
      for (let y = b; y <= d; y++) for (let x = a; x <= c; x++) if (!buiten.has(x + '_' + y)) U.add(x + '_' + y);
      return U;
    },
    uit = (U, hoe) => ({ T: [...U].map(los), hoe });
  /* de kortste afstand tussen twee groepen vakken, en een strook van drie vakken breed ertussen */ const strook = (
    A,
    B
  ) => {
    let m = 1e9,
      van,
      naar;
    for (const k of A)
      for (const q of B) {
        const [a, b] = los(k),
          [c, d] = los(q),
          l = Math.hypot(a - c, b - d);
        if (l < m) [m, van, naar] = [l, [a, b], [c, d]];
      }
    const weg = new Set();
    for (let i = 0; i <= m * 2; i++) {
      const k = [0, 1].map(j => Math.round(van[j] + ((naar[j] - van[j]) * i) / (m * 2))).join('_');
      for (const b of [k, ...buren(k)]) weg.add(b);
    }
    return [m, weg];
  };
  /* losse stukken aan de rest vastmaken, anders kun je er niet komen */ const vast = V => {
    const U = new Set(V),
      over = new Set(U),
      groepen = [];
    for (const k of U) {
      if (!over.delete(k)) continue;
      const Q = new Set([k]);
      for (const q of Q) for (const b of buren(q)) if (over.delete(b)) Q.add(b);
      groepen.push(Q);
    }
    const een = new Set(groepen.sort((a, b) => b.size - a.size).shift());
    for (const Q of groepen) for (const k of [...Q, ...strook(een, Q)[1]]) een.add(k);
    return een;
  };
  // kernen: vakken met veel straten eromheen die aan elkaar vast liggen
  const vol = new Set(
      [...S.keys()].filter(k => {
        const n = new Set(S.get(k));
        for (const b of buren(k)) for (const s of S.get(b) || []) n.add(s);
        return n.size >= 7;
      })
    ),
    kernen = [],
    gehad = new Set();
  for (const k of [...(vol.size ? vol : S.keys())].sort((a, b) => ver(a) - ver(b))) {
    if (gehad.has(k)) continue;
    const Q = new Set([k]);
    for (const q of Q) for (const b of buren(q)) if (vol.has(b)) Q.add(b);
    for (const q of Q) gehad.add(q);
    kernen.push(Q);
  }
  // de kern bij het beginpunt, en van groot naar klein wat er nog bij past; het dorp zelf altijd, ook als het beginpunt bij een gehucht ligt
  const kom = new Set(kernen.shift());
  for (const Q of kernen.sort((a, b) => b.size - a.size)) {
    if (Q.size < 6) break;
    const [m, weg] = strook(kom, Q);
    if (m > 8 && Q.size < kom.size) continue;
    // er komt nog een rand omheen; past het dorp zelf niet, dan toch, en gaat er aan de verre kant een stuk af
    if (Q.size < kom.size && dicht([...kom, ...Q, ...weg]).size > max * 0.8) continue;
    for (const k of [...Q, ...weg]) kom.add(k);
  }
  // de straten die in de kom beginnen horen er in hun geheel bij, een laan het buitengebied in niet
  const heel = new Set(kom);
  for (const k of kom) for (const b of buren(k)) if (S.has(b)) heel.add(b);
  const alles = dicht(vast(S.keys()));
  if (alles.size <= max && alles.size < heel.size * 1.6 + 8) return uit(alles, 'heel');
  const U = dicht(heel);
  if (U.size <= max) return uit(U, 'kom');
  return uit(new Set([...U].sort((a, b) => ver(a) - ver(b)).slice(0, max)), 'deel');
}
/** wegen die een naam missen of die de kaart helemaal niet heeft, aangevuld uit de officiële lijst. Geeft [bijgenoemd, toegevoegd] */
export function aanvullen(O, lijst, in_) {
  const heeft = new Set(),
    G = new Map(),
    cel = (x, y) => Math.floor(x / 25) + '_' + Math.floor(y / 25);
  for (const w of O) {
    if (w.type !== 'way' || !w.p || !w.tags?.highway || w.tags.area === 'yes' || /^(proposed|construction|platform)$/.test(w.tags.highway)) continue; // prettier-ignore
    if (w.tags.name) heeft.add(kaal(w.tags.name));
    langs(w.p, 6, (x, y) => {
      const k = cel(x, y),
        l = G.get(k) || G.set(k, []).get(k);
      l.push(x, y, w);
    });
  }
  const bij = (x, y) => {
    let b = null,
      m = 9;
    const [i, j] = cel(x, y).split('_').map(Number);
    for (let a = -1; a < 2; a++)
      for (let c = -1; c < 2; c++) {
        const l = G.get(i + a + '_' + (j + c)) || [];
        for (let q = 0; q < l.length; q += 3) {
          const d = Math.hypot(l[q] - x, l[q + 1] - y);
          if (d < m) {
            m = d;
            b = l[q + 2];
          }
        }
      }
    return b;
  };
  const naam = [],
    nieuw = [];
  for (const s of lijst) {
    if (heeft.has(kaal(s.n))) continue;
    for (const p of s.g) {
      if (p.length < 4) continue;
      let n = 0,
        raak = 0,
        binnen = 0;
      const W = new Map();
      langs(p, 6, (x, y) => {
        n++;
        if (in_(x, y)) binnen++;
        const w = bij(x, y);
        if (w) {
          raak++;
          W.set(w, (W.get(w) || 0) + 1);
        }
      });
      if (!binnen) continue;
      if (raak > n * 0.6) {
        for (const [w, k] of W)
          if (!w.tags.name && k > 2 && (k * 6 > lengte(w.p) * 0.5 || k > n * 0.5)) {
            w.tags.name = s.n;
            naam.push(s.n);
          }
      } else {
        const k = `bag${nieuw.length}_`;
        O.push({ type: 'way', id: 0, tags: { highway: 'residential', name: s.n }, p: p.slice(), nodes: Array.from({ length: p.length / 2 }, (_, i) => k + i), bag: true }); // prettier-ignore
        nieuw.push(s.n);
      }
    }
  }
  return [[...new Set(naam)], [...new Set(nieuw)]];
}
const lengte = p => {
  let l = 0;
  for (let i = 0; i + 3 < p.length; i += 2) l += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]);
  return l;
};
/** Achteraf: welke straatnamen van de bronnen staan er als weg in de stad? Alleen straten met minstens 15 m binnen het gebied tellen mee.
 *  Geeft { bron, stad, mist: ['naam: reden'] } */
export function controle(K, O, lijst, in_) {
  const heeft = new Set(K.edges.filter(e => e.n).map(e => kaal(K.names[e.n]))),
    M = new Map(),
    tel = (n, g, waar) => {
      const k = kaal(n);
      let l = 0;
      for (const p of g) langs(p, 3, (x, y) => in_(x, y) && (l += 3));
      if (l < 15 || !k) return;
      const o = M.get(k);
      if (o) o.l = Math.max(o.l, l);
      else M.set(k, { n, l, waar, g });
    };
  for (const s of lijst || []) tel(s.n, s.g, lijst.bron || 'BAG');
  for (const w of O)
    if (w.type === 'way' && w.p && w.tags?.name && w.tags.highway && !/^(proposed|construction|platform|busway)$/.test(w.tags.highway) && w.tags.area !== 'yes') tel(w.tags.name, [w.p], 'OpenStreetMap'); // prettier-ignore
  const mist = [];
  let stad = 0;
  for (const [k, { n, l, waar, g }] of M) {
    if (heeft.has(k)) {
      stad++;
      continue;
    }
    const p = g[0],
      i = (p.length >> 2) * 2,
      w = K.dichtst(p[i], p[i + 1], e => e.n, 12);
    let hard = 0,
      m = 0;
    for (const q of g)
      langs(q, 4, (x, y) => {
        m++;
        if (HARD.has(K.op(x, y)) || HARD.has(K.opTop(x, y))) hard++;
      });
    mist.push(`${n} (${waar}, ${Math.round(l)} m): ${w ? `heet op de kaart ${K.names[w.e.n]}` : hard < m * 0.3 ? 'ligt er op de grondkaart nog niet' : 'geen weg op deze plek'}`); // prettier-ignore
  }
  return { bron: M.size, stad, mist };
}
