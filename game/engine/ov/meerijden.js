// De speler in de tram: instappen, zitten, rondlopen, uitstappen en meekijken.
import { regels } from '../kern/spelregels.js';
import { G, ground, clamp, lerp, angDiff } from '../kern/core.js';
import { say } from '../leven/actors.js';
import { pl } from '../speler/player.js';
import { input } from '../kern/input.js';
import { sfx, speak } from '../geluid/audio.js';
import { ui } from '../kern/melding.js';
import { S } from '../kern/voortgang.js';
import { cab } from './cabine.js';
import { maakRij } from './rijmodel.js';
import { trams, aanraak, pick, stapTram } from './tram.js';
import { DOORS, SEATS, info, LEN, MODS, U0 } from './tramvorm.js';
import { inTram, doorPos, nearDoor, openDoors, busy } from './tramreizigers.js';
import {
  inZone,
  rij,
  zichtTerug,
  beginDienst,
  settle,
  release,
  zicht,
  zetCabine,
  klank,
  rijCam,
} from './trambestuur.js';

// ================= speler
/** zegt wat de speler bij de tram nu met E kan doen, of null */
export function tramThing() {
  // wat kan de speler nu met E?
  if (pl.mode === 'tram') {
    const t = pl.tram;
    if (t.drv) {
      if (inZone(t)) return { t: 'deur', txt: 'Deuren openen' };
      if (t.at) return { t: 'deur', txt: 'Deuren sluiten' };
      return t.v < 0.4 && regels.cabineKnop
        ? { t: 'cabuit', txt: 'Cabine verlaten' }
        : t.nextStop
          ? null
          : { t: 'wacht', txt: 'Geen haltes meer op deze kaart' };
    }
    const k = nearDoor(pl.tu);
    if (t.open > 0.8 && Math.abs(DOORS[k] - pl.tu) < 1.1 && !pl.sit)
      return { t: 'uit', txt: `Uitstappen bij ${t.at?.n || 'de halte'}` };
    if (pl.sit) return { t: 'staan', txt: 'Opstaan' };
    if (pl.tu < 3.3) return { t: 'cab', txt: 'De cabine in: zelf rijden' };
    const s = seatNear(t);
    if (s >= 0) return { t: 'zit', o: s, txt: 'Gaan zitten' };
    return {
      t: 'wacht',
      txt: t.at ? `Halte ${t.at.n}` : t.nextStop ? `Volgende halte: ${t.nextStop.n}` : 'Deze tram keert zo om',
    };
  }
  for (const t of trams) {
    if (t.v > 0.4) continue;
    const c = inTram(t, 1.6, 0);
    if (Math.hypot(c.x - pl.x, c.z - pl.z) < 3.1 && Math.abs(c.y - pl.y) < 2)
      return { t: 'cab', o: t, txt: `Tram naar ${t.dest} besturen` };
    if (t.open > 0.7)
      for (let k = 0; k < 5; k++) {
        const d = doorPos(t, k, t.kant * 1.5);
        if (Math.hypot(d.x - pl.x, d.z - pl.z) < 2.3 && Math.abs(d.y - pl.y) < 1.5)
          return { t: 'tram', o: t, k, txt: `Tram naar ${t.dest} instappen` };
      }
  }
  return null;
}
const seatNear = t => {
  let b = -1,
    bd = 1.05;
  SEATS.forEach((s, i) => {
    if (t.pax[i]) return;
    const d = Math.hypot(s.u - pl.tu, (s.z - pl.tw) * 0.7);
    if (d < bd) {
      bd = d;
      b = i;
    }
  });
  return b;
};
/** voert de gekozen tramactie uit, zoals instappen, uitstappen of de cabine gebruiken */
export function tramAct(n) {
  const t = n.o?.m ? n.o : pl.tram;
  switch (n.t) {
    case 'tram':
      Object.assign(pl, {
        mode: 'tram',
        tram: t,
        tu: DOORS[n.k],
        tw: 0.55 * t.kant,
        fp: true,
        sit: null,
        vx: 0,
        vz: 0,
        tr0: 0,
      });
      pl.yaw = t.m[0].h;
      pl.pitch = -0.05;
      S.trams = (S.trams || 0) + 1;
      ui.toast(
        pick([
          `Welkom in de tram richting ${t.dest}. Loop gerust rond`,
          'Ingecheckt! (Je saldo is een geheim tussen jou en het paaltje)',
          'Piep. Fijne reis. Loop gerust naar voren',
        ])
      );
      sfx.piep?.();
      G.ev?.('tram');
      return true;
    case 'cab':
      if (pl.mode !== 'tram') {
        Object.assign(pl, { tu: 2.6, tw: 0 });
        pl.yaw = t.m[0].h - Math.PI / 2;
      }
      Object.assign(pl, { mode: 'tram', tram: t, sit: null, fp: true, pitch: -0.24, tr0: 0, h: t.m[0].h });
      pl.yaw = t.m[0].h - Math.PI / 2;
      t.drv = true;
      t.comfort = Math.max(t.comfort, 0.8);
      t.dwell = 0;
      if (t.at) t.openT = 0;
      Object.assign(rij, maakRij());
      cab.hendel = 0;
      t.terug = false;
      t.start = null;
      zichtTerug();
      beginDienst(t);
      say(
        t.man,
        pick([
          'Pauze! Eindelijk. Niks raken, hè?',
          'Hier, jij doet het maar',
          'Rechter pedaal is ook rem. Grapje. Denk ik',
        ])
      );
      ui.toast(
        aanraak()
          ? 'Jij rijdt! Gas is rijden, Rem is remmen. Je kunt de knoppen op de tafel ook aantikken'
          : 'Jij rijdt! W is rijden, S is remmen. Alles op de tafel werkt ook met de muis, V wisselt van standpunt'
      );
      G.ev?.('bestuurder');
      return true;
    case 'cabuit':
      release(t);
      Object.assign(pl, { tu: 3.4, tw: 0, tr0: 0 });
      ui.toast('De bestuurder neemt het weer over, zichtbaar opgelucht');
      return true;
    case 'zit':
      pl.sit = SEATS[n.o];
      pl.slot = n.o;
      t.pax[n.o] = pl.ghost = { res: true, me: true };
      pl.tr0 = 0;
      pl.yaw = t.m[pl.sit.i].h - Math.PI / 2 + (pl.sit.d < 0 ? Math.PI : 0);
      G.ev?.('zit');
      return true;
    case 'staan':
      stand(t);
      return true;
    case 'deur':
      if (t.at) {
        if (busy(t)) {
          sfx.bad();
          ui.toast(
            pick(['Er staat nog iemand tussen de deuren. Klassieker', 'Wacht even, die mevrouw rent voor haar leven']),
            'tussen'
          );
          return true;
        }
        t.opening = false;
        settle(t);
      } else {
        t.stopErr = openDoors(t, t.nextStop);
        info(t, t.at.n);
        const e = t.stopErr;
        speak?.(t.at.n);
        ui.toast(
          e < 0.6
            ? 'Perfect gestopt! Tot op de tegel'
            : e < 2
              ? 'Netjes gestopt'
              : e < 4.5
                ? 'Bijna goed. De voorste reizigers springen'
                : 'Eh, dit is meer in de buurt van de halte'
        );
        e < 2 ? sfx.win() : sfx.ok();
      }
      return true;
    case 'uit':
      exitTram();
      return true;
  }
  return false;
}
const stand = t => {
  if (pl.sit) {
    t.pax[pl.slot] = null;
    pl.tu = pl.sit.u;
    pl.tw = 0;
    pl.sit = null;
    pl.tr0 = 0;
  }
};
/** zet de speler bij de dichtstbijzijnde deur buiten de tram */
export function exitTram() {
  const t = pl.tram;
  stand(t);
  if (t.drv) release(t);
  let q = doorPos(t, nearDoor(pl.tu), 2.3 * (t.at ? t.kant : 1));
  const g = ground(q.x, q.z, q.y + 0.8);
  Object.assign(pl, {
    x: q.x,
    z: q.z,
    y: g.h,
    tram: null,
    pose: 0,
    fp: false,
    h: q.h - (Math.PI / 2) * (t.at ? t.kant : 1),
  });
  pl.yaw = pl.h - Math.PI / 2;
  sfx.door();
}
export const O = {};
/** laat de tram een stap rijden en houdt de speler erin zittend, lopend of besturend */
export function tramStep(dt) {
  const t = pl.tram;
  /* eerst de tram, dan pas camera en tafel: andersom loopt de bak een beeld voor en trillen de stijlen */ if (
    !G.geenBurgers &&
    !t.uit
  ) {
    stapTram(t, dt, pl);
    t.gezet = true;
  }
  pl.v = t.v;
  const m0 = t.m[0];
  if (t.drv) {
    inTram(t, 1.58, 0, O);
    Object.assign(pl, { x: O.x, y: O.y + 0.3 - 0.41 + 0.06, z: O.z, h: O.h, pose: 3, vis: 0 });
    pl.vx = Math.cos(O.h) * t.v;
    pl.vz = -Math.sin(O.h) * t.v;
    return;
  }
  pl.vx = pl.vz = 0;
  if (pl.sit) {
    if (Math.hypot(input.x, input.y) > 0.5) {
      stand(t);
    } else {
      inTram(t, pl.sit.u, pl.sit.z, O);
      Object.assign(pl, { x: O.x, y: O.y - 0.41, z: O.z, h: O.h + (pl.sit.d < 0 ? Math.PI : 0), pose: 3, vis: 0 });
      return;
    }
  }
  inTram(t, pl.tu, pl.tw, O);
  const vy = G.viewYaw ?? pl.yaw,
    m = Math.hypot(input.x, input.y) || 1,
    s = Math.sin(vy),
    c = Math.cos(vy),
    wx = (-s * input.y + c * input.x) / m,
    wz = (-c * input.y - s * input.x) / m,
    k = Math.min(1, m) * (Math.hypot(input.x, input.y) > 0.05 ? (input.run ? 2.8 : 1.5) : 0),
    ch = Math.cos(O.h),
    sh = -Math.sin(O.h);
  const al = (wx * ch + wz * sh) * k,
    la = (-wx * sh + wz * ch) * k;
  pl.tu = clamp(pl.tu - al * dt, 2.55, LEN - 2.6);
  const d = Math.abs(DOORS[nearDoor(pl.tu)] - pl.tu),
    W = d < 0.75 ? 0.92 : 0.19;
  pl.tw = clamp(pl.tw + la * dt, -W, W);
  if (d >= 0.75) pl.tw = clamp(pl.tw, -W, W);
  inTram(t, pl.tu, pl.tw, O);
  const v = Math.hypot(al, la);
  pl.vis = lerp(pl.vis, v, 1 - Math.exp(-dt * 9));
  if (v > 0.2) pl.h = Math.atan2(-wz, wx);
  const op = pl.ph;
  pl.ph += pl.vis * dt * 4;
  if (Math.floor(op / Math.PI) !== Math.floor(pl.ph / Math.PI) && v > 0.3) sfx.step(5, v);
  Object.assign(pl, { x: O.x, y: O.y, z: O.z, pose: 0 });
}
/** zet de camera in of bij de tram en houdt de cabine en het geluid bij */
export function tramCam(dt, cam, setFov) {
  const t = pl.tram;
  let i = 0;
  const u = pl.sit ? pl.sit.u : t.drv ? 1.6 : pl.tu;
  while (i < 6 && u > U0[i] + MODS[i]) i++;
  const m = t.m[i];
  if (!pl.tr0) pl.tr0 = m.h;
  pl.yaw += angDiff(pl.tr0, m.h);
  pl.tr0 = m.h;
  if (t.drv && zicht && rijCam(t, dt, cam, setFov)) {
    zetCabine(dt, cam);
    klank(dt);
    return;
  }
  if (pl.fp) {
    pl.show = false;
    const bob = Math.sin(pl.ph * 2) * 0.015 * Math.min(1, pl.vis),
      wob =
        Math.sin(t.s * 1.7) *
        0.001 *
        Math.min(1, t.v / 8); /* meer dan dit zie je als trillende stijlen vlak voor je neus */
    if (t.drv) inTram(t, 2.02, 0, O);
    else inTram(t, pl.sit ? pl.sit.u - pl.sit.d * 0.05 : pl.tu, pl.sit ? pl.sit.z : pl.tw, O);
    cam.position.set(O.x, O.y + (t.drv ? 1.72 : pl.sit ? 1.24 : 1.63) + bob + wob, O.z);
    cam.rotation.set(pl.pitch, pl.yaw, Math.sin(t.s * 0.9) * 0.0025 * Math.min(1, t.v / 8), 'YXZ');
    setFov(cam, t.drv ? 70 : 74, dt);
    zetCabine(dt, cam);
    klank(dt);
    return;
  }
  pl.show = true;
  if (t.drv && !input.mouseHeld) {
    pl.yaw += angDiff(pl.yaw, m.h - Math.PI / 2 + 0.42) * (1 - Math.exp(-dt * 0.35));
  }
  const s = Math.sin(pl.yaw),
    c = Math.cos(pl.yaw),
    p = clamp(pl.pitch, -1.2, -0.1),
    D = 15;
  cam.position.set(m.x + s * D * Math.cos(p), m.y + 2.4 - Math.sin(p) * D, m.z + c * D * Math.cos(p));
  const g = ground(cam.position.x, cam.position.z, cam.position.y).h + 0.5;
  if (cam.position.y < g) cam.position.y = g;
  cam.rotation.set(p, pl.yaw, 0, 'YXZ');
  setFov(cam, 62, dt);
  zetCabine(dt, cam);
  klank(dt);
}
