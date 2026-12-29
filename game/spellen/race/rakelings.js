// Rakelings langs een andere auto: een reeks levert steeds meer nitro op, een botsing breekt hem af. Idee en maten naar Palermo Drive (MIT, © 2026 Emanuele Bonura).
import { G } from '../../engine/kern/core.js';
import { cars } from '../../engine/leven/actors.js';
import { TYPES } from '../../engine/bouw/geo.js';
import { pl } from '../../engine/speler/player.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { t } from './taal/index.js';
const gehad = new WeakMap();
let reeks = 0,
  over = 0;
/** ruimte tussen de speler en auto o, gemeten naast elkaar; null als ze niet naast elkaar rijden */
function tussen(o) {
  const a = TYPES[pl.car.type],
    b = TYPES[o.type],
    co = Math.cos(pl.h),
    si = -Math.sin(pl.h),
    dx = o.x - pl.x,
    dz = o.z - pl.z,
    f = dx * co + dz * si,
    w = Math.abs(-dx * si + dz * co),
    scheef = Math.abs(Math.sin(o.h - pl.h));
  if (Math.abs(f) > a.L * 0.5 + b.L * 0.35) return null;
  return w - (a.w || 0.9) - (b.w || 0.9) - scheef * (b.L / 2 - (b.w || 0.9)); /* w is de halve breedte */
}
export function stapRakelings(dt) {
  let erbij = 0;
  if (pl.mode !== 'car') {
    reeks = 0;
    return 0;
  }
  if ((over -= dt) < 0) reeks = 0;
  if (pl.dash > 0) {
    reeks = 0;
    return 0;
  }
  if (pl.v < 14) return 0;
  cars.near(pl.x, pl.z, 12, o => {
    if (o === pl.car || o.hide || Math.abs(o.y - pl.y) > 1.6 || G.time - (gehad.get(o) ?? -99) < 6) return;
    if (Math.hypot(pl.vx - (o.vx || 0), pl.vz - (o.vz || 0)) < 7) return;
    const d = tussen(o);
    if (d === null || d > 0.95 || d < 0.02) return;
    gehad.set(o, G.time);
    erbij++;
    reeks++;
    over = 4.5;
    pl.nitro = Math.min(1, (pl.nitro || 0) + 0.05 * Math.min(5, reeks));
    sfx.swoosh?.();
    G.rumble?.(0.2, 0.5, 90);
    ui.toast(reeks > 1 ? t('rakelRij', { nr: reeks }) : t('rakel'), 'rakel' + reeks);
  });
  return erbij;
}
