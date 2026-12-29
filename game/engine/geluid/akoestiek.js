// Ruimtelijke akoestiek (afstand, pan, vertraging, luchtdemping, gebouw-occlusie via rayWalls).
import { G, clamp, rayWalls } from '../kern/core.js';
import { straatOor } from './omgevingsklank.js';

const GELUID_SNELHEID = 343; // m/s

/**
 * Bereken ruimtelijke akoestische parameters voor een geluidsbron op (x, y, z) t.o.v. de camera/speler.
 * @returns {{ d: number, pan: number, dl: number, gain: number, lpf: number, occl: number }}
 */
export function akoestiek(x, y, z, opt = {}) {
  const ref = straatOor(y) || G.eye || G.pl || { x: 0, y: 1.7, z: 0 };
  const refDist = opt.refDist ?? 10;
  const maxDist = opt.maxDist ?? 260;
  const dx = x - ref.x,
    dy = y - ref.y,
    dz = z - ref.z;
  const d = Math.hypot(dx, dy, dz);
  if (d >= maxDist) return { d, pan: 0, dl: clamp(d / GELUID_SNELHEID, 0, 0.9), gain: 0, lpf: 400, occl: 1 };

  const yaw = G.viewYaw ?? G.pl?.yaw ?? 0;
  const rx = Math.cos(yaw),
    rz = -Math.sin(yaw);
  const pan = clamp(((dx * rx + dz * rz) / Math.max(4, d)) * 0.88, -1, 1);
  const dl = clamp(d / GELUID_SNELHEID, 0, 0.75);

  // Inverse-distance verzwakking met zachte rand bij maxDist
  const edge = clamp(1 - (d - maxDist * 0.65) / (maxDist * 0.35), 0, 1);
  let gain = clamp(1 / (1 + (d / refDist) ** 1.15), 0, 1) * edge;

  // Luchtdemping (hoogfrequente absorptie over afstand)
  let lpf = clamp(18000 / (1 + d * 0.045), 600, 18000);

  // Gebouw-occlusie via rayWalls (alleen als gevraagd en niet te dichtbij)
  let occl = 0;
  if (opt.occlude !== false && d > 6 && d < 180) {
    const f = rayWalls(ref.x, ref.y, ref.z, x, y, z);
    if (f < 0.97) {
      occl = clamp((1 - f) * 1.15 + 0.35, 0.35, 1);
      gain *= 1 - occl * 0.55;
      lpf = Math.min(lpf, 950 + (1 - occl) * 2600);
    }
  }
  return { d, pan, dl, gain, lpf, occl };
}
