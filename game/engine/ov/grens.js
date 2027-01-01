// Doorrijden naar de stad ernaast: rijd je met tram, bus of trein aan de rand van de kaart verder, dan zoeken we of daar een andere
// stad ligt waar dezelfde lijn doorloopt. Alle steden staan in Rijksdriehoek (stad.json: rd en venster), dus een plek in de ene stad
// is om te rekenen naar de andere. De overtocht onthouden we in sessionStorage; daarna laadt de pagina de andere stad.
import { STAD, STAD_ID } from '../kern/stad.js';
import { gladSpoor } from './rijlijn.js';
const SLEUTEL = 'ov-overtocht',
  haal = async p => {
    try {
      const r = await fetch(p, { signal: AbortSignal.timeout?.(20000) });
      return r.ok ? await r.json() : null;
    } catch {
      return null;
    }
  };
const eenmaal = new Map(),
  json = p => {
    let q = eenmaal.get(p);
    if (!q)
      eenmaal.set(
        p,
        (q = haal(p).then(j => {
          if (!j) eenmaal.delete(p);
          return j;
        }))
      );
    return q;
  };
const naarRd = (x, z, rd = STAD.rd) => [rd[0] + x, rd[1] - z],
  naarWereld = (p, rd = STAD.rd) => [p[0] - rd[0], rd[1] - p[1]];

/** de sporen van een stad uit world.json, in dezelfde volgorde en met dezelfde afstanden als tram.js ze maakt: { nr, i (spoornummer), p: [{ x, z, s }], L } */
export function sporen(W) {
  const uit = [];
  (W?.lijnen || [])
    .filter(l => l.r?.length > 1 && l.p?.[0]?.length && l.p[1]?.length)
    .slice(0, 2)
    .forEach((l, i) =>
      l.r.slice(0, 2).forEach((r, d) => {
        const p = [];
        let L = 0;
        for (let j = 0; j < r.length; j += 3) {
          const x = r[j],
            z = -r[j + 1],
            o = p[p.length - 1];
          if (o) {
            const m = Math.hypot(x - o.x, z - o.z);
            if (m < 0.05) continue;
            L += m;
          }
          p.push({ x, z, s: L });
        }
        uit.push({ nr: String(l.n), i: i * 2 + d, p, L });
      })
    );
  return uit;
}
/** het punt op de lijnen dat het dichtst bij (x, z) ligt en dezelfde kant op gaat (hx, hz); null als er niets binnen `max` meter is */
export function dichtstbij(lijnen, x, z, hx, hz, max = 600) {
  let b = null;
  for (const t of lijnen)
    for (let i = 1; i < t.p.length; i++) {
      const a = t.p[i - 1],
        c = t.p[i],
        vx = c.x - a.x,
        vz = c.z - a.z,
        l = vx * vx + vz * vz;
      if (!l || vx * hx + vz * hz < 0.5 * Math.sqrt(l)) continue;
      const u = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / l)),
        d = Math.hypot(a.x + vx * u - x, a.z + vz * u - z);
      if (d < max && (!b || d < b.d)) b = { d, t, s: a.s + (c.s - a.s) * u, x: a.x + vx * u, z: a.z + vz * u };
    }
  return b;
}
/** de buslijnen uit ov.json als lijnen met punten (alleen die met dit nummer) */
function busvormen(O, nr) {
  if (!O) return [];
  return O.patronen
    .filter(p => String(O.lijnen[p[0]]?.[1]) === nr)
    .map(p => {
      const s = p[3],
        pts = [];
      let x = 0,
        y = 0,
        d = 0;
      for (let i = 0; i < s.length; i += 3) {
        x += s[i];
        y += s[i + 1];
        d += s[i + 2];
        pts.push({ x: x / 10, z: -y / 10, s: d });
      }
      return { nr, p: pts, L: d };
    });
}

import { laadStadInhoud } from '../kern/bron/stadinhoud.js';
/** de wereld van een buurstad met hetzelfde gladgestreken spoor als de tram daar zelf rijdt (gladSpoor past de gegevens aan: een keer) */
const glad = W => {
  if (W && !W._glad) {
    W._glad = 1;
    gladSpoor(W);
  }
  return W;
};

/** ligt er voorbij deze plek een andere stad waar de lijn verder gaat? soort: 'tram' (of 'trein') of 'bus'; (hx, hz) is de rijrichting.
 *  Geeft { id, naam, lijn, soort, rd, hx, hz } of null. `lijst` is er voor proeven: [{ id, stad, basis }] in plaats van steden.json */
export async function overkant({ soort, lijn, x, z, hx, hz }, lijst) {
  if (!STAD.rd) return null;
  const rd = naarRd(x, z),
    h = Math.hypot(hx, hz) || 1;
  hx /= h;
  hz /= h;
  lijst ||=
    (await json('steden/steden.json'))?.steden?.filter(s => s.id !== STAD_ID && /^[a-z0-9-]+$/.test(s.id)) || [];
  for (const q of lijst) {
    const S0 = q.stad || (await json(`steden/${q.id}/stad.json`)),
      S = S0 && !q.stad ? await laadStadInhoud(S0, pad => json(`steden/${q.id}/${pad}`)) : S0,
      V = S?.venster;
    if (!S?.rd || !V || (!q.basis && S.data && S.data !== `steden/${q.id}/data/`))
      continue; /* een proefstad die de gegevens van een andere stad leent is geen buurstad */
    const [a, b] = naarWereld(rd, S.rd);
    if (a < V.x - 400 || a > V.x + V.w + 400 || b < V.z - 400 || b > V.z + V.h + 400) continue;
    const basis = q.basis || S.data || `steden/${q.id}/data/`,
      L =
        soort === 'bus'
          ? busvormen(await json(basis + 'ov.json'), lijn)
          : sporen(glad(await json(basis + 'world.json'))).filter(t => t.nr === lijn);
    // de lijn moet daar ook echt liggen en nog een eind doorgaan, anders sta je er meteen weer aan het eind
    const d = dichtstbij(L, a, b, hx, hz, 250);
    if (d && d.t.L - d.s > 200) return { id: q.id, naam: S.naam || q.naam || q.id, lijn, soort, rd, hx, hz };
  }
  return null;
}

/** naar de andere stad; de andere dingen in het adres (kwaliteit, seizoen) blijven staan */
export function steekOver(doel, extra = {}) {
  try {
    sessionStorage.setItem(SLEUTEL, JSON.stringify({ ...doel, ...extra, van: STAD_ID, om: Date.now() }));
  } catch {
    return false;
  }
  const u = new URL(location.href);
  u.searchParams.set('stad', doel.id);
  u.searchParams.delete('stadUrl');
  location.assign(u);
  return true;
}
/** komen we net uit een andere stad? Kijken zonder weg te halen; `klaar()` haalt het weg. x en z zijn de plek in deze stad */
export function aankomst() {
  let o = null;
  try {
    o = JSON.parse(sessionStorage.getItem(SLEUTEL));
  } catch {}
  if (!o || o.id !== STAD_ID || Date.now() - o.om > 6e5 || !STAD.rd) return null;
  const [x, z] = naarWereld(o.rd);
  return { ...o, x, z };
}
/** wist de bewaarde overtocht na aankomst in de nieuwe stad */
export const aangekomen = () => {
  try {
    sessionStorage.removeItem(SLEUTEL);
  } catch {}
};
