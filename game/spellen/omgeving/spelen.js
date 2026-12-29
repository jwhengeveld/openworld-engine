// De speeltuin: schommelen op het rek dat er al staat, en op speelplekken een glijbaan en een wipkip erbij.
import { ground, cls, collide, plekken, lerp, clamp, angDiff } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { poles, speel } from '../../engine/wereld/props.js';
import { Scatter } from '../../engine/bouw/geo.js';
import * as B from './basis.js';
import * as M from './modellen.js';

/** een onderdeel dat op de plek van een stilstaand ding komt en kan bewegen */
let beweger;
function maakBewegers(sc) {
  beweger = { schommel: M.schommelRek(), kip: M.wipkip() };
  for (const m of Object.values(beweger)) {
    m.visible = false;
    sc.add(m);
  }
}
/** verbergt het stilstaande exemplaar zolang er iemand op zit */
function verberg(sc, item, uit) {
  if (!item) return;
  item.uit = uit ? 1 : 0;
  sc.x = 1e9;
}

/** draait een punt in het toestel (x, z) naar de wereld */
const wereld = (q, h, x, z) => ({
  x: q.x + Math.cos(h) * x + Math.sin(h) * z,
  z: q.z - Math.sin(h) * x + Math.cos(h) * z,
});

function camera(dt, yaw) {
  pl.yaw += angDiff(pl.yaw, yaw) * (1 - Math.exp(-dt * 0.8));
}

// ---- schommelen
function schommel(q, item) {
  const p = beweger.schommel,
    // wie aan de andere kant staat krijgt de andere zitting
    lokaal = (pl.x - q.x) * Math.cos(q.h) - (pl.z - q.z) * Math.sin(q.h),
    h = lokaal > 0 ? q.h + Math.PI : q.h;
  p.position.set(q.x, q.y, q.z);
  p.rotation.y = h;
  p.visible = true;
  verberg(speel.sc, item, true);
  const zwaai = a => wereld(q, h, -0.6, -M.TOUW * Math.sin(a));
  const zit = (a, p0) => ({
    ...p0,
    y: q.y + M.STANG - M.TOUW * Math.cos(a) - 0.85,
    h: h - Math.PI / 2,
    pose: 3,
  });
  let vorig = 0,
    tel = 0,
    volgende = 6,
    hoek = 0;
  const b = {
    txt: 'Afstappen',
    houd: zit(0, zwaai(0)),
    stap(dt, t) {
      const uitslag = Math.min(0.7, t * 0.12);
      hoek = uitslag * Math.sin(t * 2.5);
      p.userData.zit.rotation.x = hoek;
      Object.assign(B.bezig.houd, zit(hoek, zwaai(hoek)));
      if (Math.sign(hoek) !== Math.sign(vorig) && uitslag > 0.2 && ++tel % 2 === 0) B.sfx.tick();
      vorig = hoek;
      if (t > volgende) {
        volgende += 9;
        B.zeg('schommel');
      }
      camera(dt, h - Math.PI);
    },
    eind() {
      p.visible = false;
      p.userData.zit.rotation.x = 0;
      verberg(speel.sc, item, false);
    },
  };
  B.begin(b);
  B.daad('schommel', q);
}

// ---- wipkip
function wip(q) {
  const p = beweger.kip;
  p.position.set(q.x, q.y, q.z);
  p.rotation.y = q.h;
  p.visible = true;
  verberg(kippen, q.item, true);
  let volgende = 3,
    vorig = 0;
  B.begin({
    txt: 'Afstappen',
    houd: { x: q.x, z: q.z, y: q.y - 0.27, h: q.h, pose: 3 },
    stap(dt, t) {
      const a = Math.min(0.28, t * 0.2) * Math.sin(t * 5);
      p.userData.lijf.rotation.z = a;
      Object.assign(B.bezig.houd, wereld(q, q.h, -Math.sin(a) * 0.55, 0), { y: q.y - 0.27 + Math.abs(a) * 0.05 });
      if (Math.sign(a) !== Math.sign(vorig) && a > 0) B.sfx.piepdeur(0.25);
      vorig = a;
      if (t > volgende) {
        volgende += 8;
        B.zeg('wip');
      }
      camera(dt, q.h - Math.PI / 2 + 0.9);
    },
    eind() {
      p.visible = false;
      verberg(kippen, q.item, false);
    },
  });
  B.daad('wip', q);
}

// ---- glijbaan: de trap op, zitten en naar beneden
function glij(q) {
  let geluid = false;
  const op = (x, hoog, pose) => ({ ...wereld(q, q.h, x, 0), y: q.y + hoog, h: q.h, pose });
  const van = wereld(q, q.h, -1.5, 0);
  B.begin({
    txt: 'Eraf',
    los: true,
    terug: false,
    houd: op(-1.5, 0, 0),
    stap(dt, t) {
      let s;
      if (t < 1.3) {
        const u = t / 1.3;
        s = op(lerp(-1.5, -0.55, u), M.DEK * u, 0);
        pl.ph += dt * 7;
      } else if (t < 1.9) s = op(-0.3, M.DEK - 0.86, 3);
      else if (t < 2.9) {
        const u = clamp((t - 1.9) / 1, 0, 1),
          v = u * u;
        s = op(lerp(-0.3, 1.9, v), lerp(M.DEK - 0.86, 0.28 - 0.86, v), 3);
        if (!geluid) {
          geluid = true;
          B.sfx.swoosh();
        }
      } else {
        const e = wereld(q, q.h, 2.5, 0);
        B.klaar();
        Object.assign(pl, { x: e.x, z: e.z, y: ground(e.x, e.z, q.y + 0.8).h });
        B.sfx.plof();
        B.zeg('glij');
        return;
      }
      Object.assign(B.bezig.houd, s);
      if (t < 1.3) pl.vis = 1.2;
      camera(dt, q.h - Math.PI / 2 + 1.15);
    },
  });
  pl.x = van.x;
  pl.z = van.z;
  B.daad('glij', q);
}

let kippen;
export function bouwSpelen(sc) {
  maakBewegers(sc);
  const P = plekken('speel'),
    schom = [],
    glijen = [],
    wippen = [];
  for (let i = 0; i < P.length; i += 5) {
    const q = { x: P[i], y: P[i + 1], z: P[i + 2], h: P[i + 3] },
      soort = (i / 5) % 3;
    if (soort === 0) {
      schom.push(q.x, q.y, q.z, q.h, 0);
      continue;
    }
    // een eigen toestel erbij, alleen waar het past: niet op de weg, niet in het water, niet in een muur
    const vrij = (soort === 1 ? [-1.5, 0, 1.8] : [0]).every(a => {
      const w = wereld(q, q.h, a, 0),
        c = cls(w.x, w.z);
      return c !== 1 && c !== 3 && c !== 17 && !collide({ x: w.x, z: w.z }, 0.5, q.y);
    });
    if (!vrij) continue;
    if (soort === 1) glijen.push(q);
    else wippen.push(q);
  }
  const items = L => L.map(q => [q.x, q.y, q.z, q.h, 1]);
  const gi = items(glijen),
    wi = items(wippen);
  wippen.forEach((q, i) => (q.item = wi[i]));
  new Scatter(sc, M.glijbaanGeo(), gi, { R: 160, cap: 40 });
  kippen = new Scatter(sc, M.kipGeo(), wi, { R: 120, cap: 40 });
  for (const q of glijen) poles.add({ x: q.x - Math.cos(q.h) * 0.45, z: q.z + Math.sin(q.h) * 0.45, y: q.y, r: 0.35 });
  for (const q of wippen) poles.add({ x: q.x, z: q.z, y: q.y, r: 0.3 });

  const rek = B.rooster(schom);
  B.soort(() => {
    const k = B.dichtbij(rek, 2);
    if (!k) return null;
    let item = null;
    speel.sc?.near(k.o.x, k.o.z, 0.5, it => (item = it));
    return { d: k.d - 0.9, txt: 'Schommelen', go: () => schommel(k.o, item) };
  });
  const dicht = (L, r, dx = 0) => {
    let b = null,
      bd = r;
    for (const q of L) {
      if (Math.abs(q.x - pl.x) > 4 || Math.abs(q.z - pl.z) > 4) continue;
      const w = wereld(q, q.h, dx, 0),
        d = Math.hypot(w.x - pl.x, w.z - pl.z);
      if (d < bd && Math.abs(q.y - pl.y) < 1.6) {
        bd = d;
        b = q;
      }
    }
    return b && { o: b, d: bd };
  };
  B.soort(() => {
    const k = dicht(wippen, 1.4);
    return k && { d: k.d - 0.4, txt: 'Op de wipkip', go: () => wip(k.o) };
  });
  B.soort(() => {
    const k = dicht(glijen, 1.5, -1.3);
    return k && { d: k.d - 0.4, txt: 'Van de glijbaan', go: () => glij(k.o) };
  });
}
