// Hulpdraad: haalt tegels op, pakt ze uit en bouwt de geveldetails, zodat het beeld niet hapert.
import { uitpak, tegelUit, verUit, buffers } from './tegel.js'; import { cel, verdeel } from './gevel.js';
const BEW = new Map(); // wat de geveldetails per tegel nodig hebben, blijft hier
onmessage = async e => {
  const { id, url, soort, k, c, s } = e.data;
  try {
    if (soort === 'weg') { BEW.delete(k); return; }
    if (soort === 'cel') { const v = cel(BEW.get(k), c, s); postMessage({ id, v }, v ? [v.p.buffer, v.n.buffer, v.c.buffer, v.r.buffer, v.ix.buffer] : []); return; }
    const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const b = await uitpak(new Uint8Array(await r.arrayBuffer()));
    if (soort === 'ver') { const v = verUit(b); postMessage({ id, v }, [v.v.buffer, v.ix.buffer]); return; }
    const v = tegelUit(b), t = { ix: v.ix, iy: v.iy, gevel: v.gevel, dak: v.dak, hoogte: v.hoogte.slice() }; v.vakken = verdeel(t); v.via = 1; BEW.set((v.ix + 50) * 100 + v.iy + 50, t); delete v.gevel; delete v.dak; postMessage({ id, v }, buffers(v));
  } catch (f) { postMessage({ id, fout: String(f) }); }
};
postMessage({ id: 0 });
