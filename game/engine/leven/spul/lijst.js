// Losse voorwerpen: de soorten die de spellen aanmelden, en de lijst van wat er nu in de stad ligt.
import { G, Hash, ground } from '../../kern/core.js';
import { GEWOON, steun } from './natuurkunde.js';

/** soort -> eigenschappen; de spellen vullen dit met `soort` */
export const SOORTEN = new Map();
/** Een soort voorwerp aanmelden, vóór buildSpul. Zie docs/ENGINE.md bij Losse voorwerpen voor wat erin kan */
export function soort(id, o) {
  const s = { ...GEWOON, naam: id, klank: 'doos', trap: 7, op: 0.3, gooi: 9, dragen: true, ...o, id };
  if (s.vorm === 'bol') s.maat = [s.maat[0], s.maat[0], s.maat[0]];
  SOORTEN.set(id, s);
  return s;
}

/** alles wat er ligt, in een raster van 8 m */
export const raster = new Hash(8);
/** wat nu beweegt */
export const wakker = [];
/** wat niet meer op zijn eigen plek ligt: gaat vanzelf terug als er niemand in de buurt is */
export const zwerf = new Set();
/** verandert er iets aan wat er ligt, dan gaat dit omhoog en kijkt het tekenen opnieuw */
export const stand = { nr: 0, aan: true };

/** zet een voorwerp neer; tegel = wie het weer opruimt. h is de draaiing om de as */
export function zetNeer(id, x, z, h = 0, { y, kleur = null, tegel = null, eenmalig = false } = {}) {
  const s = SOORTEN.get(id);
  if (!s) return null;
  y ??= ground(x, z).h;
  const o = {
    s,
    x,
    y: y + s.maat[1],
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    q: [0, Math.sin(h / 2), 0, Math.cos(h / 2)],
    w: [0, 0, 0],
    t: 0,
    stil: 0,
    slaapt: true,
    nat: false,
    weg: 0,
    rust: 0,
    gereed: 0,
    kleur: kleur || s.kleuren?.[Math.abs((x * 7 + z * 3) | 0) % s.kleuren.length] || null,
    thuis: [x, y + s.maat[1], z, h],
    tegel,
    eenmalig,
  };
  raster.add(o);
  tegel?.spul?.push(o);
  stand.nr++;
  return o;
}
/** maakt een voorwerp wakker, zodat de natuurkunde ermee verder gaat */
export function wek(o) {
  zwerf.add(o);
  if (!o.slaapt) return;
  o.slaapt = false;
  o.t = o.stil = 0;
  if (o.inLijst) return;
  o.inLijst = true;
  wakker.push(o);
}
/** uit beeld en uit het spel, tot het later op zijn eigen plek terugkomt */
export function verdwijn(o) {
  o.weg = 1;
  o.rust = G.time;
  o.slaapt = true;
  o.vlucht = null;
  o.vx = o.vy = o.vz = 0;
  zwerf.add(o);
  stand.nr++;
}
/** terug op zijn eigen plek */
export function naarHuis(o) {
  const [x, y, z, h] = o.thuis;
  Object.assign(o, { x, y, z, vx: 0, vy: 0, vz: 0, t: 0, stil: 0, weg: 0, slaapt: true, nat: false, vlucht: null });
  o.gezonken = o.om = false;
  o.q = [0, Math.sin(h / 2), 0, Math.cos(h / 2)];
  o.w.fill(0);
  raster.move(o);
  zwerf.delete(o);
  stand.nr++;
}
/** voorgoed weg */
export function gooiWeg(o) {
  o.weg = 2;
  o.slaapt = true;
  raster.del(o);
  zwerf.delete(o);
  stand.nr++;
}
/** recht overeind zetten, met de voorkant dezelfde kant op */
export function rechtop(o) {
  const h = o.thuis[3],
    voet = o.y - steun(o);
  o.q = [0, Math.sin(h / 2), 0, Math.cos(h / 2)];
  o.w.fill(0);
  o.y = voet + o.s.maat[1];
  o.om = false;
  stand.nr++;
}
