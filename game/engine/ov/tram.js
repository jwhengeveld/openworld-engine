// De tram: de lijst met trams, de stap per beeld die ze laat rijden, en het tekenen.
import * as T from 'three';
import { G, clamp, rand, angDiff } from '../kern/core.js';
import { inSpiegel, inVerte } from '../beeld/spiegel.js';
import { outfit, cars, bump, drawHuman } from '../leven/actors.js';
import { pl } from '../speler/player.js';
import { sfx, speak } from '../geluid/audio.js';
import { ui } from '../kern/melding.js';
import { live, bijLive } from '../kern/live.js';
import { perrons, platforms } from './perron.js';
import { MODS, SEATS, shell, interior, mats, inst, label, info, TY } from './tramvorm.js';
import { DEST, NR, tracks, bouwLijnen, tp } from './rijlijn.js';
import { guest, addWaiter, moveFolk, vol, movers, inTram } from './tramreizigers.js';
import {
  naarStal,
  omschakelen,
  echt,
  spits,
  dienst,
  einde,
  verWeg,
  flip,
  put,
  ruimte,
  fadeT,
  fade,
  auto,
} from './tramdienst.js';
import { drive, zicht, meerij } from './trambestuur.js';
export { MODS, setSign } from './tramvorm.js';
export { NR, spoorHaltes, spoorNaar, gladSpoor, spoorLijnen, spoorPlek } from './rijlijn.js';
export { perrons, perronPlekken } from './perron.js';
export { tramKnop, tramZicht, tramHud, tramNaloop, boardTramDriver } from './trambestuur.js';
export { tramThing, tramAct, exitTram, tramStep, tramCam } from './meerijden.js';

export const trams = [];
export let NT = 10,
  PER = 5; /* trams in totaal en per lijn */
let M = [],
  M4 = new T.Matrix4(),
  Q = new T.Quaternion(),
  E = new T.Euler(),
  P = new T.Vector3(),
  S1 = new T.Vector3(1, 1, 1);
/** waar als het spel op een aanraakscherm draait */
export const aanraak = () => document.body.classList.contains('touch');
/** toevallig getal tussen a en b */
export const R4 = (a, b) => a + Math.random() * (b - a),
  /** kiest een toevallig onderdeel uit lijst a */
  pick = a => a[(Math.random() * a.length) | 0];
// ================= opbouw
/** legt de tramlijnen aan, verdeelt de trams erover en maakt hun modellen */
export function buildTrams(scene, W) {
  bouwLijnen(W);
  const nl = tracks.length / 2;
  if (!nl) return;
  if (nl > 2) {
    PER = Math.max(2, (24 / nl) | 0);
    NT = PER * nl;
  } /* een stad zonder tram: alles wat later de trams of sporen afloopt vindt niets */
  for (let i = 0; i < PER * nl; i++) {
    const l = i % nl,
      A = tracks[l * 2],
      B = tracks[l * 2 + 1];
    let s = ((((i / nl) | 0) + l * 0.5 + 0.13) / PER) * (A.L + B.L),
      c = A;
    if (s > A.L) {
      s -= A.L;
      c = B;
    }
    const t = {
      id: trams.length,
      k: c.k,
      p: c.p,
      L: c.L,
      st: c.st,
      s: clamp(s, 60, c.L - 60),
      v: 9,
      dwell: 0,
      open: 0,
      kant: 1,
      m: MODS.map(() => ({ x: 0, y: -99, z: 0, h: 0, pitch: 0 })),
      dest: DEST[c.k],
      pax: SEATS.map(() => (Math.random() < 0.42 ? guest() : null)),
      drv: false,
      comfort: 1,
    };
    t.man = { ...outfit(), rol: 'chauffeur' };
    t.info = `Welkom in lijn ${NR[c.k]}`;
    trams.push(t);
    if (live.aan) naarStal(t);
  }
  bijLive(omschakelen);
  platforms(scene);
  for (const p of perrons) for (let i = 0; i < 7; i++) addWaiter(p, true);
  const mt = mats();
  M = [0, 1, 2].map(ty => {
    const [a, g] = shell(ty),
      i = interior(ty),
      cap = [14, 21, 14][ty],
      x = inst(scene, a, mt[0], cap, true);
    inVerte(inSpiegel(x));
    return [x, inst(scene, g, mt[1], cap, false, x), inst(scene, i, mt[2], cap, false)];
  });
  for (const r of M) r[1].renderOrder = 2;
  label();
  document.fonts?.ready.then(label);
}
// wie wacht krijgt houding 0 (rustig staan): houding 2 is voor wie aan een tafel werkt, en dan staan ze voorovergebogen op het perron
// ================= beweging
/** zet elk tramdeel op zijn plek en richting langs het spoor */
export const pose = t => {
  let s = t.s;
  MODS.forEach((L, i) => {
    const m = t.m[i],
      a = tp(t, s - 0.9),
      b = tp(t, s - L + 0.9);
    m.on = s - L > 0 && s < t.L;
    m.x = (a[0] + b[0]) / 2;
    m.z = (a[2] + b[2]) / 2;
    m.y = (a[1] + b[1]) / 2 + 0.05;
    m.h = Math.atan2(-(a[2] - b[2]), a[0] - b[0]);
    m.pitch = Math.atan2(a[1] - b[1], L - 1.8);
    s -= L;
  });
};
/** laat per beeld reizigers lopen, perrons vullen en alle trams rijden */
export function updateTrams(dt, p) {
  if (G.geenBurgers || !trams.length) return;
  moveFolk(dt);
  const nuEcht = echt(),
    vol = nuEcht ? Math.round(spits() * 11) : 9;
  for (const p of perrons)
    if (Math.random() < dt / 9) {
      if (p.w.length < vol) addWaiter(p);
      else if (p.w.length > vol + 1 && Math.hypot(p.x - pl.x, p.z - pl.z) > 200) p.w.pop();
    }
  if (nuEcht) dienst(dt);
  for (const t of trams)
    if (t.gezet) t.gezet = false; /* al gezet in tramStep */
    else if (!t.uit) stapTram(t, dt, p);
}
/** een tram een beeld verder. De tram van de speler gaat voor camera en cabine uit, de rest daarna */
export function stapTram(t, dt, p) {
  const nuEcht = echt(),
    mine = pl.mode === 'tram' && pl.tram === t,
    nx =
      t.leeg === 1
        ? null
        : t.leeg === 2
          ? t.st.find(q => q.eind)
          : t.st.find(q => q.s > t.s - (t.drv ? 9 : 0.5) && t.last !== q);
  t.nextStop = nx;
  if (nx && t.gong !== nx && nx.s - t.s < 230 && t.dwell <= 0) {
    t.gong = nx;
    info(t, `Volgende halte: ${nx.n}`);
    if (mine) {
      sfx.gong?.();
      speak?.(
        `Volgende halte: ${nx.n}.${nx.eind ? ' Dit is het eindpunt. Vergeet uw spullen niet, en uw kinderen ook niet.' : nx.i % 3 ? '' : ` Uitstapzijde ${nx.kant > 0 ? 'rechts' : 'links'}. Denk aan uw spullen, en aan uw medemens.`}`
      );
    }
  }
  t.open = clamp(t.open + (t.opening ? dt : -dt) * 0.8, 0, 1);
  const ahead = ruimte(t);
  if (t.drv && mine) drive(t, dt, nx, ahead);
  else auto(t, dt, nx, ahead, p);
  if (t.s > t.L + 45 && !mine && nuEcht) {
    naarStal(t);
    return;
  }
  if (t.s > t.L + 45 && !mine) {
    const n = t.k & 1 ? (t.id % (tracks.length / 2)) * 2 : t.k ^ 1;
    put(t, tracks[n], -20 - Math.random() * 60);
  }
  if (mine && !fadeT && !tracks[t.k].eind && t.s > t.L / 2) {
    const q = tp(t, t.s);
    if (rand(q[0], q[2]) < -6)
      fade(() => {
        if (pl.tram !== t) return;
        const w = t.k;
        flip(t);
        pl.tr0 = 0;
        pl.yaw = t.m[0].h - Math.PI / 2;
        ui.toast(einde(w));
      });
  }
  pose(t);
  if (t.v > 1.2 && !verWeg(t)) ram(t, dt);
}
/** alles wat op het spoor staat wordt aan de kant geduwd */
function ram(t, dt) {
  const f = tp(t, t.s + 0.6),
    m = t.m[0],
    c = Math.cos(m.h),
    s = -Math.sin(m.h);
  cars.near(f[0], f[2], 5, o => {
    if (Math.abs(o.y - m.y) > 2.5 || (o.driven && pl.car === o)) return;
    const dx = o.x - f[0],
      dz = o.z - f[2],
      a = dx * c + dz * s,
      b = -dx * s + dz * c;
    if (a > -1 && a < 3.1 && Math.abs(b) < 1.9) {
      if (o.hitT && G.time - o.hitT < 0.4) return;
      o.hitT = G.time;
      const v = t.v * 1.1,
        sd = Math.sign(b || Math.random() - 0.5);
      bump(o, c * v - s * sd * 3.5, s * v + c * sd * 3.5, sd * (0.6 + Math.random()));
      sfx.hit(clamp(t.v / 12, 0.15, 1) * Math.max(0.05, vol(t)));
      t.v *= 0.93;
      if (t.drv) {
        G.ev?.('ram');
        t.comfort = Math.max(0, t.comfort - 0.12);
        ui.toast(
          pick([
            'Volgens de verzekering stond die daar al scheef',
            'De tram heeft altijd voorrang. Punt',
            'Boem is ho. Behalve voor veertig ton tram',
            'Die auto had een vrije baan. Tot nu',
          ])
        );
      }
    }
  });
}
// ================= tekenen
/** tekent de trams die dicht genoeg bij punt cx, cz zijn */
export function drawTrams(cx, cz) {
  for (const r of M) r[0].n = r[2].n = 0;
  const sit = {},
    R = Math.max(130, (G.vr || 0) * 1.1);
  for (const t of trams) {
    if (!t.m.some(m => Math.hypot(m.x - cx, m.z - cz) < 900)) continue;
    t.m.forEach((m, i) => {
      if (!m.on) return;
      const d = Math.hypot(m.x - cx, m.z - cz),
        ty = TY[i],
        f = i === 6 ? -1 : 1;
      if (d > 950) return;
      E.set(0, m.h + (f < 0 ? Math.PI : 0), m.pitch * f, 'YZX');
      Q.setFromEuler(E);
      P.set(m.x, m.y, m.z);
      M4.compose(P, Q, S1);
      for (const k of [0, 2]) {
        const v = M[ty][k];
        if ((k === 2 && d > 130) || v.n >= v.cap) continue;
        const q = v.n++,
          r = f * t.kant > 0;
        v.leg(q, M4);
        v.X.iO.set(
          [r ? t.open : 0, r ? 0 : t.open, f * (1 + (t.id + 0.5) / 32), i === 0 && t.drv && pl.tram === t ? -1 : ty],
          q * 4
        );
      }
    });
    const d = Math.hypot(t.m[3].x - cx, t.m[3].z - cz);
    if (d < 85) {
      const mijn = t.drv && pl.tram === t,
        vooruit = mijn && zicht === 0 && pl.fp && Math.abs(angDiff(pl.yaw, t.m[0].h - Math.PI / 2)) < 1.1;
      /* achter het stuur met je blik op de baan zit iedereen achter je: niet tekenen scheelt tientallen poppetjes */ t.pax.forEach(
        (h, i) => {
          if (!h || h.res || vooruit) return;
          const q = SEATS[i];
          if (mijn && zicht === 2 && q.z > 0 && Math.abs(q.u - meerij().u) < 0.3) return;
          /* daar zit de camera */ inTram(t, q.u, q.z, sit);
          Object.assign(h, { x: sit.x, y: sit.y + 1, z: sit.z });
          drawHuman(
            h,
            sit.x,
            sit.y - 0.41,
            sit.z,
            sit.h + (q.d < 0 ? Math.PI : 0) + Math.sin(G.time * 0.3 + h.ph) * 0.06,
            h.ph,
            3,
            0
          );
        }
      );
      if (!t.drv) {
        inTram(t, 1.58, 0, sit);
        Object.assign(t.man, { x: sit.x, y: sit.y + 1, z: sit.z });
        drawHuman(t.man, sit.x, sit.y - 0.05, sit.z, sit.h, 0, 3, 0);
      }
    }
  }
  for (const p of perrons)
    if (Math.hypot(p.x - cx, p.z - cz) < R + 45)
      for (const h of p.w)
        if (!h.path && Math.hypot(h.x - cx, h.z - cz) < R)
          drawHuman(h, h.x, h.y, h.z, h.h + Math.sin(G.time * 0.4 + h.ph) * 0.25, h.ph, 0, 0);
  for (const h of movers)
    if (Math.hypot(h.x - cx, h.z - cz) < R) drawHuman(h, h.x, h.y, h.z, h.h, h.ph, 0, h.wait > 0 ? 0 : h.v || 0);
  for (const r of M) {
    r[0].klaar(r[0].n);
    r[1].klaar(r[0].n);
    r[2].klaar(r[2].n);
  }
}
