// Aanbellen, wachten, naar binnen, en door de voordeur of achterdeur weer naar buiten. Hier meldt een spel ook iemand aan die in een huis zit.
import { haak, roep } from '../../kern/haken.js';
import { regels } from '../../kern/spelregels.js';
import { G, TG, cls, collide, ground } from '../../kern/core.js';
import { ui } from '../../kern/melding.js';
import { sfx } from '../../geluid/audio.js';
import { say } from '../../leven/actors.js';
import { pl, out } from '../../speler/player.js';
import { camOpnieuw } from '../../speler/camera.js';
import { shops } from '../shops.js';
import { deurBij, tegelDeuren } from '../deuren.js';
import { inside, enterHuis, zetKlaar, toW, toL } from '../binnen.js';
import { bouwWoning } from './bouwen.js';
import { thuis } from './stijl.js';
import { regel } from './teksten.js';
import { zetBewoners, stapBewoners, bijWie, praat } from './bewoners.js';
import { t as tekst2 } from '../../taal/index.js';

const OPEN = 14; // zoveel seconden blijft de deur open staan
let bel = null, // { d, t, klaar, stand: 'wacht' | 'open' }
  werk = null, // { gebouw, it, w }: de woning die gebouwd wordt of klaarstaat
  vast = null, // de woning die al klaarstaat terwijl je wacht
  hier = null, // de woning waar je bent
  mag = null, // het huis waar je net was: daar mag je zo weer in
  zoekT = 0,
  deur = null;
const gasten = new Map();

/** Er zit iemand in dit huis. d = deur of gebouwnummer uit deuren(), persoon = gegevens zoals uit outfit(),
    en { tekst, binnen(), aangesproken(persoon), weg() }: seintjes als de speler binnenkomt, hem aanspreekt en weer vertrekt. `tekst` staat bij de knop.
    Geeft { gebouw, klaar() }; roep klaar() als hij er niet meer hoort te zijn. Zolang hij er is gaat de deur altijd open */
export function zetInHuis(d, persoon, { tekst = tekst2('deur.aanspreken'), binnen, aangesproken, weg } = {}) {
  const gebouw = typeof d === 'string' ? d : d.gebouw,
    g = { gebouw, persoon, tekst, binnen, aangesproken, weg };
  gasten.set(gebouw, g);
  return {
    gebouw,
    klaar() {
      if (gasten.get(gebouw) === g) gasten.delete(gebouw);
      const i = inside.npc.indexOf(persoon);
      if (i >= 0) inside.npc.splice(i, 1);
    },
  };
}
/** het huis waar de speler nu binnen is (gebouwnummer), of null */
export const inHuis = () => (inside.on && hier ? hier.d.gebouw : null);

const voordeur = d => {
  if (d.kant === 'voor') return d;
  const t = TG.get(d.tegel);
  return (t && tegelDeuren(t).find(q => q.gebouw === d.gebouw && q.kant === 'voor')) || null;
};
const winkel = d =>
  shops.some(
    S => Math.abs(S.x - d.x) < 9 && Math.abs(S.z - d.z) < 9 && Math.hypot(S.x - d.x, S.z - d.z) < 1 + (S.W || 6) / 2
  );
/** is dit de deur van een woning waar je naar binnen kunt? */
export const kanIn = d => (d.soort === 'huis' || d.soort === 'flat') && !winkel(d);
/** begint met bouwen; stap() doet er elk beeld een stukje bij */
function begin(d) {
  const v = voordeur(d);
  if (!v) return false;
  if (werk?.gebouw === v.gebouw) return true;
  const t = TG.get(v.tegel);
  if (!t?.pand?.v) return false;
  const vrij = (x, z) => cls(x, z) !== 18;
  werk = { gebouw: v.gebouw, it: bouwWoning(t, v, tegelDeuren(t), vrij, G.mobile || G.q?.laag), w: null };
  return true;
}
function bouwVerder(ms) {
  if (!werk || werk.w || werk.mis) return;
  const t0 = performance.now();
  try {
    do {
      const q = werk.it.next();
      if (q.done) {
        werk.w = q.value;
        werk.mis = !q.value;
        return;
      }
    } while (performance.now() - t0 < ms);
  } catch (e) {
    console.warn('woning', werk.gebouw, e);
    werk.mis = true;
  }
}
function belAan(d) {
  const gast = gasten.has(d.gebouw),
    wie = gast ? 'thuis' : thuis(d, G.hour, G.dagNr || 0);
  d.kant === 'voor' ? sfx.belcel(0.8) : sfx.step(5, 3);
  roep('daad', 'bel', { x: d.x, z: d.z });
  bel = { d, t: 0, duur: 1.6 + Math.random() * 1.2, wie, stand: 'wacht' };
  if (wie === 'thuis' || wie === 'leeg') begin(d);
}
function naarBinnen(d) {
  if (!begin(d)) return ui.toast(regel('weg'), 'deur');
  bouwVerder(1e4);
  const w = werk.w;
  if (!w) return ui.toast(regel('weg'), 'deur');
  const q = w.P.deuren.find(q => q.d === d) || w.P.deuren[0],
    bij = [q.a + q.na * 0.75, q.b + q.nb * 0.75];
  sfx.door();
  vast = null;
  hier = w;
  pl.y = enterHuis(w, G.R, bij, d);
  [pl.x, pl.z] = toW(...bij);
  pl.vx = pl.vz = pl.vy = 0;
  // met de rug naar de deur
  const [x, z] = toW(q.a + q.na * 2, q.b + q.nb * 2);
  pl.h = Math.atan2(-(z - pl.z), x - pl.x);
  pl.yaw = pl.h - Math.PI / 2;
  pl.pitch = -0.06;
  camOpnieuw();
  const gast = gasten.get(w.d.gebouw),
    wie = thuis(w.d, G.hour, G.dagNr || 0);
  zetBewoners(w, bel?.wie === 'thuis' || mag === w.d.gebouw || wie === 'thuis' ? !w.st.leeg && !gast : false, gast);
  mag = w.d.gebouw;
  bel = null;
  roep('daad', 'binnen', { x: d.x, z: d.z });
  gast?.binnen?.();
}
/** plek voor deur d waar je vrij staat */
function staPlek(d) {
  for (const u of [1.1, 0.8, 1.5, 2]) {
    const p = { x: d.x + d.nx * u, z: d.z + d.nz * u };
    collide(p, 0.35, ground(p.x, p.z, d.y + 1).h, 1.7);
    if (Math.hypot(p.x - d.x - d.nx * u, p.z - d.z - d.nz * u) < 0.3) return p;
  }
  return null;
}
function naarBuiten(q) {
  const d = q.d,
    w = hier;
  if (inside.npc.length && Math.random() < 0.5) ui.toast(regel('dag'), 'dag');
  sfx.door();
  inside.uit = { ...d };
  out();
  const p = staPlek(d);
  if (p) Object.assign(pl, p);
  pl.y = ground(pl.x, pl.z, d.y + 1).h;
  if (d.kant === 'achter') roep('daad', 'tuin', { x: d.x, z: d.z });
  gasten.get(w.d.gebouw)?.weg?.();
}
let buurT = 0;
function belBuren() {
  if (G.time - buurT < 2) return;
  buurT = G.time;
  sfx.belcel(0.8);
  setTimeout(() => inside.on && ui.toast(regel('weg'), 'buren'), 1300);
}
const doe = (txt, go) => ({ t: 'ding', o: { go }, txt });
/** wat je binnen met E kunt doen; { t: null } = hier niets, zodat de regels van een winkel niet gelden */
function binnen() {
  if (!hier || !inside.huis) return null;
  const p = bijWie(pl);
  if (p?.gast) return doe(p.gast.tekst, () => p.gast.aangesproken?.(p));
  const [a, b] = toL(pl.x, pl.z);
  for (const q of hier.P.deuren)
    if (Math.hypot(a - q.a - q.na * 0.5, b - q.b - q.nb * 0.5) < 0.95)
      return doe(q.d.kant === 'voor' ? tekst2('deur.buiten') : tekst2('deur.tuin'), () => naarBuiten(q));
  // in de hal van een flat: de andere voordeuren
  if (!p)
    for (const q of hier.K.buren || [])
      if (Math.hypot(a - q.a, b - q.b) < 0.9) return doe(tekst2('deur.aanbellen'), belBuren);
  return p ? doe(tekst2('deur.praten'), () => praat(hier, p)) : { t: null };
}
function buiten() {
  if (!regels.deuren || !deur) return null;
  const d = deur;
  if (Math.hypot(pl.x - d.x, pl.z - d.z) > 3) return null; // net ergens anders neergezet: de deur wordt zo opnieuw gezocht
  if (bel?.d === d && bel.stand === 'wacht') return { t: 'ding', o: { go() {} }, txt: tekst2('deur.wachten') };
  if ((bel?.d === d && bel.stand === 'open') || mag === d.gebouw)
    return doe(tekst2('deur.binnen'), () => naarBinnen(d));
  return doe(d.kant === 'voor' ? tekst2('deur.aanbellen') : tekst2('deur.aankloppen'), () => belAan(d));
}
function stap(dt) {
  if (inside.on) {
    if (hier && inside.huis) stapBewoners(hier, dt, pl);
    return;
  }
  hier = null;
  if ((zoekT -= dt) < 0) {
    zoekT = 0.15;
    deur = null;
    if (regels.deuren && pl.mode === 'walk' && !pl.swim && !pl.fly) {
      const d = deurBij(pl.x, pl.z, pl.y);
      if (d && kanIn(d)) deur = d;
    }
    if (mag && !(deur?.gebouw === mag) && !dichtbij()) mag = null;
  }
  bouwVerder(3);
  const w = bel && werk?.w && werk.gebouw === bel.d.gebouw ? werk.w : null;
  if (w !== vast) zetKlaar((vast = w));
  if (!bel) return;
  bel.t += dt;
  const ver = Math.hypot(pl.x - bel.d.x, pl.z - bel.d.z);
  if (bel.stand === 'wacht') {
    if (ver > 6 || !regels.deuren) {
      roep('daad', 'belletje', { x: bel.d.x, z: bel.d.z });
      bel = null;
    } else if (bel.t > bel.duur && !(werk && !werk.w && !werk.mis && bel.wie === 'thuis' && bel.t < 5)) {
      if (bel.wie === 'weg' || bel.wie === 'slaapt') {
        ui.toast(regel(bel.wie), 'deur' + bel.d.gebouw);
        bel = null;
      } else {
        bel.stand = 'open';
        bel.t = 0;
        sfx.door();
        if (bel.wie === 'leeg') ui.toast(regel('leeg'), 'deur' + bel.d.gebouw);
        else if (gasten.has(bel.d.gebouw)) ui.toast(tekst2('deur.zwaaitOpen'), 'deur' + bel.d.gebouw);
        else say({ x: bel.d.x + bel.d.nx * 0.2, y: bel.d.y, z: bel.d.z + bel.d.nz * 0.2 }, regel('open'), 4);
      }
    }
  } else if (bel.t > OPEN || ver > 9) bel = null;
}
/** blijft het huis open zolang je in de buurt bent, ook in de achtertuin */
function dichtbij() {
  const w = werk?.w;
  if (!w || w.d.gebouw !== mag) return false;
  return Math.hypot(pl.x - w.d.x, pl.z - w.d.z) < 45;
}
/** meldt de deuren aan bij de haken; een keer, bij het laden */
export function meldWoningen() {
  haak('ding', buiten);
  haak('binnen', binnen);
  haak('leven', stap);
}
/** voor de proefopstelling: meteen naar binnen bij deur d, en welke woning er nu staat */
export const proefBinnen = d => naarBinnen(d);
export const proefStand = () => hier;
export const proefWerk = () => ({
  gebouw: werk?.gebouw,
  klaar: !!werk?.w,
  mis: !!werk?.mis,
  bel: bel?.stand,
  wie: bel?.wie,
});
