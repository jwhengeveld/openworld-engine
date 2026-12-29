// Wat de hulpdraden van de stadsbouw met de browser delen: bestanden ingepakt bewaren en plaatjes lezen en schrijven.
import { cityPackPut, cityPackGet, cityPackList, cityPackDelete } from '../kern/cache.js';
const inpak = async b =>
  new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
/** bewaart een bestand van de stad; geeft het aantal bytes. De spelbestanden (.bin) gaan ingepakt: een hele plaats is anders honderden megabytes */
export async function bewaar(id, pad, b) {
  const u = /\.bin$/.test(pad) && typeof CompressionStream !== 'undefined' ? await inpak(b) : b;
  if (!(await cityPackPut(id, pad, u))) {
    // vol: de plek die het langst geleden gemaakt is moet wijken, tot het past. Eén hulpdraad tegelijk, anders gooien ze er te veel weg
    const past = await opSlot(async () => {
      for (;;) {
        if (await cityPackPut(id, pad, u)) return true;
        const [c] = (await oudste(id)).slice(0, 1);
        if (!c) return false;
        await cityPackDelete(c.id);
      }
    });
    if (!past) throw Error('opslag');
  }
  return u.length;
}
const opSlot = f => (navigator.locks ? navigator.locks.request('maak-ruim', f) : f()),
  /** de andere live gemaakte plekken, de oudste voorop */ oudste = async id =>
    (await cityPackList()).filter(c => c.live && c.id !== id.split('~')[0]).sort((a, b) => a.t - b.t);
/** Live gemaakte plekken opruimen tot alles samen in `max` bytes past; de plek `id` blijft staan. Geeft hoeveel er dan nog staat */
export async function plekkenWeg(id, max) {
  const groot = c => c.bytes || 2.5e8, // van een plek uit een oudere versie is de grootte niet bekend
    L = await oudste(id),
    mij = (await cityPackList()).find(c => c.id === id);
  let som = L.reduce((s, c) => s + groot(c), mij ? groot(mij) : 0);
  while (som > max && L.length) {
    const c = L.shift();
    await cityPackDelete(c.id);
    som -= groot(c);
  }
  return som;
}
/** leest een bestand van de stad terug, uitgepakt; null als het er niet is */
export async function lees(id, pad) {
  const b = await cityPackGet(id, pad);
  if (!b || b[0] !== 31 || b[1] !== 139) return b;
  return new Uint8Array(
    await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  );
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
