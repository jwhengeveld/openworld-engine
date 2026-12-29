// Iets oppakken, dragen, neerzetten en gooien, met dezelfde doe-toets (E): kort is neerzetten, vasthouden is harder gooien.
import * as T from 'three';
import { G, clamp, ground, rayWalls } from '../../kern/core.js';
import { haak, roep } from '../../kern/haken.js';
import { ingedrukt } from '../../kern/input.js';
import { palm } from '../mensen.js';
import { inside } from '../../wereld/shops.js';
import { sfx } from '../../geluid/audio.js';
import { raster, stand, wek, zwerf, rechtop, zetNeer } from './lijst.js';
import { staatRecht, steun, straal } from './natuurkunde.js';
import { begin, schop, tuimel } from './raken.js';
import { klink } from './klank.js';

const KORT = 0.22,
  VOL = 1.1;
/** wat de speler vasthoudt, en hoe lang hij al uithaalt (null = niet) */
export const hand = { o: null, laad: null, na: 0 };
let vinger = 0,
  duur = 0,
  losT = -9;

/** de doe-knop op het aanraakscherm en de aanwijzing onderin geven alleen een tik door; hier houden we bij hoe lang de vinger erop bleef */
export function volgVinger() {
  const is = e => e.target?.closest?.('#t-act, #prompt');
  document.addEventListener('pointerdown', e => is(e) && (vinger = performance.now()), true);
  for (const n of ['pointerup', 'pointercancel'])
    document.addEventListener(
      n,
      () => {
        if (!vinger) return;
        losT = performance.now();
        duur = (losT - vinger) / 1000;
        vinger = 0;
      },
      true
    );
}
/** is de doe-toets nog ingedrukt (toetsenbord, vinger of controller)? */
const vast = () => {
  if (ingedrukt('KeyE') || vinger) return true;
  for (const g of navigator.getGamepads?.() || []) if (g?.connected && g.buttons[3]?.pressed) return true;
  return false;
};
const kracht = () => clamp((hand.laad - KORT) / (VOL - KORT), 0, 1);
/** mag je hier iets in je handen nemen? */
const vrij = pl => stand.aan && pl.mode === 'walk' && !pl.swim && !pl.lift && !inside.on && !G.combatAan?.();

/** wat er met E kan als je iets vasthoudt */
export function handDing(pl) {
  if (!hand.o || !vrij(pl)) return null;
  const n = hand.o.s.naam,
    k = hand.laad > KORT ? kracht() : -1;
  return {
    t: 'ding',
    o: { go: drukE },
    txt:
      k >= 0
        ? k < 0.4
          ? 'Loslaten: zacht gooien'
          : k < 0.85
            ? 'Loslaten: gooien'
            : 'Loslaten: zo ver mogelijk'
        : `${n} neerzetten, vasthouden om te gooien`,
  };
}
/** het voorwerp vlak voor de speler dat hij kan pakken of rechtop zetten */
export function pakDing(pl) {
  if (hand.o || !vrij(pl)) return null;
  const fx = pl.x + Math.cos(pl.h) * 0.45,
    fz = pl.z - Math.sin(pl.h) * 0.45;
  let b = null,
    bd = 1;
  raster.near(fx, fz, 1.4, o => {
    if (o.weg || o.vast || o.s.muurvast || Math.abs(o.y - pl.y) > 1.2) return;
    if (!o.s.dragen && staatRecht(o)) return;
    const d = Math.hypot(o.x - fx, o.z - fz) - straal(o.s) * 0.6;
    if (d < bd) {
      bd = d;
      b = o;
    }
  });
  if (!b) return null;
  return b.s.dragen
    ? { t: 'ding', o: { go: () => pak(b, pl) }, txt: `${b.s.naam} oppakken` }
    : { t: 'ding', o: { go: () => zetRecht(b) }, txt: `${b.s.naam} rechtop zetten` };
}
function pak(o, pl) {
  hand.o = o;
  hand.laad = null;
  o.vast = true;
  o.slaapt = true;
  o.vlucht = null;
  zwerf.add(o);
  stand.nr++;
  pl.h = Math.atan2(-(o.z - pl.z), o.x - pl.x);
  sfx.stapje?.(1);
  if (o.s.klank === 'piep') klink(o, 0.8);
  roep('spul', o.s.id, 'pak', o);
}
function zetRecht(o) {
  rechtop(o);
  klink(o, 0.35);
  const [x, , z] = o.thuis;
  roep('spul', o.s.id, 'recht', o, Math.hypot(o.x - x, o.z - z));
}
/** E met iets in de hand: beginnen met uithalen, of meteen loslaten als de toets alweer los is */
function drukE() {
  if (hand.laad !== null) return;
  hand.laad = 0;
  if (!vast()) {
    hand.laad = performance.now() - losT < 150 ? duur : 0; // via de aanwijzing onderin: die tik komt pas bij het loslaten
    laatLos();
  }
}
/** kijkrichting: op straat waar de camera heen kijkt, van bovenaf waar de speler heen kijkt */
const richt = pl => {
  const a = !G.kijkNu || G.kijkNu === '3d' ? pl.yaw + Math.PI / 2 : pl.h;
  return [Math.cos(a), -Math.sin(a), a];
};
function laatLos() {
  const pl = G.pl,
    o = hand.o,
    ver = hand.laad > KORT,
    k = kracht(),
    [dx, dz, a] = richt(pl);
  hand.laad = null;
  hand.o = null;
  o.vast = false;
  if (ver) {
    pl.h = a;
    hand.na = 0.28;
  }
  const fx = ver ? dx : Math.cos(pl.h),
    fz = ver ? dz : -Math.sin(pl.h),
    af = 0.5 + straal(o.s);
  o.x = pl.x + fx * af;
  o.z = pl.z + fz * af;
  if (rayWalls(pl.x, pl.y + 1, pl.z, pl.x + fx * (af + 0.2), pl.y + 1, pl.z + fz * (af + 0.2)) < 1) {
    o.x = pl.x;
    o.z = pl.z;
  }
  o.q = [0, Math.sin(pl.h / 2), 0, Math.cos(pl.h / 2)];
  o.w.fill(0);
  o.gereed = G.time + (ver ? 0.6 : 0.35);
  o.nat = false;
  o.slaapt = true;
  wek(o);
  if (ver) {
    const v = o.s.gooi * (0.35 + 0.65 * k),
      op = clamp((pl.pitch || 0) + 0.42, -0.5, 1.15);
    o.y = pl.y + 1.45;
    o.vx = fx * v * Math.cos(op) + pl.vx * 0.5;
    o.vz = fz * v * Math.cos(op) + pl.vz * 0.5;
    o.vy = v * Math.sin(op) * (o.s.zweef ? 0.45 : 1);
    tuimel(o, fx, fz, 2 + v * 0.4);
    begin(o, 'gooi');
    sfx.stapje?.(1.2);
    roep('spul', o.s.id, 'gooi', o, v);
  } else {
    o.y = Math.max(pl.y + 0.12, ground(o.x, o.z, pl.y + 0.5).h) + steun(o);
    o.vx = pl.vx * 0.4;
    o.vz = pl.vz * 0.4;
    o.vy = 0;
    roep('spul', o.s.id, 'zet', o);
  }
  raster.move(o);
  stand.nr++;
}
/** meteen loslaten, bijvoorbeeld omdat de speler in een auto stapt of gaat zwemmen */
export function laatVallen() {
  if (!hand.o) return;
  hand.laad = 0;
  laatLos();
}
/** elk beeld: uithalen en loslaten */
export function stapHand(dt, pl) {
  hand.na = Math.max(0, hand.na - dt);
  if (!hand.o) return;
  if (!inside.on && !vrij(pl)) return laatVallen();
  if (hand.laad === null) return;
  hand.laad += dt;
  if (!vast()) laatLos();
}
/** een trap: wat je vasthoudt uit de hand, of wat er vlak voor je voeten ligt. Geeft false als er niets te trappen is */
export function trap() {
  const pl = G.pl;
  if (!stand.aan || pl.mode !== 'walk' || pl.swim || inside.on) return false;
  const [dx, dz, a] = richt(pl);
  let o = hand.o;
  if (o) {
    laatVallen();
    o.y = pl.y + 0.5 + steun(o);
  } else {
    let bd = 1.5;
    raster.near(pl.x + dx * 0.5, pl.z + dz * 0.5, 1.5, q => {
      if (q.weg || q.vast || q.s.muurvast || Math.abs(q.y - pl.y) > 1.3) return;
      const d = Math.hypot(q.x - pl.x - dx * 0.5, q.z - pl.z - dz * 0.5) - straal(q.s) * 0.5;
      if (d < bd) {
        bd = d;
        o = q;
      }
    });
    if (!o) return false;
  }
  pl.h = a;
  schop(o, dx, dz, 1.15);
  return true;
}

const PR = new T.Vector3(),
  PL = new T.Vector3(),
  V = new T.Vector3();
/** Zet het voorwerp in de handen, nadat de speler getekend is. Geeft het terug als het in beeld moet */
export function inHand(pl, cam) {
  const o = hand.o;
  if (!o || inside.on) return null;
  const co = Math.cos(pl.h),
    si = -Math.sin(pl.h),
    groot = o.s.maat[2] > 0.1 || o.s.maat[0] > 0.1,
    u = hand.laad > KORT ? 0.4 + 0.6 * kracht() : 0;
  if (pl.fp && cam && (!G.kijkNu || G.kijkNu === '3d')) {
    V.set(groot ? 0 : 0.26, -0.34 - o.s.maat[1] * 0.6 + u * 0.12, -0.62 - o.s.maat[0]).applyQuaternion(cam.quaternion);
    o.x = cam.position.x + V.x;
    o.y = cam.position.y + V.y;
    o.z = cam.position.z + V.z;
  } else {
    const R = palm(pl, 1, PR),
      L = groot && palm(pl, 0, PL);
    if (R && Math.hypot(R.x - pl.x, R.z - pl.z) < 1.5) {
      if (L) R.add(L).multiplyScalar(0.5);
      // de handen zitten aan de zijkant van iets groots, en onder iets kleins
      const voor = groot ? 0.03 : 0.02 + o.s.maat[0] * 0.5;
      o.x = R.x + co * voor;
      o.z = R.z + si * voor;
      o.y = R.y + (groot ? o.s.maat[1] * 0.35 : o.s.maat[1] * 0.75);
    } else {
      o.x = pl.x + co * 0.42;
      o.z = pl.z + si * 0.42;
      o.y = pl.y + 1.05 + u * 0.6;
    }
  }
  o.q[0] = o.q[2] = 0;
  o.q[1] = Math.sin(pl.h / 2);
  o.q[3] = Math.cos(pl.h / 2);
  return o;
}
/** waar de handen van de speler horen (leven/mensen.js buigt de armen erheen) */
export function meldHanden() {
  haak('handen', () => {
    const o = hand.o,
      pl = G.pl;
    if (pl.mode !== 'walk' || inside.on) return null;
    if (!o) {
      if (!hand.na) return null;
      const p = [0.55, 1.35, 0.18]; // nawijzen na de worp
      return { R: { p, f: [1, 0.1, 0], d: [0, 1, 0], g: 0.2 }, L: null, mik: 0, pitch: 0, zwaar: false };
    }
    const u = hand.laad > KORT ? 0.4 + 0.6 * kracht() : 0,
      [mx, my, mz] = o.s.maat;
    if (mz > 0.1 || mx > 0.1) {
      const b = Math.min(mz, 0.3) + 0.02,
        p = [0.24 + mx * 0.75 - u * 0.2, 1.06 - my * 0.35 + u * 0.72, 0],
        h = k => ({ p: [p[0], p[1], k * b], f: [0.95, 0.15, -k * 0.2], d: [0, 1, 0], g: 0.25 });
      return { R: h(1), L: h(-1), mik: 0, pitch: 0, zwaar: true };
    }
    return {
      R: { p: [0.34 - u * 0.52, 1.02 + u * 0.62, 0.2 + u * 0.1], f: [0.95, 0.3, 0], d: [0, 0.35, -1], g: 0.55 },
      L: null,
      mik: 0,
      pitch: 0,
      zwaar: false,
    };
  });
}
/** iets rechtstreeks in de handen geven, voor een spel dat de speler iets laat brengen */
export function geefInHand(id) {
  if (hand.o || !vrij(G.pl)) return null;
  const o = zetNeer(id, G.pl.x, G.pl.z, 0, { eenmalig: true });
  if (o) pak(o, G.pl);
  return o;
}
