// Drie beeldstijlen die op elk moment in elkaar overlopen: 3D achter de speler, recht van boven en isometrische miniatuur.
// Een virtuele 3D-camera (c3) loopt altijd mee. De echte camera is een gewogen mengsel van standpunt, lens en afstand (dolly-zoom).
import * as T from 'three';
import { G, U, clamp, lerp, smooth, rayWalls, plafond } from '../kern/core.js';
import { achterBoom } from '../wereld/nature.js';
import { pl } from '../speler/player.js';
import { inside } from '../wereld/shops.js';
import { input } from '../kern/input.js';
export const VIEWS = ['3d', 'top', 'iso'],
  DUR = 1.9,
  PT = -1.02;
export const view = {
  name: '3d',
  w: [1, 0, 0],
  from: [1, 0, 0],
  t: 1,
  yT: 0,
  yI: Math.PI / 4,
  gT: 0,
  gI: Math.PI / 4,
  zT: 1,
  zI: 1,
  yaw: 0,
  intro: 0,
};
export const c3 = new T.PerspectiveCamera(62, 1, 0.12, 6500);
const F = new T.Vector3(),
  Fs = new T.Vector3(),
  back = new T.Vector3(),
  off = new T.Vector3(),
  E = new T.Euler(0, 0, 0, 'YXZ'),
  P0 = new T.Vector3(),
  Q0 = new T.Quaternion(),
  Q1 = new T.Quaternion();
let first = true,
  lead = new T.Vector3(),
  S = [0, 14, 24],
  ln = 0,
  lf = 0,
  f0 = 60;
const near = (a, ref) => a + Math.round((ref - a) / (Math.PI * 2)) * Math.PI * 2,
  ease = x => x * x * x * (x * (6 * x - 15) + 10),
  dir = (y, p, o) => o.set(Math.sin(y) * Math.cos(p), -Math.sin(p), Math.cos(y) * Math.cos(p));
/** schakelt naar beeldstijl n, meteen als now waar is; geeft false als dat niet kan */
export function setView(n, now) {
  if (!VIEWS.includes(n) || n === view.name) return false;
  const y = view.yaw;
  view.from = [...view.w];
  view.name = n;
  view.t = now ? 1 : 0;
  if (n === '3d') {
    if (pl.mode !== 'drone') {
      pl.yaw = pl.h - Math.PI / 2;
      pl.pitch = -0.12;
    }
    pl.yaw = near(pl.yaw, y);
  } else {
    pl.fp = false;
    if (n === 'top') {
      const d = near(view.gT, y) - view.gT;
      view.gT += d;
      view.yT += d;
    } else {
      const q = Math.PI / 2;
      if (view.w[2] < 0.02) view.yI = view.gI = Math.round((y - Math.PI / 4) / q) * q + Math.PI / 4;
    }
  }
  if (now) view.w = VIEWS.map(v => +(v === n));
  return true;
}
/** draait het bovenaanzicht of isometrische beeld met hoek a, geeft false in 3D */
export const turn = a => {
  if (view.name === 'top') view.gT += a;
  else if (view.name === 'iso') view.gI += a;
  else return false;
  return true;
};
/** zoomt met factor k in of uit, alleen in bovenaanzicht en isometrisch beeld */
export const zoom = k => {
  const q = view.name === 'top' ? 'zT' : 'zI';
  if (view.name === '3d') return;
  view[q] = clamp(view[q] * k, 0.55, q === 'zI' ? 4.5 : 2.6);
};
/** onthoudt de huidige camerastand en start de openingsvlucht */
export function startIntro(cam) {
  P0.copy(cam.position);
  Q0.copy(cam.quaternion);
  f0 = cam.fov;
  view.intro = 1;
}
/** muis en vinger: in de platte stijlen draait en zoomt slepen de kaart */
export function viewDrag(d) {
  if (view.name === '3d') return d;
  if (input.mouseHeld || G.mobile || input.padKijkt) {
    if (view.name === 'iso') {
      view.gI -= d.x * 0.8;
      view.yI -= d.x * 0.8;
    } else {
      view.gT -= d.x * 0.8;
      view.yT -= d.x * 0.8;
    }
    if (Math.abs(d.y) > Math.abs(d.x)) zoom(Math.exp(d.y * 0.9));
  }
  return { x: 0, y: 0 };
}
// het kijkgat gaat pas open als er een muur, dak of boom tussen jou en de kijker staat
let gat = 0,
  gatT = 0,
  zicht = false;
const KP = { x: 0, y: 0, z: 0 };
function verscholen(cam, dt) {
  if ((gatT -= dt) > 0) return zicht;
  gatT = 0.1;
  const c = cam.position,
    dik = n => {
      let k = 0;
      const vx = pl.mode === 'car' ? 1.6 : pl.mode === 'tram' ? 6 : 0,
        co = Math.cos(pl.h) * vx,
        si = -Math.sin(pl.h) * vx;
      for (const [f, y] of vx
        ? [
            [-1, 1],
            [0, 1.2],
            [1, 1],
          ]
        : [
            [0, 1.7],
            [0, 0.9],
          ])
        if (n(pl.x + co * f, pl.y + y, pl.z + si * f)) k++;
      return k;
    };
  KP.x = c.x;
  KP.y = c.y;
  KP.z = c.z;
  zicht =
    dik((x, y, z) => rayWalls(x, y, z, KP.x, KP.y, KP.z) < 1 || achterBoom(x, y, z, KP)) > 0 ||
    plafond(pl.x, pl.z, pl.y + 0.3) !== null;
  return zicht;
}
/** laat de beeldstijlen in elkaar overlopen en zet de camera voor dit beeld */
export function updateView(dt, cam) {
  if (view.t < 1) {
    view.t = Math.min(1, view.t + dt / DUR);
    const k = ease(view.t);
    view.w = VIEWS.map((v, i) => lerp(view.from[i], +(v === view.name), k));
  }
  const [w3, wt, wi] = view.w,
    tan = f => Math.tan((f * Math.PI) / 360),
    veh = pl.mode === 'car' ? 1 : pl.mode === 'tram' ? 2 : pl.mode === 'bike' ? 0.5 : 0,
    v = Math.abs(pl.v),
    k3 = 1 - Math.exp(-dt * 2);
  view.yT = lerp(view.yT, view.gT, 1 - Math.exp(-dt * 6));
  view.yI = lerp(view.yI, view.gI, 1 - Math.exp(-dt * 6));
  S[1] = lerp(S[1], (inside.on ? 7.5 : veh === 2 ? 24 : veh ? 12.5 + v * 0.6 : 9 + v * 0.5) * view.zT, k3);
  S[2] = lerp(S[2], (inside.on ? 7 : veh === 2 ? 27 : veh ? 19 + v * 0.7 : 13.5 + v * 0.5) * view.zI, k3);
  if (pl.mode === 'drone') {
    F.set(pl.dx, pl.dy, pl.dz);
  } else F.set(pl.x, pl.y + (veh === 2 ? 1.8 : 1.3), pl.z);
  lead.lerp(P.set(pl.vx, 0, pl.vz).multiplyScalar(veh ? 0.85 : 0.5), 1 - Math.exp(-dt * 1.6));
  if (first || F.distanceTo(Fs) > 30) Fs.copy(F);
  else Fs.lerp(F, 1 - Math.exp(-dt * 14));
  first = false;
  view.yaw = w3 > 0.9999 ? c3.rotation.y : c3.rotation.y * w3 + view.yT * wt + view.yI * wi;
  G.viewYaw = view.yaw;
  G.kijkNu = view.name;
  G.w3 = w3;
  G.wt = wt;
  G.wi = wi;
  let nr = 0.12,
    D = 3,
    fv,
    SS = 2;
  if (w3 > 0.9999) {
    cam.position.copy(c3.position);
    cam.quaternion.copy(c3.quaternion);
    fv = c3.fov + (G.debug || pl.mode !== 'car' || pl.fp ? 0 : smooth(12, 42, v) * 4 + (pl.nitroOn ? 2 : 0));
  } // achter het stuur geen extra kijkhoek bij snelheid: dat zoomt het hele beeld bij elk gas geven en remmen
  else {
    const y3 = c3.rotation.y,
      p3 = c3.rotation.x;
    dir(y3, p3, back);
    const D3 = Math.max(0.8, off.copy(c3.position).sub(F).dot(back));
    off.addScaledVector(back, -D3);
    const t3 = tan(c3.fov),
      tT = tan(36),
      tI = tan(8);
    const tn = Math.exp(Math.log(t3) * w3 + Math.log(tT) * wt + Math.log(tI) * wi);
    SS = Math.exp(Math.log(D3 * t3) * w3 + Math.log(S[1]) * wt + Math.log(S[2]) * wi);
    D = SS / tn;
    const pt = p3 * w3 + PT * wt - 0.6155 * wi;
    dir(view.yaw, pt, back);
    P.copy(F)
      .lerp(Fs, 1 - w3)
      .addScaledVector(lead, 1 - w3)
      .addScaledVector(off, w3 * w3);
    cam.position.copy(P).addScaledVector(back, D);
    cam.quaternion.setFromEuler(E.set(pt, view.yaw, c3.rotation.z * w3));
    fv = (Math.atan(tn) * 360) / Math.PI;
    nr = Math.max(0.12, D * 0.45 - 6);
  }
  if (view.intro > 0) {
    view.intro = Math.max(0, view.intro - dt / 2.6);
    const k = 1 - ease(view.intro);
    Q1.copy(cam.quaternion);
    P.copy(cam.position);
    cam.position.lerpVectors(P0, P, k);
    cam.quaternion.slerpQuaternions(Q0, Q1, k);
    fv = lerp(f0, fv, k);
  }
  if (G.regie) {
    G.regie(cam);
    fv = cam.fov;
    nr = 0.2;
  } // vaste camera voor foto's en filmbeelden
  const far = inside.on ? (w3 > 0.5 ? 60 : D + 14) : 6500;
  if (Math.abs(fv - cam.fov) > 0.01 || Math.abs(nr - cam.near) > nr * 0.02 || far !== cam.far) {
    const c = Math.abs(fv - lf) > 0.02 || Math.abs(nr - ln) > nr * 0.02;
    cam.fov = fv;
    cam.near = nr;
    cam.far = far;
    cam.updateProjectionMatrix();
    if (c) {
      lf = fv;
      ln = nr;
      G.fovDirty = true;
    }
  }
  // schaduwbereik om de speler heen, detailniveau en doorkijkgat volgen de stijl
  const q = G.q;
  if (w3 < 0.9999) {
    const fr = Math.max(q.far * w3, D + 120),
      a = (D - 45) / fr,
      b = (D + 45) / fr,
      lo = nr / fr + 0.01;
    G.csm.maxFar = fr;
    G.splits = {
      2: [Math.max(lo, b), 1],
      3: [Math.max(lo, D < 60 ? (D * 0.5) / fr : a), Math.max(lo + 0.02, b), 1],
      4: [
        Math.max(lo, D < 60 ? (D * 0.4) / fr : a),
        Math.max(lo + 0.02, D < 60 ? D / fr + 0.02 : D / fr),
        Math.max(lo + 0.04, b),
        1,
      ],
    }[q.cas];
  } else {
    const hAir =
      pl.mode === 'plane' || pl.mode === 'drone'
        ? clamp(q.far + Math.max(0, cam.position.y - 12) * 3.2, q.far, 720)
        : q.far;
    if (G.splits || Math.abs((G.csm?.maxFar || q.far) - hAir) > 12) {
      G.splits = null;
      G.csm.maxFar = hAir;
      G.fovDirty = true;
    }
  }
  const flat = 1 - w3;
  G.eye.copy(cam.position);
  if (flat > 0) G.eye.lerp(P.copy(F).setY(F.y + 16 + SS * 0.5), Math.min(1, flat * 3));
  G.vr = flat > 0.5 ? SS * Math.max(1, cam.aspect) * 1.15 : 0;
  U.uNear.value =
    lerp(q.near, clamp(G.vr, q.near, q.near * 1.5), flat) *
    [1, 0.85, 0.7, 0.55][G.zuinig | 0] *
    (q.simpel && flat < 0.5 && cam.position.y > 40 ? 0.05 : 1); /* hoog in de lucht zijn de platte bomen genoeg */
  U.uIso.value = wi;
  U.uTop.value = wt * 0.5;
  gat = lerp(
    gat,
    flat > 0.02 && pl.mode !== 'drone' && (inside.on || verscholen(cam, dt)) ? 1 : 0,
    1 - Math.exp(-dt * 9)
  );
  U.uCut.value = gat < 0.03 ? 0 : (inside.on ? 14 : veh === 2 ? 10 : veh ? 5.4 : 4.2) * Math.min(1, flat * 4) * gat;
  U.uKap.value = flat > 0.5 && !inside.on ? D * 0.5 : U.uCut.value > 0.01 ? 1e4 : 0;
  U.uCutY.value = F.y + (veh === 2 ? 2.4 : veh ? 1.1 : 1.0);
  G.rainK = lerp(1, clamp(SS / 9, 1, 5), flat);
}
const P = new T.Vector3();
let ring;
const C1 = new T.Color();
/** markering onder de speler in de platte stijlen: cirkel met kijkrichting */
export function buildView(scene) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.translate(64, 64);
  g.lineWidth = 7;
  g.strokeStyle = 'rgba(0,0,0,.35)';
  g.beginPath();
  g.arc(0, 0, 39, 0, 7);
  g.stroke();
  g.lineWidth = 5;
  g.strokeStyle = '#fff';
  g.beginPath();
  g.arc(0, 0, 38, 0, 7);
  g.stroke();
  g.fillStyle = '#fff';
  g.beginPath();
  g.moveTo(62, 0);
  g.lineTo(46, -11);
  g.lineTo(46, 11);
  g.fill();
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  ring = new T.Mesh(
    new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map: t,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -8,
      polygonOffsetUnits: -8,
      fog: false,
    })
  );
  ring.renderOrder = 4;
  scene.add(ring);
}
/** toont in boven- en isometrisch beeld een gekleurde ring onder de speler of het voertuig */
export function drawRing() {
  const a = Math.min(1, (1 - G.w3) * 1.5);
  ring.visible = a > 0.02 && pl.mode !== 'drone' && pl.mode !== 'tram';
  if (!ring.visible) return;
  const s = pl.mode === 'car' ? 2.9 : pl.mode === 'bike' ? 1.7 : 1.15;
  ring.scale.set(s, 1, s);
  ring.position.set(pl.x, pl.y + 0.07, pl.z);
  ring.rotation.y = pl.h;
  ring.material.opacity = a * 0.95;
  ring.material.color.copy(C1.setRGB(1, 0.3, 0.07)).multiplyScalar(1.6 + G.night * 1.5);
}
