// Omstanders: waar je bent en wat er gebeurt bepaalt waar voorbijgangers het over hebben.
import { G, ground, kaartKlas } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { say, bubbles, people, riders } from '../../engine/leven/actors.js';
import { seated, stalls } from '../../engine/leven/life.js';
import { shops, inside } from '../../engine/wereld/shops.js';
import { season } from '../../engine/beeld/sky.js';
import { REGELS } from './teksten.js';
import { pick, mem, tik, vul, straat } from './basis.js';
import { bezig } from './venster.js';

// ---- omstanders: wat er aan de hand is bepaalt waar ze het over hebben
const recent = [],
  OVERAL = ['stad', 'straat'];
export function regel(cat, extra) {
  const L = (REGELS[cat] || []).filter(t => !t.includes('{straat}') || straat());
  if (!L.length) return null;
  const vers = L.filter(t => !recent.includes(t)),
    t = pick(vers.length ? vers : L);
  recent.push(t);
  if (recent.length > 90) recent.shift();
  return vul(t, extra);
}
const uur = () => G.hour % 24;
export const dagdeel = () =>
  uur() < 6 || uur() >= 23 ? 'nacht' : uur() < 11 ? 'ochtend' : uur() < 18 ? 'middag' : 'avond';
/** plek van nu, voor de speler: water, markt, halte, winkel van een soort, park, bank */
const SOORTEN = new Set([
  'bakker',
  'super',
  'drogist',
  'eten',
  'cafe',
  'kapper',
  'boeken',
  'bloemen',
  'kleding',
  'sport',
  'elektro',
  'optiek',
  'balie',
  'gym',
  'wonen',
]);
let halteL = null,
  bankL = null;
/** de haltes en bankjes van de stad, bij het opbouwen */
export function zetPlekken(haltes, bankjes) {
  halteL = haltes;
  bankL = bankjes;
}
export function plek(x = pl.x, z = pl.z) {
  for (const [dx, dz] of [
    [0, 0],
    [7, 0],
    [-7, 0],
    [0, 7],
    [0, -7],
  ])
    if (kaartKlas(x + dx, z + dz) === 17) return 'water';
  if (stalls.some(s => !s.weg && Math.hypot(s.x - x, s.z - z) < 12)) return 'markt';
  if (halteL?.some(q => Math.hypot(q.x - x, q.z - z) < 7)) return 'halte';
  let w = null,
    wd = 9;
  for (const s of shops) {
    const d = Math.hypot(s.x - x, s.z - z);
    if (d < wd) {
      wd = d;
      w = s;
    }
  }
  if (w) return SOORTEN.has(w.kind) ? w.kind : 'winkel';
  if (bankL?.some(q => Math.hypot(q.x - x, q.z - z) < 3.5)) return 'bank';
  if (
    [
      [0, 0],
      [9, 0],
      [-9, 0],
      [0, 9],
      [0, -9],
    ].every(([a, b]) => kaartKlas(x + a, z + b) === 10)
  )
    return 'park';
  return null;
}
/** [situatie, gewicht]: de plek telt het zwaarst, dan het weer, dan het uur */
export function situaties() {
  const L = [
      [dagdeel(), 2],
      ['stad', 1.2],
      ['straat', 1.2],
    ],
    p = plek();
  if (p) L.push([p, 6]);
  if (G.snow > 0.3) L.push(['sneeuw', 5]);
  else if (G.rain > 0.35) {
    L.push(['regen', 4]);
    if (pl.mode === 'walk' || pl.mode === 'bike') L.push(['nat', 2]);
  } else if (dagdeel() !== 'nacht') L.push([G.wi > 0.5 || G.wt > 0.5 ? 'wolken' : 'zon', 1.5]);
  L.push([season.name, 1]);
  if (mem.opgelost > 0) L.push(['gedankt', 1]);
  if (mem.gedaan && Date.now() - mem.gedaan < 24e4) L.push(['gedaan', 3]);
  if (mem.ov && Date.now() - mem.ov.t < 6e5) L.push(['naov', 2.5]);
  return L;
}
function gewogen(L) {
  let t = L.reduce((a, q) => a + q[1], 0),
    r = Math.random() * t;
  for (const [c, g] of L) if ((r -= g) < 0) return c;
  return L[0][0];
}

/** wie in de buurt iets kan zeggen, het liefst in beeld */
export function omstander(r = 12, ver = false) {
  let b = null,
    bd = 1e9;
  const cam = G.eye,
    dir = G.camDir;
  const kijk_ = h => {
    const d = Math.hypot(h.x - pl.x, h.z - pl.z);
    if (
      d > r ||
      d < 1 ||
      (!ver && Math.abs(h.y - pl.y) > 3) ||
      h.paniek > 0 ||
      h.off ||
      h.weg ||
      (h.said && G.time - h.said < 25)
    )
      return;
    let s = d;
    if (dir) {
      const dx = h.x - cam.x,
        dz = h.z - cam.z,
        l = Math.hypot(dx, dz) || 1;
      if ((dx * dir.x + dz * dir.z) / l < 0.45) s += 30;
    }
    if (s < bd) {
      bd = s;
      b = h;
    }
  };
  people.forEach(kijk_);
  riders.forEach(kijk_);
  seated.forEach(kijk_);
  return b;
}
let volgendeZin = 8,
  rust = 0;
/** iemand in de buurt zegt een regel van deze soort; geeft true als het lukte */
export function zeg(cat, { r = 12, ver = false, extra } = {}) {
  if (bezig() || G.time < rust || inside.on || bubbles.length) return false; // nooit door een ander heen
  const h = omstander(r, ver),
    t = h && regel(cat, extra);
  if (!t) return false;
  h.said = G.time;
  say(h, t, 2.6 + t.length * 0.055);
  tik(0.6);
  rust = G.time + 5;
  volgendeZin = G.time + 9 + Math.random() * 7;
  return true;
}
let stil = 0,
  sprong = 0,
  vorigeY = 0,
  vorigePlek = null;
const WACHT = {};
export const mag = (n, s) => {
  if (G.time < (WACHT[n] || 0)) return false;
  WACHT[n] = G.time + s;
  return true;
};
export function stapOmstanders(dt) {
  const v = Math.abs(pl.v || 0),
    sp = Math.max(v, Math.hypot(pl.vx || 0, pl.vz || 0)),
    te = pl.mode === 'walk';
  stil = te && sp < 0.15 ? stil + dt : 0;
  if (pl.mode === 'bike' && sp > 6.5 && mag('fiets', 25)) zeg('fietshard', { r: 20 }) || (WACHT.fiets = G.time + 3);
  else if (pl.mode === 'car' && sp > 15 && mag('auto', 25)) zeg('autohard', { r: 30 }) || (WACHT.auto = G.time + 3);
  else if (te && sp > 4.2 && mag('ren', 40)) zeg('rennen') || (WACHT.ren = G.time + 4);
  else if (stil > 8 && mag('stil', 45)) zeg('stilstaan') || (WACHT.stil = G.time + 3);
  else if (pl.mode === 'plane' && pl.y - ground(pl.x, pl.z).h < 70 && mag('vlieg', 18))
    zeg('laagvlieg', { r: 90, ver: true }) || (WACHT.vlieg = G.time + 2);
  else if (pl.mode === 'drone' && mag('drone', 35)) zeg('drone', { r: 25, ver: true }) || (WACHT.drone = G.time + 3);
  else if (pl.mode === 'boat' && mag('boot', 40)) zeg('boot', { r: 30, ver: true }) || (WACHT.boot = G.time + 3);
  else if (pl.mode === 'car' && sp < 0.3 && (sprong += dt) > 12 && mag('autostil', 80)) {
    sprong = 0;
    zeg('autostil');
  }
  if (te && pl.y - vorigeY > 0.08 && pl.air > 0 && mag('spring', 50)) zeg('springen');
  vorigeY = pl.y;
  if (G.time > volgendeZin) {
    volgendeZin = G.time + 4;
    if (te || pl.mode === 'bike' || (pl.mode === 'car' && sp < 1)) {
      const p = plek();
      zeg(p && p !== vorigePlek ? p : gewogen(situaties()));
      vorigePlek = p;
    }
  }
}
