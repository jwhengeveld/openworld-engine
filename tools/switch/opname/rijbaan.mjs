// Legt de hartlijn van een rijweg midden op het asfalt en meet hoeveel ruimte ernaast is. De lijnen komen uit een wegenkaart en de grond uit een
// andere: op smalle wegen schelen die soms een meter, en dan rijdt het verkeer half door de berm.
//   node tools/switch/opname/rijbaan.mjs <ingepakt> <net.json>   meet het verschil, en schrijft niets
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { inflateSync } from 'node:zlib';

const T = 250,
  N = 500,
  RIJDT = new Set([1, 2, 7, 8, 9, 14, 15]), // asfalt, klinkers, parkeervak, grasstenen, inrit, plein, verhard
  GROEN = new Set([10, 11, 12, 13, 16, 17, 23]),
  AUTO = 0.95; // halve breedte van een auto

/** geeft een functie die zegt welke soort grond er op x, z ligt; map = de ingepakte stad */
export function grondsoort(map) {
  const vak = new Map();
  for (const f of fs.readdirSync(path.join(map, 'grond'))) {
    const q = /^(-?\d+)_(-?\d+)\.bin$/.exec(f);
    if (!q) continue;
    const b = inflateSync(fs.readFileSync(path.join(map, 'grond', f)).subarray(8));
    let o = 0;
    for (let s = 0; s < 3; s++) {
      const er = b.readUInt32LE(o);
      o += 4;
      if (!er) continue;
      const n = b.readUInt32LE(o),
        st = b.readUInt32LE(o + 4);
      o += 8;
      if (s === 2) vak.set(`${q[1]}_${q[2]}`, Buffer.from(b.subarray(o, o + n)));
      o += (n * st + 3) & ~3;
    }
  }
  return (x, z) => {
    const tx = Math.floor(x / T),
      ty = Math.floor(-z / T),
      v = vak.get(`${tx}_${ty}`);
    return v ? v[Math.min(N - 1, Math.floor((z + (ty + 1) * T) * 2)) * N + Math.min(N - 1, Math.floor((x - tx * T) * 2))] : 0;
  };
}
const richting = (p, i) => {
  const a = p[Math.max(0, i - 1)],
    b = p[Math.min(p.length - 1, i + 1)],
    L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
  return [(b[0] - a[0]) / L, (b[2] - a[2]) / L];
};
/** de verharding dwars op de weg bij punt i: [van, tot] in meters naast de lijn, of null als er niets bruikbaars ligt */
function strook(soort, p, i) {
  const [dx, dz] = richting(p, i),
    ligt = o => RIJDT.has(soort(p[i][0] - dz * o, p[i][2] + dx * o));
  let m = null;
  for (let o = 0; o <= 2.5 && m === null; o += 0.25) m = ligt(o) ? o : ligt(-o) ? -o : null;
  if (m === null) return null;
  let a = m,
    b = m;
  while (b < m + 7 && ligt(b + 0.25)) b += 0.25;
  while (a > m - 7 && ligt(a - 0.25)) a -= 0.25;
  return b - a < 2.2 || b - a > 9 ? null : [a, b];
}
/** past net.E aan: gewone straten midden op de verharding, met de ruimte die er echt is. Kruisingen blijven waar ze zijn. */
export function rijbanen(net, soort) {
  let n = 0;
  for (const e of net.E) {
    if (!(+e.k >= 2 && +e.k <= 6)) continue;
    const p = e.p,
      S = p.map((q, i) => strook(soort, p, i)),
      weg = [0];
    for (let i = 1; i < p.length; i++) weg.push(weg[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2]));
    // rustig: het gemiddelde met de buren, en naar elke kruising toe terug naar de lijn
    const ruw = S.map(s => (s ? (s[0] + s[1]) / 2 : 0)),
      op = ruw.map((v, i) => {
        const l = i ? ruw[i - 1] : v,
          r = i < p.length - 1 ? ruw[i + 1] : v,
          rand = Math.min(1, weg[i] / 8, (weg.at(-1) - weg[i]) / 8);
        return Math.max(-2.2, Math.min(2.2, (l + 2 * v + r) / 4)) * rand;
      }),
      D = p.map((q, i) => richting(p, i));
    p.forEach((q, i) => {
      q[0] -= D[i][1] * op[i];
      q[2] += D[i][0] * op[i];
      if (S[i]) q[3] = Math.min(q[3], Math.max(AUTO, (S[i][1] - S[i][0]) / 2 - AUTO));
      if (Math.abs(op[i]) > 0.3) n++;
    });
  }
  return n;
}
/** welk deel van de meters een auto met een wiel in het groen rijdt, per wegsoort */
export function inBerm(net, soort) {
  const uit = {};
  for (const e of net.E) {
    if (!(+e.k >= 0 && +e.k <= 6)) continue;
    const u = (uit[e.k] ??= { m: 0, groen: 0 }),
      naast = e.o ? (e.k <= 2 ? 0 : 0.1) : e.k <= 2 ? 1.75 : +e.k === 6 ? 0.9 : 1.4;
    for (let i = 1; i < e.p.length; i++) {
      const [a, b] = [e.p[i - 1], e.p[i]],
        L = Math.hypot(b[0] - a[0], b[2] - a[2]);
      if (!L) continue;
      const dx = (b[0] - a[0]) / L,
        dz = (b[2] - a[2]) / L;
      for (let s = 0.5; s < L; s++)
        for (const kant of e.o ? [1] : [1, -1]) {
          const t = s / L,
            o = kant * Math.min(naast, a[3] + (b[3] - a[3]) * t),
            x = a[0] + (b[0] - a[0]) * t,
            z = a[2] + (b[2] - a[2]) * t;
          u.m++;
          if ([-0.75, 0.75].some(w => GROEN.has(soort(x - dz * (o + w), z + dx * (o + w))))) u.groen++;
        }
    }
  }
  return Object.fromEntries(Object.entries(uit).map(([k, u]) => [k, +((100 * u.groen) / u.m).toFixed(1)]));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [map, f] = process.argv.slice(2),
    net = JSON.parse(fs.readFileSync(f, 'utf8')),
    soort = grondsoort(map);
  console.log('procent met een wiel in de berm, per wegsoort');
  console.log('nu    ', JSON.stringify(inBerm(net, soort)));
  const n = rijbanen(net, soort);
  console.log('straks', JSON.stringify(inBerm(net, soort)), n, 'punten verlegd');
}
