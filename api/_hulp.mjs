// Gedeeld door de live-functies: een klein geheugen per bron, een protobuf-lezer en het antwoord met bewaartijd voor het CDN.
const hok = {};
/** haalt een open bron hooguit eens per `sec` seconden op en vraagt daarna alleen of er iets nieuws is */
export async function bron(url, sec, soort = 'arrayBuffer') {
  const h = hok[url] ||= { t: 0 }, nu = Date.now(); if (h.d && nu - h.t < sec * 1000) return h.d; if (h.bezig) return h.bezig;
  return h.bezig = (async () => { try { const k = { 'User-Agent': process.env.LIVE_AFZENDER || 'open-data-client/1.0' }; if (h.d && h.tag) k['If-None-Match'] = h.tag; const r = await fetch(url, { headers: k, signal: AbortSignal.timeout(12000) }); if (r.status !== 304) { if (!r.ok) throw Error(url + ' gaf ' + r.status); h.d = await r[soort](); h.tag = r.headers.get('etag'); } h.t = nu; return h.d; } catch (e) { if (h.d && nu - h.t < 9e5) return h.d; throw e; } finally { h.bezig = null; } })();
}
export const antwoord = (o, sec) => new Response(JSON.stringify(o), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Cache-Control': `public, max-age=0, s-maxage=${sec}, stale-while-revalidate=${sec}` } });
export const mis = e => { console.error(e); return new Response('{"fout":"De bron geeft nu geen antwoord"}', { status: 503, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=0, s-maxage=20' } }); };
const T = new TextDecoder();
/** protobuf zonder schema: {veldnummer: [waarden]}; getallen als Number, tekst en berichten als bytes */
export function pb(b) {
  const o = {}, V = new DataView(b.buffer, b.byteOffset, b.byteLength); let i = 0; const vi = () => { let v = 0, m = 1, c; do { c = b[i++]; v += (c & 127) * m; m *= 128; } while (c > 127); return v; };
  while (i < b.length) { const k = vi(), f = Math.floor(k / 8); let v; switch (k & 7) { case 0: v = vi(); break; case 1: v = V.getFloat64(i, true); i += 8; break; case 2: { const n = vi(); v = b.subarray(i, i + n); i += n; break; } case 5: v = V.getFloat32(i, true); i += 4; break; default: throw Error('onbekend veld'); } (o[f] ||= []).push(v); } return o; }
export const tekst = b => b ? T.decode(b) : '';
/** protobuf int32: negatieve getallen staan er als 64 bits in */
export const int = v => v > 2 ** 62 ? v - 2 ** 64 : v;
