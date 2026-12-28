// Ruimtelijke akoestiek en stemmenbeheer (afstand, pan, vertraging, luchtdemping, gebouw-occlusie via rayWalls).
import { G, clamp, rayWalls } from '../kern/core.js';

const GELUID_SNELHEID = 343; // m/s

/**
 * Bereken ruimtelijke akoestische parameters voor een geluidsbron op (x, y, z) t.o.v. de camera/speler.
 * @returns {{ d: number, pan: number, dl: number, gain: number, lpf: number, occl: number }}
 */
export function akoestiek(x, y, z, opt = {}) {
  const ref = G.eye || G.pl || { x: 0, y: 1.7, z: 0 };
  const refDist = opt.refDist ?? 10;
  const maxDist = opt.maxDist ?? 260;
  const dx = x - ref.x, dy = y - ref.y, dz = z - ref.z;
  const d = Math.hypot(dx, dy, dz);
  if (d >= maxDist) return { d, pan: 0, dl: clamp(d / GELUID_SNELHEID, 0, .9), gain: 0, lpf: 400, occl: 1 };

  const yaw = G.viewYaw ?? G.pl?.yaw ?? 0;
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const pan = clamp((dx * rx + dz * rz) / Math.max(4, d) * .88, -1, 1);
  const dl = clamp(d / GELUID_SNELHEID, 0, .75);

  // Inverse-distance verzwakking met zachte rand bij maxDist
  const edge = clamp(1 - (d - maxDist * .65) / (maxDist * .35), 0, 1);
  let gain = clamp(1 / (1 + (d / refDist) ** 1.15), 0, 1) * edge;

  // Luchtdemping (hoogfrequente absorptie over afstand)
  let lpf = clamp(18000 / (1 + d * .045), 600, 18000);

  // Gebouw-occlusie via rayWalls (alleen als gevraagd en niet te dichtbij)
  let occl = 0;
  if (opt.occlude !== false && d > 6 && d < 180) {
    const f = rayWalls(ref.x, ref.y, ref.z, x, y, z);
    if (f < .97) {
      occl = clamp((1 - f) * 1.15 + .35, .35, 1);
      gain *= 1 - occl * .55;
      lpf = Math.min(lpf, 950 + (1 - occl) * 2600);
    }
  }
  return { d, pan, dl, gain, lpf, occl };
}

/**
 * Pool met maximaal `maxVoices` actieve geluidskanalen zodat drukke scènes nooit de audiokaart overbelasten.
 */
export class VoicePool {
  constructor(maxVoices = 12) {
    this.maxVoices = Math.max(1, maxVoices);
    this.voices = [];
  }

  /**
   * Claim een slot voor een geluid met gegeven prioriteit (`prio`, hoger = belangrijker).
   * Geeft de stem terug, of null als alle slots bezet zijn door belangrijkere geluiden.
   */
  acquire(prio = 1, stopFn = null) {
    const now = performance.now();
    // Ruim verlopen stemmen op
    for (let i = this.voices.length - 1; i >= 0; i--) {
      if (this.voices[i].done || (this.voices[i].endAt && now >= this.voices[i].endAt)) {
        this.voices.splice(i, 1);
      }
    }
    if (this.voices.length < this.maxVoices) {
      const v = { prio, stopFn, startAt: now, endAt: 0, done: false };
      this.voices.push(v);
      return v;
    }
    // Zoek de minst belangrijke / oudste stem
    let worst = 0;
    for (let i = 1; i < this.voices.length; i++) {
      if (this.voices[i].prio < this.voices[worst].prio ||
         (this.voices[i].prio === this.voices[worst].prio && this.voices[i].startAt < this.voices[worst].startAt)) {
        worst = i;
      }
    }
    if (this.voices[worst].prio > prio) return null;
    try { this.voices[worst].stopFn?.(); } catch {}
    this.voices[worst].done = true;
    const v = { prio, stopFn, startAt: now, endAt: 0, done: false };
    this.voices[worst] = v;
    return v;
  }

  release(v) {
    if (!v) return;
    v.done = true;
    const i = this.voices.indexOf(v);
    if (i >= 0) this.voices.splice(i, 1);
  }

  get activeCount() {
    return this.voices.length;
  }
}
