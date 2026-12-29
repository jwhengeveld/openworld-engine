// Tunnels en onderdoorgangen vrijhouden: niets van het dek erboven hangt in de ruimte eronder.
// De grond van een tegel heeft weinig punten; een punt dat verkeerd bemeten is trekt dan een plafond of wegdek dwars door de buis.

/** zoveel hoogte moet er tussen vloer en dek zitten voor het een doorgang is, en zo dik is het dek */
export const DOOR = 2.4,
  DIK = 0.95;
/** asfalt, fietspad en strepen: die liggen in het echt nooit als een wand in de lucht. Taluds (tegels, gras, ballast) blijven staan */
export const WEGDEK = new Set([1, 3, 4, 26]);

/** maakt de vlakken van t.grond die in een doorgang hangen recht langs het dek. Geeft het aantal driehoeken terug */
export function tunnelVrij(t) {
  if (!t.grond || !t.dek) return 0;
  const s = new Int16Array(t.grond.v),
    a = new Int8Array(t.grond.v),
    u = new Uint8Array(t.grond.v),
    ix = t.grond.ix,
    D = t.dek,
    H = t.hoogte;
  /* x = meters oost, n = meters noord vanaf het midden van de tegel */
  const dek = (x, n) => {
    const i = Math.floor(x + 126),
      j = Math.floor(126 - n);
    let h = -32768;
    for (let q = Math.max(0, j - 1); q <= Math.min(251, j + 1); q++)
      for (let p = Math.max(0, i - 1); p <= Math.min(251, i + 1); p++) h = Math.max(h, D[q * 252 + p]);
    return h > -32000 ? h / 100 : null;
  };
  const vloer = (x, n) => {
    const c = Math.min(125.999, Math.max(0, (x + 125) / 2 + 0.5)),
      r = Math.min(125.999, Math.max(0, (125 - n) / 2 + 0.5)),
      i = c | 0,
      j = r | 0,
      v = c - i,
      w = r - j,
      k = j * 127 + i;
    return ((H[k] * (1 - v) + H[k + 1] * v) * (1 - w) + (H[k + 127] * (1 - v) + H[k + 128] * v) * w) / 100;
  };
  const hangt = (x, n, y) => {
    const d = dek(x, n);
    if (d === null) return false;
    const v = vloer(x, n);
    return d - v > DOOR && y > v + 0.4 && y < d - DIK - 0.15;
  };
  /* waar in een driehoek gekeken wordt: hoeken, midden van de zijden, zwaartepunt en daartussen */
  const KIJK = [];
  for (let i = 0; i <= 6; i++) for (let j = 0; i + j <= 6; j++) KIJK.push([i / 6, j / 6, (6 - i - j) / 6]);
  const driehoek = k => {
    const P = [ix[k], ix[k + 1], ix[k + 2]];
    return {
      P,
      op: a[P[0] * 16 + 10],
      X: P.map(p => s[p * 8] / 100),
      N: P.map(p => s[p * 8 + 1] / 100),
      Y: P.map(p => s[p * 8 + 2] / 100),
    };
  };
  const m = (f, w) => f[0] * w[0] + f[1] * w[1] + f[2] * w[2],
    fout = ({ P, op, X, N, Y }) =>
      (op <= -64 ? u[P[0] * 16 + 15] === 27 : WEGDEK.has(u[P[0] * 16 + 15])) &&
      KIJK.some(w => hangt(m(X, w), m(N, w), m(Y, w)));
  /* een plafond gaat in zijn geheel om: anders vallen er kieren tussen een opgedeeld en een heel stuk */
  const punt = p => `${s[p * 8]},${s[p * 8 + 1]}`,
    groep = new Map(),
    wortel = q => {
      while (groep.get(q) !== q) groep.set(q, (q = groep.get(groep.get(q))));
      return q;
    },
    stuk = [];
  for (let k = 0; k < ix.length; k += 3) {
    if (a[ix[k] * 16 + 10] > -64 || u[ix[k] * 16 + 15] !== 27) continue;
    const K = [0, 1, 2].map(i => punt(ix[k + i]));
    for (const q of K) if (!groep.has(q)) groep.set(q, q);
    for (const q of K) groep.set(wortel(q), wortel(K[0]));
    stuk.push(k);
  }
  const plafonds = new Set();
  for (const k of stuk) if (fout(driehoek(k))) plafonds.add(wortel(punt(ix[k])));
  /* de rest wordt opgedeeld in stukjes van ongeveer anderhalve meter, die elk hun eigen dek volgen */
  const uit = [],
    erbij = [];
  let nv = t.grond.nv,
    n = 0;
  for (let k = 0; k < ix.length; k += 3) {
    const T = driehoek(k),
      { P, op, X, N, Y } = T,
      plafond = op <= -64 && plafonds.has(wortel(punt(P[0])));
    if (!plafond && !fout(T)) {
      uit.push(...P);
      continue;
    }
    n++;
    const d = P.map((p, i) => dek(X[i], N[i]));
    /* van vloer tot dek gespannen: zo'n vlak hoort nergens */
    if (
      op > 0 &&
      Y.some((y, i) => d[i] !== null && y > d[i] - 0.4) &&
      Y.some((y, i) => d[i] !== null && y < vloer(X[i], N[i]) + 0.4)
    )
      continue;
    const lang = Math.max(...[0, 1, 2].map(i => Math.hypot(X[i] - X[(i + 1) % 3], N[i] - N[(i + 1) % 3]))),
      M = plafond ? 8 : Math.max(1, Math.ceil(lang / 1.5)),
      R = [];
    for (let i = 0; i <= M; i++) {
      R[i] = [];
      for (let j = 0; i + j <= M; j++) {
        const w = [(M - i - j) / M, i / M, j / M],
          x = m(X, w),
          z = m(N, w),
          h = dek(x, z),
          y = m(Y, w);
        erbij.push({
          bron: P[w.indexOf(Math.max(...w))],
          x: Math.round(x * 100),
          n: Math.round(z * 100),
          y: Math.round((h === null ? y : op < 0 ? h - DIK : Math.max(y, h)) * 100),
        });
        R[i][j] = nv++;
      }
    }
    for (let i = 0; i < M; i++)
      for (let j = 0; i + j < M; j++) {
        uit.push(R[i][j], R[i + 1][j], R[i][j + 1]);
        if (i + j < M - 1) uit.push(R[i + 1][j], R[i + 1][j + 1], R[i][j + 1]);
      }
  }
  if (!n) return 0;
  const v = new ArrayBuffer(nv * 16),
    U = new Uint8Array(v),
    S = new Int16Array(v);
  U.set(u.subarray(0, t.grond.nv * 16));
  erbij.forEach((p, i) => {
    const q = t.grond.nv + i;
    U.set(u.subarray(p.bron * 16, p.bron * 16 + 16), q * 16);
    S[q * 8] = p.x;
    S[q * 8 + 1] = p.n;
    S[q * 8 + 2] = p.y;
  });
  Object.assign(t.grond, { v, nv, ix: new (nv > 65535 ? Uint32Array : Uint16Array)(uit) });
  return n;
}
