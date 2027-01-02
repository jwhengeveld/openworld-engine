// Verkeer, fietsers en mensen elk beeld in de tekenlijsten zetten, met lampen, schaduwvlekken en tekstwolkjes.
import { LAND } from '../kern/land.js';
import { koppen, LAMP_Y } from '../wereld/lichtmast.js';
import { roep } from '../kern/haken.js';
import * as T from 'three';
import { Veel, G, clamp, collide, ground } from '../kern/core.js';
import { TYPES } from '../bouw/geo.js';
import { beginContact, contact, eindContact } from '../beeld/contact.js';
import { season, droogte } from '../beeld/sky.js';
import { beginMensen, zetMens, eindMensen } from './mensen.js';
import { helling, zetRijder } from './motorrijder.js';
import { WAGENS, beginVloot, zetWagen, zetBinnenkant, eindVloot } from './wagens.js';
import { bouwZwaailicht, beginZwaai, telZwaai, eindZwaai } from './zwaailicht.js';
import { puff } from '../effect/fx.js';
import { inside } from '../wereld/shops.js';
import { drawBird, drawCarKit, drawLife, flushLife, clearKits, drawKit } from './life.js';
import { drawTrams } from '../ov/tram.js';
import { drawTreinen } from '../ov/trein.js';
import { lights, phase, buildLights } from '../wereld/net.js';
import { opVak } from '../wereld/vakken.js';
import { cars, people, riders, cx, cz, fx, fz } from './actors.js';
import { meest } from '../beeld/schraal.js';
import { magPraten, rustig } from '../kern/rustig.js';
import { maakAgent, maakBestuurder, loose } from './autos.js';

const M = new T.Matrix4(),
  Q = new T.Quaternion(),
  E = new T.Euler(),
  P = new T.Vector3(),
  S1 = new T.Vector3(1, 1, 1);
let beams,
  bulbs,
  fietslicht,
  LT = [];

// ---------- tekenen
const Sh = new T.Vector3(1, 1, 1);
const put = (im, x, y, z, h, pitch = 0, roll = 0, s) => {
  E.set(roll, h, pitch, 'YZX');
  Q.setFromEuler(E);
  P.set(x, y, z);
  M.compose(P, Q, s || S1);
  M.toArray(im.A, im.n * 16);
  return im.n++;
};
const near = [],
  drvCars = [],
  motoren = [];
/** lichtvlekken en lampjes: niet belicht, alleen kleur */
const licht = (vk, fk, uniforms, o) =>
  new T.ShaderMaterial({
    uniforms,
    vertexShader:
      `${vk} void main(){ u=uv; ${vk ? 'c=iKl;' : ''} gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }`.replace(
        'void main',
        'varying vec2 u; void main'
      ),
    fragmentShader: fk,
    ...o,
  });
/** de lichtvlek voor de koplampen, de lampen van de verkeerslichten (lampen: waar ze hangen) en de fietslampjes */
export function bouwLampen(scene, lampen) {
  LT = lampen;
  bouwZwaailicht(scene);
  opVak.push((v, P) => {
    if (v.lichten || !P.heeft('i_verkeerslicht')) return;
    v.lichten = true; // die paar kruispunten blijven, ook als het vak weg is
    const q = P.punten('i_verkeerslicht'),
      Q = new Float32Array((q.length / 4) * 5);
    for (let i = 0, o = 0; i < q.length; i += 4, o += 5) Q.set([q[i], q[i + 2], q[i + 1], q[i + 3], 1], o);
    LT.push(...buildLights(Q));
  });
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d'),
    gr = g.createRadialGradient(20, 32, 2, 34, 32, 60);
  gr.addColorStop(0, 'rgba(255,240,205,.9)');
  gr.addColorStop(0.4, 'rgba(255,236,195,.32)');
  gr.addColorStop(1, 'rgba(255,230,180,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(0, 26);
  g.lineTo(128, 0);
  g.lineTo(128, 64);
  g.lineTo(0, 38);
  g.fill();
  const bt = new T.CanvasTexture(c);
  bt.colorSpace = T.SRGBColorSpace;
  beams = new Veel(
    new T.PlaneGeometry(13, 5).rotateX(-Math.PI / 2).translate(8.4, 0.1, 0),
    licht(
      '',
      'uniform sampler2D tM; uniform float k; varying vec2 u; void main(){ vec4 c=texture2D(tM,vec2(u.x,1.-u.y)); gl_FragColor=vec4(c.rgb*c.a*k,1.); }',
      { tM: { value: bt }, k: { value: 0 } },
      {
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }
    ),
    130
  );
  beams.castShadow = beams.receiveShadow = false;
  beams.renderOrder = 3;
  scene.add(beams);
  bulbs = new Veel(
    new T.CircleGeometry(0.108, 18).rotateY(Math.PI / 2),
    licht(
      'attribute vec3 iKl; varying vec3 c;',
      'varying vec3 c; varying vec2 u; void main(){ float r=length(u-.5)*2.; gl_FragColor=vec4(c*mix(1.15,.55,r*r),1.); }',
      {},
      {}
    ),
    200,
    { kleur: true }
  );
  bulbs.castShadow = false;
  scene.add(bulbs);
  fietslicht = new Veel(new T.CircleGeometry(0.036, 8).rotateY(Math.PI / 2), bulbs.material, 240, { kleur: true });
  fietslicht.castShadow = false;
  scene.add(fietslicht);
}
/** zet verkeer, fietsers en mensen met lampen en schaduwen in de tekenlijsten */
export function drawActors(pl) {
  Sh.setScalar(1 + 0.42 * G.wt + 0.22 * G.wi);
  const diep = (G.halIn || 0) > 0.9 && !inside.on; /* wie diep binnen staat, ziet de straat niet */
  clearKits();
  beginVloot();
  beginContact();
  beginZwaai();
  beams.n = 0;
  fietslicht.n = 0;
  near.length = 0;
  drvCars.length = motoren.length = 0;
  const S_ = G.kijkers ? null : meest(),
    R = S_ ? S_.wagenVer : G.qn === 'laag' ? 130 : G.qn === 'middel' ? 200 : 280;
  cars.near(cx, cz, R, c => {
    const d = Math.hypot(c.x - cx, c.z - cz);
    if (d < R && !c.hide) {
      c._d = d;
      near.push(c);
    }
  });
  /* samen op één scherm: ook wat er rond de andere spelers rijdt */ if (G.kijkers)
    for (const k of G.kijkers)
      cars.near(k.x, k.z, 130, c => {
        const d = Math.hypot(c.x - k.x, c.z - k.z);
        if (d >= 130 || c.hide) return;
        if (near.includes(c)) c._d = Math.min(c._d, d);
        else {
          c._d = d;
          near.push(c);
        }
      });
  near.sort((a, b) => a._d - b._d);
  if (S_ && near.length > S_.wagens) near.length = S_.wagens;
  for (const c of near) {
    telZwaai(c, c._d);
    const behind = !G.kijkers && !c.driven && c._d > 22 && (c.x - cx) * fx + (c.z - cz) * fz < -10;
    const t = TYPES[c.type],
      los = c.state === 'park' && !c.driven,
      motor = t.k === 'motor';
    if (motor && !c.driven && c.state !== 'wreck') c.roll = helling(c, los);
    E.set(c.roll, c.h, c.pitch, 'YZX');
    Q.setFromEuler(E);
    P.set(c.x, c.y, c.z);
    M.compose(P, Q, S1);
    const lod =
      c.driven && G.busBinnen && c === pl?.car
        ? -1
        : zetWagen(
            c.type,
            M,
            c.col,
            c.dist,
            c.id * 0.998 + 0.001,
            clamp(c.steer, -0.7, 0.7) + (los ? -10 : c.brake ? 10 : 0),
            (c.nood && !los ? 8 : 0) || (c.state === 'wreck' ? 3 : los ? 0 : c.lt),
            motor ? (los ? -1 : 10) : c.deur || c.leeg ? 8 + (c.deur || 0) * 0.9 + (c.leeg ? 2 : 0) : c.bel,
            behind ? 1.2 : Math.max(4.3, t.L),
            c
          );
    if (G.wet > 0.5 && !los && !behind && c._d < 55 && !G.schuil && Math.abs(c.v || 0) > 6 && Math.random() < 0.4) {
      const v = c.v,
        co = Math.cos(c.h),
        si = -Math.sin(c.h),
        z = motor ? 0 : Math.random() < 0.5 ? -1 : 1,
        a = t.ax[1],
        sterk = Math.min(1, (Math.abs(v) - 4) / 18);
      puff(
        1,
        c.x + co * a - si * 0.72 * z,
        c.y + 0.25,
        c.z + si * a + co * 0.72 * z,
        co * v * 0.6 + Math.random() - 0.5,
        0.5 + Math.random() * sterk,
        si * v * 0.6 + Math.random() - 0.5,
        0.42 + Math.random() * 0.3,
        0.5 + Math.random() * 0.4,
        NEVEL,
        0.28 + 0.3 * sterk,
        0,
        1.6
      );
    }
    if (motor) {
      if (lod >= 0 && lod < 2 && !diep && (c.driven ? pl && !pl.fp : !los && c.state !== 'wreck')) motoren.push(c);
    } else if (lod === 0 && !diep) {
      if (c.driven) {
        // uit eigen ogen zie je je armen aan het stuur, als het model een stuur heeft
        if (pl && (!pl.fp || t.stuur)) drvCars.push({ c, t, d: pl });
        if (pl?.fp) zetBinnenkant(c.type, M, c.col, c.dist, c.id, t.oog[1]);
      } else if (c.state === 'ai' || c.state === 'cop' || c.state === 'racer') {
        c.drv ||= maakBestuurder(c);
        if (c.state === 'cop' && !c.pax) c.pax = maakAgent();
        drvCars.push({ c, t, d: c.drv, p: c.pax });
      }
    }
    if (!behind && c._d < 95) {
      contact(c.x, c.y, c.z, c.h, Math.tan(c.pitch || 0), t.L / 2 - 0.06, t.w + 0.02, 0.82 * (1 - c._d / 130));
    }
    if (!behind && c.kit && c._d < 180) drawCarKit(c, t);
    if (G.night > 0.15 && !los && beams.n < 130)
      put(beams, c.x + Math.cos(c.h) * (t.L / 2 - 2.1), c.y, c.z - Math.sin(c.h) * (t.L / 2 - 2.1), c.h, c.pitch);
  }
  beams.material.uniforms.k.value = 0.1 * G.night;
  beams.klaar(beams.n);
  meetDreiging(pl);
  beginMensen();
  if (S_ && !S_.dieren) drvCars.length = 0; /* bestuurders achter het glas zie je op die afstand amper */
  for (const c of motoren) zetRijder(c.driven ? pl : (c.drv ||= maakBestuurder(c)), c, Sh.x);
  for (const { c, t, d, p } of drvCars) {
    E.set(c.roll || 0, c.h, c.pitch || 0, 'YZX');
    Q.setFromEuler(E);
    const oog = t.oog;
    P.set(oog[0], oog[1], oog[2]).applyQuaternion(Q);
    zetMens(d, c.x + P.x, c.y + P.y, c.z + P.z, c.h, 3, 0, Sh.x, {
      auto: {
        oog: true,
        stuur: t.stuur && (t.stuurOog ??= t.stuur.map((v, i) => (i < 3 ? v - oog[i] : v))),
        kaal: d === pl && pl.fp,
      },
      stuur: c.steer || 0,
      helling: c.roll || 0,
      pitch: c.pitch || 0,
    });
    if (p && c.type !== 'isetta' && !t.big) {
      P.set(oog[0] - 0.03, oog[1], -oog[2]).applyQuaternion(Q);
      zetMens(p, c.x + P.x, c.y + P.y, c.z + P.z, c.h, 3, 0, Sh.x, {
        auto: { oog: true, pass: true },
        stuur: 0,
        helling: c.roll || 0,
        pitch: c.pitch || 0,
      });
    }
  }
  if (pl && pl.show) {
    /* uit eigen ogen met je lijf in beeld: een stap achter de camera, zodat je hoofd niet voor de lens zit */
    const terug = pl.lijf ? 0.28 : 0;
    human(pl, pl.x - Math.cos(pl.h) * terug, pl.y, pl.z + Math.sin(pl.h) * terug, pl.h, pl.ph, pl.pose, pl.vis);
  }
  if (!inside.on) roep('mensen');
  if (!S_ || S_.dieren) drawLife(cx, cz);
  if (inside.on) {
    for (const h of inside.npc) human(h, h.x, h.y, h.z, h.h, h.ph, h.pose, h.vis ?? h.v);
    const S = inside.S;
    if (S)
      for (const h of people)
        if (Math.hypot(h.x - S.x, h.z - S.z) < 65) human(h, h.x, h.y, h.z, h.h, h.ph, h.pose, h.vis ?? h.v);
  } else if (S_) {
    let n = 0;
    for (const h of people)
      if (n < S_.mensen && Math.hypot(h.x - cx, h.z - cz) < S_.mensVer) {
        human(h, h.x, h.y, h.z, h.h, h.ph, h.pose, h.vis ?? h.v);
        n++;
      }
  } else
    for (const h of people)
      if (!diep || Math.hypot(h.x - cx, h.z - cz) < 45) human(h, h.x, h.y, h.z, h.h, h.ph, h.pose, h.vis ?? h.v);
  for (const b of riders) if (!diep || Math.hypot(b.x - cx, b.z - cz) < 45) biker(b, b.dist, b.h, b.lean);
  if (pl) {
    if (pl.mode === 'bike') biker(pl, pl.dist, pl.h, pl.lean, !pl.show2);
    G.tekenBoot?.(pl);
  }
  roep('figuren', human, zetMens);
  G.drawRemotePlayers?.(
    { zetWagen, zetMens, zetRijder, helling, contact, drawCarKit, human, biker, WAGENS, TYPES },
    cx,
    cz
  );
  roep('teken', { biker, bird: drawBird });
  drawTrams(cx, cz);
  drawTreinen();
  flushLife();
  eindMensen();
  eindVloot();
  eindContact();
  eindZwaai();
  bulbs.n = 0;
  for (const l of LT) {
    if (Math.abs(l.x - cx) > 160 || Math.abs(l.z - cz) > 160 || bulbs.n >= 200) continue;
    const c = lights.cl[(l.k ??= lights.cl.findIndex(q => q.i === l.c))],
      p = c ? phase(c, l.g) : G.time % 1.4 < 0.7 ? 1 : 3;
    if (p > 2) continue;
    const K = LICHT[p],
      c_ = Math.cos(l.h),
      s_ = Math.sin(l.h);
    for (const [z, y, x] of KOPPEN) {
      if (bulbs.n >= 200) break;
      const i =
        put(bulbs, l.x + c_ * (x + 0.19) + s_ * z, l.y + y + LAMP_Y[p], l.z - s_ * (x + 0.19) + c_ * z, l.h) * 3;
      bulbs.K[i] = K[0];
      bulbs.K[i + 1] = K[1];
      bulbs.K[i + 2] = K[2];
    }
  }
  bulbs.klaar(bulbs.n);
  fietslicht.klaar(fietslicht.n);
}
const NEVEL = [0.95, 0.98, 1.02]; // water dat achter de banden van het andere verkeer opspat
const KOPPEN = koppen(LAND.lichten);
const LICHT = [
  [6, 0.15, 0.08],
  [5, 2.2, 0.1],
  [0.15, 4.5, 0.9],
];
export const bubbles = [];
/** tekstballon boven iemand (h heeft x, y, z) */
export function say(h, t, s) {
  if ((G.geenBurgers && h !== G.pl) || !magPraten(h)) return;
  const b = bubbles.find(q => q.h === h);
  if (b) {
    b.t = t;
    b.s = s || 2.2 + t.length * 0.06;
    return;
  }
  if (bubbles.length > (rustig() ? 1 : 5)) bubbles.shift();
  bubbles.push({ h, t, s: s || 2.2 + t.length * 0.06 });
}
/** wie met zijn hoofd in de camera zit (volle tram, drukke winkel) wordt even niet getekend */
export function drawHuman(h, x, y, z, a, ph, pose, v) {
  const o = G.eye;
  if (
    o &&
    Math.abs(o.x - x) < 0.68 &&
    Math.abs(o.z - z) < 0.68 &&
    o.y > y &&
    o.y < y + 2.1 &&
    Math.hypot(o.x - x, o.z - z) < 0.68
  )
    return;
  human(h, x, y, z, a, ph, pose, v);
}
/** wie dan ook op straat: komt er iets hards op je af, dan spring je opzij (of, klem tegen een muur, eroverheen). Niemand wordt geraakt. */
const dreig = [],
  SPR = { x: 0, y: 0, z: 0 };
function meetDreiging(pl) {
  dreig.length = 0;
  const zet = (x, z, vx, vz, h, L, w, ook) => {
    const v = Math.hypot(vx, vz),
      stil = v < 1.6;
    if ((!stil || ook) && dreig.length < 16)
      dreig.push({
        x,
        z,
        dx: stil ? Math.cos(h) : vx / v,
        dz: stil ? -Math.sin(h) : vz / v,
        v: stil ? 0 : v,
        c: Math.cos(h),
        s: -Math.sin(h),
        L,
        w,
      });
  };
  if (pl && pl.mode === 'car' && pl.car) {
    const t = TYPES[pl.car.type];
    zet(pl.x, pl.z, pl.vx, pl.vz, pl.h, t.L / 2 + 0.3, t.w + 0.55, true);
  }
  for (const c of loose) zet(c.x, c.z, c.vx || 0, c.vz || 0, c.h, TYPES[c.type].L / 2 + 0.3, TYPES[c.type].w + 0.55);
  cars.near(cx, cz, 90, c => {
    if (
      c.state === 'cop' ||
      c.state === 'racer' ||
      (c.driven && c !== pl?.car) /* de andere spelers op een gedeeld scherm: ook voor hen springt iedereen weg */
    ) {
      const vx = c.vx ?? Math.cos(c.h) * (c.v || 0),
        vz = c.vz ?? -Math.sin(c.h) * (c.v || 0);
      zet(c.x, c.z, vx, vz, c.h, TYPES[c.type].L / 2 + 0.3, TYPES[c.type].w + 0.55);
    }
  });
}
function spring(h, x, y, z) {
  let q = h.spr;
  if (!q && !dreig.length) return null;
  const px = x + (q ? q.x : 0),
    pz = z + (q ? q.z : 0),
    dt = Math.min(0.05, Math.max(0, G.time - (q?.t ?? G.time)));
  for (const d of dreig) {
    const rx = px - d.x,
      rz = pz - d.z,
      voor = rx * d.dx + rz * d.dz,
      zij = -rx * d.dz + rz * d.dx,
      baan = d.w + 0.35 + Math.abs(d.c * d.dz - d.s * d.dx) * d.L * 0.8;
    if (voor < -d.L - 0.5 || voor > d.L + (d.v ? 1.2 + d.v * 0.75 : 0.1) || Math.abs(zij) > baan) continue;
    q ||= h.spr = { x: 0, z: 0, y: 0, vy: 0, t: G.time };
    if (!q.doel || q.doelT < G.time) {
      let k = zij >= 0 ? 1 : -1;
      const ver = m => {
        const e = { x: px + -d.dz * m * (baan + 0.5 - zij * m), z: pz + d.dx * m * (baan + 0.5 - zij * m) };
        const bots = collide(e, 0.28, y);
        return [e.x - x, e.z - z, bots];
      };
      let g = ver(k);
      if (g[2]) {
        const g2 = ver(-k);
        if (!g2[2]) g = g2;
        else g = [q.x, q.z, 1];
      }
      q.doel = g;
      q.doelT = G.time + 0.5;
      q.over = !!g[2];
      if (q.y <= 0 && d.v) {
        q.vy = g[2] ? 7.4 : 3.3;
        if (!(h.schrT > G.time)) {
          h.schrT = G.time + 3;
          G.ev?.('schrik', h);
        }
      }
    }
    const u = rx * d.c + rz * d.s,
      w = -rx * d.s + rz * d.c;
    if (Math.abs(u) < d.L && Math.abs(w) < d.w && q.y < 1.7) {
      if (q.over) {
        q.y = Math.max(q.y, 1.75);
        q.vy = Math.max(q.vy, 2);
      } else {
        const m = w >= 0 ? 1 : -1,
          e = (d.w - Math.abs(w) + 0.05) * m;
        q.x += -d.s * e;
        q.z += d.c * e;
      }
    }
    q.rust = G.time + 1.6;
    break;
  }
  if (!q) return null;
  q.t = G.time;
  const naar = q.rust > G.time ? q.doel || [0, 0] : [0, 0],
    ex = naar[0] - q.x,
    ez = naar[1] - q.z,
    e = Math.hypot(ex, ez),
    st = Math.min(e, (q.rust > G.time ? 8.5 : 1.3) * dt);
  if (e > 0.001) {
    q.x += (ex / e) * st;
    q.z += (ez / e) * st;
  }
  q.lp = dt > 0 ? st / dt : 0;
  q.h = e > 0.05 ? Math.atan2(-ez, ex) : null;
  if (q.y > 0 || q.vy > 0) {
    q.vy -= 13 * dt;
    q.y = Math.max(0, q.y + q.vy * dt);
    if (q.y <= 0) q.vy = 0;
  }
  if (q.rust < G.time && e < 0.02 && q.y <= 0) {
    h.spr = null;
    return null;
  }
  SPR.x = q.x;
  SPR.z = q.z;
  SPR.y = q.y;
  SPR.v = q.lp;
  SPR.h = q.h;
  return SPR;
}
function human(h, x, y, z, a, ph, pose, v) {
  if (h !== G.pl) {
    if (G.geenBurgers) return;
    if (!inside.on && !h.vast) {
      const s = spring(h, x, y, z);
      if (s) {
        x += s.x;
        y += s.y;
        z += s.z;
        if (Math.hypot(s.x, s.z) > 0.25 && pose === 3) {
          y = ground(x, z, y + 1).h + s.y;
          pose = 0;
        }
        if (s.v > 0.6) {
          v = Math.max(v, s.v * 0.7);
          if (s.h !== null) a = s.h;
          if (pose > 1) pose = 0;
        }
      }
    }
  }
  const d = Math.hypot(x - cx, z - cz),
    bij = G.kijkers?.some(k => Math.hypot(x - k.x, z - k.z) < 110);
  if (d > 170 && !bij) return;
  if (!bij && !inside.on && h !== G.pl && d > 18 && (x - cx) * fx + (z - cz) * fz < -8) return;
  if (G.pret?.eend && h !== G.pl && pose !== 1) {
    drawBird('eend', x, y + (pose === 3 ? 0.45 : 0), z, a, ph, 5.2);
    return;
  }
  const dans = G.pret?.disco && pose !== 1 && pose !== 3 && h !== G.pl;
  if (dans) {
    h.act0 ??= h.act || '';
    h.act = 'dans';
    v = 0;
    pose = 0;
  } else if (h.act0 !== undefined) {
    h.act = h.act0 || undefined;
    h.act0 = undefined;
  }
  h.pl = h.um && G.rain > 0.35 && !season.wit && !inside.on && pose !== 3 && droogte(x, z) < y + 1.9;
  zetMens(h, x, pose === 3 ? y + 0.41 : y, z, a, pose, v, Sh.x, h.swim ? { swim: true, swimV: v } : null);
  if (d < 110 && (h.kit || h.um || h.hat || h.dog || h.kid || h.sc)) drawKit(h, x, y, z, a, pose, v);
}
function biker(b, dist, h, lean, noMan) {
  if (b !== G.pl) {
    if (G.geenBurgers && !b.ver) return;
    const s = b.spr0 ? null : spring(b, b.x, b.y, b.z);
    if (s) {
      const x = b.x,
        y = b.y,
        z = b.z,
        sx = s.x,
        sz = s.z;
      b.x += sx;
      b.y += s.y * 0.4;
      b.z += sz;
      b.spr0 = 1;
      biker(b, dist, h, lean, noMan);
      b.spr0 = 0;
      b.x = x;
      b.y = y;
      b.z = z;
      return;
    }
  }
  const d = Math.hypot(b.x - cx, b.z - cz);
  if (d > 230) return;
  if (!inside.on && b !== G.pl && d > 18 && (b.x - cx) * fx + (b.z - cz) * fz < -8) return;
  b.soort ??= b.sc ? 'vespa' : b.race ? 'race' : Math.random() < 0.72 ? 'oma' : Math.random() < 0.7 ? 'cross' : 'race';
  b.nr ??= Math.random() * 0.99;
  const st = clamp(-lean * 1.6, -0.5, 0.5);
  E.set(lean, h, 0, 'YZX');
  Q.setFromEuler(E);
  P.set(b.x, b.y, b.z);
  M.compose(P, Q, Sh);
  zetWagen(b.soort, M, b.bc, dist, b.nr, st + (b.stop ? 10 : 0), 0, -1, 1.8, b);
  if (noMan || d > 170) return;
  if (G.night > 0.35 && fietslicht.n < 238) {
    const c = Math.cos(h),
      n = -Math.sin(h);
    for (const [v, y, K, a] of [
      [0.82, 0.86, [3.2, 3, 2.5], h],
      [-0.86, 0.7, [2.6, 0.06, 0.04], h + Math.PI],
    ]) {
      const i = put(fietslicht, b.x + c * v, b.y + y, b.z + n * v, a) * 3;
      fietslicht.K[i] = K[0];
      fietslicht.K[i + 1] = K[1];
      fietslicht.K[i + 2] = K[2];
    }
  }
  if (G.pret?.eend && b !== G.pl) {
    drawBird('eend', b.x, b.y + 0.9, b.z, h, 0, 5.2);
    return;
  }
  zetMens(b, b.x, b.y, b.z, h, 1, b.v, Sh.x, { fiets: b.soort, dist, stuur: st, helling: lean });
  if (d < 110 && (b.sc || b.bak || b.hat || b.kit)) drawKit(b, b.x, b.y, b.z, h, 1, b.v);
}
