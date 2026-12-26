// Live tram en bus door Nieuwegein: plek, vertraging, uitgevallen ritten en omleidingen. Open data van OVapi (GTFS-Realtime, gtfs.ovapi.nl).
import { bron, antwoord, mis, pb, tekst, int } from './_hulp.mjs'; import { LIJNEN, HALTES } from './_lijnen.mjs';
const B = 'https://gtfs.ovapi.nl/nl/', L = new Set(LIJNEN), H = new Set(HALTES), les = b => pb(new Uint8Array(b));
export async function GET() {
  try {
    const [vp, tu, al] = await Promise.all([bron(B + 'vehiclePositions.pb', 45), bron(B + 'tripUpdates.pb', 300).catch(() => null), bron(B + 'alerts.pb', 600).catch(() => null)]), m = les(vp), v = [], x = [], n = [];
    const sleutel = e => { const q = tekst(e[1][0]).split(':'); return L.has(q[1] + ':' + q[2]) ? [q[1] + ':' + q[2], +q[3], q[0]] : null; };
    for (const b of m[2] || []) { const e = pb(b), k = sleutel(e); if (!k || !e[4]) continue; const w = pb(e[4][0]), p = w[2] && pb(w[2][0]), d = w[1003] && pb(w[1003][0]); v.push([k[0], k[1], d?.[1] ? int(d[1][0]) : 0, p ? +p[1][0].toFixed(5) : 0, p ? +p[2][0].toFixed(5) : 0, w[5]?.[0] || 0, w[8] ? tekst(pb(w[8][0])[2]?.[0]) : '', k[2]]); }
    if (tu) for (const b of les(tu)[2] || []) { const e = pb(b), k = sleutel(e); if (k && e[3] && pb(pb(e[3][0])[1][0])[4]?.[0] === 3) x.push([k[0], k[1], k[2]]); }
    if (al) for (const b of les(al)[2] || []) { const e = pb(b); if (!e[5]) continue; const a = pb(e[5][0]), nu = Date.now() / 1000, open = !a[1] || a[1].some(q => { const p = pb(q); return (!p[1] || p[1][0] <= nu) && (!p[2] || p[2][0] >= nu); }), h = (a[5] || []).map(q => tekst(pb(q)[5]?.[0])).filter(q => H.has(q)); if (open && h.length) n.push([[...new Set(h)], tekst(pb(pb((a[11] || a[10])[0])[1][0])[1]?.[0]).slice(0, 300)]); }
    return antwoord({ t: pb(m[1][0])[3]?.[0] || 0, v, x, n, bron: 'OVapi / Stichting OpenGeo' }, 45);
  } catch (e) { return mis(e); }
}
