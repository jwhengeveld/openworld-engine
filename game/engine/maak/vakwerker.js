// Hulpdraad die vakken van een stad bouwt (vak.js) en hun tegels bewaart. Opdrachten komen van vakken.js.
import { deler } from './bronnen.js';
import { vak, verhuis } from './vak.js';
import { bewaar, fotoPunten } from './opslag.js';
const wacht = new Map(),
  kaart = new Map();
let n = 0;
/** de kaart bij opdracht nr: komt soms pas later binnen, het vak haalt intussen de rest op */
const osmVan = nr => {
  let q = kaart.get(nr);
  if (!q) {
    q = {};
    q.p = new Promise(ok => (q.ok = ok));
    kaart.set(nr, q);
  }
  return q;
};
deler.haal = url =>
  new Promise((ok, nee) => {
    wacht.set(++n, [ok, nee]);
    postMessage({ url, n });
  });
onmessage = async ({ data: d }) => {
  if (d.osm) return osmVan(d.bij).ok(d.osm);
  if (d.antwoord) {
    const [ok, nee] = wacht.get(d.antwoord);
    wacht.delete(d.antwoord);
    return d.fout ? nee(Error(d.fout)) : ok(d.b);
  }
  try {
    const uit = await vak(d.o, osmVan(d.vak).p, {
      foto: fotoPunten,
      stap: (deel, wat) => postMessage({ vak: d.vak, deel, wat }),
      schrijf: (p, b) => bewaar(d.klaar, p, b),
    });
    postMessage({ vak: d.vak, uit }, [...new Set(verhuis(uit))]);
  } catch (e) {
    postMessage({ vak: d.vak, fout: String(e?.message || e), spoor: String(e?.stack || '') });
  }
  kaart.delete(d.vak);
};
