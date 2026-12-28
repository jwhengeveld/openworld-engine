// Hulpdraad: haalt tegels op, pakt ze uit en bouwt de geveldetails, zodat het beeld niet hapert.
import { uitpak, tegelUit, verUit, buffers } from './tegel.js'; import { cel, verdeel } from './gevel.js'; import { cacheGet, cachePut } from '../kern/cache.js';
const BEW = new Map(); // wat de geveldetails per tegel nodig hebben, blijft hier
onmessage = async e => {
  const { id, url, soort, k, c, s } = e.data;
  try {
    if (soort === 'weg') { BEW.delete(k); return; }
    if (soort === 'cel') { const v = cel(BEW.get(k), c, s); postMessage({ id, v }, v ? [v.p.buffer, v.n.buffer, v.c.buffer, v.r.buffer, v.ix.buffer] : []); return; }
    const ck = new URL(url).pathname.replace(/^.*?\/steden\//, 'steden/');
    let raw = await cacheGet(ck), cached = 1;
    if (!raw) { cached = 0; const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); raw = new Uint8Array(await r.arrayBuffer()); cachePut(ck, raw); }
    const b = await uitpak(raw);
    if (soort === 'ver') { const v = verUit(b); if (cached) v.cached = 1; postMessage({ id, v }, [v.v.buffer, v.ix.buffer]); return; }
    const v = tegelUit(b), t = { ix: v.ix, iy: v.iy, gevel: v.gevel, dak: v.dak, hoogte: v.hoogte.slice() }; v.vakken = verdeel(t); v.via = 1; if (cached) v.cached = 1; BEW.set((v.ix + 50) * 100 + v.iy + 50, t); delete v.gevel; delete v.dak; postMessage({ id, v }, buffers(v));
  } catch (f) { postMessage({ id, fout: String(f) }); }
};
postMessage({ id: 0 });
