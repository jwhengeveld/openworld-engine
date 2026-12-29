// Meerijden als reiziger: welke rit het is, waar je bent, de stopknop, en een veilige plek om uit te stappen. Voor tram (meerijden.js) en bus (busreis.js).
import { roep } from '../kern/haken.js';
import { ground, collide, CLS } from '../kern/core.js';
import { cars } from '../leven/actors.js';
import { sfx } from '../geluid/audio.js';

/**
 * De rit van dit moment; wie iets wil tonen leest hier. st: de namen van de haltes, i: de halte waar hij heen rijdt of staat,
 * f: hoe ver tussen de vorige en die (0..1), stop: er is gedrukt, aan: je zit erin, staat: hij staat aan een halte met de deuren open.
 */
export const reis = {
  aan: false,
  soort: '',
  lijn: '',
  naar: '',
  st: [],
  i: 0,
  f: 0,
  stop: false,
  staat: false,
  van: 0,
  heel: false,
  m: 0,
  laat: 0,
  v: 0,
  wagen: null,
};
/** je stapt in: soort is 'tram' of 'bus' */
export function beginReis(o) {
  Object.assign(reis, { aan: true, stop: false, staat: false, f: 0, m: 0, laat: 0, v: 0, heel: false }, o);
  reis.van = reis.i;
  reis.wachtT = 0;
  roep('reis', 'in', reis);
}
/** een halte verder, of een andere kant op: st en i zijn nieuw */
export function keerReis(o) {
  Object.assign(reis, o, { stop: false, staat: false, f: 0 });
  reis.van = reis.i;
  roep('reis', 'keer', reis);
}
/** hij staat aan halte i */
export function haltReis(i) {
  reis.i = i;
  reis.f = 1;
  reis.staat = true;
  reis.wachtT = 0;
  if (reis.van === 0 && i === reis.st.length - 1) reis.heel = true;
  roep('reis', 'halte', reis);
}
/** hij rijdt weer weg, op weg naar halte i */
export function wegReis(i) {
  reis.staat = false;
  reis.stop = false;
  reis.i = i;
  roep('reis', 'weg', reis);
}
/** je staat weer buiten. eind: het was het eindpunt, of de rit hield op */
export function eindReis(eind = false) {
  if (!reis.aan) return;
  reis.aan = false;
  reis.stop = false;
  roep('reis', 'uit', reis, eind);
  reis.wagen = null;
}
/** de stopknop: hij stopt bij de volgende halte waar hij nog netjes kan stoppen */
export function drukStop(door = 'speler') {
  if (!reis.aan || reis.staat) return false;
  sfx.bell();
  const al = reis.stop;
  reis.stop = true;
  roep('reis', 'stop', reis, door, al);
  return true;
}

// ================= uitstappen
const STOEP = new Set([CLS.tiles, CLS.footasphalt, CLS.plaza, CLS.paved, CLS.platform]),
  BERM = new Set([CLS.grass, CLS.grasspave, CLS.sand, CLS.shrub, CLS.bank]),
  NOOIT = new Set([CLS.water, CLS.building, CLS.track]);
/** een plek op de stoep, vanaf (x, z) in de richting (nx, nz): tussen `van` en `tot` meter. Geeft { x, y, z, stoep } of null */
export function uitPlek(x, z, nx, nz, y, van = 0, tot = 8) {
  let best = null,
    prijs = 1e9;
  for (let o = van; o <= tot; o += 0.35)
    for (const l of [0, 1.2, -1.2, 2.8, -2.8]) {
      const px = x + nx * o - nz * l,
        pz = z + nz * o + nx * l,
        g = ground(px, pz, y + 1.4);
      if ((NOOIT.has(g.c) && !g.deck) || Math.abs(g.h - y) > 1.3) continue;
      const w = (STOEP.has(g.c) ? 0 : BERM.has(g.c) ? 20 : 45 - o * 2) + o + Math.abs(l) * 0.5;
      if (w >= prijs) continue;
      const p = { x: px, z: pz };
      collide(p, 0.35, g.h);
      if (Math.hypot(p.x - px, p.z - pz) > 0.05) continue;
      let vrij = true;
      cars.near(px, pz, 8, c => {
        const dx = px - c.x,
          dz = pz - c.z,
          co = Math.cos(c.h),
          si = -Math.sin(c.h),
          groot = c.type === 'bus' ? 6.4 : 2.9;
        if (Math.abs(dx * co + dz * si) < groot && Math.abs(dz * co - dx * si) < 1.6) vrij = false;
      });
      if (!vrij) continue;
      prijs = w;
      best = { x: px, y: g.h, z: pz, stoep: STOEP.has(g.c) };
    }
  return best;
}
