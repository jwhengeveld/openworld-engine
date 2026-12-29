// Wat de hulpdraden van de stadsbouw met de browser delen: bestanden ingepakt bewaren en plaatjes lezen en schrijven.
import { cityPackPut } from '../kern/cache.js';
const inpak = async b =>
  new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
/** bewaart een bestand van de stad; geeft het aantal bytes. De spelbestanden (.bin) gaan ingepakt: een hele plaats is anders honderden megabytes */
export async function bewaar(id, pad, b) {
  const u = /\.bin$/.test(pad) && typeof CompressionStream !== 'undefined' ? await inpak(b) : b;
  if (!(await cityPackPut(id, pad, u))) throw Error('opslag');
  return u.length;
}
/** de stukken luchtfoto aan elkaar: { doek, w, h, een: het plaatje zelf als het er maar één is } */
async function plak({ n, L }) {
  let c;
  for (const [k, r, b] of L) {
    const im = await createImageBitmap(new Blob([b]), { colorSpaceConversion: 'none' });
    c ??= new OffscreenCanvas(im.width * n, im.height * n).getContext('2d', { willReadFrequently: true });
    c.drawImage(im, k * im.width, r * im.height);
    im.close();
  }
  return { c, w: c.canvas.width, h: c.canvas.height, een: n === 1 ? L[0][2] : null };
}
const uit = async c =>
  new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: 0.85 })).arrayBuffer());
/** luchtfoto als punten om kleuren uit te lezen */
export async function fotoPunten(f) {
  const { c, w, h } = await plak(f);
  return { w, h, d: c.getImageData(0, 0, w, h).data };
}
/** luchtfoto als één jpeg voor het spel */
export async function fotoJpeg(f) {
  const { c, een } = await plak(f);
  return een || uit(c.canvas);
}
/** punten als jpeg */
export function jpeg(w, h, d) {
  const c = new OffscreenCanvas(w, h);
  c.getContext('2d').putImageData(new ImageData(d, w, h), 0, 0);
  return uit(c);
}
