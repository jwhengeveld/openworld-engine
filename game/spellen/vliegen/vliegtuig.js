// Vliegen boven de stad: drie toestellen, een baan van ringen op tijd, starten en landen.
// Het gevoel van de assen komt uit tailfin (MIT, © 2026 Felix Yang), de meekantelende camera en het vliegen naar een
// richtpunt uit slop-singapore (MIT, © 2026 Mr.doob) en OpenSkyFlight (MIT, © jeanjerome).
import { knopNaam, knopOf } from '../../engine/kern/invoer/acties.js';
import { STAD, eigenSleutel } from '../../engine/kern/stad.js';
import * as T from 'three';
import { G, rand, ground, cls, clamp, lerp, rayWalls } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { beginPlek } from '../../engine/wereld/net.js';
import { input } from '../../engine/kern/input.js';
import { sfx } from '../../engine/geluid/audio.js';
import { puff, sparks } from '../../engine/effect/fx.js';
import { addMoney } from '../../engine/kern/voortgang.js';
import { ui } from '../../engine/kern/melding.js';
import { toestel, beweeg } from './toestel.js';
import { cockpit } from './cockpit.js';
import { warmOp } from '../../engine/beeld/opwarmen.js';
import { Linten } from '../../engine/bouw/lint.js';
import { triggerExplosion } from '../actie/combat.js';
import { speel } from '../../engine/geluid/klank.js';
import { toonUitslag, sluitUitslag } from '../uitslag.js';
import { klok } from '../deel.js';
import { zoekVeld, bouwVeld, toonVeld, inBaan, opBaan, HELLING, RICHT, BREED } from './veld.js';
import { getal } from '../../engine/kern/taal/taal.js';
import { t as tekst } from './taal/index.js';

/** min/kruis/max/turbo in m/s; rol en neus: [grootste hoek, draaisnelheid, versnelling] in graden; bocht: hoeveel scherper dan echt */
export const PLANE_TYPES = {
  sport: {
    id: 'sport',
    get naam() {
      return tekst('vlucht.sportvliegtuig');
    },
    min: 20,
    kruis: 40,
    max: 56,
    turbo: 74,
    rol: [58, 100, 420],
    neus: [34, 48, 190],
    bocht: 2.1,
    ver: 11.5,
    hoog: 2.7,
    trek: 0.55,
  },
  jet: {
    id: 'jet',
    get naam() {
      return tekst('vlucht.straaljager');
    },
    min: 34,
    kruis: 70,
    max: 104,
    turbo: 168,
    rol: [74, 165, 760],
    neus: [52, 62, 260],
    bocht: 2.5,
    ver: 17.5,
    hoog: 3.9,
    trek: 0.8,
  },
  biplane: {
    id: 'biplane',
    get naam() {
      return tekst('vlucht.dubbeldekker');
    },
    min: 15,
    kruis: 30,
    max: 42,
    turbo: 54,
    rol: [54, 88, 340],
    neus: [32, 46, 180],
    bocht: 1.9,
    ver: 10.5,
    hoog: 2.6,
    trek: 0.5,
  },
  heli: {
    id: 'heli',
    get naam() {
      return tekst('vlucht.helikopter');
    },
    heli: true,
    min: 0,
    kruis: 28,
    max: 44,
    turbo: 62,
    rol: [28, 95, 360],
    neus: [24, 80, 290],
    bocht: 1.4,
    ver: 13.5,
    hoog: 3.4,
    trek: 0.3,
  },
};
const GR = Math.PI / 180,
  hoekV = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/** een stuuras: een tik geeft een kleine correctie, vasthouden de volle uitslag, loslaten brengt hem vanzelf terug */
class As {
  constructor() {
    this.hoek = this.snel = this.vast = this.kant = 0;
  }
  nul(h = 0) {
    this.hoek = h;
    this.snel = this.vast = this.kant = 0;
  }
  stap(dt, as, [groot, rate, acc], { doel = null, rust = 0, terug = 0.8 } = {}) {
    const R = rate * GR,
      A = acc * GR,
      M = groot * GR,
      n = Math.max(1, Math.ceil(dt * 120)),
      h = dt / n;
    for (let i = 0; i < n; i++) {
      const k = Math.sign(as);
      if (k !== this.kant) this.vast = 0;
      this.kant = k;
      let d = doel ?? rust,
        mr = doel === null ? R * terug : R;
      if (as) {
        d = as * M;
        const t = Math.min(1, (this.vast + h / 2) / 0.32),
          gezag = 0.38 + 0.62 * t * t * (3 - 2 * t),
          herstel = clamp((-as * this.hoek) / (8 * GR), 0, 1);
        mr = R * Math.max(gezag, herstel);
        this.vast += h;
      }
      const wil = clamp((clamp(d, -M, M) - this.hoek) * 3.6, -mr, mr),
        p = this.snel;
      this.snel += clamp((wil - p) * (1 - Math.exp(-h / 0.06)), -A * h, A * h);
      this.hoek += ((p + this.snel) / 2) * h;
    }
    return this.hoek;
  }
}
const rol = new As(),
  neus = new As();
export const plane = {
  x: 20,
  y: 64,
  z: 120,
  h: Math.PI / 2,
  pitch: 0,
  roll: 0,
  speed: 38,
  gas: 0.55,
  vy: 0,
  grond: false,
  neer: 0,
};
export const planeState = {
  active: false,
  les: null,
  type: 'sport',
  ringsHit: 0,
  ringsTotal: 12,
  smoke: true,
  alt: 64,
  speedKmh: 137,
  headingDeg: 0,
  tijd: 0,
  best: 0,
  klaar: 0,
  overtrek: false,
  midden: 0,
  gevlogen: false,
  netjes: 0,
};
/** grasland en water in de klassen van de kaart */
const GRAS = 10,
  WATER = 17;

/** de baan: van ring naar ring, in deze volgorde een ronde over de stad */
const RINGEN = STAD.ringen || [],
  VK = eigenSleutel('ng-vlucht-', 'vlucht-'); // tijden horen bij de ringen van deze stad
const START = STAD.vliegstart || [0, 90, 500];
let scene = null,
  grp = null,
  tuig = null,
  rook = null,
  damp = null,
  snap = true,
  toeren = 0,
  hulp = 0,
  stof = 0;
const rings = [],
  Q = new T.Quaternion(),
  Qs = new T.Quaternion(),
  E = new T.Euler(),
  V = new T.Vector3(),
  W = new T.Vector3(),
  UP = new T.Vector3();
const muis = { aan: false, h: 0, p: 0 };
let merk = null,
  weg = null,
  vorigeKant = null,
  tussen = [],
  nuKijk = null;
const lees = (k, d) => {
    try {
      return JSON.parse(localStorage.getItem(k)) ?? d;
    } catch {
      return d;
    }
  },
  bewaar = (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  };
const MET = {
  get sport() {
    return tekst('vlucht.metHetSportvliegtuig');
  },
  get jet() {
    return tekst('vlucht.metDeStraaljager');
  },
  get biplane() {
    return tekst('vlucht.metDeDubbeldekker');
  },
  get heli() {
    return tekst('vlucht.metDeHelikopter');
  },
};
const record = () => {
  try {
    return +localStorage.getItem(VK + planeState.type) || 0;
  } catch {
    return 0;
  }
};

const haal = type => {
  const k = toestel(type, G.q?.tex === 'laag' || G.mobile ? 1024 : 2048);
  k.userData.meters ||= cockpit(type, k);
  return k;
};
let warm = false;
/** alle drie de toestellen één keer klaarzetten bij het instappen, anders hapert het wisselen in de lucht */
function voorbereiden() {
  if (warm || !G.tekenNu) return;
  warm = true;
  const L = Object.keys(PLANE_TYPES)
    .map(haal)
    .filter(k => k !== tuig);
  grp.add(...L);
  const alle = [...L, tuig].filter(Boolean);
  alle.forEach(k => k.userData.meters?.(true));
  try {
    warmOp(grp, G.tekenNu);
  } finally {
    alle.forEach(k => k.userData.meters?.(false));
    grp.remove(...L);
  }
}
export function buildPlane(sc) {
  scene = sc;
  bouwVeld(sc);
}
function opbouwen() {
  if (grp) return;
  grp = new T.Group();
  grp.visible = false;
  scene.add(grp);
  const vorm = new T.TorusGeometry(10, 0.42, 10, 48),
    rand_ = new T.TorusGeometry(10.55, 0.16, 6, 48),
    wit = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  RINGEN.forEach(([x, y, z], i) => {
    const a = i ? RINGEN[i - 1] : [START[0], START[1], START[2]],
      b = RINGEN[(i + 1) % RINGEN.length],
      m = new T.Group(),
      kl = new T.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff5a00, emissiveIntensity: 1, roughness: 0.35 });
    m.add(new T.Mesh(vorm, kl), new T.Mesh(rand_, wit));
    m.position.set(x, y, z);
    const p = Math.hypot(x - a[0], z - a[2]) || 1,
      q = Math.hypot(b[0] - x, b[2] - z) || 1;
    m.rotation.y = Math.atan2((x - a[0]) / p + (b[0] - x) / q, (z - a[2]) / p + (b[2] - z) / q);
    m.visible = false;
    scene.add(m);
    rings.push({ x, y, z, mesh: m, kl });
  });
  rook = new Linten(
    scene,
    [
      [0.75, 0.02, 0.03],
      [0.95, 0.95, 0.95],
      [0.02, 0.09, 0.5],
    ],
    { n: 110, stap: 0.09, breedte: t => 0.12 + Math.sqrt(t) * 0.7, dekking: 0.45 }
  );
  damp = new Linten(
    scene,
    [
      [1, 1, 1],
      [1, 1, 1],
    ],
    { n: 40, stap: 0.045, breedte: t => 0.06 + t * 0.3, dekking: 0.5, wind: [0, 0, 0] }
  );
}
export function setPlaneType(type = 'sport') {
  if (!PLANE_TYPES[type]) type = 'sport';
  opbouwen();
  planeState.type = type;
  if (tuig) grp.remove(tuig);
  rook?.wis();
  damp?.wis();
  tuig = haal(type);
  grp.add(tuig);
  planeState.best = record();
  snap = true;
  if (planeState.les) {
    startLanding(planeState.les.niveau);
    return;
  }
  if (planeState.active) {
    const t = PLANE_TYPES[type];
    if (!plane.grond) plane.speed = clamp(plane.speed, t.min, t.max);
    if (planeState.ringsHit) {
      opnieuw();
      ui.toast(tekst('vlucht.anderToestelDe'), 'wissel');
    }
  }
}
function opnieuw() {
  planeState.ringsHit = 0;
  planeState.tijd = 0;
  planeState.klaar = 0;
  planeState.midden = 0;
  tussen = [];
  weg = null;
  vorigeKant = null;
  toonRingen();
}
function toonRingen() {
  rings.forEach((r, i) => {
    const d = i - planeState.ringsHit;
    r.mesh.visible = planeState.active && !planeState.les && d >= 0 && d < 4;
    r.kl.emissiveIntensity = d === 0 ? 1.5 : 0.25;
    r.kl.color.setHex(d === 0 ? 0xff7a1a : 0xc9ced6);
    r.kl.emissive.setHex(d === 0 ? 0xff5a00 : 0x30363f);
  });
}
function zet(x, y, z, h, v) {
  Object.assign(plane, { x, y, z, h, speed: v, vy: 0, grond: false, neer: 0 });
  rol.nul();
  neus.nul();
  muis.aan = false;
  pl.yaw = pl.pitch = 0;
  snap = true;
  vorigeKant = null;
  planeState.gevlogen = false;
  planeState.netjes = 0;
  rook?.wis();
  damp?.wis();
}
export function startPlane(type = planeState.type) {
  opbouwen();
  planeState.active = true;
  planeState.smoke = true;
  plane.gas = 0.55;
  planeState.les = null;
  setPlaneType(type);
  const b = beginPlek(),
    [x, y, z] = b ? [b.x, Math.max(START[1], ground(b.x, b.z).h + 90), b.z] : START;
  zet(x, y, z, Math.atan2(-(RINGEN[0][2] - z), RINGEN[0][0] - x), PLANE_TYPES[type].kruis);
  sluitUitslag();
  planeState.les = null;
  toonVeld(null);
  opnieuw();
  Object.assign(pl, {
    mode: 'plane',
    x,
    y,
    z,
    h: plane.h,
    v: plane.speed,
    show: false,
    fp: false,
    nitro: 1,
    nitroOn: false,
  });
  grp.visible = true;
  voorbereiden();
  ui.toast(tekst('vlucht.vliegDoorDe'), 'plane');
  if (merk) merk.hidden = true;
}
export function stopPlane() {
  if (!planeState.active) return;
  /* 'plane' is ook de stand van het vleugelpak: dat zet zijn springer zelf op een vrije plek */ planeState.active = false;
  planeState.les = null;
  toonVeld(null);
  if (grp) grp.visible = false;
  if (merk) merk.hidden = true;
  document.body.classList.remove('vl-cockpit');
  sluitUitslag();
  weg = null;
  rook?.wis();
  damp?.wis();
  for (const r of rings) r.mesh.visible = false;
  if (pl.mode === 'plane') {
    pl.mode = 'walk';
    pl.show = true;
    pl.fp = false;
    pl.y = ground(pl.x, pl.z, 2.5).h;
    pl.vy = pl.v = pl.vx = pl.vz = 0;
  }
}
export function togglePlaneSmoke() {
  if (!planeState.active) return;
  planeState.smoke = !planeState.smoke;
  ui.toast(planeState.smoke ? tekst('vlucht.rookAan') : tekst('vlucht.rookUit'), 'psmoke');
}

function crash(reden) {
  if (plane.neer > 0) return;
  plane.neer = 2.6;
  grp.visible = false;
  if (G.vlucht) G.vlucht = { ...G.vlucht, optrekken: false, overtrek: false };
  if (merk) merk.hidden = true;
  triggerExplosion(plane.x, plane.y, plane.z, 12, 1);
  rook.wis();
  if (planeState.ringsHit) planeState.tijd += 5;
  ui.toast(planeState.ringsHit ? tekst('vlucht.secondenErbij', { reden }) : reden, 'crash');
  // een plek schuin achter de klap vanwaar je hem ook echt ziet: niet achter een muur
  const x = plane.x,
    y = plane.y,
    z = plane.z,
    co = Math.cos(plane.h),
    si = -Math.sin(plane.h);
  nuKijk = null;
  for (let op = 24; op <= 100 && !nuKijk; op += 14)
    for (const d of [0, 0.8, -0.8, 1.6, -1.6, Math.PI]) {
      const c = Math.cos(d),
        q = Math.sin(d),
        cx = x - (co * c - si * q) * 34,
        cz = z - (co * q + si * c) * 34;
      if (rayWalls(x, y + 2, z, cx, y + op, cz) >= 1) {
        nuKijk = new T.Vector3(cx, Math.max(y + op, ground(cx, cz, y + op).h + 3), cz);
        break;
      }
    }
  nuKijk ||= new T.Vector3(x, y + 90, z + 20);
}
function terug() {
  // na een klap: iets terug, hoog genoeg, neus naar de volgende ring
  if (planeState.les) {
    aanvliegen();
    grp.visible = true;
    return;
  }
  const r = RINGEN[planeState.ringsHit % RINGEN.length],
    h = Math.atan2(-(r[2] - plane.z), r[0] - plane.x);
  let x = plane.x,
    z = plane.z;
  if (Math.hypot(r[0] - x, r[2] - z) < 160) {
    x -= Math.cos(h) * 160;
    z += Math.sin(h) * 160;
  }
  zet(x, Math.max(r[1] + 12, ground(x, z, 5).h + 60), z, h, PLANE_TYPES[planeState.type].kruis);
  grp.visible = true;
}

export function planeStep(dt) {
  if (!planeState.active) return;
  const t = PLANE_TYPES[planeState.type],
    I = input.vlieg;
  if (planeState.klaar) {
    if (document.getElementById('race-uit')) {
      pl.v = 0;
      return;
    }
    opnieuw();
  } // de uitslag staat in beeld: het toestel wacht
  if (plane.neer > 0) {
    plane.neer -= dt;
    if (plane.neer <= 0) terug();
    pl.v = 0;
    return;
  }
  if (t.heli) {
    // VTOL-helikopter: echt stilhangen (hover), klimmen/dalen met gas (W/S), vooruit/achteruit kantelen (omhoog/omlaag)
    const boost = !!input.run;
    pl.nitroOn = boost;
    const inv = G.set.inv ? -1 : 1;
    const u = tuig.userData,
      gh = ground(plane.x, plane.z, plane.y + 3).h,
      laagste = gh + u.onder;
    const lift = I.gas * (boost ? 18 : 11.5);
    plane.vy = lerp(plane.vy, lift, 1 - Math.exp(-dt * 4.2));
    plane.gas = clamp(0.5 + I.gas * 0.45, 0, 1);
    const doelPitch = clamp(-I.neus * inv * 0.36, -0.38, 0.38);
    const doelRoll = clamp(I.x * 0.34, -0.36, 0.36);
    plane.pitch = lerp(plane.pitch, plane.grond ? 0 : doelPitch, 1 - Math.exp(-dt * 4.5));
    plane.roll = lerp(plane.roll, plane.grond ? 0 : doelRoll, 1 - Math.exp(-dt * 4.5));
    const maxV = boost ? t.turbo : t.max;
    const doelSpd = plane.grond ? 0 : clamp((-plane.pitch / 0.36) * maxV, -14, maxV);
    plane.speed = lerp(plane.speed, doelSpd, 1 - Math.exp(-dt * 2.2));
    plane.h -= I.x * (plane.grond ? 0.6 : 1.75) * dt;
    if (rand(plane.x, plane.z) < -360 && !plane.grond) {
      const a = Math.atan2(plane.z, -plane.x);
      plane.h += clamp(hoekV(plane.h, a), -1, 1) * dt * 1.8;
    }
    const co = Math.cos(plane.h),
      si = -Math.sin(plane.h),
      ox = plane.x,
      oy = plane.y,
      oz = plane.z;
    plane.x += co * plane.speed * dt;
    plane.z += si * plane.speed * dt;
    plane.y = Math.min(420, plane.y + plane.vy * dt);
    waai(dt);
    if (plane.y <= laagste) {
      if (!plane.grond && plane.vy < -9.5) return crash(tekst('vlucht.teHardGeland'));
      if (!plane.grond) {
        if (cls(plane.x, plane.z) === WATER) return crash(tekst('vlucht.jeKwamIn'));
        plane.grond = true;
        sfx.landing?.(clamp(-plane.vy / 8, 0.2, 0.9));
        if (planeState.les) raakt();
        else geland(plane.vy > -5);
      }
      plane.y = laagste;
      plane.vy = Math.max(0, plane.vy);
    } else if (plane.grond && I.gas > 0.15) plane.grond = false;
    else plane.grond = false;
    if (rayWalls(ox, oy, oz, plane.x + co * 2.0, plane.y, plane.z + si * 2.0) < 1) {
      plane.x = ox;
      plane.y = oy;
      plane.z = oz;
      return crash(tekst('vlucht.datWasEen'));
    }
    planeState.overtrek = false;
    planeState.alt = Math.max(0, Math.round(plane.y - u.onder - Math.max(0, gh)));
    planeState.speedKmh = Math.round(Math.abs(plane.speed) * 3.6);
    planeState.headingDeg = Math.round((((90 - plane.h / GR) % 360) + 360) % 360);
    G.vlucht = {
      v: planeState.speedKmh,
      hoogte: planeState.alt,
      koers: planeState.headingDeg,
      rol: plane.roll,
      neus: plane.pitch,
      gas: plane.gas,
      soort: planeState.type,
      boost,
      overtrek: false,
      optrekken: false,
      vy: plane.vy,
      top: t.turbo * 3.6,
      richt: null,
      doel: doel(),
    };
    if (planeState.alt > 12) planeState.gevlogen = true;
    Object.assign(pl, {
      x: plane.x,
      y: plane.y,
      z: plane.z,
      h: plane.h,
      v: plane.speed,
      vx: co * plane.speed,
      vz: si * plane.speed,
    });
    grp.visible = true;
    grp.position.set(plane.x, plane.y, plane.z);
    grp.rotation.set(plane.roll, plane.h, plane.pitch, 'YZX');
    grp.updateMatrixWorld(true);
    toeren += dt * (plane.grond ? 18 : 42 + Math.abs(plane.speed) * 0.3 + Math.abs(I.gas) * 14);
    if (u.ruit) u.ruit.visible = !pl.fp;
    u.meters?.(!!pl.fp, G.vlucht);
    beweeg(tuig, { rol: I.x, neus: I.neus * inv, gas: plane.gas, boost, toeren, t: G.time });
    rook.stapVoort(dt, G.eye, (i, o) => o.set(...u.uitlaat).applyMatrix4(grp.matrixWorld), 0);
    damp.stapVoort(dt, G.eye, (i, o) => o.set(...u.tippen[i]).applyMatrix4(grp.matrixWorld), 0);
    stof -= dt;
    if (!plane.grond && planeState.alt < 12 && stof <= 0) {
      stof = 0.08;
      puff(
        0,
        plane.x + (Math.random() - 0.5) * 4,
        gh + 0.3,
        plane.z + (Math.random() - 0.5) * 4,
        (Math.random() - 0.5) * 5,
        1.2,
        (Math.random() - 0.5) * 5,
        1.1,
        1.3,
        [0.62, 0.56, 0.46],
        0.28
      );
    }
    lesStap(dt);
    ringen(dt);
    return;
  }
  // gashendel blijft staan waar je hem laat
  plane.gas = clamp(plane.gas + I.gas * dt * 0.65, 0, 1);
  const boost = !!input.run;
  pl.nitroOn = boost;
  const wil = boost
    ? t.turbo
    : plane.gas < 0.55
      ? lerp(t.min * 1.12, t.kruis, plane.gas / 0.55)
      : lerp(t.kruis, t.max, (plane.gas - 0.55) / 0.45);
  // muis verplaatst een richtpunt; het toestel vliegt er zelf netjes heen. Toetsen gaan altijd voor
  const mx = pl.yaw,
    my = pl.pitch;
  pl.yaw = pl.pitch = 0;
  const stuur = I.x || I.neus;
  if (mx || my) {
    if (!muis.aan) {
      muis.aan = true;
      muis.h = plane.h;
      muis.p = plane.pitch;
    }
    muis.h = plane.h + clamp(hoekV(plane.h, muis.h) + mx * 1.5, -1.15, 1.15);
    muis.p = clamp(muis.p + my * 1.3, -t.neus[0] * GR * 0.95, t.neus[0] * GR * 0.95);
  }
  if (stuur) muis.aan = false;
  const G_ = plane.grond,
    dr = muis.aan ? clamp(-hoekV(plane.h, muis.h) * 2.1, -t.rol[0] * GR, t.rol[0] * GR) : null,
    dn = muis.aan ? muis.p : null;
  if (G_) rol.stap(dt, 0, t.rol);
  else rol.stap(dt, I.x, t.rol, { doel: dr });
  const inv = G.set.inv ? -1 : 1,
    vlucht = clamp((plane.speed - t.min * 0.8) / (t.min * 0.5), 0, 1);
  neus.stap(dt, G_ && vlucht < 0.5 ? 0 : I.neus * inv, t.neus, {
    doel: dn,
    rust: G_
      ? 0
      : -(1 - vlucht) * 0.5 -
        (planeState.les?.veld && !planeState.les.tik
          ? HELLING
          : 0) /* bij het aanvliegen getrimd op de daallijn: vlak boven de grond zelf iets optrekken */,
  });
  if (G_) neus.hoek = clamp(neus.hoek, 0, 0.3);
  plane.roll = rol.hoek;
  plane.pitch = neus.hoek;
  // snelheid: klimmen kost vaart, duiken levert vaart op
  const zw = G_ ? 0 : 9.81 * Math.sin(plane.pitch) * t.trek;
  plane.speed += ((wil - plane.speed) * (boost ? 1.1 : 0.62) - zw) * dt;
  if (G_) {
    if (plane.gas < 0.06 && !boost) plane.speed = Math.max(0, plane.speed - 14 * dt);
    else plane.speed = Math.max(plane.speed, 0);
    if (I.gas < 0) plane.speed = Math.max(0, plane.speed - 16 * dt);
  } else plane.speed = clamp(plane.speed, t.min * 0.7, t.turbo * 1.15);
  planeState.overtrek = !G_ && plane.speed < t.min * 0.95;
  // bocht: hoe schuiner, hoe scherper
  plane.h -= G_
    ? ((I.x * clamp(plane.speed / 8, 0, 1) * 0.9) / (1 + plane.speed / 18)) * dt
    : ((9.81 * Math.tan(clamp(plane.roll, -1.25, 1.25)) * t.bocht) / Math.max(22, plane.speed)) * dt;
  if (rand(plane.x, plane.z) < -360 && !G_) {
    const a = Math.atan2(plane.z, -plane.x);
    plane.h += clamp(hoekV(plane.h, a), -1, 1) * dt * 1.8;
    if (hulp <= 0) {
      hulp = 8;
      ui.toast(tekst('vlucht.hierHoudtDe'), 'rand');
    }
  }
  hulp -= dt;
  const cpi = Math.cos(plane.pitch),
    co = Math.cos(plane.h),
    si = -Math.sin(plane.h),
    zak = G_ ? 0 : (1 - vlucht) * 7,
    ox = plane.x,
    oy = plane.y,
    oz = plane.z;
  plane.vy = G_ && plane.speed < t.min * 0.9 ? 0 : Math.sin(plane.pitch) * plane.speed - zak;
  plane.x += co * cpi * plane.speed * dt;
  plane.z += si * cpi * plane.speed * dt;
  plane.y = Math.min(420, plane.y + plane.vy * dt);
  waai(dt);
  const u = tuig.userData,
    gh = ground(plane.x, plane.z, plane.y + 3).h,
    laagste = gh + u.onder;
  if (plane.y <= laagste) {
    if (!G_) {
      if (plane.vy < -7.5 || Math.abs(plane.roll) > 0.5 || plane.pitch < -0.32)
        return crash(tekst('vlucht.teHardNeergekomen'));
      if (cls(plane.x, plane.z) === WATER) return crash(tekst('vlucht.jeKwamIn'));
      plane.grond = true;
      if (planeState.les) raakt();
      planeState.netjes =
        planeState.gevlogen && !planeState.les ? (plane.vy > -5.5 && Math.abs(plane.roll) < 0.2 ? 2 : 1) : 0;
      sfx.landing?.(clamp(-plane.vy / 7, 0.3, 1));
      G.shake?.(0.35);
      sparks(plane.x, gh + 0.1, plane.z, 6);
      if (plane.speed > 12) ui.toast(tekst('vlucht.aanDeGrond'), 'land');
    }
    plane.y = laagste;
    neus.hoek = Math.max(0, neus.hoek);
  } else if (G_ && plane.y > laagste + 0.5) plane.grond = false;
  else if (G_ && plane.pitch < 0.03) plane.y = lerp(plane.y, laagste, 1 - Math.exp(-dt * 12));
  if (rayWalls(ox, oy, oz, plane.x + co * 2.4, plane.y, plane.z + si * 2.4) < 1) {
    plane.x = ox;
    plane.y = oy;
    plane.z = oz;
    return crash(tekst('vlucht.datWasEen'));
  }
  if (plane.grond) {
    if (cls(plane.x, plane.z) === WATER && gh < ground(ox, oz, oy + 3).h + 0.5) return crash(tekst('vlucht.jeReedHet'));
    if (plane.speed < 1.5 && planeState.netjes) {
      geland(planeState.netjes === 2);
      planeState.netjes = 0;
    }
  } else if (planeState.alt > 12) planeState.gevlogen = true;
  const optrekken = !G_ && planeState.alt < 38 && plane.vy < -6;
  if (optrekken) sfx.optrekken?.();
  planeState.alt = Math.max(0, Math.round(plane.y - u.onder - Math.max(0, gh)));
  planeState.speedKmh = Math.round(plane.speed * 3.6);
  planeState.headingDeg = Math.round((((90 - plane.h / GR) % 360) + 360) % 360);
  G.vlucht = {
    v: plane.speed * 3.6,
    hoogte: planeState.alt,
    koers: planeState.headingDeg,
    rol: plane.roll,
    neus: plane.pitch,
    gas: plane.gas,
    soort: planeState.type,
    boost,
    overtrek: planeState.overtrek,
    optrekken,
    vy: plane.vy,
    top: t.turbo * 3.6 * 1.1,
    richt: muis.aan ? [muis.h, muis.p] : null,
    doel: doel(),
  };
  Object.assign(pl, {
    x: plane.x,
    y: plane.y,
    z: plane.z,
    h: plane.h,
    v: plane.speed,
    vx: co * plane.speed,
    vz: si * plane.speed,
  });
  grp.visible = true;
  grp.position.set(plane.x, plane.y, plane.z);
  grp.rotation.set(plane.roll, plane.h, plane.pitch, 'YZX');
  grp.updateMatrixWorld(true);
  toeren += dt * (G_ && plane.gas < 0.05 ? 14 : 31 + plane.speed * 0.2);
  if (u.ruit) u.ruit.visible = !pl.fp;
  u.meters?.(!!pl.fp, G.vlucht);
  beweeg(tuig, {
    rol: clamp(I.x + (dr === null ? 0 : (dr - plane.roll) * 1.5), -1, 1),
    neus: clamp(I.neus * inv + (dn === null ? 0 : (dn - plane.pitch) * 2), -1, 1),
    gas: plane.gas,
    boost,
    toeren,
    t: G.time,
  });
  // rook uit de staart en damp van de tippen bij een scherpe bocht
  const oog = G.eye,
    uit = u.uitlaat;
  rook.stapVoort(
    dt,
    oog,
    (i, o) => o.set(uit[0], uit[1], uit[2] + (i - 1) * 0.5).applyMatrix4(grp.matrixWorld),
    planeState.smoke && !G_ ? 1 : 0
  );
  damp.stapVoort(
    dt,
    oog,
    (i, o) => o.set(...u.tippen[i]).applyMatrix4(grp.matrixWorld),
    G_
      ? 0
      : clamp((1 / Math.cos(Math.min(1.35, Math.abs(plane.roll))) - 1.45) * 0.9, 0, 1) *
          clamp(plane.speed / t.kruis - 0.6, 0, 1)
  );
  // laag vliegen blaast stof en blad op
  stof -= dt;
  if (!G_ && planeState.alt < 9 && stof <= 0 && plane.speed > 20) {
    stof = 0.06;
    puff(
      0,
      plane.x - co * 4 + Math.random() * 3,
      gh + 0.3,
      plane.z - si * 4 + Math.random() * 3,
      co * 4,
      1.4,
      si * 4,
      0.8,
      1.1,
      [0.62, 0.56, 0.46],
      0.3
    );
  }
  lesStap(dt);
  ringen(dt);
}
/** wat linksboven staat tijdens de landing: meters tot de blokken en de wind */
export function lesStand() {
  const L = planeState.les,
    v = L.veld,
    d = v ? RICHT - inBaan(v, plane.x, plane.z).langs : 0;
  return {
    rechts: v && d > 0 && !L.tik ? { groot: `${Math.round(d / 10) * 10} m`, s: tekst('vlucht.totDeBaan') } : undefined,
    wind: L.w ? tekst(L.kant > 0 ? 'vlucht.windLinks' : 'vlucht.windRechts') : tekst('vlucht.windstil'),
  };
}
/** de volgende ring gezien vanuit het toestel: kompaskoers, afstand en hoogteverschil */
function mik() {
  const L = planeState.les;
  if (!L) return rings[planeState.ringsHit];
  if (!L.veld || L.tik) return null;
  const [x, z] = opBaan(L.veld, RICHT);
  return { x, y: L.veld.y + 2, z };
}
function doel() {
  const r = mik();
  if (!r) return null;
  const dx = r.x - plane.x,
    dz = r.z - plane.z;
  return { koers: (Math.atan2(dx, -dz) / GR + 360) % 360, d: Math.hypot(dx, r.y - plane.y, dz), dh: r.y - plane.y };
}
// ---- de landingsopdracht: aanvliegen op de grasbaan, met een cijfer voor hoe je neerkomt; vanaf niveau 2 met zijwind
export const NIVEAUS = [
  {
    get naam() {
      return tekst('vlucht.niveauWindstil');
    },
    wind: 0,
  },
  {
    get naam() {
      return tekst('vlucht.zijwind');
    },
    wind: 3,
  },
  {
    get naam() {
      return tekst('vlucht.hardeWind');
    },
    wind: 5.5,
  },
];
const landKey = n => VK + 'land-' + n;
export const landRecord = n => {
  try {
    return +localStorage.getItem(landKey(n)) || 0;
  } catch {
    return 0;
  }
};
/** een niveau gaat open als je het vorige met 60 of meer hebt gehaald */
export const landOpen = n => !n || landRecord(n - 1) >= 60;
let lesNr = 0;
export async function startLanding(niveau = 0) {
  if (!planeState.active) return;
  const nr = ++lesNr,
    L = (planeState.les = {
      niveau,
      veld: null,
      wind: [0, 0],
      w: 0,
      kant: Math.random() < 0.5 ? -1 : 1,
      tik: null,
      t: 0,
    });
  planeState.klaar = 0;
  sluitUitslag();
  toonRingen();
  if (!plane.grond) zet(plane.x, Math.max(plane.y, 90), plane.z, plane.h, PLANE_TYPES[planeState.type].kruis);
  const v = await zoekVeld();
  if (nr !== lesNr || planeState.les !== L || !planeState.active) return;
  if (!v) {
    planeState.les = null;
    opnieuw();
    ui.toast(tekst('vlucht.hierIsGeen'), 'land');
    return;
  }
  L.veld = v;
  aanvliegen();
  ui.toast(
    niveau ? tekst(L.kant > 0 ? 'vlucht.tegenLinks' : 'vlucht.tegenRechts') : tekst('vlucht.vliegDoorDePoortjes'),
    'land'
  );
}
export function stopLanding() {
  if (!planeState.les) return;
  lesNr++;
  planeState.les = null;
  toonVeld(null);
  sluitUitslag();
  opnieuw();
}
/** op de daallijn zetten, ver genoeg om rustig uit te komen */
function aanvliegen() {
  const L = planeState.les,
    v = L.veld,
    t = PLANE_TYPES[planeState.type],
    d = t.heli ? 300 : Math.max(480, t.kruis * 13),
    [x, z] = opBaan(v, RICHT - d),
    vaart = t.heli ? 12 : t.min * 1.35;
  zet(x, v.y + d * HELLING + (tuig.userData.onder || 1), z, v.h, vaart);
  plane.gas = t.heli ? 0.5 : clamp(((vaart / (t.min * 1.12) - 1) / (t.kruis / (t.min * 1.12) - 1)) * 0.55, 0, 0.55);
  L.tik = null;
  L.gedaan = 0;
  planeState.klaar = 0;
  L.w = NIVEAUS[L.niveau].wind * (t.heli ? 0.7 : 1);
  L.wind = [-v.fz * L.w * L.kant, v.fx * L.w * L.kant];
  Object.assign(pl, { x, y: plane.y, z, h: v.h });
}
/** de wind zet je opzij zolang je in de lucht bent; harde wind komt in vlagen */
function waai(dt) {
  const L = planeState.les;
  if (!L?.veld || plane.grond || L.tik || !L.w) return;
  const k =
    1 + (L.niveau > 1 ? 0.45 * Math.sin(G.time * 1.3) + 0.25 * Math.sin(G.time * 3.1) : 0.15 * Math.sin(G.time * 0.9));
  plane.x += L.wind[0] * k * dt;
  plane.z += L.wind[1] * k * dt;
}
/** het moment dat de wielen de grond raken */
function raakt() {
  const L = planeState.les;
  if (!L?.veld || L.tik) return;
  const v = L.veld,
    q = inBaan(v, plane.x, plane.z),
    koers = Math.abs(hoekV(v.h, plane.h)) / GR;
  L.tik = {
    vy: Math.max(0, -plane.vy),
    langs: q.langs,
    zij: q.zij,
    koers: PLANE_TYPES[planeState.type].heli ? 0 : koers,
    op: q.langs > -4 && q.langs < v.L && Math.abs(q.zij) < BREED + 3,
  };
  L.t = 0;
}
function lesStap(dt) {
  const L = planeState.les;
  if (!L?.veld) {
    toonVeld(null);
    return;
  }
  toonVeld(L.veld, L.wind, G.time, !L.tik);
  if (!L.tik || L.gedaan) return;
  if (!plane.grond && planeState.alt > 10) {
    L.tik = null;
    ui.toast(tekst('vlucht.doorgestartDraaiRond'), 'land');
    return;
  }
  L.t += dt;
  if (plane.grond && plane.speed < 1.5 && L.t > 1) cijfer();
}
function cijfer() {
  const L = planeState.les,
    v = L.veld,
    k = L.tik,
    t = PLANE_TYPES[planeState.type],
    punt = (af, goed, slecht, max) => Math.round(max * clamp((slecht - af) / (slecht - goed), 0, 1));
  const zacht = punt(k.vy, 1.6, 7.5, 40),
    midden = punt(Math.abs(k.zij), 1, BREED + 2, 25),
    plek = punt(Math.abs(k.langs - (t.heli ? v.L / 2 : RICHT)), t.heli ? 4 : 12, t.heli ? 60 : 130, 25),
    recht = punt(k.koers, 4, 25, 10);
  const tot = k.op ? zacht + midden + plek + recht : Math.round((zacht + recht) / 2),
    oud = landRecord(L.niveau),
    geld = tot >= 40 ? Math.round(tot * (1 + L.niveau) * 1.5) : 0;
  if (tot > oud)
    try {
      localStorage.setItem(landKey(L.niveau), tot);
    } catch {}
  planeState.klaar = 1;
  L.gedaan = 1;
  if (merk) merk.hidden = true;
  if (geld) addMoney(geld);
  if (tot >= 60) sfx.win?.();
  else speel('klaar', 0.7);
  const kop = !k.op
      ? tekst('vlucht.naastDeBaan')
      : tot >= 85
        ? tekst('vlucht.perfecteLanding')
        : tot >= 65
          ? tekst('vlucht.mooieLanding')
          : tot >= 40
            ? tekst('vlucht.jeStaatAan')
            : tekst('vlucht.datWasEenStuiter'),
    door = L.niveau + 1 < NIVEAUS.length && tot >= 60;
  toonUitslag({
    kop,
    meta: { landing: tot },
    baan: tekst('vlucht.landingVan', { n: NIVEAUS[L.niveau].naam.toLowerCase(), met: MET[planeState.type], tot }),
    rijen: [
      { naam: tekst('vlucht.zacht', { v: getal(k.vy, 1) }), tijd: tekst('vlucht.van', { p: zacht }) },
      {
        naam: tekst('vlucht.middenMErnaast', { m: Math.round(Math.abs(k.zij)) }),
        tijd: tekst('vlucht.van2', { p: midden }),
      },
      {
        naam: t.heli ? tekst('vlucht.middenOpHet') : tekst('vlucht.bijDeBlokken'),
        tijd: tekst('vlucht.van2', { p: plek }),
      },
      { naam: tekst('vlucht.rechtOpDe'), tijd: tekst('vlucht.van3', { p: recht }) },
      { naam: tekst('vlucht.totaal'), tijd: String(tot), ik: true },
    ],
    tekst: `${geld ? tekst('vlucht.erbij', { e: geld }) + ' ' : ''}${tot > oud && oud ? tekst('vlucht.besteLanding') : oud ? tekst('vlucht.jeBeste', { n: oud }) : ''}${door ? '' : L.niveau + 1 < NIVEAUS.length ? ' ' + tekst('vlucht.met60') : ''}`,
    knoppen: [
      ...(door
        ? [[tekst('vlucht.verder', { n: NIVEAUS[L.niveau + 1].naam.toLowerCase() }), () => startLanding(L.niveau + 1)]]
        : []),
      [tekst('vlucht.nogEenLanding'), () => startLanding(L.niveau)],
      [tekst('vlucht.ringenVliegen'), () => startPlane()],
    ],
  });
}
function lesHint() {
  const L = planeState.les,
    v = L.veld;
  if (!v) return tekst('vlucht.eenOpenVeld');
  if (L.gedaan) return '';
  if (plane.neer > 0) return tekst('vlucht.evenWachtenJe');
  const t = PLANE_TYPES[planeState.type];
  const rem = document.body.classList.contains('touch') ? tekst('vlucht.houdRemVast') : tekst('vlucht.gasDicht');
  if (L.tik)
    return t.heli
      ? tekst('vlucht.geland')
      : plane.speed > 6
        ? tekst('vlucht.uitrollen', { rem })
        : tekst('vlucht.bijnaStil');
  const q = inBaan(v, plane.x, plane.z),
    tot = RICHT - q.langs;
  if (tot < -60) return tekst('vlucht.voorbijDeBaan');
  const dh = Math.round(plane.y - (tuig?.userData.onder || 1) - v.y - Math.max(0, tot) * HELLING),
    koers = hoekV(plane.h, v.h),
    wil = clamp(q.zij * 0.006, -0.5, 0.5) + koers; // plus = naar links sturen
  const zij = wil > 0.09 ? tekst('vlucht.stuurIetsNaar') : wil < -0.09 ? tekst('vlucht.stuurIetsNaarRechts') : '',
    hoog = dh > 7 ? tekst('vlucht.mTeHoog', { m: dh }) : dh < -5 ? tekst('vlucht.mTeLaag', { m: -dh }) : '';
  const snel = !t.heli && plane.speed > t.min * 1.7 ? tekst('vlucht.gasMinder') : '';
  const uit = [hoog, zij, snel].filter(Boolean).slice(0, 2).join(', ');
  return uit
    ? uit[0].toUpperCase() + uit.slice(1)
    : tot < 120
      ? t.heli
        ? tekst('vlucht.remAfEn')
        : tekst('vlucht.bijnaNeusIets', { rem })
      : tekst('vlucht.preciesGoedHou');
}
/** stilstaan of neergezet na een vlucht: zacht op het gras levert het meeste op */
function geland(zacht) {
  if (!planeState.gevlogen) return;
  planeState.gevlogen = false;
  const gras = cls(plane.x, plane.z) === GRAS,
    geld = zacht ? (gras ? 100 : 50) : 0;
  if (geld) {
    addMoney(geld);
    sfx.win?.();
    G.big?.(
      gras ? tekst('vlucht.netteLanding') : tekst('vlucht.zachteLanding'),
      tekst(gras ? 'vlucht.inGras' : 'vlucht.naastGras', { e: geld }),
      'race'
    );
  }
  ui.toast(planeState.type === 'heli' ? tekst('vlucht.gelandGasOm') : tekst('vlucht.gelandGeefGas'), 'opstijg');
}
/** wat er onder in de stand hoort te staan: wat kun je nu doen */
export function planeHint() {
  if (planeState.les) return lesHint();
  if (planeState.klaar) return '';
  if (plane.neer > 0) return tekst('vlucht.evenWachtenOp');
  const aanraak = document.body.classList.contains('touch');
  if (plane.grond && plane.speed < PLANE_TYPES[planeState.type].min * 0.9 + 2)
    return planeState.type === 'heli'
      ? tekst('vlucht.houdVast', { toets: aanraak ? tekst('vlucht.knopGas') : knopOf('W') })
      : tekst(aanraak || knopNaam('KeyW') ? 'vlucht.opStick' : 'vlucht.opPijl', {
          toets: aanraak ? tekst('vlucht.knopGas') : knopOf('W'),
        });
  if (planeState.gevlogen && !plane.grond && planeState.alt < 40) {
    const v = planeState.type === 'heli' ? 0 : 50;
    if (cls(plane.x + Math.cos(plane.h) * v, plane.z - Math.sin(plane.h) * v) === GRAS)
      return tekst('vlucht.grasVoorJe');
  }
  const r = doel();
  if (!r) return '';
  const h = Math.round(r.dh);
  return tekst(h > 8 ? 'vlucht.ringHoger' : h < -8 ? 'vlucht.ringLager' : 'vlucht.ringAfstand', {
    nr: planeState.ringsHit + 1,
    m: Math.round(r.d / 10) * 10,
    h: Math.abs(h),
  });
}
function ringen(dt) {
  if (planeState.les) return;
  if (weg) {
    weg.t += dt;
    const m = weg.r.mesh;
    m.scale.setScalar(1 + weg.t * 2.2);
    if (weg.t > 0.35) {
      m.visible = false;
      m.scale.setScalar(1);
      weg = null;
    }
  }
  const r = rings[planeState.ringsHit];
  if (!r) return;
  if (planeState.ringsHit) planeState.tijd += dt;
  r.mesh.scale.setScalar(1 + Math.sin(G.time * 5) * 0.025);
  const dx = plane.x - r.x,
    dy = plane.y - r.y,
    dz = plane.z - r.z,
    d = Math.hypot(dx, dy, dz),
    ry = r.mesh.rotation.y,
    kant = dx * Math.sin(ry) + dz * Math.cos(ry);
  if (d > 11.5) {
    // door het vlak van de ring gegaan maar ernaast: dat hoor en lees je
    if (vorigeKant !== null && kant * vorigeKant < 0 && d < 45) {
      speel('fout', 0.5);
      ui.toast(
        dy > 9 ? tekst('vlucht.netMisJe') : dy < -9 ? tekst('vlucht.netMisJeGing') : tekst('vlucht.netNaastDe'),
        'mis'
      );
    }
    vorigeKant = kant;
    return;
  }
  const mid = Math.sqrt(Math.max(0, d * d - kant * kant)) < 3.5,
    i = planeState.ringsHit;
  planeState.ringsHit++;
  vorigeKant = null;
  tussen[i] = +planeState.tijd.toFixed(1);
  addMoney(mid ? 40 : 25);
  sfx.ring?.();
  if (mid) {
    planeState.midden++;
    speel('munt', 0.5);
  }
  sparks(r.x, r.y, r.z, mid ? 48 : 22);
  if (planeState.ringsHit < rings.length) {
    toonRingen();
    weg = { r, t: 0 };
    r.mesh.visible = true;
    const best = lees(VK + 'tussen-' + planeState.type, [])[i],
      v = best != null && i ? planeState.tijd - best : null;
    ui.toast(
      (mid ? tekst('vlucht.doorMidden', { e: 15 }) : tekst('vlucht.ringVan', { nr: i + 1, n: rings.length })) +
        (v === null ? '' : ' · ' + tekst(v <= 0 ? 'vlucht.voorOp' : 'vlucht.achterOp', { s: getal(Math.abs(v), 1) })),
      'ring' + i
    );
    return;
  }
  toonRingen();
  weg = { r, t: 0 };
  r.mesh.visible = true;
  finish();
}
function finish() {
  addMoney(250);
  sfx.win?.();
  const s = planeState.tijd,
    oud = planeState.best,
    nieuw = !oud || s < oud;
  if (nieuw) {
    planeState.best = s;
    try {
      localStorage.setItem(VK + planeState.type, s.toFixed(1));
    } catch {}
    bewaar(VK + 'tussen-' + planeState.type, tussen);
  }
  planeState.klaar = 1;
  if (merk) merk.hidden = true;
  if (weg) {
    weg.r.mesh.visible = false;
    weg.r.mesh.scale.setScalar(1);
    weg = null;
  }
  const rijen = Object.values(PLANE_TYPES).map(p => {
    let b = 0;
    try {
      b = +localStorage.getItem(VK + p.id) || 0;
    } catch {}
    return { naam: p.naam, tijd: b ? klok(b, 1) : tekst('vlucht.nogNiet'), ik: p.id === planeState.type };
  });
  toonUitslag({
    kop: nieuw ? tekst('vlucht.nieuwRecord') : tekst('vlucht.rondjeKlaar'),
    meta: { ringen: 1 },
    baan: tekst('vlucht.ringenIn', { n: rings.length, met: MET[planeState.type], tijd: klok(s, 1) }),
    rijen,
    tekst: `${
      !oud
        ? tekst('vlucht.eersteTijd')
        : nieuw
          ? tekst('vlucht.sneller', { s: getal(oud - s, 1) })
          : s - oud < 0.05
            ? tekst('vlucht.precies')
            : tekst('vlucht.boven', { s: getal(s - oud, 1) })
    } ${tekst('vlucht.middenKeer', { n: planeState.midden, e: 250 })}`,
    knoppen: [
      [tekst('vlucht.nogEenRonde'), () => startPlane()],
      [tekst('vlucht.landenOpHet'), () => startLanding(0)],
      [tekst('vlucht.verderVliegen'), () => opnieuw()],
    ],
  });
}
/** wijst de volgende ring aan in beeld: een bordje erboven, of een pijl aan de rand als je hem niet ziet */
function wijs(cam) {
  if (!merk) {
    merk = document.createElement('div');
    merk.id = 'vl-doel';
    merk.innerHTML = '<i></i><b></b>';
    document.getElementById('hud')?.append(merk);
  }
  const r = mik(),
    d = doel();
  if (!r || !d || planeState.klaar || plane.neer > 0 || d.d < (planeState.les ? 140 : 30)) {
    merk.hidden = true;
    return;
  }
  cam.updateMatrixWorld();
  V.set(r.x, r.y + 12, r.z).applyMatrix4(cam.matrixWorldInverse);
  const voor = V.z < 0;
  let sx = V.x,
    sy = V.y;
  // zelf projecteren met de beeldhoek en de vorm van het scherm: de projectie van de camera wordt pas later in het beeld bijgewerkt
  const w = innerWidth,
    h = innerHeight,
    f = h / 2 / Math.tan((cam.fov * GR) / 2) / Math.max(0.1, -V.z);
  let x = w / 2 + sx * f,
    y = h / 2 - sy * f;
  const buiten = !voor || x < w * 0.12 || x > w * 0.76 || y < h * 0.14 || y > h * 0.7;
  if (buiten) {
    const n = Math.hypot(sx, sy) || 1;
    sx /= n;
    sy /= n;
    if (!voor && Math.abs(sx) < 0.35) {
      sx = sx < 0 ? -1 : 1;
      sy = 0;
    }
    const k = Math.min(Math.abs((w * 0.3) / (sx || 1e-6)), Math.abs((h * 0.25) / (sy || 1e-6)));
    x = w / 2 + sx * k;
    y = h * 0.42 - sy * k;
  }
  merk.hidden = false;
  merk.classList.toggle('rand', buiten);
  merk.style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px)`;
  if (buiten) merk.firstChild.style.transform = `rotate(${Math.atan2(-sy, sx).toFixed(2)}rad)`;
  const q = Math.round(d.dh),
    t = `${Math.round(d.d / 10) * 10} m${q > 8 ? ` ↑ ${q}` : q < -8 ? ` ↓ ${-q}` : ''}`;
  if (merk.lastChild.textContent !== t) merk.lastChild.textContent = t;
}

export function planeCam(dt, cam, setFov) {
  pl.show = false; // je zit erin
  const t = PLANE_TYPES[planeState.type],
    u = tuig?.userData;
  if (!u) return;
  document.body.classList.toggle('vl-cockpit', !!pl.fp && planeState.type !== 'heli' && plane.neer <= 0);
  Q.setFromEuler(E.set(plane.roll, plane.h, plane.pitch, 'YZX'));
  if (snap) Qs.copy(Q);
  else Qs.slerp(Q, 1 - Math.exp(-dt * 3.4));
  snap = false;
  if (plane.neer > 0) {
    W.set(plane.x, plane.y, plane.z);
    cam.up.set(0, 1, 0);
    if (nuKijk) cam.position.copy(nuKijk);
    cam.lookAt(W);
    setFov(cam, 60, dt);
    return;
  }
  if (pl.fp) {
    cam.up.copy(UP.set(0, 1, 0).applyQuaternion(Q));
    cam.position.copy(V.set(...u.oog).applyQuaternion(Q)).add(grp.position);
    cam.lookAt(
      V.set(60, u.oog[1] - 2.2, 0)
        .applyQuaternion(Q)
        .add(grp.position)
    );
    cam.up.set(0, 1, 0);
    setFov(cam, 74 + (pl.nitroOn ? 8 : 0), dt);
    wijs(cam);
    return;
  }
  // van achteren: de camera komt iets later mee en de horizon kantelt voor de helft
  const extra = clamp(plane.speed / t.kruis - 1, 0, 2) * 2.2,
    k = pl.nitroOn ? Math.sin(G.time * 47) * 0.018 : 0;
  V.set(-(t.ver + extra), t.hoog, 0)
    .applyQuaternion(Qs)
    .add(grp.position);
  V.y = Math.max(V.y, ground(V.x, V.z, V.y + 2).h + 0.9);
  cam.position.copy(V);
  W.set(16, 1.4 + k, 0)
    .applyQuaternion(Qs)
    .add(grp.position);
  cam.up.copy(
    UP.set(0, 1, 0)
      .applyQuaternion(Qs)
      .lerp(V.set(0, 1, 0), 0.58)
      .normalize()
  );
  cam.lookAt(W);
  cam.up.set(0, 1, 0);
  setFov(cam, 58 + clamp((plane.speed / t.kruis - 0.8) * 15, 0, 15) + (pl.nitroOn ? 6 : 0), dt);
  wijs(cam);
}
export function planeMarkers() {
  if (!planeState.active) return [];
  const v = planeState.les?.veld;
  if (planeState.les)
    return v
      ? [RICHT - 400, RICHT - 200, 0, v.L].map((a, i) => {
          const [x, z] = opBaan(v, a);
          return { x, z, r: i === 2 ? 8 : 4, c: i === 2 ? '#ff7a1a' : '#fff', s: '#7a3a00', tx: i === 2 ? 'L' : '' };
        })
      : [];
  return rings.slice(planeState.ringsHit).map((r, i) => ({
    x: r.x,
    z: r.z,
    r: i ? 5 : 8,
    c: i ? '#fff' : '#ff7a1a',
    s: '#7a3a00',
    tx: String(planeState.ringsHit + i + 1),
  }));
}
