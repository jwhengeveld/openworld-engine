// Hulpdraad: haalt tegels op (uit een los geïnstalleerde stad, anders uit de cache, anders van het net), pakt ze uit en bouwt de geveldetails, zodat het beeld niet hapert.
import { uitpak, tegelUit, verUit, buffers } from './tegel.js';
import { cel, verdeel } from './gevel.js';
import { cacheGet, cachePut, cacheDel, cityPackGet, haalNet } from '../kern/cache.js';
let meta = {};
try {
  meta = JSON.parse(globalThis.name || '{}');
} catch {}
globalThis.STAD = {
  id: meta.id || 'nieuwegein',
  versie: meta.versie || '1.0.0',
  gaten: meta.gaten || {},
  _viaUrl: !!meta.viaUrl,
};
const BEW = new Map(); // wat de geveldetails per tegel nodig hebben, blijft hier
onmessage = async e => {
  const { id, url, soort, k, c, s } = e.data;
  try {
    if (soort === 'weg') {
      BEW.delete(k);
      return;
    }
    if (soort === 'cel') {
      const v = cel(BEW.get(k), c, s);
      postMessage({ id, v }, v ? [v.p.buffer, v.n.buffer, v.c.buffer, v.r.buffer, v.ix.buffer] : []);
      return;
    }
    const ck = new URL(url).pathname.replace(/^.*?\/steden\//, 'steden/');
    const thuis = meta.app && new URL(url).origin === location.origin; // in de app staat de tegel al op het toestel
    // bewaren pas als het te lezen is: anders staat een inlogpagina van wifi voorgoed in de opslag
    const lees = async raw => {
      const b = await uitpak(raw[0] === 31 ? raw : raw.slice());
      return soort === 'ver' ? verUit(b) : tegelUit(b);
    };
    let raw = meta.pakket ? await cityPackGet(globalThis.STAD.id, ck.replace(/^steden\/[^/]+\//, '')) : null,
      v = null,
      cached = 1;
    if (raw) v = await lees(raw);
    else if (!thuis && (raw = await cacheGet(ck)))
      try {
        v = await lees(raw);
      } catch {
        await cacheDel(ck);
      }
    if (!v) {
      cached = 0;
      raw = await haalNet(url);
      v = await lees(raw);
      if (!thuis) cachePut(ck, raw);
    }
    if (soort === 'ver') {
      if (cached) v.cached = 1;
      postMessage({ id, v }, [v.v.buffer, v.ix.buffer]);
      return;
    }
    const t = { ix: v.ix, iy: v.iy, gevel: v.gevel, dak: v.dak, hoogte: v.hoogte.slice() };
    v.vakken = verdeel(t);
    v.via = 1;
    if (cached) v.cached = 1;
    BEW.set((v.ix + 50) * 100 + v.iy + 50, t);
    delete v.gevel;
    delete v.dak;
    postMessage({ id, v }, buffers(v));
  } catch (f) {
    postMessage({ id, fout: String(f) });
  }
};
postMessage({ id: 0 });
