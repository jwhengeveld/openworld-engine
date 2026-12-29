import { MeshoptSimplifier as S, MeshoptEncoder as E } from '../npm/node_modules/meshoptimizer/index.js';
import fs from 'fs';
await S.ready;
await E.ready;
const d = process.argv[2],
  rd = f => {
    const b = fs.readFileSync(d + '/' + f);
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  };
const j = JSON.parse(fs.readFileSync(d + '/j')),
  P = new Float32Array(rd('p')),
  A = new Float32Array(rd('a')),
  L = new Uint8Array(rd('l'));
let T = new Uint32Array(rd('t'));
const log = [];
let cur = T;
j.targets.forEach((t, i) => {
  let o = cur,
    e = 0;
  if (j.flags[i].includes('Abs')) {
    const F = ['ErrorAbsolute', ...j.flags[i].filter(x => x !== 'Abs')];
    let er = j.err[i];
    for (let k = 0; k < 14; k++, er *= 1.35) {
      [o, e] = S.simplifyWithAttributes(cur, P, 3, A, j.k, j.w, L, 0, er, F);
      if (o.length / 3 <= t) break;
    }
  } else if (t * 3 < cur.length) {
    [o, e] = S.simplifyWithAttributes(cur, P, 3, A, j.k, j.w, L, Math.floor(t) * 3, j.err[i], j.flags[i]);
    if (o.length > t * 3 * 1.6 && j.flags[i].includes('Sloppy')) {
      [o, e] = S.simplifySloppy(cur, P, 3, null, Math.floor(t) * 3, j.err[i] * 2);
    }
  }
  log.push(`${t}->${o.length / 3} (${e.toFixed(4)})`);
  if (o.length) cur = o;
  const idx = new Uint32Array(o),
    [rm, n] = E.reorderMesh(idx, true, false),
    inv = new Uint32Array(n),
    out = new Uint32Array(idx.length);
  for (let k = 0; k < rm.length; k++) if (rm[k] !== 0xffffffff) inv[rm[k]] = k;
  for (let k = 0; k < idx.length; k++) out[k] = inv[idx[k]];
  fs.writeFileSync(`${d}/o${i}`, out);
});
console.log(log.join(' '));
