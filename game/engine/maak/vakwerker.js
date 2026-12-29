// Hulpdraad die vakken van een stad bouwt (vak.js) en hun tegels bewaart. Opdrachten komen van vakken.js.
import { deler } from './bronnen.js';
import { vak, verhuis } from './vak.js';
import { bewaar, fotoPunten } from './opslag.js';
const wacht = new Map();
let n = 0,
  geefOsm;
const osm = new Promise(ok => (geefOsm = ok));
deler.haal = url =>
  new Promise((ok, nee) => {
    wacht.set(++n, [ok, nee]);
    postMessage({ url, n });
  });
onmessage = async ({ data: d }) => {
  if (d.osm) return geefOsm(d.osm);
  if (d.antwoord) {
    const [ok, nee] = wacht.get(d.antwoord);
    wacht.delete(d.antwoord);
    return d.fout ? nee(Error(d.fout)) : ok(d.b);
  }
  try {
    const uit = await vak(d.o, osm, {
      foto: fotoPunten,
      stap: deel => postMessage({ vak: d.vak, deel }),
      schrijf: (p, b) => bewaar(d.klaar, p, b),
    });
    postMessage({ vak: d.vak, uit }, [...new Set(verhuis(uit))]);
  } catch (e) {
    postMessage({ vak: d.vak, fout: String(e?.message || e), spoor: String(e?.stack || '') });
  }
};
