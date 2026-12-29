// Lezen wat er hangt: de dichtstbijzijnde tekst krijgt de gewone E-knop, daarna komt het velletje groot in beeld. Weglopen sluit het.
import { G } from '../../engine/kern/core.js';
import { haak } from '../../engine/kern/haken.js';
import { STAD } from '../../engine/kern/stad.js';
import { pl } from '../../engine/speler/player.js';
import { things } from '../../engine/leven/life.js';
import { streetAt } from '../../engine/wereld/net.js';
import { inside } from '../../engine/wereld/shops.js';
import { sfx } from '../../engine/geluid/audio.js';
import { tel, zet } from '../groei/groei.js';
import { actief, bezig } from '../praat/praat.js';
import { TEKSTEN, borden, maakKlaar, spoor } from './plaatsen.js';
import { stand, bewaar, kenmerk } from './staat.js';
import { teken } from './toetsen.js';
import { vernieuw } from './vel.js';
import { reageer } from './straat.js';

const KNOP = {
    briefje: 'Briefje lezen',
    voordeur: 'Bordje lezen',
    krijt: 'Krijtbord lezen',
    bank: 'Plaatje lezen',
    verboden: 'Bord lezen',
    halte: 'Mededeling lezen',
    plaquette: 'Steen lezen',
  },
  BEREIK = { briefje: 1.5, voordeur: 1.7, krijt: 1.3, bank: 1.4, verboden: 1.7, halte: 2, plaquette: 1.7 };
let vel = null,
  open = null,
  tot = 0,
  doel = null,
  t = 0;

const leesplek = o =>
  o.s === 'halte'
    ? [o.x - Math.sin(o.h) * 1.45, o.z - Math.cos(o.h) * 1.45]
    : [o.x + Math.cos(o.h) * 0.5, o.z - Math.sin(o.h) * 0.5];
function zoek() {
  let b = null,
    bd = 9;
  borden.near(pl.x, pl.z, 4, o => {
    if (o.weg || (o.rust || 0) > G.time) return;
    const [x, z] = leesplek(o),
      d = Math.hypot(x - pl.x, z - pl.z);
    if (d > BEREIK[o.s] || d > bd || !maakKlaar(o) || Math.abs(o.y - pl.y) > 1.8) return;
    bd = d;
    b = o;
  });
  return b;
}

function lees(o) {
  const [soort, ruw] = TEKSTEN[o.t],
    vul = q => q.replaceAll('{stad}', STAD.naam).replaceAll('{straat}', streetAt(pl.x, pl.z) || 'deze straat'),
    kop = Array.isArray(ruw) ? vul(ruw[0]) : soort === 'halte' ? 'Mededeling' : '',
    tekst = vul(Array.isArray(ruw) ? ruw[1] : ruw);
  vel.className = soort;
  vel.children[0].textContent = kop;
  vel.children[0].hidden = !kop;
  vel.children[1].textContent = tekst;
  vel.hidden = false;
  open = o;
  tot = G.time + 3.4 + tekst.length * 0.06;
  o.rust = G.time + 20; // even geen knop: dan kun je ook zitten, aanbellen of instappen
  sfx.ritsel?.(0.5);
  onthoud(o, soort, Array.isArray(ruw) ? ruw.join() : ruw);
  if (Math.random() < 0.3) reageer('lezen', 1.5);
}
function onthoud(o, soort, ruw) {
  const s = stand(),
    k = kenmerk(ruw);
  if (!s.gelezen[k]) tel('grap_gelezen');
  s.gelezen[k] = (s.gelezen[k] || 0) + 1;
  zet('grap_zelfde', s.gelezen[k]);
  if (s.gelezen[k] >= 10) teken['g-uithethoofd'] = true;
  s.soort[soort] = 1;
  if (o.spoor) {
    s.vlag['spoor' + o.spoor] = 1;
    if (s.vlag.spoor1 && s.vlag.spoor2 && s.vlag.spoor3) teken['g-spoor'] = true;
  }
  bewaar();
}
const dicht = () => {
  open = null;
  vel.hidden = true;
};

export function bouwLezen() {
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('./grap.css', import.meta.url).href;
  document.head.append(css);
  vel = document.createElement('div');
  vel.id = 'grap-vel';
  vel.hidden = true;
  vel.setAttribute('role', 'status');
  vel.append(document.createElement('b'), document.createElement('p'));
  (document.getElementById('hud') || document.body).append(vel);
  // één ding dat steeds de dichtstbijzijnde tekst voorstelt, zodat de lijst met dingen kort blijft
  things.push({
    get x() {
      return doel ? leesplek(doel)[0] : 1e9;
    },
    get z() {
      return doel ? leesplek(doel)[1] : 1e9;
    },
    get r() {
      return doel ? BEREIK[doel.s] : 0;
    },
    on: () => !!doel && (doel.rust || 0) <= G.time && pl.mode === 'walk' && actief() && !bezig(),
    txt: () => KNOP[doel.s],
    go: () => lees(doel),
  });
  // bij een voordeur gaat het bordje even voor de bel; daarna is de knop weer van de deur
  haak(
    'ding',
    () =>
      doel?.s === 'voordeur' && doel.rust === undefined && actief() && !bezig() && pl.mode === 'walk'
        ? { t: 'ding', o: { go: () => lees(doel) }, txt: KNOP.voordeur }
        : null,
    true
  );
  // ligt de paal om, dan is het briefje weg
  haak('gesloopt', q => {
    borden.near(q.x, q.z, 2, o => {
      if ((o.lamp || o.pad) && Math.hypot(o.x - q.x, o.z - q.z) < 0.6) o.weg = true;
    });
    vernieuw();
  });
}
export function stapLezen(dt) {
  if (open) {
    const [x, z] = leesplek(open);
    if (G.time > tot || Math.hypot(x - pl.x, z - pl.z) > 4 || !actief() || inside.on) dicht();
  }
  if ((t -= dt) > 0) return;
  t = 0.2;
  doel = pl.mode === 'walk' && !inside.on && !pl.swim && actief() ? zoek() : null;
}
/** de drie briefjes die elkaar kennen, voor de test */
export const spoorBriefjes = () => spoor;
