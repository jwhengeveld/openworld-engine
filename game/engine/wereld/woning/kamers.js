// De kamers van een woning: verdeelt het grondvlak (omtrek.js) in gang, woonkamer, keuken en de rest, met een doorgang tussen elke kamer. Rekenwerk zonder three.js.
import { CEL, celBij, midden, vlek } from './omtrek.js';

const M2 = CEL * CEL;
/** vast toevalsgetal van 0 tot 1 bij een zaad */
export const lot = zaad => {
  let i = 0;
  return () => {
    let h = (Math.floor(zaad) * 374761393 + ++i * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
};

/** de rechte stukken waar twee kamers aan elkaar grenzen: [{ p, q, dwars, van, tot }]; dwars 1 = de muur loopt langs a (b vast op `lijn`), 0 = langs b */
export function grenzen(R, id) {
  const { nx, ny } = R,
    uit = [];
  for (const dwars of [0, 1])
    for (let l = 1; l < (dwars ? ny : nx); l++) {
      let nu = null;
      for (let m = 0; m <= (dwars ? nx : ny); m++) {
        const c = dwars ? l * nx + m : m * nx + l,
          eind = m === (dwars ? nx : ny),
          p = eind ? 0 : id[c - (dwars ? nx : 1)],
          q = eind ? 0 : id[c],
          muur = p && q && p !== q;
        if (nu && (!muur || nu.p !== p || nu.q !== q)) {
          nu.tot = (dwars ? R.a0 : R.b0) + m * CEL;
          uit.push(nu);
          nu = null;
        }
        if (muur && !nu)
          nu = { p, q, dwars, lijn: (dwars ? R.b0 : R.a0) + l * CEL, van: (dwars ? R.a0 : R.b0) + m * CEL, tot: 0 };
      }
    }
  return uit;
}
const maten = (R, L) => {
  let i0 = 1e9,
    i1 = -1,
    j0 = 1e9,
    j1 = -1;
  for (const c of L) {
    const i = c % R.nx,
      j = (c / R.nx) | 0;
    i0 = Math.min(i0, i);
    i1 = Math.max(i1, i);
    j0 = Math.min(j0, j);
    j1 = Math.max(j1, j);
  }
  return { i0, i1, j0, j1, w: (i1 - i0 + 1) * CEL, d: (j1 - j0 + 1) * CEL, m2: L.length * M2 };
};

/** strookjes smaller dan een meter gaan naar de kamer ernaast; geeft waar als er iets veranderd is */
function reepjes(R, id, alle) {
  const { nx } = R,
    N = 4,
    vol = new Uint8Array(id.length);
  for (const c of alle) {
    const k = id[c];
    let ok = true;
    for (let y = 0; y < N && ok; y++) for (let x = 0; x < N && ok; x++) ok = id[c + y * nx + x] === k;
    if (ok) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) vol[c + y * nx + x] = 1;
  }
  let weg = false;
  for (let ronde = 0; ronde < 8; ronde++) {
    const L = [];
    for (const c of alle) {
      if (vol[c]) continue;
      const q = [c - 1, c + 1, c - nx, c + nx].find(q => vol[q] && id[q] && id[q] !== id[c]);
      if (q !== undefined) L.push([c, id[q]]);
    }
    if (!L.length) break;
    weg = true;
    for (const [c, k] of L) {
      id[c] = k;
      vol[c] = 1;
    }
  }
  return weg;
}

/** Verdeelt raster R in kamers. Geeft { id (kamernummer per cel, 0 = buiten), kamers: [{ nr, soort, cellen, m2, … }], doorgangen: [{ p, q, dwars, lijn, mid, breed }] }.
    zaad = vast getal van het adres, achter = [[a, b], …] plekken van achterdeuren, gang = mag er een gang komen, hal = het is de hal van een flat.
    dienst = de strook in de gang met de trap en het toilet: { zij, a0, a1, b0, b1 } */
export function verdeel(R, zaad, achter = [], gang = true, hal = false) {
  const r = lot(zaad),
    id = new Uint8Array(R.cel.length),
    alle = [];
  for (let c = 0; c < R.cel.length; c++) if (R.cel[c]) alle.push(c);
  const T = maten(R, alle),
    in_ = (a, b) => {
      const c = celBij(R, a, b);
      return c >= 0 && R.cel[c] === 1;
    },
    loop = (a, b, da, db) => {
      let l = 0;
      while (l < 30 && in_(a + da * l, b + db * l)) l += CEL;
      return l;
    };
  let n = 0,
    H = null;
  // ---- de gang (bij een flat: de hal), vanaf de voordeur. Langs een kant liggen de trap en het toilet, daarnaast loop je
  let dienst = null;
  const links = loop(-0.1, 0.6, -1, 0),
    rechts = loop(0.1, 0.6, 1, 0),
    diep = loop(0, 0.4, 0, 1),
    pad = hal ? 1.75 : 1.25;
  /** hoever de zijmuur op zijn smalste punt weg is: in een scheef huis komt hij verderop dichterbij */
  const smalst = (zij, l) => {
    let m = 9;
    for (let b = 0.6; b < l; b += CEL) m = Math.min(m, in_(0.1 * zij, b) ? loop(0.1 * zij, b, zij, 0) : 0);
    return m;
  };
  if (gang && T.m2 >= 30 && links + rechts >= 2.4 && diep >= 4) {
    const zij = links <= rechts ? -1 : 1,
      wand = Math.min(links, rechts),
      ruim = T.m2 >= 44 && diep >= 6.5 && links + rechts >= 2.9,
      vol = links + rechts < (ruim ? 4.6 : 3.2); // een smalle voorgevel: de gang is dan even breed als het huis
    // [breedte van de trapstrook, diepte van de gang]; past de trap niet, dan een gang zonder trap
    for (const [strook, l] of ruim
      ? [
          [1, 4.75],
          [0, 3.5],
        ]
      : [[0, Math.min(3.5, Math.max(2.5, diep * 0.45))]]) {
      const buiten = wand <= 2.6 ? wand : strook + 0.625, // staat de deur midden in een brede gevel, dan ligt de gang daar ook
        binnen = vol ? 9 : Math.max(0.625, strook + pad - (wand <= 2.6 ? smalst(zij, l) : buiten)),
        van = zij < 0 ? -buiten - (wand <= 2.6 ? 0.6 : 0) : -binnen,
        tot = zij < 0 ? binnen : buiten + (wand <= 2.6 ? 0.6 : 0),
        mag = c => {
          const [a, b] = midden(R, c);
          return R.cel[c] === 1 && a > van && a < tot && b < l;
        },
        s = celBij(R, 0, 0.6);
      if (s < 0 || !mag(s)) continue;
      const L = vlek(R, s, mag);
      if (L.length * M2 < 2.5) continue;
      let D = null;
      if (strook) {
        // de strook tegen de zijkant: overal een hele meter breed, dus zo nodig iets naar binnen
        const S = new Set(L);
        for (let u = 0; u < 8 && !D; u++) {
          const r0 = zij < 0 ? -buiten + u * CEL : buiten - strook - u * CEL,
            a0 = R.a0 + Math.round((r0 - R.a0) / CEL) * CEL,
            C = [];
          let ok = true;
          for (let b = 1.375; b < l && ok; b += CEL)
            for (let a = a0 + CEL / 2; a < a0 + strook && ok; a += CEL) {
              const c = celBij(R, a, b);
              ok = S.has(c);
              C.push(c);
            }
          if (ok)
            D = {
              zij,
              a0,
              a1: a0 + strook,
              b0: midden(R, C[0])[1] - CEL / 2,
              b1: midden(R, C.at(-1))[1] + CEL / 2,
              cellen: new Set(C),
            };
        }
        // naast de strook moet je er nog langs kunnen
        if (!D || L.length * M2 < (strook + pad) * (l - 1) * 0.8) continue;
      }
      dienst = D;
      n++;
      for (const c of L) id[c] = n;
      H = n;
      break;
    }
  }
  // ---- de rest: steeds de langste kant delen
  const doel = Math.max(20, T.m2 / 6.5),
    deel = L => {
      const m = maten(R, L);
      if (m.m2 <= doel * 1.45 || n > 40) {
        n++;
        for (const c of L) id[c] = n;
        return;
      }
      const f = 0.44 + r() * 0.14,
        langs = m.w > m.d,
        k = langs ? Math.round(m.i0 + (m.i1 - m.i0 + 1) * f) : Math.round(m.j0 + (m.j1 - m.j0 + 1) * f),
        S = new Set(L);
      for (const kant of [0, 1]) {
        const D = new Set(L.filter(c => (langs ? c % R.nx < k : ((c / R.nx) | 0) < k) === !kant));
        while (D.size) {
          const [s] = D,
            stuk = vlek(R, s, c => D.has(c));
          for (const c of stuk) D.delete(c);
          deel(stuk);
        }
      }
      S.clear();
    };
  {
    const D = new Set(alle.filter(c => !id[c]));
    while (D.size) {
      const [s] = D,
        stuk = vlek(R, s, c => D.has(c));
      for (const c of stuk) D.delete(c);
      deel(stuk);
    }
  }
  // ---- te klein of te smal: bij de buurkamer; en wie nergens een doorgang kan krijgen ook
  const cellen = k => alle.filter(c => id[c] === k),
    buur = (k, G) => {
      const B = {};
      for (const g of G)
        if (g.p === k || g.q === k) {
          const o = g.p === k ? g.q : g.p;
          B[o] = (B[o] || 0) + (g.tot - g.van) * (o === H ? 0.2 : 1);
        }
      return +Object.entries(B).sort((x, y) => y[1] - x[1])[0]?.[0] || 0;
    };
  /** sta je hier op of achter de trap of het toilet? */
  const achterTrap = c => {
    if (dienst.cellen.has(c)) return true;
    const [a, b] = midden(R, c);
    return id[c] === H && b > dienst.b0 && b < dienst.b1 && (dienst.zij < 0 ? a < dienst.a1 : a > dienst.a0);
  };
  /** het langste stuk van de gangmuur waar geen trap of toilet voor staat */
  const vrijStuk = g => {
    if (!dienst) return g;
    let nu = null,
      best = { ...g, tot: g.van };
    for (let u = g.van; u < g.tot - 0.01; u += CEL) {
      const [a, b] = g.dwars ? [u + CEL / 2, g.lijn] : [g.lijn, u + CEL / 2],
        e = CEL / 2,
        L = g.dwars ? [celBij(R, a, b - e), celBij(R, a, b + e)] : [celBij(R, a - e, b), celBij(R, a + e, b)];
      if (L.some(achterTrap)) nu = null;
      else {
        nu ||= { ...g, van: u };
        nu.tot = u + CEL;
        if (nu.tot - nu.van > best.tot - best.van) best = { ...nu };
      }
    }
    return best;
  };
  let doorgangen = [];
  for (let ronde = 0; ronde < 60; ronde++) {
    reepjes(R, id, alle);
    // een kamer die daardoor in losse stukken viel, wordt meer kamers
    for (const k of new Set(alle.map(c => id[c]))) {
      const D = new Set(cellen(k));
      for (let eerst = true; D.size; eerst = false) {
        const [s] = D,
          stuk = vlek(R, s, c => D.has(c));
        if (!eerst) n++;
        for (const c of stuk) {
          D.delete(c);
          if (!eerst) id[c] = n;
        }
      }
    }
    const nrs = [...new Set(alle.map(c => id[c]))],
      G = grenzen(R, id);
    let weg = 0;
    if (nrs.length > 1)
      for (const k of nrs) {
        if (k === H) continue;
        const m = maten(R, cellen(k)),
          vol = m.m2 / (m.w * m.d);
        if (m.m2 < 5 || Math.min(m.w, m.d) * Math.sqrt(vol) < 1.7) {
          weg = k;
          break;
        }
      }
    if (!weg && nrs.length > 1) {
      // een boom van doorgangen vanaf de gang of de kamer achter de voordeur
      const start = H || id[celBij(R, 0, 0.6)] || nrs[0],
        gehad = new Set([start]);
      doorgangen = [];
      // de gang geeft op alles uit wat eraan grenst; uit de hal van een flat gaat er maar een deur open
      const M = G.map(g => (g.p === H || g.q === H ? vrijStuk(g) : g));
      for (;;) {
        const K = M.filter(
          g =>
            gehad.has(g.p) !== gehad.has(g.q) &&
            g.tot - g.van >= (g.p === H || g.q === H ? 1.1 : 1.35) &&
            !(hal && (g.p === H || g.q === H) && doorgangen.length)
        ).sort(
          (x, y) =>
            (x.p === H || x.q === H ? 0 : 1) - (y.p === H || y.q === H ? 0 : 1) || y.tot - y.van - (x.tot - x.van)
        );
        if (!K.length) break;
        const g = K[0],
          vanGang = g.p === H || g.q === H,
          breed = g.p !== H && g.q !== H && g.tot - g.van > 3 && doorgangen.length < 2 ? 1.5 : 1,
          speel = Math.max(0, g.tot - g.van - breed - 0.3),
          rand = Math.min(0.15, (g.tot - g.van - breed) / 2),
          van = g.van + rand + Math.round((speel * (vanGang ? 0.35 + r() * 0.5 : 0.2 + r() * 0.6)) / CEL) * CEL;
        doorgangen.push({
          p: g.p,
          q: g.q,
          dwars: g.dwars,
          lijn: g.lijn,
          mid: Math.min(van + breed / 2, g.tot - breed / 2 - Math.min(0.1, rand)),
          breed,
        });
        gehad.add(g.p).add(g.q);
      }
      weg = nrs.find(k => !gehad.has(k)) || 0;
    }
    if (!weg) break;
    const o = buur(weg, G);
    if (!o) break;
    if (weg === H) H = dienst = null;
    for (const c of alle) if (id[c] === weg) id[c] = o;
  }
  // ---- wat is het voor kamer?
  const kamers = [...new Set(alle.map(c => id[c]))].map(nr => {
    const L = cellen(nr),
      m = maten(R, L);
    return { nr, soort: nr === H ? (hal ? 'hal' : 'gang') : '', cellen: L, ...m };
  });
  if (kamers.length < 2) doorgangen = [];
  const vrij = () => kamers.filter(k => !k.soort),
    bij = ([a, b]) => {
      let best = null,
        bd = 9;
      for (const k of vrij())
        for (const c of k.cellen) {
          const [x, z] = midden(R, c),
            d = Math.hypot(x - a, z - b);
          if (d < bd) {
            bd = d;
            best = k;
          }
        }
      return best;
    };
  if (vrij().length === 1) vrij()[0].soort = 'alles';
  else {
    // de woonkamer zit het liefst aan de gang vast
    const vast = new Set(doorgangen.filter(g => g.p === H || g.q === H).flatMap(g => [g.p, g.q])),
      L = [...vrij()].sort((x, y) => y.m2 - x.m2),
      groot = L.find(q => vast.has(q.nr) && q.m2 > 11) || L.find(q => vast.has(q.nr)) || L[0],
      k =
        achter.length && bij(achter[0]) !== groot
          ? bij(achter[0])
          : [...vrij()].filter(q => q !== groot).sort((x, y) => y.j1 - x.j1)[0];
    k.soort = 'keuken';
    groot.soort = 'woonkamer';
    const rest = ['werkkamer', 'slaapkamer', 'bijkeuken', 'speelkamer'];
    for (const q of vrij().sort((x, y) => x.m2 - y.m2))
      q.soort = q.m2 < 8 ? 'bijkeuken' : rest.splice((r() * Math.min(2, rest.length)) | 0, 1)[0] || 'slaapkamer';
  }
  return { id, kamers, doorgangen, m2: T.m2, dienst };
}

/** de binnenmuren als lijnstukken [a0, b0, a1, b1], met de doorgangen opengelaten */
export function binnenmuren(R, V) {
  const uit = [];
  for (const g of grenzen(R, V.id)) {
    const D = V.doorgangen
      .filter(d => d.dwars === g.dwars && Math.abs(d.lijn - g.lijn) < 0.01 && d.mid > g.van && d.mid < g.tot)
      .sort((x, y) => x.mid - y.mid);
    let u = g.van;
    const zet = (a, b) => b - a > 0.02 && uit.push(g.dwars ? [a, g.lijn, b, g.lijn] : [g.lijn, a, g.lijn, b]);
    for (const d of D) {
      zet(u, d.mid - d.breed / 2);
      u = d.mid + d.breed / 2;
    }
    zet(u, g.tot);
  }
  return uit;
}
