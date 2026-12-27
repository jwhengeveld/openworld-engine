// Wapens, projectielen, explosies & HP voor GTA- en Zombie-modus.
import * as T from 'three';
import { G, ground, rayWalls, clamp } from './core.js';
import { poles } from './props.js';
import { cars, bump } from './actors.js';
import { slaOm } from './sloop.js';
import { vaten } from './stadextra.js';
import { heatUp } from './politie.js';
import { pl } from './player.js';
import { sfx } from './audio.js';
import { puff, sparks } from './fx.js';
import { ui } from './ui.js';

export const WEAPONS = [
  { id: 'pistol', naam: 'Pistool', key: '4', cd: 0.24, dmg: 34, range: 90, pellets: 1, spread: 0.008, color: 0xffe066, snd: 'shot' },
  { id: 'shotgun', naam: 'Shotgun', key: '5', cd: 0.72, dmg: 26, range: 46, pellets: 7, spread: 0.065, color: 0xffaa33, snd: 'shotgun' },
  { id: 'smg', naam: 'SMG', key: '6', cd: 0.085, dmg: 18, range: 78, pellets: 1, spread: 0.028, color: 0xfff08a, snd: 'smg' },
  { id: 'rpg', naam: 'RPG', key: '7', cd: 1.35, dmg: 260, range: 140, pellets: 1, spread: 0.0, color: 0xff5a1f, snd: 'rpg', rocket: true },
  { id: 'grenade', naam: 'Granaat', key: '8', cd: 1.1, dmg: 230, range: 35, pellets: 1, spread: 0.0, color: 0x33ff66, snd: 'plof', grenade: true },
];

export const combat = {
  enabled: false,
  weaponIdx: 0,
  hp: 100,
  maxHp: 100,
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

let scene = null, muzzleLight = null, zombieRayFn = null, zombieBlastFn = null;
const tracers = [], rockets = [], grenades = [];
const _grenGeo = new T.SphereGeometry(0.14, 10, 8);
const _grenMat = new T.MeshStandardMaterial({ color: 0x2f5a2f, roughness: 0.45, metalness: 0.5 });
const _dir = new T.Vector3(), _orig = new T.Vector3(), _up = new T.Vector3(0, 1, 0);
const _p1 = new T.Vector3(), _p2 = new T.Vector3(), _q = new T.Quaternion();
const _tracerGeo = new T.BoxGeometry(0.055, 0.055, 1);
const _rocketGeo = new T.CylinderGeometry(0.09, 0.11, 0.72, 8).rotateX(Math.PI / 2);
const _flameGeo = new T.ConeGeometry(0.14, 0.45, 7).rotateX(-Math.PI / 2);

export function setZombieHitHandlers(rayFn, blastFn) {
  zombieRayFn = rayFn;
  zombieBlastFn = blastFn;
}

export function buildCombat(sc) {
  scene = sc;
  muzzleLight = new T.PointLight(0xffb84d, 0, 16, 1.5);
  scene.add(muzzleLight);
}

export function resetCombat(enable = false) {
  combat.enabled = !!enable;
  combat.hp = combat.maxHp;
  combat.dead = false;
  combat.kills = 0;
  combat.cd = 0;
  combat.muzzleT = 0;
  combat.flashT = 0;
  for (const t of tracers) { scene?.remove(t.mesh); t.mesh.material?.dispose?.(); }
  tracers.length = 0;
  for (const r of rockets) { scene?.remove(r.group); }
  rockets.length = 0;
  for (const g of grenades) { scene?.remove(g.mesh); }
  grenades.length = 0;
  combat.hitT = 0;
  combat.sinceHit = 9;
  if (muzzleLight) muzzleLight.intensity = 0;
  const df = document.getElementById('dmg-flash');
  if (df) df.style.opacity = '0';
  const hm = document.getElementById('hitmarker');
  if (hm) hm.style.opacity = '0';
}

export function selectWeapon(idx) {
  const n = clamp(idx | 0, 0, WEAPONS.length - 1);
  if (combat.weaponIdx === n) return;
  combat.weaponIdx = n;
  sfx.tick?.();
}

export function cycleWeapon(dir = 1) {
  const n = (combat.weaponIdx + dir + WEAPONS.length) % WEAPONS.length;
  selectWeapon(n);
}

function addTracer(a, b, colorHex, dur = 0.11) {
  if (!scene) return;
  const dist = a.distanceTo(b);
  if (dist < 0.4) return;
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
  sfx.boom?.();
  G.shake?.(clamp(0.95 * power, 0.35, 1.0));
  G.rumble?.(0.9, 0.7, 260);
  // Vuurbal, rook en vonken
  for (let i = 0; i < 16; i++) {
    const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 6;
    puff(0, x + Math.cos(a) * 1.2, y + 0.6 + Math.random() * 1.6, z + Math.sin(a) * 1.2,
      Math.cos(a) * sp * 0.4, 2.5 + Math.random() * 5, Math.sin(a) * sp * 0.4,
      1.1 + Math.random() * 1.0, 0.8 + Math.random() * 0.7,
      i % 2 ? [1.2, 0.48, 0.08] : [0.22, 0.22, 0.24], 0.92);
  }
  sparks(x, y + 0.8, z, 36);

  // Sloop palen & borden
  poles.near(x, z, radius, o => {
    if (o.kapot) return;
    if (o.breek) {
      const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz) || 1;
      slaOm(o, (dx / d) * 28, (dz / d) * 28, x, z, true);
    }
  });

  // Kettingreactie vaten
  for (const v of vaten) {
    if (v.intact && Math.hypot(v.x - x, v.z - z) < radius) {
      v.timer = 0.08;
    }
  }

  // Wegduwen & lanceren auto's
  cars.near(x, z, radius + 2, c => {
    if (c.driven) return;
    const dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz) || 1;
    if (d < radius) {
      const f = (1 - d / radius) * 22 * power;
      bump(c, (dx / d) * f, (dz / d) * f, (Math.random() - 0.5) * 4);
    }
  });

  // Zombies in blast radius
  const zKills = zombieBlastFn ? zombieBlastFn(x, y, z, radius, 260 * power) : 0;
  combat.kills += zKills;

  if (G.gameMode === 'gta') {
    heatUp(0.75, 'Explosie gemeld in Nieuwegein!');
    G.onSloopBonus?.(3);
  } else if (G.gameMode === 'sloop') {
    G.onSloopBonus?.(3);
  }
}

export function fireWeapon(cam) {
  if (!combat.enabled || combat.dead || !cam || combat.cd > 0) return false;
  if (pl.mode === 'drone' || pl.mode === 'plane') return false;
  const w = WEAPONS[combat.weaponIdx];
  combat.cd = w.cd;
  combat.shots++;
  sfx[w.snd]?.();
  G.shake?.(w.rocket ? 0.34 : w.id === 'shotgun' ? 0.22 : 0.07);

  cam.getWorldPosition(_orig);
  cam.getWorldDirection(_dir);

  // Muzzle start iets rechts/onder de camera voor leesbare 3D-tracers
  const rightX = -_dir.z, rightZ = _dir.x;
  const rLen = Math.hypot(rightX, rightZ) || 1;
  _p1.set(
    _orig.x + _dir.x * 1.1 + (rightX / rLen) * 0.24,
    _orig.y + _dir.y * 1.1 - 0.18,
    _orig.z + _dir.z * 1.1 + (rightZ / rLen) * 0.24
  );

  if (muzzleLight) {
    muzzleLight.position.copy(_p1);
    muzzleLight.color.setHex(w.color);
    muzzleLight.intensity = w.rocket ? 26 : 16;
    combat.muzzleT = 0.065;
  }

  // Handgranaat gooien met boog en stuit
  if (w.grenade) {
    const m = new T.Mesh(_grenGeo, _grenMat);
    m.position.copy(_p1);
    scene?.add(m);
    grenades.push({
      mesh: m,
      x: _p1.x, y: _p1.y, z: _p1.z,
      vx: _dir.x * 22 + (pl.vx || 0) * 0.4,
      vy: _dir.y * 16 + 6.5,
      vz: _dir.z * 22 + (pl.vz || 0) * 0.4,
      fuse: 1.55,
    });
    return true;
  }

  // Raketwerper: vliegend 3D-projectiel
  if (w.rocket) {
    const g = new T.Group();
    const body = new T.Mesh(_rocketGeo, new T.MeshStandardMaterial({ color: 0x3b4448, metalness: 0.6, roughness: 0.4 }));
    const flame = new T.Mesh(_flameGeo, new T.MeshBasicMaterial({ color: 0xffaa22 }));
    flame.position.z = -0.52;
    g.add(body, flame);
    g.position.copy(_p1);
    g.lookAt(_p1.x + _dir.x * 10, _p1.y + _dir.y * 10, _p1.z + _dir.z * 10);
    scene?.add(g);
    rockets.push({
      group: g,
      x: _p1.x, y: _p1.y, z: _p1.z,
      vx: _dir.x * 62, vy: _dir.y * 62, vz: _dir.z * 62,
      life: 3.4,
    });
    return true;
  }

  // Hitscan kogels / shotgun pellets
  let anyCarHit = false;
  for (let i = 0; i < w.pellets; i++) {
    const sx = (Math.random() - 0.5) * w.spread;
    const sy = (Math.random() - 0.5) * w.spread;
    const sz = (Math.random() - 0.5) * w.spread;
    let dx = _dir.x + sx, dy = _dir.y + sy, dz = _dir.z + sz;
    const dl = Math.hypot(dx, dy, dz) || 1;
    dx /= dl; dy /= dl; dz /= dl;

    let maxD = w.range;
    // Grond-snijpunt inschatten (raymarch)
    const ex = _orig.x + dx * maxD, ey = _orig.y + dy * maxD, ez = _orig.z + dz * maxD;
    const wf = rayWalls(_orig.x, _orig.y, _orig.z, ex, ey, ez);
    maxD = Math.min(maxD, maxD * wf);

    // Check grond
    for (let s = 2; s < maxD; s += 2.2) {
      const gx = _orig.x + dx * s, gy = _orig.y + dy * s, gz = _orig.z + dz * s;
      if (gy <= ground(gx, gz, gy + 1.5).h) { maxD = s; break; }
    }

    let hitSomething = false;
    // 1. Zombies
    if (zombieRayFn) {
      const zh = zombieRayFn(_orig.x, _orig.y, _orig.z, dx, dy, dz, maxD, w.dmg);
      if (zh) {
        maxD = zh.d;
        hitSomething = true;
        combat.hitT = 0.16;
        sfx.tick?.();
        if (zh.killed) combat.kills++;
        sparks(zh.x, zh.y, zh.z, 6);
      }
    }

    // 2. Exploderende vaten
    for (const v of vaten) {
      if (!v.intact) continue;
      const vx = v.x - _orig.x, vy = (v.y + 0.5) - _orig.y, vz = v.z - _orig.z;
      const proj = vx * dx + vy * dy + vz * dz;
      if (proj > 0 && proj < maxD) {
        const perp = Math.hypot(vx - dx * proj, vy - dy * proj, vz - dz * proj);
        if (perp < 0.72) {
          maxD = proj;
          hitSomething = true;
          v.timer = 0.02;
          triggerExplosion(v.x, v.y, v.z, 10, 0.9);
          break;
        }
      }
    }

    // 3. Straatpalen / verkeersborden
    if (!hitSomething) {
      poles.near(_orig.x + dx * Math.min(maxD, 45), _orig.z + dz * Math.min(maxD, 45), 45, o => {
        if (o.kapot || !o.breek) return;
        const px = o.x - _orig.x, pz = o.z - _orig.z;
        const hLen = Math.hypot(dx, dz) || 1;
        const proj = (px * dx + pz * dz) / hLen;
        if (proj > 1 && proj < maxD) {
          const hy = _orig.y + (dy / hLen) * proj;
          if (hy >= (o.y ?? 0) && hy <= (o.y ?? 0) + 4.8) {
            const perp = Math.hypot(px - (dx / hLen) * proj, pz - (dz / hLen) * proj);
            if (perp < Math.max(0.42, o.r + 0.25)) {
              slaOm(o, dx * 22, dz * 22, _orig.x, _orig.z, true);
              sparks(o.x, hy, o.z, 8);
            }
          }
        }
      });
    }

    // 4. Auto's
    cars.near(_orig.x + dx * Math.min(maxD, 50), _orig.z + dz * Math.min(maxD, 50), 50, c => {
      if (c.driven) return;
      const cx = c.x - _orig.x, cy = (c.y + 0.85) - _orig.y, cz = c.z - _orig.z;
      const proj = cx * dx + cy * dy + cz * dz;
      if (proj > 1.5 && proj < maxD) {
        const perp = Math.hypot(cx - dx * proj, cy - dy * proj, cz - dz * proj);
        if (perp < 1.35) {
          maxD = proj;
          hitSomething = true;
          anyCarHit = true;
          bump(c, dx * (w.id === 'shotgun' ? 3.2 : 1.6), dz * (w.id === 'shotgun' ? 3.2 : 1.6), (Math.random() - 0.5) * 0.4);
          sparks(c.x, c.y + 0.9, c.z, 8);
        }
      }
    });

    _p2.set(_orig.x + dx * maxD, _orig.y + dy * maxD, _orig.z + dz * maxD);
    addTracer(_p1, _p2, w.color, w.id === 'smg' ? 0.07 : 0.11);
    if (!hitSomething && maxD < w.range - 0.5) sparks(_p2.x, _p2.y, _p2.z, 4);
  }

  if (anyCarHit) { combat.hitT = 0.16; sfx.tick?.(); }
  if (G.gameMode === 'gta' && (anyCarHit || combat.shots % 4 === 1)) {
    heatUp(anyCarHit ? 0.35 : 0.16, anyCarHit ? 'Auto beschoten in Nieuwegein!' : 'Schietpartij gemeld!');
  }
  return true;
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
  ui.toast(`+${amount} HP hersteld!`, 'heal');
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
  // Rustige HP-regeneratie buiten gevecht in GTA-modus
  combat.sinceHit += dt;
  if (G.gameMode === 'gta' && !combat.dead && combat.sinceHit > 6 && combat.hp < combat.maxHp) {
    combat.hp = Math.min(combat.maxHp, combat.hp + dt * 3.5);
  }

  // Stuiterende granaten
  for (let i = grenades.length - 1; i >= 0; i--) {
    const g = grenades[i];
    g.fuse -= dt;
    g.vy -= 18 * dt;
    g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt;
    const gh = ground(g.x, g.z, g.y + 1.5).h + 0.14;
    if (g.y < gh) { g.y = gh; g.vy = Math.abs(g.vy) * 0.45; g.vx *= 0.7; g.vz *= 0.7; }
    g.mesh.position.set(g.x, g.y, g.z);
    g.mesh.rotation.x += dt * 9;
    if (g.fuse <= 0) {
      triggerExplosion(g.x, g.y, g.z, 11.5, 1.1);
      scene?.remove(g.mesh);
      grenades.splice(i, 1);
    }
  }

  if (wantFire && combat.enabled && !combat.dead) fireWeapon(cam);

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
    const nx = r.x + r.vx * dt, ny = r.y + r.vy * dt, nz = r.z + r.vz * dt;
    const gh = ground(nx, nz, ny + 2).h;
    let boom = r.life <= 0 || ny <= gh + 0.15 || rayWalls(r.x, r.y, r.z, nx, ny, nz) < 0.99;
    if (!boom && zombieRayFn) {
      const sp = Math.hypot(r.vx, r.vy, r.vz) * dt;
      if (zombieRayFn(r.x, r.y, r.z, r.vx / 62, r.vy / 62, r.vz / 62, sp + 0.8, 0)) boom = true;
    }
    if (!boom) {
      cars.near(nx, nz, 2.5, c => { if (!c.driven && Math.abs(c.y + 0.9 - ny) < 1.3) boom = true; });
    }
    if (boom) {
      triggerExplosion(nx, Math.max(ny, gh), nz, 12, 1.15);
      scene?.remove(r.group);
      rockets.splice(i, 1);
    } else {
      r.x = nx; r.y = ny; r.z = nz;
      r.group.position.set(nx, ny, nz);
      puff(0, nx, ny, nz, (Math.random() - 0.5) * 0.8, 0.3, (Math.random() - 0.5) * 0.8, 0.36, 0.55, [0.85, 0.85, 0.82], 0.5);
    }
  }
}
