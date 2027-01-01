// Actuele stadsdata (stand Nu): klok, zon, weer, OV, drukte en matrixborden. Zonder verbinding rijdt alles volgens de dienstregeling.
import { STAD, heeftLaag } from './stad.js';
import { G, json, clamp, lerp, hash2 } from './core.js';
import { setWeather, setSeason, SEASONS } from '../beeld/sky.js';
import { eigenAdres } from './cache.js';
import { t as tekst } from '../taal/index.js';
const P = new URLSearchParams(location.search),
  vraagApi = P.get('api'),
  eigenApi = vraagApi && eigenAdres(vraagApi) ? vraagApi : '';
if (vraagApi && !eigenApi) console.warn('?api= genegeerd: alleen het eigen adres of localhost mag');
const API =
  eigenApi ||
  STAD.liveApi ||
  (/(^|\.)jwh\.app$/.test(location.hostname) && STAD.id === 'nieuwegein'
    ? '/api/'
    : STAD.id === 'nieuwegein'
      ? 'https://nieuwegein.jwh.app/api/'
      : '');
/** aan = de stand Nu; ritten = alles wat nu onderweg is; v = voertuigen met een echte plek */
export const live = {
  aan: false,
  klaar: false,
  ritten: [],
  v: 0,
  druk: 1,
  weer: null,
  weg: null,
  borden: [],
  punten: [],
  nieuws: [],
  t: { ov: 0, weg: 0, weer: 0 },
  haltes: [],
};
// ---------- klok: altijd de tijd in Nederland, ook als de computer ergens anders staat
const schuif = P.get('nu') ? Date.parse(P.get('nu') + (/Z|[+]\d/.test(P.get('nu')) ? '' : '+01:00')) - Date.now() : 0,
  F = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Amsterdam',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
let zone = 0,
  zoneT = -1e15;
const nl = ms => {
  if (Math.abs(ms - zoneT) > 3e5) {
    const q = {};
    for (const p of F.formatToParts(ms)) q[p.type] = +p.value;
    zone = Date.UTC(q.year, q.month - 1, q.day, q.hour, q.minute, q.second) - Math.floor(ms / 1000) * 1000;
    zoneT = ms;
  }
  return ms + zone;
};
const dagNr = l => {
  const d = new Date(l);
  return d.getUTCFullYear() * 1e4 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
};
/** huidige tijdstip in milliseconden, met de ingestelde verschuiving */
export const nu = () => Date.now() + schuif,
  /** aantal seconden sinds middernacht in Nederlandse tijd */
  sec = () => (nl(nu()) % 864e5) / 1000;
/** maakt van s seconden een kloktijd als uu:mm, met e ook de seconden */
export const klok = (s, e) => {
  s = ((Math.floor(s) % 86400) + 86400) % 86400;
  const t = n => String(n).padStart(2, '0');
  return t((s / 3600) | 0) + ':' + t(((s / 60) % 60) | 0) + (e ? ':' + t(s % 60) : '');
};
// ---------- seizoen en zon van vandaag
function seizoen() {
  const l = nl(nu()),
    d = new Date(l),
    n = Math.floor((l - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5),
    m = d.getUTCMonth(),
    B = (2 * Math.PI * (n - 81)) / 364,
    f = (a, b) => clamp((n - a) / (b - a), 0, 1),
    W = live.weer,
    wit = !!W && /sneeuw|winterse/i.test(W.w.join(' ')) && (W.temp ?? 9) < 3;
  Object.assign((SEASONS.nu ||= {}), {
    t: tekst('live.nu'),
    n: [
      'winter',
      'winter',
      'lente',
      'lente',
      'lente',
      'zomer',
      'zomer',
      'zomer',
      'herfst',
      'herfst',
      'herfst',
      'winter',
    ][m],
    dec: ((23.44 * Math.PI) / 180) * Math.sin((2 * Math.PI * (n - 80.7)) / 365.24),
    /* zonnestand: tijdsvereffening en 5,09 graden oosterlengte */ noon:
      12 - 5.09 / 15 + zone / 36e5 - (9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B)) / 60,
    leaf: f(95, 128) * (1 - f(285, 330)),
    aut: n > 200 ? f(262, 300) : n < 60 ? 0.4 : 0,
    spr: f(82, 98) * (1 - f(118, 134)),
    snow: wit ? 1 : 0,
    kerst: n > 339 || n < 7,
  });
  setSeason('nu', !live.klaar);
}
// ---------- weer: gemeten in De Bilt en Lopik-Cabauw
function weer() {
  const W = live.weer;
  if (!W) {
    if (!live.klaar) setWeather('wolken', true);
    return;
  }
  const t = W.w.join(' ').toLowerCase(),
    nat = /onweer|regen|bui|motregen|sneeuw|hagel|neerslag/.test(t) || W.regen > 0.05,
    r = nat
      ? clamp(
          0.35 +
            (W.regen || 0) * 0.35 +
            (/zware|zwaar.*regen$/.test(t) ? 0.3 : 0) -
            (/licht|motregen|kans op/.test(t) ? 0.15 : 0),
          0.25,
          1
        )
      : 0,
    c = /onbewolkt/.test(t)
      ? 0.16
      : /geheel|zwaar/.test(t)
        ? 0.95
        : /half|opklaring/.test(t)
          ? 0.55
          : /licht bewolkt/.test(t)
            ? 0.36
            : 0.7;
  // geen mist uit de meting: in het spel wil je de stad altijd ver kunnen zien
  setWeather(
    {
      name: nat ? 'regen' : c < 0.4 ? 'helder' : c < 0.75 ? 'wolken' : 'bewolkt',
      clouds: nat ? Math.max(0.85, c) : c,
      dens: lerp(0.36, 0.85, c),
      wind: clamp((W.wind ?? 3) / 9, 0.06, 1.3),
      rain: r,
      storm: /onweer/.test(t) ? 1 : 0,
      fog: lerp(0.12, 0.3, c) + 0.25 * r,
    },
    !live.klaar
  );
}
/** temperatuur van het actuele weer als tekst, of leeg zonder gegevens */
export const weerTekst = () => {
  const W = live.weer;
  return W && W.temp !== null ? `${Math.round(W.temp)}°` : '';
};
// ---------- dienstregeling
let O = null,
  bezig = null;
const D = new Map(),
  dicht = {};
/** geeft de ov-lijnen uit de geladen dienstregeling */
export const lijnen = () => O?.lijnen,
  /** geeft de ritpatronen uit de geladen dienstregeling */
  patronen = () => O?.patronen;
// Een stad zonder ov heeft een lege dienstregeling, ook als ze de kaart (met ov.json) van een andere stad leent
const geenOv = () => ({ lijnen: [], haltes: [], patronen: [], dagen: [], diensten: [], ritten: [], tijden: [] });
// na een fout vergeten we de poging, met een halve minuut ertussen
const laad = () =>
  (bezig ||= (STAD.ov ? json('ov') : Promise.resolve(geenOv()))
    .then(o => {
      for (const p of o.patronen) {
        const [l, naar, h, s] = p,
          n = s.length / 3;
        p.L = o.lijnen[l];
        p.naar = naar;
        p.h = h.filter((_, i) => !(i & 1));
        p.d = h.filter((_, i) => i & 1);
        p.x = new Float32Array(n);
        p.z = new Float32Array(n);
        p.s = new Float32Array(n);
        let x = 0,
          z = 0,
          d = 0;
        for (let i = 0; i < n; i++) {
          x += s[i * 3];
          z -= s[i * 3 + 1];
          d += s[i * 3 + 2];
          p.x[i] = x / 10;
          p.z[i] = z / 10;
          p.s[i] = d; /* de afstand staat in hele meters, de plek in decimeters */
        }
        p.i = o.patronen.indexOf(p);
      }
      live.haltes = o.haltes.map(([n, x, y, perron], i) => ({ i, n, x, z: -y, perron, p: [] }));
      for (const p of o.patronen)
        p.h.forEach((h, k) => {
          if (h >= 0) live.haltes[h].p.push([p, k]);
        });
      for (const h of live.haltes) h.lijnen = [...new Set(h.p.map(q => q[0].L[1]))];
      O = o;
      dag();
    })
    .catch(e => {
      setTimeout(() => (bezig = null), 30e3);
      throw e;
    }));
/** dienstregeling ophalen zonder de stand Nu aan te zetten */ export const haalRegeling = () => laad();
/** rijtijden van een gewone rit op dit traject, en hoe vaak het gereden wordt */ export function rijtijden(p) {
  const r = O.ritten,
    N = new Map();
  for (let j = 0; j < r.length; j += 5) if (r[j] === p.i) N.set(r[j + 1], (N.get(r[j + 1]) || 0) + 1);
  let b = 0,
    m = 0,
    som = 0;
  for (const [t, n] of N) {
    som += n;
    if (n > m) {
      m = n;
      b = t;
    }
  }
  const { A, V } = profiel(p, b);
  return { A, V, ritten: som };
}
/** aankomst en vertrek per halte. De dienstregeling staat in hele minuten; de tijden schuiven binnen die minuut zo dat het tempo gelijkmatig is */
function profiel(p, t) {
  const k = p.i * 4096 + t;
  if (dicht[k]) return dicht[k];
  const T = O.tijden[t],
    n = p.d.length,
    V = new Float64Array(n),
    A = new Float64Array(n),
    tram = p.L[2] === 'tram',
    H = tram ? 24 : 11;
  for (let i = 0; i < n; i++) V[i] = T[i * 2 + 1] + (i ? 30 : 0);
  for (let r = 0; r < 60; r++)
    for (let i = 1; i < n; i++) {
      const a =
        i < n - 1
          ? V[i - 1] + ((V[i + 1] - V[i - 1]) * (p.d[i] - p.d[i - 1])) / Math.max(1, p.d[i + 1] - p.d[i - 1])
          : V[i];
      V[i] = clamp(a, T[i * 2 + 1], T[i * 2 + 1] + 59);
    }
  A[0] = V[0] - 60;
  for (let i = 1; i < n; i++)
    A[i] = i === n - 1 ? V[i] : Math.max(V[i - 1] + (V[i] - V[i - 1]) * 0.62, V[i] - H - (T[i * 2 + 1] - T[i * 2]));
  return (dicht[k] = { A, V });
}
/** alle ritten van een dag; buiten de geldige periode telt de laatste dag met dezelfde weekdag */
function dagLijst(l) {
  const n = dagNr(l);
  if (D.has(n)) return D.get(n);
  let i = O.dagen.findIndex(d => +d === n);
  if (i < 0) {
    const w = new Date(l).getUTCDay();
    for (let k = O.dagen.length - 1; k >= 0 && i < 0; k--) {
      const q = String(O.dagen[k]);
      if (new Date(Date.UTC(+q.slice(0, 4), q.slice(4, 6) - 1, +q.slice(6))).getUTCDay() === w) i = k;
    }
  }
  const b = 1n << BigInt(i),
    M = O.diensten.map(h => (BigInt('0x' + h) & b) > 0n),
    R = [],
    r = O.ritten;
  for (let j = 0; j < r.length; j += 5)
    if (M[r[j + 4]]) {
      const p = O.patronen[r[j]];
      R.push({
        k: n + ':' + p.L[0] + ':' + r[j + 3],
        p,
        pr: r[j + 1],
        t0: r[j + 2],
        nr: r[j + 3],
        id: hash2(r[j + 3], p.i),
        v: 0,
        doel: 0,
        live: false,
        wagen: '',
        uit: false,
        i: 0,
        d: 0,
        x: 0,
        z: 0,
        h: 0,
      });
    }
  R.sort((a, b) => a.t0 - b.t0);
  R.op = new Map(R.map(q => [q.k, q]));
  D.set(n, R);
  return R;
}
let NU = 0,
  vandaag = [],
  gister = [];
function dag() {
  const l = nl(nu()),
    n = dagNr(l);
  if (NU === n || !O) return;
  NU = n;
  vandaag = dagLijst(l);
  gister = dagLijst(l - 864e5);
  for (const k of D.keys()) if (D.get(k) !== vandaag && D.get(k) !== gister) D.delete(k);
}
const alle = f => {
  const s = sec();
  for (const r of vandaag) f(r, s);
  for (const r of gister) if (r.t0 > 72e3) f(r, s + 86400);
};
/** plek langs de lijn op dit moment: d meter, tempo v, volgende of huidige halte i, stil = staat aan de halte, weg = seconden tot vertrek */
export function stand(r, o = r) {
  const T = (r.T ||= profiel(r.p, r.pr)),
    { A, V } = T,
    d = r.p.d,
    n = d.length,
    t = sec() + (r.gister ? 86400 : 0) - r.t0 - r.v;
  o.t = t;
  if (t < V[0]) {
    o.d = d[0] + Math.min(0, t - V[0] + 28) * 9;
    o.tempo = o.d < d[0] ? 9 : 0;
    o.i = 0;
    o.stil = o.d >= d[0];
    o.weg = V[0] - t;
    return o;
  }
  if (t >= A[n - 1]) {
    const u = Math.max(0, t - A[n - 1] - 25);
    o.d = d[n - 1] + u * 9;
    o.tempo = u ? 9 : 0;
    o.i = n - 1;
    o.stil = !u;
    o.weg = u ? 0 : 25 - (t - A[n - 1]);
    o.op = true;
    return o;
  }
  let i = clamp(o.i || 0, 0, n - 2);
  while (i > 0 && t < V[i]) i--;
  while (i < n - 2 && t >= V[i + 1]) i++;
  o.op = false;
  const e = d[i + 1];
  if (t >= A[i + 1]) {
    o.d = e;
    o.tempo = 0;
    o.i = i;
    o.nx = i + 1;
    o.stil = true;
    o.weg = V[i + 1] - t;
    return o;
  }
  const S = e - d[i],
    X = A[i + 1] - V[i],
    ta = Math.min(9, X * 0.3),
    m = S / (X - ta),
    q = t - V[i],
    u = X - q;
  o.d = d[i] + (q < ta ? ((0.5 * m) / ta) * q * q : u < ta ? S - ((0.5 * m) / ta) * u * u : m * (q - ta / 2));
  o.tempo = q < ta ? (m * q) / ta : u < ta ? (m * u) / ta : m;
  o.i = i;
  o.nx = i + 1;
  o.stil = false;
  o.weg = 0;
  return o;
}
/** punt op de rijlijn, d meter na het begin */
export function punt(p, d, o = {}) {
  const S = p.s;
  let a = 0,
    b = S.length - 1;
  if (d <= S[0]) b = 1;
  else if (d >= S[b]) a = b - 1;
  else
    while (b - a > 1) {
      const m = (a + b) >> 1;
      S[m] <= d ? (a = m) : (b = m);
    }
  const u = (d - S[a]) / (S[b] - S[a] || 1),
    dx = p.x[b] - p.x[a],
    dz = p.z[b] - p.z[a];
  o.x = p.x[a] + dx * u;
  o.z = p.z[a] + dz * u;
  o.h = Math.atan2(-dz, dx);
  return o;
}
/** komende vertrekken van een of meer haltes, met vertraging: [{ r, t (seconden vanaf nu), uit }] */
export function vertrek(H, n = 4, max = 5400) {
  const L = [],
    z = new Set(H.flatMap(h => h.p.map(q => q[0])));
  if (!z.size) return L;
  alle((r, s) => {
    if (!z.has(r.p) || r.t0 - s > max || r.t0 - s < -7200) return;
    r.gister = s >= 86400;
    for (const h of H)
      for (const [p, k] of h.p) {
        if (p !== r.p || k === p.d.length - 1) continue;
        const t = r.t0 + (r.T ||= profiel(r.p, r.pr)).V[k] + r.v - s;
        if (t > -12 && t < max) L.push({ r, t, uit: r.uit, h, plan: r.t0 + O.tijden[r.pr][k * 2 + 1] });
      }
  });
  return L.sort((a, b) => a.t - b.t).slice(0, n);
}
// ---------- wat er nu echt rijdt
const rd = (la, lo) => {
  const a = 0.36 * (la - 52.1551744),
    b = 0.36 * (lo - 5.38720621);
  return [
    155000 +
      190094.945 * b -
      11832.228 * a * b -
      114.221 * a * a * b -
      32.391 * b ** 3 -
      0.705 * a -
      2.34 * a ** 3 * b -
      STAD.rd[0],
    -(
      463000 +
      309056.544 * a +
      3638.893 * b * b +
      73.077 * a * a -
      157.984 * a * b * b +
      59.788 * a ** 3 +
      0.433 * b -
      STAD.rd[1]
    ),
  ];
};
/** echte plek verwerken: de gemelde vertraging, bijgesteld met waar het voertuig op dat tijdstip werkelijk was */
function meet(r, ver, x, z, ts) {
  const s = nl(ts * 1000),
    t = (s - Date.UTC(r.p && Math.floor(r.dag / 1e4), (Math.floor(r.dag / 100) % 100) - 1, r.dag % 100)) / 1000 - r.t0,
    p = r.p,
    { A, V } = (r.T ||= profiel(p, r.pr));
  let b = 45,
    D = -1;
  for (let i = 0; i < p.x.length - 1; i++) {
    const dx = p.x[i + 1] - p.x[i],
      dz = p.z[i + 1] - p.z[i],
      u = clamp(((x - p.x[i]) * dx + (z - p.z[i]) * dz) / (dx * dx + dz * dz || 1), 0, 1),
      e = Math.hypot(p.x[i] + dx * u - x, p.z[i] + dz * u - z);
    if (e < b) {
      b = e;
      D = lerp(p.s[i], p.s[i + 1], u);
    }
  }
  let v = ver;
  if (D >= 0) {
    const n = p.d.length;
    let k = p.d.findIndex(d => Math.abs(d - D) < 38),
      a,
      c;
    if (k >= 0) {
      a = t - V[k];
      c = k ? t - A[k] : 9e9;
    } else {
      k = p.d.findIndex(d => d > D);
      if (k > 0) a = c = t - lerp(V[k - 1], A[k], clamp((D - p.d[k - 1]) / (p.d[k] - p.d[k - 1]), 0, 1));
    }
    if (a !== undefined && Math.abs(clamp(ver, a, c) - ver) < 240) v = clamp(ver, a, c);
  }
  r.doel = clamp(v, t < 0 ? 0 : -90, 5400);
  if (!r.live) r.v = r.doel;
  r.live = true;
  r.gezien = nu();
}
async function haal(n, s) {
  if (P.has('offline') || !API) return null;
  try {
    const r = await fetch(API + n + '/', { signal: AbortSignal.timeout?.(15000) });
    if (!r.ok) throw Error(r.status);
    const j = await r.json();
    if (j.fout) throw Error(j.fout);
    live.t[n] = nu();
    live.fout = 0;
    return j;
  } catch (e) {
    live.fout = (live.fout || 0) + 1;
    return null;
  } finally {
    volgende[n] = Date.now() + s * 1000 * Math.min(8, 1 + (live.fout || 0));
  }
}
const volgende = { ov: 0, weg: 0, weer: 0 },
  pak = {
    ov: async () => {
      const j = await haal('ov', 45);
      if (!j || !O) return;
      for (const r of [...vandaag, ...gister]) r.uit = false;
      let n = 0;
      const zoek = (l, nr, dg) => {
        const d = +String(dg).replaceAll('-', ''),
          r = D.get(d)?.op.get(d + ':' + l + ':' + nr);
        if (r) r.dag = d;
        return r;
      };
      for (const [l, nr, ver, la, lo, ts, w, dg] of j.v) {
        const r = zoek(l, nr, dg);
        if (!r) continue;
        n++;
        r.wagen = w;
        const [x, z] = rd(la, lo);
        meet(r, ver, x, z, ts);
        r.ex = x;
        r.ez = z;
      }
      for (const [l, nr, dg] of j.x) {
        const r = zoek(l, nr, dg);
        if (r) r.uit = true;
      }
      live.v = n;
      live.nieuws = j.n || [];
    },
    weer: async () => {
      const j = await haal('weer', 240);
      if (!j) return;
      live.weer = j;
      weer();
      seizoen();
    },
    weg: async () => {
      const j = await haal('weg', 50);
      if (!j) return;
      live.borden = j.b;
      live.punten = j.p;
      const h = sec() / 3600,
        som = j.p.reduce((a, q) => a + (q ? q[0] : 0), 0),
        n = j.p.filter(Boolean).length || 1;
      /* gemiddeld per meetpunt: spits ±3000, nacht ±200 voertuigen per uur */ live.druk = clamp(
        som / n / 2100,
        0.1,
        1.35
      );
      live.uurDruk = h;
    },
  };
/** drukte zonder metingen: het gewone verloop van een dag */
const gewoon = () => {
  const h = sec() / 3600,
    w = new Date(nl(nu())).getUTCDay() % 6 === 0,
    b = (m, s) => Math.exp(-(((h - m) / s) ** 2));
  return clamp(
    w
      ? 0.08 + 0.8 * b(14.5, 4)
      : 0.07 + 0.85 * b(8.2, 1.3) + 0.95 * b(17, 1.7) + 0.55 * b(12.6, 3.2) + 0.18 * b(20.5, 1.8),
    0.06,
    1.2
  );
};
/** drukte op de weg: actueel bij verse gegevens, anders geschat, zonder live 1 */
export const wegDruk = () => (live.aan ? (nu() - live.t.weg < 6e5 ? live.druk : gewoon()) : 1);
/** snelheid (m/s) die nu op de snelweg bij deze plek gemeten wordt, of null */
export function wegTempo(x, z) {
  if (!live.weg || !live.punten.length) return null;
  let b = null,
    bd = 700;
  live.weg.punten.forEach((p, i) => {
    const q = live.punten[i],
      d = Math.hypot(p[0] - x, -p[1] - z);
    if (q && q[1] > 0 && d < bd) {
      bd = d;
      b = q[1];
    }
  });
  return b === null ? null : b / 3.6;
}
let tik = 0,
  minuut = 0;
const wacht = [];
/** f() zodra de stand verandert */ export const bijLive = f => wacht.push(f);
/** zet de stand met actuele stadsdata aan of uit en meldt dat aan luisteraars */
export async function zetLive(aan) {
  if (live.aan === aan) return;
  live.aan = aan;
  if (aan) {
    live.klaar = false;
    G.hour = sec() / 3600;
    seizoen();
    weer();
    setTimeout(() => (live.klaar = true), 9e3);
    if (!live.weg && heeftLaag('weg'))
      json('weg')
        .then(j => (live.weg = j))
        .catch(() => {});
    await laad().catch(e => console.warn('Geen dienstregeling', e));
    if (!live.aan) return;
    for (const n in volgende) if (volgende[n] < Date.now()) pak[n]();
    tel(0);
  } else {
    live.ritten = [];
    for (const r of [...vandaag, ...gister]) r.tram = r.car = null;
  }
  for (const f of wacht) f(aan);
}
function tel(dt) {
  const L = [];
  alle((r, s) => {
    r.gister = s > 86400;
    const e = r.T ? r.T.A[r.p.d.length - 1] : O.tijden[r.pr].at(-1),
      t = s - r.t0 - r.v;
    if (r.uit || t < -150 || t > e + 240) return;
    stand(r);
    punt(r.p, r.d, r);
    L.push(r);
  });
  live.ritten = L;
}
/** elk beeld */
export function updateLive(dt) {
  if (!live.aan) return;
  G.hour = sec() / 3600;
  for (const r of live.ritten)
    if (r.v !== r.doel) {
      const e = r.doel - r.v;
      r.v = Math.abs(e) < 0.05 ? r.doel : r.v + clamp(e, -0.45 * dt, 0.8 * dt);
    }
  if (document.hidden) return;
  if (!O) {
    if (!bezig) laad().catch(e => console.warn('Geen dienstregeling', e));
    return;
  }
  if ((tik -= dt) < 0) {
    tik = 0.5;
    dag();
    tel(0.5);
    const t = Date.now();
    for (const n in volgende)
      if (volgende[n] < t) {
        volgende[n] = t + 6e4;
        pak[n]();
      }
  }
  if ((minuut -= dt) < 0) {
    minuut = 300;
    seizoen();
  }
}
/** seconden tot het vertrek van halte m van een rit, met vertraging */
export const totVertrek = (r, m) => (r.T ||= profiel(r.p, r.pr)).V[m] + r.t0 + r.v - sec() - (r.gister ? 86400 : 0);

/** wat er nu werkelijk live is, voor bij de instellingen */
export function liveTekst() {
  const vers = (n, s) => nu() - live.t[n] < s * 1000,
    L = [],
    n = live.ritten.length;
  if (STAD.ov || n)
    L.push(
      vers('ov', 240)
        ? tekst('live.echt', { n: live.v })
        : n
          ? STAD.ovTijden === 'geschat'
            ? tekst('live.geschat')
            : tekst('live.dienst')
          : tekst('live.geenOv')
    );
  if (vers('weer', 1800)) L.push(tekst('live.weer'));
  if (vers('weg', 600)) L.push(tekst('live.weg'));
  return L.length ? (vers('ov', 240) ? 'Live: ' : '') + L.join(', ') + '.' : tekst('live.klok');
}
