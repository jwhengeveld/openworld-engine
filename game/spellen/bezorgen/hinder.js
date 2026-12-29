// Kleine hindernissen in de krantenwijk, met niets engs: een sproeier, een hond die even meerent en een vuilniswagen in de straat.
import { ground } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { cars, makeCar, say } from '../../engine/leven/actors.js';
import { puff } from '../../engine/effect/fx.js';
import { ui } from '../../engine/kern/melding.js';
import { speel } from '../../engine/geluid/klank.js';
import { sfx } from '../../engine/geluid/audio.js';
import { straat, klant } from './beeld.js';
import { zin } from './teksten.js';

let sproeier = null,
  hond = null,
  wagen = null;
/** L: de bussen van de wijk op volgorde */
export function zetHinder(L) {
  wisHinder();
  const bij = f => L[Math.min(L.length - 1, Math.floor(L.length * f))];
  const s = bij(0.3);
  sproeier = { x: s.x - s.nx * 0.4, z: s.z - s.nz * 0.4, nx: s.nx, nz: s.nz, t: 0, nat: false };
  const h = bij(0.55);
  hond = {
    start: h,
    x: h.x + h.nx * 0.6,
    z: h.z + h.nz * 0.6,
    c: [0.36, 0.2, 0.07],
    h: 0,
    v: 0,
    s: 1,
    t: 0,
    fase: 'wacht',
  };
  straat.dieren.push(hond);
  const w = L.length > 6 && bij(0.78);
  if (w && w.k <= 6 && w.k >= 3) {
    const x = w.wx + w.nx * 1.7,
      z = w.wz + w.nz * 1.7,
      h2 = Math.atan2(-w.nx, -w.nz);
    wagen = makeCar({ type: 'hgv', col: [0.05, 0.22, 0.1], x, z, y: ground(x, z).h, h: h2, state: 'park', bel: -1 });
    cars.add(wagen);
    const man = klant({ x: x - Math.cos(h2) * 4.6, z: z + Math.sin(h2) * 4.6 });
    man.act = 'zwaai';
    wagen.man = man;
  }
}
export function stapHinder(dt) {
  const q = sproeier;
  if (q && Math.hypot(q.x - pl.x, q.z - pl.z) < 70) {
    q.t += dt;
    const a = Math.atan2(-q.nz, -q.nx) + Math.sin(q.t * 1.7) * 1.1,
      y = ground(q.x, q.z).h + 0.25;
    for (let i = 0; i < 3; i++) {
      const v = 2.2 + Math.random() * 1.6;
      puff(3, q.x, y, q.z, Math.cos(a) * v, 2.4 + Math.random(), Math.sin(a) * v, 0.035, 0.7, [0.75, 0.84, 0.9], 0.75);
    }
    if (!q.nat && Math.hypot(q.x - pl.x, q.z - pl.z) < 4) {
      q.nat = true;
      pl.v *= 0.5;
      ui.toast(zin('nat'), 'bz-nat');
      speel('plons', 0.5);
    }
  }
  const d = hond;
  if (!d) return;
  const dx = pl.x - d.x,
    dz = pl.z - d.z,
    l = Math.hypot(dx, dz) || 1;
  if (d.fase === 'wacht') {
    if (l < 16) {
      d.fase = 'rent';
      d.t = 9;
      say(mond(d), zin('hond'), 4);
      sfx.gak?.();
    }
    d.h = Math.atan2(-dz, dx);
    d.v = 0;
    return;
  }
  if (d.fase === 'rent') {
    // naast je, nooit onder je wielen: de hond mikt op een plek twee meter opzij en springt weg als je te dicht komt
    const c = Math.cos(pl.h),
      s = -Math.sin(pl.h),
      tx = pl.x - c * 1.2 - s * 2.4,
      tz = pl.z - s * 1.2 + c * 2.4,
      ex = tx - d.x,
      ez = tz - d.z,
      e = Math.hypot(ex, ez),
      v = Math.min(9, e * 2.4);
    if (e > 0.2) {
      d.x += (ex / e) * v * dt;
      d.z += (ez / e) * v * dt;
      d.h = Math.atan2(-ez, ex);
    }
    d.v = v;
    d.y = undefined;
    if ((d.t -= dt) <= 0 || l > 30) d.fase = 'thuis';
  } else {
    d.v = 0;
    d.h = Math.atan2(-dz, dx);
  }
  const n = Math.hypot(pl.x - d.x, pl.z - d.z);
  if (n < 1.7 && n > 0.01) {
    d.x = pl.x + ((d.x - pl.x) / n) * 1.7;
    d.z = pl.z + ((d.z - pl.z) / n) * 1.7;
    d.y = undefined;
  }
}
/** een tekstwolkje net boven de hond */
const mond = d => ({ x: d.x, y: ground(d.x, d.z).h - 1, z: d.z });
export function wisHinder() {
  if (wagen) cars.del(wagen);
  wagen = sproeier = hond = null;
}
