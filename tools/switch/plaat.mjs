// Platen voor de videokaart: verkleinen (mipmaps) en inpakken als BC1 (kleur) of BC3 (kleur met doorzicht).
// Vier bij vier beeldpunten worden 8 of 16 bytes; de Switch leest dat rechtstreeks, zonder uit te pakken.
const n565 = (r, g, b) => ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3);

function kleurblok(P, uit, o) {
  // uitersten langs de richting met de meeste spreiding
  let mr = 0, mg = 0, mb = 0, lr = 255, lg = 255, lb = 255, hr = 0, hg = 0, hb = 0; // prettier-ignore
  for (let i = 0; i < 64; i += 4) {
    const r = P[i], g = P[i + 1], b = P[i + 2]; // prettier-ignore
    mr += r; mg += g; mb += b; // prettier-ignore
    if (r < lr) lr = r; if (g < lg) lg = g; if (b < lb) lb = b; // prettier-ignore
    if (r > hr) hr = r; if (g > hg) hg = g; if (b > hb) hb = b; // prettier-ignore
  }
  mr /= 16; mg /= 16; mb /= 16; // prettier-ignore
  let cg = 0, cb = 0, cx = 0; // prettier-ignore
  for (let i = 0; i < 64; i += 4) {
    const g = P[i + 1] - mg;
    cg += (P[i] - mr) * g; cb += (P[i + 2] - mb) * g; cx += g * g; // prettier-ignore
  }
  const dx = cg < 0 ? lr - hr : hr - lr, dy = cx > 0 ? hg - lg : 0, dz = cb < 0 ? lb - hb : hb - lb; // prettier-ignore
  let min = 1e9, max = -1e9, a = 0, z = 0; // prettier-ignore
  for (let i = 0; i < 64; i += 4) {
    const d = P[i] * dx + P[i + 1] * dy + P[i + 2] * dz;
    if (d < min) ((min = d), (a = i));
    if (d > max) ((max = d), (z = i));
  }
  let c0 = n565(P[z], P[z + 1], P[z + 2]), c1 = n565(P[a], P[a + 1], P[a + 2]); // prettier-ignore
  if (c0 < c1) [c0, c1] = [c1, c0];
  const los = c => [((c >> 11) * 527 + 23) >> 6, (((c >> 5) & 63) * 259 + 33) >> 6, ((c & 31) * 527 + 23) >> 6],
    p = los(c0), q = los(c1), K = [p, q, p.map((v, i) => (2 * v + q[i]) / 3), p.map((v, i) => (v + 2 * q[i]) / 3)]; // prettier-ignore
  let bits = 0;
  if (c0 !== c1)
    for (let i = 15; i >= 0; i--) {
      let best = 0, e = 1e9; // prettier-ignore
      for (let k = 0; k < 4; k++) {
        const r = P[i * 4] - K[k][0], g = P[i * 4 + 1] - K[k][1], b = P[i * 4 + 2] - K[k][2], d = r * r + 2 * g * g + b * b; // prettier-ignore
        if (d < e) ((e = d), (best = k));
      }
      bits = (bits * 4 + best) >>> 0;
    }
  uit.writeUInt16LE(c0, o);
  uit.writeUInt16LE(c1, o + 2);
  uit.writeUInt32LE(bits, o + 4);
}
function dichtblok(P, uit, o) {
  let l = 255, h = 0; // prettier-ignore
  for (let i = 3; i < 64; i += 4) ((l = Math.min(l, P[i])), (h = Math.max(h, P[i])));
  uit[o] = h;
  uit[o + 1] = l;
  let b = 0n;
  if (h > l)
    for (let i = 15; i >= 0; i--) {
      const v = Math.round(((h - P[i * 4 + 3]) / (h - l)) * 7); // 0 is h, 7 is l
      b = (b << 3n) | BigInt(v === 0 ? 0 : v === 7 ? 1 : v + 1);
    }
  for (let i = 0; i < 6; i++) uit[o + 2 + i] = Number((b >> BigInt(i * 8)) & 255n);
}
/** beeldpunten (rgba, w bij h) als BC1 of, met alfa, BC3 */
export function pak(px, w, h, alfa) {
  const bw = Math.max(1, (w + 3) >> 2), bh = Math.max(1, (h + 3) >> 2), s = alfa ? 16 : 8, uit = Buffer.alloc(bw * bh * s), P = new Uint8Array(64); // prettier-ignore
  for (let y = 0; y < bh; y++)
    for (let x = 0; x < bw; x++) {
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4; i++) {
          const q = (Math.min(h - 1, y * 4 + j) * w + Math.min(w - 1, x * 4 + i)) * 4;
          for (let k = 0; k < 4; k++) P[(j * 4 + i) * 4 + k] = px[q + k];
        }
      const o = (y * bw + x) * s;
      if (alfa) dichtblok(P, uit, o);
      kleurblok(P, uit, o + s - 8);
    }
  return uit;
}
/** de helft zo groot; doorzichtige punten tellen niet mee in de kleur als `rand` aan staat (bladeren) */
export function helft(px, w, h, rand) {
  const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), uit = new Uint8Array(W * H * 4); // prettier-ignore
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let r = 0, g = 0, b = 0, a = 0, n = 0; // prettier-ignore
      for (const j of [0, 1])
        for (const i of [0, 1]) {
          const q = (Math.min(h - 1, y * 2 + j) * w + Math.min(w - 1, x * 2 + i)) * 4, m = rand ? px[q + 3] + 1 : 1; // prettier-ignore
          r += px[q] * px[q] * m; g += px[q + 1] * px[q + 1] * m; b += px[q + 2] * px[q + 2] * m; a += px[q + 3]; n += m; // prettier-ignore
        }
      // een dun takje mag in de verte niet helemaal verdwijnen
      uit.set([Math.sqrt(r / n), Math.sqrt(g / n), Math.sqrt(b / n), Math.min(255, (a / 4) * (rand ? 1.12 : 1))], (y * W + x) * 4);
    }
  return [uit, W, H];
}
/** een stapel even grote platen: per verkleining staan alle lagen achter elkaar. { mips, data } */
export function stapel(lagen, w, h, alfa, rand) {
  const D = [];
  let L = lagen, W = w, H = h, mips = 0; // prettier-ignore
  for (;;) {
    for (const l of L) D.push(pak(l, W, H, alfa));
    mips++;
    if (W <= 4 || H <= 4) break;
    const v = L.map(l => helft(l, W, H, rand));
    L = v.map(q => q[0]);
    [, W, H] = v[0];
  }
  return { mips, data: Buffer.concat(D) };
}
