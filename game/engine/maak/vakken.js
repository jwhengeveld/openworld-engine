// Verdeelt de vakken van een stad over hulpdraden. Kaartbladen die meer vakken nodig hebben worden hier één keer opgehaald en rondgegeven.
import { deelHaal } from './bronnen.js';
/** hoeveel hulpdraden er tegelijk mogen, en hoeveel vakken elk onder handen heeft (het ene haalt op terwijl het andere bouwt) */
export function drukte(zuinig, stil) {
  const n = navigator.hardwareConcurrency || 4;
  return stil ? [1, 1] : zuinig ? [Math.max(1, Math.min(2, n - 2)), 1] : [Math.max(2, Math.min(6, n - 2)), 2];
}
/** V: opdrachten voor vak.js; osm: belofte; o: { klaar: naam in de opslag, draden, elk } ; stap(nummer, deel) -> uitkomsten in dezelfde volgorde */
export function maakVakken(L, osm, { klaar, draden, elk }, stap) {
  const uit = new Array(L.length),
    haal = deelHaal(),
    W = [];
  let i = 0,
    af = 0;
  return new Promise((ok, nee) => {
    const stop = f => {
        for (const w of W) w.terminate();
        f();
      },
      fout = e => stop(() => nee(e)),
      volgende = w => {
        if (i < L.length) {
          const nr = i++;
          w.postMessage({ vak: nr, o: L[nr], klaar });
        }
      };
    for (let k = 0; k < Math.min(draden, L.length); k++) {
      const w = new Worker(new URL('./vakwerker.js', import.meta.url), { type: 'module' });
      W.push(w);
      w.onerror = e => fout(Error(e.message || 'een hulpdraad start niet'));
      w.onmessage = ({ data: d }) => {
        if (d.url)
          haal(d.url).then(
            b => w.postMessage({ antwoord: d.n, b }),
            e => w.postMessage({ antwoord: d.n, fout: String(e?.message || e) })
          );
        else if (d.deel !== undefined) stap(d.vak, d.deel);
        else if (d.fout) fout(Object.assign(Error(d.fout), { stack: d.spoor }));
        else {
          uit[d.vak] = d.uit;
          if (++af === L.length) stop(() => ok(uit));
          else volgende(w);
        }
      };
      osm.then(
        O => w.postMessage({ osm: O }),
        e => fout(e)
      );
    }
    for (let q = 0; q < elk; q++) for (const w of W) volgende(w);
  });
}
