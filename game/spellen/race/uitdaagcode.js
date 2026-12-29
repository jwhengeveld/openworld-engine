// Een uitdaging in een link: rit en tijden klein verpakken, streng weer uitpakken en afspelen. Zonder scherm en zonder spel (getest in tools/test/los).

/** langer dan dit lezen we niet eens */
const MAX_CODE = 8000,
  MAX_BYTES = 30000,
  /** om de zoveel honderdsten een punt van de rit: het fijnste dat in de link past */
  STAPPEN = [40, 50, 60, 80, 100, 150],
  HALF = 2; // posities in halve meters
/** sneller dan dit (gemiddeld, in m/s: ruim 300 km/u) rijdt niemand een baan */
export const ONMOGELIJK = 85;

/** alleen letters, cijfers en spaties, hooguit veertien tekens */
export const schoonNaam = s =>
  String(s ?? '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{N} ]/gu, '')
    .replace(/ +/g, ' ')
    .trim()
    .slice(0, 14)
    .trim();

const som = B => {
  let h = 2166136261;
  for (const b of B) h = Math.imul(h ^ b, 16777619) >>> 0;
  return h & 0xffff;
};
const b64 = B =>
  btoa(String.fromCharCode(...B))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
const onb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

/** bytes door de (de)comprimeerder van de browser; stopt als er meer uit komt dan `max` */
async function pers(B, Maker, max = MAX_BYTES) {
  const lezer = new Blob([B]).stream().pipeThrough(new Maker('deflate-raw')).getReader(),
    delen = [];
  let n = 0;
  for (;;) {
    const { done, value } = await lezer.read();
    if (done) break;
    if ((n += value.length) > max) {
      lezer.cancel().catch(() => {});
      throw new Error('te groot');
    }
    delen.push(value);
  }
  const uit = new Uint8Array(n);
  let i = 0;
  for (const d of delen) {
    uit.set(d, i);
    i += d.length;
  }
  return uit;
}

function schrijver() {
  const B = [];
  const getal = v => {
    v = Math.max(0, Math.round(v));
    while (v > 127) {
      B.push((v & 127) | 128);
      v = Math.floor(v / 128);
    }
    B.push(v);
  };
  return {
    B,
    getal,
    teken: v => getal(v < 0 ? -v * 2 - 1 : v * 2), // met plus of min
    tekst(s) {
      const t = new TextEncoder().encode(s);
      getal(t.length);
      B.push(...t);
    },
  };
}
function lezer(B) {
  let i = 0;
  const byte = () => {
    if (i >= B.length) throw new Error('te kort');
    return B[i++];
  };
  const getal = (max = 1e9) => {
    let v = 0,
      m = 1;
    for (let k = 0; k < 5; k++, m *= 128) {
      const b = byte();
      v += (b & 127) * m;
      if (b < 128) {
        if (v > max) throw new Error('buiten bereik');
        return v;
      }
    }
    throw new Error('buiten bereik');
  };
  return {
    byte,
    getal,
    teken(max) {
      const v = getal(max * 2);
      return v % 2 ? -(v + 1) / 2 : v / 2;
    },
    tekst(max) {
      const n = getal(max);
      const t = B.slice(i, i + n);
      if (t.length !== n) throw new Error('te kort');
      i += n;
      return new TextDecoder('utf-8', { fatal: true }).decode(t);
    },
    klaar: () => i === B.length,
  };
}

/** de rit [[t, x, y, z, h], ...] om de `dt` seconden, met het laatste punt erbij: [[x, z], ...] in halve meters */
function uitdunnen(samples, dt) {
  const uit = [],
    eind = samples[samples.length - 1][0];
  let j = 0;
  for (let k = 0; k * dt < eind - 0.01; k++) {
    const t = k * dt;
    while (j < samples.length - 2 && samples[j + 1][0] <= t) j++;
    const a = samples[j],
      b = samples[j + 1],
      f = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0] || 1)));
    uit.push([a[1] + (b[1] - a[1]) * f, a[3] + (b[3] - a[3]) * f]);
  }
  const l = samples[samples.length - 1];
  uit.push([l[1], l[3]]);
  return uit.map(p => [Math.round(p[0] * HALF), Math.round(p[1] * HALF)]);
}

function bytes(u, stap) {
  const w = schrijver();
  w.B.push(u.soort === 'kart' ? 2 : 1); // versie van deze opbouw, meteen het soort: 1 straatrace, 2 kartbaan
  w.tekst(u.stad);
  w.tekst(u.baan);
  w.tekst(u.auto);
  w.tekst(schoonNaam(u.naam));
  w.getal(u.tijd * 10);
  w.getal(u.len);
  w.getal(u.tussen.length);
  let was = 0;
  for (const t of u.tussen) {
    const v = Math.max(was, Math.round(t * 10));
    w.getal(v - was);
    was = v;
  }
  w.getal(stap);
  if (stap) {
    const P = uitdunnen(u.samples, stap / 100);
    w.getal(P.length);
    w.teken(P[0][0]);
    w.teken(P[0][1]);
    let dx = 0,
      dz = 0;
    for (let i = 1; i < P.length; i++) {
      const ex = P[i][0] - P[i - 1][0],
        ez = P[i][1] - P[i - 1][1];
      w.teken(ex - dx);
      w.teken(ez - dz);
      dx = ex;
      dz = ez;
    }
  }
  const h = som(w.B);
  w.B.push(h >> 8, h & 255);
  return Uint8Array.from(w.B);
}

async function code(u, stap) {
  const B = bytes(u, stap),
    kaal = 'p' + b64(B);
  if (typeof CompressionStream !== 'function') return kaal;
  try {
    const z = 'z' + b64(await pers(B, CompressionStream));
    return z.length < kaal.length ? z : kaal;
  } catch {
    return kaal; // een browser die deze manier van samenpersen niet kent
  }
}

/** u: { soort?, stad, baan, auto, naam, tijd, len, tussen, samples? } → { code, stap }. Past de rit niet binnen `max` tekens
 *  (of is hij niet volledig), dan gaan alleen de tijden mee en is `stap` 0 */
export async function verpak(u, max = 1900) {
  const S = u.samples,
    heel = S?.length > 2 && S[S.length - 1][0] > u.tijd - 1;
  if (heel)
    for (const stap of STAPPEN) {
      const c = await code(u, stap);
      if (c.length <= max) return { code: c, stap };
    }
  return { code: await code(u, 0), stap: 0 };
}

const NAAMPJE = /^[a-z0-9_-]{1,40}$/i;

/** de uitdaging uit een code, of null als er ook maar iets niet klopt. Gooit nooit */
export async function pakUit(c) {
  try {
    if (typeof c !== 'string' || c.length > MAX_CODE || !/^[pz][A-Za-z0-9_-]{8,}$/.test(c)) return null;
    let B = onb64(c.slice(1));
    if (c[0] === 'z') B = await pers(B, DecompressionStream);
    if (B.length < 8 || som(B.subarray(0, -2)) !== B[B.length - 2] * 256 + B[B.length - 1]) return null;
    const r = lezer(B.subarray(0, -2));
    const soort = [null, 'race', 'kart'][r.byte()];
    if (!soort) return null;
    const stad = r.tekst(40),
      baan = r.tekst(40),
      auto = r.tekst(20),
      naam = r.tekst(60);
    if (!NAAMPJE.test(stad) || !NAAMPJE.test(baan) || !NAAMPJE.test(auto)) return null;
    if (!naam || naam !== schoonNaam(naam)) return null;
    const tienden = r.getal(36000),
      len = r.getal(100000);
    if (tienden < 50 || len < 100) return null;
    const n = r.getal(200),
      tussen = [];
    let was = 0;
    for (let i = 0; i < n; i++) {
      was += r.getal(36000);
      if (was > tienden + 1) return null;
      tussen.push(was / 10);
    }
    const tijd = tienden / 10,
      stap = r.getal(150);
    let rit = null;
    if (stap) {
      if (stap < 20) return null;
      const dt = stap / 100,
        N = r.getal(2000);
      // het aantal punten moet bij de tijd passen
      if (N < 3 || (N - 2) * dt > tijd + 0.2 || (N - 1) * dt < tijd - 1.5) return null;
      let x = r.teken(400000),
        z = r.teken(400000),
        dx = 0,
        dz = 0;
      const P = [[x / HALF, z / HALF]],
        ver = 150 * dt * HALF; // verder dan dit komt niemand tussen twee punten
      for (let i = 1; i < N; i++) {
        dx += r.teken(1000);
        dz += r.teken(1000);
        if (Math.hypot(dx, dz) > ver) return null;
        x += dx;
        z += dz;
        P.push([x / HALF, z / HALF]);
      }
      rit = { dt, P, T: P.map((_, i) => (i === N - 1 ? Math.max(tijd, (i - 1) * dt + 0.01) : i * dt)) };
    }
    if (!r.klaar()) return null;
    return { soort, stad, baan, auto, naam, tijd, len, tussen, rit, onmogelijk: len / tijd > ONMOGELIJK };
  } catch {
    return null;
  }
}

/** waar de auto van de ander is op tijd t: [x, z, i], vloeiend door de punten; na het einde null */
export function opTijd(rit, t) {
  const { T, P } = rit,
    n = P.length;
  if (t > T[n - 1]) return null;
  const i = Math.max(0, Math.min(n - 2, Math.floor(t / rit.dt))),
    h = T[i + 1] - T[i],
    f = Math.max(0, Math.min(1, (t - T[i]) / h)),
    f2 = f * f,
    f3 = f2 * f,
    p = [];
  for (const k of [0, 1]) {
    const m = j => {
      const a = Math.max(0, j - 1),
        b = Math.min(n - 1, j + 1);
      return (P[b][k] - P[a][k]) / (T[b] - T[a]);
    };
    p.push(
      (2 * f3 - 3 * f2 + 1) * P[i][k] +
        (f3 - 2 * f2 + f) * h * m(i) +
        (3 * f2 - 2 * f3) * P[i + 1][k] +
        (f3 - f2) * h * m(i + 1)
    );
  }
  p.push(i);
  return p;
}

/** bij oplopende meters M en tijden T: wanneer was de ander op `m` meter; null voorbij zijn laatste punt */
export function tijdBij(M, T, m) {
  const n = M.length;
  if (!n || m > M[n - 1]) return null;
  if (m <= M[0]) return T[0];
  let a = 0,
    b = n - 1;
  while (b - a > 1) {
    const k = (a + b) >> 1;
    if (M[k] < m) a = k;
    else b = k;
  }
  return T[a] + (T[b] - T[a]) * ((m - M[a]) / (M[b] - M[a] || 1));
}

/** hoe ver iemand langs de baan is, los van poorten en rondetelling. l: { x, z, n, rond, len }, s: de vorige stand, bij de start leeg.
 *  Geeft { i: punt op de baan, p: punten sinds de start (rondes tellen door), m: meters }. Ver naast de baan blijft de stand staan */
export function volgAfstand(l, s, x, z) {
  s ||= { i: 0, p: 0, m: 0 }; // bij de start: punt 0, en op het veld erachter sta je onder nul
  const ver = j => (l.x[j] - x) ** 2 + (l.z[j] - z) ** 2,
    punt = j => (l.rond ? ((j % l.n) + l.n) % l.n : Math.max(0, Math.min(l.n - 1, j))),
    beste = (van, tot) => {
      let b = punt(van);
      for (let k = van + 1; k <= tot; k++) if (ver(punt(k)) < ver(b)) b = punt(k);
      return b;
    };
  let j = beste(s.i - 6, s.i + 60);
  if (ver(j) > 15 ** 2) {
    // afgesneden of teruggezet: staat er elders een punt veel dichterbij, dan ben je daar
    const g = beste(0, l.n - 1);
    if (ver(g) <= 25 ** 2 && ver(g) < ver(j) / 4) j = g;
    else if (ver(j) > 45 ** 2) return s; // ver naast de baan
  }
  let d = j - s.i;
  if (l.rond) {
    d = ((d % l.n) + l.n) % l.n;
    if (d > l.n * 0.75) d -= l.n; // een stukje terug, niet bijna een hele ronde vooruit
  }
  const p = s.p + d;
  return { i: j, p, m: (p / l.n) * l.len };
}
