// Live snelweg rond Nieuwegein: wat er op de matrixborden staat, en drukte en snelheid per meetpunt. Open data van NDW (opendata.ndw.nu, CC0).
import { gunzipSync } from 'node:zlib'; import { bron, antwoord, mis } from './_hulp.mjs'; import { BORDEN, PUNTEN } from './_weg.mjs';
const B = 'https://opendata.ndw.nu/', bi = new Map(BORDEN.map((u, i) => [u, i])), pi = new Map(PUNTEN.map((p, i) => [p[0], i])); const lees = b => { b = Buffer.from(b); return (b[0] === 31 && b[1] === 139 ? gunzipSync(b) : b).toString('latin1'); };
/** wat het bord toont: '' leeg, 'x' rood kruis, 'o' groene pijl, 'e' einde, '<' en '>' ga naar links of rechts, of een snelheid; ! erachter = knipperend */
const code = d => { const s = /<speedlimit[^>]*>(\d+)/.exec(d); return (s ? s[1] : d.includes('<lane_closed ') ? 'x' : d.includes('<lane_closed_ahead') ? (d.includes('merge_left') ? '<' : '>') : d.includes('<lane_open') ? 'o' : d.includes('<restriction_end') ? 'e' : '') + (/flashing="true"/.test(d) ? '!' : ''); };
let oud = null, klaar = null;
export async function GET() {
  try {
    const [m, s] = await Promise.all([bron(B + 'Matrixsignaalinformatie.xml.gz', 50), bron(B + 'snelheden_en_intensiteiten_meetgegevens.xml.gz', 55)]); if (oud?.[0] === m && oud[1] === s) return antwoord(klaar, 50);
    const b = BORDEN.map(() => ''), p = PUNTEN.map(() => 0); for (const q of lees(m).matchAll(/<uuid>([\w-]{36})<\/uuid><\/sign_id><display>(.*?)<\/display>/gs)) { const i = bi.get(q[1]); if (i !== undefined) b[i] = code(q[2]); }
    const t = lees(s), R = /<roa:measurementSiteReference [^>]*?id="([^"]+)"/g; for (let q; (q = R.exec(t));) { const i = pi.get(q[1]); if (i === undefined) continue; const e = t.indexOf('</roa:siteMeasurements>', q.index), d = t.slice(q.index, e).split('<roa:physicalQuantity index="').slice(1), W = {}; for (const z of d) { const v = /<com:(?:vehicleFlowRate|speed)>([-\d.]+)</.exec(z); if (v) W[parseInt(z)] = +v[1]; } let n = 0, sn = 0, k = 0; PUNTEN[i][1].forEach((a, j) => { const f = W[a], v = W[PUNTEN[i][2][j]]; if (f >= 0) { n += f; if (v > 0) { sn += v * Math.max(f, 1); k += Math.max(f, 1); } } }); p[i] = [n, k ? Math.round(sn / k) : 0]; R.lastIndex = e; }
    oud = [m, s]; klaar = { t: Date.now() / 1000 | 0, b, p, bron: 'NDW' }; return antwoord(klaar, 50);
  } catch (e) { return mis(e); }
}
