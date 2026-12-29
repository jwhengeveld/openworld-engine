// Wat een live stad rijker maakt dan de kaart alleen: straten die nog niet op de grondkaart staan, winkels en horeca met hun naam aan de gevel, lijnen op sportvelden en parkeervakken, en gevels die passen bij het gebruik van een pand.
import { doos, rechthoek, strook, opp } from './meetkunde.js';
import { streep } from './grond.js';
import { HARD, SOORT, verdeel } from './inrichting.js';

const NAT = new Set([17, 18, 19, 20]);
/** Straten uit het wegennet (OpenStreetMap of de BAG) waar op de grondkaart nog gras of zand ligt, zoals in een nieuwe wijk: rijbaan met stoep. Na `klassen`; geeft de namen, en dan moeten de klassen opnieuw */
export function straatErbij(K, O) {
  const bij = [],
    namen = new Set(),
    los = (x, y) => {
      if (NAT.has(K.op(x, y))) return false;
      for (let i = 0; i < 8; i++) for (const d of [0, 2.5, 5]) if (HARD.has(K.op(x + Math.cos(i * 0.785) * d, y + Math.sin(i * 0.785) * d))) return false; // prettier-ignore
      return true;
    };
  for (const w of O) {
    const t = w.tags || {},
      k = SOORT[t.highway];
    if (w.type !== 'way' || !w.p || !(k <= 5) || !(t.name || k < 4) || t.area === 'yes' || (t.tunnel && t.tunnel !== 'no') || (t.bridge && t.bridge !== 'no') || +t.layer < 0) continue; // prettier-ignore
    const q = verdeel(w.p, 2);
    let r = [];
    for (let i = 0; i <= q.length; i += 2) {
      if (i < q.length && los(q[i], q[i + 1])) {
        // een stukje eerder beginnen, zodat de nieuwe straat op de bestaande aansluit
        if (!r.length && i) for (let j = Math.max(0, i - 6); j < i; j += 2) r.push(q[j], q[j + 1]);
        r.push(q[i], q[i + 1]);
      } else if (r.length) {
        for (let j = i; j < Math.min(q.length, i + 6); j += 2) r.push(q[j], q[j + 1]);
        if (r.length >= 18) {
          bij.push([r, k]);
          if (t.name) namen.add(t.name);
        }
        r = [];
      }
    }
  }
  if (!bij.length) return [];
  const N = [];
  for (const breed of [1, 0])
    for (const [r, k] of bij) {
      const b = k < 3 ? 3.2 : k === 3 ? 2.8 : 2.5;
      if (breed && k < 3) continue;
      for (const R of strook(r, b + (breed ? 1.8 : 0))) N.push({ R, k: breed ? 5 : k < 4 ? 1 : 2, n: 0, vast: 1, kl: breed ? [152, 150, 144] : k < 4 ? [104, 104, 106] : [142, 122, 110], ho: 0 }); // prettier-ignore
    }
  const i = K.vl.findIndex(v => v.n === 0 && v.k === 18);
  K.vl.splice(i < 0 ? K.vl.length : i, 0, ...N);
  return [...namen];
}

/** soort winkel in het spel (wereld/shops.js) bij wat OpenStreetMap zegt */
const SHOP = {
  supermarket: 'super', convenience: 'super', greengrocer: 'super', deli: 'super', bakery: 'bakker', pastry: 'bakker', butcher: 'slager', seafood: 'slager', cheese: 'kaas', alcohol: 'slijter', wine: 'slijter', beverages: 'slijter', confectionery: 'snoep', chocolate: 'snoep', tea: 'thee', coffee: 'koffie',
  clothes: 'kleding', fashion: 'kleding', boutique: 'kleding', shoes: 'schoenen', bag: 'tassen', jewelry: 'juwelier', watches: 'juwelier', optician: 'optiek', hearing_aids: 'hoor', hairdresser: 'kapper', beauty: 'schoonheid', cosmetics: 'parfum', perfumery: 'parfum', chemist: 'drogist', drugstore: 'drogist', medical_supply: 'drogist',
  florist: 'bloemen', garden_centre: 'bloemen', books: 'boeken', newsagent: 'boeken', stationery: 'kaarten', electronics: 'elektro', computer: 'elektro', hifi: 'elektro', appliance: 'elektro', mobile_phone: 'telefoon', sports: 'sport', outdoor: 'buiten', bicycle: 'fietsen', furniture: 'wonen', interior_decoration: 'wonen', carpet: 'wonen', curtain: 'wonen', kitchen: 'wonen', bed: 'bed', houseware: 'koken',
  doityourself: 'bouw', hardware: 'bouw', paint: 'bouw', toys: 'speelgoed', pet: 'dieren', gift: 'cadeau', travel_agency: 'reis', second_hand: 'kringloop', charity: 'kringloop', variety_store: 'discount', department_store: 'warenhuis', car: 'garage', car_repair: 'garage', tyres: 'garage', motorcycle: 'garage', shoe_repair: 'schoenmaker', tailor: 'naai', dry_cleaning: 'naai', tattoo: 'nagels', nails: 'nagels',
}; // prettier-ignore
const PLEK = { restaurant: 'eten', fast_food: 'snack', cafe: 'koffie', pub: 'kroeg', bar: 'kroeg', ice_cream: 'ijs', pharmacy: 'drogist', bank: 'bank', cinema: 'theater', theatre: 'theater', library: 'bieb', post_office: 'servicepunt', dentist: 'zorg', doctors: 'zorg', clinic: 'zorg' }; // prettier-ignore
const STOEP = new Set([1, 2, 3, 4, 5, 6, 7, 9, 14, 15, 16]);
/** Puien voor de winkels en de horeca in dit vak, in de vorm van winkels.json: [nummer, '-', stijl, ax, az, bx, bz, nx, nz, 0, 0, 0, 0, naam, soort, hoogte, grond].
 *  Elke zaak komt aan de gevel die het dichtst bij zijn punt op de kaart ligt en aan een stoep of straat grenst */
export function zaken(K, O, in_) {
  const G = new Map(),
    cel = (x, y) => Math.floor(x / 20) * 100000 + Math.floor(y / 20),
    vol = new Map(),
    uit = [],
    gehad = new Set();
  for (const m of K.muur) {
    const l = Math.hypot(m[2] - m[0], m[3] - m[1]);
    if (l < 3 || m[5] - m[4] < 3) continue;
    const S = new Set();
    for (let s = 0; s <= l; s += 5) S.add(cel(m[0] + ((m[2] - m[0]) * s) / l, m[1] + ((m[3] - m[1]) * s) / l));
    for (const k of S.add(cel(m[2], m[3]))) (G.get(k) || G.set(k, []).get(k)).push(m);
  }
  for (const e of O) {
    const t = e.tags || {},
      srt = SHOP[t.shop] || PLEK[t.amenity] || (t.shop && !/^(vacant|storage_rental|yes)$/.test(t.shop) ? 'winkel' : null); // prettier-ignore
    if (!srt || !t.name || !e.xy || !in_(...e.xy) || t.level > 0 || t.level < 0) continue;
    const [x, y] = e.xy,
      naam = t.name.slice(0, 34),
      id = naam + Math.round(x / 15) + '_' + Math.round(y / 15);
    if (gehad.has(id)) continue;
    let best = null,
      bs = 18;
    const M = new Set();
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const m of G.get(cel(x + i * 20, y + j * 20)) || []) M.add(m); // prettier-ignore
    for (const m of M) {
      const L = Math.hypot(m[2] - m[0], m[3] - m[1]),
        ux = (m[2] - m[0]) / L,
        uy = (m[3] - m[1]) / L,
        nx = uy,
        ny = -ux,
        s = Math.max(1.5, Math.min(L - 1.5, (x - m[0]) * ux + (y - m[1]) * uy)),
        px = m[0] + ux * s,
        py = m[1] + uy * s,
        d = Math.hypot(px - x, py - y);
      if (d >= bs || K.wie(px + nx * 0.8, py + ny * 0.8) || K.wie(px + nx * 2.2, py + ny * 2.2)) continue;
      let ver = 0;
      while (ver < 9 && !STOEP.has(K.op(px + nx * (ver + 0.7), py + ny * (ver + 0.7)))) ver++;
      const p = d + ver * 1.5 + (Math.abs(K.land.op(px + nx, py + ny) - m[4]) > 1.2 ? 8 : 0);
      if (p < bs) {
        bs = p;
        best = { m, L, ux, uy, nx, ny, s };
      }
    }
    if (!best) continue;
    // de vrije ruimte op deze gevel rond die plek
    const { m, L, ux, uy, nx, ny, s } = best,
      B = vol.get(m) || vol.set(m, []).get(m),
      ruim = Math.min(9, Math.max(3.2, L - 0.3));
    let a = Math.max(0.15, s - ruim / 2),
      b = Math.min(L - 0.15, a + ruim);
    a = Math.max(0.15, b - ruim);
    let dicht = false;
    for (const [c, d] of B) {
      if (s > c && s < d) dicht = true;
      else if (d <= s) a = Math.max(a, d + 0.1);
      else b = Math.min(b, c - 0.1);
    }
    if (dicht || b - a < 2.6) continue;
    B.push([a, b]);
    gehad.add(id);
    const mid = (a + b) / 2,
      w = b - a,
      c = [m[0] + ux * mid + nx * 0.1, m[1] + uy * mid + ny * 0.1],
      g = K.land.op(m[0] + ux * mid + nx, m[1] + uy * mid + ny),
      f = v => Math.round(v * 100) / 100,
      // in het spel wijst z naar het zuiden
      N = [nx, -ny],
      T = [N[1], -N[0]],
      C = [c[0], -c[1]];
    uit.push([e.id % 1e9, '-', 'wijk', f(C[0] + (T[0] * w) / 2), f(C[1] + (T[1] * w) / 2), f(C[0] - (T[0] * w) / 2), f(C[1] - (T[1] * w) / 2), f(N[0] * 100) / 100, f(N[1] * 100) / 100, 0, 0, 0, 0, naam, srt, f(Math.min(4.6, m[5] - g - 0.15)), f(g)]); // prettier-ignore
  }
  return uit;
}

/** Lijnen op sportvelden (voetbal, hockey, tennis, basketbal, korfbal) en tussen parkeervakken; T(x, y) = tegel. Na `grondTegel` */
export function lijnen(K, O, T) {
  let velden = 0;
  const trek = (a, b, w) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(1, Math.ceil(l / 6));
    for (let i = 0; i < n; i++) {
      const p = [0, 1].map(k => a[k] + ((b[k] - a[k]) * i) / n),
        q = [0, 1].map(k => a[k] + ((b[k] - a[k]) * (i + 1)) / n),
        t = T((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
      if (t) streep(K, t, p, q, w, false, [232, 232, 228], 0.13);
    }
  };
  for (const e of O) {
    const t = e.tags || {};
    if (t.leisure !== 'pitch' || !e.p || e.p.length < 8) continue;
    const s = /soccer|american_football|rugby/.test(t.sport || '') ? 'voetbal' : /hockey/.test(t.sport || '') ? 'hockey' : /tennis/.test(t.sport || '') && !/table/.test(t.sport) ? 'tennis' : /basketball|korfball|handball|multi/.test(t.sport || '') ? 'klein' : null; // prettier-ignore
    if (!s) continue;
    const R = e.p.slice(0, -2),
      q = rechthoek(R);
    if (!q || Math.abs(opp(R)) / (q.L * q.B) < 0.8 || q.B < 7 || q.L > 140) continue;
    if (![10, 11, 14, 15, 16, 22].includes(K.op(q.c[0] + (q.u[0] * q.L + q.v[0] * q.B) / 2, q.c[1] + (q.u[1] * q.L + q.v[1] * q.B) / 2))) continue; // prettier-ignore
    const veld = (L, B, ox, oy, br) => {
      // punt in meters vanuit de hoek van het speelveld
      const p = (a, b) => [q.c[0] + q.u[0] * (ox + a) + q.v[0] * (oy + b), q.c[1] + q.u[1] * (ox + a) + q.v[1] * (oy + b)], // prettier-ignore
        lijn = (a, b, c, d) => trek(p(a, b), p(c, d), br),
        vak = (a, b, c, d) => {
          lijn(a, b, c, b);
          lijn(c, b, c, d);
          lijn(c, d, a, d);
          lijn(a, d, a, b);
        },
        boog = (x, y, r, van = 0, tot = 2 * Math.PI) => {
          const n = Math.ceil(((tot - van) * r) / 1.4);
          for (let i = 0; i < n; i++) {
            const [a, b] = [i, i + 1].map(k => van + ((tot - van) * k) / n);
            lijn(x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(b) * r, y + Math.sin(b) * r);
          }
        };
      vak(0, 0, L, B);
      return { lijn, vak, boog };
    };
    velden++;
    if (s === 'voetbal' || s === 'hockey') {
      const rand = q.B > 40 ? 2.5 : 1,
        L = Math.min(105, q.L - 2 * rand),
        B = Math.min(68, q.B - 2 * rand),
        f = Math.min(1, B / 64, L / 96),
        { lijn, vak, boog } = veld(L, B, (q.L - L) / 2, (q.B - B) / 2, 0.12);
      lijn(L / 2, 0, L / 2, B);
      if (s === 'voetbal') {
        boog(L / 2, B / 2, 9.15 * f);
        for (const [d, b] of [
          [16.5, 40.3],
          [5.5, 18.3],
        ]) {
          vak(0, (B - b * f) / 2, d * f, (B + b * f) / 2);
          vak(L - d * f, (B - b * f) / 2, L, (B + b * f) / 2);
        }
      } else {
        lijn(L * 0.25, 0, L * 0.25, B);
        lijn(L * 0.75, 0, L * 0.75, B);
        boog(0, B / 2, 14.6 * f, -Math.PI / 2, Math.PI / 2);
        boog(L, B / 2, 14.6 * f, Math.PI / 2, 1.5 * Math.PI);
      }
    } else if (s === 'tennis') {
      // vaak liggen er meer banen in één vlak: naast elkaar, elk zo'n 17 m breed
      const n = Math.max(1, Math.round((q.L > 45 ? q.L : q.B) / 17.5)),
        dwars = q.L > 45,
        st = (dwars ? q.L : q.B) / n;
      if ((dwars ? q.B : q.L) < 24) continue;
      for (let i = 0; i < n; i++) {
        const LL = 23.77,
          BB = 10.97,
          o = (i + 0.5) * st - BB / 2,
          g = ((dwars ? q.B : q.L) - LL) / 2,
          { lijn } = dwars ? veld(BB, LL, o, g, 0.07) : veld(LL, BB, g, o, 0.07),
          l = (a, b, c, d) => (dwars ? lijn(b, a, d, c) : lijn(a, b, c, d));
        l(0, 1.37, LL, 1.37);
        l(0, BB - 1.37, LL, BB - 1.37);
        l(LL / 2 - 6.4, 1.37, LL / 2 - 6.4, BB - 1.37);
        l(LL / 2 + 6.4, 1.37, LL / 2 + 6.4, BB - 1.37);
        l(LL / 2 - 6.4, BB / 2, LL / 2 + 6.4, BB / 2);
      }
    } else {
      const L = q.L - 1.6,
        B = q.B - 1.6,
        { lijn, vak, boog } = veld(L, B, 0.8, 0.8, 0.07);
      lijn(L / 2, 0, L / 2, B);
      boog(L / 2, B / 2, Math.min(1.8, B / 6));
      if (B > 9) {
        vak(0, B / 2 - 2.45, 5.8, B / 2 + 2.45);
        vak(L - 5.8, B / 2 - 2.45, L, B / 2 + 2.45);
      }
    }
  }
  for (const v of K.vl) {
    if (v.k !== 7 || v.n > 0) continue;
    const q = rechthoek(v.R[0]);
    if (!q || q.B < 4.2 || q.B > 6.4 || q.L < 4.6 || Math.abs(opp(v.R[0])) / (q.L * q.B) < 0.9) continue;
    const n = Math.round(q.L / 2.5);
    for (let i = 1; i < n; i++) {
      const a = (q.L * i) / n,
        p = b => [q.c[0] + q.u[0] * a + q.v[0] * b, q.c[1] + q.u[1] * a + q.v[1] * b],
        t = T(...p(q.B / 2));
      if (t) streep(K, t, p(0.15), p(q.B - 0.15), 0.08, false, [214, 214, 210], 0.03);
    }
  }
  return velden;
}

/** gevelsoort bij het gebruik uit de BAG, in de woorden van panden.js */
export function doelSoort({ doel, n }, m2) {
  const d = doel.split(','),
    is = s => d.includes(s + 'functie');
  if (is('woon')) return n > 3 && n > m2 / 90 ? 'apartments' : null;
  if (is('industrie')) return m2 > 120 ? 'industrial' : 'shed';
  if (is('winkel')) return 'retail';
  if (is('gezondheidszorg') && m2 > 5000) return 'hospital';
  if (is('kantoor') || is('onderwijs') || is('gezondheidszorg') || is('logies') || is('cel')) return 'office';
  if (is('sport')) return 'industrial';
  if (is('bijeenkomst')) return m2 > 250 ? 'office' : null;
  return null;
}
