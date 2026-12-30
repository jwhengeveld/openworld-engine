// Gebouwen uit OpenStreetMap aanvullen met een andere bron (Overture, een landelijke of stedelijke kaart): wat de kaart zelf zegt gaat voor, de rest komt erbij.
// Een gebouw uit een bron: { lat, lon (zwaartepunt), hoogte?, verdiepingen?, dakvorm?, dakhoogte?, kleur?, ring?: [[lon, lat]] (hele omtrek: dan mag het er als nieuw gebouw bij) }.
import { opp } from './meetkunde.js';
const CEL = 100;
const inRing = (p, x, y) => {
  let binnen = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
    if (p[i + 1] > y !== p[j + 1] > y && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i])
      binnen = !binnen;
  return binnen;
};
const doos = r => {
  const d = [1e9, 1e9, -1e9, -1e9];
  for (let i = 0; i < r.length; i += 2) {
    d[0] = Math.min(d[0], r[i]);
    d[1] = Math.min(d[1], r[i + 1]);
    d[2] = Math.max(d[2], r[i]);
    d[3] = Math.max(d[3], r[i + 1]);
  }
  return d;
};
const raster = () => {
  const M = new Map(),
    over = ([a, b, c, d], f) => {
      for (let x = Math.floor(a / CEL); x <= Math.floor(c / CEL); x++)
        for (let y = Math.floor(b / CEL); y <= Math.floor(d / CEL); y++) f(x + ',' + y);
    };
  return {
    zet: (d, q) => over(d, k => (M.get(k) || M.set(k, []).get(k)).push(q)),
    bij: d => {
      const uit = new Set();
      over(d, k => M.get(k)?.forEach(q => uit.add(q)));
      return uit;
    },
  };
};
/** welke tags een bron kan leveren */
const tags = g => ({
  ...(g.hoogte > 1 ? { height: String(g.hoogte) } : {}),
  ...(g.verdiepingen > 0 ? { 'building:levels': String(g.verdiepingen) } : {}),
  ...(g.dakvorm ? { 'roof:shape': g.dakvorm } : {}),
  ...(g.dakhoogte > 0 ? { 'roof:height': String(g.dakhoogte) } : {}),
  ...(/^#?[0-9a-z]+$/i.test(g.kleur || '') ? { 'roof:colour': g.kleur } : {}),
});
/** L: [{ e, t, R, van? }] uit gebouwen.js; G: gebouwen uit één bron; naar(breedte, lengte) -> meters. Geeft L met aangevulde tags en de gebouwen die alleen in de bron staan */
export function aanvullen(L, G, naar) {
  if (!G?.length) return L;
  const punten = raster(),
    vlakken = raster();
  for (const g of G) {
    const [x, y] = naar(g.lat, g.lon);
    punten.zet([x, y, x, y], { g, x, y });
  }
  const uit = L.map(q => {
    const r = q.R[0],
      d = doos(r);
    vlakken.zet(d, { r, d });
    let beste = null;
    for (const p of punten.bij(d)) if (inRing(r, p.x, p.y) && !(beste && (beste.g.m2 || 0) >= (p.g.m2 || 0))) beste = p;
    if (!beste) return q;
    const t = { ...tags(beste.g), ...q.t };
    // een eigen aantal verdiepingen gaat voor de hoogte van een ander
    if (+q.t['building:levels'] > 0 && !q.t.height) delete t.height;
    return { ...q, t };
  });
  for (const g of G) {
    if (!g.ring || g.ring.length < 3) continue;
    const r = g.ring.flatMap(([lo, la]) => naar(la, lo));
    if (r.length >= 8 && r.at(-2) === r[0] && r.at(-1) === r[1]) r.length -= 2;
    const d = doos(r),
      [cx, cy] = naar(g.lat, g.lon),
      bezet = [...vlakken.bij(d)].some(q => {
        if (q.d[0] > d[2] || q.d[2] < d[0] || q.d[1] > d[3] || q.d[3] < d[1]) return false;
        if (inRing(q.r, cx, cy)) return true;
        for (let i = 0; i < r.length; i += 2) if (inRing(q.r, r[i], r[i + 1])) return true;
        for (let i = 0; i < q.r.length; i += 2) if (inRing(r, q.r[i], q.r[i + 1])) return true;
        return false;
      });
    if (bezet || Math.abs(opp(r)) < 5) continue;
    vlakken.zet(d, { r, d });
    // een vast nummer uit de plek: hetzelfde gebouw ziet er elke keer hetzelfde uit
    const id = Math.abs(Math.round(g.lat * 1e5) * 7919 + Math.round(g.lon * 1e5)) % 999999937;
    uit.push({ e: { id }, t: { building: 'yes', ...tags(g) }, R: [r] });
  }
  return uit;
}
