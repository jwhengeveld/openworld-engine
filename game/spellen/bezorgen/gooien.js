// De krant gooien: welke bus je op het oog hebt, of je dichtbij genoeg bent, en de boog door de lucht.
import { ground } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { people, say } from '../../engine/leven/actors.js';
import { speel } from '../../engine/geluid/klank.js';
import { zetKrant } from './beeld.js';
import { zin } from './teksten.js';

/** raak van dichtbij tot ver; midden in de bus als je er mooi langs rijdt */
const KORT = 1.2,
  VER = 10.5,
  MIK = 22;
const lucht = [];
let nr = 0;

/** de open bus waar je op mikt: de dichtstbijzijnde die niet al achter je ligt. Met het oordeel erbij */
export function mikpunt(open) {
  const c = Math.cos(pl.h),
    s = -Math.sin(pl.h);
  let beste = null,
    bd = MIK;
  for (const h of open) {
    const d = Math.hypot(h.x - pl.x, h.z - pl.z);
    if (d < bd && (d < 4 || ((h.x - pl.x) * c + (h.z - pl.z) * s) / d > -0.45)) {
      bd = d;
      beste = h;
    }
  }
  return beste && { h: beste, d: bd, raak: bd >= KORT && bd <= VER, mid: bd >= 2.2 && bd <= 6.5 };
}

/** gooit; uit(worp) komt als de krant er is: { h, raak, mid } of zonder h als er niets in de buurt was */
export function gooi(open, uit) {
  const m = mikpunt(open),
    c = Math.cos(pl.h),
    s = -Math.sin(pl.h);
  let naar;
  if (m?.raak) naar = { x: m.h.x, z: m.h.z, y: 1.02 };
  else if (m) {
    const f = 0.62;
    naar = { x: pl.x + (m.h.x - pl.x) * f + c * 1.2, z: pl.z + (m.h.z - pl.z) * f + s * 1.2, y: 0.05 };
  } else naar = { x: pl.x + c * 6 - s * 2.5, z: pl.z + s * 6 + c * 2.5, y: 0.05 };
  const van = { x: pl.x, z: pl.z, y: pl.y + 1.3 };
  naar.y += ground(naar.x, naar.z).h;
  lucht.push({
    nr: nr++ % 12,
    van,
    naar,
    t: 0,
    duur: 0.28 + Math.hypot(naar.x - van.x, naar.z - van.z) * 0.022,
    m,
    uit,
  });
  speel('gooi', 0.7);
}

export function stapWorpen(dt) {
  for (let i = lucht.length - 1; i >= 0; i--) {
    const w = lucht[i];
    w.t += dt;
    const f = Math.min(1, w.t / w.duur),
      { van, naar } = w;
    zetKrant(w.nr, {
      x: van.x + (naar.x - van.x) * f,
      z: van.z + (naar.z - van.z) * f,
      y: van.y + (naar.y - van.y) * f + Math.sin(f * Math.PI) * 1.5,
      draai: w.t * 11,
      kantel: w.t * 7,
    });
    if (w.t < w.duur) continue;
    if (w.klaar === undefined) {
      w.klaar = true;
      w.duur0 = w.duur;
      const wie = people.find(p => Math.hypot(p.x - naar.x, p.z - naar.z) < 1.8);
      if (wie) say(wie, zin('iemand'), 3.5);
      if (w.m?.raak) zetKrant(w.nr, null);
      else zetKrant(w.nr, { x: naar.x, y: naar.y, z: naar.z, draai: w.t * 11, kantel: 0 });
      w.uit({ h: w.m?.h || null, raak: !!w.m?.raak, mid: !!w.m?.mid, wie: !!wie });
    }
    if (w.m?.raak || w.t > w.duur0 + 4) {
      zetKrant(w.nr, null);
      lucht.splice(i, 1);
    } else zetKrant(w.nr, { x: naar.x, y: naar.y, z: naar.z, draai: w.duur0 * 11, kantel: 0 });
  }
}
export function wisWorpen() {
  for (const w of lucht) zetKrant(w.nr, null);
  lucht.length = 0;
}
