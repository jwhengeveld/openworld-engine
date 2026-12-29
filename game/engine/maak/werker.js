// Hulpdraad die een stad bouwt en in de opslag van de browser zet, zodat het scherm blijft bewegen. stad.json komt als laatste: staat die er, dan is de stad compleet.
import { bouw } from './bouw.js';
import { maakVakken, drukte } from './vakken.js';
import { bewaar, fotoPunten, fotoJpeg, jpeg } from './opslag.js';
import { cityPackMetaPut, cityPackWissel, cityPackDelete, cityPackList } from '../kern/cache.js';
import { naamVan } from './zoeken.js';
const BEWAAR = 8; // zoveel live gemaakte plekken blijven staan, daarna gaat de oudste weg (een plek is 20 tot 200 MB)
onmessage = async e => {
  const o = e.data,
    stap = (tekst, deel) => postMessage({ tekst, deel }),
    klaar = o.vervang ? o.id + '~nieuw' : o.id,
    [draden, elk] = drukte(o.zuinig, o.stil);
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
      foto: fotoPunten,
      fotoJpeg,
      jpeg,
      schrijf: (p, b) => bewaar(klaar, p, b),
      /* kan deze browser vanuit een hulpdraad geen nieuwe starten, dan gaat het hier na elkaar */ vakken:
        typeof Worker === 'undefined' ? null : (L, osm, stap) => maakVakken(L, osm, { klaar, draden, elk }, stap),
    });
    if (o.vervang && !(await cityPackWissel(klaar, o.id))) throw Error('opslag');
    await cityPackMetaPut(o.id, {
      naam: r.stad.naam,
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
