// Hulpdraad voor alles langs het spoor: haalt een vak land op en bouwt het, en bouwt de stukken spoor, zodat de trein ondertussen soepel blijft rijden.
import { haalVak, teller } from './tegels.js';
import { verzin } from './bronnen.js';
import { maakLand } from './land.js';
import { laadSpoorkaart } from './kaart.js';
import { Baan } from './baan.js';
import { Sporen, bouwStuk } from './strook.js';

let lijn = null;
const buffers = (v, mee) => mee.push(v.p.buffer, v.n.buffer, v.c.buffer, v.s.buffer, v.i.buffer);
async function land({ k, r, lijn: l, opties, nood }) {
  const { F, bron } = nood ? { F: verzin(k, r), bron: 'nood' } : await haalVak(k, r),
    uit = maakLand(F, l, { ...opties, zaad: (k * 7919 + r) | 0 }),
    mee = [uit.bomen.buffer, uit.vee.buffer, uit.overweg.buffer];
  for (const v of uit.vel) if (v) buffers(v, mee);
  return [{ bron, land: uit }, mee];
}
async function spoor({ n, wegen, licht }) {
  const { baan, sporen } = await lijn,
    uit = bouwStuk(n, {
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
onmessage = async e => {
  const { nr, wat } = e.data;
  if (wat === 'lijn') {
    lijn = laadSpoorkaart().then(kaart => {
      const baan = new Baan(kaart, e.data.weg, new Set(e.data.haltes));
      return { baan, sporen: new Sporen(baan, e.data.stations) };
    });
    lijn.catch(() => {});
    return;
  }
  try {
    const [uit, mee] = await (wat === 'land' ? land : spoor)(e.data);
    postMessage({ nr, ...uit, teller: { ...teller } }, mee);
  } catch (f) {
    postMessage({ nr, fout: String(f?.stack || f), teller: { ...teller } });
  }
};
