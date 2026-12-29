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
    /* wegdek alleen aanraken als het bij het dek hoort, of helemaal in de lucht hangt: een hellende weg blijft zo liggen */
    if (op > 0) {
      const opDek = Y.some((y, i) => d[i] !== null && d[i] - vloer(X[i], N[i]) > DOOR && y > d[i] - 0.4);
      if (!opDek && !Y.every((y, i) => y > vloer(X[i], N[i]) + 1.5)) {
        uit.push(...P);
        n--;
        continue;
      }
      /* van vloer tot dek gespannen: zo'n vlak hoort nergens */
      if (opDek && Y.some((y, i) => d[i] !== null && y < vloer(X[i], N[i]) + 0.4)) continue;
    }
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

/** waar je op kunt lopen of rijden */
const BEGAANBAAR = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 14, 15]);

/** de laagste begaanbare vloer van het grondnet op (x, z) vanaf hoogte vanaf, per vak van vier meter opgezocht */
function vloerZoeker(t) {
  let vakken = null;
  const S = new Int16Array(t.grond.v),
    A = new Int8Array(t.grond.v),
    U = new Uint8Array(t.grond.v),
    I = t.grond.ix;
  const hoek = p => [S[p * 8] / 100, -S[p * 8 + 1] / 100, S[p * 8 + 2] / 100],
    cel = v => Math.floor(v / 4);
  return (x, z, vanaf) => {
    if (!vakken) {
      vakken = new Map();
      for (let k = 0; k < I.length; k += 3) {
        if (A[I[k] * 16 + 10] < 64 || !BEGAANBAAR.has(U[I[k] * 16 + 15])) continue;
        const P = [hoek(I[k]), hoek(I[k + 1]), hoek(I[k + 2])],
          xs = P.map(p => p[0]),
          zs = P.map(p => p[1]);
        for (let j = cel(Math.min(...zs)); j <= cel(Math.max(...zs)); j++)
          for (let i = cel(Math.min(...xs)); i <= cel(Math.max(...xs)); i++) {
            const q = j * 1000 + i;
            if (!vakken.has(q)) vakken.set(q, []);
            vakken.get(q).push(P);
          }
      }
    }
    let beste = null;
    for (const [a, b, c] of vakken.get(cel(z) * 1000 + cel(x)) || []) {
      const det = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (!det) continue;
      const l = ((x - a[0]) * (c[1] - a[1]) - (z - a[1]) * (c[0] - a[0])) / det,
        m = ((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])) / det;
      if (l < -0.01 || m < -0.01 || l + m > 1.01) continue;
      const h = a[2] + l * (b[2] - a[2]) + m * (c[2] - a[2]);
      if (h > vanaf - 0.5 && (beste === null || h < beste)) beste = h;
    }
    return beste;
  };
}

/** Snijdt een tong van het dek weg: een punt dat steil naar beneden steekt tot vlak boven een weg, voor de mond van een tunnel.
 *  Onder een echte oprit ligt geen weg, dus die blijft. Haalt ook de vlakken ervan uit het net. Geeft het aantal vierkante meters */
export function tongWeg(t) {
  if (!t.grond || !t.dek) return 0;
  const D = t.dek,
    vloer = vloerZoeker(t),
    weg = [];
  for (let j = 8; j < 244; j++)
    for (let i = 8; i < 244; i++) {
      const d = D[j * 252 + i];
      if (d <= -32000) continue;
      let hoog = false;
      for (let q = -8; q <= 8 && !hoog; q += 4)
        for (let p = -8; p <= 8; p += 4) if (D[(j + q) * 252 + i + p] > d + 150) hoog = true;
      if (!hoog) continue;
      const v = vloer(i - 125.5, j - 125.5, -1e9);
      if (v !== null && d / 100 - v > 0.4 && d / 100 - v < DOOR) weg.push(j * 252 + i);
    }
  if (!weg.length) return 0;
  const gesneden = new Set(weg);
  for (const k of weg) D[k] = -32768;
  const S = new Int16Array(t.grond.v),
    U = new Uint8Array(t.grond.v),
    I = t.grond.ix;
  /* het wegdek, de berm en de onderkant van de tong: elk vlak met een hoek of het midden in een weggesneden meter */
  const TONG = new Set([...WEGDEK, 10, 27]),
    bij = (x, z) =>
      [-0.4, 0.4].some(p =>
        [-0.4, 0.4].some(q => gesneden.has(Math.floor(z + q + 126) * 252 + Math.floor(x + p + 126)))
      );
  for (let k = 0; k < I.length; k += 3) {
    if (!TONG.has(U[I[k] * 16 + 15])) continue;
    const P = [0, 1, 2].map(q => [S[I[k + q] * 8] / 100, -S[I[k + q] * 8 + 1] / 100, S[I[k + q] * 8 + 2] / 100]),
      mid = [0, 1, 2].map(n => (P[0][n] + P[1][n] + P[2][n]) / 3);
    if (![...P, mid].some(p => bij(p[0], p[1]))) continue;
    const v = vloer(mid[0], mid[1], -1e9);
    /* het midden hoog boven de vloer: een hellende weg zelf blijft zo liggen */
    if (v !== null && mid[2] - v > 0.6 && mid[2] - v < DOOR + 0.5) I[k + 1] = I[k + 2] = I[k];
  }
  return weg.length;
}

/** haalt muren weg die dwars voor een tunnelmond staan: onder of vlak bij een dek, met aan beide kanten dezelfde weg.
 *  Een echte keermuur heeft een hoge en een lage kant; deze niet, en je liep er onzichtbaar tegenaan. Geeft ze terug */
export function openMonden(t, ox, oz) {
  if (!t.muur || !t.dek) return [];
  const H = t.hoogte,
    D = t.dek,
    M = t.muur,
    open = [],
    blijf = [];
  /* x, z in spelmaten, gerekend vanaf het midden van de tegel */
  const grond = (x, z) => {
    const c = Math.min(125.999, Math.max(0, (x + 125) / 2 + 0.5)),
      r = Math.min(125.999, Math.max(0, (125 + z) / 2 + 0.5)),
      i = c | 0,
      j = r | 0,
      v = c - i,
      w = r - j,
      k = j * 127 + i;
    return ((H[k] * (1 - v) + H[k + 1] * v) * (1 - w) + (H[k + 127] * (1 - v) + H[k + 128] * v) * w) / 100;
  };
  const doorgang = (x, z) => {
    for (let q = -8; q <= 8; q += 2)
      for (let p = -8; p <= 8; p += 2) {
        const i = Math.floor(x + p + 126),
          j = Math.floor(z + q + 126);
        if (i < 0 || j < 0 || i > 251 || j > 251) continue;
        const d = D[j * 252 + i];
        if (d > -32000 && d / 100 - grond(x + p, z + q) > DOOR) return true;
      }
    return false;
  };
  const vloer = vloerZoeker(t);
  const S = new Int16Array(t.grond.v),
    A = new Int8Array(t.grond.v),
    U = new Uint8Array(t.grond.v),
    I = t.grond.ix;
  for (let k = 0; k < M.length; k += 6) {
    const ax = M[k] - ox,
      az = M[k + 1] - oz,
      bx = M[k + 2] - ox,
      bz = M[k + 3] - oz,
      onder = M[k + 4],
      boven = M[k + 5],
      L = Math.hypot(bx - ax, bz - az),
      mx = (ax + bx) / 2,
      mz = (az + bz) / 2;
    let dicht = true;
    if (L > 0.5 && boven - onder < 4.5 && doorgang(mx, mz)) {
      const nx = (az - bz) / L,
        nz = (bx - ax) / L;
      /* open als op een meter aan allebei de kanten even hoge vloer ligt, vlak boven de voet van de muur */
      const gelijk = [-1, 0, 1].filter(q => {
        const x = mx + (bx - ax) * q * 0.3,
          z = mz + (bz - az) * q * 0.3,
          links = vloer(x + nx, z + nz, onder),
          rechts = vloer(x - nx, z - nz, onder);
        return (
          links !== null && rechts !== null && Math.abs(links - rechts) < 0.35 && Math.min(links, rechts) < onder + 1.4
        );
      });
      /* op twee van de drie plekken even hoog: op de rand van stoep en fietspad scheelt het wel eens */
      dicht = gelijk.length < 2;
    }
    if (dicht) blijf.push(...M.subarray(k, k + 6));
    else open.push([ax, az, bx, bz]);
  }
  /* ook een leuning die op hoofdhoogte boven de weg hangt, doordat het dek daar tot in de tunnelmond zakt */
  if (t.hek) {
    const F = t.hek,
      over = [];
    for (let k = 0; k < F.length; k += 8) {
      const ax = F[k] - ox,
        az = F[k + 1] - oz,
        bx = F[k + 3] - ox,
        bz = F[k + 4] - oz,
        L = Math.hypot(bx - ax, bz - az),
        mx = (ax + bx) / 2,
        mz = (az + bz) / 2,
        voet = (F[k + 2] + F[k + 5]) / 2;
      let hangt = false;
      if (F[k + 7] === 5 && L > 0.5 && doorgang(mx, mz)) {
        const nx = (az - bz) / L,
          nz = (bx - ax) / L,
          links = vloer(mx + nx, mz + nz, -1e9),
          rechts = vloer(mx - nx, mz - nz, -1e9);
        hangt =
          links !== null &&
          rechts !== null &&
          voet - Math.max(links, rechts) > 0.6 &&
          voet - Math.min(links, rechts) < 2.6;
      }
      if (!hangt) over.push(...F.subarray(k, k + 8));
    }
    if (over.length < F.length) t.hek = new Float32Array(over);
  }
  if (!open.length) return open;
  t.muur = new Float32Array(blijf);
  /* en het zichtbare stuk wand dat erbij hoort */
  const s = S,
    a = A,
    u = U,
    ix = I,
    op = (p, x, z) => Math.abs(s[p * 8] / 100 - x) < 0.08 && Math.abs(-s[p * 8 + 1] / 100 - z) < 0.08;
  for (let k = 0; k < ix.length; k += 3) {
    const q = ix[k];
    if (u[q * 16 + 15] !== 27 || Math.abs(a[q * 16 + 10]) > 20) continue;
    if (open.some(([ax, az, bx, bz]) => [0, 1, 2].every(i => op(ix[k + i], ax, az) || op(ix[k + i], bx, bz))))
      ix[k + 1] = ix[k + 2] = q;
  }
  return open.map(([ax, az, bx, bz]) => [ax + ox, az + oz, bx + ox, bz + oz]);
}
