// Op een bankje gaan zitten: de camera kijkt rustig rond, en na een tijdje komt er een duif of een buurman bij.
import { G, ground, plekken, angDiff, clamp } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { seated } from '../../engine/leven/life.js';
import { say, outfit } from '../../engine/leven/actors.js';
import * as B from './basis.js';

let banken;
/** de buurman of duif die erbij komt */
let buur = null,
  duif = null;

const zitplek = (q, s) => ({
  x: q.x + Math.sin(q.h) * s - Math.cos(q.h) * 0.02,
  z: q.z + Math.cos(q.h) * s + Math.sin(q.h) * 0.02,
});
const vrij = p => !seated.some(h => !h.off && Math.hypot(h.x - p.x, h.z - p.z) < 0.45);

function ga(q) {
  // de kant waar je staat, tenzij daar al iemand zit
  const links = (pl.x - q.x) * Math.sin(q.h) + (pl.z - q.z) * Math.cos(q.h) < 0 ? -0.45 : 0.45;
  const s = [links, -links, 0].find(k => vrij(zitplek(q, k)));
  if (s === undefined) return B.ui.toast('Deze bank is vol. Gezellig, maar vol.');
  const p = zitplek(q, s);
  let kijk = 0,
    los = 0,
    gezet,
    bezoek = 7;
  B.begin({
    txt: 'Opstaan',
    houd: { ...p, y: q.y - 0.4, h: q.h, pose: 3 },
    stap(dt, t) {
      // rondkijken, tenzij je zelf rondkijkt; na even loslaten gaat de camera weer verder
      if (gezet !== undefined && Math.abs(angDiff(pl.yaw, gezet)) > 0.002) los = 5;
      los -= dt;
      if (los < 0) {
        kijk += dt;
        const doel = q.h - Math.PI / 2 + Math.sin(kijk * 0.16) * 1.3 + Math.PI * 0.12,
          k = 1 - Math.exp(-dt * 1.1);
        pl.yaw += angDiff(pl.yaw, doel) * k;
        pl.pitch += (-0.16 - pl.pitch) * k;
        gezet = pl.yaw;
      } else gezet = undefined;
      if (t > bezoek && !buur && !duif) {
        bezoek = t + 14;
        const ander = [-s, s + 0.8, s - 0.8].find(k => Math.abs(k) < 0.7 && vrij(zitplek(q, k)));
        if (Math.random() < 0.5 && ander !== undefined && !G.geenBurgers) komtBuur(q, ander);
        else komtDuif(q);
      }
    },
    eind() {
      if (buur) buur.weg = true;
      duif = null;
    },
  });
  B.sfx.tick();
  B.zeg('zit');
  B.daad('zit', q);
}

function komtBuur(q, s) {
  const p = zitplek(q, s),
    fx = Math.cos(q.h),
    fz = -Math.sin(q.h);
  buur = {
    h: { ...outfit(), ph: 0, vast: 1, x: p.x + fx * 4, y: q.y, z: p.z + fz * 4 },
    p,
    q,
    weg: false,
    t: 0,
    zei: 0,
    v: 0,
    a: q.h,
  };
}
function komtDuif(q) {
  const fx = Math.cos(q.h),
    fz = -Math.sin(q.h);
  duif = { x: pl.x + fx * 1.1, z: pl.z + fz * 1.1, y: q.y, t: 0, h: q.h + Math.PI };
  B.sfx.flap();
  B.zeg('zitDuif');
  B.daad('duifbezoek', q);
}

function stapBezoek(dt) {
  if (duif) {
    duif.t += dt;
    if (duif.t > 9) duif = null;
  }
  const b = buur;
  if (!b) return;
  const h = b.h;
  const doel = b.weg ? { x: b.p.x + Math.cos(b.q.h) * 6, z: b.p.z - Math.sin(b.q.h) * 6 } : b.p;
  const dx = doel.x - h.x,
    dz = doel.z - h.z,
    d = Math.hypot(dx, dz);
  b.t += dt;
  if (d > 0.08) {
    const st = Math.min(d, 1.1 * dt);
    h.x += (dx / d) * st;
    h.z += (dz / d) * st;
    b.a = Math.atan2(-dz, dx);
    b.v = 1.1;
    h.y = ground(h.x, h.z, b.q.y + 0.6).h;
    h.ph += dt * 4.4;
  } else {
    if (b.weg) return (buur = null);
    b.v = 0;
    b.a = b.q.h;
    h.y = b.q.y - 0.4;
    if (!b.zei) {
      b.zei = 1;
      say(h, B.zin('zitBuur'), 5);
      B.daad('buur', b.q);
    }
  }
  if (b.weg && b.t > 20) buur = null;
}

export function bouwBank() {
  banken = B.rooster(plekken('bank'));
  B.soort(() => {
    const k = B.dichtbij(banken, 1.7);
    return k && { d: k.d - 0.5, txt: 'Gaan zitten', go: () => ga(k.o) };
  });
  B.elkBeeld(stapBezoek);
  B.tekenMensen(mens => {
    if (!buur) return;
    const h = buur.h,
      zit = !buur.weg && buur.v === 0;
    mens(h, h.x, h.y, h.z, buur.a, h.ph, zit ? 3 : 0, buur.v);
  });
  B.tekenVogels(vogel => {
    if (!duif) return;
    // eerst aan komen vliegen, dan een beetje heen en weer stappen en pikken
    const u = clamp(duif.t / 1.3, 0, 1),
      over = 1 - u,
      stap = u < 1 ? 0 : Math.sin(duif.t * 0.9) * 0.25;
    vogel(
      'duif',
      duif.x + over * 3 + Math.cos(duif.h) * stap,
      duif.y + over * over * 2.4,
      duif.z - Math.sin(duif.h) * stap,
      duif.h + Math.sin(duif.t * 2) * 0.5,
      duif.t * (u < 1 ? 14 : 3),
      1.6
    );
  });
}
