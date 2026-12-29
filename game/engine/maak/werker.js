// Hulpdraad die een stad bouwt en in de opslag van de browser zet, zodat het scherm blijft bewegen. Eerst het stuk rond het beginpunt; stad.json komt als laatste: staat die er, dan kan er gespeeld worden.
// Daarna blijft deze draad leven en maakt hij de rest van de plaats (doorbouwen.js). Berichten naar het spel: { tekst, deel }, { klaar }, { fout }, { vak }, { weg }, { vol }, { alles }.
import { bouw } from './bouw.js';
import { taalKlaar } from '../kern/taal/taal.js';
import { BUDGET, doorbouwen, details } from './doorbouwen.js';
import { ploeg, drukte } from './vakken.js';
import { hier } from './vak.js';
import { plaats } from './bronnen.js';
import { bewaar, lees, fotoPunten, fotoJpeg, jpeg, plekkenWeg } from './opslag.js';
import {
  cityPackDel,
  cityPackDelete,
  cityPackGet,
  cityPackList,
  cityPackMetaPut,
  cityPackWissel,
} from '../kern/cache.js';
import { naamVan } from './zoeken.js';
const MAAT = 1250,
  json = o => new TextEncoder().encode(JSON.stringify(o)),
  leesJson = async (id, pad) => {
    const b = await cityPackGet(id, pad);
    return b ? JSON.parse(new TextDecoder().decode(b)) : null;
  };
let bouwer = null,
  plek = [0, 0];
onmessage = async ({ data: o }) => {
  if (o.wil) {
    plek = o.plek;
    return bouwer?.wil(o.wil, o.dichtbij);
  }
  if (o.hervat) return verder(o.id, o.zuinig, Date.now());
  await taalKlaar();
  const t0 = Date.now(),
    stap = (tekst, deel) => postMessage({ tekst, deel }),
    klaar = o.vervang ? o.id + '~nieuw' : o.id,
    [draden, elk] = drukte(o.zuinig, o.stil);
  let P = null;
  try {
    if (!o.naam) {
      const n = await naamVan(o.la, o.lo);
      o.naam = n.naam.replace(/[<>&"]/g, '');
      o.regio = n.regio.replace(/[<>&"]/g, '');
      postMessage({ naam: o.naam });
    }
    await cityPackDelete(klaar === o.id ? o.id : klaar); // een half gebouwde plek van een vorige keer telt niet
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
        typeof Worker === 'undefined'
          ? null
          : async (L, osmBij, toon) => {
              P = ploeg({ klaar, draden, elk, mb: 150 });
              const uit = await Promise.all(L.map((q, i) => P.maak(q, osmBij(q), (d, wat) => toon(i, d, wat))));
              P.stop();
              return uit;
            },
    });
    if (o.vervang && !(await cityPackWissel(klaar, o.id))) throw Error('opslag');
    await cityPackMetaPut(o.id, {
      naam: r.stad.naam,
      regio: o.regio,
      bron: r.stad.bron,
      versie: r.stad.versie,
      live: r.stad.live,
      extern: true,
      bytes: r.bytes,
    });
    await plekkenWeg(o.id, await grens(o.zuinig));
    postMessage({ klaar: r });
    if (r.later.length && !o.stil) verder(o.id, o.zuinig, t0);
  } catch (f) {
    P?.stop();
    if (o.vervang) await cityPackDelete(klaar).catch(() => {});
    postMessage({ fout: String(f?.message || f), spoor: String(f?.stack || '') });
  }
};
/** hoeveel bytes alle live gemaakte plekken samen mogen innemen: hooguit de helft van wat de browser geeft */
async function grens(zuinig) {
  const q = (await navigator.storage?.estimate?.().catch(() => null))?.quota || 4e9;
  return Math.min(q * 0.5, zuinig ? 1.5e9 : 8e9);
}
/** de rest van de plaats maken, of daar na opnieuw laden mee verdergaan */
async function verder(id, zuinig, t0) {
  const stad = await leesJson(id, 'stad.json');
  if (!stad?.vakken) return postMessage({ alles: true });
  const er = new Map(((await leesJson(id, 'data/vakken.json')) || []).map(q => [q[0] + '_' + q[1], q])),
    vast = new Set(stad.vakken.vast.map(q => q.join('_'))),
    moet = stad.vakken.alle.filter(q => !vast.has(q.join('_')) && !er.has(q.join('_')));
  if (!moet.length) return postMessage({ alles: true });
  const n = navigator.hardwareConcurrency || 4,
    rustig = zuinig || n < 6 ? 1 : 2, // het spel heeft de rest van de computer nodig
    draden = zuinig ? (n < 6 ? 1 : 2) : Math.max(rustig, Math.min(4, n >> 1)),
    P = typeof Worker === 'undefined' ? null : ploeg({ klaar: id, draden, elk: 1, mb: zuinig ? 40 : 100 }),
    meta = (await cityPackList()).find(c => c.id === id) || {};
  let max = await grens(zuinig),
    bytes = meta.bytes || 0,
    vol = false;
  const noteer = async () => {
      await bewaar(id, 'data/vakken.json', json([...er.values()]));
      await cityPackMetaPut(id, { ...meta, bytes });
    },
    /** te veel in de opslag: eerst andere plekken weg, dan van deze plaats de vakken die het verst van de speler liggen. Die komen terug zodra je ernaartoe gaat */ ruim =
      async () => {
        if ((await plekkenWeg(id, max)) <= max) return (vol = false);
        const L = [...er.values()]
          .map(q => [Math.hypot((q[0] + 0.5) * MAAT - plek[0], -(q[1] + 0.5) * MAAT - plek[1]), q])
          .filter(q => q[0] > 5000)
          .sort((a, b) => b[0] - a[0]);
        while (L.length && bytes > max * 0.95) {
          const [, q] = L.shift();
          await cityPackDel(id, q[3].concat(`data/vak_${q[0]}_${q[1]}.bin`, `data/ver_${q[0]}_${q[1]}.bin`));
          er.delete(q[0] + '_' + q[1]);
          bytes -= q[2];
          bouwer.terug(q[0], q[1]);
          postMessage({ weg: [q[0], q[1]] });
        }
        if (!vol) postMessage({ vol: true });
        vol = true;
        await noteer();
      };
  bouwer = doorbouwen({
    moet,
    tegelijk: P ? draden : 1,
    druk: () => (Date.now() - t0 < BUDGET * 1000 ? draden : rustig),
    hier,
    meer: stad.bron === 'nl' ? null : details(plaats(...stad.plek, null)),
    lees: p => lees(id, p),
    maak: P
      ? (o, osm) => P.maak(o, osm)
      : async (o, osm) => (await import('./vak.js')).vak(o, osm, { foto: fotoPunten, schrijf: (p, b) => bewaar(id, p, b) }), // prettier-ignore
    vol: () => vol,
    af: async (a, b, uit) => {
      er.set(a + '_' + b, [a, b, uit.bytes, uit.T.map(t => `data/t/${t[0]}_${t[1]}.bin`)]);
      bytes += uit.bytes;
      await noteer();
      postMessage({ vak: [a, b], aantal: uit.aantal, tijd: uit.tijd, bytes: uit.bytes });
      if (bytes > max * 0.9) await ruim();
    },
    meld: t => {
      console.warn(t);
      if (/opslag/.test(t)) {
        max = Math.min(max, bytes); // de browser is eerder vol dan gedacht
        ruim();
      }
    },
  });
  await bouwer.klaar;
  P?.stop();
  postMessage({ alles: true });
}
