// Wat de speler hier kan doen (E): instappen, uitstappen, een deur, een halte, een voorwerp.
import { eerste } from '../kern/haken.js';
import { regels } from '../kern/spelregels.js';
import { G, ground } from '../kern/core.js';
import { TYPES } from '../bouw/geo.js';
import { cars, outfit, bump } from '../leven/actors.js';
import { tramThing, tramAct, exitTram } from '../ov/tram.js';
import { sfx } from '../geluid/audio.js';
import { ui } from '../kern/melding.js';
import { inside, nearShop, toL, enterShop, toW, exitShop } from '../wereld/shops.js';
import { things } from '../leven/life.js';
import { glasliftThing } from '../wereld/glaslift.js';
import { bootThing, leaveBoot } from './boot.js';
import { pl } from './player.js';
import { camOpnieuw, cp } from './camera.js';
import { solids, carCircles } from './vast.js';
import { handDing, pakDing } from '../leven/spul/spul.js';
import { t } from '../taal/index.js';

/** zit de speler op een fiets of motor (en dus niet erin)? */
export const opTwee = () => pl.mode !== 'car' || TYPES[pl.car.type].k === 'motor';
/** zegt wat de speler hier met E kan doen, of null */
export function nearThing() {
  // wat kan ik hier doen?
  if (inside.on) {
    const q = eerste('binnen', pl);
    if (q) return q.t ? q : null;
    const [a, b] = toL(pl.x, pl.z),
      S = inside.S;
    if (b < 1.5 && Math.abs(a) < 1.6) return { t: 'buiten', txt: t('doe.naarBuiten') };
    if (inside.till && Math.hypot(a - inside.till[0], b - inside.till[1]) < 1.7)
      return { t: 'koop', txt: G.koop.label(S) };
    return null;
  }
  if (pl.mode === 'tram') return tramThing();
  if (pl.mode === 'drone' || pl.mode === 'plane' || pl.mode === 'trein') return null;
  if (pl.mode === 'boat') return Math.abs(pl.v) < 8 ? { t: 'uit', txt: t('doe.vanBoord'), soft: true } : null;
  if (pl.mode === 'car' && regels.autoVast) return null;
  if (pl.mode !== 'walk')
    return Math.abs(pl.v) < 6 ? { t: 'uit', txt: t(opTwee() ? 'doe.afstappen' : 'doe.uitstappen'), soft: true } : null;
  {
    const q = handDing(pl) || tramThing() || eerste('ding', pl) || glasliftThing(pl) || bootThing(pl);
    if (q) return q;
  }
  for (const o of things)
    if (
      Math.hypot(o.x - pl.x, o.z - pl.z) < o.r &&
      (o.y === undefined || Math.abs(o.y - pl.y) < 1.8) &&
      (!o.on || o.on())
    )
      return { t: 'ding', o, txt: o.txt() };
  {
    const q = pakDing(pl);
    if (q) return q;
  }
  {
    const S = nearShop(pl.x, pl.z, pl.y);
    if (S) return { t: 'winkel', o: S, txt: t('doe.binnen', { naam: S.name }) };
  }
  let b = null,
    bd = 3.8;
  const A = regels.autos;
  cars.near(pl.x, pl.z, 5.5, c => {
    if (A ? !A.mag(c) : c.state !== 'park') return;
    if (Math.abs(c.v || 0) >= 11) return;
    const d = Math.hypot(c.x - pl.x, c.z - pl.z),
      lim = c.state === 'ai' || c.state === 'cop' || TYPES[c.type].big ? 3.8 : 3.3;
    if (d < Math.min(bd, lim) && Math.abs(c.y - pl.y) < 2.2) {
      bd = d;
      b = { t: 'car', o: c, txt: A ? A.tekst(c) : t(TYPES[c.type].k === 'motor' ? 'doe.opstappen' : 'doe.instappen') };
    }
  });
  if (!b)
    G.bikeScatter?.near(pl.x, pl.z, 1.8, (q, d) => {
      if (q.uit || d > bd || Math.abs(q[1] - pl.y) > 2) return;
      bd = d;
      b = { t: 'bike', o: q, txt: t('doe.fiets') };
    });
  return b;
}
/** voert de actie uit die hier mogelijk is, geeft false als er niets is */
export function act() {
  const n = nearThing();
  if (!n) return false;
  if (pl.mode === 'tram' || n.t === 'tram' || n.t === 'cab') {
    pl.show = false;
    return tramAct(n);
  }
  if (n.t === 'uit') {
    leave();
    return true;
  }
  if (n.t === 'ding') {
    n.o.go();
    return true;
  }
  if (n.t === 'car') enterCar(n.o);
  else if (n.t === 'bike') {
    const q = n.o;
    q.uit = 1;
    G.bikeScatter.x = 1e9;
    pl.bi = q;
    pl.bc = q[5] || pl.bc;
    Object.assign(pl, { mode: 'bike', x: q[0], z: q[2], h: q[3], v: 0, vx: 0, vz: 0, steer: 0, show: false });
    sfx.bell();
  } else if (n.t === 'winkel') {
    sfx.door();
    naarBinnen(n.o);
    ui.toast(`${n.o.name}. ${n.o.soort}`);
  } else if (n.t === 'buiten') {
    sfx.door();
    out();
  } else if (n.t === 'koop') G.koop.go(inside.S);
  else return false;
  return true;
}
/** een zaak binnenlopen */
export function naarBinnen(S) {
  pl.y = enterShop(S, G.R, outfit);
  [pl.x, pl.z] = toW(0, 1.7);
  pl.vx = pl.vz = pl.vy = 0;
  pl.h = Math.atan2(S.nz, -S.nx);
  pl.yaw = pl.h - Math.PI / 2;
  camOpnieuw();
}
/** zet de speler voor de deur van de winkel die hij verlaat */
export function out() {
  const S = exitShop(G.R);
  Object.assign(pl, { x: S.x + S.nx * 1.3, z: S.z + S.nz * 1.3, vx: 0, vz: 0, vy: 0, h: Math.atan2(-S.nz, S.nx) });
  pl.yaw = pl.h - Math.PI / 2;
  pl.y = ground(pl.x, pl.z, S.y + 1).h;
  camOpnieuw();
}
/** laat de speler in auto c stappen, een rijdende auto rolt nog door */
export function enterCar(c) {
  const rol = regels.autos?.pak(c) || 0; // wie een rijdende auto overneemt, rolt nog even door
  c.gestolen = true;
  pl.mode = 'car';
  pl.car = c;
  c.driven = true;
  c.home = false;
  c.state = 'park';
  Object.assign(pl, {
    x: c.x,
    z: c.z,
    h: c.h,
    v: rol,
    vx: Math.cos(c.h) * rol,
    vz: -Math.sin(c.h) * rol,
    steer: 0,
    show: false,
  });
  sfx.door();
}
/** laat de speler uit zijn voertuig stappen op een vrije plek ernaast */
export function leave(quiet) {
  const try_ = (x, z) => {
    const p = { x, z };
    solids(p, 0.35, pl.y, 1.7);
    let ok = Math.hypot(p.x - x, p.z - z) < 0.6;
    cars.near(p.x, p.z, 4, c =>
      carCircles(c, (a, b, dun) => {
        if (Math.hypot(a - p.x, b - p.z) < 1.05 - dun) ok = false;
      })
    );
    return ok ? p : null;
  };
  if (pl.mode === 'car') {
    const c = pl.car,
      w = opTwee() ? 0.85 : 1.45,
      sx = Math.sin(c.h),
      sz = Math.cos(c.h);
    const p = try_(pl.x - sx * w, pl.z - sz * w) ||
      try_(pl.x + sx * w, pl.z + sz * w) || { x: pl.x - sx * w, z: pl.z - sz * w };
    c.driven = false;
    c.brake = false;
    c.vx = pl.vx;
    c.vz = pl.vz;
    c.v = 0;
    if (Math.hypot(pl.vx, pl.vz) > 0.5) bump(c, 0, 0, 0);
    pl.car = null;
    pl.x = p.x;
    pl.z = p.z;
    if (!quiet) sfx.door();
  } else if (pl.mode === 'bike') {
    G.bikeScatter.verzet(pl.bi, pl.x, ground(pl.x, pl.z, pl.y + 1).h, pl.z, pl.h);
    const p = try_(pl.x - Math.sin(pl.h) * 0.7, pl.z - Math.cos(pl.h) * 0.7) || pl;
    pl.x = p.x;
    pl.z = p.z;
  } else if (pl.mode === 'tram') exitTram();
  else if (pl.mode === 'boat') leaveBoot(pl);
  else if (pl.mode === 'drone') {
    pl.x = pl.px;
    pl.z = pl.pz;
    G.droneWeg?.();
  }
  Object.assign(pl, { mode: 'walk', show: true, pose: 0, vx: 0, vz: 0, vy: 0, v: 0, lean: 0 });
  pl.y = ground(pl.x, pl.z, pl.y + 1.2).h;
  pl.steer = 0;
}
/** zet de fotodrone aan of haalt hem terug */
export function toggleDrone() {
  if (inside.on || pl.lift || regels.droneVast) return;
  if (pl.mode === 'drone') {
    leave(true);
    return;
  }
  if (pl.mode === 'tram' || pl.mode === 'plane' || pl.mode === 'boat') return;
  if (pl.mode !== 'walk') leave(true);
  G.drone(cp.x, cp.y + 1, cp.z);
  ui.toast(t('doe.drone'));
}
