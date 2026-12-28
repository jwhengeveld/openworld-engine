// Ambulance: de patiënt ophalen en snel maar voorzichtig naar het ziekenhuis brengen.
// Ambulance: de patiënt ophalen en snel maar voorzichtig naar het ziekenhuis brengen. Een dienst is vijf meldingen.
import { STAD } from '../../engine/kern/stad.js';
import * as T from 'three';
import { G, ground, tegelOp, collide } from '../../engine/kern/core.js';
import { cars, makeCar, outfit } from '../../engine/leven/actors.js';
import { nearest, navigate, CARS, streetAt, startWeg } from '../../engine/wereld/net.js';
import { pl, enterCar, applyHandlingPreset } from '../../engine/speler/player.js';
import { addMoney } from '../../engine/kern/voortgang.js'; import { goTo, setWay } from '../game.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { speel } from '../../engine/geluid/klank.js';
import { sparks } from '../../engine/effect/fx.js';
import { toonUitslag, sluitUitslag } from '../uitslag.js';

/** wat er aan de hand kan zijn. spoed: minder tijd en de toestand zakt sneller; teer: schokken tellen zwaarder */
const MELDINGEN = [
  { title: 'Fietsongeval', tekst: 'Een fietser is gevallen', fig: 'ma02' },
  { title: 'Valpartij', tekst: 'Iemand is van een trapje gevallen', fig: 'fa14' },
  { title: 'Sportblessure', tekst: 'Een voetballer heeft zijn enkel bezeerd', fig: 'ma13' },
  { title: 'Iemand is flauwgevallen', tekst: 'Een meneer is flauwgevallen', fig: 'ma12', spoed: 1 },
  { title: 'De baby komt eraan', tekst: 'Een mevrouw gaat bevallen. Rijd extra zacht', fig: 'fa06', spoed: 1, teer: 1 },
  { title: 'Wespensteek', tekst: 'Een mevrouw is gestoken en krijgt het benauwd', fig: 'fa04', spoed: 1 },
  { title: 'Zere pols', tekst: 'Een skater is op zijn pols gevallen', fig: 'ma17' },
  { title: 'Duizelig', tekst: 'Een oudere mevrouw is duizelig geworden', fig: 'fa09' },
  { title: 'Uitgegleden', tekst: 'Iemand is uitgegleden over een bananenschil', fig: 'ma02' },
  { title: 'Verkeersongeval', tekst: 'Een automobilist heeft last van zijn nek. Geen schokken', fig: 'ma13', teer: 1 },
];
export const DIENST = 5;
/** meters over de weg, niet hemelsbreed */ const lengte = R => { let l = 0; for (let j = 1; j < R.length; j++) l += Math.hypot(R[j][0] - R[j - 1][0], R[j][1] - R[j - 1][1]); return l; };
const rijAfstand = (x, z) => { const h = Math.hypot(x - pl.x, z - pl.z), R = navigate(pl.x, pl.z, x, z, CARS); return R ? Math.min(lengte(R), h * 2 + 150) : h * 1.5; }; // een omweg door eenrichtingswegen telt niet helemaal mee
let straten = [];
/** een plek aan een gewone straat (geen steegje, brug of tunnel): de eerste melding dichtbij, daarna steeds verder weg en niet twee keer dezelfde straat */
function meldPlek(nr) {
  const r0 = 260 + Math.min(6, nr) * 130; let b = null;
  for (let i = 0; i < 80; i++) { const a = Math.random() * 6.283, r = r0 * (.8 + Math.random() * .5), q = nearest(pl.x + Math.cos(a) * r, pl.z + Math.sin(a) * r, k => k > 1 && k < 6, 90); if (!q) continue; const d = Math.hypot(q.x - pl.x, q.z - pl.z), st = streetAt(q.x, q.z); if (d < 170 || !st || straten.includes(st) || Math.abs(ground(q.x, q.z, 2.5).h - q.y) > .8 || q.y > 2.5) continue; const R = navigate(pl.x, pl.z, q.x, q.z, CARS); if (R && lengte(R) < d * 1.9 && lengte(R) < r0 * 2.2) { straten = [st, ...straten].slice(0, 6); return q; } if (R) b ||= q; }
  return b || nearest(pl.x, pl.z, CARS, 400) || { x: pl.x + 60, z: pl.z, h: 0 };
}

let scene = null;
const mens = (fig, x, z, h, act, o) => ({ ...outfit(), fig, x, z, y: ground(x, z, 2.5).h, h, ph: 0, v: 0, s: 1, sc: 1, act, ...o });
/** de spoedingang uit stad.json: x, z = waar de wagen stopt; dx, dz = de deur (anders een paar meter ernaast). Bij het begin van het spel schuift de stopplek op de rijbaan (opDeWeg) */ const ZH = STAD.ziekenhuis || { x: 0, z: 0 }, SEH = { x: ZH.x, z: ZH.z, dx: ZH.dx ?? ZH.x + 8, dz: ZH.dz ?? ZH.z + 8, naam: ZH.naam || 'het ziekenhuis', adres: ZH.adres || 'Ziekenhuis' };
export const ambuState = {
  active: false,
  phase: 'ophalen', // 'ophalen' | 'ziekenhuis' | 'wacht' | 'uitslag'
  title: '',
  street: '',
  saved: 0,
  timeLeft: 90,
  stability: 100,
  dist: 0, bezig: 0, stap: 0,
  tx: 0, ty: 0, tz: 0,
  waitT: 0,
  ritten: [], melding: MELDINGEN[0], au: '', auT: 0, verdiend: 0,
};

let ambuCar = null, ambuBeacon = null, ambuZone = null, brancard = null, bord = null, ambuIdx = 0, rij = [];

/** de patiënt ligt naast de weg, een omstander zwaait je binnen, twee verpleegkundigen komen met de brancard */ let patient = null, omstander = null, zusters = [], bed = null;
/** alle materialen en vormen maak je één keer, bij het laden: een zwevend plusje boven het doel, de ring, de brancard en het bord bij de spoedingang */
function bouwDingen() {
  if (ambuBeacon || !scene) return;
  const mat = (color, o) => new T.MeshStandardMaterial({ color, roughness: .7, ...o }), blok = (g, m, w, h, d, x, y, z) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b; };
  ambuBeacon = new T.Group(); const groen = new T.MeshBasicMaterial({ color: 0x1fa85a }); blok(ambuBeacon, groen, 1.5, .48, .3, 0, 5.4, 0); blok(ambuBeacon, groen, .48, 1.5, .3, 0, 5.4, 0);
  ambuZone = new T.Mesh(new T.RingGeometry(4.3, 4.7, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x22ee77, side: T.DoubleSide, transparent: true, opacity: .6, depthWrite: false }));
  brancard = new T.Group(); const staal = mat(0x8d949c, { metalness: .6, roughness: .4 }), wit = mat(0xe9ecef), geel = mat(0xe0a100), zwart = mat(0x17181a);
  blok(brancard, geel, 2, .1, .66, 0, .66, 0); blok(brancard, wit, 1.9, .1, .58, 0, .75, 0); blok(brancard, wit, .34, .1, .44, -.76, .83, 0);
  for (const x of [-.72, .72]) for (const z of [-.26, .26]) { blok(brancard, staal, .05, .54, .05, x, .36, z); blok(brancard, zwart, .18, .18, .08, x, .09, z); }
  for (const z of [-.26, .26]) blok(brancard, staal, 1.5, .04, .04, 0, .26, z);
  // het bord bij de spoedingang: blauw met een H, en een vak op de grond
  const c = document.createElement('canvas'); c.width = 512; c.height = 320; const g = c.getContext('2d'); g.fillStyle = '#0b4ea2'; g.fillRect(0, 0, 512, 320); g.strokeStyle = '#fff'; g.lineWidth = 12; g.strokeRect(14, 14, 484, 292); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 150px sans-serif'; g.fillText('H', 256, 112); g.font = 'bold 50px sans-serif'; g.fillText('Spoedeisende hulp', 256, 244);
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  bord = new T.Group(); const paal = new T.Group(), bm = new T.MeshBasicMaterial({ map: tex }), plaat = new T.PlaneGeometry(3.2, 2); for (const z of [-1.25, 1.25]) blok(paal, staal, .12, 3.4, .12, 0, 1.7, z);
  for (const k of [-1, 1]) { const m = new T.Mesh(plaat, bm); m.rotation.y = k * Math.PI / 2; m.position.set(k * .08, 3.9, 0); paal.add(m); }
  const verf = new T.MeshBasicMaterial({ color: 0xd8dde2, transparent: true, opacity: .85, depthWrite: false }), vak = new T.Group(); for (const [w, d, x, z] of [[7.4, .18, 0, -1.9], [7.4, .18, 0, 1.9], [.18, 3.98, -3.7, 0], [.18, 3.98, 3.7, 0]]) { const m = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), verf); m.position.set(x, 0, z); vak.add(m); }
  bord.add(paal, vak); bord.userData = { paal, vak };
  for (const o of [ambuBeacon, ambuZone, brancard, bord]) { o.visible = false; scene.add(o); }
}
/** het vak ligt midden op de rijbaan voor de ingang, in de lengte van de weg: daar kun je met de ambulance komen (op het voorplein stond er een lantaarnpaal in) */
function opDeWeg() { const q = nearest(SEH.x, SEH.z, CARS, 20); if (!q) return; const c = Math.cos(q.h), s = -Math.sin(q.h), v = SEH.h === undefined ? Math.sign((SEH.dx - q.x) * c + (SEH.dz - q.z) * s) * 2.5 : 0; SEH.x = q.x + c * v; SEH.z = q.z + s * v; SEH.h = q.h; }
function zetBord() { const h = SEH.h ?? Math.atan2(-(SEH.dz - SEH.z), SEH.dx - SEH.x), y = ground(SEH.x, SEH.z, 2.5).h, { paal, vak } = bord.userData, kant = Math.sign((SEH.dx - SEH.x) * Math.sin(h) + (SEH.dz - SEH.z) * Math.cos(h)) || 1, px = SEH.x + Math.sin(h) * 3.9 * kant, pz = SEH.z + Math.cos(h) * 3.9 * kant; /* het bord naast de weg, aan de kant van de deur */ vak.position.set(SEH.x, y + .15, SEH.z); vak.rotation.y = h; paal.position.set(px, ground(px, pz, 2.5).h, pz); paal.rotation.y = h; bord.visible = true; }
/** vrije plek naast de weg: niet in een muur, niet in het water, en het liefst op de stoep */
function naastWeg(q) { const h = q.h || 0; for (const off of [4.2, -4.2, 3.2, -3.2, 2.2]) { const x = q.x + Math.sin(h) * off, z = q.z + Math.cos(h) * off, p = { x, z }, g = ground(x, z, 2.5); if (!collide(p, .9, g.h, 1.2, {}) && Math.abs(g.h - ground(q.x, q.z, 2.5).h) < .6) return { x, z, h }; } return { x: q.x - Math.cos(h) * 2.6, z: q.z + Math.sin(h) * 2.6, h }; }
function zetPatient() { const q = nearest(ambuState.tx, ambuState.tz, CARS, 40) || { x: ambuState.tx, z: ambuState.tz, h: 0 }, p = naastWeg(q), h = p.h;
  patient = mens(ambuState.melding.fig, p.x, p.z, h, null, { lig: 1 }); omstander = mens(['fa10', 'ma12', 'fa15', 'ma17'].filter(f => f !== ambuState.melding.fig)[ambuIdx % 3], p.x + Math.cos(h) * 1.9, p.z - Math.sin(h) * 1.9, h + Math.PI, 'zwaai'); zusters = []; bed = null; }
function tekenAmbu(human, zetMens) {
  if (patient) { const p = patient, op = p.op && bed, h = op ? bed.h : p.h, x = op ? bed.x : p.x, z = op ? bed.z : p.z; if (!p.weg) zetMens(p, x + Math.cos(h) * .82, op ? bed.y + .93 : p.y + .16, z - Math.sin(h) * .82, h, 0, 0, 1, { pitch: Math.PI / 2 }); }
  if (omstander) human(omstander, omstander.x, omstander.y, omstander.z, omstander.h, omstander.ph, 0, 0);
  for (const h of zusters) human(h, h.x, h.y, h.z, h.h, h.ph, 0, h.v); }
/** verpleegkundige loopt naar een punt; geeft de afstand */ function loopNaar(h, x, z, dt, v = 2.1) { const dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz); if (d < .12) { h.v = 0; return 0; } h.v = v; h.h = Math.atan2(-dz, dx); const s = Math.min(d, v * dt); h.x += dx / d * s; h.z += dz / d * s; h.y = ground(h.x, h.z, h.y + 1).h; h.ph += s * 2.1; return d; }
/** loopt de rechte lijn van a naar b door de ambulance? */ function door(w, ax, az, bx, bz) { const c = Math.cos(w.h), s = Math.sin(w.h); for (let t = .05; t < 1; t += .05) { const dx = ax + (bx - ax) * t - w.x, dz = az + (bz - az) * t - w.z; if (Math.abs(dx * c - dz * s) < 3.3 && Math.abs(dx * s + dz * c) < 1.45) return true; } return false; }
/** het volgende punt op weg naar het doel: zo nodig om een hoek van de wagen heen */ function omweg(w, van, x, z) { if (!door(w, van.x, van.z, x, z)) return { x, z }; const c = Math.cos(w.h), s = Math.sin(w.h); let b = null, bd = 1e9; for (const u of [-4, 4]) for (const v of [-2.1, 2.1]) { const px = w.x + c * u + s * v, pz = w.z - s * u + c * v, d0 = Math.hypot(px - van.x, pz - van.z); if (d0 < .5 || door(w, van.x, van.z, px, pz)) continue; const d = d0 + Math.hypot(x - px, z - pz) + (door(w, px, pz, x, z) ? 4 : 0); if (d < bd) { bd = d; b = { x: px, z: pz }; } } return b || { x, z }; }
/** duw of trek de brancard naar een punt; de twee lopen aan het hoofd- en voeteneind mee. Geeft de afstand */
function rol(w, x, z, dt) { const d = Math.hypot(x - bed.x, z - bed.z); if (d > .15) { const p = omweg(w, bed, x, z), h = Math.atan2(-(p.z - bed.z), p.x - bed.x), s = Math.min(Math.hypot(p.x - bed.x, p.z - bed.z), 2.5 * dt); bed.h += Math.atan2(Math.sin(h - bed.h), Math.cos(h - bed.h)) * Math.min(1, dt * 7); bed.x += Math.cos(h) * s; bed.z -= Math.sin(h) * s; bed.y = ground(bed.x, bed.z, bed.y + 1).h; }
  zusters.forEach((q, i) => { const e = i ? -1.35 : 1.35, nx = bed.x + Math.cos(bed.h) * e, nz = bed.z - Math.sin(bed.h) * e, v = d > .15 ? 2.5 : 0; q.ph += Math.hypot(nx - q.x, nz - q.z) * 2.1; q.x = nx; q.z = nz; q.y = ground(nx, nz, q.y + 1).h; q.h = bed.h; q.v = v; q.act = null; }); return d; }

/** zet het doel: ring, plusje, kaartpunt en route */
function zetDoel(x, z) { ambuState.tx = x; ambuState.tz = z; ambuState.ty = ground(x, z, 2.5).h; ambuState.dist = Math.round(Math.hypot(x - pl.x, z - pl.z)); ambuBeacon.visible = ambuZone.visible = true; ambuBeacon.position.set(x, ambuState.ty, z); ambuZone.position.set(x, ambuState.ty + .16, z); try { goTo(x, z, 1); } catch {} }
const geenDoel = () => { if (ambuBeacon) ambuBeacon.visible = ambuZone.visible = false; try { setWay(null); } catch {} };
/** hoe verder in de dienst, hoe krapper de tijd */ const tijdVoor = (afstand, spoed) => Math.round((35 + afstand / (8.5 + Math.min(8, ambuIdx) * .55)) * (spoed ? .88 : 1));

function dispatchAmbu() {
  bouwDingen();
  if (!rij.length) { rij = [...MELDINGEN].sort(() => Math.random() - .5).filter(m => m !== ambuState.melding); if (!ambuIdx) rij.sort((a, b) => (a.spoed || 0) - (b.spoed || 0)); }
  const q = meldPlek(ambuIdx), m = ambuState.melding = rij.shift(); ambuIdx++;
  ambuState.phase = 'ophalen';
  ambuState.title = m.title;
  ambuState.street = streetAt(q.x, q.z) || STAD.naam;
  ambuState.stability = 100; ambuState.bezig = 0; ambuState.auT = 0; patient = omstander = bed = null; zusters = [];
  brancard.visible = false; zetDoel(q.x, q.z);
  ambuState.timeLeft = tijdVoor(rijAfstand(q.x, q.z), m.spoed);
  sfx.alarm?.();
  ui.toast(`Melding in de ${ambuState.street}: ${m.tekst.charAt(0).toLowerCase() + m.tekst.slice(1)}`, 'ambu');
}
/** een nieuwe dienst van vijf meldingen */ export function nieuweDienst() { sluitUitslag(); ambuState.ritten = []; ambuState.verdiend = 0; dispatchAmbu(); }
/** deze melding aan een collega geven en een andere krijgen (telt niet mee) */ export function andereMelding() { if (ambuState.active && ambuState.phase === 'ophalen' && !ambuState.bezig) dispatchAmbu(); }

export function startAmbulance() {
  stopAmbulance();
  ambuState.active = true;
  ambuState.saved = 0; ambuIdx = 0; rij = []; straten = [];
  opDeWeg();
  const q = startWeg();
  ambuCar = makeCar({
    type: 'sprinter', bel: 8, kit: 'balk', col: [.86, .58, .01], nood: 1,
    x: q.x, z: q.z, y: ground(q.x, q.z, 2.5).h, h: q.h, state: 'park', gestolen: true,
  });
  cars.add(ambuCar);
  enterCar(ambuCar);
  pl.fp = false;
  applyHandlingPreset('standaard');
  nieuweDienst();
}

export function stopAmbulance() {
  if (ambuState.active) { sluitUitslag(); geenDoel(); }
  ambuState.active = false; patient = omstander = bed = null; zusters = []; ambuState.bezig = 0;
  for (const o of [ambuBeacon, ambuZone, brancard, bord]) if (o) o.visible = false;
  if (ambuCar) {
    if (pl.car === ambuCar) { ambuCar.driven = false; pl.car = null; pl.mode = 'walk'; pl.show = true; }
    cars.del(ambuCar); ambuCar = null;
  }
}

const wagen = () => pl.car === ambuCar || !ambuCar ? pl : ambuCar;
const onderweg = () => ambuState.active && (ambuState.phase === 'ophalen' || ambuState.phase === 'ziekenhuis');
export function ambulancePrompt() {
  if (!onderweg()) return null;
  const op = ambuState.phase === 'ophalen', w = wagen();
  if (ambuState.bezig) return { t: 'wacht', txt: 'Even blijven staan' };
  if (ambuState.dist < 13 && Math.abs(w.v || 0) < 4) return { t: 'ambu', txt: op ? 'Patiënt ophalen' : 'Patiënt afgeven' };
  return ambuState.dist < 30 ? { t: 'wacht', txt: op ? 'Stop naast de patiënt' : 'Stop in het vak bij de spoedingang' } : null;
}

/** E vlak bij het doel: meteen stilstaan en helpen (stilstaan alleen is ook genoeg) */
export function ambulanceActionE() {
  if (!onderweg()) return false;
  if (ambuState.bezig) return true;
  const w = wagen();
  if (ambuState.dist >= 13 || Math.abs(w.v || 0) >= 4 || ambuState.phase === 'ophalen' && !patient) return false;
  w.v = 0; if (w === pl) pl.vx = pl.vz = 0; helpen(w); return true;
}
function helpen(w) {
  const op = ambuState.phase === 'ophalen', c = Math.cos(w.h), s = Math.sin(w.h);
  ambuState.bezig = .01; ambuState.stap = op ? 0 : 2; ambuState.kniel = 2.2;
  bed = { x: w.x - c * 4.4, z: w.z + s * 4.4, y: w.y || ground(w.x, w.z, 2.5).h, h: w.h };
  zusters = [0, 1].map(i => mens(i ? 'farts' : 'fa15', bed.x, bed.z, w.h, null, { t1: [.75, .62, .02, .95], t2: [.02, .05, .16, .95] }));
  if (!op) { patient = mens(ambuState.melding.fig, bed.x, bed.z, w.h, null, { lig: 1 }); patient.op = 1; }
  rol(w, bed.x, bed.z, 0); brancard.visible = true;
  if (omstander) omstander.act = 'praat';
  speel('deuropen', .8);
  ui.toast(op ? 'De verpleegkundigen halen de brancard' : 'De patiënt gaat naar binnen', 'ambuhelp');
}

/** inladen: naar de patiënt, knielen, op de brancard, terug. Uitladen: van de wagen naar de deur */
function verzorg(dt, w) {
  // rijd je weg, dan begint het opnieuw
  if (Math.abs(w.v || 0) > 2.5) { ambuState.bezig = 0; zusters = []; bed = null; brancard.visible = false; if (ambuState.phase === 'ziekenhuis') patient = null; else if (patient) { patient.op = patient.weg = 0; } return; }
  ambuState.bezig += dt; const c = Math.cos(w.h), s = Math.sin(w.h), laat = ambuState.bezig > 18;
  if (ambuState.stap === 0) { // naast de patiënt gaan staan, aan de kant van de wagen
    const zij = Math.sin(patient.h) * (w.x - patient.x) + Math.cos(patient.h) * (w.z - patient.z) > 0 ? 1.05 : -1.05;
    if (rol(w, patient.x + Math.sin(patient.h) * zij, patient.z + Math.cos(patient.h) * zij, dt) <= .15 || laat) { ambuState.stap = 1; zusters.forEach((q, i) => { const e = i ? -.6 : .6; q.x = patient.x + Math.cos(patient.h) * e - Math.sin(patient.h) * zij * .55; q.z = patient.z - Math.sin(patient.h) * e - Math.cos(patient.h) * zij * .55; q.y = ground(q.x, q.z, q.y + 1).h; q.h = Math.atan2(q.z - patient.z, patient.x - q.x); q.v = 0; q.act = 'hurk'; }); }
  } else if (ambuState.stap === 1) { ambuState.kniel -= dt; if (ambuState.kniel <= 0) { ambuState.stap = 2; patient.op = 1; speel('klik', .6); } }
  else {
    const op = ambuState.phase === 'ophalen', d = rol(w, op ? w.x - c * 4.4 : SEH.dx, op ? w.z + s * 4.4 : SEH.dz, dt);
    if (d <= .15 || laat) { ambuState.bezig = 0; zusters = []; bed = null; patient = null; brancard.visible = false; speel('deurdicht', .9); if (omstander) omstander.act = 'zwaai'; volgende(); }
  }
  if (bed) { brancard.position.set(bed.x, bed.y, bed.z); brancard.rotation.y = bed.h; }
}

/** deze melding is voorbij: noteren, en na de vijfde de uitslag */
function noteer(sterren, geld) { ambuState.ritten.push({ naam: ambuState.title, sterren, geld, pct: Math.round(ambuState.stability) }); ambuState.verdiend += geld; ambuState.phase = 'wacht'; ambuState.waitT = 4.5; geenDoel(); }
function toonDienst() {
  const R = ambuState.ritten, n = R.filter(r => r.sterren).length, ster = R.reduce((a, r) => a + r.sterren, 0);
  ambuState.phase = 'uitslag'; if (pl.car === ambuCar) pl.v = pl.vx = pl.vz = 0; speel(n ? 'gewonnen' : 'klaar', .9);
  toonUitslag({ kop: ster >= 12 ? 'Topdienst' : ster >= 8 ? 'Goed gereden' : 'Dienst klaar', baan: 'Je dienst op de ambulance', rijen: R.map(r => ({ naam: r.naam, tijd: r.sterren ? `${'★'.repeat(r.sterren)}${'☆'.repeat(3 - r.sterren)}  € ${r.geld}` : 'overgedragen' })), tekst: `${n} van de ${R.length} patiënten binnengebracht, ${ster} van de ${R.length * 3} sterren, € ${ambuState.verdiend} verdiend. Rustig remmen levert meer sterren op.`, knoppen: [['Volgende dienst', nieuweDienst], ['Stoppen', () => G.switchMode('vrij')]] });
}

function volgende() {
  if (ambuState.phase === 'ophalen') {
    ambuState.phase = 'ziekenhuis';
    ambuState.street = SEH.adres;
    zetDoel(SEH.x, SEH.z);
    ambuState.timeLeft = tijdVoor(rijAfstand(SEH.x, SEH.z), ambuState.melding.spoed);
    sfx.ok?.();
    ui.toast(`Aan boord. Rijd rustig naar ${SEH.naam}`, 'ambuhosp');
  } else if (ambuState.phase === 'ziekenhuis') {
    ambuState.saved++;
    const sterren = ambuState.stability >= 80 ? 3 : ambuState.stability >= 50 ? 2 : 1, geld = Math.round(140 + ambuState.stability * 1.2 + Math.min(80, ambuState.timeLeft));
    addMoney(geld);
    sfx.win?.();
    sparks(ambuState.tx, ambuState.ty + 1.2, ambuState.tz, 22);
    noteer(sterren, geld);
    ui.toast(`${'★'.repeat(sterren)} ${sterren === 3 ? 'Heel rustig gereden' : sterren === 2 ? 'Netjes binnengebracht' : 'Binnen, maar het was een wilde rit'}. € ${geld} erbij`, 'ambusave');
  }
}
/** de tijd is om of de patiënt houdt de rit niet vol: een collega neemt het over */
function overdragen(waarom) { patient = omstander = bed = null; zusters = []; ambuState.bezig = 0; brancard.visible = false; noteer(0, 0); speel('rust', .9); ui.toast(`${waarom} Een andere ambulance neemt het over, het komt goed met de patiënt`, 'ambufail'); }

/** een schok met de patiënt aan boord: direct zien en horen wat het kost */
function schok(punten, wat) {
  const m = ambuState.melding, p = punten * (m.teer ? 1.5 : 1) * (1 + Math.min(8, ambuIdx) * .05);
  if (ambuState.auT <= 0) { ambuState.som = 0; speel('fout', .7); }
  ambuState.som += p; ambuState.stability = Math.max(0, ambuState.stability - p); ambuState.au = wat; ambuState.auT = 1.8;
}
let vorigV = 0, vorigH = 0, remT = 0;
/** hard remmen (langer dan een tikje, boven de 40) en scherpe bochten op snelheid */
function voelRit(dt, w) {
  const v = w.v || 0, rem = dt > 0 ? (Math.abs(vorigV) - Math.abs(v)) / dt : 0, draai = dt > 0 ? Math.abs(Math.atan2(Math.sin(w.h - vorigH), Math.cos(w.h - vorigH))) / dt : 0; vorigV = v; vorigH = w.h;
  if (ambuState.phase !== 'ziekenhuis' || w !== pl || rem > 60) { remT = 0; return; }
  remT = rem > 6 && Math.abs(v) > 11 ? remT + dt : Math.max(0, remT - dt * 2);
  if (remT > .45) schok(dt * 12, 'Niet zo hard remmen');
  else if (Math.abs(v) > 13 && draai * Math.abs(v) > 13) schok(dt * 6, 'Rustig door de bocht');
}
{ const voor = G.onCrash; G.onCrash = v => { voor?.(v); if (ambuState.active && ambuState.phase === 'ziekenhuis' && !ambuState.bezig && pl.car === ambuCar && v > 2) schok(Math.min(22, 3 + v * .9), 'Botsing'); }; }

export function updateAmbulance(dt) {
  if (!ambuState.active) return;
  zetZichtbaar();
  if (ambuState.phase === 'uitslag') return;
  if (ambuState.phase === 'wacht') {
    ambuState.waitT -= dt;
    if (ambuState.waitT <= 0) { if (ambuState.ritten.length >= DIENST) toonDienst(); else dispatchAmbu(); }
    return;
  }
  // ook als je even uitstapt, telt waar de ambulance staat
  const w = wagen();
  const d = Math.hypot(ambuState.tx - w.x, ambuState.tz - w.z);
  ambuState.dist = Math.round(d);
  ambuBeacon.rotation.y += dt * 1.8;
  ambuState.auT = Math.max(0, ambuState.auT - dt);

  if (!patient && ambuState.phase === 'ophalen' && d < 150 && tegelOp(ambuState.tx, ambuState.tz)) zetPatient();
  if (ambuState.bezig) { vorigV = 0; verzorg(dt, w); return; }
  ambuState.timeLeft = Math.max(0, ambuState.timeLeft - dt);
  const zak = (ambuState.phase === 'ziekenhuis' ? .2 : .12) * (ambuState.melding.spoed ? 2 : 1);
  ambuState.stability = Math.max(0, ambuState.stability - dt * zak);
  voelRit(dt, w);
  if (ambuState.timeLeft <= 0) return overdragen('De tijd is om.');
  if (ambuState.stability <= 0) return overdragen('De rit was te wild.');
  if (d < 9.5 && Math.abs(w.v || 0) < .8 && (patient || ambuState.phase === 'ziekenhuis')) helpen(w);
}
/** het bord staat er zolang je ambulance speelt; pas neerzetten als de grond daar geladen is */
function zetZichtbaar() { if (bord && !bord.visible && Math.hypot(SEH.x - pl.x, SEH.z - pl.z) < 320 && tegelOp(SEH.x, SEH.z)) zetBord(); }

export function ambulanceMarkers() {
  if (!onderweg()) return [];
  return [{ x: ambuState.tx, z: ambuState.tz, r: 9.5, c: ambuState.phase === 'ziekenhuis' ? '#22c55e' : '#10b981', s: '#fff', tx: '+' }];
}

/* patiënt, omstander en verpleegkundigen tekenen mee met de rest van de mensen */ { const voor = G.tekenHulp; G.tekenHulp = (human, zetMens) => { voor?.(human, zetMens); if (ambuState.active) tekenAmbu(human, zetMens); }; }
export function buildAmbulance(sc) { scene = sc; bouwDingen(); }
