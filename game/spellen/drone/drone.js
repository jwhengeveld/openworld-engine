// De fotodrone: rustig zweven, in- en uitzoomen en mooie plekken van bovenaf vastleggen. Als eigen spel met een
// lijst plekken en sterren, en overal anders als losse camera (toets P).
// Het uitzweven komt uit de helikopter van slop-singapore (MIT, © 2026 Mr.doob).
import { knopOf } from '../../engine/kern/invoer/acties.js';
import { STAD, eigenSleutel } from '../../engine/kern/stad.js';
import * as T from 'three';
import { G, clamp, lerp, ground, muren, rayWalls, rand, terug, terrain } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { beginPlek } from '../../engine/wereld/net.js';
import { treeHash, boomHoogte } from '../../engine/wereld/nature.js';
import { input } from '../../engine/kern/input.js';
import { sfx } from '../../engine/geluid/audio.js';
import { ui } from '../../engine/kern/melding.js';
import { addMoney } from '../../engine/kern/voortgang.js';
import { PLACES } from '../game.js';
import { toggleDrone } from '../../engine/speler/player.js';
import { speel } from '../../engine/geluid/klank.js';
import { bewaarFoto, leesFotos, wisBewaard } from './bewaar.js';
import { zoekPlekken } from './plekken.js';
import { raceBaan, toonRace, raceRecord, bewaarRecord, STRAAL } from './race.js';
import { top } from '../vleugelpak/hoogte.js';
import { toonUitslag, sluitUitslag } from '../uitslag.js';
import { haak } from '../../engine/kern/haken.js';
import { getal, komma, rang } from '../../engine/kern/taal/taal.js';
import { geld as euro } from '../../engine/kern/taal/taal.js';
import { t as tekst } from './taal/index.js';

const LIJST = STAD.fotoplekken || [],
  KEY = eigenSleutel('ng-fotos', 'fotos'),
  TOP = 120,
  V = new T.Vector3(),
  P = new T.Vector3();
export const droneState = { spel: false, plekken: [], sterren: 0, album: [], race: null };
const klokje = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0').replace('.', komma())}`;
const d = {
  vx: 0,
  vy: 0,
  vz: 0,
  zoom: 1,
  wil: 1,
  rol: 0,
  neus: 0,
  flits: 0,
  let: 0,
  auto: null,
  keus: null,
  op: 0,
  neer: 0,
  zin: 0,
  bots: 0,
  rand: 0,
  foto: 0,
  eind: 0,
};
let el = null,
  kaartT = 0;
const bewaard = {}; // per plek de beste foto: { blob, u, st, licht }
leesFotos().then(L => {
  for (const [id, f] of L) bewaard[id] ||= { ...f, u: URL.createObjectURL(f.blob) };
});
const zet = (id, f) => {
  if (bewaard[id]) URL.revokeObjectURL(bewaard[id].u);
  bewaard[id] = { ...f, u: URL.createObjectURL(f.blob) };
  bewaarFoto(id, f);
};
const licht = () => {
  const h = G.hour;
  return h >= 6 && h < 9 ? 'ochtendlicht' : h >= 17 && h < 21 ? 'avondlicht' : h < 6 || h >= 21 ? 'nacht' : 'daglicht';
};
const afstand = m => (m < 1000 ? tekst('drone.meter', { m: Math.round(m / 10) * 10 }) : `${getal(m / 1000, 1)} km`);
const lees = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
};
const opHoogte = (x, z) => {
  const g = ground(x, z, 1e9).h;
  let y = g + 8;
  muren(x, z, 16, s => {
    y = Math.max(y, s[5]);
  });
  return g + (y - g) * 0.6;
};

/** de namen op de knoppen en onder de cijfers, in de taal van de speler */
const labels = () => {
  for (const b of el.querySelectorAll('.knoppen button')) b.textContent = b._t = tekst('knop.' + b.dataset.d);
  el.querySelectorAll('.stand span').forEach((s, i) => (s.textContent = tekst.lijst('drone.eenheden')[i]));
};
haak('taal', () => el && labels());
function bouwHud() {
  if (el) return;
  el = document.createElement('div');
  el.id = 'drone';
  el.hidden = true;
  el.innerHTML =
    '<div class="kader"><i></i><i></i><i></i><i></i></div><div class="doel" hidden><b></b><span></span><em></em><small></small></div><div class="knoppen"><button type="button" data-d="in"></button><button type="button" data-d="op"></button><button type="button" data-d="ver"></button><button type="button" data-d="snel" hidden></button><button type="button" data-d="terug"></button><button type="button" data-d="uit"></button><button type="button" data-d="neer"></button><button type="button" data-d="foto" class="foto"></button></div><div class="stand"><b></b><span></span><b></b><span></span><b></b><span></span></div><div class="flits"></div><figure hidden><canvas width="960" height="540"></canvas><figcaption><b></b><em></em><i></i><p></p><small></small></figcaption></figure>';
  document.getElementById('hud').append(el);
  labels();
  for (const b of el.querySelectorAll('.knoppen button')) {
    const k = b.dataset.d,
      beeldje = {
        in: 'meer',
        uit: 'minder',
        op: 'gas',
        neer: 'rem',
        ver: 'erheen',
        snel: 'snel',
        terug: 'opweg',
        foto: 'beeld',
      };
    b.classList.add('raak-knop');
    b.dataset.i = beeldje[k];
    const los = () => {
      b.classList.remove('on');
      if (k === 'snel') d.snel = 0;
      if (k === 'op') d.op = 0;
      if (k === 'neer') d.neer = 0;
      if (k === 'in' || k === 'uit') d.zin = 0;
    };
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      if (!input.enabled) return;
      b.classList.add('on');
      try {
        b.setPointerCapture(e.pointerId);
      } catch {}
      if (k === 'snel') d.snel = 1;
      else if (k === 'op') d.op = 1;
      else if (k === 'neer') d.neer = 1;
      else if (k === 'in') d.zin = 1;
      else if (k === 'uit') d.zin = -1;
      else if (k === 'foto') maakFoto();
      else if (k === 'ver') {
        d.auto ? (d.auto = null) : vliegNaar();
      } else if (k === 'terug') toggleDrone();
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, los);
  }
}
/** boomkruinen: op tijd zacht afremmen en er langs glijden. De kruin is een ei rond 62% van de boomhoogte; alleen de snelheid er naartoe gaat eraf */
function omBomen() {
  const ver = 3 + Math.hypot(d.vx, d.vy, d.vz) / 1.6;
  treeHash.near(pl.dx, pl.dz, ver + 7, t => {
    if (t.kapot || !(t.h > 2.5)) return;
    const kr = t.kr ?? t.h * 0.34,
      a = kr + 0.5,
      b = Math.max(kr, t.h * 0.4) + 0.5,
      x = pl.dx - t.x,
      y = pl.dy - boomHoogte(t.i) - t.h * 0.62,
      z = pl.dz - t.z;
    const gat = (Math.hypot(x / a, y / b, z / a) - 1) * a;
    if (gat > ver) return;
    let nx = x / (a * a),
      ny = y / (b * b),
      nz = z / (a * a);
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const bij = (gat > 0 ? -gat * 1.6 : Math.min(4, -gat * 3)) - (d.vx * nx + d.vy * ny + d.vz * nz);
    if (bij <= 0) return;
    d.vx += nx * bij;
    d.vy += ny * bij;
    d.vz += nz * bij;
    const h = Math.hypot(nx, nz);
    if (h > 0.1) {
      const kant = d.vx * -nz + d.vz * nx < 0 ? -1 : 1,
        k = (bij * 0.7 * kant) / h;
      d.vx -= nz * k;
      d.vz += nx * k;
    } // recht erop af: opzij wegdraaien
  });
}
/** hoogte van het dak boven (x, z): binnen de buitenmuren van een pand (oneven aantal muren naar het oosten), anders null */
function dak(x, z) {
  let n = 0,
    d = 1e9,
    h = null;
  muren(x + 40, z, 41, s => {
    if (s[5] - s[4] < 2.2 || s[1] > z === s[3] > z) return;
    /* lage muurtjes tellen niet */ const X = s[0] + ((z - s[1]) / (s[3] - s[1])) * (s[2] - s[0]);
    if (X <= x) return;
    n++;
    if (X - x < d) {
      d = X - x;
      h = s[5];
    }
  });
  return n % 2 ? h : null;
}
const ster = n => '★'.repeat(n) + '☆'.repeat(3 - n);

/** is de plek echt te zien, of staat er iets voor? drie van de vijf kijklijnen moeten er komen */
function zichtbaar(q, cam, af) {
  const c = cam.position,
    dx = q.x - c.x,
    dz = q.z - c.z,
    l = Math.hypot(dx, dz) || 1,
    sx = (-dz / l) * q.r * 0.6,
    sz = (dx / l) * q.r * 0.6;
  let n = 0;
  for (const [ox, oy, oz] of [
    [0, 6, 0],
    [sx, 4, sz],
    [-sx, 4, -sz],
    [0, q.r * 0.45, 0],
    [0, 1, 0],
  ]) {
    const f = rayWalls(c.x, c.y, c.z, q.x + ox, q.y + oy, q.z + oz);
    if (f >= 1 || f * af > af - q.r * 1.15) n++;
  }
  return n >= 3;
}
/** hoe goed staat een plek nu in beeld: [sterren, aanwijzing, [afstand, midden, hoogte]], of null als hij er niet op staat */
function keur(q, cam) {
  V.set(q.x, q.y, q.z);
  const af = V.distanceTo(cam.position);
  P.copy(V).project(cam);
  if (P.z > 1 || Math.abs(P.x) > 0.8 || Math.abs(P.y) > 0.85) return null;
  const groot = q.r / (af * Math.tan((cam.fov * Math.PI) / 360));
  if (groot < 0.1 || !zichtbaar(q, cam, af)) return null;
  const maat = groot > 0.3 && groot < 1.15,
    midden = Math.abs(P.x) < 0.3 && Math.abs(P.y) < 0.38,
    hoog = (cam.position.y - q.y) / af > 0.22;
  return [
    Math.max(1, +maat + +midden + +hoog),
    !maat
      ? groot <= 0.3
        ? tekst('drone.gaDichterbijOf')
        : tekst('drone.gaIetsVerder')
      : !midden
        ? tekst('drone.zetHemMeer')
        : !hoog
          ? tekst('drone.vliegIetsHoger')
          : tekst('drone.mooiZoMaak'),
    [maat, midden, hoog],
  ];
}
const vinkjes = k =>
  tekst
    .lijst('drone.keur')
    .map((t, i) => `${k[2][i] ? '✓' : '✗'} ${t}`)
    .join('   ');
const dichtst = () => {
  const K = d.keus,
    L = droneState.plekken,
    open = L.some(q => !q.st);
  if (K && K.st < 3) return { q: K, d: Math.hypot(K.x - pl.dx, K.z - pl.dz) };
  let b = null,
    bd = 1e9;
  for (const q of L) {
    if (open ? q.st : q.st === 3) continue;
    const m = Math.hypot(q.x - pl.dx, q.z - pl.dz);
    if (m < bd) {
      bd = m;
      b = q;
    }
  }
  return b && { q: b, d: bd };
};

const START = STAD.start || STAD.startWeg || [0, 0];
let ronde = 0;
export function startDrone() {
  bouwHud();
  const S = lees(),
    nr = ++ronde,
    eigen = !LIJST.length;
  droneState.spel = true;
  droneState.race = null;
  toonRace(null);
  const zetPlekken = L => {
    droneState.plekken = L;
    tel();
  };
  zetPlekken(
    LIJST.map(id => {
      const p = PLACES.find(q => q[0] === id);
      return (
        p && {
          id,
          get naam() {
            return p[1];
          },
          x: p[2],
          z: p[3],
          y: opHoogte(p[2], p[3]),
          r: clamp(p[4] * 0.5, 16, 70),
          get tekst() {
            return p[5];
          },
          st: S[id] || 0,
        }
      );
    }).filter(Boolean)
  );
  Object.assign(d, { keus: null, eind: 0 });
  // Nieuwegein begint op zijn vaste plek bij het stadhuis, een andere stad boven haar beginpunt
  // en wie op het startscherm een straat koos begint daar recht boven
  const b = beginPlek(),
    [bx, bz] = b ? [b.x, b.z] : eigen ? START : [60, 8],
    [ox, oz] = b ? [bx, bz] : eigen ? [bx - 40, bz + 110] : [-40, 128];
  Object.assign(pl, { x: bx, z: bz, vx: 0, vz: 0, v: 0 });
  pl.y = ground(bx, bz, 6 + terrain(bx, bz)).h;
  const q = droneState.plekken.find(p => !p.st) || droneState.plekken[0];
  opstijgen(
    ox,
    pl.y + (eigen || b ? Math.max(38, top(ox, oz) - pl.y + 12) : 38),
    oz,
    q ? Math.atan2(-(q.x - ox), -(q.z - oz)) : 0,
    -0.2
  );
  ui.toast(droneState.plekken.some(p => p.st) ? tekst('drone.gaVerderMet') : tekst('drone.drieSterrenGoede'), 'drone');
  if (eigen)
    zoekPlekken().then(L => {
      if (nr !== ronde || !droneState.spel) return;
      zetPlekken(
        L.map(p => ({
          ...p,
          y: terrain(p.x, p.z) + Math.max(3, (top(p.x, p.z) - terrain(p.x, p.z)) * 0.6),
          st: S[p.id] || 0,
        }))
      );
      const q = droneState.plekken.find(p => !p.st);
      if (q && !droneState.race) pl.yaw = Math.atan2(-(q.x - pl.dx), -(q.z - pl.dz));
    });
}
/** drone in de lucht zetten; de speler blijft staan waar hij stond */
export function opstijgen(x, y, z, yaw, pitch) {
  bouwHud();
  Object.assign(pl, { mode: 'drone', px: pl.x, pz: pl.z, dx: x, dy: y, dz: z });
  if (yaw !== undefined) {
    pl.yaw = yaw;
    pl.pitch = pitch;
  }
  Object.assign(d, {
    vx: 0,
    vy: 0,
    vz: 0,
    zoom: 1,
    wil: 1,
    rol: 0,
    neus: 0,
    auto: null,
    op: 0,
    neer: 0,
    zin: 0,
    snel: 0,
    flits: 0,
  });
  el.hidden = false;
  el.querySelector('.flits').style.opacity = 0;
  document.body.classList.add('dronelucht');
}
const land = () => {
  if (el) {
    el.hidden = true;
    el.querySelector('figure').hidden = true;
  }
  d.auto = null;
  document.body.classList.remove('dronelucht');
};
export function stopDrone() {
  if (droneState.spel) sluitUitslag();
  droneState.spel = false;
  droneState.race = null;
  toonRace(null);
  ronde++;
  d.keus = null;
  land();
}
G.drone = opstijgen;
G.droneWeg = land;
/** vanzelf naar een plek vliegen; hij stopt op afstand, het kader zet je zelf */
export function vliegNaar(id) {
  if (!droneState.spel || pl.mode !== 'drone') return;
  const q = id ? droneState.plekken.find(p => p.id === id) : dichtst()?.q;
  if (!q) return;
  d.keus = d.auto = q;
  speel('kies', 0.5);
  ui.toast(tekst('drone.onderwegNaarStuur', { naam: q.naam }), 'drone');
}
export const volgende = () => dichtst()?.q;
/** de poortjesrace: aanvliegen op poortje 1, de tijd loopt zodra je erdoor bent */
export async function startRace() {
  if (!droneState.spel) return;
  const nr = ronde,
    L = await raceBaan();
  if (nr !== ronde || !droneState.spel) return;
  if (!L) return void ui.toast(tekst('drone.hierIsGeen'), 'drone');
  sluitUitslag();
  const p = L[0];
  droneState.race = { L, i: 0, t: 0, klaar: false };
  d.auto = d.keus = null;
  opstijgen(p.x - p.tx * 24, p.y, p.z - p.tz * 24, Math.atan2(-p.tx, -p.tz), -0.05);
  d.foto = 0;
  toonRace(L, 0);
  ui.toast(
    document.body.classList.contains('touch')
      ? tekst('drone.poortjesKnop')
      : tekst('drone.poortjes', { toets: knopOf('Shift') }),
    'drone'
  );
}
export function stopRace() {
  if (!droneState.race) return;
  droneState.race = null;
  toonRace(null);
  sluitUitslag();
}
function raceStap(dt, x0, y0, z0) {
  const R = droneState.race;
  if (!R || R.klaar) return;
  if (R.i) R.t += dt;
  const g = R.L[R.i],
    voor = (x0 - g.x) * g.tx + (z0 - g.z) * g.tz,
    na = (pl.dx - g.x) * g.tx + (pl.dz - g.z) * g.tz;
  if ((voor < 0 && na >= 0) || (voor > 0 && na <= 0 && !R.i)) {
    const q = voor / (voor - na || 1),
      af = Math.hypot(x0 + (pl.dx - x0) * q - g.x, y0 + (pl.dy - y0) * q - g.y, z0 + (pl.dz - z0) * q - g.z);
    if (af < STRAAL) {
      R.i++;
      speel(R.i < R.L.length ? 'tel' : 'gewonnen', 0.6);
      if (R.i < R.L.length) toonRace(R.L, R.i);
      else raceKlaar();
    } else if (af < 14) {
      speel('fout', 0.5);
      ui.toast(pl.dy > g.y ? tekst('drone.eroverheenDraaiOm') : tekst('drone.netErnaastDraai'), 'drone');
    }
  }
}
function raceKlaar() {
  const R = droneState.race,
    oud = raceRecord(),
    nieuw = !oud || R.t < oud,
    geld = nieuw ? 80 : 40;
  R.klaar = true;
  toonRace(null);
  if (nieuw) bewaarRecord(R.t);
  addMoney(geld);
  toonUitslag({
    kop: nieuw && oud ? tekst('drone.nieuwRecord') : tekst('drone.allePoortjesGehaald'),
    meta: { race: 1 },
    baan: tekst('drone.poortjesIn', { n: R.L.length, tijd: klokje(R.t) }),
    rijen: [
      { naam: tekst('drone.jouwTijd'), tijd: klokje(R.t), ik: true },
      { naam: tekst('drone.record'), tijd: klokje(nieuw ? R.t : oud) },
    ],
    tekst:
      tekst('drone.erbij', { e: geld }) +
      (oud ? ' ' + tekst(nieuw ? 'drone.sneller' : 'drone.langzamer', { s: getal(Math.abs(oud - R.t), 1) }) : ''),
    knoppen: [
      [tekst('drone.nogEenKeer'), () => startRace()],
      [tekst('drone.terugNaarDe'), () => stopRace()],
    ],
  });
}
const tel = () => {
  droneState.sterren = droneState.plekken.reduce((a, q) => a + q.st, 0);
};
export const zoomDrone = k => {
  d.wil = clamp(d.wil * k, 1, 6);
};

G.droneStap = (dt, cam) => {
  // vooruit is de kijkrichting over de grond; loslaten is rustig uitzweven
  const op = input.hb || d.op,
    neer = input.down || d.neer;
  if (d.zin) zoomDrone(Math.exp(d.zin * dt * 1.4));
  d.foto -= dt;
  if (d.auto && (Math.hypot(input.x, input.y) > 0.25 || op || neer)) d.auto = null;
  const s = Math.sin(pl.yaw),
    c = Math.cos(pl.yaw),
    snel = input.run || !!d.snel || !!d.auto,
    top = snel ? 42 : 13,
    a = snel ? 30 : 16;
  let wx = (-s * input.y + c * input.x) * top,
    wz = (-c * input.y - s * input.x) * top,
    wy = (d.op || d.neer ? (d.op ? 1 : 0) - (d.neer ? 1 : 0) : input.hoog || 0) * (snel ? 16 : 7);
  if (d.auto) {
    const q = d.auto,
      ex = q.x - pl.dx,
      ez = q.z - pl.dz,
      l = Math.hypot(ex, ez) || 1,
      stop = clamp(q.r * 7, 200, 600),
      rest = l - stop,
      v = clamp(rest * 0.9, 0, 90),
      hg = ground(pl.dx, pl.dz, 1e9).h + 95,
      k = 1 - Math.exp(-dt * 2.5);
    wx = (ex / l) * v;
    wz = (ez / l) * v;
    wy = clamp((hg - pl.dy) * 0.8, -14, 18);
    const dy = Math.atan2(-ex, -ez) - pl.yaw;
    pl.yaw += Math.atan2(Math.sin(dy), Math.cos(dy)) * k;
    pl.pitch = lerp(pl.pitch, -0.3, k);
    d.wil = 1;
    if (rest < 6 && Math.abs(hg - pl.dy) < 12) {
      d.auto = null;
      speel('klaar', 0.5);
      ui.toast(tekst('drone.bijZetHem', { naam: q.naam }), 'drone');
    }
  }
  const naar = (v, w, m) => v + clamp((w - v) * 2.6, -m, m) * dt;
  d.vx = naar(d.vx, wx, a * 1.6);
  d.vz = naar(d.vz, wz, a * 1.6);
  d.vy = naar(d.vy, wy, a * 1.4);
  omBomen();
  const x0 = pl.dx,
    y0 = pl.dy,
    z0 = pl.dz;
  pl.dx += d.vx * dt;
  pl.dz += d.vz * dt;
  pl.dy += d.vy * dt;
  d.bots -= dt;
  d.rand -= dt;
  if (rand(pl.dx, pl.dz) < -80) {
    const o = { x: pl.dx, z: pl.dz };
    terug(o, -80);
    pl.dx = o.x;
    pl.dz = o.z;
    if (d.rand <= 0 && !d.auto) {
      d.rand = 8;
      ui.toast(tekst('drone.verderReiktHet'), 'drone');
    }
  }
  const m = Math.hypot(pl.dx - x0, pl.dz - z0);
  if (m > 0.001) {
    const q = 0.9 / m,
      f = rayWalls(x0, pl.dy, z0, pl.dx + (pl.dx - x0) * q, pl.dy, pl.dz + (pl.dz - z0) * q);
    if (f < 1) {
      pl.dx = x0;
      pl.dz = z0;
      if (d.auto) {
        pl.dy += 14 * dt;
        d.vx = d.vz = 0;
      } else {
        if (d.bots <= 0 && Math.hypot(d.vx, d.vz) > 4) {
          d.bots = 1.2;
          speel('bots', 0.45);
          G.rumble?.(0.4, 0.3, 140);
        }
        d.vx *= -0.25;
        d.vz *= -0.25;
      }
    }
  } // niet door gevels
  if (d.vy < 0) {
    const h = dak(pl.dx, pl.dz);
    if (h !== null && pl.dy < h + 0.7 && pl.dy - d.vy * dt >= h - 0.3) {
      pl.dy = h + 0.7;
      d.vy = 0;
    }
  } // niet door het dak zakken
  const g = ground(pl.dx, pl.dz, pl.dy + 1).h;
  if (pl.dy < g + 0.7) {
    pl.dy = g + 0.7;
    d.vy = Math.max(0, d.vy);
  }
  if (pl.dy > g + TOP) {
    pl.dy = lerp(pl.dy, g + TOP, 1 - Math.exp(-dt * 4));
    if (d.vy > 1 && d.let <= 0) {
      d.let = 20;
      ui.toast(tekst('drone.hogerDanMeter'), 'hoogte');
    }
    d.vy = Math.min(d.vy, 0);
  }
  d.let -= dt;
  const vv = (-s * d.vx - c * d.vz) / 42,
    zij = (c * d.vx - s * d.vz) / 42;
  d.neus = lerp(d.neus, -vv * 0.07, 1 - Math.exp(-dt * 4));
  d.rol = lerp(d.rol, -zij * 0.12, 1 - Math.exp(-dt * 4));
  pl.pitch = clamp(pl.pitch, -1.5, 0.6);
  d.zoom = lerp(d.zoom, d.wil, 1 - Math.exp(-dt * 7));
  const w = 1 / d.zoom,
    t = G.time;
  cam.position.set(pl.dx, pl.dy + Math.sin(t * 1.7) * 0.05, pl.dz);
  cam.rotation.set(
    pl.pitch + d.neus * w + Math.sin(t * 0.9) * 0.0022 * w,
    pl.yaw + Math.sin(t * 0.61) * 0.0026 * w,
    d.rol * w,
    'YXZ'
  );
  const f = (2 * Math.atan(Math.tan((29 * Math.PI) / 180) / d.zoom) * 180) / Math.PI;
  if (Math.abs(f - cam.fov) > 0.01) {
    cam.fov = f;
    cam.updateProjectionMatrix();
    G.fovDirty = true;
  }
  cam.updateMatrixWorld();
  pl.vis = 0;
  pl.show = true;
  hud(dt, cam, g);
  raceStap(dt, x0, y0, z0);
  G.droneGeluid = Math.min(1, Math.hypot(d.vx, d.vy, d.vz) / 42);
};
const set = (e, t) => {
  if (e._t !== t) {
    e._t = t;
    e.textContent = t;
  }
};
function hud(dt, cam, g) {
  const st = el.querySelector('.stand').children;
  set(st[0], String(Math.round(pl.dy - g)));
  set(st[2], String(Math.round(Math.hypot(d.vx, d.vy, d.vz) * 3.6)));
  set(st[4], getal(d.zoom, 1) + '×');
  if (d.eind > 0 && (d.eind -= dt) <= 0 && droneState.spel) toonEinde();
  if (d.flits > 0) {
    d.flits -= dt * 3.2;
    el.querySelector('.flits').style.opacity = Math.max(0, d.flits);
  }
  if (kaartT > 0) {
    kaartT -= dt;
    if (kaartT <= 0) el.querySelector('figure').hidden = true;
  }
  const ver = el.querySelector('[data-d=ver]'),
    terugK = el.querySelector('[data-d=terug]');
  ver.hidden = !droneState.spel || !!droneState.race;
  el.querySelector('[data-d=snel]').hidden = !droneState.race;
  terugK.hidden = droneState.spel;
  set(ver, d.auto ? tekst('drone.stop') : tekst('knop.ver'));
  const D = el.querySelector('.doel');
  let q = null,
    k = null;
  const R = droneState.race;
  if (droneState.spel && !d.auto && !R) {
    if (d.keus && d.keus.st < 3) {
      k = keur(d.keus, cam);
      if (k) q = d.keus;
    }
    if (!q)
      for (const p of droneState.plekken) {
        if (p.st === 3) continue;
        const r = keur(p, cam);
        if (r && (!k || r[0] > k[0])) {
          q = p;
          k = r;
        }
      }
  }
  if (R) {
    const p = R.L[R.i];
    if (p && !R.klaar)
      q = { x: p.x, y: p.y, z: p.z, r: STRAAL * 2, naam: tekst('drone.poortje', { n: R.i + 1 }), st: 0 };
  } else if (droneState.spel && !q) q = dichtst()?.q;
  D.hidden = !q || (!!R && Math.hypot(q.x - pl.dx, q.z - pl.dz) < 30);
  if (!q) return;
  V.set(q.x, q.y + q.r * 0.5, q.z).project(cam);
  const voor = V.z < 1,
    binnen = voor && Math.abs(V.x) < 0.7,
    x = binnen ? V.x : voor ? clamp(V.x, -0.36, 0.36) : V.x > 0 ? -0.36 : 0.36,
    y = binnen ? clamp(V.y, -0.2, 0.62) : 0.1;
  D.style.transform = `translate(${((x * 0.5 + 0.5) * innerWidth).toFixed(1)}px,${((-y * 0.5 + 0.5) * innerHeight).toFixed(1)}px) translate(-50%,-100%)`;
  D.classList.toggle('goed', !!k && k[0] === 3);
  const af = Math.hypot(q.x - pl.dx, q.z - pl.dz),
    kant = binnen ? '' : (voor ? V.x > 0 : V.x <= 0) ? 'rechts' : 'links';
  D.classList.toggle('links', kant === 'links');
  D.classList.toggle('rechts', kant === 'rechts');
  set(D.children[0], q.naam);
  set(
    D.children[1],
    d.auto
      ? tekst('drone.onderwegNog', { a: afstand(af) })
      : k
        ? k[1]
        : kant
          ? tekst(kant === 'links' ? 'drone.draaiLinks' : 'drone.draaiRechts', { a: afstand(af) })
          : af < 220 && !R
            ? tekst('drone.nietGoedTe')
            : afstand(af)
  );
  set(D.children[2], k ? ster(k[0]) : q.st ? ster(q.st) : '');
  set(D.children[3], k ? vinkjes(k) : '');
}
/** de sluiter: het beeld van dit moment vastleggen en keuren */
export function maakFoto() {
  if (pl.mode !== 'drone' || G.naBeeld || d.foto > 0) return false;
  d.foto = 0.7;
  G.naBeeld = (cv, cam) => {
    const F = el.querySelector('figure'),
      c = F.firstChild,
      x = c.getContext('2d'),
      v = cv.width / cv.height,
      h = v > 16 / 9 ? cv.height : (cv.width * 9) / 16,
      b = (h * 16) / 9;
    x.drawImage(cv, (cv.width - b) / 2, (cv.height - h) / 2, b, h, 0, 0, 960, 540);
    d.flits = 1;
    sfx.sluiter?.();
    let best = null,
      k = null;
    for (const q of droneState.plekken) {
      const r = droneState.spel && keur(q, cam);
      if (r && (!k || r[0] > k[0] || (r[0] === k[0] && q.st < best.st))) {
        best = q;
        k = r;
      }
    }
    const L = licht(),
      mooi = L === 'ochtendlicht' || L === 'avondlicht',
      nieuw = best && k[0] > best.st,
      eerst = best && !best.st;
    let geld = 0;
    if (nieuw) {
      geld = (k[0] - best.st) * 20 + (mooi ? 10 : 0);
      best.st = k[0];
      tel();
      const S = lees();
      S[best.id] = best.st;
      try {
        localStorage.setItem(KEY, JSON.stringify(S));
      } catch {}
      addMoney(geld);
      speel(k[0] === 3 ? 'record' : 'goed', 0.6);
      if (best === d.keus && k[0] === 3) d.keus = null;
    }
    const C = F.lastChild.children;
    C[0].textContent = best ? best.naam : tekst('drone.vrijeFoto');
    C[1].textContent = best ? ster(k[0]) : '';
    C[2].textContent = best ? vinkjes(k) : '';
    C[3].textContent = !best
      ? droneState.spel
        ? tekst('drone.hierStaatGeen')
        : ''
      : !nieuw
        ? tekst('drone.alMet', { n: best.st })
        : k[0] === 3
          ? best.tekst
          : tekst('drone.voorMeerSterren', { tip: k[1] });
    C[4].textContent = !best ? '' : nieuw ? (mooi ? tekst('licht.' + L, { e: geld, x: 10 }) : euro(geld)) : '';
    F.hidden = false;
    kaartT = best && k[0] === 3 && nieuw ? 8 : 4.5;
    const id = best?.id,
      st = best ? k[0] : 0,
      naam = C[0].textContent;
    c.toBlob(
      bl => {
        if (!bl) return;
        droneState.album.push({ u: URL.createObjectURL(bl), naam, st });
        if (droneState.album.length > 40) URL.revokeObjectURL(droneState.album.shift().u);
        if (id && (!bewaard[id] || st >= bewaard[id].st)) zet(id, { blob: bl, st, licht: L });
      },
      'image/jpeg',
      0.9
    );
    if (eerst && droneState.plekken.every(q => q.st)) {
      sfx.win?.();
      addMoney(300);
      d.eind = 2.5;
    } else if (nieuw && droneState.plekken.every(q => q.st === 3)) {
      sfx.win?.();
      d.eind = 2.5;
    }
  };
  return true;
}
/** de uitslag: alle plekken onder elkaar met hun sterren */
export function toonEinde(opnieuw) {
  const n = droneState.sterren,
    max = droneState.plekken.length * 3,
    mis = droneState.plekken.filter(q => q.st < 3).length;
  toonUitslag({
    kop: n === max ? tekst('drone.allesPerfect') : tekst('drone.reeksCompleet'),
    baan: tekst('drone.vanSterren', { n, max }),
    rijen: droneState.plekken.map(q => ({ naam: q.naam, tijd: ster(q.st) })),
    tekst: n === max ? tekst('drone.elkePlekStaat') : tekst('drone.nogMooier', { n: mis }),
    knoppen: [
      [tekst('drone.verderVliegen'), () => {}],
      [tekst('drone.fotoalbum'), () => toonAlbum()],
      [
        tekst('drone.opnieuwBeginnen'),
        () =>
          toonUitslag({
            kop: tekst('drone.allesWissen'),
            meta: { vraag: 1 },
            baan: tekst('drone.alJeFotos'),
            rijen: [],
            tekst: tekst('drone.ditKunJe'),
            knoppen: [
              [tekst('drone.nietWissen'), () => {}],
              [
                tekst('drone.zekerWetenAlles'),
                opnieuw ||
                  (() => {
                    wisFotos();
                    G.switchMode('drone');
                  }),
              ],
            ],
          }),
      ],
    ],
  });
}
/** fotoalbum: de beste foto van elke plek (blijft bewaard) en daaronder de foto's van deze keer */
export function toonAlbum() {
  if (document.getElementById('album')) return;
  const a = document.createElement('dialog');
  a.id = 'album';
  a.innerHTML = `<header><h2>${tekst('drone.fotoalbum')}</h2><div><button type="button" class="col" hidden>${tekst('drone.collageOpslaan')}</button> <button type="button" class="sl">${tekst('drone.sluiten')}</button></div></header><div></div>`;
  const L = a.lastChild;
  const kaart = (u, naam, onder, bestand) => {
    const k = document.createElement(u ? 'a' : 'button');
    if (u) {
      k.href = u;
      k.download = `${bestand.replace(/[^\w-]+/g, '-')}.jpg`;
      k.title = tekst('drone.klikOmTe');
      k.innerHTML = '<img alt=""><b></b><em></em>';
      k.children[0].src = u;
    } else {
      k.type = 'button';
      k.innerHTML = '<span></span><b></b><em></em>';
    }
    k.children[1].textContent = naam;
    k.children[2].textContent = onder;
    L.append(k);
    return k;
  };
  if (droneState.spel)
    for (const q of droneState.plekken) {
      const f = bewaard[q.id],
        w = document.createElement('div'),
        m = Math.hypot(q.x - pl.dx, q.z - pl.dz);
      const k = kaart(f?.u, q.naam, q.st ? ster(q.st) : '', q.naam);
      if (!f) k.children[0].textContent = q.st ? tekst('drone.geenBeeldBewaard') : tekst('drone.nogNietGefotografeerd');
      w.append(k);
      if (q.st < 3) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'erheen';
        b.textContent = tekst('drone.vliegErheen', { a: afstand(m) });
        b.onclick = () => {
          a.close();
          vliegNaar(q.id);
        };
        w.append(b);
        if (!f) k.onclick = b.onclick;
      }
      L.append(w);
    }
  const rest = [...droneState.album].reverse().filter(f => !droneState.spel || !f.st);
  if (rest.length) {
    const h = document.createElement('h3');
    h.textContent = droneState.spel ? tekst('drone.vrijeFotosVan') : tekst('drone.vanDezeKeer');
    L.append(h);
    for (const f of rest) kaart(f.u, f.naam, f.st ? ster(f.st) : '', f.naam);
  }
  if (!L.children.length) L.textContent = tekst('drone.nogGeenFotos', { toets: knopOf('F') });
  const colBtn = a.querySelector('.col');
  if (colBtn && droneState.album.length >= 2) {
    colBtn.hidden = false;
    colBtn.onclick = async () => {
      const items = [...droneState.album].slice(-4);
      const cv = document.createElement('canvas');
      cv.width = 1920;
      cv.height = 1080;
      const cx = cv.getContext('2d');
      cx.fillStyle = '#0c1319';
      cx.fillRect(0, 0, 1920, 1080);
      const imgs = await Promise.all(
        items.map(
          it =>
            new Promise(res => {
              const im = new Image();
              im.onload = () => res([im, it]);
              im.onerror = () => res(null);
              im.src = it.u;
            })
        )
      );
      const goed = imgs.filter(Boolean),
        pad = 20,
        w = (1920 - pad * 3) / 2,
        h = (1080 - pad * 3) / 2;
      goed.forEach(([im, it], i) => {
        const x = pad + (i % 2) * (w + pad),
          y = pad + Math.floor(i / 2) * (h + pad);
        cx.drawImage(im, x, y, w, h);
        cx.fillStyle = 'rgba(12,19,25,.72)';
        cx.fillRect(x, y + h - 46, w, 46);
        cx.fillStyle = '#fff';
        cx.font = 'bold 24px system-ui, sans-serif';
        cx.fillText(`${it.naam}${it.st ? '  ' + ster(it.st) : ''}`, x + 16, y + h - 15);
      });
      cx.fillStyle = 'rgba(255,255,255,.9)';
      cx.font = 'bold 20px system-ui, sans-serif';
      cx.fillText(`${STAD.naam} — Open City Engine`, pad, 1080 - 6);
      cv.toBlob(
        bl => {
          if (!bl) return;
          const u = URL.createObjectURL(bl),
            lk = document.createElement('a');
          lk.href = u;
          lk.download = `${STAD.id || 'stad'}-collage.jpg`;
          lk.click();
          setTimeout(() => URL.revokeObjectURL(u), 2000);
          ui.toast(tekst('drone.fotoCollageOpgeslagen'), 'foto');
        },
        'image/jpeg',
        0.92
      );
    };
  }
  document.body.append(a);
  input.enabled = false;
  G.losMuis?.();
  a.addEventListener('keydown', e => e.stopPropagation());
  a.onclose = () => {
    a.remove();
    input.enabled = true;
  };
  a.querySelector('.sl').onclick = () => a.close();
  a.showModal();
}
export function wisFotos() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
  for (const id in bewaard) {
    URL.revokeObjectURL(bewaard[id].u);
    delete bewaard[id];
  }
  wisBewaard();
  for (const q of droneState.plekken) q.st = 0;
  d.keus = d.auto = null;
  d.eind = 0;
  tel();
}
/** wissen in de keuzes gaat in twee stappen: eerst "Album wissen", dan pas echt */
let vraag = 0;
export const wisKeuzes = () =>
  performance.now() - vraag > 8000
    ? [
        {
          t: tekst('drone.albumWissen'),
          blijf: 1,
          f: () => {
            vraag = performance.now();
          },
        },
      ]
    : [
        {
          t: tekst('drone.zekerWetenAlles'),
          f: () => {
            vraag = 0;
            wisFotos();
            G.switchMode('drone');
          },
        },
        {
          t: tekst('drone.nietWissen'),
          blijf: 1,
          f: () => {
            vraag = 0;
          },
        },
      ];
export const droneMarkers = () =>
  droneState.race
    ? droneState.race.L.slice(droneState.race.i).map((p, i) => ({
        x: p.x,
        z: p.z,
        r: i ? 4 : 7,
        c: i ? '#fff' : '#ff7a1a',
        s: '#7a3a00',
        tx: '',
      }))
    : droneState.spel
      ? droneState.plekken.map(q => ({
          x: q.x,
          z: q.z,
          r: q === d.keus ? 10 : 7,
          c: q.st ? '#3ddc84' : '#ffc917',
          s: '#5a4500',
          tx: q.st ? String(q.st) : '',
        }))
      : [];
export const droneStand = () => {
  const R = droneState.race;
  if (R)
    return {
      icoon: 'drone',
      groot: R.i,
      eenheid: tekst('drone.vanPoortjes', { n: R.L.length }),
      t: R.i ? tekst('drone.doorDeOranje') : tekst('drone.klokStartBij'),
      s: raceRecord() ? tekst('drone.record2', { tijd: klokje(raceRecord()) }) : '',
      rechts: { groot: klokje(R.t) },
    };
  if (!droneState.plekken.length)
    return { icoon: 'drone', groot: 0, eenheid: tekst('drone.plekken'), t: tekst('drone.mooiePlekkenZoeken') };
  const n = droneState.plekken.filter(q => q.st).length,
    v = dichtst(),
    mooier = droneState.plekken.filter(q => q.st < 3).length;
  return {
    icoon: 'drone',
    groot: n,
    eenheid: tekst('drone.vanPlekken', { n: droneState.plekken.length }),
    t: v ? v.q.naam : tekst('drone.allesPerfect'),
    s: v
      ? n === droneState.plekken.length
        ? tekst('drone.teVerbeteren', { n: mooier, a: afstand(v.d) })
        : afstand(v.d)
      : '',
    rechts: { groot: '★ ' + droneState.sterren, s: tekst('drone.van', { n: droneState.plekken.length * 3 }) },
  };
};
