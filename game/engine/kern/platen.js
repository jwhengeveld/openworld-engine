// Plaatjes openen en er texturen van maken; het zware werk gebeurt in hulpdraden (plaatwerk.js).
import * as T from 'three';
import { G } from './staat.js';
import { bytes } from './laden.js';
import { eenmalig } from './geheugen.js';

/** plaatje openen; met `o` (resizeWidth, resizeHeight) meteen op maat, dat gebeurt dan in een hulpdraad */
export async function image(url, o) {
  const b = await bytes(url),
    p = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
  return o ? opMaat(b, { ...p, resizeQuality: 'medium', ...o }) : createImageBitmap(new Blob([b]), p);
}
let HULP = null,
  hulpNr = 0;
const wacht = new Map();
function opMaat(b, o) {
  if (typeof Worker === 'undefined') return createImageBitmap(new Blob([b]), o); // geen hulpdraden (de Switch): dan hier
  HULP ||= [0, 1, 2].map(() => {
    const w = new Worker(new URL('./plaatwerk.js', import.meta.url));
    w.onmessage = ({ data: d }) => {
      const q = wacht.get(d.id);
      wacht.delete(d.id);
      d.p ? q[0](d.p) : q[1](Error(d.fout));
      if (!wacht.size) {
        for (const h of HULP) h.terminate();
        HULP = null;
      }
    };
    return w;
  });
  return new Promise((ok, nee) => {
    const id = hulpNr++;
    wacht.set(id, [ok, nee]);
    HULP[id % 3].postMessage({ id, b, o });
  });
}
/** laadt een plaatje als herhalende textuur, met opties voor maximale breedte en kleurruimte */
export async function texture(url, o = {}) {
  const im = await image(url, G.q?.simpel && o.max && { resizeWidth: o.max });
  let src = im;
  if (o.max && im.width > o.max) {
    src = await createImageBitmap(im, {
      resizeWidth: o.max,
      resizeHeight: Math.round((im.height * o.max) / im.width),
      resizeQuality: 'high',
    });
    im.close();
  }
  const t = new T.Texture(src);
  t.flipY = false;
  t.colorSpace = o.linear ? T.NoColorSpace : T.SRGBColorSpace;
  t.wrapS = t.wrapT = o.clamp ? T.ClampToEdgeWrapping : T.RepeatWrapping;
  t.anisotropy = o.aniso ?? G.aniso ?? 8;
  t.name = url;
  t.generateMipmaps = true;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return eenmalig(t);
}
/** laadt meerdere plaatjes op maat size als lagen van één textuur */
export async function textureArray(names, size, linear) {
  const D = new Uint8Array(size * size * 4 * names.length),
    c = new OffscreenCanvas(size, size),
    g = c.getContext('2d', { willReadFrequently: true });
  const ims = await Promise.all(
    names.map(n => {
      const o = G.q?.simpel && { resizeWidth: size, resizeHeight: size };
      // een telefoon haalt de kleine variant op (tools/klein.mjs); ontbreekt die, dan de volle
      return size <= 512
        ? image(`tex/klein/${n}.jpg`, o).catch(() => image(`tex/${n}.jpg`, o))
        : image(`tex/${n}.jpg`, o);
    })
  );
  ims.forEach((im, i) => {
    g.drawImage(im, 0, 0, size, size);
    D.set(g.getImageData(0, 0, size, size).data, i * size * size * 4);
    im.close();
  });
  const t = new T.DataArrayTexture(D, size, size, names.length);
  t.colorSpace = linear ? T.NoColorSpace : T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = G.aniso ?? 8;
  t.needsUpdate = true;
  return eenmalig(t);
}
/** vel met even grote vakken naast en onder elkaar -> lagen van maat m */
export async function vakken(url, kol, n, m) {
  const im = await image(url),
    z = im.width / kol,
    c = new OffscreenCanvas(m, m),
    g = c.getContext('2d', { willReadFrequently: true }),
    d = new Uint8Array(m * m * 4 * n);
  g.imageSmoothingQuality = 'high';
  for (let i = 0; i < n; i++) {
    g.clearRect(0, 0, m, m);
    g.drawImage(im, (i % kol) * z, ((i / kol) | 0) * z, z, z, 0, 0, m, m);
    d.set(g.getImageData(0, 0, m, m).data, m * m * 4 * i);
    if (i % 4 === 3) await new Promise(r => setTimeout(r, 0));
  }
  im.close();
  const t = new T.DataArrayTexture(d, m, m, n);
  t.colorSpace = T.SRGBColorSpace;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return eenmalig(t);
}
/** knipt één hoog plaatje in n gelijke lagen van een textuurstapel */
export async function lagen(url, n, linear) {
  const im = await image(url),
    w = im.width,
    h = im.height / n,
    c = new OffscreenCanvas(w, im.height),
    g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0);
  const t = new T.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, w, im.height).data.buffer), w, h, n);
  im.close();
  t.colorSpace = linear ? T.NoColorSpace : T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return eenmalig(t);
}
