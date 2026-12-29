// Losse voorwerpen in de stad: voordeur en de stap per beeld. Wat er ligt en waar bepalen de spellen (soort en plaatsPerTegel).
import { G, CLS, ground, cls, clamp, TG, taak, weesTaak } from '../../kern/core.js';
import { haak, roep } from '../../kern/haken.js';
import { regels } from '../../kern/spelregels.js';
import { raakVast } from '../../speler/vast.js';
import { opTegel, afTegel } from '../../wereld/world.js';
import { splash } from '../../effect/fx.js';
import { raster, wakker, zwerf, stand, verdwijn, naarHuis, gooiWeg } from './lijst.js';
import { beweeg, staatRecht } from './natuurkunde.js';
import { voeten, wielen, verkeer, onderling, kapot } from './raken.js';
import { maakLos, langsVast, spelerTegenVast } from './vastspul.js';
import { hand, stapHand, laatVallen, meldHanden, volgVinger, inHand } from './hand.js';
import { bouwPoelen, teken } from './tekenen.js';
import { klink, plons } from './klank.js';
export { soort, zetNeer, wakker, raster, wek, verdwijn, SOORTEN } from './lijst.js';
export { schop } from './raken.js';
export { omhoog, straal } from './natuurkunde.js';
export { trap, hand, handDing, pakDing, geefInHand } from './hand.js';

const plaatsers = [];
/** f(tegel) is een generator die met zetNeer de voorwerpen van één tegel neerzet; af en toe `yield`, dan hapert het spel niet */
export const plaatsPerTegel = f => plaatsers.push(f);
function* richtIn(t) {
  for (const f of plaatsers) yield* f(t);
}
function ruimTegel(t) {
  if (t.spulTaak) weesTaak(t.spulTaak);
  for (const o of t.spul || []) if (o !== hand.o) gooiWeg(o);
  t.spul = null;
  if (hand.o?.tegel === t) hand.o.eenmalig = true; // wat je in je handen hebt, houd je
}
const vulTegel = t => {
  t.spul = [];
  taak(richtIn(t), (t.spulTaak = { ox: t.ox, oz: t.oz }), { x: t.ix * 250 + 125, z: -(t.iy * 250 + 125), niveau: 2 });
};

const WERELD = {
  grond: ground,
  water: g => !g.deck && g.c === CLS.water,
  muur: raakVast,
  zw: 1,
};
/** tijdens het laden, nadat de spellen hun soorten hebben aangemeld */
export function buildSpul(scene) {
  bouwPoelen(scene);
  meldHanden();
  volgVinger();
  for (const t of TG.values()) vulTegel(t);
  opTegel.push(vulTegel);
  afTegel.push(ruimTegel);
  haak('stap', stap);
  haak('figuren', () => {
    const c = G.eye;
    teken(c.x, c.z, stand.aan ? inHand(G.pl, G.R.cam) : null);
  });
}

/** een voorwerp dat net stil ligt: hoe ver kwam het, en waar ligt het nu? */
function neer(o) {
  const v = o.vlucht;
  o.rust = G.time;
  o.vlucht = null;
  const staat = staatRecht(o);
  if (o.s.vorm !== 'bol' && !staat && !o.om) roep('spul', o.s.id, 'om', o, v?.hoe);
  o.om = !staat;
  if (v) roep('spul', o.s.id, 'ligt', o, Math.hypot(o.x - v.x, o.z - v.z), v.hoe);
}
function vlieg(o, dt, pl) {
  o.px = o.x;
  o.py = o.y;
  o.pz = o.z;
  const u = beweeg(o, dt, WERELD);
  if (u.plons) {
    splash(o.x, o.y - o.s.maat[1] * 0.5, o.z, Math.round(clamp(u.plons * (1 + o.s.maat[0] * 8), 3, 26)));
    plons(o, u.plons);
    roep('spul', o.s.id, 'water', o, u.plons);
  }
  const k = Math.max(u.klap, u.muur, langsVast(o));
  if (k > 0.9 && !(o.klapT > G.time)) {
    o.klapT = G.time + 0.09;
    klink(o, k / 11);
  }
  if (k && kapot(o, k)) return;
  if (o.gezonken) return verdwijn(o);
  if (o.gc === CLS.building && u.klap && cls(pl.x, pl.z) !== CLS.building) {
    // over de gevel heen gegooid: dat ligt op het dak
    roep('spul', o.s.id, 'dak', o);
    return verdwijn(o);
  }
  raster.move(o);
  if (o.slaapt) neer(o);
}
let tel = 0;
/** wat ver weg ligt gaat terug naar zijn eigen plek, als de speler het niet kan zien */
function ruimOp(pl) {
  for (const o of zwerf) {
    if (o.vast) continue;
    const d = Math.hypot(o.x - pl.x, o.z - pl.z),
      huis = Math.hypot(o.thuis[0] - pl.x, o.thuis[2] - pl.z),
      lang = o.slaapt && G.time - o.rust > (o.weg ? 45 : 60);
    if (o.eenmalig) {
      if (d > 90 || (o.weg && lang)) gooiWeg(o);
    } else if ((d > 60 || o.weg) && huis > 60 && (lang || d > 160)) naarHuis(o);
  }
}
function stap(dt, pl) {
  if (stand.aan !== regels.spul) {
    stand.aan = regels.spul;
    if (!stand.aan) laatVallen();
    stand.nr++;
  }
  if (!stand.aan || pl.reis) return;
  stapHand(dt, pl);
  maakLos(pl);
  if (['walk', 'bike', 'car'].includes(pl.mode) && !pl.lift) spelerTegenVast(pl);
  if (pl.mode === 'walk' && !pl.lift && !pl.swim && pl.air < 0.4) voeten(pl, dt);
  else wielen(pl);
  if (wakker.length || tel % 3 === 0) verkeer(zwerf);
  onderling();
  WERELD.zw = G.grav || 1;
  for (let i = wakker.length - 1; i >= 0; i--) {
    const o = wakker[i];
    if (!o.slaapt && !o.weg && !o.vast) {
      if (Math.hypot(o.x - pl.x, o.z - pl.z) > 110) {
        o.slaapt = true;
        o.rust = G.time;
        o.vlucht = null;
      } else vlieg(o, dt, pl);
    }
    if (o.slaapt || o.weg || o.vast) {
      wakker[i] = wakker[wakker.length - 1];
      wakker.pop();
      o.inLijst = false;
    }
  }
  if (++tel % 30 === 0) ruimOp(pl);
}
