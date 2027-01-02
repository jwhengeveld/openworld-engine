// Drukte op straat per buurt. Heeft de stad data/drukte.png (inwoners per hectare, tools/bronnen/drukte_cbs.py), dan is het
// in een dichte wijk drukker dan aan de rand; zonder bestand geldt de dichtheid van de hele stad (stad.json: dichtheid).
import { STAD, stadsbestand, heeftLaag } from '../kern/stad.js';
import { bytes, clamp } from '../kern/core.js';
import { shopHash } from '../wereld/shops.js';
// schaal naar bevolkingsdichtheid (naar perezjoan/opengeoworld, MIT)
const VAST = STAD.dichtheid ? clamp(Math.pow(STAD.dichtheid / 2800, 0.45), 0.35, 1.45) : 1,
  V = STAD.venster;
let F = null,
  w = 0,
  h = 0;
/** het bestand: een grijswaarde per 100 bij 100 m over het venster, noorden boven; waarde maal 2 = inwoners van dat hectare */
async function laad() {
  const im = await createImageBitmap(new Blob([await bytes(stadsbestand('drukte.png'))], { type: 'image/png' })),
    c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }),
    g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, im.width, im.height).data,
    n = im.width * im.height,
    a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = d[i * 4] * 2;
  // gemiddelde over 500 bij 500 m: een straat is zo druk als de buurt eromheen. Winkels en kantoren hebben geen inwoners maar wel mensen: daarom nooit onder .6
  const f = new Float32Array(n);
  for (let j = 0; j < im.height; j++)
    for (let i = 0; i < im.width; i++) {
      let s = 0,
        m = 0;
      for (let v = Math.max(0, j - 2); v <= Math.min(im.height - 1, j + 2); v++)
        for (let u = Math.max(0, i - 2); u <= Math.min(im.width - 1, i + 2); u++) {
          s += a[v * im.width + u];
          m++;
        }
      f[j * im.width + i] = clamp(Math.pow(s / m / 45, 0.45), 0.6, 1.45);
    }
  w = im.width;
  h = im.height;
  F = f;
}
if (V && heeftLaag('drukte')) laad().catch(() => {});
let wX = 1e9,
  wZ = 0,
  wN = 1;
/** lopend publiek bij winkels en op de markt: 1 = geen winkels in de buurt, 2,4 = midden in de winkelstraat */
export function winkelDrukte(x, z) {
  if (Math.hypot(x - wX, z - wZ) < 25) return wN;
  let n = 0;
  shopHash.near(x, z, 130, () => void n++);
  wX = n || wX < 1e8 ? x : wX;
  wZ = z;
  const m = STAD.markt ? clamp(1.6 - Math.hypot(x - STAD.markt.x, z - STAD.markt.z) / 130, 0, 1) : 0;
  return (wN = 1 + 1.4 * Math.max(clamp(n / 26, 0, 1), m || 0));
}
/** hoeveel drukker (of rustiger) dan gewoon is het hier? 1 = gewoon */
export const drukteBij = (x, z) => {
  if (!F) return VAST;
  const i = Math.floor((x - V.x) / 100),
    j = Math.floor((z - V.z) / 100);
  return i < 0 || j < 0 || i >= w || j >= h ? VAST : F[j * w + i];
};
