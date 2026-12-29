// De omtrek van een woning: het grondvlak van het pand op een raster van 25 centimeter, gezien vanuit de voordeur. Rekenwerk zonder three.js.
// a = langs de voorgevel, b = het huis in; de voordeur ligt op (0, 0).
export const CEL = 0.25;
const MAX_A = 11,
  MAX_B = 20;

/** leeg raster om de voordeur heen */
export function raster() {
  const nx = (2 * MAX_A) / CEL,
    ny = (MAX_B + 4) / CEL;
  return { nx, ny, a0: -MAX_A, b0: -4, cel: new Uint8Array(nx * ny) };
}
/** het rangnummer van de cel op (a, b), of -1 */
export const celBij = (R, a, b) => {
  const i = Math.floor((a - R.a0) / CEL),
    j = Math.floor((b - R.b0) / CEL);
  return i < 0 || j < 0 || i >= R.nx || j >= R.ny ? -1 : j * R.nx + i;
};
/** het midden van cel c */
export const midden = (R, c) => [R.a0 + ((c % R.nx) + 0.5) * CEL, R.b0 + (Math.floor(c / R.nx) + 0.5) * CEL];

/** vult alle cellen waarvan het midden in een van de driehoeken ligt: [a, b, a, b, a, b] per driehoek */
export function vulDriehoeken(R, D) {
  for (const d of D) {
    const [ax, ay, bx, by, cx, cy] = d,
      opp = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(opp) < 1e-4) continue;
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - R.a0) / CEL)),
      i1 = Math.min(R.nx - 1, Math.floor((Math.max(ax, bx, cx) - R.a0) / CEL)),
      j0 = Math.max(0, Math.floor((Math.min(ay, by, cy) - R.b0) / CEL)),
      j1 = Math.min(R.ny - 1, Math.floor((Math.max(ay, by, cy) - R.b0) / CEL));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const x = R.a0 + (i + 0.5) * CEL,
          y = R.b0 + (j + 0.5) * CEL,
          u = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / opp,
          v = ((cx - bx) * (y - by) - (cy - by) * (x - bx)) / opp,
          w = ((ax - cx) * (y - cy) - (ay - cy) * (x - cx)) / opp;
        if (u >= -1e-6 && v >= -1e-6 && w >= -1e-6) R.cel[j * R.nx + i] = 1;
      }
  }
}
/** houdt alleen de strook a van `van` tot `tot` en b van `voor` tot `diep` over */
export function knip(R, van, tot, voor = -4, diep = MAX_B) {
  for (let c = 0; c < R.cel.length; c++) {
    const [a, b] = midden(R, c);
    if (a < van || a > tot || b < voor || b > diep) R.cel[c] = 0;
  }
}
/** alle cellen die vanaf `start` aan elkaar vast zitten, als `mag(cel)` */
export function vlek(R, start, mag) {
  const gehad = new Uint8Array(R.cel.length),
    rij = [start],
    uit = [];
  gehad[start] = 1;
  while (rij.length) {
    const c = rij.pop(),
      i = c % R.nx;
    uit.push(c);
    for (const [q, ok] of [
      [c - 1, i > 0],
      [c + 1, i < R.nx - 1],
      [c - R.nx, c >= R.nx],
      [c + R.nx, c + R.nx < R.cel.length],
    ])
      if (ok && !gehad[q] && mag(q)) {
        gehad[q] = 1;
        rij.push(q);
      }
  }
  return uit;
}
/** haalt smalle uitsteeksels weg, vult gaten en houdt het stuk over dat aan de voordeur vastzit. Geeft het aantal cellen terug */
export function schoon(R) {
  const { nx, ny } = R,
    oud = R.cel.slice(),
    rand = (A, wil) => {
      const N = new Uint8Array(A.length);
      for (let c = 0; c < A.length; c++) {
        const i = c % nx,
          j = (c / nx) | 0;
        let n = wil;
        for (let y = -2; y <= 2 && n === wil; y++)
          for (let x = -2; x <= 2; x++) {
            const v = i + x < 0 || j + y < 0 || i + x >= nx || j + y >= ny ? 0 : A[c + y * nx + x];
            if (v !== wil) {
              n = v;
              break;
            }
          }
        N[c] = n;
      }
      return N;
    };
  // eerst twee cellen afschaven, dan weer aangroeien: wat smaller is dan een meter verdwijnt
  R.cel = rand(rand(oud, 1), 0);
  const deur = () => {
    let best = -1,
      bd = 1.3;
    for (let c = 0; c < R.cel.length; c++) {
      if (!R.cel[c]) continue;
      const [a, b] = midden(R, c),
        d = Math.hypot(a, b - 0.2);
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    return best;
  };
  let s = deur();
  if (s < 0) {
    R.cel = oud;
    s = deur();
    if (s < 0) return 0;
  }
  const L = vlek(R, s, c => R.cel[c] === 1);
  R.cel.fill(0);
  for (const c of L) R.cel[c] = 1;
  // gaten in het midden (een lichtkoepel, een patio) horen erbij
  const buiten = new Set(vlek({ ...R, cel: R.cel }, nx - 1, c => !R.cel[c]));
  let n = 0;
  for (let c = 0; c < R.cel.length; c++) {
    if (!buiten.has(c)) R.cel[c] = 1;
    n += R.cel[c];
  }
  return n;
}
/** de rand als veelhoek [[a, b], …], met het huis aan de linkerhand; schuine muren blijven schuin, hobbels kleiner dan `slap` meter verdwijnen */
export function veelhoek(R, slap = 0.3) {
  const { nx, ny, cel } = R,
    in_ = (i, j) => i >= 0 && j >= 0 && i < nx && j < ny && cel[j * nx + i] === 1,
    van = new Map();
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      if (!in_(i, j)) continue;
      const zet = (x0, y0, x1, y1) => {
        const k = y0 * (nx + 1) + x0;
        (van.get(k) || van.set(k, []).get(k)).push([x1, y1]);
      };
      if (!in_(i, j - 1)) zet(i, j, i + 1, j);
      if (!in_(i + 1, j)) zet(i + 1, j, i + 1, j + 1);
      if (!in_(i, j + 1)) zet(i + 1, j + 1, i, j + 1);
      if (!in_(i - 1, j)) zet(i, j + 1, i, j);
    }
  let best = [];
  while (van.size) {
    const [k0] = van.keys(),
      L = [];
    let k = k0;
    for (;;) {
      const V = van.get(k);
      if (!V) break;
      const [x, y] = V.pop();
      if (!V.length) van.delete(k);
      L.push([x, y]);
      k = y * (nx + 1) + x;
      if (k === k0) break;
    }
    if (L.length > best.length) best = L;
  }
  if (best.length < 4) return [];
  // beginnen op een echte hoek: het punt dat het verst van het midden ligt
  const mx = best.reduce((s, p) => s + p[0], 0) / best.length,
    my = best.reduce((s, p) => s + p[1], 0) / best.length,
    ver = (x, y) =>
      best.reduce(
        (m, p, i) => (Math.hypot(p[0] - x, p[1] - y) > Math.hypot(best[m][0] - x, best[m][1] - y) ? i : m),
        0
      ),
    a = ver(mx, my),
    P = [...best.slice(a), ...best.slice(0, a)],
    h = P.reduce(
      (m, p, i) =>
        Math.hypot(p[0] - P[0][0], p[1] - P[0][1]) > Math.hypot(P[m][0] - P[0][0], P[m][1] - P[0][1]) ? i : m,
      0
    ),
    recht = L => {
      if (L.length < 3) return L;
      const [x0, y0] = L[0],
        [x1, y1] = L[L.length - 1],
        l = Math.hypot(x1 - x0, y1 - y0) || 1;
      let m = 0,
        bd = 0;
      for (let i = 1; i < L.length - 1; i++) {
        const d = Math.abs((x1 - x0) * (L[i][1] - y0) - (y1 - y0) * (L[i][0] - x0)) / l;
        if (d > bd) {
          bd = d;
          m = i;
        }
      }
      if (bd * CEL <= slap) return [L[0], L[L.length - 1]];
      return [...recht(L.slice(0, m + 1)).slice(0, -1), ...recht(L.slice(m))];
    },
    uit = [...recht(P.slice(0, h + 1)).slice(0, -1), ...recht([...P.slice(h), P[0]]).slice(0, -1)];
  return uit.map(([x, y]) => [R.a0 + x * CEL, R.b0 + y * CEL]);
}
