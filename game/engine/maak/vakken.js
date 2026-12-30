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
  let nr = 0,
    rij = Promise.resolve();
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
        const mijn = [...open].filter(([, q]) => q.d === d);
        for (const [n] of mijn) open.delete(n);
        // een echte fout in een draad die al werkte: melden. Start hij niet (sommige webweergaven op Android en zuinige toestellen
        // laten een hulpdraad geen nieuwe draden starten, of hebben er geen geheugen voor), dan gaat het werk naar de draden die
        // er wel zijn, en als er geen is bouwt deze draad de vakken zelf, na elkaar
        if (d.ooit && e.message) return mijn.forEach(([, q]) => q.nee(Error(e.message)));
        w.terminate();
        W.splice(W.indexOf(d), 1);
        draden = W.length;
        R.unshift(...mijn.map(([, q]) => q));
        volg();
      };
      w.onmessage = ({ data: m }) => {
        d.ooit = true;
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
    /** zonder hulpdraden: de vakken hier, één tegelijk */ zelf = () => {
      rij = rij.then(async () => {
        while (R.length) {
          const q = R.shift();
          try {
            const [{ vak }, { bewaar, fotoPunten }] = await Promise.all([import('./vak.js'), import('./opslag.js')]);
            q.ok(
              await vak(q.o, Promise.resolve(q.osm), {
                foto: fotoPunten,
                stap: q.stap,
                schrijf: (p, b) => bewaar(klaar, p, b),
              })
            );
          } catch (e) {
            q.nee(e);
          }
        }
      });
    },
    volg = () => {
      if (!draden) return zelf();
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
      R.length = 0;
      for (const d of W) d.w.terminate();
    },
  };
}
