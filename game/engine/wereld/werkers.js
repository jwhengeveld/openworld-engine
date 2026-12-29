// Hulpdraden (tegelwerk.js) die tegels ophalen en uitrekenen, en welke tegel eerst aan de beurt is.
import { STAD, stadsbestand } from '../kern/stad.js';
import { IN_APP } from '../kern/cache.js';
import { G, uitpakUrl } from '../kern/core.js';
import { tegelUit, verUit } from './tegel.js';
import { verdeel } from './gevel.js';

// ================= tegels laden en opruimen (multi-worker pool voor soepele desktop-prestaties)
export const POOL = [],
  wBusy = [];
let poolInit = false,
  wId = 1;
export const wacht = new Map(),
  bezig = new Set(),
  klaar = [];
function werkerPool() {
  if (poolInit) return POOL.length ? POOL : null;
  poolInit = true;
  const n = Math.min(6, Math.max(2, (navigator.hardwareConcurrency || 4) - 2));
  for (let i = 0; i < n; i++) {
    try {
      const w = new Worker(new URL('./tegelwerk.js', import.meta.url), {
        type: 'module',
        name: JSON.stringify({
          id: STAD.id,
          versie: STAD.versie || '1.0.0',
          pakket: STAD._uitPakket ? 1 : 0,
          viaUrl: STAD._viaUrl ? 1 : 0,
          app: IN_APP ? 1 : 0,
          gaten: STAD.gaten,
        }),
      });
      const slot = { w, i, hoorde: 0, dood: false };
      w.onmessage = e => {
        const { id, v, fout } = e.data;
        slot.hoorde = performance.now();
        if (!id) return;
        const rec = wacht.get(id);
        wacht.delete(id);
        if (rec) {
          wBusy[rec.wi] = Math.max(0, (wBusy[rec.wi] || 1) - 1);
          fout ? rec.nee(new Error(fout)) : rec.ja(v);
        }
      };
      w.onerror = () => {
        slot.dood = true;
        for (const [id, rec] of wacht)
          if (rec.wi === i) {
            wacht.delete(id);
            rec.nee(new Error('werker'));
          }
        wBusy[i] = 0;
      };
      POOL.push(slot);
      wBusy.push(0);
    } catch {
      break;
    }
  }
  G.workers = POOL.length;
  return POOL.length ? POOL : null;
}
function kiesWerker() {
  const p = werkerPool();
  if (!p) return -1;
  let best = -1,
    load = 1e9;
  for (let i = 0; i < p.length; i++)
    if (!p[i].dood && wBusy[i] < load) {
      load = wBusy[i];
      best = i;
    }
  return best;
}
// een werker die niet antwoordt mag niets eeuwig laten wachten; kwam er sinds de vraag helemaal niets van hem, dan is hij dood
/** stuurt een vraag aan werker wi en faalt als hij te lang zwijgt */
export const vraagOp = (wi, m) =>
  new Promise((ja, nee) => {
    const id = wId++,
      slot = POOL[wi],
      sinds = performance.now();
    wBusy[wi] = (wBusy[wi] || 0) + 1;
    const klok = setTimeout(
      () => {
        wacht.delete(id);
        wBusy[wi] = Math.max(0, wBusy[wi] - 1);
        if (!(slot.hoorde > sinds)) slot.dood = true;
        nee(new Error('werker zwijgt'));
      },
      slot.hoorde ? 60000 : 20000
    );
    wacht.set(id, {
      ja: v => {
        clearTimeout(klok);
        ja(v);
      },
      nee: e => {
        clearTimeout(klok);
        nee(e);
      },
      wi,
    });
    slot.w.postMessage({ id, ...m });
  });
/** haalt een tegel of verre kaart op, via een werker of anders zelf */
export async function haal(naam, soort) {
  const wi = kiesWerker();
  if (wi >= 0 && !window.PAK)
    try {
      const v = await vraagOp(wi, { soort, url: new URL(stadsbestand(naam + '.bin'), document.baseURI).href });
      if (v?.cached) G.cacheHits = (G.cacheHits || 0) + 1;
      if (soort !== 'ver') v.wIdx = wi;
      return v;
    } catch {
      /* dan zelf */
    }
  const b = await uitpakUrl(naam);
  if (soort === 'ver') return verUit(b);
  const t = tegelUit(b);
  t.vakken = verdeel(t);
  return t;
}
