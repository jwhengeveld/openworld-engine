// De dieren: een hond aaien, eenden voeren en duiven opjagen.
import { G, ground, cls, lerp } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { birds } from '../../engine/leven/dieren.js';
import { people, say } from '../../engine/leven/actors.js';
import { puff } from '../../engine/effect/fx.js';
import * as B from './basis.js';
import { t as tekst } from './taal/index.js';

/** waar de hond van een wandelaar loopt (zelfde plek als bij het tekenen) */
function hondVan(h) {
  const c = Math.cos(h.h),
    q = -Math.sin(h.h),
    wob = Math.sin(h.ph * 0.23) * 0.25;
  return { x: h.x + c * (0.75 + wob) - q * 0.55, z: h.z + q * (0.75 + wob) + c * 0.55 };
}
function hondBij(r) {
  let b = null,
    bd = r;
  for (const h of people) {
    if (!h.dog || Math.abs(h.x - pl.x) > 4 || Math.abs(h.z - pl.z) > 4 || Math.abs(h.y - pl.y) > 1.5) continue;
    const p = hondVan(h),
      d = Math.hypot(p.x - pl.x, p.z - pl.z);
    if (d < bd) {
      bd = d;
      b = { h, p };
    }
  }
  return b && { ...b, d: bd };
}
function aai(h) {
  const p = hondVan(h),
    sp = h.sp,
    jog = h.jog;
  // de baas wacht even
  h.sp = 0;
  h.jog = false;
  B.kijkNaar(p.x, p.z);
  let geblaft = false;
  B.begin({
    txt: tekst('klaar'),
    houd: { x: pl.x, z: pl.z, h: pl.h, pose: 2 },
    stap(dt, t) {
      h.v = 0;
      const nu = hondVan(h);
      B.bezig.houd.h = B.naar(nu.x, nu.z);
      if (!geblaft && t > 1) {
        geblaft = true;
        say({ x: nu.x, y: h.y - 1.1, z: nu.z }, tekst('woef'), 1.4);
        say(h, B.zin('hondBaas'), 4);
        B.zeg('hond');
      }
      if (t > 3.2) B.klaar();
    },
    eind() {
      h.sp = sp;
      h.jog = jog;
    },
  });
  B.sfx.ritsel();
  B.daad('hond', h);
}

// ---- eenden voeren
const eend = b => b.k === 'eend' || b.k === 'eendin';
function eendenBij(r) {
  const L = [];
  for (const b of birds)
    if (eend(b) && Math.abs(b.x - pl.x) < r && Math.abs(b.z - pl.z) < r && Math.hypot(b.x - pl.x, b.z - pl.z) < r)
      L.push(b);
  return L;
}
/** het water het dichtst bij de speler in de richting van b, of null */
function oeverNaar(b) {
  const d = Math.hypot(b.x - pl.x, b.z - pl.z);
  for (let s = 0.8; s < Math.min(d, 9); s += 0.4) {
    const x = lerp(pl.x, b.x, s / d),
      z = lerp(pl.z, b.z, s / d);
    if (cls(x, z) === 17) return { x: x + ((b.x - pl.x) / d) * 0.9, z: z + ((b.z - pl.z) / d) * 0.9 };
  }
  return null;
}
let voer = null;
function strooi(L, doel) {
  B.kijkNaar(doel.x, doel.z);
  voer = { ...doel, t: 0, L, tik: 0 };
  B.begin({
    txt: tekst('klaar'),
    houd: { x: pl.x, z: pl.z, h: pl.h, pose: 0 },
    stap: (dt, t) => t > 3 && B.klaar(),
  });
  B.sfx.ritsel();
  const y = ground(doel.x, doel.z, pl.y + 0.6).h;
  for (let i = 0; i < 16; i++) {
    const u = 0.55 + Math.random() * 0.45;
    puff(
      3,
      lerp(pl.x, doel.x, u) + (Math.random() - 0.5),
      lerp(pl.y + 1.2, y + 0.1, u),
      lerp(pl.z, doel.z, u) + (Math.random() - 0.5),
      0,
      -0.4,
      0,
      0.05,
      1.4,
      [0.7, 0.55, 0.25],
      0.9
    );
  }
  B.zeg('eend');
  B.daad('eend', doel);
}
function stapVoer(dt) {
  if (!voer) return;
  voer.t += dt;
  if (voer.t > 14) return (voer = null);
  let i = 0;
  for (const b of voer.L) {
    const hoek = i++ * 2.4,
      r = 0.35 + (i % 5) * 0.28,
      tx = voer.x + Math.cos(hoek) * r,
      tz = voer.z + Math.sin(hoek) * r,
      d = Math.hypot(tx - b.x, tz - b.z);
    b.fl = 0;
    if (d < 0.25) continue;
    b.h = Math.atan2(-(tz - b.z), tx - b.x);
    const v = Math.hypot(b.x - pl.x, b.z - pl.z) < 4 ? 2.4 : 2;
    const x = b.x + ((tx - b.x) / d) * v * dt,
      z = b.z + ((tz - b.z) / d) * v * dt;
    if (cls(x, z) === 17) {
      b.x = x;
      b.z = z;
    }
  }
  if (voer.t > voer.tik) {
    voer.tik = voer.t + 1.5 + Math.random() * 2;
    if (voer.t < 9) B.sfx.kwak?.();
  }
}

// ---- duiven opjagen
function duivenBij(r) {
  let n = 0,
    cx = 0,
    cz = 0;
  for (const b of birds) {
    if (b.k !== 'duif' || b.fly || Math.abs(b.x - pl.x) > r || Math.abs(b.z - pl.z) > r) continue;
    if (Math.abs(b.y - pl.y) > 2) continue;
    n++;
    cx += b.x;
    cz += b.z;
  }
  return n >= 2 ? { n, x: cx / n, z: cz / n } : null;
}
function jaag(q) {
  B.kijkNaar(q.x, q.z);
  for (const b of birds) {
    if (b.k !== 'duif' || b.fly || Math.hypot(b.x - pl.x, b.z - pl.z) > 11) continue;
    const a = Math.atan2(b.z - pl.z, b.x - pl.x) + (Math.random() - 0.5),
      L = 14 + Math.random() * 14;
    // zelfde vlucht als wanneer ze uit zichzelf schrikken
    Object.assign(b, { fly: 1, t: 0, x0: b.x, z0: b.z, y0: b.y, x1: b.x + Math.cos(a) * L, z1: b.z + Math.sin(a) * L });
    if (cls(b.x1, b.z1) === 17) {
      b.x1 = b.x - Math.cos(a) * L;
      b.z1 = b.z - Math.sin(a) * L;
    }
    b.y1 = ground(b.x1, b.z1).h;
    b.T = L / 6.5;
  }
  B.begin({ txt: tekst('klaar'), houd: { x: pl.x, z: pl.z, h: pl.h, pose: 0 }, stap: (dt, t) => t > 0.8 && B.klaar() });
  B.sfx.stapje();
  B.sfx.flap();
  B.zeg('duif');
  G.ev?.('duif');
  B.daad('duif', q);
}

export function bouwDieren() {
  B.soort(() => {
    const k = hondBij(1.8);
    return k && { d: k.d - 1, txt: tekst('aaien'), go: () => aai(k.h) };
  });
  B.soort(() => {
    const L = eendenBij(22);
    if (!L.length) return null;
    L.sort((a, b) => Math.hypot(a.x - pl.x, a.z - pl.z) - Math.hypot(b.x - pl.x, b.z - pl.z));
    const doel = oeverNaar(L[0]);
    return doel && { d: 0.7, txt: tekst('voeren'), go: () => strooi(L, doel) };
  });
  B.soort(() => {
    const q = duivenBij(9);
    return q && { d: 1.6, txt: tekst('opjagen'), go: () => jaag(q) };
  });
  B.elkBeeld(stapVoer);
}
