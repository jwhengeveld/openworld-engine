// De ingemeten snelweg (data/snelweg.json, gemaakt met tools/bronnen/snelweg_rws.py) in stukken knippen die getekend kunnen worden. Zonder beeld, dus los te proeven.

/** meters tussen twee punten van een streep of rail */
const STAP = 4,
  /** per streepsoort: breedte, meters streep en meters niets */ STREEP = [
    { breed: 0.2 },
    { breed: 0.12 },
    { breed: 0.15, aan: 3, uit: 9 },
    { breed: 0.45, aan: 1, uit: 3 },
    { breed: 0.15, aan: 0.3, uit: 2.7 },
    { breed: 0.45 },
    { breed: 0.5, tand: true },
  ];
/** rijtje [kop…, x, z, dx, dz, …] in centimeters -> punten [x, z] in meters */
export function punten(r, kop) {
  const L = [];
  let x = 0,
    z = 0;
  for (let i = kop; i < r.length; i += 2) {
    x += r[i];
    z += r[i + 1];
    L.push([x / 100, z / 100]);
  }
  return L;
}
/** punten om de stap meter langs de lijn, met de dwarsrichting (nx, nz) en de afstand s vanaf het begin */
export function verdeeld(L, stap = STAP) {
  const S = [0];
  for (let i = 1; i < L.length; i++) S.push(S[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]));
  const lang = S.at(-1);
  if (lang < 0.05) return [];
  const n = Math.max(1, Math.round(lang / stap)),
    U = [];
  for (let k = 0, i = 1; k <= n; k++) {
    const s = (lang * k) / n;
    while (i < L.length - 1 && S[i] < s) i++;
    const l = S[i] - S[i - 1] || 1,
      t = (s - S[i - 1]) / l,
      [ax, az] = L[i - 1],
      [bx, bz] = L[i];
    U.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t, s, nx: 0, nz: 0 });
  }
  U.forEach((q, i) => {
    const a = U[Math.max(0, i - 1)],
      b = U[Math.min(U.length - 1, i + 1)],
      l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    q.nx = -(b.z - a.z) / l;
    q.nz = (b.x - a.x) / l;
  });
  return U;
}
/** punt op s meter langs de verdeelde lijn U */
const opS = (U, s) => {
  const f = Math.max(0, Math.min(U.length - 1.0001, (s / U.at(-1).s) * (U.length - 1))),
    i = Math.floor(f),
    t = f - i,
    a = U[i],
    b = U[i + 1];
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, nx: a.nx, nz: a.nz, s };
};
/** knipt een lijn waar hij van vak wisselt; roept zet(vak, punten) aan. Aansluitende stukken delen een punt, en een los eind krijgt open: true */
export function perVak(U, vak, zet) {
  let nu = null,
    S = [];
  const klaar = () => S.length > 1 && zet(nu, S);
  U.forEach((q, i) => {
    const k = vak(q.x, q.z);
    if (nu !== null && k !== nu) {
      S.push({ ...q, door: true });
      klaar();
      S = [{ ...q, door: true }];
    } else S.push({ ...q, door: i > 0 && i < U.length - 1 });
    nu = k;
  });
  klaar();
}
/** een streep als stukken { breed, punten } per vak; U = de verdeelde lijn */
export function streep(r, vak, zet, U = verdeeld(punten(r, 2))) {
  const v = STREEP[r[0]] || STREEP[1];
  if (!U.length) return;
  if (!v.aan && !v.tand) return perVak(U, vak, (k, p) => zet(k, { breed: v.breed, niveau: r[1], punten: p }));
  const lang = U.at(-1).s,
    ronde = v.tand ? 0.75 : v.aan + v.uit;
  for (let s = 0; s < lang; s += ronde) {
    const a = opS(U, s),
      b = opS(U, Math.min(lang, s + (v.tand ? 0.5 : v.aan)));
    if (b.s - s > 0.15) zet(vak(a.x, a.z), { breed: v.breed, niveau: r[1], punten: [a, b], tand: v.tand });
  }
}
// ---- vlakken
/** het deel van de veelhoek P waar (x, z)·(ax, az) ≥ d */
function helft(P, ax, az, d) {
  const U = [];
  P.forEach((q, i) => {
    const v = P[(i || P.length) - 1],
      a = v[0] * ax + v[1] * az - d,
      b = q[0] * ax + q[1] * az - d;
    if (a >= 0 !== b >= 0) U.push([v[0] + ((q[0] - v[0]) * a) / (a - b), v[1] + ((q[1] - v[1]) * a) / (a - b)]);
    if (b >= 0) U.push(q);
  });
  return U;
}
/** schuine banen over een verdrijvingsvlak: elke `ronde` meter een baan van `breed` meter */
export function banen(P, breed = 0.6, ronde = 2.4) {
  let l = 0,
    hx = 1,
    hz = 0;
  P.forEach((q, i) => {
    const v = P[(i || P.length) - 1],
      d = Math.hypot(q[0] - v[0], q[1] - v[1]);
    if (d > l) [l, hx, hz] = [d, (q[0] - v[0]) / d, (q[1] - v[1]) / d];
  });
  const ax = (hx - hz) * Math.SQRT1_2,
    az = (hx + hz) * Math.SQRT1_2,
    D = P.map(q => q[0] * ax + q[1] * az),
    U = [];
  for (let d = Math.min(...D) + ronde / 2; d < Math.max(...D); d += ronde) {
    const b = helft(helft(P, ax, az, d), -ax, -az, -(d + breed));
    if (b.length > 2) U.push(b);
  }
  return U;
}
/** pijl op de weg: soort = som van 1 rechtdoor, 2 rechtsaf, 4 linksaf; graden tegen de klok in vanaf het oosten. Geeft veelhoeken [x, z] */
export function pijl([soort, , cx, cz, graden], lang = 7.5) {
  const a = (graden * Math.PI) / 180,
    dx = Math.cos(a),
    dz = -Math.sin(a),
    U = [],
    vorm = L => U.push(L.map(([u, v]) => [cx / 100 + dx * v - dz * u, cz / 100 + dz * v + dx * u]));
  const h = lang / 2,
    kop = soort & 1 ? h - 2.4 : h - 2.2;
  vorm([[-0.075, -h], [0.075, -h], [0.075, kop], [-0.075, kop]]); // prettier-ignore
  if (soort & 1) vorm([[-0.38, kop], [0.38, kop], [0, h]]); // prettier-ignore
  for (const [b, k] of [
    [2, 1],
    [4, -1],
  ])
    if (soort & b) {
      const y = soort & 1 ? -0.6 : kop;
      vorm([[-0.075 * k, y - 0.5], [-0.075 * k, y], [0.55 * k, y + 1.1], [0.55 * k, y + 0.55]]); // prettier-ignore
      vorm([[0.5 * k, y - 0.15], [0.5 * k, y + 1.75], [1.05 * k, y + 1.35]]); // prettier-ignore
    }
  return U;
}
/** het ingemeten portaal dat bij een matrixportaal hoort: begin en eind als meters opzij van (x, z) in richting (rx, rz), of null */
export function poortBij(L, x, z, rx, rz) {
  let best = null,
    bd = 9;
  for (const [half, niveau, ax, az, bx, bz] of L) {
    const l = Math.hypot(bx - ax, bz - az) || 1;
    if (Math.abs(((bx - ax) * rx + (bz - az) * rz) / l) < 0.9) continue;
    const u = (ax / 100 - x) * rx + (az / 100 - z) * rz,
      v = (bx / 100 - x) * rx + (bz / 100 - z) * rz,
      li = Math.min(u, v),
      re = Math.max(u, v),
      m = ((ax + bx) / 200 - x) * -rz + ((az + bz) / 200 - z) * rx,
      d = Math.abs(m) + Math.max(0, li, -re) * 4;
    if (d < bd) {
      bd = d;
      best = { li, re, vooruit: -m, half: !!half, niveau };
    }
  }
  return best;
}
/** de ingemeten matrixborden [niveau, x, z] op dit portaal: meters opzij van (x, z), van links naar rechts */
export const bordenBij = (L, x, z, rx, rz, li, re) =>
  L.map(([, a, b]) => [(a / 100 - x) * rx + (b / 100 - z) * rz, (a / 100 - x) * -rz + (b / 100 - z) * rx])
    .filter(([u, v]) => Math.abs(v) < 2.5 && u > li - 1 && u < re + 1)
    .map(q => q[0])
    .sort((a, b) => a - b)
    .filter((u, i, A) => !i || u - A[i - 1] > 1);
/** Loopt een lijn over het viaduct of eronderdoor? Per punt twee vloeren { t: grond, d: dek of null }; de lijn volgt steeds de vloer die het best aansluit op waar hij vandaan komt.
 *  Met `op` hoort de lijn op het dek, waar er een is. Ligt er nergens een stuk los van een dek, dan beslist `los`. Geeft de hoogte per punt */
export function volgHoogte(V, op, los = op) {
  const U = V.map(v => (op || v.d === null || Math.abs(v.d - v.t) < 0.6 ? (v.d ?? v.t) : null)),
    vul = (i, h) => (U[i] = Math.abs(V[i].d - h) < Math.abs(V[i].t - h) ? V[i].d : V[i].t);
  if (U.every(h => h === null)) return V.map(v => (los ? v.d : v.t));
  for (let i = 1; i < U.length; i++) if (U[i] === null && U[i - 1] !== null) vul(i, U[i - 1]);
  for (let i = U.length - 2; i >= 0; i--) if (U[i] === null) vul(i, U[i + 1]);
  return U;
}
