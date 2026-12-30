// Gebouwen uit OpenStreetMap buiten Nederland: onderdelen (building:part), maten als tekst, en een geschatte hoogte uit de buren.
import { opp, zwaar } from './meetkunde.js';
import { ringen } from './bronnen.js';
/** een maat uit OpenStreetMap in meters: "12", "12 m", "40'" of "40 ft" */
export const meter = v => parseFloat(v) * (/'|ft|feet/i.test(v || '') ? 0.3048 : 1);
const inRing = (p, x, y) => {
  let binnen = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
    if (p[i + 1] > y !== p[j + 1] > y && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i])
      binnen = !binnen;
  return binnen;
};
const isPand = t => t.building && t.building !== 'no';
/** Welke dingen worden een gebouw: [{ e, t, R }]. Een omtrek waar onderdelen op staan die hem voor het grootste deel vullen, valt weg: de onderdelen vertellen het beter.
 *  Onderdelen zonder zo'n omtrek doen niet mee, dan stonden ze dwars door het gebouw heen */
export function gebouwen(osm) {
  const cel = (x, y) => Math.floor(x / 100) + ',' + Math.floor(y / 100),
    M = new Map(),
    om = [];
  for (const e of osm) {
    const t = e.tags || {},
      deel = !isPand(t) && t['building:part'] && t['building:part'] !== 'no';
    if ((!deel && !isPand(t)) || t.location === 'underground' || +t.layer < 0) continue;
    for (const R of ringen(e)) {
      if (!deel) om.push({ e, t, R });
      else {
        const c = zwaar(R[0]),
          k = cel(...c);
        (M.get(k) || M.set(k, []).get(k)).push({ e, t, R, c, m2: Math.abs(opp(R[0])), deel: true });
      }
    }
  }
  if (!M.size) return om;
  const uit = [];
  for (const q of om) {
    const r = q.R[0];
    let a = 1e9,
      b = 1e9,
      c = -1e9,
      d = -1e9;
    for (let i = 0; i < r.length; i += 2) [a, b, c, d] = [Math.min(a, r[i]), Math.min(b, r[i + 1]), Math.max(c, r[i]), Math.max(d, r[i + 1])]; // prettier-ignore
    const hier = [];
    for (let x = Math.floor(a / 100); x <= Math.floor(c / 100); x++)
      for (let y = Math.floor(b / 100); y <= Math.floor(d / 100); y++)
        for (const p of M.get(x + ',' + y) || []) if (!p.van && inRing(r, ...p.c)) hier.push(p);
    // onderdelen boven elkaar tellen dubbel; dat is goed, het gaat erom of de omtrek gevuld is
    if (hier.reduce((s, p) => s + p.m2, 0) < 0.6 * Math.abs(opp(r))) uit.push(q);
    else for (const p of hier) p.van = q.t;
  }
  for (const L of M.values()) for (const p of L) if (p.van) uit.push(p);
  return uit;
}
/** de hoogte zoals de kaart hem geeft, of NaN */
export const bekend = t => meter(t.height) > 1 ? meter(t.height) : +t['building:levels'] > 0 ? +t['building:levels'] * 3 + 0.5 : NaN; // prettier-ignore
/** (x, y) -> de middelste bekende hoogte van de gebouwen in de buurt, of NaN. Zo krijgt een wijk met vijf lagen ook vijf lagen waar de kaart niets zegt */
export function buurthoogte(L) {
  const cel = v => Math.floor(v / 200),
    M = new Map();
  for (const { t, R } of L) {
    const h = bekend(t);
    if (!(h < 60) || Math.abs(opp(R[0])) < 60) continue; // een toren zegt niets over zijn buren
    const [x, y] = zwaar(R[0]),
      k = cel(x) + ',' + cel(y);
    (M.get(k) || M.set(k, []).get(k)).push(h);
  }
  const uit = new Map();
  return (x, y) => {
    const k = cel(x) + ',' + cel(y);
    let h = uit.get(k);
    if (h === undefined) {
      const l = [];
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) l.push(...(M.get(cel(x) + i + ',' + (cel(y) + j)) || [])); // prettier-ignore
      uit.set(k, (h = l.length < 4 ? NaN : l.sort((a, b) => a - b)[l.length >> 1]));
    }
    return h;
  };
}
