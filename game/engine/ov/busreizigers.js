// De andere reizigers in de bus waar je in zit: wie er zit, wie bij de volgende halte staat te wachten, en in- en uitstappen.
import { haak } from '../kern/haken.js';
import { G, ground } from '../kern/core.js';
import { live, punt } from '../kern/live.js';
import { outfit, drawHuman } from '../leven/actors.js';
import { ZIJ } from '../kern/stad.js';
import { STOEL, opBus } from './busbak.js';
import { spits } from './tramdienst.js';
import { reis, drukStop, uitPlek } from './reis.js';

const nieuw = () => ({ ...outfit(), ph: Math.random() * 6 }),
  O = {};
let nu = null;
/** hoe vol: overdag een paar mensen, in de spits meer, op een telefoon weinig */
const vol = () => (G.zuinig ? 0.08 : 0.2 + spits() * 0.3);
/** vult de bus als je instapt; ieder weet waar hij eruit moet */
export function zetReizigers(B) {
  const i = Math.max(0, B.H.indexOf(B.at));
  B.pax = STOEL.map((q, k) => (k !== 15 && Math.random() < vol() ? { ...nieuw(), naar: doel(B, i) } : null));
  // er zit altijd iemand in de buurt van jouw stoel
  for (let n = B.pax.filter(Boolean).length, k = 0; n < (G.zuinig ? 2 : 4) && k < 40; k++) {
    const j = 8 + ((Math.random() * 16) | 0);
    if (j === 15 || j === 14 || !STOEL[j] || B.pax[j]) continue;
    B.pax[j] = { ...nieuw(), naar: B.H.at(-1 - ((Math.random() * 3) | 0)) ?? doel(B, i) };
    n++;
  }
  B.loop = [];
  B.wacht = null;
  B.wi = -1;
  nu = B;
}
const doel = (B, i) => B.H[Math.min(B.H.length - 1, i + 1 + ((Math.random() * (B.H.length - i)) | 0))];
/** soms staat er iemand bij de volgende halte */
function kiesWacht(B, i) {
  B.wacht = null;
  const k = B.H[i];
  if (k === undefined || i === B.H.length - 1 || Math.random() > 0.2 + spits() * 0.45) return;
  B.wacht = { k, n: Math.random() < 0.3 && !G.zuinig ? 2 : 1, L: null };
}
/** staat er bij halte k iemand? */
export const wachtOp = (B, k) => B.wacht?.k === k;
/** de bus staat stil bij halte k: wie er zijn moet stapt uit, wie wacht stapt in */
export function halteReizigers(B, k) {
  const c = B.bus,
    i = B.H.indexOf(k),
    eind = k === B.H.at(-1),
    op = (x, z) => {
      const q = opBus(c, x, z);
      return [q.x, q.z];
    };
  let n = 0;
  B.pax.forEach((h, j) => {
    if (!h || h.me || (h.naar !== k && !eind)) return;
    B.pax[j] = null;
    const q = STOEL[j],
      a = opBus(c, q[0], q[2]);
    Object.assign(h, { x: a.x, y: c.y + 0.36, z: a.z, h: c.h, v: 0 });
    B.loop.push({
      h,
      wacht: 1 + n++ * 0.8,
      pad: [op(0, q[2]), op(0.4, 5.9), [...op(2.4, 5.9 + Math.random()), 1], op(3.2, Math.random() < 0.5 ? -9 : 21)],
    });
  });
  if (B.wacht?.k === k)
    for (const h of B.wacht.L || []) {
      const vrij = B.pax.map((p, j) => (p || B.loop.some(q => q.stoel === j) ? -1 : j)).filter(j => j >= 0),
        j = vrij[(Math.random() * vrij.length) | 0];
      if (j === undefined) break;
      const q = STOEL[j];
      h.naar = doel(B, i);
      B.loop.push({
        h,
        wacht: 1.4 + n++ * 1.1,
        stoel: j,
        pad: [op(1.9, 0.9), [...op(0.35, 1), 2], op(0, 2.6), op(0, q[2]), op(q[0], q[2])],
      });
    }
  B.wacht = null;
}
/** elk beeld: lopen, en wie eruit moet drukt zelf op stop */
export function stapReizigers(B, dt) {
  const c = B.bus;
  for (let i = B.loop.length - 1; i >= 0; i--) {
    const q = B.loop[i],
      h = q.h;
    if (q.wacht > 0) {
      if (B.open > 0.8) q.wacht -= dt;
      continue;
    }
    if (c.halt >= 0 && c.deur < 0.5 && c.sta < 30 && (q.stoel !== undefined ? q.pad.length > 3 : q.pad.length > 1))
      c.deur = 0.5; /* niet wegrijden met iemand tussen de deuren */
    const [x, z, wat] = q.pad[0],
      dx = x - h.x,
      dz = z - h.z,
      d = Math.hypot(dx, dz),
      s = 1.45 * dt;
    if (d <= s + 0.05 || c.halt < 0) {
      if (wat === 2) q.in = true;
      if (wat === 1) q.buiten = true;
      q.pad.shift();
      if (!q.pad.length || (c.halt < 0 && !q.buiten)) {
        B.loop.splice(i, 1);
        if (q.stoel !== undefined) {
          if (!B.pax[q.stoel]) B.pax[q.stoel] = h;
        }
      }
      continue;
    }
    h.x += (dx / d) * s;
    h.z += (dz / d) * s;
    h.h = Math.atan2(-dz, dx);
    h.v = 1.45;
    h.ph += s * 4.1;
    h.y = (q.stoel === undefined ? !q.buiten : q.in) ? c.y + 0.36 : ground(h.x, h.z, c.y + 1).h;
  }
  if (reis.staat) return;
  if (B.wi !== reis.i) kiesWacht(B, (B.wi = reis.i));
  const k = B.H[reis.i],
    nog = B.p.d[k] - (c.D ?? 0);
  if (!reis.stop && nog < 190 && nog > 70 && B.pax.some(h => h && !h.me && h.naar === k)) drukStop('ander');
  const w = B.wacht;
  if (w && !w.L && w.k === k && nog < 230) {
    // naast de rijbaan, aan de kant van de stoep, een stukje voor de plek waar de bus stopt
    const q = punt(B.p, B.p.d[k] + 5, {}),
      r = [Math.sin(q.h) * ZIJ, Math.cos(q.h) * ZIJ],
      a = uitPlek(q.x, q.z, r[0], r[1], c.y, 3.2, 9);
    if (!a) return void (B.wacht = null);
    w.L = Array.from({ length: w.n }, (_, i) => ({
      ...nieuw(),
      x: a.x - r[1] * i * 0.9,
      y: a.y,
      z: a.z + r[0] * i * 0.9,
      h: Math.atan2(r[1], -r[0]),
    }));
  }
}
haak('figuren', () => {
  const B = nu;
  if (!B?.bus.mee || G.pl?.tram !== B) {
    nu = null;
    return;
  }
  for (const h of B.wacht?.L || [])
    if (Math.hypot(h.x - B.stand.x, h.z - B.stand.z) < 170)
      drawHuman(h, h.x, h.y, h.z, h.h + Math.sin(G.time * 0.4 + h.ph) * 0.22, h.ph, 0, 0);
  for (const q of B.loop) drawHuman(q.h, q.h.x, q.h.y, q.h.z, q.h.h, q.h.ph, 0, q.wacht > 0 ? 0 : q.h.v || 0);
  if (!G.reisBinnen) return;
  B.pax.forEach((h, i) => {
    if (!h || h.me) return;
    const q = STOEL[i];
    opBus(B.stand, q[0], q[2] + 0.02, O);
    Object.assign(h, { x: O.x, y: O.y + 1, z: O.z, vast: true });
    drawHuman(h, O.x, O.y + q[1] - 0.45, O.z, B.stand.h + Math.sin(G.time * 0.3 + h.ph) * 0.06, h.ph, 3, 0);
  });
});
