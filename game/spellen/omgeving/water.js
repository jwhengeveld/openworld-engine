// Aan het water: steentjes keilen, vissen met een hengel of even aan de kant zitten. Welke van de drie ligt per stuk oever vast.
import { ground, cls, hash2, clamp, rayWalls } from '../../engine/kern/core.js';
import { haak } from '../../engine/kern/haken.js';
import { treeHash } from '../../engine/wereld/nature.js';
import { pl } from '../../engine/speler/player.js';
import { splash } from '../../engine/effect/fx.js';
import * as B from './basis.js';
import { t as tekst } from './taal/index.js';
import * as M from './modellen.js';

/** staat er niets in de weg tussen de speler en een plek op het water? Een hoge muur of een boom wel, een leuning niet */
function vrijeWorp(x, z, y) {
  if (rayWalls(pl.x, pl.y + 0.95, pl.z, x, y, z) < 1) return false;
  let vrij = true;
  const dx = x - pl.x,
    dz = z - pl.z,
    l = Math.hypot(dx, dz);
  treeHash.near(pl.x, pl.z, l + 1, t => {
    const u = clamp(((t.x - pl.x) * dx + (t.z - pl.z) * dz) / (l * l), 0, 1);
    if (Math.hypot(t.x - pl.x - dx * u, t.z - pl.z - dz * u) < (t.r || 0.2) + 0.9) vrij = false;
  });
  return vrij;
}
/** water vlak voor de speler: { x, z (wateroppervlak), h (richting), y, rand (afstand tot de kant) } */
export function waterBij() {
  for (let k = 0; k < 9; k++) {
    // eerst recht vooruit, dan steeds verder opzij
    const h = pl.h + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.7;
    for (let d = 0.5; d < 2.2; d += 0.4) {
      const x = pl.x + Math.cos(h) * d,
        z = pl.z - Math.sin(h) * d;
      if (cls(x, z) !== 17) continue;
      const g = ground(x, z, pl.y + 0.6),
        verder = { x: pl.x + Math.cos(h) * (d + 2), z: pl.z - Math.sin(h) * (d + 2) };
      if (g.deck || pl.y - g.h > 2.6 || g.h > pl.y + 0.2 || cls(verder.x, verder.z) !== 17) break;
      if (!vrijeWorp(verder.x, verder.z, g.h)) break;
      return { x, z, y: g.h, h, rand: d };
    }
  }
  return null;
}
const vooruit = (w, d) => ({ x: pl.x + Math.cos(w.h) * d, z: pl.z - Math.sin(w.h) * d });

// ---- keilen
let steen, worp;
function keil(w) {
  pl.h = w.h;
  const sprongen = 1 + Math.floor(Math.random() * Math.random() * 7.5);
  worp = { w, x0: pl.x, z0: pl.z, d: 0.4, t: 0, T: 0.45, van: pl.y + 1.1, lang: w.rand + 1.6, n: 0, doel: sprongen };
  B.begin({ txt: tekst('klaar'), houd: { x: pl.x, z: pl.z, h: pl.h, pose: 0 }, stap: (dt, t) => t > 1 && B.klaar() });
  B.sfx.swoosh();
  B.daad('keil', w);
}
function stapWorp(dt) {
  const s = worp;
  if (!s) return;
  s.t += dt;
  const u = clamp(s.t / s.T, 0, 1),
    d = s.d + (s.lang - s.d) * u,
    x = s.x0 + Math.cos(s.w.h) * d,
    z = s.z0 - Math.sin(s.w.h) * d,
    hoog = s.n ? Math.sin(u * Math.PI) * 0.45 * Math.pow(0.78, s.n) : (s.van - s.w.y) * (1 - u * u);
  steen.visible = true;
  steen.position.set(x, s.w.y + hoog + 0.04, z);
  steen.rotation.y += dt * 25;
  if (u < 1) return;
  const nat = cls(x, z) === 17;
  if (nat) {
    splash(x, s.w.y + 0.04, z, s.n >= s.doel ? 16 : 5);
    B.sfx.tick();
  }
  if (!nat || s.n >= s.doel) {
    steen.visible = false;
    worp = null;
    if (nat) B.sfx.klots();
    B.ui.toast(
      !s.n
        ? tekst('keil.mis')
        : nat
          ? tekst('keil.nat', { n: s.n, zin: B.zin('keil') })
          : tekst('keil.kant', { n: s.n })
    );
    if (s.n >= 5) B.daad('keilmeester', s.n);
    return;
  }
  s.n++;
  s.d = d;
  s.t = 0;
  s.lang = d + 2.4 * Math.pow(0.82, s.n);
  s.T = 0.42 * Math.pow(0.86, s.n);
}

// ---- vissen
let hengel,
  dobber,
  vist = false;
function vis(w) {
  pl.h = w.h;
  const ver = w.rand + 2.2,
    p = vooruit(w, ver);
  if (hengel) hengel.removeFromParent();
  // de lijn hangt van de top van de hengel tot op het water: de hengel wordt per worp op maat gemaakt
  hengel = M.hengel(ver, pl.y - w.y);
  hengel.position.set(pl.x, pl.y, pl.z);
  hengel.rotation.y = w.h;
  scene.add(hengel);
  dobber.position.set(p.x, w.y, p.z);
  dobber.visible = true;
  let beet = 4 + Math.random() * 7,
    hapt = 0,
    praat = 3;
  vist = true;
  const opnieuw = () => (beet = B.bezig.t + 4 + Math.random() * 7);
  B.begin({
    txt: () => (hapt > 0 ? tekst('ophalen') : tekst('visStop')),
    houd: { x: pl.x, z: pl.z, h: w.h, pose: 0 },
    e() {
      if (hapt <= 0) return B.klaar();
      hapt = 0;
      splash(p.x, w.y + 0.05, p.z, 14);
      B.sfx.win();
      B.zeg('vis');
      B.daad('vangst', w);
      opnieuw();
    },
    stap(dt, t) {
      // schuin over de schouder: de hengel, de lijn en de dobber in beeld
      B.draaiCamera(dt, B.achter(w.h) + 0.5, -0.3, 2.6);
      dobber.position.y = w.y + Math.sin(t * 2.2) * 0.012 - (hapt > 0 ? 0.09 + Math.sin(t * 30) * 0.03 : 0);
      if (hapt > 0) {
        hapt -= dt;
        if (hapt <= 0) {
          B.sfx.bad();
          B.zeg('visMis');
          opnieuw();
        }
      } else if (t > beet) {
        hapt = 2.5;
        splash(p.x, w.y + 0.05, p.z, 8);
        B.sfx.klots();
      } else if (t > praat) {
        praat += 11;
        B.zeg('visWacht');
      }
    },
    eind() {
      vist = false;
      hengel.visible = false;
      dobber.visible = false;
    },
  });
  B.sfx.swoosh();
  B.daad('vis', w);
}

// ---- aan de kant zitten
function zit(w) {
  const p = vooruit(w, Math.max(0, w.rand - 0.55));
  let volgende = 7;
  B.begin({
    txt: tekst('opstaan'),
    houd: { x: p.x, z: p.z, y: ground(p.x, p.z, pl.y + 0.6).h - 0.72, h: w.h, pose: 3 },
    stap(dt, t) {
      B.draaiCamera(dt, B.achter(w.h) + 0.35, -0.22);
      if (t > volgende) {
        volgende += 10;
        B.zeg('kant');
        splash(p.x + Math.cos(w.h) * 1.6, w.y + 0.03, p.z - Math.sin(w.h) * 1.6, 3);
      }
    },
  });
  B.zeg('kant');
  B.daad('waterkant', w);
}

let scene;
export function bouwWater(sc) {
  scene = sc;
  steen = M.steen();
  dobber = M.dobber();
  steen.visible = dobber.visible = false;
  sc.add(steen, dobber);
  // de hengel ligt in de rechterhand
  haak('handen', () =>
    vist
      ? {
          R: { p: [0.4, 1.03, 0.13], f: [0.85, 0.5, 0], d: [0, 0, -1], g: 0.9 },
          L: null,
          mik: 0,
          pitch: 0,
          zwaar: false,
        }
      : null
  );
  B.soort(() => {
    const w = waterBij();
    if (!w) return null;
    const soort = (hash2(Math.floor(pl.x / 14), Math.floor(pl.z / 14)) * 3) | 0,
      [wat, doe] = [
        ['keilen', keil],
        ['vissen', vis],
        ['waterkant', zit],
      ][soort];
    return { d: 1.2, txt: tekst(`ding.${wat}`), go: () => doe(w) };
  });
  B.elkBeeld(dt => {
    stapWorp(dt);
  });
}
