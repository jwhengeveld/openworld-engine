// Bus en tram voor een live stad: de lijnen en haltes uit OpenStreetMap op het wegennet en het spoor van de stad leggen, en wegschrijven zoals tools/ov.py en tools/bronnen/ov_spoor.py dat doen (data/ov.json en de lijnen in world.json).
// De tijden komen uit de vertrektijden rond de stad als die er zijn, en anders uit afstand en toegestane snelheid. Het rekenwerk staat in ov/lijn.js en ov/tijden.js.
import { ordenen, wegennet, knip, zonder, opLijn, opMeter, meters, schat, duur } from './ov/lijn.js';
import { ritten, verdeelRitten, echteTijden, vertrekken, geschat, nummer } from './ov/tijden.js';
import { SOORT } from './inrichting.js';
import { t as tekst } from '../taal/index.js';

const TRAM = /^(tram|light_rail)$/,
  MAXLIJN = 40,
  MAXTRAM = 12,
  /** zo ver van de rand ligt de laatste halte van een bus die de kaart af rijdt */ RANDHALTE = 60,
  TRAMLANG = 40.3,
  MAG = [80, 60, 50, 50, 30, 15, 25],
  af = v => Math.round(v * 100) / 100,
  hoofd = s => String(s || '').split(';')[0].trim(); // prettier-ignore
/** "Utrecht, Neude" wordt in Utrecht "Neude"; van elders blijft de plaats staan */
export const plaatsnaam = (n, stad) => {
  const [a, ...b] = String(n || '').split(/,\s+/),
    kort = stad && a.startsWith(stad + ' ') ? a.slice(stad.length + 1).trim() : '';
  if (!b.length && kort.length > 2 && !/^(centraal|station|cs|busstation|noord|oost|zuid|west|centrum)\b/i.test(kort))
    return kort;
  return !b.length ? a.trim() : a === stad ? b.join(', ').trim() : `${a} ${b.join(', ')}`.trim();
};
const paren = p => {
  const u = [];
  for (let i = 0; i < p.length; i += 2) u.push([p[i], p[i + 1]]);
  return u;
};
/** de wegen en het spoor uit de kaart, zoals ov/lijn.js ze wil: Map van nummer naar { id, n, p, een, t } */
export function wegenVan(osm) {
  const M = new Map();
  for (const e of osm) {
    const t = e.tags || {};
    if (e.type !== 'way' || !e.p || !(t.highway || t.railway) || t.area === 'yes') continue;
    if (t.tunnel && t.tunnel !== 'no' && t.tunnel !== 'building_passage') continue;
    const P = paren(e.p), // van spoor stuurt de bron geen knoopnummers: wegen die aan elkaar zitten delen precies hetzelfde punt
      vrij = t.railway || /^(no|false)$/.test(t['oneway:bus'] || t['oneway:psv'] || '') || /^opposite/.test(t.busway || ''), // prettier-ignore
      een = vrij ? 0 : t.oneway === '-1' ? -1 : /^(yes|1|true)$/.test(t.oneway || '') || /^(roundabout|circular)$/.test(t.junction || '') ? 1 : 0; // prettier-ignore
    M.set(e.id, { id: e.id, n: P.map(q => q.join()), p: P, een, t });
  }
  return M;
}
/** de haltes van een lijn in volgorde, met de plek op de weg (stop) en die op de stoep (perron) bij elkaar: [{ n, stop, perron, hok }] */
export function haltesVan(rel, knoop) {
  const L = [];
  for (const m of rel.members) {
    const e = m.type !== 'relation' && knoop.get(m.type + m.ref);
    if (!e?.xy) continue;
    const t = e.tags || {},
      perron = /^platform/.test(m.role) || t.public_transport === 'platform' || (t.highway === 'bus_stop' && !/^stop/.test(m.role)); // prettier-ignore
    if (!perron && !/^stop/.test(m.role) && t.public_transport !== 'stop_position') continue;
    const k = perron ? 'perron' : 'stop',
      a = L.at(-1),
      b = a && (a.stop || a.perron),
      n = t.name || '';
    if (a && !a[k] && Math.hypot(b[0] - e.xy[0], b[1] - e.xy[1]) < (a.kaal === kaal(n) ? 70 : 28)) {
      a[k] = e.xy;
      if (perron && n) [a.n, a.kaal] = [n, kaal(n)];
      a.n ||= n;
      a.hok ||= t.shelter === 'yes';
    } else L.push({ n, kaal: kaal(n), [k]: e.xy, hok: t.shelter === 'yes' });
  }
  return L;
}
const kaal = n => n.replace(/^[^,]+, /, '').toLowerCase();

/** K: de stad in de maak; osm: de kaart; R: het antwoord van ovKaart; T: dat van vertrektijden, of null; naar(breedte, lengte) geeft meters.
 *  Geeft { ov, lijnen, haltes, bussen, abri, verslag } of null als er geen bruikbare lijn is */
export function openbaarVervoer(K, osm, R, T, naam, naar) {
  const { V } = K,
    vak = [V.x, -V.z - V.h, V.x + V.w, -V.z],
    randOp = (x, y) => Math.min(x - vak[0], vak[2] - x, y - vak[1], vak[3] - y),
    W = wegenVan(osm),
    knoop = new Map(),
    weg = [];
  for (const e of R)
    if (e.type !== 'relation' && e.la !== undefined) knoop.set(e.type + e.id, { ...e, xy: naar(e.la, e.lo) });
  const auto = [...W.values()].filter(w => SOORT[w.t.highway] <= 6),
    spoor = [...W.values()].filter(w => w.t.railway && w.t.railway !== 'rail'),
    net = { bus: wegennet(auto), tram: wegennet(spoor) },
    meester = new Map();
  for (const e of R) if (e.tags?.type === 'route_master') for (const m of e.members) meester.set(m.ref, e.tags);

  // ---- elke route uit de bron naar een rijlijn met haltes
  const P = [];
  for (const rel of R) {
    const t = rel.tags || {};
    if (rel.type !== 'relation' || !t.route) continue;
    const tram = TRAM.test(t.route),
      M = meester.get(rel.id) || {},
      nr = hoofd(t.ref || M.ref || (/^\D*(\w?\d+\w?)\b/.exec(t.name || '') || [])[1]),
      wie = `${tram ? 'tram' : 'bus'} ${nr || '?'} naar ${t.to || '?'}`,
      niet = r => weg.push(`${wie}: ${r}`);
    if (/^(subway|ferry)$/.test(t.route)) { niet(t.route === 'ferry' ? 'een veerpont' : 'een metro'); continue; } // prettier-ignore
    if (!nr || nr.length > 6) { niet('geen lijnnummer'); continue; } // prettier-ignore
    const L = rel.members.filter(m => m.type === 'way' && !/^(platform|stop)/.test(m.role)),
      stad = m => W.get(m.ref) || { id: m.ref, buiten: true },
      dubbel = L.some(m => m.role === 'backward') && L.some(m => m.role === 'forward'),
      H = haltesVan(rel, knoop),
      kanten = [{ W: L.filter(m => !dubbel || m.role !== 'backward').map(stad), H, van: t.from, naar: t.to }];
    if (dubbel) kanten.push({ W: L.filter(m => m.role !== 'forward').map(stad).reverse(), H: [...H].reverse(), van: t.to, naar: t.from }); // prettier-ignore
    for (const k of kanten) {
      let best = null;
      for (const q of ordenen(k.W, tram ? net.tram : net.bus))
        for (const r of knip(q.p, vak))
          for (const s of zonder(
            { p: r.p, begin: r.begin && q.begin, eind: r.eind && q.eind },
            (x, y) => K.wie(x, y) && !K.opTop(x, y),
            tram ? 14 : 7
          )) {
            // prettier-ignore
            const S = meters(s.p),
              heen = opLijn(s.p, k.H);
            let op = heen,
              c = s;
            const om = { p: [...s.p].reverse(), begin: s.eind, eind: s.begin },
              terug = opLijn(om.p, k.H);
            if (terug.length > heen.length + (q.los ? 0 : 1)) [c, op] = [om, terug]; // de bron noemt de wegen andersom
            const w = op.length * 1e4 + S.at(-1);
            if (!best || w > best.w) best = { ...c, op, w, gat: q.gat };
          }
      if (!best) { niet('ligt niet op het wegennet'); continue; } // prettier-ignore
      if (best.op.length < (tram ? 2 : 1)) { niet(`${best.op.length === 1 ? 'maar één halte' : 'geen halte'} op de kaart`); continue; } // prettier-ignore
      const plaats = q => String(q || '').split(/,\s+/),
        [a, b] = [plaats(k.van), plaats(k.naar)];
      P.push({
        tram,
        nr,
        ...best,
        S: meters(best.p),
        kop: k.naar || '',
        van: k.van || '',
        naar: plaatsnaam(k.naar, naam) || plaatsnaam(t.name, naam) || nr,
        maat: hoofd(t.operator || M.operator || t.network),
        net: hoofd(t.network || M.network),
        kleur: (/^#?([0-9a-f]{6})$/i.exec(hoofd(t.colour || M.colour)) || [])[1]?.toLowerCase() || '0b3f9e',
        soort: tram ? 'tram' : t.by_night === 'only' || t.service === 'night' || /^N\d/i.test(nr) ? 'nacht' : a[1] && b[1] && a[0] !== b[0] ? 'streek' : 'stad', // prettier-ignore
        elke: duur(t.interval || M.interval) / 60,
        per: duur(t.duration) / Math.max(1, new Set(rel.members.filter(m => /^(stop|platform)/.test(m.role)).map((m, i, A) => (A.some(q => /^stop/.test(q.role)) ? /^stop/.test(m.role) && m.ref : m.ref))).size - 1), // prettier-ignore
      });
    }
  }
  const gevonden = new Set(P.map(p => p.tram + p.nr)).size;

  // ---- de haltes op hun plek langs de weg
  const HAL = [],
    HAK = new Map(),
    abri = [];
  const vrij = (x, y, streng) => {
    if (randOp(x, y) < 1) return false;
    for (const [a, b] of [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) if (K.wie(x + a, y + b)) return false; // prettier-ignore
    const k = K.opTop(x, y) || K.op(x, y);
    return k !== 0 && k !== 17 && k !== 18 && k !== 19 && !(streng && (K.baan(x, y) || k === 1 || k === 2 || k === 3 || k === 4)); // prettier-ignore
  };
  /** plek van de haltepaal rechts van de bus: liefst waar de bron hem zet, anders de eerste vrije stoep; alleen als er nergens stoep is langs de rand van de rijbaan */
  const paal = (p, s, perron) => {
    for (const streng of [true, false])
      for (const v of streng ? [0, -4, 4, -8, 8, -13, 13, -19, 19, -26, 26] : [0, -8, 8]) {
        const q = opMeter(p.p, p.S, s + v),
          e = K.dichtst(q.x, q.y, e => e.k <= 6, 8)?.e,
          baan = !e ? 0 : e.o ? (e.k <= 2 ? 0 : 0.1) : e.k <= 2 ? 1.75 : e.k === 6 ? 0.9 : 1.4,
          op = o => [q.x + q.dy * o, q.y - q.dx * o],
          van = baan + 2.6;
        if (s + v < 1 || s + v > p.S.at(-1) - 1) continue;
        if (!v && perron) {
          const o = (perron[0] - q.x) * q.dy - (perron[1] - q.y) * q.dx;
          if (o >= van - 0.4 && o < 7.5 && vrij(...op(Math.max(o, van)), streng)) return { s, p: op(Math.max(o, van)) };
        }
        for (let o = van; o < (streng ? 7.2 : baan + 3.2); o += 0.25)
          if (vrij(...op(o), streng) && (!streng || vrij(...op(o + 0.4), true))) return { s: s + v, p: op(o + (streng ? 0.3 : 0)) }; // prettier-ignore
      }
    return null;
  };
  const halte = (n, x, y) => {
    const k = `${n}|${Math.round(x / 5)}|${Math.round(y / 5)}`;
    if (!HAK.has(k)) {
      HAK.set(k, HAL.length);
      HAL.push([n, Math.round(x * 10) / 10, Math.round(y * 10) / 10, '', 'osm' + HAL.length]);
    }
    return HAK.get(k);
  };
  let goed = [];
  for (const p of P) {
    const L = p.S.at(-1);
    p.H = [];
    for (const { h, s, d } of p.op) {
      if (s > L - 2 && !p.eind) continue;
      const straat = () => K.names[K.dichtst(...(h.stop || h.perron), e => e.n && e.k <= 5, 40)?.e.n ?? 0],
        n = plaatsnaam(h.n, naam) || straat() || tekst('bouw.halteNaam');
      if (p.tram) {
        const q = opMeter(p.p, p.S, s);
        p.H.push({ n, s, x: q.x, y: q.y, perron: h.perron, hok: h.hok });
      } else {
        const q = paal(p, Math.max(2, Math.min(L - 2, s)), h.perron);
        if (q && !(p.H.length && q.s < p.H.at(-1).s + 30)) p.H.push({ n, s: q.s, x: q.p[0], y: q.p[1], hok: h.hok, d });
      }
    }
    // aankomst- en vertrekperron van een station, of een lusje: twee keer dezelfde halte vlak na elkaar is er één
    for (let i = p.H.length - 1; i > 0; i--)
      if (p.H[i].n === p.H[i - 1].n && p.H[i].s - p.H[i - 1].s < 400) p.H.splice(i === 1 ? 0 : i, 1);
    p.echte = p.H.length;
    if (p.echte < (p.tram ? 2 : 1)) {
      weg.push(`${p.tram ? 'tram' : 'bus'} ${p.nr} naar ${p.kop}: geen goede plek voor de haltes`);
      continue;
    }
    // rijdt de bus de kaart af, dan is er vlak voor de rand een laatste halte
    if (!p.tram && !p.eind) {
      let s = L;
      while (s > p.H.at(-1).s && randOp(...Object.values(opMeter(p.p, p.S, s)).slice(0, 2)) < RANDHALTE) s -= 5;
      const q = s > p.H.at(-1).s + 90 && paal(p, s, null);
      if (q) p.H.push({ n: `Richting ${p.naar}`, s: q.s, x: q.p[0], y: q.p[1], rand: true });
    }
    goed.push(p);
  }
  // een dorp heeft vaak één halte: dan telt de rit van daar tot de rand ook, maar alleen als er niets beters is
  const beter = goed.some(p => p.echte > 1);
  goed = goed.filter(p => {
    if (p.echte > 1 || (!beter && p.H.length > 1 && p.H[1].s - p.H[0].s > 200)) return true;
    weg.push(`bus ${p.nr} naar ${p.kop}: maar één halte op de kaart`);
    return false;
  });
  // dezelfde rit staat vaak meer dan eens in de bron
  const gezien = new Set();
  goed.sort((a, b) => b.w - a.w);
  goed = goed.filter(p => {
    const k = [p.tram, p.nr, ...p.H.map(h => `${Math.round(h.x / 12)},${Math.round(h.y / 12)}`)].join('|');
    return !gezien.has(k) && gezien.add(k);
  });
  // te veel lijnen: die met de meeste haltes blijven
  const per = new Map();
  for (const p of goed) (per.get(p.tram + p.nr) || per.set(p.tram + p.nr, []).get(p.tram + p.nr)).push(p);
  const kies = [...per.values()].sort((a, b) => Math.max(...b.map(p => p.echte)) - Math.max(...a.map(p => p.echte))),
    trams = kies.filter(l => l[0].tram),
    LN = [...trams.slice(0, MAXTRAM), ...kies.filter(l => !l[0].tram).slice(0, MAXLIJN)];
  if (!LN.length)
    return { ov: null, lijnen: [], haltes: [], bussen: [], abri, verslag: { gevonden, bruikbaar: 0, weg } };

  // ---- trams: per lijn een spoor heen en een terug, met perrons
  const lijnen = [];
  for (const l of LN.filter(l => l[0].tram)) {
    let A = l[0],
      B = null,
      b = 0;
    const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]),
      anders = r => d(r.p[0], A.p.at(-1)) + d(r.p.at(-1), A.p[0]) - d(r.p[0], A.p[0]) - d(r.p.at(-1), A.p.at(-1));
    for (const r of l.slice(1)) if (anders(r) < b) [b, B] = [anders(r), r];
    if (!B) {
      /* maar één richting bekend: terug over hetzelfde spoor */ const L = A.S.at(-1),
        p = [...A.p].reverse();
      B = { ...A, p, S: meters(p), begin: A.eind, eind: A.begin, naar: plaatsnaam(A.van, naam) || A.naar, kop: A.van, H: A.H.map(h => ({ ...h, s: L - h.s })).reverse() }; // prettier-ignore
      l.push(B);
    }
    if (!A.eind && B.eind) [A, B] = [B, A];
    const r = [],
      p = [];
    for (const q of [A, B]) {
      if (!q.eind) q.p = verleng(q.p, 14);
      if (!q.begin) {
        q.p = verleng([...q.p].reverse(), 14).reverse();
        for (const h of q.H) h.s += 14;
      }
      q.S = meters(q.p);
      r.push(baan(K, q, W));
      p.push(perrons(K, q));
    }
    if (!p[0].length || !p[1].length) {
      weg.push(`tram ${A.nr}: geen perron op een goede plek`);
      l.uit = true;
      continue;
    }
    lijnen.push({ n: A.nr, soort: 'tram', maat: A.maat, naar: [A.naar, B.naar], eind: [A.eind, B.eind], naad: [af(d(A.p.at(-1), B.p[0])), af(d(B.p.at(-1), A.p[0]))], r, p }); // prettier-ignore
  }

  // ---- geen geparkeerde auto's op de trambaan of op de plek waar de bus stopt
  const leeg = lijnen.flatMap(l =>
    l.r.flatMap(r => r.filter((_, i) => i % 3 === 0).map((x, i) => [x, r[i * 3 + 1], 3.1]))
  );
  for (const p of LN.flatMap(l => (l[0].tram ? [] : l)))
    for (const h of p.H)
      for (let s = h.s - 14; s < h.s + 4; s += 3) {
        const q = opMeter(p.p, p.S, Math.max(0, s)),
          zij = Math.max(1.4, (h.x - q.x) * q.dy - (h.y - q.y) * q.dx - 1.6);
        leeg.push([q.x + q.dy * zij, q.y - q.dx * zij, 2.4]);
      }
  if (K.auto)
    K.auto = K.auto.filter(
      a => !leeg.some(q => Math.abs(q[0] - a[0]) < q[2] && Math.hypot(q[0] - a[0], q[1] - a[1]) < q[2])
    );

  // ---- tijden en ritten
  const R_ = ritten(
      (T || []).map(v => (([x, y]) => ({ ...v, x, y }))(naar(v.la, v.lo))).filter(v => randOp(v.x, v.y) > 0)
    ),
    o = { bron: 'OpenStreetMap', dagen: week(), lijnen: [], haltes: HAL, patronen: [], tijden: [], diensten: ['1f', '60'], ritten: [] }, // prettier-ignore
    tijd = new Map();
  let echt = 0,
    nrit = 1000;
  for (const l of LN) {
    if (l.uit) continue;
    const { tram, nr } = l[0],
      R1 = R_.get((tram ? 'tram|' : 'bus|') + nummer(nr, tram)) || [];
    for (const p of l) {
      const D = p.H.map(h => h.s),
        snel = (a, b) => {
          const L = [];
          for (let s = a + 5; s < b; s += 25) {
            const q = opMeter(p.p, p.S, s),
              e = K.dichtst(q.x, q.y, e => e.k <= 6, 8)?.e;
            L.push(tram ? 40 : e ? MAG[e.k] : 40);
          }
          return L.length ? L.reduce((a, b) => a + b, 0) / L.length : 30;
        };
      p.T = schat(D, snel, tram ? 'tram' : 'bus', p.per);
      p.D = D;
    }
    verdeelRitten(l, R1);
    const rijdt = l.filter(p => p.echt.length),
      kant = p => [p.p.at(-1)[0] - p.p[0][0], p.p.at(-1)[1] - p.p[0][1]],
      zelfde = (a, b) => kant(a)[0] * kant(b)[0] + kant(a)[1] * kant(b)[1] > 0,
      // rijdt een andere variant dezelfde kant op wel volgens de dienstregeling, dan is deze oud
      mee = l.filter(p => p.echt.length || !rijdt.some(q => zelfde(p, q)));
    if (rijdt.length) echt++;
    const li = o.lijnen.push([`OSM:${l[0].net || l[0].maat}:${nr}`, nr, tram ? 'tram' : 'bus', l[0].maat || tekst('bouw.vervoerder'), l[0].kleur, licht(l[0].kleur) ? '000000' : 'ffffff']) - 1; // prettier-ignore
    mee.forEach((p, i) => {
      const L = p.S.at(-1),
        E = p.echt.length > 0,
        T0 = E ? echteTijden(p.echt, p.T, p.D) : p.T.map(([a, v], i) => (i ? [Math.max(0, a - 30), Math.max(0, v - 30)] : [0, 0])), // prettier-ignore
        varianten = mee.filter(q => zelfde(p, q)).length,
        Z = E ? vertrekken(p.echt, T0) : geschat(p.soort, (p.elke || 0) * varianten || undefined, i * 7),
        naar = p.naar,
        st = p.H.map((h, j) => [halte(h.n, h.x, h.y), p.D[j], ...T0[j]]);
      // voor de eerste en na de laatste halte rijdt hij door tot de rand van de kaart
      const voor = st[0][1] > 20 && !p.begin ? Math.round(st[0][1] / 8) : 0;
      if (voor) {
        for (const q of st) [q[2], q[3]] = [q[2] + voor, q[3] + voor];
        st.unshift([-1, 0, 0, 0]);
      }
      if (!p.eind && L - st.at(-1)[1] > 20)
        st.push([-1, L, ...Array(2).fill(st.at(-1)[3] + Math.round((L - st.at(-1)[1]) / 8) + 5)]);
      for (let j = 1; j < st.length; j++) for (const k of [1, 2, 3]) st[j][k] = Math.max(st[j][k], st[j - 1][k] + (k === 1 ? 1 : 0)); // prettier-ignore
      const g = [];
      let q = [0, 0, 0];
      p.p.forEach((c, j) => {
        const n = [Math.round(c[0] * 10), Math.round(c[1] * 10), Math.round(p.S[j])];
        if (j && j < p.p.length - 1 && n[2] <= q[2]) return;
        g.push(n[0] - q[0], n[1] - q[1], n[2] - q[2]);
        q = n;
      });
      const pi = o.patronen.push([li, naar, st.flatMap(q => [q[0], Math.round(q[1])]), g]) - 1,
        k = st.flatMap(q => [q[2], q[3]]).join();
      if (!tijd.has(k)) tijd.set(k, o.tijden.push(st.flatMap(q => [q[2], q[3]])) - 1);
      for (const [n, dienst] of [['w', 0], ['z', 1]]) for (const t of Z[n]) o.ritten.push(pi, tijd.get(k), Math.max(0, t - voor), nrit++, dienst); // prettier-ignore
      // een bushokje waar de bron er een kent en de kaart nog niet
      if (!tram)
        for (const h of p.H)
          if (h.hok && !(K.ding.abri || []).concat(abri).some(a => Math.hypot(a[0] - h.x, a[1] - h.y) < 24)) {
            // prettier-ignore
            const c = opMeter(p.p, p.S, h.s - 5),
          zij = (h.x - c.x) * c.dy - (h.y - c.y) * c.dx + 0.9,
          x = c.x + c.dy * zij,
          y = c.y - c.dx * zij;
            if ([-2, 0, 2].every(u => vrij(x + c.dx * u, y + c.dy * u, true))) abri.push([x, y, K.land.op(x, y), Math.atan2(c.dx, -c.dy)]); // prettier-ignore
          }
    });
  }
  o.geschat = echt < o.lijnen.length;
  if (echt) o.bron += ' en Transitous';
  const bus = o.lijnen.map((l, i) => [l, o.patronen.filter(p => p[0] === i)]).filter(([l]) => l[2] === 'bus'),
    bussen = [...new Set(bus.flatMap(([l, p]) => p.map(q => `${l[1]}  ${q[1]}`)).filter(t => /^\d/.test(t)))].slice(
      0,
      9
    );
  // het spel laat beginnen bij haltes die ruim binnen de rand liggen: zonder zo'n lijn blijft Tram en bus uit het menu
  const speelbaar =
    lijnen.length || LN.some(l => !l.uit && l.some(p => p.H.filter(h => randOp(h.x, h.y) > 46).length > 1));
  return {
    ov: o.lijnen.length && speelbaar ? o : null,
    lijnen,
    abri,
    haltes: [...new Map(HAL.map(h => [h[0], h.slice(0, 3)])).values()],
    bussen: bussen.length ? [...bussen, 'Geen dienst'] : [],
    verslag: { gevonden, bruikbaar: o.lijnen.length, tram: lijnen.length, haltes: HAL.length, ritten: o.ritten.length / 5, echteTijden: echt, weg }, // prettier-ignore
  };
}
const licht = k => parseInt(k.slice(0, 2), 16) * 0.3 + parseInt(k.slice(2, 4), 16) * 0.6 + parseInt(k.slice(4), 16) * 0.1 > 150; // prettier-ignore
/** zeven dagen vanaf maandag; het spel zoekt bij elke datum dezelfde weekdag op */
const week = () => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => new Date(+d + i * 864e5).toISOString().slice(0, 10).replaceAll('-', ''));
};
/** trekt een lijn aan het eind recht door */
const verleng = (P, m) => {
  const S = meters(P),
    q = opMeter(P, S, S.at(-1) - 3),
    e = P.at(-1),
    l = Math.hypot(e[0] - q.x, e[1] - q.y) || 1;
  return [...P, [e[0] + ((e[0] - q.x) / l) * m, e[1] + ((e[1] - q.y) / l) * m]];
};
/** zoveel zakt een rail die in de straat ligt, zodat de kop net boven het wegdek uitkomt */
const STRAATRAIL = 0.06,
  inStraat = (K, x, y) => ![0, 19].includes(K.opTop(x, y) || K.op(x, y));
/** tramrails (inrichting.js, lijnen) in de straat laten zakken; treinrails liggen hoger en blijven zoals ze zijn */
export function straatspoor(K, rails) {
  for (const q of rails)
    for (let i = 0; i < q.length; i += 3)
      if (inStraat(K, q[i], q[i + 1]) && Math.abs(q[i + 2] - K.land.op(q[i], q[i + 1])) < 0.1) q[i + 2] = af(q[i + 2] - STRAATRAIL); // prettier-ignore
}
/** rijlijn van een tram: elke 4,5 m x, y en hoogte, op dezelfde manier als de rails (inrichting.js, lijnen) */
function baan(K, q, W) {
  const L = q.S.at(-1),
    n = Math.ceil(L / 4.5),
    P = Array.from({ length: n + 1 }, (_, i) => opMeter(q.p, q.S, (L * i) / n)),
    z = P.map(({ x, y }) => {
      const d = K.dek?.op(x, y);
      return (d === d && d !== undefined && K.opTop(x, y) ? d : K.land.op(x, y)) - (inStraat(K, x, y) ? STRAATRAIL : 0);
    });
  for (let k = 0; k < 4; k++) for (let i = 1; i < z.length - 1; i++) z[i] = (z[i - 1] + 2 * z[i] + z[i + 1]) / 4;
  return P.flatMap((c, i) => [af(c.x), af(c.y), af(z[i])]);
}
/** perrons van een tramlijn: [naam, begin, eind, kant, binnenrand, buitenrand, 0] in meters langs de lijn; het perron komt aan de kant die de bron noemt of waar plaats is */
function perrons(K, q) {
  const L = q.S.at(-1),
    uit = [];
  for (const h of q.H) {
    const a = Math.max(1, Math.min(L - TRAMLANG - 1, h.s - TRAMLANG / 2)),
      b = a + TRAMLANG;
    if (a < 1 || b > L || Math.abs((a + b) / 2 - h.s) > 16 || (uit.length && a < uit.at(-1)[2] + 8)) continue;
    const c = opMeter(q.p, q.S, h.s),
      wil = h.perron ? Math.sign((h.perron[0] - c.x) * c.dy - (h.perron[1] - c.y) * c.dx) || 1 : 1,
      klasse = (kant, w) => {
        let vast = 0, perron = 0, n = 0; // prettier-ignore
        for (let s = a; s <= b; s += 2.5, n++) {
          const e = opMeter(q.p, q.S, s),
            x = e.x + e.dy * kant * w,
            y = e.y - e.dx * kant * w,
            k = K.opTop(x, y) || K.op(x, y);
          if (K.wie(x, y) || k === 17 || k === 18 || k === 0) vast++;
          if (k === 19) vast += 0.5;
          if (k === 20) perron++;
        }
        return { vast, perron: perron / n };
      };
    let best = null;
    for (const kant of [wil, -wil])
      for (const w of [3.4, 2.9, 2.5]) {
        const k = klasse(kant, w),
          m = klasse(kant, 2.2),
          p = k.vast + m.vast + (kant === wil ? 0 : 3) + (3.4 - w) * 2 - m.perron * 4;
        if (!best || p < best.p) best = { p, kant, w, dicht: k.vast + m.vast };
      }
    if (best.dicht > 6) continue;
    let breed = best.w;
    while (breed >= 3.4 && breed < 6 && klasse(best.kant, breed + 0.4).perron > 0.7) breed += 0.4;
    uit.push([h.n, Math.round(a), Math.round(b), best.kant, 1.5, af(breed), 0]);
  }
  return uit;
}
