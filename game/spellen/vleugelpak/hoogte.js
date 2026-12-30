// Hoe hoog alles is: de hoogtekaart van de stad (per 2 m het hoogste punt van daken, bruggen en groen) en de echte boomkronen erbovenop.
import { bytes, clamp, terrain, GEB } from '../../engine/kern/core.js';
import { dakKaart } from '../../engine/beeld/hemel.js';
import { stadsbestand } from '../../engine/kern/stad.js';
import { treeHash, boomHoogte } from '../../engine/wereld/nature.js';

let kaart = null,
  B = 0,
  H = 0,
  bezig = null;
/** haalt de kaart één keer op en bewaart alleen de hoogte (rood), in stroken zodat er nooit een grote kopie in het geheugen staat */
export function laadKaart() {
  return (bezig ||= (async () => {
    if (dakKaart.d) {
      kaart = dakKaart.d;
      B = dakKaart.n;
      H = dakKaart.k;
      return;
    }
    const im = await createImageBitmap(new Blob([await bytes(stadsbestand('hoog.webp'))]), {
        colorSpaceConversion: 'none',
        premultiplyAlpha: 'none',
      }),
      w = im.width,
      h = im.height,
      d = new Uint8Array(w * h),
      c = document.createElement('canvas');
    c.width = w;
    c.height = 256;
    const g = c.getContext('2d', { willReadFrequently: true });
    for (let y = 0; y < h; y += 256) {
      g.drawImage(im, 0, -y);
      const n = Math.min(256, h - y),
        q = g.getImageData(0, 0, w, n).data;
      for (let i = 0, o = y * w; i < q.length; i += 4) d[o++] = q[i];
      await new Promise(r => setTimeout(r));
    }
    im.close();
    kaart = d;
    B = w;
    H = h;
  })().catch(e => {
    bezig = null;
    console.warn('hoogtekaart laden lukte niet', e);
  }));
}
/** het hoogste vaste punt op (x, z): dak, brugdek, kruin of gewoon de grond */
export function top(x, z) {
  const g = terrain(x, z);
  if (!kaart) return g;
  const i = Math.floor(((x - GEB.x) / GEB.w) * B),
    j = Math.floor(((z - GEB.z) / GEB.h) * H);
  if (i < 0 || j < 0 || i >= B || j >= H) return g;
  return Math.max(g, kaart[j * B + i] * 0.3 - 4);
}
/** hetzelfde punt, maar vloeiend tussen de vakken: een schuin dak is zo een helling en geen trap. Een buurvak dat meer dan `sprong` scheelt is een ander dak en telt niet mee */
export function dakGlad(x, z, sprong = 2.4) {
  if (!kaart) return top(x, z);
  const c = clamp(((x - GEB.x) / GEB.w) * B - 0.5, 0, B - 1.001),
    r = clamp(((z - GEB.z) / GEB.h) * H - 0.5, 0, H - 1.001),
    i = c | 0,
    j = r | 0,
    u = c - i,
    v = r - j,
    k = j * B + i,
    hier = kaart[k + (u > 0.5 ? 1 : 0) + (v > 0.5 ? B : 0)] * 0.3 - 4,
    h = q => {
      const w = kaart[q] * 0.3 - 4;
      return Math.abs(w - hier) > sprong ? hier : w;
    };
  return Math.max(
    terrain(x, z),
    (h(k) * (1 - u) + h(k + 1) * u) * (1 - v) + (h(k + B) * (1 - u) + h(k + B + 1) * u) * v
  );
}
const R = [3, 6, 10, 15],
  K = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)]);
const uit = { d: 99, wat: 'grond', raak: null };
/** d = meters tot het dichtstbijzijnde (dak, muur, kruin of grond), raak = waar je tegenaan zit ('dak', 'boom', 'grond') of null */
export function dichtbij(x, y, z) {
  const g = terrain(x, z),
    t = top(x, z),
    onder = y - t;
  let d = Math.max(0, onder),
    wat = t > g + 2.5 ? 'dak' : 'grond',
    raak = onder < 0.35 ? wat : null;
  for (const r of R) {
    if (r >= d) break;
    for (const [c, s] of K) {
      const tp = top(x + c * r, z + s * r),
        v = Math.hypot(r, Math.max(0, y - tp));
      if (v < d) {
        d = v;
        wat = tp > g + 2.5 ? 'dak' : 'grond';
      }
    }
  }
  treeHash.near(x, z, 14, b => {
    if (b.kapot || b.i === undefined || !b.h || b.h < 2) return;
    const rh = b.h * 0.27,
      rv = b.h * 0.34,
      dy = y - (boomHoogte(b.i) + b.h * 0.65),
      e = Math.hypot(Math.hypot(x - b.x, z - b.z) / rh, dy / rv),
      v = (e - 1) * Math.min(rh, rv);
    if (v < d) {
      d = Math.max(0, v);
      wat = 'boom';
    }
    if (e < 0.72) raak = 'boom';
  });
  uit.d = d;
  uit.wat = wat;
  uit.raak = raak;
  return uit;
}
