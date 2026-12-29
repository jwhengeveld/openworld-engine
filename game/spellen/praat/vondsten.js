// Verrassingen: naambordjes op bankjes, flessenpost, dezelfde bank voor de derde keer en een duif die meeloopt.
import { G, ground, clamp } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { ui } from '../../engine/kern/melding.js';
import { addMoney } from '../../engine/kern/voortgang.js';
import { say } from '../../engine/leven/actors.js';
import { things } from '../../engine/leven/life.js';
import { inside } from '../../engine/wereld/shops.js';
import { sfx } from '../../engine/geluid/audio.js';
import { puff } from '../../engine/effect/fx.js';
import { bankjes, waterkant, lot } from './figuren.js';
import { mem, bewaar, actief, tik } from './basis.js';
import { bezig } from './venster.js';
import { zeg, mag } from './omstanders.js';
import { t } from './taal/index.js';

/** bankjes met een naambordje (je vindt ze alleen als je dichtbij komt) en briefjes in een flessenpost aan het water */
const BORDJES = 6,
  FLESSEN = 3;

// ---- verrassingen: wie goed kijkt, vindt ze
const vinden = [];
export function bouwVondsten() {
  const B = bankjes()
      .slice(7)
      .filter(b => b.d > 25 && b.d < 900) /* de eerste bankjes zijn van de vaste figuren */,
    kies6 = [];
  for (let i = 0; i < B.length && kies6.length < BORDJES; i++)
    if (lot(i, 9) < 0.25 && kies6.every(q => Math.hypot(q.x - B[i].x, q.z - B[i].z) > 60)) kies6.push(B[i]);
  kies6.forEach((b, i) => vinden.push({ soort: 'bordje', i, x: b.x, y: b.y, z: b.z }));
  for (let i = 0; i < FLESSEN; i++) {
    const w = waterkant(4 + i * 9);
    if (w && vinden.every(v => Math.hypot(v.x - w.x, v.z - w.z) > 40))
      vinden.push({ soort: 'fles', i, x: w.x, z: w.z, y: null });
  }
  for (const v of vinden)
    things.push({
      x: v.x,
      z: v.z,
      r: v.soort === 'bordje' ? 1.5 : 2.2,
      txt: () => t(v.soort === 'fles' ? 'lees.fles' : 'lees.bordje'),
      on: () => actief() && !(v.soort === 'fles' && mem.vlag['fles' + v.i]) && !bezig(),
      go() {
        const L = t.lijst(v.soort === 'fles' ? 'fles' : 'bordje');
        ui.toast(L[v.i % L.length], 'vondst');
        tik();
        const k = v.soort + v.i;
        if (!mem.vlag[k]) {
          mem.vlag[k] = 1;
          bewaar();
          if (v.soort === 'fles') {
            addMoney(3);
            sfx.ok();
          } else {
            const n = vinden.filter(q => q.soort === 'bordje' && mem.vlag['bordje' + q.i]).length;
            if (n === kies6.length && n > 2) {
              addMoney(15);
              sfx.win();
              setTimeout(() => ui.toast(t('alleBordjes', { e: 15 })), 4200);
            }
          }
        }
      },
    });
}
// dezelfde bank voor de derde keer
const langs = new Map();
let bankT = 0;
export function stapBank(dt, bankL) {
  if ((bankT -= dt) > 0 || pl.mode !== 'walk' || !bankL) return;
  bankT = 0.5;
  for (const b of bankL)
    if (Math.abs(b.x - pl.x) < 3.2 && Math.abs(b.z - pl.z) < 3.2) {
      const q = langs.get(b.i) || { n: 0, t: -99, weg: true };
      if (q.weg && G.time - q.t > 15) {
        q.n++;
        q.t = G.time;
        if (q.n === 3 && mag('derde', 60)) setTimeout(() => zeg('derdekeer', { r: 16 }), 300);
      }
      q.weg = false;
      langs.set(b.i, q);
    }
  for (const [i, q] of langs)
    if (!q.weg) {
      const b = bankL.find(o => o.i === i);
      if (b && Math.hypot(b.x - pl.x, b.z - pl.z) > 9) q.weg = true;
    }
}
// een duif die meeloopt
export const duif = { aan: false, x: 0, y: 0, z: 0, h: 0, t: 0, vlieg: 0, L: [] };
let gelopen = 0,
  lx = 0,
  lz = 0,
  duifNa = 220;
export function stuurDuif() {
  duif.aan = true;
  duif.t = 50;
  duif.vlieg = 0;
  duif.x = pl.x - Math.cos(pl.h || 0) * 3;
  duif.z = pl.z + Math.sin(pl.h || 0) * 3;
  duif.y = ground(duif.x, duif.z, pl.y + 0.5).h;
  duif.said = 0;
}
export function stapDuif(dt) {
  const d = Math.hypot(pl.x - lx, pl.z - lz);
  if (d < 5) gelopen += pl.mode === 'walk' ? d : 0;
  lx = pl.x;
  lz = pl.z;
  if (!duif.aan) {
    if (gelopen > duifNa && actief() && !inside.on && pl.mode === 'walk' && G.night < 0.5) {
      gelopen = 0;
      duifNa = 500 + Math.random() * 600;
      stuurDuif();
    }
    return;
  }
  duif.t -= dt;
  const dx = pl.x - duif.x,
    dz = pl.z - duif.z,
    a = Math.hypot(dx, dz);
  if (duif.t < 0 || a > 25 || pl.mode !== 'walk' || inside.on) {
    duif.vlieg += dt;
    duif.y += dt * 4;
    duif.x += Math.cos(duif.h) * dt * 4;
    duif.z -= Math.sin(duif.h) * dt * 4;
    if (duif.vlieg > 3) duif.aan = false;
    return;
  }
  if (a > 1.7) {
    duif.h = Math.atan2(-dz, dx);
    const v = Math.min(a - 1.5, clamp(a, 1, 5) * dt);
    duif.x += (dx / a) * v;
    duif.z += (dz / a) * v;
    duif.y = ground(duif.x, duif.z, duif.y + 0.5).h;
  }
  if (duif.t < 40 && !duif.said) {
    duif.said = 1;
    zeg('duifvolgt');
    setTimeout(() => duif.aan && say(duif, t('koer'), 2.5), 2600);
  }
}

let fonk = 0;
export function stapGlim(dt) {
  // een zwakke schittering bij flessenpost die je nog niet vond
  if ((fonk -= dt) < 0) {
    fonk = 1.4;
    for (const v of vinden)
      if (v.soort === 'fles' && !mem.vlag['fles' + v.i] && Math.hypot(v.x - pl.x, v.z - pl.z) < 35)
        puff(2, v.x, ground(v.x, v.z).h + 0.15, v.z, 0, 0.25, 0, 0.7, 0.14, [2.2, 3, 3.4], 0.8);
  }
}
