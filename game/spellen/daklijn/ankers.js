// Waar de lijn aan vast kan: een dakrand, een lantaarn of een boom vóór en boven je. Nooit aan de lucht.
import { muren, rayWalls, cls, ground, CLS } from '../../engine/kern/core.js';
import { poles } from '../../engine/wereld/props.js';
import { treeHash, boomHoogte } from '../../engine/wereld/nature.js';
import { beste } from './kies.js';

export const BEREIK = 48;
const L = Array.from({ length: 400 }, () => ({ x: 0, y: 0, z: 0, nx: 0, nz: 0, soort: '', score: 0 }));
let aantal = 0;
const zet = (x, y, z, nx, nz, soort) => {
  if (aantal >= L.length) return;
  const q = L[aantal++];
  q.x = x;
  q.y = y;
  q.z = z;
  q.nx = nx;
  q.nz = nz;
  q.soort = soort;
};

/** het beste punt vanaf (x, y, z) in de kijkrichting (fx, fz); hoog: hoe ver omhoog er gekeken wordt (0..1). Geeft een anker of null */
export function zoekAnker(x, y, z, fx, fz, hoog = 0) {
  aantal = 0;
  const ix = x + fx * 17,
    iz = z + fz * 17;
  muren(x + fx * 20, z + fz * 20, BEREIK * 0.75, s => {
    if (s.dun || s.zacht || s.wie === 'glaslift' || s[5] < y + 3) return;
    const ax = s[0],
      az = s[1],
      dx = s[2] - ax,
      dz = s[3] - az,
      l2 = dx * dx + dz * dz;
    if (l2 < 0.5) return;
    const t = Math.max(0.05, Math.min(0.95, ((ix - ax) * dx + (iz - az) * dz) / l2)),
      px = ax + dx * t,
      pz = az + dz * t,
      l = Math.sqrt(l2);
    let nx = -dz / l,
      nz = dx / l;
    if ((x - px) * nx + (z - pz) * nz < 0) {
      nx = -nx;
      nz = -nz;
    }
    // vanaf de straat is de buitenkant de kant zonder huis
    if (cls(px + nx * 0.8, pz + nz * 0.8) === CLS.building && cls(px - nx * 0.8, pz - nz * 0.8) !== CLS.building) {
      nx = -nx;
      nz = -nz;
    }
    // bij een hoge toren niet helemaal boven: een punt op de gevel op een prettige hoogte
    const top = s[5] - 0.15,
      ay = Math.min(top, y + 24);
    zet(px + nx * 0.05, ay, pz + nz * 0.05, nx, nz, ay >= top ? 'rand' : 'gevel');
  });
  poles.near(x + fx * 15, z + fz * 15, 22, o => {
    if (o.breek?.soort !== 'lamp') return;
    zet(o.x, o.breek.item[1] + 4.6, o.z, 0, 0, 'lantaarn');
  });
  treeHash.near(x + fx * 16, z + fz * 16, 24, b => {
    if (b.kapot || b.i === undefined || !b.h || b.h < 5) return;
    zet(b.x, boomHoogte(b.i) + b.h * 0.72, b.z, 0, 0, 'boom');
  });
  return beste(L, aantal, x, y, z, fx, fz, hoog, BEREIK, vrij);
}

/** vrij zicht: geen muur tussen jou en het punt */
function vrij(x, y, z, a) {
  const dx = a.x - x,
    dz = a.z - z,
    d = Math.hypot(dx, dz) || 1,
    k = Math.max(0, d - 0.5) / d;
  return rayWalls(x, y + 1.4, z, x + dx * k, a.y - 0.1, z + dz * k) > 0.97 && a.y > ground(a.x, a.z).h + 2;
}
