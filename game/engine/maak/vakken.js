// Een ploeg hulpdraden die vakken van een stad maakt (vakwerker.js). Kaartbladen die meer vakken nodig hebben worden hier één keer opgehaald en rondgegeven.
import { taal } from '../kern/taal/taal.js';
import { deelHaal } from './bronnen.js';
/** hoeveel hulpdraden er tegelijk mogen, en hoeveel vakken elk onder handen heeft (het ene haalt op terwijl het andere bouwt) */
export function drukte(zuinig, stil) {
  const n = navigator.hardwareConcurrency || 4;
  return stil ? [1, 1] : zuinig ? [Math.max(1, Math.min(2, n - 2)), 1] : [Math.max(2, Math.min(6, n - 2)), 2];
}
/** klaar: naam in de opslag. Geeft { maak(opdracht, osm: lijst of belofte, stap(deel, wat)) -> belofte met de uitkomst van vak.js, stop() } */
export function ploeg({ klaar, draden, elk, mb }) {
  const haal = deelHaal(draden > 2 ? 24 : 8, mb),
    W = [],
    R = [],
    open = new Map();
  let nr = 0;
  const af = (w, n) => {
      const q = open.get(n);
      open.delete(n);
      w.n--;
      volg();
      return q;
    },
    nieuw = () => {
      const w = new Worker(new URL('./vakwerker.js', import.meta.url), { type: 'module', name: taal() }),
        d = { w, n: 0 };
      W.push(d);
      w.onerror = e => {
        const f = Error(e.message || 'een hulpdraad start niet');
        for (const [n, q] of open) if (q.d === d) (open.delete(n), q.nee(f));
      };
      w.onmessage = ({ data: m }) => {
        if (m.url)
          haal(m.url).then(
            b => w.postMessage({ antwoord: m.n, b }),
            e => w.postMessage({ antwoord: m.n, fout: String(e?.message || e) })
          );
        else if (m.deel !== undefined) open.get(m.vak)?.stap?.(m.deel, m.wat);
        else if (m.fout) af(d, m.vak)?.nee(Object.assign(Error(m.fout), { stack: m.spoor }));
        else af(d, m.vak)?.ok(m.uit);
      };
      return d;
    },
    volg = () => {
      while (R.length) {
        let d = W.filter(d => d.n < elk).sort((a, b) => a.n - b.n)[0];
        if ((!d || d.n) && W.length < draden) d = nieuw();
        if (!d) return;
        const q = R.shift(),
          n = ++nr;
        q.d = d;
        d.n++;
        open.set(n, q);
        d.w.postMessage({ vak: n, o: q.o, klaar });
        Promise.resolve(q.osm).then(
          O => d.w.postMessage({ osm: O, bij: n }),
          e => af(d, n)?.nee(e)
        );
      }
    };
  return {
    maak: (o, osm, stap) =>
      new Promise((ok, nee) => {
        R.push({ o, osm, stap, ok, nee });
        volg();
      }),
    stop() {
      for (const d of W) d.w.terminate();
    },
  };
}
