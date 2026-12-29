// Lopen in een woning: waar kun je staan, hoe kom je van kamer naar kamer, en waar houdt een muur je tegen. Rekenwerk zonder three.js.
import { CEL, celBij, midden } from './omtrek.js';

const R_ = 0.27;
/** afstand van (a, b) tot lijnstuk s, met het dichtste punt */
export function totLijn(a, b, [x0, y0, x1, y1]) {
  const dx = x1 - x0,
    dy = y1 - y0,
    t = Math.min(1, Math.max(0, ((a - x0) * dx + (b - y0) * dy) / (dx * dx + dy * dy || 1))),
    x = x0 + dx * t,
    y = y0 + dy * t;
  return [Math.hypot(a - x, b - y), x, y];
}
const inVak = (a, b, q, e = 0) => Math.abs(a - q.x) < q.w / 2 + e && Math.abs(b - q.z) < q.d / 2 + e;

/** welke cellen vrij zijn om te staan: 1 vrij. muren = lijnstukken, vakken = meubels { x, z, w, d } */
export function loopveld(R, muren, vakken) {
  const v = new Uint8Array(R.cel.length);
  for (let c = 0; c < v.length; c++) {
    if (!R.cel[c]) continue;
    const [a, b] = midden(R, c);
    if (vakken.some(q => !q.dun && inVak(a, b, q, 0.2))) continue;
    if (muren.some(m => totLijn(a, b, m)[0] < R_ - 0.02)) continue;
    v[c] = 1;
  }
  return v;
}
/** alle vrije cellen die je vanaf (a, b) kunt bereiken; de dichtste vrije cel telt als begin */
export function bereik(R, veld, a, b) {
  const s = dichtst(R, veld, a, b),
    af = new Int32Array(veld.length).fill(-1);
  if (s < 0) return af;
  const rij = [s];
  af[s] = 0;
  for (let i = 0; i < rij.length; i++) {
    const c = rij[i];
    for (const q of [c - 1, c + 1, c - R.nx, c + R.nx])
      if (veld[q] === 1 && af[q] < 0) {
        af[q] = af[c] + 1;
        rij.push(q);
      }
  }
  return af;
}
export function dichtst(R, veld, a, b, ver = 1.6) {
  let best = -1,
    bd = ver;
  const n = Math.ceil(ver / CEL),
    i0 = Math.floor((a - R.a0) / CEL),
    j0 = Math.floor((b - R.b0) / CEL);
  for (let j = Math.max(0, j0 - n); j <= Math.min(R.ny - 1, j0 + n); j++)
    for (let i = Math.max(0, i0 - n); i <= Math.min(R.nx - 1, i0 + n); i++) {
      const c = j * R.nx + i;
      if (veld[c] !== 1) continue;
      const [x, y] = midden(R, c),
        d = Math.hypot(x - a, y - b);
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
  return best;
}
/** route van (a, b) naar (c, d) als lijst punten, of null */
export function route(R, veld, a, b, c, d) {
  const af = bereik(R, veld, c, d);
  let s = dichtst(R, veld, a, b);
  if (s < 0 || af[s] < 0) return null;
  const L = [];
  while (af[s] > 0) {
    let v = s;
    for (const q of [s - 1, s + 1, s - R.nx, s + R.nx]) if (af[q] >= 0 && af[q] < af[v]) v = q;
    s = v;
    L.push(midden(R, s));
  }
  // bochten die niets toevoegen eruit
  return L.filter((p, i) => !i || i === L.length - 1 || i % 2 === 0);
}
/** houdt een persoon in de woning: uit muren en meubels, en nooit door de buitenmuur. p = [a, b], oud = laatste goede plek; geeft de nieuwe plek */
export function houdBinnen(R, muren, vakken, p, oud, r = R_) {
  let [a, b] = p;
  for (let ronde = 0; ronde < 3; ronde++) {
    for (const q of vakken) {
      if (q.dun || !inVak(a, b, q, r)) continue;
      const L = q.x - q.w / 2 - r,
        Q = q.x + q.w / 2 + r,
        V = q.z - q.d / 2 - r,
        A = q.z + q.d / 2 + r,
        d = [a - L, Q - a, b - V, A - b],
        m = d.indexOf(Math.min(...d));
      m === 0 ? (a = L) : m === 1 ? (a = Q) : m === 2 ? (b = V) : (b = A);
    }
    for (const m of muren) {
      const [d, x, y] = totLijn(a, b, m);
      if (d >= r || d < 1e-6) continue;
      a = x + ((a - x) / d) * r;
      b = y + ((b - y) / d) * r;
    }
  }
  const c = celBij(R, a, b);
  const door = muren.some(m => kruist(oud[0], oud[1], a, b, m));
  return c < 0 || !R.cel[c] || door ? [...oud] : [a, b];
}
/** snijdt de lijn van (a, b) naar (c, d) lijnstuk m? */
export function kruist(a, b, c, d, [x0, y0, x1, y1]) {
  const z = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  return z(a, b, c, d, x0, y0) * z(a, b, c, d, x1, y1) < 0 && z(x0, y0, x1, y1, a, b) * z(x0, y0, x1, y1, c, d) < 0;
}
