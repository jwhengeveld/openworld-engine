// De bewoners van de woning waar je bent: ze zitten, staan op, lopen naar een andere kamer en zeggen iets als je ze aanspreekt.
import { G } from '../../kern/core.js';
import { outfit, say } from '../../leven/actors.js';
import { inside, toW, toL } from '../binnen.js';
import { lot } from './kamers.js';
import { route, dichtst } from './lopen.js';
import { midden } from './omtrek.js';
import { regel } from './teksten.js';

const Y0 = 400;
/** hoek in de wereld bij kijkrichting f in de kamer (0 = van de rugleuning af, het huis in) */
const hoek = f => {
  const S = inside.S,
    a = Math.sin(f),
    b = Math.cos(f);
  return Math.atan2(-(S.tz * a - S.nz * b), S.tx * a - S.nx * b);
};
const zitOp = (p, z) => {
  const [x, q] = toW(z.a, z.b);
  Object.assign(p, {
    x,
    z: q,
    y: Y0 + z.y - 0.42,
    h: hoek(z.f),
    pose: 3,
    v: 0,
    vis: 0,
    stand: 'zit',
    zit: z,
    weg: null,
    t: 12 + Math.random() * 40,
  });
};
/** zet de bewoners neer: `gast` = een persoon die een spel in dit huis heeft gezet, `thuis` = zijn er gewone bewoners? */
export function zetBewoners(w, thuis, gast) {
  const r = lot(w.d.zaad + 91),
    { R } = w.P,
    Z = w.K.zit.filter((z, i, L) => L.findIndex(q => Math.hypot(q.a - z.a, q.b - z.b) < 0.45) === i),
    n = thuis ? 1 + ((r() * (w.st.kind ? 3 : 2.4)) | 0) : 0,
    vrij = [];
  // in de hal van een flat woont niemand
  const hal = w.P.kamers.find(k => k.soort === 'hal')?.nr;
  for (let c = 0; c < w.veld.length; c++) if (w.veld[c] && w.P.id[c] !== hal) vrij.push(c);
  // niet bij een deur waar iemand binnenkomt, en niet in een ander
  const ergens = () => {
    let q;
    for (let i = 0; i < 30; i++) {
      q = midden(R, vrij[(Math.random() * vrij.length) | 0]);
      const [x, z] = toW(...q);
      if (
        w.P.deuren.every(e => Math.hypot(q[0] - e.a, q[1] - e.b) > 2) &&
        inside.npc.every(e => Math.hypot(e.x - x, e.z - z) > 0.8)
      )
        break;
    }
    return q;
  };
  for (let i = 0; i < n; i++) {
    const kind = w.st.kind && i === n - 1 && n > 1,
      p = { ...outfit(), ph: r() * 6, v: 0, vis: 0, kind };
    if (kind) p.s = 0.66 + (r() < 0.5 ? 10 : 0);
    const z = Z.splice((r() * Z.length) | 0, 1)[0];
    if (z && r() < 0.75) zitOp(p, z);
    else staOp(p, ergens(), 3);
    inside.npc.push(p);
  }
  if (gast && vrij.length) {
    // wie zich verstopt zit zo ver mogelijk van de voordeur
    const [da, db] = [w.P.deuren[0].a, w.P.deuren[0].b];
    let best = ergens();
    for (let i = 0; i < 40; i++) {
      const q = ergens();
      if (Math.hypot(q[0] - da, q[1] - db) > Math.hypot(best[0] - da, best[1] - db)) best = q;
    }
    const p = Object.assign(gast.persoon, { ph: 0, v: 0, vis: 0, gast });
    staOp(p, best, 1e9);
    inside.npc.push(p);
  }
}
function staOp(p, [a, b], t) {
  const [x, z] = toW(a, b);
  Object.assign(p, { x, z, y: Y0, pose: 0, h: Math.random() * 6.28, stand: 'staat', weg: null, zit: null, t });
}
/** per beeld: lopen, gaan zitten, naar de speler kijken */
export function stapBewoners(w, dt, pl) {
  for (const p of inside.npc) {
    if (p.zegt > 0) p.zegt -= dt;
    const d = Math.hypot(pl.x - p.x, pl.z - p.z);
    if (p.stand === 'loopt') {
      const q = p.weg[0];
      if (!q) {
        p.v = p.vis = 0;
        if (p.doel) zitOp(p, p.doel);
        else Object.assign(p, { stand: 'staat', t: 4 + Math.random() * 10 });
        p.doel = null;
        continue;
      }
      const [x, z] = toW(...q),
        dx = x - p.x,
        dz = z - p.z,
        l = Math.hypot(dx, dz);
      if (d < 0.75 && dx * (pl.x - p.x) + dz * (pl.z - p.z) > 0) {
        p.v = p.vis = 0; // de speler staat in de weg: even wachten
        p.wacht = (p.wacht || 0) + dt;
        if (p.wacht > 4) p.weg.length = 0;
        continue;
      }
      p.wacht = 0;
      const s = Math.min(l, 1.05 * dt);
      if (l < 0.06) p.weg.shift();
      else {
        p.x += (dx / l) * s;
        p.z += (dz / l) * s;
        p.v = p.vis = 1.05;
        p.ph += dt * 4.2;
        draai(p, Math.atan2(-dz, dx), dt * 7);
      }
      continue;
    }
    if (p.stand === 'staat' && d < 4) draai(p, Math.atan2(-(pl.z - p.z), pl.x - p.x), dt * 4);
    p.t -= dt;
    if (p.t > 0 || p.gast || d < 2.2) continue;
    // op weg naar een stoel of naar een andere kamer
    const Z = w.K.zit.filter(
        z => z !== p.zit && inside.npc.every(q => q.zit !== z && q.doel !== z) && Math.random() < 0.6
      ),
      z = Math.random() < 0.6 ? Z[0] : null,
      [a, b] = toL(p.x, p.z);
    let doel = z ? [z.a, z.b] : null;
    if (!doel) {
      const L = w.P.kamers.filter(k => k.soort !== 'hal'),
        k = L[(Math.random() * L.length) | 0];
      doel = midden(w.P.R, k.cellen[(Math.random() * k.cellen.length) | 0]);
    }
    const L = dichtst(w.P.R, w.veld, ...doel) >= 0 && route(w.P.R, w.veld, a, b, ...doel);
    p.t = 6;
    if (L && L.length) Object.assign(p, { stand: 'loopt', weg: L, doel: z, zit: null, pose: 0, y: Y0 });
  }
}
function draai(p, h, k) {
  let d = (h - p.h) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  p.h += d * Math.min(1, k);
}
/** wie kan de speler hier aanspreken? */
export function bijWie(pl) {
  let best = null,
    bd = 1.9;
  for (const p of inside.npc) {
    const d = Math.hypot(p.x - pl.x, p.z - pl.z) - (p.gast ? 0.5 : 0);
    if (d < bd && !w_(p)) {
      bd = d;
      best = p;
    }
  }
  return best;
}
const w_ = p => p.zegt > 0 && !p.gast;
/** de bewoner zegt iets dat bij het huis past */
export function praat(w, p) {
  const L = p.kind ? 'kind' : T_soort(w);
  p.zegt = 4;
  say(p, regel(L), 4);
  G.pl.h = Math.atan2(-(p.z - G.pl.z), p.x - G.pl.x);
}
const T_soort = w => (Math.random() < 0.5 && (w.st.naam === 'oud' || w.st.naam === 'student') ? w.st.naam : 'praat');
