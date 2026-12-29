// Het raamwerk van de handelingen in de stad: wie iets kan doen meldt een soort aan, hier wordt de dichtstbijzijnde gekozen en bijgehouden wat de speler nu doet.
import { G, ground, Hash, angDiff, elkOok } from '../../engine/kern/core.js';
import { haak, roep } from '../../engine/kern/haken.js';
import { input } from '../../engine/kern/input.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { pl } from '../../engine/speler/player.js';
import { bootThing } from '../../engine/speler/boot.js';
import { glasliftThing } from '../../engine/wereld/glaslift.js';
import { inside, nearShop } from '../../engine/wereld/shops.js';
import { things } from '../../engine/leven/life.js';
import { pakDing } from '../../engine/leven/spul/spul.js';
import { cars } from '../../engine/leven/actors.js';
import { geefXP } from '../groei/groei.js';
import { t as tekst } from './taal/index.js';

const soorten = [],
  beelden = [],
  figuren = [],
  vogels = [];
/** een soort handeling: f(speler) geeft { x, z, d, txt, go } of niets; d is de afstand waarmee gekozen wordt */
export const soort = f => soorten.push(f);
/** f(dt) draait elk beeld */
export const elkBeeld = f => beelden.push(f);
/** f(mens) tekent eigen mensen, met de tekenhulp van de engine */
export const tekenMensen = f => figuren.push(f);
/** f(vogel) tekent eigen vogels */
export const tekenVogels = f => vogels.push(f);

/** mag de speler nu iets met de omgeving doen? alleen te voet in de stad, niet in een wedstrijd of dienst */
export const mag = () =>
  pl.mode === 'walk' &&
  !inside.on &&
  !pl.lift &&
  !pl.swim &&
  !pl.reis &&
  pl.show &&
  (!G.gameMode || G.gameMode === 'vrij' || G.gameMode === 'gta') &&
  !G.inDienst?.() &&
  !G.keuzeOpen?.();

/** de richting van de speler naar een plek */
export const naar = (x, z) => Math.atan2(-(z - pl.z), x - pl.x);
/** draait de speler naar een plek */
export const kijkNaar = (x, z) => (pl.h = naar(x, z));

// ---- teksten (taal/, onder zin): elke lijst gaat geschud langs, dus niet steeds dezelfde zin
let zakken = {};
haak('taal', () => (zakken = {}));
export function zin(naam) {
  let z = zakken[naam];
  if (!z?.length) z = zakken[naam] = tekst.lijst(`zin.${naam}`).slice();
  return z.splice((Math.random() * z.length) | 0, 1)[0];
}
export const zeg = naam => ui.toast(zin(naam));

const gehad = new Set();
/** meldt een handeling aan de andere onderdelen en geeft de eerste keer wat ervaring */
export function daad(wat, ding) {
  if (!gehad.has(wat)) {
    gehad.add(wat);
    geefXP(8);
  }
  roep('daad', wat, ding);
}

// ---- wat de speler nu doet
export let bezig = null;
/** start een doorlopende handeling: { txt, e, stap(dt, t), eind(), houd: { x, z, y, h, pose }, los } */
export function begin(b) {
  klaar();
  bezig = { t: 0, x0: pl.x, z0: pl.z, ...b };
  pl.vx = pl.vz = 0;
  zet();
}
/** stopt wat de speler doet en zet hem weer gewoon neer */
export function klaar() {
  const b = bezig;
  if (!b) return;
  bezig = null;
  if (b.houd) {
    if (b.terug !== false && Math.hypot(pl.x - b.houd.x, pl.z - b.houd.z) < 2.5) {
      pl.x = b.x0;
      pl.z = b.z0;
    }
    pl.y = ground(pl.x, pl.z, b.y0 + 0.8).h;
    pl.pose = 0;
    pl.vy = 0;
  }
  b.eind?.();
}
/** Tijdens een handeling (in 3D) de camera rustig naar richting `yaw` en `pitch` draaien. Kijkt de speler zelf rond, dan mag dat; na vijf tellen loslaten draait hij weer verder. */
export function draaiCamera(dt, yaw, pitch, vlot = 1.1) {
  const c = (bezig.camera ||= { los: 0 });
  if (c.yaw !== undefined && Math.abs(angDiff(pl.yaw, c.yaw)) > 0.002) c.los = 5;
  c.los -= dt;
  if (c.los >= 0) return void (c.yaw = undefined);
  const k = 1 - Math.exp(-dt * vlot);
  pl.yaw += angDiff(pl.yaw, yaw) * k;
  pl.pitch += (pitch - pl.pitch) * k;
  c.yaw = pl.yaw;
}
/** de camerahoek van iemand die richting h kijkt */
export const achter = h => h - Math.PI / 2;
/** houdt de speler vast op de plek van de handeling */
function zet() {
  const h = bezig.houd;
  if (!h) return;
  bezig.y0 ??= pl.y;
  pl.x = h.x;
  pl.z = h.z;
  pl.y = h.y ?? ground(h.x, h.z, bezig.y0 + 0.8).h;
  if (h.h !== undefined) pl.h = h.h;
  pl.pose = h.pose || 0;
  pl.vx = pl.vz = pl.vy = pl.v = pl.vis = pl.air = 0;
}

function stap(dt) {
  const b = bezig;
  if (b) {
    b.t += dt;
    const ver = Math.hypot(pl.x - (b.houd?.x ?? b.x0), pl.z - (b.houd?.z ?? b.z0)) > 3;
    if (!mag() || ver) klaar();
    else if (!b.los && b.t > 0.25 && (Math.hypot(input.x, input.y) > 0.35 || input.jump || pl.air > 0.05)) {
      b.terug = false;
      klaar();
    } else {
      zet();
      b.stap?.(dt, b.t);
    }
  }
  for (const f of beelden) f(dt);
}

// ---- de keuze: hooguit vijf keer per seconde opnieuw zoeken
let keuze = null,
  zoekT = -1;
function anderEerst() {
  if (glasliftThing(pl) || bootThing(pl) || pakDing(pl) || nearShop(pl.x, pl.z, pl.y)) return true;
  for (const o of things)
    if (
      Math.hypot(o.x - pl.x, o.z - pl.z) < o.r &&
      (o.y === undefined || Math.abs(o.y - pl.y) < 1.8) &&
      (!o.on || o.on())
    )
      return true;
  let auto = false;
  cars.near(pl.x, pl.z, 5.5, c => {
    if (c.state === 'park' && Math.hypot(c.x - pl.x, c.z - pl.z) < 3.3 && Math.abs(c.y - pl.y) < 2.2) auto = true;
  });
  G.bikeScatter?.near(pl.x, pl.z, 1.6, q => {
    if (!q.uit && Math.abs(q[1] - pl.y) < 2) auto = true;
  });
  return auto;
}
function kies() {
  if (!mag() || pl.air > 0.1 || anderEerst()) return null;
  let b = null;
  for (const f of soorten) {
    const q = f(pl);
    if (q && (!b || q.d < b.d)) b = q;
  }
  return b;
}
function ding() {
  if (bezig) {
    if (!mag()) return null;
    const b = bezig;
    return { t: 'ding', o: { go: b.e || klaar }, txt: typeof b.txt === 'function' ? b.txt() : b.txt };
  }
  if (Math.abs(G.time - zoekT) > 0.2) {
    zoekT = G.time;
    keuze = kies();
  }
  const k = keuze;
  if (!k) return null;
  return {
    t: 'ding',
    soft: true,
    o: {
      go() {
        zoekT = -1;
        if (mag()) k.go();
      },
    },
    txt: k.txt,
  };
}

// ---- vaste plekken: uit een lijst [x, y, z, richting, …] in een rooster, zodat alleen de buurt wordt nagekeken
export function rooster(lijst) {
  const H = new Hash(12);
  if (typeof lijst === 'string') {
    // een soort straatmeubilair: ook wat er later bij komt met een vak van een live stad
    elkOok(lijst, (x, y, z, h, i) => {
      const o = { x, y, z, h, i };
      H.add(o);
      return () => H.del(o);
    });
    return H;
  }
  for (let i = 0; i < lijst.length; i += 5)
    H.add({ x: lijst[i], y: lijst[i + 1], z: lijst[i + 2], h: lijst[i + 3], i: i / 5 });
  return H;
}
/** de dichtstbijzijnde plek uit een rooster binnen r meter, op ongeveer de eigen hoogte */
export function dichtbij(H, r) {
  let b = null,
    bd = r;
  H.near(pl.x, pl.z, r + 1, o => {
    const d = Math.hypot(o.x - pl.x, o.z - pl.z);
    if (d < bd && Math.abs(o.y - pl.y) < 1.6) {
      bd = d;
      b = o;
    }
  });
  return b && { o: b, d: bd };
}

/** meldt het raamwerk aan bij de engine */
export function meldAan() {
  haak('ding', ding);
  haak('stap', stap);
  haak('figuren', mens => figuren.forEach(f => f(mens)));
  haak('teken', T => vogels.forEach(f => f(T.bird)));
}
export { sfx, ui };
