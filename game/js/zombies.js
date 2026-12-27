// Zombie Apocalyps modus: donkere mistige nacht, golven monsters (Lopers, Sprinters, Brute Reuzen), zaklamp & medkits.
import * as T from 'three';
import { G, ground, collide, clamp } from './core.js';
import { pl } from './player.js';
import { damagePlayer, healPlayer, setZombieHitHandlers, combat } from './combat.js';
import { sfx } from './audio.js';
import { sparks, puff } from './fx.js';
import { addMoney } from './game.js';
import { ui } from './ui.js';

export const zombies = [];
export const medkits = [];
export const nukes = [];
export const zombieState = {
  active: false,
  wave: 1,
  kills: 0,
  remaining: 0,
  bestWave: +(localStorage.getItem('nieuwegein-zbest') || 0),
  gameOver: false,
};

let scene = null, flashlight = null, spawnCd = 0, wavePause = 0, groanT = 3, toSpawn = 0;
const _mats = {};

function getMats() {
  if (_mats.skin) return _mats;
  _mats.skin = new T.MeshStandardMaterial({ color: 0x5c7554, roughness: 0.9 });
  _mats.skinFast = new T.MeshStandardMaterial({ color: 0x3b3842, roughness: 0.85 });
  _mats.skinBrute = new T.MeshStandardMaterial({ color: 0x455848, roughness: 0.92 });
  _mats.coat = new T.MeshStandardMaterial({ color: 0x262d28, roughness: 0.95 });
  _mats.eyeGreen = new T.MeshBasicMaterial({ color: 0x55ff33 });
  _mats.eyeRed = new T.MeshBasicMaterial({ color: 0xff2233 });
  _mats.eyeViolet = new T.MeshBasicMaterial({ color: 0xd933ff });
  _mats.medW = new T.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.35 });
  _mats.medG = new T.MeshBasicMaterial({ color: 0x22ee66 });
  _mats.hpBg = new T.MeshBasicMaterial({ color: 0x111111 });
  _mats.hpFg = new T.MeshBasicMaterial({ color: 0xff2e4c });
  _mats.nuke = new T.MeshBasicMaterial({ color: 0xffd24a });
  return _mats;
}

const _geo = {};
function getGeo() {
  if (_geo.body) return _geo;
  _geo.body = new T.BoxGeometry(0.52, 0.72, 0.30);
  _geo.head = new T.BoxGeometry(0.34, 0.34, 0.34);
  _geo.arm = new T.BoxGeometry(0.16, 0.62, 0.16);
  _geo.leg = new T.BoxGeometry(0.19, 0.68, 0.19);
  _geo.eye = new T.BoxGeometry(0.06, 0.05, 0.04);
  _geo.medBox = new T.BoxGeometry(0.62, 0.42, 0.24);
  _geo.medCrossH = new T.BoxGeometry(0.28, 0.09, 0.28);
  _geo.medCrossV = new T.BoxGeometry(0.09, 0.28, 0.28);
  return _geo;
}

function makeZombieMesh(kind) {
  const m = getMats(), g = getGeo();
  const root = new T.Group();
  const skinMat = kind === 'brute' ? m.skinBrute : kind === 'sprinter' ? m.skinFast : m.skin;
  const eyeMat = kind === 'brute' ? m.eyeViolet : kind === 'sprinter' ? m.eyeRed : m.eyeGreen;
  const scale = kind === 'brute' ? 1.56 : kind === 'sprinter' ? 0.96 : 1.0;

  const legL = new T.Mesh(g.leg, m.coat); legL.position.set(-0.14, 0.34, 0);
  const legR = new T.Mesh(g.leg, m.coat); legR.position.set(0.14, 0.34, 0);
  const body = new T.Mesh(g.body, kind === 'sprinter' ? skinMat : m.coat); body.position.set(0, 1.04, 0);
  body.rotation.x = kind === 'sprinter' ? 0.28 : 0.12;
  const head = new T.Mesh(g.head, skinMat); head.position.set(0, 1.56, kind === 'sprinter' ? 0.12 : 0.06);
  const eyeL = new T.Mesh(g.eye, eyeMat); eyeL.position.set(-0.08, 1.59, kind === 'sprinter' ? 0.29 : 0.23);
  const eyeR = new T.Mesh(g.eye, eyeMat); eyeR.position.set(0.08, 1.59, kind === 'sprinter' ? 0.29 : 0.23);
  const armL = new T.Mesh(g.arm, skinMat); armL.position.set(-0.34, 1.24, 0.24); armL.rotation.x = -1.35;
  const armR = new T.Mesh(g.arm, skinMat); armR.position.set(0.34, 1.24, 0.24); armR.rotation.x = -1.25;

  let hpBar = null;
  if (kind === 'brute') {
    const bg = new T.Mesh(new T.BoxGeometry(1.1, 0.12, 0.06), m.hpBg);
    bg.position.set(0, 2.08, 0);
    hpBar = new T.Mesh(new T.BoxGeometry(1.04, 0.08, 0.08), m.hpFg);
    hpBar.position.set(0, 2.08, 0);
    root.add(bg, hpBar);
  }

  root.add(legL, legR, body, head, eyeL, eyeR, armL, armR);
  root.scale.setScalar(scale);
  return { root, legL, legR, armL, armR, scale, hpBar };
}

function spawnNuke(x, y, z) {
  if (!scene || nukes.length > 2) return;
  const m = getMats();
  const grp = new T.Group();
  const core = new T.Mesh(new T.SphereGeometry(0.32, 12, 10), m.nuke);
  const ring = new T.Mesh(new T.TorusGeometry(0.55, 0.06, 8, 18), m.nuke);
  grp.add(core, ring);
  grp.position.set(x, y + 0.85, z);
  scene.add(grp);
  nukes.push({ x, y, z, grp, life: 22 });
}

export function spawnZombieCar() {
  import('./actors.js').then(({ cars, makeCar }) => {
    import('./player.js').then(({ enterCar }) => {
      const c = makeCar({ type: 'patrol', col: [.10, .14, .10], x: pl.x + 2, z: pl.z + 2, y: ground(pl.x, pl.z, 2.5).h, h: pl.h, state: 'park', gestolen: true });
      cars.add(c); enterCar(c); pl.fp = false;
      ui.toast('Pantser-SUV klaar! Rijd dwars door de monsters heen!', 'zcar');
    });
  });
}

function spawnMedkit(x, y, z) {
  if (!scene || medkits.length > 8) return;
  const m = getMats(), g = getGeo();
  const grp = new T.Group();
  grp.add(
    new T.Mesh(g.medBox, m.medW),
    new T.Mesh(g.medCrossH, m.medG),
    new T.Mesh(g.medCrossV, m.medG)
  );
  grp.position.set(x, y + 0.65, z);
  scene.add(grp);
  medkits.push({ x, y, z, grp, life: 26 });
}

export function buildZombies(sc) {
  scene = sc;
  flashlight = new T.SpotLight(0xfff4d8, 0, 58, 0.52, 0.55, 1.3);
  flashlight.castShadow = false;
  scene.add(flashlight, flashlight.target);
  setZombieHitHandlers(hitZombiesRay, hitZombiesBlast);
}

export function startZombies() {
  stopZombies();
  zombieState.active = true;
  zombieState.wave = 1;
  zombieState.kills = 0;
  zombieState.gameOver = false;
  toSpawn = 8 + zombieState.wave * 4;
  zombieState.remaining = toSpawn;
  spawnCd = 0.2;
  wavePause = 0;
  groanT = 2.0;
  // Spawn 5 eerste zombies meteen voor de speler zodat gloeiende ogen direct zichtbaar zijn
  for (let i = 0; i < 5; i++) spawnOne(true);
  ui.toast(`WAVE 1 — ${zombieState.remaining} monsters in aantocht! F/Klik schieten`, 'zwave');
  sfx.zombie?.();
}

export function stopZombies() {
  zombieState.active = false;
  zombieState.gameOver = false;
  toSpawn = 0;
  for (const z of zombies) scene?.remove(z.mesh.root);
  zombies.length = 0;
  for (const mk of medkits) scene?.remove(mk.grp);
  medkits.length = 0;
  for (const nk of nukes) scene?.remove(nk.grp);
  nukes.length = 0;
  if (flashlight) flashlight.intensity = 0;
}

export function spawnOne(near = false) {
  if (!scene || zombies.length >= 24) return false;
  const r = Math.random();
  const kind = zombieState.wave >= 2 && r > 0.84 ? 'brute' : r > 0.56 ? 'sprinter' : 'loper';
  const baseHp = kind === 'brute' ? 220 : kind === 'sprinter' ? 42 : 58;
  const spd = kind === 'brute' ? 2.55 : kind === 'sprinter' ? 5.65 : 3.05;
  const waveMul = 1 + (zombieState.wave - 1) * 0.08;

  let sx = pl.x, sz = pl.z, sy = pl.y;
  for (let t = 0; t < 16; t++) {
    const a = near ? (pl.h + (Math.random() - 0.5) * 0.95) : Math.random() * Math.PI * 2;
    const d = near ? (12 + Math.random() * 14) : (24 + Math.random() * 34);
    const tx = pl.x + Math.cos(a) * d, tz = pl.z - Math.sin(a) * d;
    const g = ground(tx, tz, pl.y + 4);
    if (g.c !== 17 && Math.abs(g.h - pl.y) < 6) {
      sx = tx; sz = tz; sy = g.h; break;
    }
  }
  const mesh = makeZombieMesh(kind);
  mesh.root.position.set(sx, sy, sz);
  scene.add(mesh.root);
  zombies.push({
    x: sx, y: sy, z: sz, h: 0,
    kind, hp: baseHp * waveMul, maxHp: baseHp * waveMul, speed: spd,
    mesh, ph: Math.random() * 6.28, atkCd: 0,
    dead: false, vy: 0, vx: 0, vz: 0, deadT: 0,
  });
  return true;
}

function killZombie(z, launchVx = 0, launchVz = 0) {
  if (z.dead) return;
  z.dead = true;
  z.deadT = 0.85;
  z.vx = launchVx;
  z.vz = launchVz;
  z.vy = Math.hypot(launchVx, launchVz) > 3 ? 6.5 : 2.2;
  zombieState.kills++;
  zombieState.remaining = Math.max(0, zombieState.remaining - 1);
  addMoney(z.kind === 'brute' ? 35 : 10);
  puff(0, z.x, z.y + 1.0, z.z, 0, 0.8, 0, 0.55, 0.7, [0.22, 0.65, 0.16], 0.65);
  if (Math.random() < 0.25) spawnMedkit(z.x, z.y, z.z);
  else if (Math.random() < 0.14) spawnNuke(z.x, z.y, z.z);
}

export function hitZombiesRay(ox, oy, oz, dx, dy, dz, maxD, dmg) {
  if (!zombieState.active) return null;
  let best = null;
  for (const z of zombies) {
    if (z.dead) continue;
    const hRad = 0.58 * z.mesh.scale;
    const hMid = z.y + 0.95 * z.mesh.scale;
    const tx = z.x - ox, ty = hMid - oy, tz = z.z - oz;
    const proj = tx * dx + ty * dy + tz * dz;
    if (proj > 0.6 && proj < maxD && (!best || proj < best.d)) {
      const perp = Math.hypot(tx - dx * proj, ty - dy * proj, tz - dz * proj);
      if (perp < hRad + 0.28) {
        best = { z, d: proj, x: ox + dx * proj, y: oy + dy * proj, zPos: oz + dz * proj };
      }
    }
  }
  if (!best) return null;
  if (dmg > 0) {
    best.z.hp -= dmg;
    const killed = best.z.hp <= 0;
    if (killed) killZombie(best.z, dx * 4.5, dz * 4.5);
    return { d: best.d, x: best.x, y: best.y, z: best.zPos, killed };
  }
  return { d: best.d, x: best.x, y: best.y, z: best.zPos, killed: false };
}

export function hitZombiesBlast(x, y, z, radius, dmg) {
  if (!zombieState.active) return 0;
  let k = 0;
  for (const zo of zombies) {
    if (zo.dead) continue;
    const dx = zo.x - x, dz = zo.z - z, d = Math.hypot(dx, dz) || 1;
    if (d < radius) {
      zo.hp -= dmg * (1 - (d / radius) * 0.5);
      if (zo.hp <= 0) {
        killZombie(zo, (dx / d) * 12, (dz / d) * 12);
        k++;
      }
    }
  }
  return k;
}

export function updateZombies(dt, cam) {
  if (!zombieState.active) return;

  // Zaklamp op de camera-richting in de donkere nacht
  if (flashlight && cam) {
    const fw = cam.getWorldDirection(_fv);
    flashlight.position.set(cam.position.x, cam.position.y - 0.15, cam.position.z);
    flashlight.target.position.set(cam.position.x + fw.x * 22, cam.position.y + fw.y * 22, cam.position.z + fw.z * 22);
    flashlight.intensity = 240;
  }

  // Wave management
  if (toSpawn > 0 && zombies.filter(z => !z.dead).length < 22) {
    spawnCd -= dt;
    if (spawnCd <= 0) {
      if (spawnOne(false)) toSpawn--;
      spawnCd = 0.85;
    }
  } else if (toSpawn <= 0 && zombies.every(z => z.dead)) {
    wavePause += dt;
    if (wavePause >= 2.8) {
      wavePause = 0;
      zombieState.wave++;
      if (zombieState.wave > zombieState.bestWave) {
        zombieState.bestWave = zombieState.wave;
        try { localStorage.setItem('nieuwegein-zbest', String(zombieState.bestWave)); } catch {}
      }
      toSpawn = 8 + zombieState.wave * 4;
      zombieState.remaining = toSpawn;
      ui.toast(`WAVE ${zombieState.wave} — ${toSpawn} nieuwe monsters!`, 'zwave');
      sfx.zombie?.();
    }
  }

  groanT -= dt;
  if (groanT <= 0 && zombies.length) {
    groanT = 4.5 + Math.random() * 5;
    sfx.zombie?.();
  }

  const carSpd = pl.mode === 'car' ? Math.hypot(pl.vx, pl.vz) : 0;

  for (let i = zombies.length - 1; i >= 0; i--) {
    const z = zombies[i];
    if (z.dead) {
      z.deadT -= dt;
      z.vy -= 14 * dt;
      z.x += z.vx * dt;
      z.z += z.vz * dt;
      z.y = Math.max(ground(z.x, z.z, z.y + 1).h, z.y + z.vy * dt);
      z.mesh.root.position.set(z.x, z.y, z.z);
      z.mesh.root.rotation.x += dt * 7;
      z.mesh.root.scale.setScalar(z.mesh.scale * clamp(z.deadT / 0.85, 0.05, 1));
      if (z.deadT <= 0) { scene?.remove(z.mesh.root); zombies.splice(i, 1); }
      continue;
    }

    const dx = pl.x - z.x, dz = pl.z - z.z, dist = Math.hypot(dx, dz) || 1;
    // Aanrijden met auto!
    if (pl.mode === 'car' && carSpd > 4.5 && dist < 2.2) {
      z.hp -= z.kind === 'brute' ? 125 : 999;
      sparks(z.x, z.y + 1.0, z.z, 10);
      sfx.hit?.(0.55);
      G.shake?.(0.2);
      if (z.hp <= 0) {
        killZombie(z, pl.vx * 1.1, pl.vz * 1.1);
        combat.kills++;
        continue;
      } else {
        z.x -= (dx / dist) * 2.4;
        z.z -= (dz / dist) * 2.4;
      }
    }

    const vx = (dx / dist) * z.speed, vz = (dz / dist) * z.speed;
    const p = { x: z.x + vx * dt, z: z.z + vz * dt };
    collide(p, 0.45 * z.mesh.scale, z.y, 1.6);
    z.x = p.x; z.z = p.z;
    z.y = ground(z.x, z.z, z.y + 2).h;
    z.h = Math.atan2(dx, dz);
    z.ph += z.speed * dt * 2.6;

    const r = z.mesh;
    r.root.position.set(z.x, z.y, z.z);
    r.root.rotation.y = z.h;
    if (r.hpBar) r.hpBar.scale.x = clamp(z.hp / z.maxHp, 0.04, 1);
    r.legL.rotation.x = Math.sin(z.ph) * 0.55;
    r.legR.rotation.x = -Math.sin(z.ph) * 0.55;
    r.armL.rotation.x = -1.35 + Math.sin(z.ph + 0.6) * 0.25;
    r.armR.rotation.x = -1.25 - Math.sin(z.ph + 0.6) * 0.25;

    if (z.atkCd > 0) z.atkCd -= dt;
    if (dist < 1.9 * z.mesh.scale && z.atkCd <= 0 && !zombieState.gameOver) {
      z.atkCd = 1.05;
      if (pl.mode === 'car' && carSpd < 4.5) {
        G.shake?.(0.28);
        sfx.hit?.(0.4);
        damagePlayer(z.kind === 'brute' ? 8 : 4, 'Gegrepen!');
      } else if (pl.mode !== 'car') {
        damagePlayer(z.kind === 'brute' ? 22 : 12, 'Gegrepen door een monster!');
      }
    }
  }

  // Medkits
  for (let i = medkits.length - 1; i >= 0; i--) {
    const mk = medkits[i];
    mk.life -= dt;
    mk.grp.rotation.y += dt * 2.2;
    mk.grp.position.y = mk.y + 0.65 + Math.sin(G.time * 4 + i) * 0.14;
    if (Math.hypot(mk.x - pl.x, mk.z - pl.z) < 2.2) {
      healPlayer(25);
      scene?.remove(mk.grp);
      medkits.splice(i, 1);
    } else if (mk.life <= 0) {
      scene?.remove(mk.grp);
      medkits.splice(i, 1);
    }
  }

  // Gouden Nuke pickups (48 m sweep!)
  for (let i = nukes.length - 1; i >= 0; i--) {
    const nk = nukes[i];
    nk.life -= dt;
    nk.grp.rotation.y += dt * 2.8;
    nk.grp.children[1].rotation.x += dt * 3.2;
    if (Math.hypot(nk.x - pl.x, nk.z - pl.z) < 2.5) {
      const killed = hitZombiesBlast(nk.x, nk.y, nk.z, 48, 999);
      combat.kills += killed;
      addMoney(100);
      sfx.boom?.();
      G.shake?.(0.75);
      ui.toast(`NUKE! ${killed} monsters uitgeschakeld! +€100`, 'nuke');
      scene?.remove(nk.grp);
      nukes.splice(i, 1);
    } else if (nk.life <= 0) {
      scene?.remove(nk.grp);
      nukes.splice(i, 1);
    }
  }
}

const _fv = new T.Vector3();

export function zombieMarkers() {
  if (!zombieState.active) return [];
  return zombies.filter(z => !z.dead).map(z => ({
    x: z.x, z: z.z, r: z.kind === 'brute' ? 6.5 : 4.2,
    c: z.kind === 'brute' ? '#d933ff' : '#ff2e4c', s: '#111'
  }));
}
