// Wapens, projectielen, explosies & HP voor de geheime modus en het zombiespel.
import { STAD } from '../../engine/kern/stad.js';
import { puntLamp } from '../../engine/beeld/licht.js';
import * as T from 'three';
import { haak } from '../../engine/kern/haken.js';
import { G, ground, rayWalls, clamp, lerp } from '../../engine/kern/core.js';
import { poles } from '../../engine/wereld/props.js';
import { cars, bump } from '../../engine/leven/actors.js';
import { TYPES } from '../../engine/bouw/geo.js';
import { slaOm } from '../../engine/effect/sloop.js';
import { velBomen } from '../../engine/wereld/nature.js';
import { vaten } from '../stadextra.js';
import { heatUp } from './politie.js';
import { pl } from '../../engine/speler/player.js';
import { sfx } from '../../engine/geluid/audio.js';
import { puff, sparks, splash } from '../../engine/effect/fx.js';
import { ontplof, losWiel } from '../../engine/effect/knal.js';
import { deuk, lanceer, massa } from '../../engine/speler/botsen.js';
import { ui } from '../../engine/kern/melding.js';
import { t as tekst } from './taal/index.js';
import {
  WEAPONS,
  hou,
  bouwWapens,
  tekenWapen,
  weg as wapenWeg,
  handen,
  schot,
  gat,
  stapWapens,
  wisSporen,
} from './wapens.js';
import { input } from '../../engine/kern/input.js';

export { WEAPONS };

export const combat = {
  enabled: false,
  weaponIdx: 0,
  uit: false,
  mag: [],
  extra: [],
  her: 0,
  mik: 0,
  schietT: 0,
  spreid: 0,
  hp: 100,
  maxHp: 100,
  herFactor: 1,
  dead: false,
  kills: 0,
  cd: 0,
  muzzleT: 0,
  flashT: 0,
  shots: 0,
  explosions: 0,
  hitT: 0,
  sinceHit: 9,
};

let scene = null,
  muzzleLight = null,
  zombieRayFn = null,
  zombieBlastFn = null,
  trek = false,
  wacht = false,
  terugP = 0,
  wissel = 0;
const tracers = [],
  rockets = [],
  grenades = [],
  branden = [];
const _dir = new T.Vector3(),
  _orig = new T.Vector3(),
  _p1 = new T.Vector3(),
  _p2 = new T.Vector3();
const _tracerGeo = new T.BoxGeometry(0.022, 0.022, 1);
const nu = () => WEAPONS[combat.weaponIdx];

export function setZombieHitHandlers(rayFn, blastFn) {
  zombieRayFn = rayFn;
  zombieBlastFn = blastFn;
}

export function buildCombat(sc) {
  scene = sc;
  muzzleLight = puntLamp(0xffb84d, 16, 1.5);
  scene.add(muzzleLight);
  bouwWapens(sc);
  haak('figuren', () => tekenGevecht(G.R.cam));
  G.raakAuto = raakAuto;
  G.combatAan = () => combat.enabled;
  haak('handen', () =>
    combat.enabled && !combat.uit && !combat.dead && pl.mode === 'walk' && !pl.swim && !pl.lift ? handen() : null
  );
  G.mikM = () => (gewapend() ? combat.mik : 0);
  G.mikRicht = () => gewapend() && (combat.mik > 0.05 || combat.schietT > 0);
  G.mikZoom = () => nu().zoom;
  G.mikKijker = () => gewapend() && nu().kijker && combat.mik > 0.92;
}
/** heeft de speler te voet een wapen in de hand? */
export const gewapend = () => combat.enabled && !combat.uit && !combat.dead && pl.mode === 'walk' && !pl.swim;

export function resetCombat(enable = false) {
  combat.enabled = !!enable;
  combat.maxHp = 100;
  combat.herFactor = 1; // wat je in een spel bijverdient geldt alleen voor die keer
  combat.mag = WEAPONS.map(w => w.mag);
  combat.extra = WEAPONS.map(w => w.extra);
  combat.uit = false;
  combat.her = combat.mik = combat.schietT = combat.spreid = 0;
  branden.length = 0;
  if (scene) {
    wapenWeg();
    wisSporen();
    stapWapens(0, []);
  }
  hou.uit = false;
  terugP = 0;
  wacht = false;
  combat.hp = combat.maxHp;
  combat.dead = false;
  combat.kills = 0;
  combat.cd = 0;
  combat.muzzleT = 0;
  combat.flashT = 0;
  for (const t of tracers) {
    scene?.remove(t.mesh);
    t.mesh.material?.dispose?.();
  }
  tracers.length = 0;
  rockets.length = 0;
  for (const g of grenades) scene?.remove(g.mesh);
  grenades.length = 0;
  combat.hitT = 0;
  combat.sinceHit = 9;
  if (muzzleLight) muzzleLight.intensity = 0;
  const df = document.getElementById('dmg-flash');
  if (df) df.style.opacity = '0';
  const hm = document.getElementById('hitmarker');
  if (hm) hm.style.opacity = '0';
}

/** wapen kiezen; nog een keer dezelfde toets steekt het weg */
export function selectWeapon(idx, knop = false) {
  const n = clamp(idx | 0, 0, WEAPONS.length - 1);
  if (combat.weaponIdx === n && !combat.uit) {
    if (knop) {
      combat.uit = true;
      combat.her = 0;
      sfx.wapenklik?.(0.7);
    }
    return;
  }
  combat.weaponIdx = n;
  combat.uit = false;
  wacht = false;
  combat.her = 0;
  wissel = 0.32;
  combat.cd = Math.max(combat.cd, 0.3);
  sfx.wapenklik?.(1);
}
export function cycleWeapon(dir = 1) {
  combat.uit = false;
  selectWeapon((combat.weaponIdx + dir + WEAPONS.length) % WEAPONS.length);
}

/** herladen: hagelgeweer per patroon, de rest een heel magazijn */
let leegT = -99;
export function herlaad() {
  const w = nu(),
    i = combat.weaponIdx;
  if (!combat.enabled || combat.uit || combat.dead || combat.her > 0 || combat.mag[i] >= w.mag) return false;
  if (!combat.extra[i]) {
    // leeg: meteen het beste wapen dat nog wel iets heeft, een melding hooguit af en toe
    if (combat.mag[i] > 0) return false;
    const n = [5, 2, 1, 0, 6, 4, 3].find(k => k !== i && (combat.mag[k] > 0 || combat.extra[k] > 0));
    if (n !== undefined) {
      selectWeapon(n);
      ui.toast(tekst('wapenLeeg', { leeg: w.naam, nieuw: WEAPONS[n].naam.toLowerCase() }), 'ammo');
    } else if (G.time - leegT > 12) {
      leegT = G.time;
      ui.toast(tekst('allesOp'), 'ammo');
    }
    return false;
  }
  combat.her = 0.0001;
  combat.herT = w.herlaad * combat.herFactor;
  sfx.magazijn?.(0);
  return true;
}
function stapHerladen(dt) {
  if (!(combat.her > 0)) return;
  const w = nu(),
    i = combat.weaponIdx,
    oud = combat.her;
  combat.her += dt / combat.herT;
  if (oud < 0.62 && combat.her >= 0.62) sfx.magazijn?.(w.perStuk ? 2 : 1);
  if (combat.her < 1) return;
  const n = w.perStuk ? 1 : Math.min(w.mag - combat.mag[i], combat.extra[i]);
  combat.mag[i] += n;
  combat.extra[i] -= n;
  combat.her = 0;
  if (w.perStuk && combat.mag[i] < w.mag && combat.extra[i] > 0 && !trek) herlaad();
  else if (!w.grenade) sfx.wapenklik?.(1.3);
}
/** munitie erbij, bijvoorbeeld uit een kist */
export function vulMunitie(deel = 1) {
  WEAPONS.forEach((w, i) => {
    combat.extra[i] = Math.min(w.extra * 2, combat.extra[i] + Math.ceil(w.extra * deel));
    if (!combat.mag[i]) combat.mag[i] = w.mag;
  });
}

function addTracer(a, b, colorHex, dur = 0.11) {
  if (!scene) return;
  const dist = a.distanceTo(b);
  if (dist < 3) return;
  const mat = new T.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95, depthWrite: false });
  const m = new T.Mesh(_tracerGeo, mat);
  m.scale.set(1, 1, dist);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.lookAt(b);
  scene.add(m);
  tracers.push({ mesh: m, t: dur, dur });
}

export function triggerExplosion(x, y, z, radius = 11, power = 1.0) {
  combat.explosions++;
  G.schrikMensen?.(x, z, 75);
  ontplof(x, y, z, radius, power);

  // Sloop palen & borden
  poles.near(x, z, radius, o => {
    if (o.kapot) return;
    if (o.breek) {
      const dx = o.x - x,
        dz = o.z - z,
        d = Math.hypot(dx, dz) || 1;
      slaOm(o, (dx / d) * 28, (dz / d) * 28, x, z, true);
    }
  });

  velBomen(x, z, radius * 0.62);

  // Kettingreactie vaten
  for (const v of vaten) {
    if (v.intact && Math.hypot(v.x - x, v.z - z) < radius) {
      v.timer = 0.08;
    }
  }

  // Wegduwen & lanceren auto's
  cars.near(x, z, radius + 2, c => {
    if (c.driven) return;
    const dx = c.x - x,
      dz = c.z - z,
      d = Math.hypot(dx, dz) || 1;
    if (d < radius) {
      const f = (1 - d / radius) * 22 * power;
      bump(c, (dx / d) * f, (dz / d) * f, (Math.random() - 0.5) * 4);
      deuk(c, x, z, 4 + f * 0.7);
      lanceer(c, (1 - d / radius) * 8.5 * power * Math.min(1, 1500 / massa(c.type)), (Math.random() - 0.5) * 9);
      raakAuto(c, 420 * power * (1 - d / radius), true);
    }
  });

  // De speler zelf: te voet echt gevaarlijk, in de auto vooral een dreun
  {
    const dx = pl.x - x,
      dz = pl.z - z,
      d = Math.hypot(dx, dz, (pl.y + 1 - y) * 0.8) || 1,
      k = 1 - Math.max(0, d - radius * 0.33) / (radius * 0.67);
    if (k > 0 && (pl.mode === 'walk' || pl.mode === 'car' || pl.mode === 'bike')) {
      const auto = pl.mode === 'car';
      damagePlayer((auto ? 30 : 88) * k * power, tekst('ontploffing'));
      if (auto) {
        pl.vx += (dx / d) * 7 * k;
        pl.vz += (dz / d) * 7 * k;
        pl.yr += (Math.random() - 0.5) * 2 * k;
        deuk(pl.car, x, z, 5 + 9 * k);
      }
    }
  }

  // Zombies in blast radius
  const zKills = zombieBlastFn ? zombieBlastFn(x, y, z, radius, 260 * power) : 0;
  combat.kills += zKills;

  if (G.gameMode === 'gta') {
    heatUp(0.75, tekst('meld.explosie', { stad: STAD.naam }));
    G.onSloopBonus?.(3);
  } else if (G.gameMode === 'sloop') {
    G.onSloopBonus?.(3);
  }
}

/** twee wielen die ervandoor gaan */
function wielen(c) {
  const co = Math.cos(c.h),
    si = -Math.sin(c.h);
  for (let i = 0; i < 2; i++) {
    const a = Math.random() * 6.28,
      k = i ? 1.3 : -1.3;
    losWiel(c.x + co * k, c.y + 0.5, c.z + si * k, Math.cos(a) * 7, 5 + Math.random() * 4, Math.sin(a) * 7);
  }
}
/** schade aan een auto: eerst rook, dan brand, dan een klap */
export function raakAuto(c, n, klap = false) {
  if (c.uitgebrand) return;
  c.schade = (c.schade || 0) + n;
  if (c.driven) c.schade = Math.min(c.schade, 400); // je eigen auto rookt, maar vliegt niet in brand
  if (c.schade > 210 && !branden.some(b => b.c === c)) branden.push({ c, t: 0, kl: 0 });
}
export function stapBranden(dt) {
  for (let i = branden.length - 1; i >= 0; i--) {
    const b = branden[i],
      c = b.c,
      brand = c.schade > 430 || b.t > 0,
      co = Math.cos(c.h),
      si = -Math.sin(c.h),
      x = c.x + co * 1.35,
      z = c.z + si * 1.35;
    if (Math.hypot(c.x - pl.x, c.z - pl.z) > 220) {
      branden.splice(i, 1);
      continue;
    }
    b.kl += dt;
    if (c.uitgebrand) {
      c.brandT -= dt;
      if (c.brandT <= 0) {
        branden.splice(i, 1);
        continue;
      }
    }
    const n = c.uitgebrand ? 9 : brand ? 26 : 10;
    if (Math.random() < dt * n)
      puff(
        0,
        x + (Math.random() - 0.5) * 0.9,
        c.y + 1.05,
        z + (Math.random() - 0.5) * 0.9,
        0.3,
        1.6 + Math.random(),
        0.2,
        0.34,
        2.4,
        brand || c.uitgebrand ? [0.035, 0.035, 0.04] : [0.5, 0.5, 0.52],
        0.55
      );
    if (brand && Math.random() < dt * (c.uitgebrand ? 16 : 60)) {
      const q = c.uitgebrand ? (Math.random() - 0.7) * 3 : 0;
      puff(
        5,
        x + co * q + (Math.random() - 0.5) * 1.1,
        c.y + 0.85,
        z + si * q + (Math.random() - 0.5) * 1.1,
        0,
        1.7 + Math.random() * 1.3,
        0,
        0.26 + Math.random() * 0.16,
        0.55,
        [0.8, 0.8, 0.8],
        0.85
      );
    }
    if (!brand || c.uitgebrand) continue;
    if (!b.t && c.drv && c.state === 'wreck') {
      G.uitstap?.(c);
      c.drv = null;
    }
    b.t += dt;
    if (b.t > 3.6 && !c.driven) {
      c.uitgebrand = true;
      c.brandT = 26;
      c.schade = 0;
      c.sch = [1, 1, 1, 1];
      wielen(c);
      c.col = [0.018, 0.017, 0.016];
      c.lt = 0;
      c.nood = 0;
      triggerExplosion(c.x, c.y + 0.5, c.z, 8.5, 0.95);
    }
  }
}
/** helling van de muur op de plek van inslag, uit een tweede straal ernaast */
function muurRichting(o, d, t, bereik) {
  const h = Math.hypot(d.x, d.z) || 1,
    rx = -d.z / h,
    rz = d.x / h,
    e = 0.1,
    f =
      rayWalls(
        o.x + rx * e,
        o.y,
        o.z + rz * e,
        o.x + rx * e + d.x * bereik,
        o.y + d.y * bereik,
        o.z + rz * e + d.z * bereik
      ) * bereik;
  if (Math.abs(f - t) > 1.2) return null;
  const tx = rx * e + d.x * (f - t),
    tz = rz * e + d.z * (f - t),
    l = Math.hypot(tx, tz) || 1;
  let nx = -tz / l,
    nz = tx / l;
  if (nx * d.x + nz * d.z > 0) {
    nx = -nx;
    nz = -nz;
  }
  return [nx, 0, nz];
}
function mikpunt(cam) {
  cam.getWorldPosition(_orig);
  cam.getWorldDirection(_dir);
  // begin pas ter hoogte van de speler: wat achter je staat telt niet
  const v =
    Math.max(0, (pl.x - _orig.x) * _dir.x + (pl.y + 1.4 - _orig.y) * _dir.y + (pl.z - _orig.z) * _dir.z) *
    (pl.mode === 'walk' ? 1 : 0.6);
  _orig.addScaledVector(_dir, v);
}
/** met de duim is mikken lastig: in de geheime modus trekt het schot op een aanraakscherm naar een auto of vat vlak naast het kruis */
function richtHulp(ver) {
  let best = 0.992,
    doel = null;
  const kijk = (x, y, z) => {
    const dx = x - _orig.x,
      dy = y - _orig.y,
      dz = z - _orig.z,
      d = Math.hypot(dx, dy, dz);
    if (d < 4 || d > ver) return;
    const c = (dx * _dir.x + dy * _dir.y + dz * _dir.z) / d;
    if (c > best && rayWalls(_orig.x, _orig.y, _orig.z, x, y, z) >= 0.98) {
      best = c;
      doel = [dx / d, dy / d, dz / d];
    }
  };
  const mx = _orig.x + (_dir.x * ver) / 2,
    mz = _orig.z + (_dir.z * ver) / 2;
  cars.near(mx, mz, ver / 2 + 4, c => {
    if (!c.driven && c !== pl.car && !c.uitgebrand) kijk(c.x, c.y + 0.8, c.z);
  });
  for (const v of vaten) if (v.intact) kijk(v.x, v.y + 0.5, v.z);
  if (doel) _dir.set(...doel);
}
export function fireWeapon(cam) {
  if (!combat.enabled || combat.dead || combat.uit || !cam || combat.cd > 0) return false;
  if (pl.mode === 'drone' || pl.mode === 'plane' || pl.mode === 'tram' || pl.swim) return false;
  const w = nu(),
    wi = combat.weaponIdx,
    voet = pl.mode === 'walk';
  if (!voet) {
    if (!trek) ui.toast(tekst('stapUit'), 'autoschot');
    return false;
  }
  if (!w.auto && trek) return false;
  if (combat.mag[wi] <= 0) {
    if (!trek) {
      sfx.droog?.();
      herlaad();
    }
    return false;
  }
  if (combat.her > 0) {
    if (!w.perStuk) return false;
    combat.her = 0;
  }
  // eerst het wapen omhoog, dan pas schieten
  combat.schietT = 1.5;
  if (voet && !pl.fp && hou.mik < 0.72) {
    wacht = true;
    return false;
  } // onthouden: ook één korte tik geeft straks zijn schot
  combat.cd = w.cd;
  combat.shots++;
  combat.mag[wi]--;
  sfx[w.snd]?.();
  G.shake?.(w.rocket ? 0.34 : 0.05 + w.kracht * 0.1);
  G.rumble?.(0.2 + w.kracht * 0.3, 0.3, 70);
  mikpunt(cam);
  if (G.gameMode === 'gta' && document.querySelector('.touch')) richtHulp(Math.min(w.range, 70));
  if (voet && hou.W) _p1.copy(hou.mond);
  else _p1.set(pl.x + _dir.x * 1.1, pl.y + 1.25, pl.z + _dir.z * 1.1);
  schot(w);
  const kick = ((w.terug * Math.PI) / 180) * (combat.mik > 0.5 ? 0.62 : 1);
  pl.pitch = clamp(pl.pitch + kick, -1.35, 1.2);
  pl.yaw += (Math.random() - 0.5) * kick * 0.55;
  terugP += kick;
  const spreiding =
    (w.spread * (combat.mik > 0.5 ? 0.38 : 1) + (w.ruw || 0) * (1 - combat.mik)) * (1 + combat.spreid * 1.6) +
    (pl.v > 0.5 ? 0.012 : 0);
  combat.spreid = Math.min(1, combat.spreid + (w.auto ? 0.14 : 0.4));
  if (muzzleLight && !w.grenade) {
    muzzleLight.position.copy(_p1);
    muzzleLight.color.setHex(0xffb060);
    muzzleLight.intensity = 10 + w.kracht * 12;
    combat.muzzleT = 0.05;
  }
  if (!w.grenade && !(combat.bangT > G.time)) {
    combat.bangT = G.time + 0.5;
    G.schrikMensen?.(pl.x, pl.z, 26 + w.kracht * 14);
  }

  if (w.grenade) {
    const m = new T.Mesh(G.granaatGeo, G.propM);
    m.castShadow = true;
    scene?.add(m);
    grenades.push({
      mesh: m,
      x: _p1.x,
      y: _p1.y,
      z: _p1.z,
      vx: _dir.x * 17 + (pl.vx || 0) * 0.4,
      vy: _dir.y * 15 + 5.2,
      vz: _dir.z * 17 + (pl.vz || 0) * 0.4,
      fuse: 2.2,
      dr: 0,
    });
    if (combat.extra[wi] > 0) herlaad();
    return true;
  }
  // richt vanuit de loop op het punt onder het kruis
  let ver = w.range;
  ver *= rayWalls(_orig.x, _orig.y, _orig.z, _orig.x + _dir.x * ver, _orig.y + _dir.y * ver, _orig.z + _dir.z * ver);
  if (w.rocket) {
    _p2.copy(_orig).addScaledVector(_dir, Math.max(6, ver)).sub(_p1).normalize();
    rockets.push({ x: _p1.x, y: _p1.y, z: _p1.z, vx: _p2.x * 58, vy: _p2.y * 58, vz: _p2.z * 58, life: 3.4 });
    return true;
  }
  let autoRaak = false;
  for (let i = 0; i < w.pellets; i++) {
    const a = Math.random() * 6.283,
      r = Math.sqrt(Math.random()) * spreiding,
      h = Math.hypot(_dir.x, _dir.z) || 1;
    let dx = _dir.x - (_dir.z / h) * Math.cos(a) * r,
      dy = _dir.y + Math.sin(a) * r,
      dz = _dir.z + (_dir.x / h) * Math.cos(a) * r;
    const l = Math.hypot(dx, dy, dz);
    dx /= l;
    dy /= l;
    dz /= l;
    let maxD =
        w.range *
        rayWalls(_orig.x, _orig.y, _orig.z, _orig.x + dx * w.range, _orig.y + dy * w.range, _orig.z + dz * w.range),
      soort = maxD < w.range - 0.05 ? 'muur' : '';
    if (dy < 0.02)
      for (let s = 0.6, st = 0.6; s < maxD; s += st) {
        st = Math.min(2.5, 0.4 + s * 0.06);
        const gx = _orig.x + dx * s,
          gy = _orig.y + dy * s,
          gz = _orig.z + dz * s,
          g = ground(gx, gz, gy + 1.2);
        if (gy <= g.h) {
          maxD = s - (g.h - gy) / Math.max(0.05, -dy);
          soort = g.c === 17 && !g.deck ? 'water' : 'grond';
          break;
        }
      }
    if (zombieRayFn) {
      const zh = zombieRayFn(_orig.x, _orig.y, _orig.z, dx, dy, dz, maxD, w.dmg);
      if (zh) {
        maxD = zh.d;
        soort = 'monster';
        combat.hitT = 0.16;
        sfx.tik?.(zh.killed);
        if (zh.killed) combat.kills++;
        for (let q = 0; q < 5; q++)
          puff(
            0,
            zh.x,
            zh.y,
            zh.z,
            dx * 2 + Math.random() - 0.5,
            Math.random() * 1.6,
            dz * 2 + Math.random() - 0.5,
            0.07,
            0.4,
            [0.1, 0.22, 0.06],
            0.8
          );
      }
    }
    for (const v of vaten) {
      if (!v.intact) continue;
      const vx = v.x - _orig.x,
        vy = v.y + 0.5 - _orig.y,
        vz = v.z - _orig.z,
        t = vx * dx + vy * dy + vz * dz;
      if (t > 0 && t < maxD && Math.hypot(vx - dx * t, vy - dy * t, vz - dz * t) < 0.6) {
        maxD = t;
        soort = 'vat';
        v.timer = 0.02;
        triggerExplosion(v.x, v.y, v.z, 10, 0.9);
        break;
      }
    }
    cars.near(
      _orig.x + (dx * Math.min(maxD, 60)) / 2,
      _orig.z + (dz * Math.min(maxD, 60)) / 2,
      Math.min(maxD, 60) / 2 + 4,
      c => {
        if (c.driven || c === pl.car) return;
        const t = kistRaak(c, _orig, dx, dy, dz, maxD);
        if (t === null) return;
        maxD = t;
        soort = 'auto';
        autoRaak = true;
        bump(c, dx * 0.25 * w.kracht, dz * 0.25 * w.kracht, (Math.random() - 0.5) * 0.06);
        raakAuto(c, w.dmg);
      }
    );
    if (soort !== 'auto') {
      const m = Math.min(maxD, 60);
      let beste = null,
        bt = maxD;
      poles.near(_orig.x + (dx * m) / 2, _orig.z + (dz * m) / 2, m / 2 + 2, o => {
        if (o.kapot || !o.breek) return;
        const hl = Math.hypot(dx, dz) || 1,
          px = o.x - _orig.x,
          pz = o.z - _orig.z,
          t = (px * dx + pz * dz) / hl;
        if (t < 0.5 || t / hl > bt) return;
        const y = _orig.y + (dy / hl) * t;
        if (
          y < (o.y ?? 0) ||
          y > (o.y ?? 0) + 4.6 ||
          Math.abs(-px * dz + pz * dx) / hl > Math.max(0.09, Math.min(0.35, o.r))
        )
          return;
        beste = o;
        bt = t / hl;
      });
      if (beste) {
        maxD = bt;
        soort = 'paal';
        beste.kogels = (beste.kogels || 0) + w.dmg;
        if (beste.kogels > 120) slaOm(beste, dx * 9, dz * 9, _orig.x, _orig.z, true);
      }
    }
    _p2.set(_orig.x + dx * maxD, _orig.y + dy * maxD, _orig.z + dz * maxD);
    if (i % 3 === 0) addTracer(_p1, _p2, 0xffd9a0, 0.045);
    inslag(soort, _p2, dx, dy, dz, maxD, w);
  }
  if (autoRaak) combat.hitT = 0.16;
  // de meldkamer telt per seconde, niet per kogel
  if (G.gameMode === 'gta' && !(combat.meldT > G.time)) {
    combat.meldT = G.time + 1.1;
    heatUp(
      autoRaak ? 0.26 : 0.13,
      autoRaak ? tekst('meld.beschoten', { stad: STAD.naam }) : tekst('meld.schoten'),
      true
    );
  }
  return true;
}
/** kogel tegen de kast van een auto, in de assen van de auto */
function kistRaak(c, o, dx, dy, dz, max) {
  const t = TYPES[c.type],
    co = Math.cos(c.h),
    si = -Math.sin(c.h),
    ox = o.x - c.x,
    oz = o.z - c.z,
    X = ox * co + oz * si,
    Z = -ox * si + oz * co,
    Y = o.y - c.y,
    DX = dx * co + dz * si,
    DZ = -dx * si + dz * co;
  let a = 0,
    b = max;
  for (const [p, d, lo, hi] of [
    [X, DX, -t.L / 2, t.L / 2],
    [Y, dy, 0.15, t.H],
    [Z, DZ, -t.w, t.w],
  ]) {
    if (Math.abs(d) < 1e-6) {
      if (p < lo || p > hi) return null;
      continue;
    }
    let u = (lo - p) / d,
      v = (hi - p) / d;
    if (u > v) [u, v] = [v, u];
    a = Math.max(a, u);
    b = Math.min(b, v);
    if (a > b) return null;
  }
  return a > 0.2 ? a : null;
}
function inslag(soort, p, dx, dy, dz, d, w) {
  if (soort === 'muur') {
    const n = muurRichting(_orig, { x: dx, y: dy, z: dz }, d, w.range);
    if (n) gat(p.x, p.y, p.z, ...n);
    const k = n || [-dx, 0, -dz];
    for (let q = 0; q < 4; q++)
      puff(
        0,
        p.x + k[0] * 0.05,
        p.y,
        p.z + k[2] * 0.05,
        k[0] * (0.8 + Math.random() * 1.5) + (Math.random() - 0.5),
        0.3 + Math.random() * 0.9,
        k[2] * (0.8 + Math.random() * 1.5) + (Math.random() - 0.5),
        0.05 + Math.random() * 0.05,
        0.55,
        [0.62, 0.58, 0.53],
        0.5
      );
    if (Math.random() < 0.5) sparks(p.x, p.y, p.z, 2);
    sfx.inslag?.(d);
  } else if (soort === 'grond') {
    gat(p.x, p.y + 0.01, p.z, 0, 1, 0);
    for (let q = 0; q < 4; q++)
      puff(
        0,
        p.x,
        p.y + 0.03,
        p.z,
        (Math.random() - 0.5) * 1.2,
        0.9 + Math.random() * 1.4,
        (Math.random() - 0.5) * 1.2,
        0.06,
        0.5,
        [0.42, 0.38, 0.32],
        0.5
      );
  } else if (soort === 'water') splash(p.x, p.y, p.z, 7);
  else if (soort === 'auto' || soort === 'paal') {
    sparks(p.x, p.y, p.z, 5);
    sfx.metaal?.();
  }
}

export function damagePlayer(amount, reason = '') {
  if (!combat.enabled || combat.dead) return;
  combat.hp = Math.max(0, combat.hp - amount);
  combat.flashT = 0.42;
  combat.sinceHit = 0;
  sfx.hurt?.();
  G.shake?.(clamp(amount / 28, 0.2, 0.75));
  if (combat.hp <= 0) {
    combat.dead = true;
    G.onPlayerDown?.(reason);
  }
}

export function healPlayer(amount) {
  combat.hp = Math.min(combat.maxHp, combat.hp + amount);
  sfx.ok?.();
  ui.toast(tekst('gezond', { n: amount }), 'heal');
}

export function updateCombat(dt, cam, wantFire = false) {
  if (combat.cd > 0) combat.cd = Math.max(0, combat.cd - dt);
  if (combat.muzzleT > 0) {
    combat.muzzleT -= dt;
    if (combat.muzzleT <= 0 && muzzleLight) muzzleLight.intensity = 0;
  }
  if (combat.flashT > 0) {
    combat.flashT = Math.max(0, combat.flashT - dt);
    const df = document.getElementById('dmg-flash');
    if (df) df.style.opacity = (combat.flashT * 1.45).toFixed(2);
  }
  if (combat.hitT > 0) {
    combat.hitT = Math.max(0, combat.hitT - dt);
    const hm = document.getElementById('hitmarker');
    if (hm) hm.style.opacity = combat.hitT > 0 ? '1' : '0';
  }
  // Rustige HP-regeneratie buiten gevecht in de geheime modus
  combat.sinceHit += dt;
  if (G.gameMode === 'gta' && !combat.dead && combat.sinceHit > 6 && combat.hp < combat.maxHp) {
    combat.hp = Math.min(combat.maxHp, combat.hp + dt * 3.5);
  }

  // Stuiterende granaten
  for (let i = grenades.length - 1; i >= 0; i--) {
    const g = grenades[i],
      ox = g.x,
      oz = g.z;
    g.fuse -= dt;
    g.vy -= 14 * dt;
    const nx = g.x + g.vx * dt,
      nz = g.z + g.vz * dt;
    if (rayWalls(ox, g.y, oz, nx, g.y, nz) < 0.999) {
      g.vx *= -0.35;
      g.vz *= -0.35;
      sfx.granaat?.();
    } else {
      g.x = nx;
      g.z = nz;
    }
    g.y += g.vy * dt;
    const gh = ground(g.x, g.z, g.y + 1).h + 0.035;
    if (g.y < gh) {
      if (g.vy < -1.2) sfx.granaat?.();
      g.y = gh;
      g.vy = Math.abs(g.vy) * 0.38;
      g.vx *= 0.62;
      g.vz *= 0.62;
    }
    g.dr += Math.hypot(g.vx, g.vz) * dt * 9;
    g.mesh.position.set(g.x, g.y, g.z);
    g.mesh.rotation.set(g.dr * 0.6, g.dr * 0.2, g.dr);
    if (g.fuse <= 0) {
      triggerExplosion(g.x, g.y, g.z, 9.5, 1.05);
      scene?.remove(g.mesh);
      grenades.splice(i, 1);
    }
  }

  const druk = !!wantFire || wacht;
  wacht = false;
  stapHouding(dt, cam, druk);
  if (druk && combat.enabled && !combat.dead) fireWeapon(cam);
  trek = !!wantFire && !wacht; // zolang het wapen nog omhoog komt telt de druk op de trekker nog niet

  // Tracers faden
  for (let i = tracers.length - 1; i >= 0; i--) {
    const t = tracers[i];
    t.t -= dt;
    if (t.t <= 0) {
      scene?.remove(t.mesh);
      t.mesh.material?.dispose?.();
      tracers.splice(i, 1);
    } else {
      t.mesh.material.opacity = t.t / t.dur;
    }
  }

  // RPG-raketten vliegen & ontploffen
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    r.life -= dt;
    const nx = r.x + r.vx * dt,
      ny = r.y + r.vy * dt,
      nz = r.z + r.vz * dt;
    const gh = ground(nx, nz, ny + 2).h;
    let boom = r.life <= 0 || ny <= gh + 0.15 || rayWalls(r.x, r.y, r.z, nx, ny, nz) < 0.99;
    if (!boom && zombieRayFn) {
      const sp = Math.hypot(r.vx, r.vy, r.vz) * dt;
      if (zombieRayFn(r.x, r.y, r.z, r.vx / 58, r.vy / 58, r.vz / 58, sp + 0.8, 0)) boom = true;
    }
    if (!boom) {
      cars.near(nx, nz, 2.5, c => {
        if (!c.driven && Math.abs(c.y + 0.9 - ny) < 1.3) boom = true;
      });
    }
    if (boom) {
      triggerExplosion(nx, Math.max(ny, gh), nz, 12, 1.15);
      rockets.splice(i, 1);
    } else {
      r.x = nx;
      r.y = ny;
      r.z = nz;
      for (let q = 0; q < 2; q++)
        puff(
          0,
          nx - (r.vx * dt * q) / 2,
          ny - (r.vy * dt * q) / 2,
          nz - (r.vz * dt * q) / 2,
          (Math.random() - 0.5) * 0.8,
          0.3,
          (Math.random() - 0.5) * 0.8,
          0.16,
          1.1,
          [0.8, 0.8, 0.79],
          0.5
        );
      puff(2, nx - r.vx * 0.008, ny - r.vy * 0.008, nz - r.vz * 0.008, 0, 0, 0, 0.11, 0.07, [7, 3, 0.6], 1);
    }
  }
}

/** richten, laten zakken, terugslag laten uitrollen en het wapen in de hand zetten */
function stapHouding(dt, cam, vuur) {
  const w = nu(),
    voet = gewapend(),
    wil = voet && input.aim && !(combat.her > 0 && w.kijker) ? 1 : 0;
  if (combat.schietT > 0) combat.schietT -= dt;
  if (wissel > 0) wissel -= dt;
  combat.mik = lerp(combat.mik, wil, 1 - Math.exp(-dt * 13));
  if (Math.abs(combat.mik - wil) < 0.004) combat.mik = wil;
  combat.spreid = Math.max(0, combat.spreid - dt * 2.6);
  const op = voet && (wil || combat.schietT > 0 || vuur) ? 1 : 0;
  hou.w = combat.enabled && !combat.uit && !combat.dead ? combat.weaponIdx : -1;
  hou.uit = !voet;
  hou.mik = lerp(hou.mik, op, 1 - Math.exp(-dt * 15));
  hou.her = combat.her > 0 ? Math.min(1, combat.her) : 0;
  hou.hefT = Math.max(0, wissel) / 0.32;
  hou.loop = pl.ph;
  hou.pitch = clamp(pl.pitch + (pl.fp ? 0 : 0.02), -1.1, 1.1);
  // de helft van de opslag zakt vanzelf terug
  const z = terugP * (1 - Math.exp(-dt * 7));
  terugP -= z;
  pl.pitch = clamp(pl.pitch - z * 0.72, -1.35, 1.2);
  stapHerladen(dt);
  if (!combat.her && combat.mag[combat.weaponIdx] === 0 && combat.cd <= 0 && voet) herlaad();
  stapWapens(dt, rockets);
}
/** na het tekenen van de figuren: het wapen vast aan de hand of voor de lens */
export function tekenGevecht(cam) {
  if (!combat.enabled) return;
  if (!gewapend() || (!pl.show && !pl.fp && !G.mikKijker())) {
    wapenWeg();
    return;
  }
  hou.uit = false;
  tekenWapen(pl, cam, pl.fp || G.mikKijker(), combat.mag[combat.weaponIdx] > 0);
}
