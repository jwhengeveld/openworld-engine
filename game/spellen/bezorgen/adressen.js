// Waar bezorgd wordt, in elke stad: brievenbussen langs gevels in een woonstraat, adressen uit de kaart, en een winkel of doorgaande weg als beginpunt.
import { ground, cls, rand, rayWalls, collide } from '../../engine/kern/core.js';
import { net, beginPlek } from '../../engine/wereld/net.js';
import { stroomKlaar } from '../../engine/wereld/world.js';
import { vakKlaar } from '../../engine/wereld/vakken.js';
import { game } from '../game.js';
import { stoep, openLucht, winkels, hussel, kies } from '../opdrachten/plaatsen.js';
import { t } from './taal/index.js';

export const afst = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const laad = (x, z) =>
  vakKlaar(x, z).then(() => Promise.race([stroomKlaar(x, z), new Promise(r => setTimeout(r, 12000))]));
const naamBij = e => net.names[e.n] || '';

/** plekken in de stad waar genoeg adressen om heen liggen, in willekeurige volgorde; zonder adressen: punten op woonstraten.
 *  Koos de speler zelf een straat of wijk, dan die plek en daarna de adressen er steeds iets verder omheen */
export function buurten(min, straal) {
  const b = beginPlek();
  if (b) {
    const d = a => Math.hypot(a.x - b.x, a.z - b.z),
      om = (game.addr || []).filter(a => rand(a.x, a.z) > 40).sort((p, q) => d(p) - d(q)),
      verder = [150, 300, 500, 800].map(r => om.find(a => d(a) > r)).filter(Boolean);
    return [b, ...verder].map(a => ({ x: a.x, z: a.z }));
  }
  const A = (game.addr || []).filter(a => rand(a.x, a.z) > 120),
    L = hussel([...A])
      .slice(0, 160)
      .filter(a => A.reduce((n, q) => n + (Math.hypot(q.x - a.x, q.z - a.z) < straal ? 1 : 0), 0) >= min);
  if (L.length) return L.map(a => ({ x: a.x, z: a.z }));
  if (A.length)
    return hussel([...A])
      .slice(0, 8)
      .map(a => ({ x: a.x, z: a.z }));
  return hussel(net.E.filter(e => e && e.n && e.k >= 4))
    .slice(0, 8)
    .map(e => ({ x: e.p[0][0], z: e.p[0][2] }));
}

/** huizen in de geladen straten rond (cx, cz): waar dwars op de straat een gevel staat komt een brievenbus aan de stoeprand */
export function huizen(cx, cz, R) {
  const L = [],
    nr = new Map();
  for (const e of net.E) {
    if (!e || !e.n || e.k < 3 || !naamBij(e)) continue;
    const m = e.p[e.p.length >> 1];
    if (Math.hypot(m[0] - cx, m[2] - cz) > R + e.L / 2) continue;
    let rest = 5;
    for (let i = 1; i < e.p.length; i++) {
      const a = e.p[i - 1],
        b = e.p[i],
        l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1,
        dx = (b[0] - a[0]) / l,
        dz = (b[2] - a[2]) / l;
      while (rest <= l) {
        const px = a[0] + dx * rest,
          pz = a[2] + dz * rest;
        rest += 9;
        if (Math.hypot(px - cx, pz - cz) > R) continue;
        for (const kant of [1, -1]) {
          const nx = -dz * kant,
            nz = dx * kant,
            y = ground(px, pz).h + 1.4,
            f = rayWalls(px + nx * 2.5, y, pz + nz * 2.5, px + nx * 22, y, pz + nz * 22);
          if (f >= 1) continue;
          const muur = 2.5 + f * 19.5;
          if (muur < 4) continue;
          const o = Math.min(muur - 0.9, e.k <= 4 ? 4.4 : e.k <= 6 ? 3.4 : 2.4),
            x = px + nx * o,
            z = pz + nz * o;
          if (
            rand(x, z) < 30 ||
            cls(x, z) === 17 ||
            !openLucht(x, z) ||
            collide({ x, z }, 0.3, ground(x, z).h) ||
            L.some(h => Math.hypot(h.x - x, h.z - z) < 11)
          )
            continue;
          const s = naamBij(e),
            k = s + kant,
            n = (nr.get(k) || 0) + 1;
          nr.set(k, n);
          L.push({ x, z, wx: px, wz: pz, nx, nz, straat: s, naam: `${s} ${n * 2 - (kant > 0 ? 1 : 0)}`, k: e.k });
        }
      }
    }
  }
  return L;
}

/** een wijk van n brievenbussen op volgorde: steeds de dichtstbijzijnde volgende, zodat je er vloeiend langs rijdt */
export function wijk(cx, cz, n) {
  const H = huizen(cx, cz, 260);
  if (!H.length) return [];
  // begin aan de rand van het groepje, anders loopt de ronde halverwege dood
  let nu = H.reduce((a, b) => {
    const da = Math.hypot(a.x - cx, a.z - cz),
      db = Math.hypot(b.x - cx, b.z - cz);
    return db > da && db < 110 ? b : a;
  });
  const L = [nu];
  while (L.length < n) {
    let beste = null,
      bd = 130;
    for (const h of H) {
      const d = afst(h, nu) + (h.straat === nu.straat ? 0 : 14);
      if (d < bd && !L.some(q => afst(q, h) < 16)) {
        bd = d;
        beste = h;
      }
    }
    if (!beste) break;
    L.push((nu = beste));
  }
  return L;
}

/** tot n adressen tussen min en max meter van (x, z), elk minstens `apart` van elkaar, met een punt op de stoep om te staan */
export function adressen(x, z, min, max, n, apart = 60, niet = []) {
  const L = [],
    vrij = p =>
      rand(p.x, p.z) > 30 &&
      cls(p.x, p.z) !== 17 &&
      openLucht(p.x, p.z) &&
      ![...L, ...niet].some(q => afst(q, p) < apart);
  for (const a of hussel(
    (game.addr || []).filter(a => {
      const d = Math.hypot(a.x - x, a.z - z);
      return d >= min && d <= max;
    })
  )) {
    if (L.length >= n) return L;
    const p = stoep(a.x, a.z);
    if (Math.hypot(p.x - a.x, p.z - a.z) < 30 && vrij(p))
      L.push({ x: p.x, z: p.z, straat: a.s, naam: `${a.s} ${a.n}` });
  }
  // te weinig in de kaart: gevels in de geladen straten
  if (L.length < n)
    for (const h of hussel(huizen(x, z, Math.min(max, 320)))) {
      if (L.length >= n) break;
      if (Math.hypot(h.x - x, h.z - z) >= min && vrij(h)) L.push({ x: h.x, z: h.z, straat: h.straat, naam: h.naam });
    }
  return L;
}

/** de voordeur van een winkel van deze soorten, en anders een plek langs een doorgaande weg */
export function zaken(x, z, straal, soorten, n) {
  const L = winkels(x, z, 0, straal, soorten)
    .slice(0, n)
    .map(w => ({ x: w.x, z: w.z, naam: w.naam, winkel: true }));
  if (L.length) return L;
  const W = net.E.filter(e => e && e.n && e.k <= 4 && naamBij(e))
    .map(e => ({ m: e.p[e.p.length >> 1], e }))
    .filter(
      q => Math.hypot(q.m[0] - x, q.m[2] - z) < straal + 200 && rand(q.m[0], q.m[2]) > 40 && openLucht(q.m[0], q.m[2])
    );
  if (!W.length) return [{ x, z, naam: t('adres.deKeuken') }];
  const q = kies(W),
    p = stoep(q.m[0] + 4, q.m[2] + 4);
  return [{ x: p.x, z: p.z, naam: t('adres.deKeukenAan', { straat: naamBij(q.e) }) }];
}
