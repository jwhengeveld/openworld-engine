// Verkeer dat langs je rijdt: banden en motor van de auto's om je heen, met richting, afstand en het zakken van de toon als een auto voorbij is.
import { G, clamp, lerp } from '../kern/core.js';
import { straatOor } from './omgevingsklank.js';
const N = 4,
  VER = 48,
  STIL = new Set(['tesla', 'tram']);
let S = null,
  zoek = 0;
/** maakt de geluidsstemmen voor banden en motor van langsrijdende auto's */
export function maakVoorbij(ac, out, ruis) {
  S = Array.from({ length: N }, () => {
    const uit = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(),
      g = ac.createGain(),
      f = ac.createBiquadFilter(),
      b = ac.createBufferSource();
    b.buffer = ruis;
    b.loop = true;
    b.loopStart = Math.random();
    f.type = 'bandpass';
    f.Q.value = 0.7;
    g.gain.value = 0;
    b.connect(f).connect(g).connect(uit);
    b.start(0, Math.random());
    const o = ac.createOscillator(),
      mf = ac.createBiquadFilter(),
      mg = ac.createGain();
    o.type = 'sawtooth';
    mf.type = 'lowpass';
    mf.frequency.value = 260;
    mg.gain.value = 0;
    o.connect(mf).connect(mg).connect(uit);
    o.start();
    uit.connect(out);
    return { g, f, o, mg, mf, uit, c: null };
  });
}
/** rijdend: de lijst met auto's die nu onderweg zijn; demp: 0 = buiten, 1 = achter glas of binnen */
export function stapVoorbij(dt, pl, rijdend, demp = 0) {
  if (!S || !rijdend) return;
  const k = Math.min(1, dt * 7),
    hoog = pl.mode === 'plane' || pl.mode === 'drone';
  const oor = straatOor(0) || pl; /* in een losse kamer luister je bij de pui */
  if ((zoek -= dt) < 0) {
    zoek = 0.25;
    const L = [];
    if (!hoog)
      for (const c of rijdend) {
        if (c === pl.car || Math.abs(c.v) < 1.2) continue;
        const d = Math.hypot(c.x - oor.x, c.z - oor.z);
        if (d < VER && Math.abs(c.y - oor.y) < 14) L.push([d, c]);
      }
    L.sort((a, b) => a[0] - b[0]);
    const top = L.slice(0, N).map(q => q[1]);
    for (const s of S) if (!top.includes(s.c)) s.weg = true;
    for (const c of top)
      if (!S.some(s => s.c === c)) {
        const s = S.find(s => !s.c || (s.weg && s.g.gain.value < 0.004));
        if (s) {
          s.c = c;
          s.weg = false;
          s.d = null;
        }
      }
  }
  const yaw = G.viewYaw ?? pl.yaw ?? 0,
    rx = Math.cos(yaw),
    rz = -Math.sin(yaw);
  for (const s of S) {
    const c = s.c;
    let v = 0,
      d = VER,
      dx = 0,
      dz = 0;
    if (c) {
      dx = c.x - oor.x;
      dz = c.z - oor.z;
      d = Math.hypot(dx, dz);
      v = Math.abs(c.v || 0);
      if (hoog || d > VER + 10) s.weg = true;
    }
    const na = s.d == null || dt <= 0 ? 0 : clamp((d - s.d) / dt, -30, 30);
    s.d = c ? d : null;
    s.na = lerp(s.na || 0, na, k);
    const toon = 1 - (s.na / 340) * 2.2; // iets sterker dan echt, dan hoor je het voorbijgaan goed
    const hard = !c || s.weg ? 0 : ((1 - demp * 0.75) * clamp(1 - d / VER, 0, 1)) / (1 + (d / 8) ** 2),
      groot = c && ['bus', 'hgv', 'brand'].includes(c.type) ? 1 : 0,
      nat = G.wet || 0;
    s.g.gain.value = lerp(s.g.gain.value, hard * clamp(v / 15, 0, 1.4) ** 1.2 * (0.3 + 0.16 * nat), k);
    s.f.frequency.value = (520 + v * 26 + nat * 900) * toon * (1 - demp * 0.5);
    s.mg.gain.value = lerp(s.mg.gain.value, c && STIL.has(c.type) ? 0 : hard * (groot ? 0.16 : 0.075), k);
    s.o.frequency.value = lerp(s.o.frequency.value, (groot ? 38 : 58) * (1 + (v % 9) / 14) * toon, k);
    s.mf.frequency.value = (groot ? 210 : 300) * (1 - demp * 0.4);
    if (s.uit.pan)
      s.uit.pan.value = lerp(s.uit.pan.value, clamp(((dx * rx + dz * rz) / Math.max(4, d)) * 0.85, -1, 1), k);
    if (s.weg && s.g.gain.value < 0.002) s.c = null;
  }
}
