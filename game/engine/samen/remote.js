// Vloeiende 60 FPS multiplayer-spelers met echte CARLA-auto's, fietsers, lopende avatars en GTA-naamlabels.
import * as T from 'three';
import { angDiff, clamp } from '../kern/core.js';
import { CODE_MODES } from './network.js';

const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S1 = new T.Vector3(1, 1, 1);

function hexToLinear(hex) {
  if (Array.isArray(hex) && hex.length >= 3) return hex;
  const h = String(hex || '#ef4444').replace('#', '');
  const s = h.length === 6 ? h : 'ef4444';
  const c = [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
  return c.map(v => Math.pow(clamp(v, 0, 1), 2.2));
}

function createNameLabel(name, color = '#38bdf8') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  // GTA-stijl donkere pill-achtergrond met subtiele rand
  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.beginPath();
  ctx.roundRect(24, 24, 464, 80, 40);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Gekleurde stip links
  ctx.fillStyle = /^#[0-9a-f]{6}$/i.test(String(color)) ? color : '#38bdf8';
  ctx.beginPath();
  ctx.arc(76, 64, 14, 0, Math.PI * 2);
  ctx.fill();

  // Strakke witte tekst
  ctx.font = 'bold 42px Overpass, system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(name || 'Speler').slice(0, 16), 108, 66);

  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.needsUpdate = true;

  const material = new T.SpriteMaterial({
    map: texture,
    depthTest: false,
    transparent: true,
  });

  const sprite = new T.Sprite(material);
  sprite.scale.set(4.5, 1.125, 1);
  sprite.renderOrder = 25;
  return sprite;
}

/**
 * Beheert alle externe (remote) multiplayer-spelers met vloeiende 60 FPS interpolatie.
 */
export class RemotePlayersManager {
  constructor(scene) {
    this.scene = scene;
    this.players = new Map();
  }

  addOrUpdatePlayer(peerId, meta = {}) {
    const existing = this.players.get(peerId);
    const cleanMeta = {
      name: String(meta.name || 'Speler').slice(0, 16),
      color: String(meta.color || '#ef4444'),
      carType: String(meta.carType || 'leon'),
      mode: String(meta.mode || 'walk'),
      bel: typeof meta.bel === 'number' ? meta.bel : -1,
      kit: String(meta.kit || ''),
      fig: String(meta.fig || 'ma06'),
      c1: Array.isArray(meta.c1) ? meta.c1 : [.12, .22, .48],
      c2: Array.isArray(meta.c2) ? meta.c2 : [.04, .05, .08],
      c3: Array.isArray(meta.c3) ? meta.c3 : [.08, .05, .02],
    };

    if (existing) {
      const labelChanged = existing.meta.name !== cleanMeta.name || existing.meta.color !== cleanMeta.color;
      existing.meta = cleanMeta;
      existing.colLin = hexToLinear(cleanMeta.color);
      if (labelChanged) {
        this._disposeSprite(existing.nameSprite);
        existing.nameSprite = createNameLabel(cleanMeta.name, cleanMeta.color);
        this.scene.add(existing.nameSprite);
      }
      return existing;
    }

    const nameSprite = createNameLabel(cleanMeta.name, cleanMeta.color);
    nameSprite.visible = false;
    this.scene.add(nameSprite);

    const p = {
      id: peerId,
      meta: cleanMeta,
      colLin: hexToLinear(cleanMeta.color),
      nameSprite,
      x: 0, y: 0, z: 0, h: 0,
      tx: 0, ty: 0, tz: 0, th: 0,
      speed: 0, tSpeed: 0,
      steer: 0, tSteer: 0,
      mode: cleanMeta.mode || 'walk',
      dist: 0,
      ph: 0,
      brake: false,
      nr: ((peerId.split('').reduce((a, c) => a + c.charCodeAt(0), 0) % 997) / 997) * 0.998 + 0.001,
      initialized: false,
      lastSeen: performance.now(),
    };
    this.players.set(peerId, p);
    return p;
  }

  removePlayer(peerId) {
    const p = this.players.get(peerId);
    if (!p) return;
    this._disposeSprite(p.nameSprite);
    this.players.delete(peerId);
  }

  clearAll() {
    for (const id of Array.from(this.players.keys())) this.removePlayer(id);
  }

  updateTargetPose(peerId, pose) {
    let p = this.players.get(peerId);
    if (!p) p = this.addOrUpdatePlayer(peerId, { name: 'Speler' });

    const [x, y, z, h, speed = 0, steer = 0, modeCode] = pose;
    if (![x, y, z, h].every(Number.isFinite)) return;

    p.brake = speed < p.tSpeed - 1.2 || Math.abs(speed) < 0.15;
    p.tx = x; p.ty = y; p.tz = z; p.th = h;
    p.tSpeed = Number.isFinite(speed) ? speed : 0;
    p.tSteer = Number.isFinite(steer) ? clamp(steer, -0.7, 0.7) : 0;
    if (typeof modeCode === 'number' && CODE_MODES[modeCode]) p.mode = CODE_MODES[modeCode];
    p.lastSeen = performance.now();

    // Eerste update: direct plaatsen i.p.v. vanaf (0, 0, 0) aanvliegen
    if (!p.initialized) {
      p.x = x; p.y = y; p.z = z; p.h = h;
      p.speed = p.tSpeed;
      p.steer = p.tSteer;
      p.initialized = true;
    }
  }

  /**
   * Vloeiende 60 FPS exponential damping + kortste draaihoek + naamlabel-afstandscheck.
   */
  update(dt, localPlayerPos) {
    const smooth = 1 - Math.exp(-12 * dt);
    const lx = localPlayerPos?.x ?? 0, ly = localPlayerPos?.y ?? 0, lz = localPlayerPos?.z ?? 0;

    for (const p of this.players.values()) {
      if (!p.initialized) {
        p.nameSprite.visible = false;
        continue;
      }
      // Grote sprong (teleporteren): direct meespringen
      if (Math.hypot(p.tx - p.x, p.tz - p.z) > 45) {
        p.x = p.tx; p.y = p.ty; p.z = p.tz; p.h = p.th;
      } else {
        p.x += (p.tx - p.x) * smooth;
        p.y += (p.ty - p.y) * smooth;
        p.z += (p.tz - p.z) * smooth;
        p.h += angDiff(p.h, p.th) * smooth;
      }
      p.speed += (p.tSpeed - p.speed) * smooth;
      p.steer += (p.tSteer - p.steer) * smooth;
      p.dist += p.speed * dt;
      p.ph += Math.abs(p.speed) * dt * (Math.abs(p.speed) > 2.6 ? 2.5 : 4.0);

      // Naamlabel boven het voertuig/hoofd; verbergen verder dan 150 m en zacht schalen dichtbij
      const dx = p.x - lx, dy = p.y - ly, dz = p.z - lz;
      const distSq = dx * dx + dy * dy + dz * dz;
      const dist = Math.sqrt(distSq);
      const yOff = p.mode === 'car' ? 2.65 : p.mode === 'bike' ? 2.35 : 2.25;
      const sc = dist < 14 ? clamp(dist / 14, 0.34, 1) : clamp(1 + (dist - 14) / 220, 1, 1.35);
      p.nameSprite.position.set(p.x, p.y + yOff, p.z);
      p.nameSprite.scale.set(4.5 * sc, 1.125 * sc, 1);
      p.nameSprite.visible = distSq < 150 * 150;
    }
  }

  /**
   * Tekent alle zichtbare remote spelers binnen beginVloot/beginMensen van actors.js.
   */
  draw(d, cx, cz) {
    if (!this.players.size) return;
    const { zetWagen, zetMens, contact, drawCarKit, human, biker, WAGENS, TYPES } = d;

    for (const p of this.players.values()) {
      if (!p.initialized) continue;
      if (Math.hypot(p.x - cx, p.z - cz) > 260) continue;

      if (p.mode === 'car') {
        const type = WAGENS[p.meta.carType] ? p.meta.carType : 'leon';
        const t = TYPES[type];
        E.set(0, p.h, 0, 'YZX');
        Q.setFromEuler(E);
        P.set(p.x, p.y, p.z);
        M.compose(P, Q, S1);
        const steerVal = clamp(p.steer, -0.7, 0.7) + (p.brake ? 10 : 0);
        const isPol = p.meta.bel === 9 || p.meta.kit === 'balk';
        const lod = zetWagen(type, M, p.colLin, p.dist, p.nr, steerVal, isPol ? 8 : 0, p.meta.bel, Math.max(4.3, t.L), p);
        if (lod === 0 && t.oog) {
          P.set(t.oog[0], t.oog[1], t.oog[2]).applyQuaternion(Q);
          const drv = { fig: p.meta.fig, c1: p.meta.c1, c2: p.meta.c2, c3: p.meta.c3, s: 1 };
          if (isPol) { drv.rol = 'boa'; drv.politie = true; drv.t1 = [.008, .022, .068, .96]; drv.t2 = [.007, .016, .045, .96]; }
          zetMens(drv, p.x + P.x, p.y + P.y, p.z + P.z, p.h, 3, 0, 1, { auto: { oog: true }, stuur: p.steer });
        }
        contact(p.x, p.y, p.z, p.h, 0, t.L / 2 - 0.06, t.w + 0.02, 0.78);
        if (p.meta.kit) drawCarKit({ x: p.x, y: p.y, z: p.z, h: p.h, type, kit: p.meta.kit, bel: p.meta.bel, nood: isPol ? 1 : 0, state: 'ai' }, t);
      } else if (p.mode === 'bike') {
        const bp = {
          x: p.x, y: p.y, z: p.z, h: p.h, dist: p.dist, v: Math.abs(p.speed), lean: clamp(-p.steer * 0.4, -0.25, 0.25),
          bc: p.colLin, soort: 'oma', nr: p.nr, fig: p.meta.fig, c1: p.meta.c1, c2: p.meta.c2, c3: p.meta.c3, s: 1,
        };
        biker(bp, bp.dist, bp.h, bp.lean);
      } else if (p.mode === 'walk') {
        const hp = { x: p.x, y: p.y, z: p.z, h: p.h, fig: p.meta.fig, c1: p.meta.c1, c2: p.meta.c2, c3: p.meta.c3, s: 1 };
        human(hp, p.x, p.y, p.z, p.h, p.ph, 0, Math.abs(p.speed));
      }
    }
  }

  /**
   * Posities & namen voor de GTA-minimap en grote kaart.
   */
  getMinimapMarkers() {
    const out = [];
    for (const p of this.players.values()) {
      if (!p.initialized) continue;
      out.push({ id: p.id, name: p.meta.name, x: p.x, z: p.z, color: p.meta.color, mode: p.mode });
    }
    return out;
  }

  getPlayer(peerId) {
    return this.players.get(peerId) || null;
  }

  _disposeSprite(sprite) {
    if (!sprite) return;
    this.scene.remove(sprite);
    sprite.material?.map?.dispose?.();
    sprite.material?.dispose?.();
  }
}
