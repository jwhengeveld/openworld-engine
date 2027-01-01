// Zelf varen in een sloep, met een zeil dat je kunt hijsen (vaargedrag naar QusaiAlbonni/three-sails en pibvbp/sailing-school, MIT).
// Langs elk breed genoeg water liggen sloepen aan de kant. Hij is van hetzelfde model als de sloepen die rondvaren (life.js); waar je uitstapt blijft hij liggen.
import * as T from 'three';
import { G, U, CLS, ground, tegelOp, clamp, lerp, angDiff, hash2 } from '../kern/core.js';
import { STAD } from '../kern/stad.js';
import { input } from '../kern/input.js';
import { sfx } from '../geluid/audio.js';
import { ui } from '../kern/melding.js';
import { splash } from '../effect/fx.js';
import { boats, tekenSloep } from '../leven/life.js';
import { drawHuman } from '../leven/actors.js';
import { t as tekst } from '../taal/index.js';

const LANG = 3.1,
  HALF = 1.05,
  OM_DE = 240; // halve lengte en breedte van de sloep; om de hoeveel meter er een ligt
const nat = (x, z, y) => {
  const g = ground(x, z, y + 1.5);
  return !g.deck && g.c === CLS.water ? g : null;
};
const golf = (x, z, t, w) =>
  (Math.sin(x * 0.21 + t * 1.65) + Math.cos(z * 0.17 + t * 1.25) * 0.8 + Math.sin((x + z) * 0.33 - t * 2.1) * 0.35) *
  (0.012 + w * 0.03);

let plekken = null,
  mast = null,
  giek = null,
  eigen = null,
  arm = 0,
  zoekT = 0;

/** alle ligplaatsen; stand 1 is een sloep die er echt ligt */
/** de sloepen aan de kant: elke plek wordt pas uitgezocht als hij in de buurt komt, want dan pas is de oever geladen */
function zetPlekken() {
  plekken = [];
  // Vaste ligplaatsen uit stad.json (bijv. recreatiemeren zonder vaarroute zoals Henschotermeer)
  for (const [x, z, h = 0] of STAD.ligplaatsen || []) {
    plekken.push({ mx: x, mz: z, x, z, h, y: 0, vast: true, stand: 0 });
  }
  for (const [i, r] of (G.vaar || []).entries()) {
    if (r.b < 8) continue;
    const p = r.p;
    let s = OM_DE * (0.25 + hash2(i, 5) * 0.5);
    for (let k = 3; k < p.length; k += 3) {
      const dx = p[k] - p[k - 3],
        dz = p[k + 1] - p[k - 2],
        L = Math.hypot(dx, dz) || 1;
      s -= L;
      if (s > 0) continue;
      s = OM_DE;
      plekken.push({
        mx: p[k],
        mz: p[k + 1],
        y: p[k + 2],
        dx: dx / L,
        dz: dz / L,
        r: r.b / 2 + 45,
        kant: hash2(i, k) < 0.5 ? 1 : -1,
        stand: 0,
      });
    }
  }
}
function legAan(b) {
  if (b.vast) {
    const g = ground(b.x, b.z, 99);
    if (!g.deck && g.c === CLS.water) {
      b.y = g.h;
      b.stand = 1;
      return;
    }
    // Zoek direct naburig water binnen 12 m als het exacte punt net op de rand van het zand ligt
    for (let r = 1.5; r <= 12; r += 1.5)
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2,
          qx = b.x + Math.cos(a) * r,
          qz = b.z + Math.sin(a) * r,
          gw = ground(qx, qz, 99);
        if (!gw.deck && gw.c === CLS.water) {
          Object.assign(b, { x: qx, z: qz, y: gw.h, stand: 1 });
          return;
        }
      }
    b.stand = -1;
    return;
  }
  for (const kant of [b.kant, -b.kant]) {
    const nx = -b.dz * kant,
      nz = b.dx * kant,
      w = nat(b.mx, b.mz, b.y);
    if (!w) continue;
    b.y = w.h;
    for (let d = 1; d < b.r; d += 0.4) {
      if (nat(b.mx + nx * d, b.mz + nz * d, b.y)) continue;
      const wal = ground(b.mx + nx * (d + 0.8), b.mz + nz * (d + 0.8), b.y + 3),
        h = Math.atan2(-b.dz, b.dx);
      if (wal.c === CLS.water || wal.h > b.y + 1.9) break;
      // zo dicht mogelijk langs de kant, met genoeg ruimte om weg te varen
      for (let u = HALF + 0.3; u < 3 && d - u > 1; u += 0.25) {
        const x = b.mx + nx * (d - u),
          z = b.mz + nz * (d - u);
        if (past(x - nx * 0.3, z - nz * 0.3, h, b.y) && past(x, z, h, b.y)) {
          Object.assign(b, { x, z, h, stand: 1 });
          return;
        }
      }
      break;
    }
  }
  b.stand = -1;
}

const bootState = {
  active: false,
  x: 0,
  y: 0,
  z: 0,
  h: 0,
  v: 0,
  vx: 0,
  vz: 0,
  yr: 0,
  pitch: 0,
  roll: 0,
  zeil: false,
  op: 0,
  waterY: 0,
  giek: 0,
  spat: 0,
  klap: 0,
};

function bouwTuig(scene) {
  mast = new T.Group();
  mast.visible = false;
  mast.rotation.order = 'YXZ';
  const hout = new T.MeshStandardMaterial({ color: 0x9a6a3c, roughness: 0.5 }),
    doek = new T.MeshStandardMaterial({
      color: 0xf4efe2,
      roughness: 0.9,
      side: T.DoubleSide,
      emissive: 0xf4efe2,
      emissiveIntensity: 0.12,
    });
  const paal = new T.Mesh(new T.CylinderGeometry(0.035, 0.055, 5.2, 10), hout);
  paal.position.set(1.05, 2.9, 0);
  paal.castShadow = true;
  mast.add(paal);
  giek = new T.Group();
  giek.position.set(1.05, 1.35, 0);
  mast.add(giek);
  const g = new T.Mesh(new T.CylinderGeometry(0.03, 0.035, 2.9, 8).rotateZ(Math.PI / 2), hout);
  g.position.x = -1.45;
  giek.add(g);
  // het grootzeil: een driehoek die bol staat
  const N = 10,
    V = [],
    I = [],
    bol = (u, v) => 0.34 * Math.sin(Math.PI * Math.min(1, u * 1.15)) * Math.sin(Math.PI * (0.15 + v * 0.8));
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= N; i++) {
      const v = j / N,
        u = i / N;
      V.push(-0.06 - u * (1 - v) * 2.72, 0.08 + v * 3.6, bol(u, v) * (1 - v));
      if (i < N && j < N) {
        const a = j * (N + 1) + i;
        I.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1);
      }
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(V, 3));
  geo.setIndex(I);
  geo.computeVertexNormals();
  const zeil = new T.Mesh(geo, doek);
  zeil.castShadow = true;
  giek.add(zeil);
  mast.userData.zeil = zeil;
  scene.add(mast);
}

/** maakt het zeiltuig en de functie die alle sloepen aanlegt en tekent */
export function initBoot(scene) {
  bouwTuig(scene);
  G.tekenBoot = pl => {
    const b = bootState,
      cx = G.eye.x,
      cz = G.eye.z;
    if (!plekken) {
      if (!G.vaar && !STAD.ligplaatsen?.length) return;
      zetPlekken();
    }
    if (G.time > zoekT) {
      zoekT = G.time + 0.5;
      for (const q of plekken)
        if (!q.stand && Math.abs(q.mx - cx) < 170 && Math.abs(q.mz - cz) < 170 && tegelOp(q.mx, q.mz)) {
          legAan(q);
          break;
        }
    }
    for (const q of plekken)
      if (q.stand === 1 && q !== eigen && Math.abs(q.x - cx) < 320 && Math.abs(q.z - cz) < 320)
        tekenSloep(q.x, q.y + 0.02 + golf(q.x, q.z, G.time, 0.2), q.z, q.h, 0, Math.sin(G.time * 0.8 + q.x) * 0.014, 0);
    mast.visible = b.active && b.op > 0.02;
    if (!b.active) return;
    tekenSloep(b.x, b.y, b.z, b.h, b.pitch, b.roll, Math.abs(b.v));
    const c = Math.cos(b.h),
      s = -Math.sin(b.h),
      ax = -2.05,
      az = 0.28;
    if (!pl.fp) drawHuman(pl, b.x + c * ax - s * az, b.y - 0.28, b.z + s * ax + c * az, b.h, 0, 3, 0);
    if (mast.visible) {
      mast.position.set(b.x, b.y, b.z);
      mast.rotation.set(b.roll, b.h, b.pitch);
      giek.rotation.y = b.giek;
      const z = mast.userData.zeil;
      z.scale.set(1, Math.max(0.02, b.op), b.giek > 0 ? -1 : 1);
    }
  };
}

/** geeft de actie om in een sloep te stappen als er een dichtbij ligt */
export function bootThing(pl) {
  if (pl?.mode !== 'walk' || !plekken) return null;
  let best = null,
    bd = pl.swim ? 3.4 : 3.1;
  for (const q of plekken) {
    if (q.stand !== 1 || Math.abs(q.x - pl.x) > 6 || Math.abs(q.z - pl.z) > 6 || Math.abs(q.y - pl.y) > 3) continue;
    const c = Math.cos(q.h),
      s = -Math.sin(q.h),
      dx = pl.x - q.x,
      dz = pl.z - q.z,
      u = dx * c + dz * s,
      d = Math.hypot(dx - c * clamp(u, -2.4, 2.4), dz - s * clamp(u, -2.4, 2.4));
    if (d < bd) {
      bd = d;
      best = q;
    }
  }
  return best && { t: 'ding', o: { go: () => enterBoot(pl, best) }, txt: tekst('varen.instappen') };
}

function enterBoot(pl, plek) {
  eigen = plek;
  Object.assign(bootState, {
    active: true,
    x: plek.x,
    z: plek.z,
    y: plek.y,
    waterY: plek.y,
    h: plek.h,
    v: 0,
    vx: 0,
    vz: 0,
    yr: 0,
    pitch: 0,
    roll: 0,
    zeil: false,
    op: 0,
    giek: 0,
  });
  Object.assign(pl, {
    mode: 'boat',
    show: false,
    swim: false,
    x: plek.x,
    y: plek.y,
    z: plek.z,
    h: plek.h,
    yaw: plek.h - Math.PI / 2,
    vx: 0,
    vz: 0,
    vy: 0,
    v: 0,
  });
  arm = 0;
  sfx.splash?.();
}

/** hijst of strijkt het zeil als je in de boot zit */
export function toggleZeil() {
  if (!bootState.active) return false;
  bootState.zeil = !bootState.zeil;
  sfx.swoosh?.();
  ui.toast(bootState.zeil ? tekst('varen.zeilOp') : tekst('varen.zeilNeer'));
  return true;
}

/** aan wal: de dichtstbijzijnde droge plek, anders lig je in het water */
export function leaveBoot(pl) {
  const b = bootState;
  if (!b.active) return;
  b.active = false;
  mast.visible = false;
  if (eigen) Object.assign(eigen, { x: b.x, z: b.z, y: b.waterY, h: b.h });
  eigen = null;
  for (let r = 1.6; r < 5.5; r += 0.6)
    for (let i = 0; i < 16; i++) {
      const a = b.h + Math.PI / 2 + (i * Math.PI) / 8,
        x = b.x + Math.cos(a) * r,
        z = b.z - Math.sin(a) * r,
        g = ground(x, z, b.waterY + 2.5);
      if (g.c !== CLS.water && !g.deck && g.c !== CLS.building && g.h > b.waterY - 0.2 && g.h < b.waterY + 2.2) {
        Object.assign(pl, { x, z, y: g.h + 0.05, swim: false });
        return;
      }
    }
  Object.assign(pl, { x: b.x - Math.sin(b.h) * 2, z: b.z - Math.cos(b.h) * 2, y: b.waterY - 0.9, swim: true });
}

const ROMP = [
  [LANG, 0],
  [LANG * 0.6, HALF],
  [LANG * 0.6, -HALF],
  [-LANG, HALF * 0.8],
  [-LANG, -HALF * 0.8],
  [0, HALF],
  [0, -HALF],
];
/** ligt de hele romp in het water? */
function past(x, z, h, y) {
  const c = Math.cos(h),
    s = -Math.sin(h);
  for (const [u, v] of ROMP) if (!nat(x + c * u - s * v, z + s * u + c * v, y)) return false;
  return true;
}
/** kan de sloep hier varen: overal water, en geen ander schip dat steeds dichterbij komt */
function vrij(x, z, h) {
  const b = bootState;
  if (!past(x, z, h, b.waterY)) return false;
  for (const o of boats) {
    if (o.x === undefined) continue;
    const dx = x - o.x,
      dz = z - o.z,
      L = o.k === 'schip' ? 29 : LANG;
    if (Math.abs(dx) > L + 4 || Math.abs(dz) > L + 4) continue;
    const oc = Math.cos(o.h),
      os = -Math.sin(o.h);
    if (
      Math.abs(dx * oc + dz * os) < L + 1.6 &&
      Math.abs(dz * oc - dx * os) < (o.k === 'schip' ? 4.1 : HALF) + 1.1 &&
      dx * dx + dz * dz < (b.x - o.x) ** 2 + (b.z - o.z) ** 2
    )
      return false;
  }
  return true;
}

/** rekent het varen uit met motor, roer, zeil, wind en botsingen */
export function bootStep(dt, pl) {
  const b = bootState;
  if (!b.active) return;
  const wind = U.uWind.value || 0.4,
    t = G.time;
  let c = Math.cos(b.h),
    s = -Math.sin(b.h),
    vf = b.vx * c + b.vz * s,
    vs = -b.vx * s + b.vz * c;
  // het roer werkt beter met vaart; bij stilstand duwt de motor de achterkant opzij
  const stuur = -input.x,
    vaart = Math.abs(vf);
  b.yr = lerp(b.yr, stuur * (0.34 + Math.min(1, vaart / 4) * 0.5) * (vf < -0.3 ? -0.75 : 1), 1 - Math.exp(-dt * 2.6));
  const h = b.h + b.yr * dt;
  if (vrij(b.x, b.z, h)) b.h = h;
  else {
    b.yr *= 0.5;
    /* bij het wegdraaien van de kant schuift hij een stukje opzij */ for (const q of [0.06, -0.06]) {
      const x = b.x - s * q,
        z = b.z + c * q;
      if (vrij(x, z, h)) {
        b.x = x;
        b.z = z;
        b.h = h;
        break;
      }
    }
  }
  let helt = -b.yr * clamp(vaart / 8, 0, 1) * 0.16,
    f = input.y > 0 ? input.y * (input.run ? 3.6 : 2.5) : input.y * 1.7;
  b.op = clamp(b.op + (b.zeil ? dt : -dt) * 0.8, 0, 1);
  if (b.op > 0) {
    // het zeil zet zichzelf goed; hoe schuiner de wind van opzij of achter komt, hoe meer hij trekt
    const wr = 2.35 + Math.sin(t * 0.03) * 0.25,
      ws = 2.8 + wind * 9.5,
      ax = Math.cos(wr) * ws - b.vx,
      az = -Math.sin(wr) * ws - b.vz,
      sn = Math.hypot(ax, az),
      hoek = angDiff(b.h, Math.atan2(-az, ax)),
      voor = Math.PI - Math.abs(hoek),
      lij = hoek >= 0 ? -1 : 1; // voor: 0 is recht tegen de wind in
    b.giek = lerp(
      b.giek,
      lij * clamp(voor * 0.5, 0.12, 1.3) + (voor < 0.5 ? Math.sin(t * 9) * 0.12 : 0),
      1 - Math.exp(-dt * 3)
    );
    const trek = clamp((voor - 0.55) / 0.7, 0, 1) * (0.7 + 0.3 * Math.sin(clamp(voor, 0, Math.PI)));
    f += sn * 0.34 * trek * b.op;
    helt += lij * clamp(sn * 0.02 * trek * Math.sin(clamp(voor, 0, Math.PI)), 0, 0.2) * b.op;
  }
  c = Math.cos(b.h);
  s = -Math.sin(b.h);
  vf += (f - vf * 0.42 - vf * vaart * 0.05) * dt;
  vs *= Math.exp(-dt * 2.6);
  b.vx = c * vf - s * vs;
  b.vz = s * vf + c * vs;
  const nx = b.x + b.vx * dt,
    nz = b.z + b.vz * dt;
  if (vrij(nx, nz, b.h)) {
    b.x = nx;
    b.z = nz;
  } else {
    // tegen de kant: hij schampt erlangs, met de neus van de kant af
    if (vaart > 1.5 && t - b.klap > 0.8) {
      b.klap = t;
      sfx.hit?.(clamp(vaart / 12, 0.1, 0.4));
    }
    let zij = 0;
    for (const [u, v] of ROMP)
      if (!nat(nx + c * u - s * v, nz + s * u + c * v, b.waterY))
        zij += v || (nat(nx + c * u - s * 0.9, nz + s * u + c * 0.9, b.waterY) ? -0.6 : 0.6);
    const weg = zij > 0 ? -1 : 1,
      d = dt * 0.9,
      m = clamp(vf, -1.6, 1.6);
    for (const [draai, op] of [
      [0.5, 1],
      [0.5, 0],
      [0, 0],
      [-0.5, 0],
    ]) {
      const h2 = b.h - weg * draai * dt * (vf < 0 ? -1 : 1),
        x = b.x - s * weg * d + c * m * dt * op,
        z = b.z + c * weg * d + s * m * dt * op;
      if (vrij(x, z, h2)) {
        b.x = x;
        b.z = z;
        b.h = h2;
        break;
      }
    }
    const rem = Math.exp(-dt * 2.2);
    vf *= rem;
    vs *= rem;
    b.vx = c * vf - s * vs;
    b.vz = s * vf + c * vs;
  }
  const w = nat(b.x, b.z, b.waterY);
  if (w) b.waterY = lerp(b.waterY, w.h, 1 - Math.exp(-dt * 4));
  const hv = golf(b.x + c * 2, b.z + s * 2, t, wind),
    ha = golf(b.x - c * 2, b.z - s * 2, t, wind),
    hl = golf(b.x + s, b.z - c, t, wind),
    hr = golf(b.x - s, b.z + c, t, wind);
  b.y = lerp(b.y, b.waterY + (hv + ha + hl + hr) / 4 + 0.02, 1 - Math.exp(-dt * 8));
  b.pitch = lerp(b.pitch, Math.atan2(hv - ha, 4) + clamp(vf * 0.008, -0.03, 0.06), 1 - Math.exp(-dt * 5));
  b.roll = lerp(b.roll, Math.atan2(hl - hr, 2) + helt, 1 - Math.exp(-dt * 4));
  b.v = vf;
  G.boatZeil = b.zeil;
  if (vaart > 3 && t - b.spat > 0.25) {
    b.spat = t;
    splash(b.x + c * 2.8, b.waterY + 0.05, b.z + s * 2.8, 3);
  }
  Object.assign(pl, { x: b.x, y: b.y, z: b.z, h: b.h, v: b.v, vx: b.vx, vz: b.vz, steer: stuur });
}

const doel = new T.Vector3();
/** zet de camera achter de boot of op ooghoogte aan boord */
export function bootCam(dt, cam, setFov, pl) {
  const b = bootState,
    c = Math.cos(b.h),
    s = -Math.sin(b.h);
  if (!input.mouseHeld && Math.abs(b.v) > 1) pl.yaw += angDiff(pl.yaw, b.h - Math.PI / 2) * (1 - Math.exp(-dt * 1.1));
  if (pl.fp) {
    cam.position.set(b.x - c * 1.95 - s * 0.28, b.y + 1.22, b.z - s * 1.95 + c * 0.28);
    cam.rotation.set(pl.pitch, pl.yaw, 0, 'YXZ');
    setFov(cam, 70, dt);
    arm = 0;
    return;
  }
  const p = clamp(pl.pitch, -1.2, -0.12),
    D = 8.4 + Math.abs(b.v) * 0.25;
  doel.set(
    b.x + Math.sin(pl.yaw) * D * Math.cos(p),
    b.y + 1.3 - Math.sin(p) * D,
    b.z + Math.cos(pl.yaw) * D * Math.cos(p)
  );
  const g = ground(doel.x, doel.z, doel.y).h + 0.6;
  if (doel.y < g) doel.y = g;
  if (!arm) cam.position.copy(doel);
  else cam.position.lerp(doel, 1 - Math.exp(-dt * 9));
  arm = 1;
  cam.lookAt(b.x, b.y + 1.3, b.z);
  setFov(cam, 60 + Math.min(8, Math.abs(b.v)), dt);
}
