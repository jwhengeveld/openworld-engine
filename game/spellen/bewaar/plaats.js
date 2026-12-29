// Waar de speler staat en waarin: opschrijven, en hem daar later weer neerzetten op een plek waar hij veilig staat.
import { G, CLS, ground, rand } from '../../engine/kern/core.js';
import { TYPES } from '../../engine/bouw/geo.js';
import { inside } from '../../engine/wereld/shops.js';
import { nearest, CARS, BIKES, FEET } from '../../engine/wereld/net.js';
import { cars, moving, makeCar } from '../../engine/leven/actors.js';
import { pl, place, enterCar } from '../../engine/speler/player.js';
import { solids } from '../../engine/speler/vast.js';
import { camOpnieuw } from '../../engine/speler/camera.js';

const r = (v, n = 100) => Math.round(v * n) / n,
  kort = (L, n = 1000) => (Array.isArray(L) ? L.map(v => r(v, n)) : null),
  nat = g => g.c === CLS.water && !g.deck,
  /** wegen waar je met dit voertuig mag staan */
  OK = { auto: CARS, fiets: BIKES, voet: FEET };

/** { plek, hoe } van dit moment, of null als dit geen goed moment is: een val, onder water, in een winkel of in de lucht */
export function neemPlaats() {
  if (pl.reis || inside.on || pl.lift || pl.swim || pl.fly) return null;
  let { x, y, z } = pl,
    hoe = { soort: 'voet' };
  if (pl.mode === 'walk') {
    if (pl.air > 0.15 || Math.abs(pl.vy) > 1) return null;
  } else if (pl.mode === 'car') {
    const c = pl.car;
    if (!c || !Object.hasOwn(TYPES, c.type)) return null;
    hoe = {
      soort: 'auto',
      type: c.type,
      kl: kort(c.col),
      bel: c.bel ?? -1,
      kit: c.kit || '',
      sch: kort(c.sch),
      schade: r(c.schade || 0),
    };
  } else if (pl.mode === 'bike') hoe = { soort: 'fiets', kl: kort(pl.bc), model: pl.soort || '' };
  else if (pl.mode === 'boat' || pl.mode === 'tram') {
    // varend of meerijdend: straks sta je op de dichtstbijzijnde kant
    const q = nearest(x, z, FEET, 250);
    if (!q) return null;
    ({ x, y, z } = q);
  } else return null;
  const g = ground(x, z, y + 1.2);
  if (nat(g) || Math.abs(g.h - y) > 1.6) return null;
  return { plek: { x: r(x), y: r(y), z: r(z), h: r(pl.h, 1000), yaw: r(pl.yaw, 1000) }, hoe };
}

/** wacht tot de stad rond de speler geladen is (place zet pl.reis zolang het duurt) */
async function geland() {
  for (let i = 0; i < 300 && pl.reis; i++) await new Promise(f => setTimeout(f, 100));
  return !pl.reis;
}
/** voertuig onder de speler, op de plek waar hij staat */
function stapIn(hoe, h) {
  if (hoe.soort === 'auto') {
    for (let i = moving.length - 1; i >= 0; i--)
      if (Math.hypot(moving[i].x - pl.x, moving[i].z - pl.z) < 14) {
        cars.del(moving[i]);
        moving.splice(i, 1);
      }
    const weg = [];
    cars.near(pl.x, pl.z, 5, c => weg.push(c));
    weg.forEach(c => cars.del(c));
    const c = makeCar({
      type: hoe.type,
      ...(hoe.kl ? { col: [...hoe.kl] } : {}),
      bel: hoe.bel,
      kit: hoe.kit,
      sch: hoe.sch && [...hoe.sch],
      schade: hoe.schade,
      x: pl.x,
      y: pl.y,
      z: pl.z,
      h,
      state: 'park',
      gestolen: true,
    });
    cars.add(c);
    enterCar(c);
  } else if (hoe.soort === 'fiets') {
    const q = [pl.x, pl.y, pl.z, h, 1, hoe.kl || pl.bc];
    q.uit = 1;
    if (hoe.model) pl.soort = hoe.model;
    Object.assign(pl, { mode: 'bike', bi: q, bc: q[5], h, v: 0, vx: 0, vz: 0, steer: 0, lean: 0, show: false });
  }
}
/**
 * Zet de speler neer waar hij was. `zelfdeStad` is false als de stad of de engine sindsdien vernieuwd is: dan alleen precies
 * daar als er een weg of pad vlakbij ligt. Geeft false als er in de buurt geen veilige plek is; dan staat hij waar hij al stond.
 */
export async function zetNeer({ plek, hoe }, zelfdeStad = true) {
  if (!plek || !(rand(plek.x, plek.z) > 2)) return false;
  if (hoe.soort === 'auto' && !Object.hasOwn(TYPES, hoe.type)) hoe = { soort: 'voet' };
  const spel = G.gameMode,
    pad = (x, z, ver) => nearest(x, z, OK[hoe.soort], ver) || nearest(x, z, () => true, ver);
  let { x, y, z, h } = plek,
    verzet = false;
  const naarPad = q => {
    ({ x, y, z, h } = q);
    verzet = true;
  };
  if (!zelfdeStad) {
    const q = pad(x, z, 300);
    if (!q) return false;
    if (q.d > 4 || Math.abs(q.y - y) > 3) naarPad(q);
  }
  for (let keer = 0; ; keer++) {
    place(x, z, h);
    if (!(await geland()) || G.gameMode !== spel) return false;
    const g = ground(x, z, y + 1.2),
      p = { x, z };
    solids(p, hoe.soort === 'voet' ? 0.35 : 0.8, g.h, 1.6);
    if (!nat(g) && Math.hypot(p.x - x, p.z - z) < 0.8) {
      Object.assign(pl, { x: hoe.soort === 'voet' ? p.x : x, z: hoe.soort === 'voet' ? p.z : z, y: g.h });
      break;
    }
    // in het water of in een muur: naar het dichtstbijzijnde pad. Lukt ook dat niet, dan is het daar goed genoeg
    const q = pad(x, z, 300);
    if (!q) return false;
    if (keer) {
      pl.y = g.h;
      break;
    }
    naarPad(q);
  }
  stapIn(hoe, h);
  pl.yaw = verzet || plek.yaw === null ? h - Math.PI / 2 : plek.yaw;
  camOpnieuw();
  return true;
}
