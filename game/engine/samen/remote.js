// Vloeiende 60 FPS multiplayer-spelers met echte CARLA-auto's, fietsers, lopende mensen en naambordjes.
import * as T from 'three';
import { angDiff, clamp } from '../kern/core.js';
import { STAD } from '../kern/stad.js';
import { CODE_MODES, MAX_PLAYERS_PER_ROOM, schoonNaam } from './network.js';
import { WAGENS } from '../leven/wagens.js';
import { figuren } from '../leven/mensen.js';
import { t as tekst2 } from '../taal/index.js';

const M = new T.Matrix4(),
  Q = new T.Quaternion(),
  E = new T.Euler(),
  P = new T.Vector3(),
  S1 = new T.Vector3(1, 1, 1);

// alles van een ander is onbetrouwbaar: soorten alleen uit de eigen lijsten, getallen eindig en binnen de stad
const KITS = ['', 'balk', 'taxi', 'dakkoffer', 'surfplank', 'kerstboom'];
const FIGUUR = /^[mf][a-z0-9]{2,7}$/;
// het kaartvenster met een ruime rand om buiten de stad te rijden en te vliegen
const V = STAD.venster,
  RAND = 4000;
const VAK = V ? [V.x - RAND, V.x + V.w + RAND, V.z - RAND, V.z + V.h + RAND] : [-20000, 20000, -20000, 20000];

const tekst = (v, terugval) => (typeof v === 'string' ? v : terugval);
function kleur(c, terugval) {
  return Array.isArray(c) && c.length === 3 && c.every(Number.isFinite) ? c.map(v => clamp(v, 0, 1)) : terugval;
}

/** controleert de ontvangen gegevens van een andere speler en vult veilige standaardwaarden in */
export function schoonMeta(meta) {
  const m = meta && typeof meta === 'object' ? meta : {};
  const carType = tekst(m.carType, ''),
    fig = tekst(m.fig, ''),
    color = tekst(m.color, ''),
    mode = tekst(m.mode, ''),
    kit = tekst(m.kit, '');
  return {
    name: schoonNaam(m.name),
    color: /^#[0-9a-f]{6}$/i.test(color) ? color : '#ef4444',
    carType: Object.hasOwn(WAGENS, carType) ? carType : 'leon',
    mode: CODE_MODES.includes(mode) ? mode : 'walk',
    bel: Number.isInteger(m.bel) && m.bel >= -1 && m.bel < 32 ? m.bel : -1,
    kit: KITS.includes(kit) ? kit : '',
    fig: FIGUUR.test(fig) ? fig : 'ma06',
    c1: kleur(m.c1, [0.12, 0.22, 0.48]),
    c2: kleur(m.c2, [0.04, 0.05, 0.08]),
    c3: kleur(m.c3, [0.08, 0.05, 0.02]),
  };
}

/** [x, y, z, h, speed, steer, modeCode] of null als er iets niet klopt */
export function schoonPose(pose) {
  if (!Array.isArray(pose) || pose.length < 4 || pose.length > 7) return null;
  const [x, y, z, h, speed = 0, steer = 0, code = 0] = pose;
  if (![x, y, z, h, speed, steer].every(Number.isFinite)) return null;
  if (x < VAK[0] || x > VAK[1] || z < VAK[2] || z > VAK[3] || y < -200 || y > 3000 || Math.abs(h) > 1e6) return null;
  return [
    x,
    y,
    z,
    h,
    clamp(speed, -200, 200),
    clamp(steer, -0.7, 0.7),
    Number.isInteger(code) ? CODE_MODES[code] : undefined,
  ];
}

function hexToLinear(hex) {
  return [1, 3, 5].map(i => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));
}

// het figuur onthoudt zijn houding en beweging, dus per speler hetzelfde voorwerp tot hij van kleding wisselt
function pop(p, soort, kenmerk) {
  if (p[soort]?.kenmerk !== kenmerk) p[soort] = { kenmerk, s: 1 };
  return p[soort];
}

function createNameLabel(name, color = '#38bdf8') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  // donker, rond naambordje met een dun randje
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
  ctx.fillText(String(name || tekst2('samen.speler')).slice(0, 16), 108, 66);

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
    if (!existing && this.players.size >= MAX_PLAYERS_PER_ROOM) return null;
    const cleanMeta = schoonMeta(meta);

    if (existing) {
      const labelChanged = existing.meta.name !== cleanMeta.name || existing.meta.color !== cleanMeta.color;
      existing.meta = cleanMeta;
      existing.stuk = false;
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
      x: 0,
      y: 0,
      z: 0,
      h: 0,
      tx: 0,
      ty: 0,
      tz: 0,
      th: 0,
      speed: 0,
      tSpeed: 0,
      steer: 0,
      tSteer: 0,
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
    const goed = schoonPose(pose);
    if (!goed) return;
    const p = this.players.get(peerId) || this.addOrUpdatePlayer(peerId, { name: tekst2('samen.speler') });
    if (!p) return;
    const [x, y, z, h, speed, steer, mode] = goed;

    p.brake = speed < p.tSpeed - 1.2 || Math.abs(speed) < 0.15;
    p.tx = x;
    p.ty = y;
    p.tz = z;
    p.th = h;
    p.tSpeed = speed;
    p.tSteer = steer;
    if (mode) p.mode = mode;
    p.lastSeen = performance.now();

    // Eerste update: direct plaatsen i.p.v. vanaf (0, 0, 0) aanvliegen
    if (!p.initialized) {
      p.x = x;
      p.y = y;
      p.z = z;
      p.h = h;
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
    const lx = localPlayerPos?.x ?? 0,
      ly = localPlayerPos?.y ?? 0,
      lz = localPlayerPos?.z ?? 0;

    for (const p of this.players.values()) {
      if (!p.initialized || p.stuk) {
        p.nameSprite.visible = false;
        continue;
      }
      // Grote sprong (teleporteren): direct meespringen
      if (Math.hypot(p.tx - p.x, p.tz - p.z) > 45) {
        p.x = p.tx;
        p.y = p.ty;
        p.z = p.tz;
        p.h = p.th;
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
      const dx = p.x - lx,
        dy = p.y - ly,
        dz = p.z - lz;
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
    for (const p of this.players.values()) {
      if (!p.initialized || p.stuk) continue;
      if (Math.hypot(p.x - cx, p.z - cz) > 260) continue;
      // wat er ook in de gegevens van een ander zit: het tekenen gaat door, alleen die speler valt weg
      try {
        this._teken(d, p);
      } catch (err) {
        p.stuk = true;
        p.nameSprite.visible = false;
        console.warn('[MP] speler niet getekend:', err?.message || err);
      }
    }
  }

  _teken(d, p) {
    const { zetWagen, zetMens, zetRijder, helling, contact, drawCarKit, human, biker, WAGENS, TYPES } = d;
    const fig = figuren().includes(p.meta.fig) ? p.meta.fig : 'ma06',
      { c1, c2, c3 } = p.meta;

    if (p.mode === 'car') {
      const type =
        Object.hasOwn(WAGENS, p.meta.carType) && Object.hasOwn(TYPES, p.meta.carType) ? p.meta.carType : 'leon';
      const t = TYPES[type],
        motor = t.k === 'motor';
      p.roll = motor ? helling(p, false, p.speed) : 0;
      E.set(p.roll, p.h, 0, 'YZX');
      Q.setFromEuler(E);
      P.set(p.x, p.y, p.z);
      M.compose(P, Q, S1);
      const steerVal = clamp(p.steer, -0.7, 0.7) + (p.brake ? 10 : 0);
      const isPol = p.meta.bel === 9 || p.meta.kit === 'balk';
      const lod = zetWagen(
        type,
        M,
        p.colLin,
        p.dist,
        p.nr,
        steerVal,
        motor ? 10 : isPol ? 8 : 0,
        p.meta.bel,
        Math.max(4.3, t.L),
        p
      );
      if (motor && lod >= 0 && lod < 2) {
        p.v = Math.abs(p.speed);
        zetRijder(Object.assign(pop(p, 'drv', `${fig}|motor`), { fig, c1, c2, c3 }), p, 1);
      } else if (lod === 0 && t.oog) {
        P.set(t.oog[0], t.oog[1], t.oog[2]).applyQuaternion(Q);
        const drv = Object.assign(pop(p, 'drv', `${fig}|${isPol}`), { fig, c1, c2, c3 });
        if (isPol) {
          drv.rol = 'boa';
          drv.politie = true;
          drv.t1 = [0.008, 0.022, 0.068, 0.96];
          drv.t2 = [0.007, 0.016, 0.045, 0.96];
        }
        zetMens(drv, p.x + P.x, p.y + P.y, p.z + P.z, p.h, 3, 0, 1, { auto: { oog: true }, stuur: p.steer });
      }
      contact(p.x, p.y, p.z, p.h, 0, t.L / 2 - 0.06, t.w + 0.02, 0.78);
      if (p.meta.kit)
        drawCarKit(
          { x: p.x, y: p.y, z: p.z, h: p.h, type, kit: p.meta.kit, bel: p.meta.bel, nood: isPol ? 1 : 0, state: 'ai' },
          t
        );
    } else if (p.mode === 'bike') {
      const bp = Object.assign(pop(p, 'bp', fig), {
        x: p.x,
        y: p.y,
        z: p.z,
        h: p.h,
        dist: p.dist,
        v: Math.abs(p.speed),
        lean: clamp(-p.steer * 0.4, -0.25, 0.25),
        bc: p.colLin,
        soort: 'oma',
        nr: p.nr,
        fig,
        c1,
        c2,
        c3,
      });
      biker(bp, bp.dist, bp.h, bp.lean);
    } else if (p.mode === 'walk') {
      const hp = Object.assign(pop(p, 'hp', fig), { x: p.x, y: p.y, z: p.z, h: p.h, fig, c1, c2, c3 });
      human(hp, p.x, p.y, p.z, p.h, p.ph, 0, Math.abs(p.speed));
    }
  }

  /**
   * Posities & namen voor het kaartje en de grote kaart.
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
