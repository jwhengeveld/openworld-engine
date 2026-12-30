// Het rekenwerk voor alles langs het spoor: haalt een vak land op en bouwt het, en bouwt de stukken spoor. Draait in landwerker.js, of zonder hulpdraden in het spel zelf.
import { haalVak, teller } from './tegels.js';
import { verzin } from './bronnen.js';
import { maakLand } from './land.js';
import { laadSpoorkaart } from './kaart.js';
import { Baan } from './baan.js';
import { Sporen, bouwStuk } from './strook.js';

let lijn = null;
const buffers = (v, mee) => mee.push(v.p.buffer, v.n.buffer, v.c.buffer, v.s.buffer, v.i.buffer);
/** zonder hulpdraden rekent het spel zelf: dan steeds een paar beelden ertussen, zodat het niet blijft haken */
let beurt = Promise.resolve();
const adem = () => (beurt = beurt.then(() => new Promise(r => setTimeout(r, typeof Worker === 'undefined' ? 40 : 0))));
async function land({ k, r, lijn: l, opties, nood }) {
  const { F, bron } = nood ? { F: verzin(k, r), bron: 'nood' } : await haalVak(k, r);
  await adem();
  const uit = maakLand(F, l, { ...opties, zaad: (k * 7919 + r) | 0 }),
    mee = [uit.bomen.buffer, uit.vee.buffer, uit.overweg.buffer];
  for (const v of uit.vel) if (v) buffers(v, mee);
  return [{ bron, land: uit }, mee];
}
async function spoor({ n, wegen, licht }) {
  const { baan, sporen } = await lijn;
  await adem();
  const uit = bouwStuk(n, {
      baan,
      sporen,
      licht,
      overweg: s => wegen.find(w => Math.abs(w.s - s) < 8) || { dh: 0, b: 5.4 },
    }),
    v = uit.vel.klaar(),
    mee = [];
  buffers(v, mee);
  return [{ stuk: { vel: v, borden: uit.borden, x0: uit.x0, y0: uit.y0 } }, mee];
}
/** doet één opdracht en geeft [antwoord, buffers om te verhuizen]; het neerleggen van de lijn heeft geen antwoord */
export async function landwerk({ nr, wat, ...o }) {
  if (wat === 'lijn') {
    lijn = laadSpoorkaart().then(kaart => {
      const baan = new Baan(kaart, o.weg, new Set(o.haltes));
      return { baan, sporen: new Sporen(baan, o.stations) };
    });
    lijn.catch(() => {});
    return null;
  }
  try {
    const [uit, mee] = await (wat === 'land' ? land : spoor)(o);
    return [{ nr, ...uit, teller: { ...teller } }, mee];
  } catch (f) {
    return [{ nr, fout: String(f?.stack || f), teller: { ...teller } }, []];
  }
}
/** zelfde gebruik als een Worker, maar dan in het spel zelf */
export class Zelf {
  postMessage(o) {
    setTimeout(async () => {
      const uit = await landwerk(o);
      if (uit) this.onmessage?.({ data: uit[0] });
    });
  }
}
