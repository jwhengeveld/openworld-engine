// Hulpdraad die een stad bouwt en in de opslag van de browser zet, zodat het scherm blijft bewegen. stad.json komt als laatste: staat die er, dan is de stad compleet.
import { bouw } from './bouw.js';
import { cityPackPut, cityPackMetaPut, cityPackWissel, cityPackDelete, cityPackList } from '../kern/cache.js';
import { naamVan } from './zoeken.js';
const BEWAAR = 8; // zoveel live gemaakte plekken blijven staan, daarna gaat de oudste weg (een plek is 20 tot 60 MB)
/** de stukken luchtfoto aan elkaar: punten om kleuren uit te lezen, en één jpeg voor het spel */
async function foto({ n, L }) {
  let c;
  for (const [k, r, b] of L) {
    const im = await createImageBitmap(new Blob([b]), { colorSpaceConversion: 'none' });
    c ??= new OffscreenCanvas(im.width * n, im.height * n).getContext('2d', { willReadFrequently: true });
    c.drawImage(im, k * im.width, r * im.height);
    im.close();
  }
  const { width: w, height: h } = c.canvas;
  return { w, h, d: c.getImageData(0, 0, w, h).data, jpg: n === 1 ? L[0][2] : await uit(c.canvas) };
}
const uit = async c =>
    new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: 0.85 })).arrayBuffer()),
  jpeg = (w, h, d) => {
    const c = new OffscreenCanvas(w, h);
    c.getContext('2d').putImageData(new ImageData(d, w, h), 0, 0);
    return uit(c);
  };
onmessage = async e => {
  const o = e.data,
    stap = (tekst, deel) => postMessage({ tekst, deel }),
    klaar = o.vervang ? o.id + '~nieuw' : o.id,
    W = [];
  try {
    if (!o.naam) {
      const n = await naamVan(o.la, o.lo);
      o.naam = n.naam.replace(/[<>&"]/g, '');
      o.regio = n.regio.replace(/[<>&"]/g, '');
    }
    if (o.vervang) await cityPackDelete(klaar);
    let laatst = 0;
    const r = await bouw(o, {
      stap: (t, d) => {
        const nu = Date.now();
        if (nu - laatst > 90 || d > 0.9) {
          laatst = nu;
          stap(t, d);
        }
      },
      foto,
      jpeg,
      px: o.px,
      schrijf: async (p, b) => {
        if (p === 'stad.json' && (await Promise.all(W)).includes(false)) throw Error('opslag');
        const w = cityPackPut(klaar, p, b);
        W.push(w);
        if (p === 'stad.json' && !(await w)) throw Error('opslag');
      },
    });
    if (o.vervang && !(await cityPackWissel(klaar, o.id))) throw Error('opslag');
    await cityPackMetaPut(o.id, {
      naam: o.naam,
      regio: o.regio,
      bron: r.stad.bron,
      versie: r.stad.versie,
      live: r.stad.live,
      extern: true,
    });
    const L = (await cityPackList()).filter(c => c.live).sort((a, b) => b.t - a.t);
    for (const c of L.slice(BEWAAR)) await cityPackDelete(c.id);
    postMessage({ klaar: r });
  } catch (f) {
    if (o.vervang) await cityPackDelete(klaar).catch(() => {});
    postMessage({ fout: String(f?.message || f), spoor: String(f?.stack || '') });
  }
};
