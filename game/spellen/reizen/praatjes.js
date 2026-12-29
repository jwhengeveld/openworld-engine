// Medereizigers die af en toe iets zeggen of doen: wanneer, wie en waarover. De wachtrij (engine/kern/praatrij.js) zorgt dat het rustig blijft.
import { G, angDiff } from '../../engine/kern/core.js';
import { Praatrij } from '../../engine/kern/praatrij.js';
import { say, bubbles } from '../../engine/leven/actors.js';
import { pl } from '../../engine/speler/player.js';
import { season } from '../../engine/beeld/sky.js';
import { reis } from '../../engine/ov/reis.js';
import { t as tekst } from './taal/index.js';

let laatst = null,
  zomaarT = 14,
  staT = 0,
  loopT = 0,
  yaw0 = null,
  gedrukt = 0;
/** wie er nu iets kan zeggen: dichtbij, liefst in beeld, en liever niet twee keer dezelfde */
function spreker() {
  const L = (reis.wagen?.pax || []).filter(h => h && !h.me && !h.res && h.x !== undefined);
  let b = null,
    bw = 1e9;
  for (const h of L) {
    const dx = h.x - pl.x,
      dz = h.z - pl.z,
      d = Math.hypot(dx, dz);
    if (d > 12 || d < 0.7) continue;
    const opzij = Math.abs(angDiff(pl.yaw, Math.atan2(-dx, -dz))),
      w = d + (opzij > 0.75 ? 14 : 0) + (h === laatst ? 6 : 0) + Math.random() * 3;
    if (w < bw) {
      bw = w;
      b = h;
    }
  }
  return bw < 22 ? b : null;
}
export const rij = new Praatrij({
  pauze: 3,
  toon(t, s, r) {
    const h = spreker();
    if (!h || bubbles.length) return false;
    laatst = h;
    const zin = t.replaceAll('{halte}', reis.st[reis.i] || tekst('deHalte'));
    say(h, r.soort === 'doet' ? `(${zin})` : zin, s);
  },
});
/** T: de naam van de lijst; de rest is een regel zoals in praatrij.js */
const zeg = (T, o = {}) => rij.zeg({ soort: T, tekst: tekst.lijst(`zin.${T}`), koel: 90, houdbaar: 10, ...o });

/** wat er nu over de rit te zeggen valt, van bijzonder naar gewoon */
function onderwerpen() {
  const L = ['zomaar', 'zomaar', 'doet'],
    u = G.hour,
    n = (reis.wagen?.pax || []).filter(Boolean).length,
    zit = reis.wagen?.pax?.length || 1;
  if (G.rain > 0.3) L.push(season.wit ? 'sneeuw' : 'regen', season.wit ? 'sneeuw' : 'regen');
  else if (G.night < 0.2) L.push('zon');
  if (u > 20 || u < 5) L.push('avond');
  else if (u > 5 && u < 9.5) L.push('ochtend');
  if (n / zit > 0.45) L.push('spits', 'spits');
  else if (n / zit < 0.12) L.push('leeg');
  if (reis.laat > 90) L.push('laat', 'laat');
  else if (reis.soort === 'bus' && reis.m > 600) L.push('optijd');
  if (reis.m > 3500) L.push('lang');
  return L;
}
/** wat er met de rit gebeurt (haak 'reis') */
export function reisPraat(wat, wie, al) {
  switch (wat) {
    case 'in':
      rij.stil();
      rij.zwijg(6);
      zomaarT = 12 + Math.random() * 8;
      gedrukt = staT = loopT = 0;
      yaw0 = null;
      break;
    case 'uit':
      rij.stil();
      break;
    case 'nader': {
      /* eerst de omroep, dan pas de rest */ rij.zwijg(4.5);
      const i = reis.i;
      if (Math.random() < 0.35)
        zeg('nader', { belang: 2, houdbaar: 14, koel: 70, geldt: () => reis.i === i && !reis.staat });
      break;
    }
    case 'stop':
      if (wie !== 'speler') break;
      gedrukt = 1;
      if (al) zeg('nogeens', { belang: 3, houdbaar: 5, koel: 40, geldt: () => !reis.staat });
      else if (Math.random() < 0.6) zeg('stop', { belang: 3, houdbaar: 6, koel: 60, geldt: () => !reis.staat });
      break;
    case 'halte':
      if (reis.i === reis.st.length - 1) zeg('einde', { belang: 4, houdbaar: 3, koel: 20, voorrang: true });
      break;
    case 'weg':
      if (gedrukt) zeg('blijft', { belang: 3, houdbaar: 8, koel: 60 });
      gedrukt = 0;
  }
}
/** elk beeld tijdens het meerijden */
export function stapPraatjes(dt) {
  // al een ander wolkje in beeld: even wachten
  if (bubbles.length && !rij.bezig) rij.zwijg(0.5);
  rij.stap(dt);
  const t = reis.wagen,
    h = t?.stand?.h ?? t?.m?.[0]?.h ?? 0,
    draai = yaw0 === null ? 0 : Math.abs(angDiff(yaw0, h)) / Math.max(dt, 0.004);
  yaw0 = h;
  if (reis.v > 4 && draai > 0.22) zeg('bocht', { belang: 2, houdbaar: 1.5, koel: 150 });
  staT = !reis.staat && reis.v < 0.3 ? staT + dt : 0;
  if (staT > 5) zeg('wacht', { houdbaar: 3, koel: 120, geldt: () => reis.v < 0.3 && !reis.staat });
  loopT = !pl.sit && pl.vis > 0.4 ? loopT + dt : Math.max(0, loopT - dt * 0.3);
  if (loopT > 5) {
    loopT = 0;
    zeg('loopt', { belang: 2, houdbaar: 6, koel: 120 });
  }
  if ((zomaarT -= dt) < 0) {
    zomaarT = 16 + Math.random() * 16;
    const L = onderwerpen();
    zeg(L[(Math.random() * L.length) | 0], { koel: 45 });
  }
}
