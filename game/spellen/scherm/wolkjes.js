// Praatwolkjes boven mensen en de naambordjes boven gebouwen.
import { Vector3 } from 'three';
import { G, tegelOp, muren, ground } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { PLACES } from '../game.js';
import { bubbles } from '../../engine/leven/actors.js';
import { $, el, set } from './basis.js';

/** tekstballonnen: elk beeld opnieuw geplaatst */
const BE = new Map();
export function updateBubbles(dt, cam) {
  const B = $('bubbles'),
    w = innerWidth,
    h = innerHeight;
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    b.s -= dt;
    if (b.s <= 0) {
      bubbles.splice(i, 1);
      BE.get(b)?.remove();
      BE.delete(b);
      continue;
    }
    let e = BE.get(b);
    if (!e) {
      e = el('p');
      B.append(e);
      BE.set(b, e);
    }
    set(e, b.t);
    LP.set(b.h.x, (b.h.y || 0) + 2.0 + (G.w3 < 0.5 ? 0.5 : 0), b.h.z).project(cam);
    const on = LP.z < 1 && Math.abs(LP.x) < 1.1 && Math.abs(LP.y) < 1.1;
    e.hidden = !on;
    if (on) {
      const x = Math.min(w - 90, Math.max(90, (LP.x * 0.5 + 0.5) * w)),
        y = Math.max(110, (-LP.y * 0.5 + 0.5) * h);
      e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
      e.style.opacity = Math.min(1, b.s * 3);
    }
  }
  for (const [b, e] of BE)
    if (!bubbles.includes(b)) {
      e.remove();
      BE.delete(b);
    }
}
const LP = new Vector3();
let LB;
export function labels(cam) {
  // plaatsnamen als vlaggetjes op de miniatuur
  const B = $('labels');
  if (G.wi < 0.5) {
    if (LB) {
      B.replaceChildren();
      LB = null;
    }
    return;
  }
  if (!LB) {
    LB = PLACES.map(p => {
      const e = el('span', { textContent: p[1] });
      B.append(e);
      return { p, e, y: null };
    });
  }
  const w = innerWidth,
    h = innerHeight;
  for (const l of LB) {
    l.y ??= roofAt(l.p[2], l.p[3]);
    if (l.y === null) {
      l.e.hidden = true;
      continue;
    }
    LP.set(l.p[2], l.y, l.p[3]).project(cam);
    const on = Math.abs(LP.x) < 1.05 && Math.abs(LP.y) < 1.02 && Math.hypot(l.p[2] - pl.x, l.p[3] - pl.z) > 14;
    l.e.hidden = !on;
    if (on)
      l.e.style.transform = `translate(${((LP.x * 0.5 + 0.5) * w).toFixed(1)}px,${((-LP.y * 0.5 + 0.5) * h - 16).toFixed(1)}px) translate(-50%,-100%)`;
  }
}
const roofAt = (x, z) => {
  if (!tegelOp(x, z)) return null;
  let y = ground(x, z, 1e9).h + 6;
  muren(x, z, 14, s => {
    y = Math.max(y, s[5]);
  });
  return y + 1;
};
