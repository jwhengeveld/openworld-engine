// Denkwerk van de raceauto's: een vloeiende rijlijn over de echte weg, vooruit remmen, inhalen en in de slipstroom hangen.
import { ground, tegelOp, cls, clamp, lerp, angDiff, CLS } from '../../engine/kern/core.js';
const STAP = 2,
  RIJ = new Set([CLS.asphalt, CLS.brick, CLS.parking, CLS.paved, CLS.track]),
  G9 = 9.81;
/** rijlijn uit de hartlijn P [[x, z]…]: elke 2 m een punt met ruimte links en rechts, daarna strakgetrokken binnen die ruimte.
    Geeft x, z, richting h en de snelheid v waarmee je dat punt nog op tijd haalt; rond = het eind sluit aan op het begin.
    klas(x, z) zegt wat er op de grond ligt; de vaste lijnen in lijnen.js zijn hiermee gemaakt met de hele stad geladen */
export function maakLijn(P, rond, klas = cls) {
  const S = [0];
  for (let i = 1; i < P.length; i++) S[i] = S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  const len = S[S.length - 1],
    n = Math.max(8, Math.round(len / STAP)),
    X = new Float64Array(n),
    Z = new Float64Array(n),
    HX = new Float64Array(n),
    HZ = new Float64Array(n),
    L = new Float32Array(n),
    R = new Float32Array(n),
    o = new Float64Array(n),
    h = new Float64Array(n),
    v = new Float32Array(n),
    wr = i => (rond ? (i + n) % n : clamp(i, 0, n - 1));
  for (let i = 0, j = 1; i < n; i++) {
    const s = (i * len) / (rond ? n : n - 1);
    while (j < P.length - 1 && S[j] < s) j++;
    const t = clamp((s - S[j - 1]) / (S[j] - S[j - 1] || 1), 0, 1);
    X[i] = lerp(P[j - 1][0], P[j][0], t);
    Z[i] = lerp(P[j - 1][1], P[j][1], t);
  }
  // haakse knikken in de hartlijn eerst wat ronder, anders kloppen de zijkanten daar niet
  for (let k = 0; k < 6; k++) {
    const a = X.slice(),
      b = Z.slice();
    for (let i = 0; i < n; i++) {
      X[i] = (a[wr(i - 1)] + a[i] * 2 + a[wr(i + 1)]) / 4;
      Z[i] = (b[wr(i - 1)] + b[i] * 2 + b[wr(i + 1)]) / 4;
    }
  }
  const richt = i => {
    const a = wr(i - 2),
      b = wr(i + 2),
      l = Math.hypot(X[b] - X[a], Z[b] - Z[a]) || 1;
    HX[i] = (X[b] - X[a]) / l;
    HZ[i] = (Z[b] - Z[a]) / l;
  };
  // waar rijd je naast de hartlijn? Kies voor alle punten samen de reeks zijstappen die op de rijbaan blijft, ruim van de kant en liefst iets rechts, zonder te slingeren.
  // Zo komt de lijn ook van een middenberm, stoep of fietspad af
  {
    const m = 49,
      E = j => (j - 24) / 2,
      kost = new Float64Array(m),
      nieuw = new Float64Array(m),
      terug = new Uint8Array(n * m),
      op = new Uint8Array(m),
      S2 = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      richt(i);
      for (let j = 0; j < m; j++) op[j] = RIJ.has(klas(X[i] - HZ[i] * E(j), Z[i] + HX[i] * E(j)));
      for (let j = 0; j < m; j++) {
        let vrij = 0;
        while (vrij < 4 && op[j - vrij - 1] && op[j + vrij + 1]) vrij++;
        let b = i ? 1e18 : 0,
          v = j;
        if (i)
          for (let k = Math.max(0, j - 3); k <= Math.min(m - 1, j + 3); k++) {
            const c = kost[k] + (j - k) * (j - k) * 3;
            if (c < b) {
              b = c;
              v = k;
            }
          }
        nieuw[j] = b + (op[j] ? (4 - vrij) * 0.7 + Math.abs(E(j) - 1.5) * 0.12 : 30 + Math.abs(E(j)) * 0.2);
        terug[i * m + j] = v;
      }
      kost.set(nieuw);
    }
    let j = 0;
    for (let k = 1; k < m; k++) if (kost[k] < kost[j]) j = k;
    for (let i = n - 1; i >= 0; i--) {
      S2[i] = E(j);
      j = terug[i * m + j];
    }
    for (let k = 0; k < 4; k++) {
      const a = S2.slice();
      for (let i = 0; i < n; i++) S2[i] = (a[wr(i - 1)] + a[i] * 2 + a[wr(i + 1)]) / 4;
    }
    for (let i = 0; i < n; i++) {
      X[i] -= HZ[i] * S2[i];
      Z[i] += HX[i] * S2[i];
    }
  }
  const ruim = (i, k) => {
    let d = 0;
    while (d < 5.5 && RIJ.has(klas(X[i] - HZ[i] * (d + 0.5) * k, Z[i] + HX[i] * (d + 0.5) * k))) d += 0.5;
    return Math.max(0, d - 1.25);
  };
  for (let i = 0; i < n; i++) {
    richt(i);
    R[i] = ruim(i, 1);
    L[i] = ruim(i, -1);
  }
  const px = i => X[i] - HZ[i] * o[i],
    pz = i => Z[i] + HX[i] * o[i];
  for (const [d, keer] of [
    [12, 60],
    [5, 80],
    [2, 60],
  ])
    for (let k = 0; k < keer; k++)
      for (let i = 0; i < n; i++) {
        const a = wr(i - d),
          b = wr(i + d),
          mx = (px(a) + px(b)) / 2 - X[i],
          mz = (pz(a) + pz(b)) / 2 - Z[i];
        o[i] = clamp(lerp(o[i], -mx * HZ[i] + mz * HX[i], 0.5), -L[i], R[i]);
      }
  // weer gelijk om de twee meter verdelen en de sprongen eruit strijken, zolang een punt daarbij op de weg blijft
  let Q = Array.from({ length: n }, (_, i) => [px(i), pz(i)]);
  const opWeg = (x, z) => RIJ.has(klas(x, z));
  for (let ronde = 0; ronde < 4; ronde++) {
    Q = verdeel(Q, rond);
    const m = Q.length,
      w = i => (rond ? (i + m) % m : clamp(i, 0, m - 1));
    for (let k = 0; k < 16; k++)
      for (let i = 0; i < m; i++) {
        const a = Q[w(i - 1)],
          b = Q[w(i + 1)],
          x = (a[0] + b[0] + Q[i][0] * 2) / 4,
          z = (a[1] + b[1] + Q[i][1] * 2) / 4;
        if (opWeg(x, z)) Q[i] = [x, z];
      }
  }
  // wat nog net over de rand ligt een stukje terug, de buren schuiven mee voor zover zij op de weg blijven
  for (let keer = 0; keer < 4; keer++) {
    Q = verdeel(Q, rond);
    for (let i = 1; i < Q.length - 1; i++) {
      const [x, z] = Q[i];
      if (opWeg(x, z)) continue;
      const a = Q[i - 1],
        b = Q[i + 1],
        d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        rx = -(b[1] - a[1]) / d,
        rz = (b[0] - a[0]) / d;
      for (let e = 0.5; e <= 5; e += 0.5) {
        const k = opWeg(x + rx * e, z + rz * e) ? 1 : opWeg(x - rx * e, z - rz * e) ? -1 : 0;
        if (!k) continue;
        const duw = k * (e + (opWeg(x + rx * k * (e + 0.7), z + rz * k * (e + 0.7)) ? 0.5 : 0));
        for (let j = -5; j <= 5; j++) {
          const q = Q[i + j];
          if (!q) continue;
          const f = duw * (1 - Math.abs(j) / 6),
            nx = q[0] + rx * f,
            nz = q[1] + rz * f;
          if (!j || opWeg(nx, nz)) Q[i + j] = [nx, nz];
        }
        break;
      }
    }
  }
  // een overgebleven haakje (een zigzag van een meter of twee) gaat er altijd uit
  for (let k = 0; k < 12; k++)
    for (let i = 2; i < Q.length - 2; i++) {
      const [a, p, b] = [Q[i - 1], Q[i], Q[i + 1]];
      if (Math.abs(angDiff(Math.atan2(p[1] - a[1], p[0] - a[0]), Math.atan2(b[1] - p[1], b[0] - p[0]))) > 0.45)
        for (let j = i - 1; j <= i + 1; j++)
          Q[j] = [(Q[j - 1][0] + Q[j][0] * 2 + Q[j + 1][0]) / 4, (Q[j - 1][1] + Q[j][1] * 2 + Q[j + 1][1]) / 4];
    }
  Q = verdeel(Q, rond);
  const m = Q.length;
  let lang = 0;
  for (let i = 1; i < m + (rond ? 1 : 0); i++) lang += Math.hypot(Q[i % m][0] - Q[i - 1][0], Q[i % m][1] - Q[i - 1][1]);
  const l = {
    n: m,
    X: Float64Array.from(Q, q => q[0]),
    Z: Float64Array.from(Q, q => q[1]),
    L: new Float32Array(m),
    R: new Float32Array(m),
    o: new Float64Array(m),
    HX: new Float64Array(m),
    HZ: new Float64Array(m),
    len: lang,
    rond,
    stap: lang / m,
  };
  for (let i = 0; i < m; i++) {
    const a = rond ? (i + m - 2) % m : Math.max(0, i - 2),
      b = rond ? (i + 2) % m : Math.min(m - 1, i + 2),
      d = Math.hypot(l.X[b] - l.X[a], l.Z[b] - l.Z[a]) || 1;
    l.HX[i] = (l.X[b] - l.X[a]) / d;
    l.HZ[i] = (l.Z[b] - l.Z[a]) / d;
    const vrij = k => {
      let q = 0;
      while (q < 5.5 && opWeg(l.X[i] - l.HZ[i] * (q + 0.5) * k, l.Z[i] + l.HX[i] * (q + 0.5) * k)) q += 0.5;
      return Math.max(0, q - 1.25);
    };
    l.R[i] = vrij(1);
    l.L[i] = vrij(-1);
  }
  return af(l);
}
/** punten om de twee meter langs de lijn door Q */
function verdeel(Q, rond) {
  const K = rond ? [...Q, Q[0]] : Q,
    S = [0];
  for (let i = 1; i < K.length; i++) S[i] = S[i - 1] + Math.hypot(K[i][0] - K[i - 1][0], K[i][1] - K[i - 1][1]);
  const len = S[S.length - 1],
    n = Math.max(8, Math.round(len / STAP)),
    uit = [];
  for (let i = 0, j = 1; i < n; i++) {
    const s = (i * len) / (rond ? n : n - 1);
    while (j < K.length - 1 && S[j] < s) j++;
    const t = clamp((s - S[j - 1]) / (S[j] - S[j - 1] || 1), 0, 1);
    uit.push([lerp(K[j - 1][0], K[j][0], t), lerp(K[j - 1][1], K[j][1], t)]);
  }
  return uit;
}
/** richting en haalbare snelheid bij een middellijn */
function af(l) {
  const { n, X, Z, rond } = l,
    wr = i => (rond ? (i + n) % n : clamp(i, 0, n - 1)),
    x = X.slice(),
    z = Z.slice(),
    h = new Float64Array(n),
    v = new Float32Array(n);
  const D = i => Math.hypot(x[wr(i + 1)] - x[i], z[wr(i + 1)] - z[i]) || STAP;
  for (let i = 0; i < n; i++) {
    const a = wr(i - 1),
      b = wr(i + 1);
    h[i] = Math.atan2(-(z[b] - z[a]), x[b] - x[a]);
  }
  for (let i = 0; i < n; i++) {
    let k = 0;
    for (const d of [2, 4]) {
      const a = wr(i - d),
        b = wr(i + d);
      k += Math.abs(angDiff(h[a], h[b])) / (d * 2 * STAP) / 2;
    }
    v[i] = clamp(Math.sqrt((1.02 * G9) / Math.max(k, 0.0025)), 6.5, 47);
  }
  for (let r = rond ? 2 : 1; r--;)
    for (let i = n - 1; i >= 0; i--)
      if (rond || i < n - 1) v[i] = Math.min(v[i], Math.sqrt(v[wr(i + 1)] ** 2 + 2 * 8.4 * D(i)));
  return Object.assign(l, { x, z, h, v });
}
/** een vaste lijn uit lijnen.js (x, z, ruimte links, ruimte rechts, hoogte in decimeters, om de vier meter) weer om de twee meter uitzetten */
export function vasteLijn(d, rond) {
  const Q = d.p.split(' ').map(s => s.split(',').map(q => q / 10)),
    m = Q.length,
    n = rond ? m * 2 : m * 2 - 1,
    X = new Float64Array(n),
    Z = new Float64Array(n),
    L = new Float32Array(n),
    R = new Float32Array(n),
    Y = new Float32Array(n),
    HX = new Float64Array(n),
    HZ = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = Q[i >> 1],
      b = i & 1 ? Q[((i >> 1) + 1) % m] : a;
    X[i] = (a[0] + b[0]) / 2;
    Z[i] = (a[1] + b[1]) / 2;
    L[i] = Math.min(a[2], b[2]);
    R[i] = Math.min(a[3], b[3]);
    Y[i] = (a[4] + b[4]) / 2;
  }
  const wr = i => (rond ? (i + n) % n : clamp(i, 0, n - 1));
  for (let i = 0; i < n; i++) {
    const a = wr(i - 2),
      b = wr(i + 2),
      l = Math.hypot(X[b] - X[a], Z[b] - Z[a]) || 1;
    HX[i] = (X[b] - X[a]) / l;
    HZ[i] = (Z[b] - Z[a]) / l;
  }
  return af({
    n,
    X,
    Z,
    Y: Q[0].length > 4 ? Y : null,
    L,
    R,
    o: new Float64Array(n),
    HX,
    HZ,
    len: d.len,
    rond,
    stap: d.len / n,
  });
}
/** waar op de lijn is (x, z)? zoekt vooruit vanaf punt i; geeft het punt */
export function volgPunt(l, x, z, i, ver = 30) {
  let b = i,
    bd = 1e9;
  for (let k = -6; k <= ver; k++) {
    const j = l.rond ? (i + k + l.n) % l.n : clamp(i + k, 0, l.n - 1),
      d = (l.x[j] - x) ** 2 + (l.z[j] - z) ** 2;
    if (d < bd) {
      bd = d;
      b = j;
    }
  }
  return b;
}
/** hoe ver opzij van de hartlijn ligt (x, z) bij punt i */
const opzij = (l, i, x, z) => -(x - l.X[i]) * l.HZ[i] + (z - l.Z[i]) * l.HX[i];
/** één stap denken voor racer c. ander(f): roept f(o) aan voor iedereen in de buurt; voor: meters dat de speler voorligt */
export const hoogteLijn = (l, i, x, z, y) => {
  const h = l.Y?.[i];
  return h === undefined ? ground(x, z, y + 1).h : tegelOp(x, z) ? ground(x, z, h + 1.5).h : h;
};
export function denk(c, l, dt, ander, voor) {
  const was = c.li;
  c.li = volgPunt(l, c.x, c.z, c.li);
  if (l.rond && was > l.n * 0.8 && c.li < l.n * 0.2) c.lap++;
  else if (l.rond && was < l.n * 0.2 && c.li > l.n * 0.8) c.lap--;
  const i = c.li,
    co = Math.cos(c.h),
    si = -Math.sin(c.h),
    v = c.v;
  let volg = 99,
    zuig = false,
    eng = null,
    ed = 1e9;
  ander(o => {
    const dx = o.x - c.x,
      dz = o.z - c.z,
      f = dx * co + dz * si,
      w = -dx * si + dz * co;
    if (Math.abs(w) > 6 || f < -3) return;
    const ov = (o.vx || 0) * co + (o.vz || 0) * si;
    if (f > 3 && f < 15 && Math.abs(w) < 1.4 && ov > 14) zuig = true;
    if (f > 0 && f < 8 + v * 0.75 && Math.abs(w) < 2.3 && ov < v + 1 && f < ed) {
      ed = f;
      eng = { o, f, ov, w };
    }
  });
  // inhalen: kies de kant met de meeste ruimte en blijf daar anderhalve seconde bij
  c.keusT = (c.keusT || 0) - dt;
  if (eng) {
    const j = (i + Math.round(eng.f / l.stap)) % l.n,
      z = opzij(l, Math.min(j, l.n - 1), eng.o.x, eng.o.z),
      rechts = l.R[j] - z,
      links = l.L[j] + z;
    if (c.keusT <= 0) {
      if (Math.max(rechts, links) < 1.7) c.kant = 0;
      else c.kant = rechts > links ? 1 : -1;
      c.keusT = 1.5;
    }
    if (c.kant) c.wijk = z + c.kant * 2.5;
    else if (eng.f < 6 + v * 0.45) volg = Math.max(0, eng.ov * 0.97 + (eng.f - 6) * 0.5);
  } else if (c.keusT <= 0) c.wijk = null;
  const kijk = Math.max(2, Math.round((5 + v * 0.42) / l.stap)),
    j = l.rond ? (i + kijk) % l.n : Math.min(l.n - 1, i + kijk),
    eigen = l.o[j] + (c.laneOff || 0) * clamp((v - 8) / 14, 0, 1) * 0.5,
    wil = clamp(c.wijk ?? eigen, -l.L[j], l.R[j]);
  c.naast = lerp(c.naast ?? opzij(l, i, c.x, c.z), wil, 1 - Math.exp(-dt * 2.2));
  const tx = l.X[j] - l.HZ[j] * c.naast,
    tz = l.Z[j] + l.HX[j] * c.naast,
    dh = angDiff(c.h, Math.atan2(-(tz - c.z), tx - c.x)),
    draai = Math.min(3, 12.5 / Math.max(3.5, v));
  const w = clamp(dh * 3.4, -draai, draai);
  c.h += w * dt;
  c.steer = lerp(c.steer || 0, clamp((w * 3) / Math.max(4, v), -0.5, 0.5), Math.min(1, dt * 9));
  // tempo: eigen karakter, een elastiek op meters en extra vaart in de slipstroom. Ligt de speler ver achter, dan wacht de langzaamste het meest: zo is er altijd iemand om in te halen
  const elastiek = clamp(voor / (voor < 0 ? 800 : 260), -0.3 + (c.pace - 0.94) * 2, 0.1),
    k = c.pace * (1 + elastiek),
    vt = Math.min(l.v[i] * k, volg, 47 * k) * clamp(1.25 - Math.abs(dh) * 0.9, 0.35, 1),
    trek = 7.2 * k * (1 - (v / (50 * k)) ** 2) + (zuig ? 2.2 : 0);
  c.v += clamp(vt - v, -11 * dt, Math.max(0, trek) * dt);
  c.brake = vt < v - 1.5;
  // vast? na twee tellen terug op de lijn
  c.stil = c.v < 2.5 || Math.hypot(c.x - (c.ox ?? c.x), c.z - (c.oz ?? c.z)) < c.v * dt * 0.3 ? (c.stil || 0) + dt : 0;
  c.ox = c.x;
  c.oz = c.z;
  if (c.stil > 2 && !zuig) {
    const q = l.rond ? (i + 3) % l.n : Math.min(l.n - 1, i + 3);
    c.x = l.x[q];
    c.z = l.z[q];
    c.h = l.h[q];
    c.y = hoogteLijn(l, q, c.x, c.z, c.y + 2);
    c.v = 8;
    c.stil = 0;
  }
}
