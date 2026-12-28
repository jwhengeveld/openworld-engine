// Vliegen boven de stad: drie toestellen, een baan van ringen op tijd, starten en landen.
// Het gevoel van de assen komt uit tailfin (MIT, © 2026 Felix Yang), de meekantelende camera en het vliegen naar een
// richtpunt uit slop-singapore (MIT, © 2026 Mr.doob) en OpenSkyFlight (MIT, © jeanjerome).
import { STAD } from '../../engine/kern/stad.js'; import * as T from 'three';
import { G, rand, ground, clamp, lerp, rayWalls } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { input } from '../../engine/kern/input.js';
import { sfx } from '../../engine/geluid/audio.js';
import { puff, sparks } from '../../engine/effect/fx.js';
import { addMoney } from '../../engine/kern/voortgang.js';
import { ui } from '../../engine/kern/melding.js';
import { toestel, beweeg } from './toestel.js'; import { cockpit } from './cockpit.js'; import { warmOp } from '../../engine/beeld/opwarmen.js';
import { Linten } from '../../engine/bouw/lint.js';
import { triggerExplosion } from '../actie/combat.js';

/** min/kruis/max/turbo in m/s; rol en neus: [grootste hoek, draaisnelheid, versnelling] in graden; bocht: hoeveel scherper dan echt */
export const PLANE_TYPES = {
  sport: { id: 'sport', naam: 'Sportvliegtuig', min: 20, kruis: 40, max: 56, turbo: 74, rol: [58, 100, 420], neus: [34, 48, 190], bocht: 2.1, ver: 11.5, hoog: 2.7, trek: .55 },
  jet: { id: 'jet', naam: 'Straaljager', min: 34, kruis: 70, max: 104, turbo: 168, rol: [74, 165, 760], neus: [52, 62, 260], bocht: 2.5, ver: 17.5, hoog: 3.9, trek: .8 },
  biplane: { id: 'biplane', naam: 'Dubbeldekker', min: 15, kruis: 30, max: 42, turbo: 54, rol: [54, 88, 340], neus: [32, 46, 180], bocht: 1.9, ver: 10.5, hoog: 2.6, trek: .5 },
  heli: { id: 'heli', naam: 'Helikopter', heli: true, min: 0, kruis: 28, max: 44, turbo: 62, rol: [28, 95, 360], neus: [24, 80, 290], bocht: 1.4, ver: 13.5, hoog: 3.4, trek: .3 },
};
const GR = Math.PI / 180, hoekV = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/** een stuuras: een tik geeft een kleine correctie, vasthouden de volle uitslag, loslaten brengt hem vanzelf terug */
class As {
  constructor() { this.hoek = this.snel = this.vast = this.kant = 0; }
  nul(h = 0) { this.hoek = h; this.snel = this.vast = this.kant = 0; }
  stap(dt, as, [groot, rate, acc], { doel = null, rust = 0, terug = .8 } = {}) {
    const R = rate * GR, A = acc * GR, M = groot * GR, n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (let i = 0; i < n; i++) {
      const k = Math.sign(as); if (k !== this.kant) this.vast = 0; this.kant = k; let d = doel ?? rust, mr = doel === null ? R * terug : R;
      if (as) { d = as * M; const t = Math.min(1, (this.vast + h / 2) / .32), gezag = .38 + .62 * t * t * (3 - 2 * t), herstel = clamp(-as * this.hoek / (8 * GR), 0, 1); mr = R * Math.max(gezag, herstel); this.vast += h; }
      const wil = clamp((clamp(d, -M, M) - this.hoek) * 3.6, -mr, mr), p = this.snel; this.snel += clamp((wil - p) * (1 - Math.exp(-h / .06)), -A * h, A * h); this.hoek += (p + this.snel) / 2 * h;
    }
    return this.hoek;
  }
}
const rol = new As(), neus = new As();
export const plane = { x: 20, y: 64, z: 120, h: Math.PI / 2, pitch: 0, roll: 0, speed: 38, gas: .55, vy: 0, grond: false, neer: 0 };
export const planeState = { active: false, type: 'sport', ringsHit: 0, ringsTotal: 12, smoke: true, alt: 64, speedKmh: 137, headingDeg: 0, tijd: 0, best: 0, klaar: 0, overtrek: false, laag: 0 };

/** de baan: van ring naar ring, in deze volgorde een ronde over de stad */
const RINGEN = STAD.ringen || [];
const START = STAD.vliegstart || [0, 90, 500];
let scene = null, grp = null, tuig = null, pijl = null, rook = null, damp = null, snap = true, toeren = 0, hulp = 0, stof = 0;
const rings = [], Q = new T.Quaternion(), Qs = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), W = new T.Vector3(), UP = new T.Vector3();
const muis = { aan: false, h: 0, p: 0 };
const record = () => { try { return +localStorage.getItem('ng-vlucht-' + planeState.type) || 0; } catch { return 0; } };

const haal = type => { const k = toestel(type, G.q?.tex === 'laag' || G.mobile ? 1024 : 2048); k.userData.meters ||= cockpit(type, k); return k; }; let warm = false;
/** alle drie de toestellen één keer klaarzetten bij het instappen, anders hapert het wisselen in de lucht */
function voorbereiden() { if (warm || !G.tekenNu) return; warm = true; const L = Object.keys(PLANE_TYPES).map(haal).filter(k => k !== tuig); grp.add(...L); try { warmOp(grp, G.tekenNu); } finally { grp.remove(...L); } }
export function buildPlane(sc) { scene = sc; G.planeStep = planeStep; G.planeCam = planeCam; }
function opbouwen() {
  if (grp) return; grp = new T.Group(); grp.visible = false; scene.add(grp);
  pijl = new T.Mesh(new T.ConeGeometry(.34, 1.25, 4).rotateZ(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffc917, fog: false })); pijl.visible = false; scene.add(pijl);
  const vorm = new T.TorusGeometry(10, .42, 10, 48), rand_ = new T.TorusGeometry(10.55, .16, 6, 48), wit = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .4 });
  RINGEN.forEach(([x, y, z], i) => { const a = i ? RINGEN[i - 1] : [START[0], START[1], START[2]], b = RINGEN[(i + 1) % RINGEN.length], m = new T.Group(), kl = new T.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff5a00, emissiveIntensity: 1, roughness: .35 }); m.add(new T.Mesh(vorm, kl), new T.Mesh(rand_, wit)); m.position.set(x, y, z); const p = Math.hypot(x - a[0], z - a[2]) || 1, q = Math.hypot(b[0] - x, b[2] - z) || 1; m.rotation.y = Math.atan2((x - a[0]) / p + (b[0] - x) / q, (z - a[2]) / p + (b[2] - z) / q); m.visible = false; scene.add(m); rings.push({ x, y, z, mesh: m, kl }); });
  rook = new Linten(scene, [[.75, .02, .03], [.95, .95, .95], [.02, .09, .5]], { n: 110, stap: .09, breedte: t => .32 + Math.sqrt(t) * 1.05, dekking: .8 }); damp = new Linten(scene, [[1, 1, 1], [1, 1, 1]], { n: 40, stap: .045, breedte: t => .06 + t * .3, dekking: .5, wind: [0, 0, 0] });
}
export function setPlaneType(type = 'sport') {
  if (!PLANE_TYPES[type]) type = 'sport'; opbouwen(); planeState.type = type; if (tuig) grp.remove(tuig); tuig = haal(type); grp.add(tuig); planeState.best = record(); snap = true;
  if (planeState.active) { const t = PLANE_TYPES[type]; plane.speed = clamp(plane.speed, t.min, t.max); if (planeState.ringsHit) opnieuw(); }
}
function opnieuw() { planeState.ringsHit = 0; planeState.tijd = 0; planeState.klaar = 0; toonRingen(); }
function toonRingen() { rings.forEach((r, i) => { const d = i - planeState.ringsHit; r.mesh.visible = planeState.active && d >= 0 && d < 4; r.kl.emissiveIntensity = d === 0 ? 1.5 : .25; r.kl.color.setHex(d === 0 ? 0xff7a1a : 0xc9ced6); r.kl.emissive.setHex(d === 0 ? 0xff5a00 : 0x30363f); }); }
function zet(x, y, z, h, v) { Object.assign(plane, { x, y, z, h, speed: v, vy: 0, grond: false, neer: 0 }); rol.nul(); neus.nul(); muis.aan = false; pl.yaw = pl.pitch = 0; snap = true; rook?.wis(); damp?.wis(); }
export function startPlane(type = planeState.type) {
  opbouwen(); planeState.active = true; planeState.smoke = true; plane.gas = .55; setPlaneType(type); const [x, y, z] = START; zet(x, y, z, Math.atan2(-(RINGEN[0][2] - z), RINGEN[0][0] - x), PLANE_TYPES[type].kruis); opnieuw();
  Object.assign(pl, { mode: 'plane', x, y, z, h: plane.h, v: plane.speed, show: false, fp: false, nitro: 1, nitroOn: false }); grp.visible = true; voorbereiden(); ui.toast('Vlieg door de oranje ringen, zo snel als je kunt', 'plane');
}
export function stopPlane() {
  if (!planeState.active && pl.mode !== 'plane') return; planeState.active = false; if (grp) grp.visible = pijl.visible = false; rook?.wis(); damp?.wis(); for (const r of rings) r.mesh.visible = false;
  if (pl.mode === 'plane') { pl.mode = 'walk'; pl.show = true; pl.fp = false; pl.y = ground(pl.x, pl.z, 2.5).h; pl.vy = pl.v = pl.vx = pl.vz = 0; }
}
export function togglePlaneSmoke() { if (!planeState.active) return; planeState.smoke = !planeState.smoke; ui.toast(planeState.smoke ? 'Rook aan' : 'Rook uit', 'psmoke'); }

function crash(reden) {
  if (plane.neer > 0) return; plane.neer = 2.6; grp.visible = false; pijl.visible = false; triggerExplosion(plane.x, plane.y, plane.z, 12, 1); rook.wis(); ui.toast(reden, 'crash');
}
function terug() { // na een klap: iets terug, hoog genoeg, neus naar de volgende ring
  const r = RINGEN[planeState.ringsHit % RINGEN.length], h = Math.atan2(-(r[2] - plane.z), r[0] - plane.x); let x = plane.x, z = plane.z; if (Math.hypot(r[0] - x, r[2] - z) < 160) { x -= Math.cos(h) * 160; z += Math.sin(h) * 160; } zet(x, Math.max(95, ground(x, z, 5).h + 80), z, h, PLANE_TYPES[planeState.type].kruis); grp.visible = true;
}

export function planeStep(dt) {
  if (!planeState.active) return; const t = PLANE_TYPES[planeState.type], I = input.vlieg;
  if (plane.neer > 0) { plane.neer -= dt; if (plane.neer <= 0) terug(); pl.v = 0; return; }
  if (t.heli) {
    // VTOL-helikopter: echt stilhangen (hover), klimmen/dalen met gas (W/S), vooruit/achteruit kantelen (omhoog/omlaag)
    const boost = !!input.run; pl.nitroOn = boost;
    const inv = G.set.inv ? -1 : 1;
    const u = tuig.userData, gh = ground(plane.x, plane.z, plane.y + 3).h, laagste = gh + u.onder;
    const lift = I.gas * (boost ? 18 : 11.5);
    plane.vy = lerp(plane.vy, lift, 1 - Math.exp(-dt * 4.2));
    plane.gas = clamp(.5 + I.gas * .45, 0, 1);
    const doelPitch = clamp(-I.neus * inv * .36, -.38, .38);
    const doelRoll = clamp(I.x * .34, -.36, .36);
    plane.pitch = lerp(plane.pitch, plane.grond ? 0 : doelPitch, 1 - Math.exp(-dt * 4.5));
    plane.roll = lerp(plane.roll, plane.grond ? 0 : doelRoll, 1 - Math.exp(-dt * 4.5));
    const maxV = boost ? t.turbo : t.max;
    const doelSpd = plane.grond ? 0 : clamp(-plane.pitch / .36 * maxV, -14, maxV);
    plane.speed = lerp(plane.speed, doelSpd, 1 - Math.exp(-dt * 2.2));
    plane.h -= I.x * (plane.grond ? .6 : 1.75) * dt;
    if (rand(plane.x, plane.z) < -360 && !plane.grond) { const a = Math.atan2(plane.z, -plane.x); plane.h += clamp(hoekV(plane.h, a), -1, 1) * dt * 1.8; }
    const co = Math.cos(plane.h), si = -Math.sin(plane.h), ox = plane.x, oy = plane.y, oz = plane.z;
    plane.x += co * plane.speed * dt; plane.z += si * plane.speed * dt; plane.y = Math.min(420, plane.y + plane.vy * dt);
    if (plane.y <= laagste) {
      if (!plane.grond && plane.vy < -9.5) return crash('Te hard geland met de helikopter');
      if (!plane.grond) { plane.grond = true; sfx.landing?.(clamp(-plane.vy / 8, .2, .9)); ui.toast('Geland! Houd W in om weer op te stijgen', 'land'); }
      plane.y = laagste; plane.vy = Math.max(0, plane.vy);
    } else if (plane.grond && I.gas > .15) plane.grond = false;
    else plane.grond = false;
    if (rayWalls(ox, oy, oz, plane.x + co * 2.0, plane.y, plane.z + si * 2.0) < 1) return crash('Dat was een gebouw. Je krijgt een nieuwe helikopter');
    planeState.overtrek = false;
    planeState.alt = Math.max(0, Math.round(plane.y - u.onder - Math.max(0, gh)));
    planeState.speedKmh = Math.round(Math.abs(plane.speed) * 3.6);
    planeState.headingDeg = Math.round(((90 - plane.h / GR) % 360 + 360) % 360);
    G.vlucht = { v: planeState.speedKmh, hoogte: planeState.alt, koers: planeState.headingDeg, rol: plane.roll, neus: plane.pitch, gas: plane.gas, soort: planeState.type, boost, overtrek: false, optrekken: false, vy: plane.vy, top: t.turbo * 3.6, richt: null };
    Object.assign(pl, { x: plane.x, y: plane.y, z: plane.z, h: plane.h, v: plane.speed, vx: co * plane.speed, vz: si * plane.speed });
    grp.visible = true; grp.position.set(plane.x, plane.y, plane.z); grp.rotation.set(plane.roll, plane.h, plane.pitch, 'YZX'); grp.updateMatrixWorld(true);
    toeren += dt * (plane.grond ? 18 : 42 + Math.abs(plane.speed) * .3 + Math.abs(I.gas) * 14);
    if (u.ruit) u.ruit.visible = !pl.fp; u.meters?.(!!pl.fp, G.vlucht);
    beweeg(tuig, { rol: I.x, neus: I.neus * inv, gas: plane.gas, boost, toeren, t: G.time });
    rook.stapVoort(dt, G.eye, (i, o) => o.set(...u.uitlaat).applyMatrix4(grp.matrixWorld), 0);
    damp.stapVoort(dt, G.eye, (i, o) => o.set(...u.tippen[i]).applyMatrix4(grp.matrixWorld), 0);
    stof -= dt; if (!plane.grond && planeState.alt < 12 && stof <= 0) { stof = .08; puff(0, plane.x + (Math.random() - .5) * 4, gh + .3, plane.z + (Math.random() - .5) * 4, (Math.random() - .5) * 5, 1.2, (Math.random() - .5) * 5, 1.1, 1.3, [.62, .56, .46], .28); }
    ringen(dt); return;
  }
  // gashendel blijft staan waar je hem laat
  plane.gas = clamp(plane.gas + I.gas * dt * .65, 0, 1); const boost = !!input.run; pl.nitroOn = boost; const wil = boost ? t.turbo : plane.gas < .55 ? lerp(t.min * 1.12, t.kruis, plane.gas / .55) : lerp(t.kruis, t.max, (plane.gas - .55) / .45);
  // muis verplaatst een richtpunt; het toestel vliegt er zelf netjes heen. Toetsen gaan altijd voor
  const mx = pl.yaw, my = pl.pitch; pl.yaw = pl.pitch = 0; const stuur = I.x || I.neus;
  if (mx || my) { if (!muis.aan) { muis.aan = true; muis.h = plane.h; muis.p = plane.pitch; } muis.h = plane.h + clamp(hoekV(plane.h, muis.h) + mx * 1.5, -1.15, 1.15); muis.p = clamp(muis.p + my * 1.3, -t.neus[0] * GR * .95, t.neus[0] * GR * .95); } if (stuur) muis.aan = false;
  const G_ = plane.grond, dr = muis.aan ? clamp(-hoekV(plane.h, muis.h) * 2.1, -t.rol[0] * GR, t.rol[0] * GR) : null, dn = muis.aan ? muis.p : null;
  if (G_) rol.stap(dt, 0, t.rol); else rol.stap(dt, I.x, t.rol, { doel: dr }); const inv = G.set.inv ? -1 : 1, vlucht = clamp((plane.speed - t.min * .8) / (t.min * .5), 0, 1); neus.stap(dt, G_ && vlucht < .5 ? 0 : I.neus * inv, t.neus, { doel: dn, rust: G_ ? 0 : -(1 - vlucht) * .5 }); if (G_) neus.hoek = clamp(neus.hoek, 0, .3);
  plane.roll = rol.hoek; plane.pitch = neus.hoek;
  // snelheid: klimmen kost vaart, duiken levert vaart op
  const zw = G_ ? 0 : 9.81 * Math.sin(plane.pitch) * t.trek; plane.speed += ((wil - plane.speed) * (boost ? 1.1 : .62) - zw) * dt; if (G_) { if (plane.gas < .06 && !boost) plane.speed = Math.max(0, plane.speed - 14 * dt); else plane.speed = Math.max(plane.speed, 0); if (I.gas < 0) plane.speed = Math.max(0, plane.speed - 16 * dt); } else plane.speed = clamp(plane.speed, t.min * .7, t.turbo * 1.15);
  planeState.overtrek = !G_ && plane.speed < t.min * .95;
  // bocht: hoe schuiner, hoe scherper
  plane.h -= G_ ? I.x * clamp(plane.speed / 8, 0, 1) * .9 / (1 + plane.speed / 18) * dt : 9.81 * Math.tan(clamp(plane.roll, -1.25, 1.25)) * t.bocht / Math.max(22, plane.speed) * dt;
  if (rand(plane.x, plane.z) < -360 && !G_) { const a = Math.atan2(plane.z, -plane.x); plane.h += clamp(hoekV(plane.h, a), -1, 1) * dt * 1.8; if (hulp <= 0) { hulp = 8; ui.toast('Hier houdt de kaart op. Je draait vanzelf terug', 'rand'); } } hulp -= dt;
  const cpi = Math.cos(plane.pitch), co = Math.cos(plane.h), si = -Math.sin(plane.h), zak = G_ ? 0 : (1 - vlucht) * 7, ox = plane.x, oy = plane.y, oz = plane.z; plane.vy = Math.sin(plane.pitch) * plane.speed - zak; plane.x += co * cpi * plane.speed * dt; plane.z += si * cpi * plane.speed * dt; plane.y = Math.min(420, plane.y + plane.vy * dt);
  const u = tuig.userData, gh = ground(plane.x, plane.z, plane.y + 3).h, laagste = gh + u.onder;
  if (plane.y <= laagste) { if (!G_) { if (plane.vy < -7.5 || Math.abs(plane.roll) > .5 || plane.pitch < -.32) return crash('Te hard neergekomen. Trek de neus op tijd op'); plane.grond = true; sfx.landing?.(clamp(-plane.vy / 7, .3, 1)); G.shake?.(.35); sparks(plane.x, gh + .1, plane.z, 6); if (plane.speed > 12) ui.toast('Geland. Gas dicht om te stoppen, gas open en neus omhoog om weer op te stijgen', 'land'); } plane.y = laagste; neus.hoek = Math.max(0, neus.hoek); } else if (G_ && plane.y > laagste + .5) plane.grond = false; else if (G_ && plane.pitch < .03) plane.y = lerp(plane.y, laagste, 1 - Math.exp(-dt * 12));
  if (rayWalls(ox, oy, oz, plane.x + co * 2.4, plane.y, plane.z + si * 2.4) < 1) return crash('Dat was een gebouw. Je krijgt een nieuw toestel');
  const optrekken = !G_ && planeState.alt < 38 && plane.vy < -6;
  if (optrekken) sfx.optrekken?.();
  planeState.alt = Math.max(0, Math.round(plane.y - u.onder - Math.max(0, gh))); planeState.speedKmh = Math.round(plane.speed * 3.6); planeState.headingDeg = Math.round(((90 - plane.h / GR) % 360 + 360) % 360); G.vlucht = { v: plane.speed * 3.6, hoogte: planeState.alt, koers: planeState.headingDeg, rol: plane.roll, neus: plane.pitch, gas: plane.gas, soort: planeState.type, boost, overtrek: planeState.overtrek, optrekken, vy: plane.vy, top: t.turbo * 3.6 * 1.1, richt: muis.aan ? [muis.h, muis.p] : null };
  Object.assign(pl, { x: plane.x, y: plane.y, z: plane.z, h: plane.h, v: plane.speed, vx: co * plane.speed, vz: si * plane.speed });
  grp.visible = true; grp.position.set(plane.x, plane.y, plane.z); grp.rotation.set(plane.roll, plane.h, plane.pitch, 'YZX'); grp.updateMatrixWorld(true);
  toeren += dt * (G_ && plane.gas < .05 ? 14 : 31 + plane.speed * .2); if (u.ruit) u.ruit.visible = !pl.fp; u.meters?.(!!pl.fp, G.vlucht); beweeg(tuig, { rol: clamp(I.x + (dr === null ? 0 : (dr - plane.roll) * 1.5), -1, 1), neus: clamp(I.neus * inv + (dn === null ? 0 : (dn - plane.pitch) * 2), -1, 1), gas: plane.gas, boost, toeren, t: G.time });
  // rook uit de staart en damp van de tippen bij een scherpe bocht
  const oog = G.eye, uit = u.uitlaat; rook.stapVoort(dt, oog, (i, o) => o.set(uit[0], uit[1], uit[2] + (i - 1) * .5).applyMatrix4(grp.matrixWorld), planeState.smoke && !G_ ? 1 : 0); damp.stapVoort(dt, oog, (i, o) => o.set(...u.tippen[i]).applyMatrix4(grp.matrixWorld), G_ ? 0 : clamp((1 / Math.cos(Math.min(1.35, Math.abs(plane.roll))) - 1.45) * .9, 0, 1) * clamp(plane.speed / t.kruis - .6, 0, 1));
  // laag vliegen blaast stof en blad op
  stof -= dt; if (!G_ && planeState.alt < 9 && stof <= 0 && plane.speed > 20) { stof = .06; puff(0, plane.x - co * 4 + Math.random() * 3, gh + .3, plane.z - si * 4 + Math.random() * 3, co * 4, 1.4, si * 4, .8, 1.1, [.62, .56, .46], .3); }
  ringen(dt);
}
function ringen(dt) {
  const r = rings[planeState.ringsHit]; if (planeState.klaar > 0) { planeState.klaar -= dt; pijl.visible = false; if (planeState.klaar <= 0) opnieuw(); return; } if (!r) return; if (planeState.ringsHit) planeState.tijd += dt; r.mesh.scale.setScalar(1 + Math.sin(G.time * 5) * .025);
  const dx = r.x - plane.x, dy = r.y - plane.y, dz = r.z - plane.z, d = Math.hypot(dx, dy, dz); pijl.visible = !pl.fp && d > 45; if (pijl.visible) { pijl.position.set(plane.x, plane.y + 2.9, plane.z); pijl.rotation.set(0, Math.atan2(-dz, dx), Math.atan2(dy, Math.hypot(dx, dz)), 'YZX'); }
  if (d > 11.5) return; planeState.ringsHit++; addMoney(25); sfx.ring?.(); sparks(r.x, r.y, r.z, 26); if (planeState.ringsHit < rings.length) return toonRingen();
  toonRingen(); addMoney(250); sfx.win?.(); const s = planeState.tijd, oud = planeState.best, f = v => `${v / 60 | 0}:${String(Math.floor(v % 60)).padStart(2, '0')}`; if (!oud || s < oud) { planeState.best = s; try { localStorage.setItem('ng-vlucht-' + planeState.type, s.toFixed(1)); } catch {} } planeState.klaar = 7; G.big?.(!oud || s < oud ? 'Nieuw record' : 'Rondje klaar', `${f(s)} met het ${PLANE_TYPES[planeState.type].naam.toLowerCase()}${oud ? `, je record was ${f(oud)}` : ''}. € 250 erbij`, 'race');
}

export function planeCam(dt, cam, setFov) { pl.show = false; // je zit erin
  const t = PLANE_TYPES[planeState.type], u = tuig?.userData; if (!u) return; Q.setFromEuler(E.set(plane.roll, plane.h, plane.pitch, 'YZX')); if (snap) Qs.copy(Q); else Qs.slerp(Q, 1 - Math.exp(-dt * 3.4)); snap = false;
  if (plane.neer > 0) { W.set(plane.x, plane.y, plane.z); cam.up.set(0, 1, 0); cam.position.y = Math.max(cam.position.y + dt * 3, W.y + 4); cam.lookAt(W); setFov(cam, 60, dt); return; }
  if (pl.fp) { cam.up.copy(UP.set(0, 1, 0).applyQuaternion(Q)); cam.position.copy(V.set(...u.oog).applyQuaternion(Q)).add(grp.position); cam.lookAt(V.set(60, u.oog[1] - 2.2, 0).applyQuaternion(Q).add(grp.position)); cam.up.set(0, 1, 0); setFov(cam, 74 + (pl.nitroOn ? 8 : 0), dt); return; }
  // van achteren: de camera komt iets later mee en de horizon kantelt voor de helft
  const extra = clamp(plane.speed / t.kruis - 1, 0, 2) * 2.2, k = pl.nitroOn ? Math.sin(G.time * 47) * .018 : 0; V.set(-(t.ver + extra), t.hoog, 0).applyQuaternion(Qs).add(grp.position); V.y = Math.max(V.y, ground(V.x, V.z, V.y + 2).h + .9); cam.position.copy(V); W.set(16, 1.4 + k, 0).applyQuaternion(Qs).add(grp.position); cam.up.copy(UP.set(0, 1, 0).applyQuaternion(Qs).lerp(V.set(0, 1, 0), .58).normalize()); cam.lookAt(W); cam.up.set(0, 1, 0);
  setFov(cam, 58 + clamp((plane.speed / t.kruis - .8) * 15, 0, 15) + (pl.nitroOn ? 6 : 0), dt);
}
export function planeMarkers() { if (!planeState.active) return []; return rings.slice(planeState.ringsHit).map((r, i) => ({ x: r.x, z: r.z, r: i ? 5 : 8, c: i ? '#fff' : '#ff7a1a', s: '#7a3a00', tx: String(planeState.ringsHit + i + 1) })); }
