// Wat de rijles in de wereld neerzet: het L-bord op het dak, pijlen op de weg, stopstrepen en parkeervakken, overstekers en het oefenverkeer.
import * as T from 'three';
import { G, ground, angDiff, clamp } from '../../engine/kern/core.js';
import { haak } from '../../engine/kern/haken.js';
import { ZIJ } from '../../engine/kern/stad.js';
import { cars, makeCar, outfit, drawHuman, say } from '../../engine/leven/actors.js';
import { TYPES } from '../../engine/bouw/geo.js';
import { pl } from '../../engine/speler/player.js';
import { t as tekst } from './taal/index.js';

let groep,
  pijlen = [],
  streep,
  vak,
  lbord;
export const mensen = [],
  auto = [];
/** alles één keer bij het laden: tijdens het spelen komen er geen nieuwe materialen bij */
export function bouwBeeld(scene) {
  groep = new T.Group();
  groep.visible = false;
  scene.add(groep);
  const plat = (kleur, a) =>
    new T.MeshBasicMaterial({ color: kleur, transparent: true, opacity: a, depthWrite: false, side: T.DoubleSide });
  const v = new T.Shape();
  v.moveTo(0.9, 0);
  v.lineTo(-0.3, 0.8);
  v.lineTo(-0.7, 0.8);
  v.lineTo(0.3, 0);
  v.lineTo(-0.7, -0.8);
  v.lineTo(-0.3, -0.8);
  v.closePath();
  const pg = new T.ShapeGeometry(v).scale(1.35, 1.35, 1).rotateX(-Math.PI / 2),
    pm = plat(0x1e74e0, 0.85);
  for (let i = 0; i < 8; i++) {
    const m = new T.Mesh(pg, pm);
    m.renderOrder = 3;
    pijlen.push(m);
    groep.add(m);
  }
  const bg = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    wit = plat(0xffffff, 0.92);
  streep = new T.Mesh(bg, wit);
  streep.renderOrder = 3;
  streep.visible = false;
  groep.add(streep);
  vak = new T.Group();
  vak.visible = false;
  const geel = plat(0xffd21f, 0.95),
    vulling = plat(0xffd21f, 0.18);
  for (const [x, z, l, b, m] of [
    [0, -1.25, 5.8, 0.16, geel],
    [0, 1.25, 5.8, 0.16, geel],
    [-2.9, 0, 0.16, 2.66, geel],
    [2.9, 0, 0.16, 2.66, geel],
    [0, 0, 5.8, 2.5, vulling],
  ]) {
    const q = new T.Mesh(bg, m);
    q.scale.set(l, 1, b);
    q.position.set(x, 0, z);
    q.renderOrder = 3;
    vak.add(q);
  }
  groep.add(vak);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#0a4fa3';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#fff';
  g.font = '800 100px Overpass, Arial';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('L', 64, 70);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  const bm = new T.MeshBasicMaterial({ map: tex });
  lbord = new T.Mesh(new T.BoxGeometry(0.1, 0.34, 0.42), bm);
  lbord.visible = false;
  groep.add(lbord);
  haak('mensen', () => {
    if (!groep.visible) return;
    for (const m of mensen) drawHuman(m.h, m.h.x, m.h.y, m.h.z, m.h.h, m.ph, m.v > 0.1 ? 0 : 2, m.v);
  });
}
export const toon = aan => {
  if (groep) groep.visible = aan;
  if (!aan) {
    wisAlles();
    lbord.visible = false;
  }
};
export function zetLbord(c) {
  lbord.visible = !!c && !pl.fp;
  if (!c) return;
  const t = TYPES[c.type];
  lbord.position.set(c.x - Math.cos(c.h) * 0.25, c.y + t.H + 0.14, c.z + Math.sin(c.h) * 0.25);
  lbord.rotation.y = c.h;
}
/** pijlen op de eigen rijstrook, vanaf een paar meter voor je */
export function zetPijlen(R, s, aan, op) {
  let q = Math.ceil((s + 12) / 7) * 7;
  for (const m of pijlen) {
    m.visible = aan && q < R.lengte - 4;
    if (m.visible) {
      const p = op(R, q);
      if (m.userData.s !== q || m.userData.R !== R) {
        m.userData.y = ground(p.lx, p.lz, p.y + 2.5).h;
        m.userData.s = q;
        m.userData.R = R;
      }
      m.position.set(p.lx, m.userData.y + 0.13, p.lz);
      m.rotation.y = Math.atan2(-p.dz, p.dx);
    }
    q += 7;
  }
}
export function zetStreep(p) {
  streep.visible = !!p;
  if (!p) return;
  const b = p.e.o ? 4.5 : 3.2;
  streep.position.set(p.lx, ground(p.lx, p.lz, p.y + 2.5).h + 0.05, p.lz);
  streep.scale.set(0.5, 1, b);
  streep.rotation.y = Math.atan2(-p.dz, p.dx);
}
export function zetVak(v) {
  vak.visible = !!v;
  if (!v) return;
  vak.position.set(v.x, ground(v.x, v.z, v.y + 2.5).h + 0.07, v.z);
  vak.rotation.y = v.h;
}

// ---- mensen bij een zebrapad. Ze worden nooit aangereden: komt de auto te dicht, dan springen ze weg
export function zetOversteker(z, p) {
  const nx = -p.dz * ZIJ,
    nz = p.dx * ZIJ /* naar de rechterkant */,
    kant = Math.max(p.half, 2.6) + 0.7,
    x = p.x + nx * kant,
    zz = p.z + nz * kant;
  const m = {
    z,
    x,
    zz,
    nx: -nx,
    nz: -nz,
    breed: kant * 2,
    u: 0,
    v: 0,
    ph: Math.random() * 6,
    gaat: false,
    klaar: false,
    spring: 0,
    h: { ...outfit(), x, z: zz, y: ground(x, zz, p.y + 2.5).h, h: Math.atan2(nz, -nx) },
    y0: p.y,
  };
  mensen.push(m);
  return m;
}
export function stapMensen(dt) {
  for (let i = mensen.length - 1; i >= 0; i--) {
    const m = mensen[i],
      h = m.h;
    m.v = 0;
    if (m.gaat && !m.klaar) {
      m.v = 1.5;
      m.u = Math.min(m.breed, m.u + m.v * dt);
      if (m.u >= m.breed) {
        m.klaar = true;
        m.weg = 2.5;
      }
      h.h = Math.atan2(-m.nz, m.nx);
    }
    let x = m.x + m.nx * m.u,
      z = m.zz + m.nz * m.u;
    const d = Math.hypot(pl.x - h.x, pl.z - h.z);
    if (pl.mode === 'car' && d < 3.6 && Math.abs(pl.v) > 1.5 && m.spring <= 0) {
      m.spring = 1.2;
      const ax = h.x - pl.x,
        az = h.z - pl.z,
        l = Math.hypot(ax, az) || 1;
      m.sx = ax / l;
      m.sz = az / l;
      say(h, tekst.lijst('beeld.schrik')[(Math.random() * 3) | 0], 2);
    }
    if (m.spring > 0) {
      m.spring -= dt;
      const k = Math.sin(clamp(m.spring / 1.2, 0, 1) * Math.PI);
      x += m.sx * k * 2.6;
      z += m.sz * k * 2.6;
      m.v = 4;
    }
    m.ph += m.v * dt * 4;
    h.x = x;
    h.z = z;
    h.y = ground(x, z, m.y0 + 2.5).h;
    if (m.klaar && (m.weg -= dt) < 0 && d > 14) mensen.splice(i, 1);
  }
}

// ---- oefenverkeer: een auto die vanaf een zijweg over het kruispunt komt. Hij botst nooit zelf: staat jouw auto ervoor, dan wacht hij
export function zetKruiser(pad, v = 6) {
  if (pad.length < 2) return null;
  const [a, b] = pad,
    h = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
  let vrij = true;
  cars.near(a[0], a[1], 7, () => {
    vrij = false;
  });
  if (!vrij) return null;
  const c = makeCar({ type: 'leon', x: a[0], z: a[1], y: ground(a[0], a[1], a[2] + 2.5).h, h, state: 'racer' });
  cars.add(c);
  const q = { c, pad, i: 0, f: 0, v, vmax: v };
  auto.push(q);
  return q;
}
export function stapAuto(dt) {
  for (let i = auto.length - 1; i >= 0; i--) {
    const q = auto[i],
      c = q.c;
    if (c.state !== 'racer') {
      auto.splice(i, 1);
      continue;
    }
    const fx = Math.cos(c.h),
      fz = -Math.sin(c.h),
      dx = pl.x - c.x,
      dz = pl.z - c.z,
      f = dx * fx + dz * fz,
      z = Math.abs(dz * fx - dx * fz),
      vrij = !(f > 0 && f < 6 + q.v && z < 2.4);
    q.v += clamp((vrij ? q.vmax : 0) - q.v, -9 * dt, 2 * dt);
    let m = q.v * dt;
    while (m > 0 && q.i + 1 < q.pad.length) {
      const a = q.pad[q.i],
        b = q.pad[q.i + 1],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 0.01,
        over = (1 - q.f) * l;
      if (m < over) {
        q.f += m / l;
        m = 0;
      } else {
        m -= over;
        q.i++;
        q.f = 0;
      }
    }
    if (q.i + 1 >= q.pad.length) {
      wegAuto(c);
      auto.splice(i, 1);
      continue;
    }
    const a = q.pad[q.i],
      b = q.pad[q.i + 1];
    c.x = a[0] + (b[0] - a[0]) * q.f;
    c.z = a[1] + (b[1] - a[1]) * q.f;
    c.y = ground(c.x, c.z, c.y + 1.5).h;
    const h = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    c.h += angDiff(c.h, h) * Math.min(1, dt * 7);
    c.v = q.v;
    c.dist += q.v * dt;
    c.brake = !vrij;
    cars.move(c);
  }
}
export const wegAuto = c => {
  if (c && c !== pl.car) cars.del(c);
};
/** een stilstaande auto neerzetten, voor het parkeren tussen twee auto's */
export function zetStil(x, z, h, y) {
  const c = makeCar({ type: 'leon', x, z, y: ground(x, z, y + 2.5).h, h, state: 'park', gestolen: true });
  cars.add(c);
  auto.push({ c: { state: 'weg' } });
  stil.push(c);
  return c;
}
const stil = [];
export function wisAlles() {
  for (const q of auto) if (q.c.state === 'racer') wegAuto(q.c);
  auto.length = 0;
  for (const c of stil) wegAuto(c);
  stil.length = 0;
  mensen.length = 0;
  for (const p of pijlen) p.visible = false;
  if (streep) {
    streep.visible = false;
    vak.visible = false;
  }
}
