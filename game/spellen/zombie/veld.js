// Looproutes voor de zombies: een raster van 1 m rond de speler met per vakje hoeveel stappen het nog is. Zo lopen ze om hekken en gevels heen en
// duiken ze alleen op waar ze echt vandaan kunnen komen (niet in een gebouw, niet in het water).
import { ground, collide } from '../../engine/kern/core.js';

const N = 112,
  H = N / 2,
  VOL = N * N,
  BUDGET = 700,
  DIK = 0.36,
  SCHEEF = 0.0137; // nooit precies óp een muur meten: die telt dan niet mee
const vak = new Map(); // wereldvakje → hoogte van de vloer, of null als je er niet kunt staan
const tussen = new Map(); // halverwege twee vakjes: staat daar een dun hek tussen?
const vergeet = () => {
  vak.clear();
  tussen.clear();
};
/** kun je van vakje (i, j) naar de buur (i+di, j+dj)? */
function door(i, j, di, dj, y) {
  const a = i * 2 + di,
    b = j * 2 + dj,
    k = ((a + 60000) * 120000 + (b + 60000)) * 4096 + Math.round(y * 4) + 2048;
  /* een lage muur telt van onderaf wel en van bovenaf niet */ let v = tussen.get(k);
  if (v === undefined) tussen.set(k, (v = !collide({ x: a / 2 + 0.5 + SCHEEF, z: b / 2 + 0.5 + SCHEEF }, DIK, y, 1.6)));
  return v;
}
let klaar = { d: new Int16Array(VOL), x: 0, z: 0, n: 0 },
  werk = { d: new Int16Array(VOL), x: 0, z: 0, n: 0 };
const rij = new Int32Array(VOL),
  hoog = new Float32Array(VOL);
let kop = 0,
  staart = 0,
  bezig = false,
  versT = 0;
const BUREN = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

function hoogte(i, j, y) {
  const k = (i + 30000) * 60000 + (j + 30000);
  let h = vak.get(k);
  if (h !== undefined) return h;
  const x = i + 0.5,
    z = j + 0.5,
    g = ground(x, z, y + 1);
  h = (g.c === 17 && !g.deck) || collide({ x: x + SCHEEF, z: z + SCHEEF }, DIK, g.h, 1.6) ? null : g.h;
  vak.set(k, h);
  return h;
}
function begin(px, py, pz) {
  const w = werk;
  w.x = Math.floor(px) - H;
  w.z = Math.floor(pz) - H;
  w.d.fill(-1);
  kop = 0;
  staart = 0;
  const s = H * N + H;
  w.d[s] = 0;
  hoog[s] = py;
  rij[staart++] = s;
  bezig = true;
}
function verder(max) {
  const w = werk,
    d = w.d;
  while (kop < staart && max-- > 0) {
    const c = rij[kop++],
      i = c % N,
      j = (c / N) | 0,
      y = hoog[c],
      wx = w.x + i,
      wz = w.z + j;
    for (let b = 0; b < 8; b++) {
      const [di, dj] = BUREN[b],
        ni = i + di,
        nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue;
      const q = nj * N + ni;
      if (d[q] >= 0) continue;
      const h = hoogte(wx + di, wz + dj, y);
      if (h === null || Math.abs(h - y) > 0.9 || !door(wx, wz, di, dj, h)) continue; // h: de zombie loopt van dáár naar hier
      if (b > 3 && (hoogte(wx + di, wz, y) === null || hoogte(wx, wz + dj, y) === null)) continue; // niet schuin door een hoek heen
      d[q] = d[c] + 1;
      hoog[q] = h;
      rij[staart++] = q;
    }
  }
  if (kop >= staart) {
    w.n = staart;
    werk = klaar;
    klaar = w;
    bezig = false;
  }
}
/** alles vergeten en in één keer opnieuw uitrekenen (bij het begin van een spel) */
export function nieuwVeld(px, py, pz) {
  vergeet();
  versT = 0;
  begin(px, py, pz);
  verder(VOL);
}
export const wisVeld = () => {
  vergeet();
  klaar.n = 0;
  bezig = false;
};
/** elk beeld een stukje; begint opnieuw als de speler is opgeschoven */
export function stapVeld(dt, px, py, pz) {
  versT += dt;
  if (bezig) return verder(BUDGET);
  const verschoven = Math.abs(px - (klaar.x + H + 0.5)) > 1.6 || Math.abs(pz - (klaar.z + H + 0.5)) > 1.6;
  if (versT > 12) {
    versT = 0;
    vergeet();
    begin(px, py, pz);
  } // muren kunnen later geladen zijn
  else if (verschoven || klaar.n < 2) begin(px, py, pz);
}
const bij = (x, z) => {
  const i = Math.floor(x) - klaar.x,
    j = Math.floor(z) - klaar.z;
  return i < 0 || j < 0 || i >= N || j >= N ? -1 : klaar.d[j * N + i];
};
/** aantal stappen (ongeveer meters) tot de speler; -1 als er geen weg is. Wie tegen een muur aan staat telt met het vakje ernaast mee */
export function stappen(x, z) {
  let s = bij(x, z);
  if (s >= 0) return s;
  for (const [di, dj] of BUREN) {
    const t = bij(x + di, z + dj);
    if (t >= 0 && (s < 0 || t < s)) s = t;
  }
  return s < 0 ? -1 : s + 1;
}
export const veldGroot = () => klaar.n;
/** kan iemand in een rechte lijn van a naar b lopen? */
export function rechtdoor(x0, z0, y, x1, z1) {
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.5);
  let oi = Math.floor(x0),
    oj = Math.floor(z0);
  for (let q = 1; q < n; q++) {
    const i = Math.floor(x0 + ((x1 - x0) * q) / n),
      j = Math.floor(z0 + ((z1 - z0) * q) / n);
    if (i === oi && j === oj) continue;
    if (hoogte(i, j, y) === null || !door(oi, oj, i - oi, j - oj, y)) return false;
    oi = i;
    oj = j;
  }
  return true;
}
/** past iemand met zijn hele lijf langs de rechte lijn naar (x1, z1), de eerste ver meters? (paaltjes en boomstammen vallen tussen de vakjes door) */
export function vrij(x0, z0, y, x1, z1, ver = 4) {
  const l = Math.hypot(x1 - x0, z1 - z0),
    n = Math.ceil(Math.min(l, ver) / 0.3);
  for (let q = 1; q <= n; q++) {
    const t = Math.min(1, (q * 0.3) / l);
    if (collide({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t }, 0.28, y, 1.6)) return false;
  }
  return true;
}
const doel = { x: 0, z: 0 };
/** het punt een paar stappen verder op de route naar de speler, zo ver als je er recht heen kunt lopen; null als er geen route is */
export function route(x, z, y) {
  const oi = Math.floor(x) - klaar.x,
    oj = Math.floor(z) - klaar.z;
  let i = oi,
    j = oj,
    ver = false;
  for (let s = 0; s < 3; s++) {
    let best = i >= 0 && j >= 0 && i < N && j < N && klaar.d[j * N + i] >= 0 ? klaar.d[j * N + i] : 1e9,
      bi = 0,
      bj = 0,
      e = 1e9;
    for (const [di, dj] of BUREN) {
      const ni = i + di,
        nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue;
      const v = klaar.d[nj * N + ni];
      if (v < 0 || v > best) continue;
      const a = Math.hypot(ni - H, nj - H);
      if (v < best || ((bi || bj) && a < e)) {
        best = v;
        bi = di;
        bj = dj;
        e = a;
      }
    }
    if (!bi && !bj) break;
    const tx = klaar.x + i + bi + 0.5,
      tz = klaar.z + j + bj + 0.5;
    if (!vrij(x, z, y, tx, tz)) {
      // de bocht niet afsnijden; kan zelfs de eerste stap niet, dan eerst naar het midden van je eigen vakje
      if (ver) break;
      const mx = klaar.x + oi + 0.5,
        mz = klaar.z + oj + 0.5;
      if (oi >= 0 && oj >= 0 && oi < N && oj < N && klaar.d[oj * N + oi] >= 0 && Math.hypot(mx - x, mz - z) > 0.15) {
        doel.x = mx;
        doel.z = mz;
        return doel;
      }
    }
    i += bi;
    j += bj;
    doel.x = tx;
    doel.z = tz;
    ver = true;
  }
  return ver ? doel : null;
}
/** een willekeurig bereikbaar vakje tussen min en max stappen van de speler dat aan de eis voldoet */
export function bereikbaar(min, max, eis) {
  for (let t = 0; t < 260 && klaar.n > 60; t++) {
    const c = (Math.random() * VOL) | 0,
      s = klaar.d[c];
    if (s < min || s > max) continue;
    const i = c % N,
      j = (c / N) | 0,
      x = klaar.x + i + 0.5,
      z = klaar.z + j + 0.5;
    if (eis && !eis(x, z, t)) continue;
    return { x, z, y: vak.get((klaar.x + i + 30000) * 60000 + (klaar.z + j + 30000)) ?? ground(x, z).h };
  }
  return null;
}
