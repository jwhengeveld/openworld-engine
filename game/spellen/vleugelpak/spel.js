// Vleugelpak: je springt uit een helikopter boven de stad, zweeft rakelings over daken en bomen, trekt je parachute open en landt op een doel.
import { knopOf } from '../../engine/kern/invoer/acties.js';
import * as T from 'three';
import { haak } from '../../engine/kern/haken.js';
import { G, ground, cls, clamp, lerp, terrain, CLS, GEB, rand } from '../../engine/kern/core.js';
import { STAD, STAD_ID, sleutel } from '../../engine/kern/stad.js';
import { pl } from '../../engine/speler/player.js';
import { input } from '../../engine/kern/input.js';
import { sfx } from '../../engine/geluid/audio.js';
import { speel } from '../../engine/geluid/klank.js';
import { ui } from '../../engine/kern/melding.js';
import { setWeather, setSeason } from '../../engine/beeld/sky.js';
import { zetLive } from '../../engine/kern/live.js';
import { stroomKlaar } from '../../engine/wereld/world.js';
import { vakKlaar } from '../../engine/wereld/vakken.js';
import { warmOp } from '../../engine/beeld/opwarmen.js';
import { botM } from '../../engine/leven/mensen.js';
import { keuzes } from '../../engine/scherm/hud.js';
import { setView } from '../../engine/beeld/view.js';
import { toonUitslag, sluitUitslag } from '../uitslag.js';
import { Linten } from '../../engine/bouw/lint.js';
import { LAAG } from '../deel.js';
import { laadKaart, top, dichtbij } from './hoogte.js';
import { zweef, hang } from './vlucht.js';
import { helikopter, vleugeldoek, helm, parachute, doel, DEURPLEK } from './model.js';
import { getal as cijfers, komma, snelheid } from '../../engine/kern/taal/taal.js';
import { t as tekst } from './taal/index.js';

/** nooit in een huis of in het water achterblijven: de dichtstbijzijnde plek met niets boven je, ook een meter om je heen */
function vrijePlek(x, z) {
  const vrij = (x, z) =>
    cls(x, z) !== CLS.water &&
    cls(x, z) !== CLS.building &&
    [
      [0, 0],
      [1.5, 0],
      [-1.5, 0],
      [0, 1.5],
      [0, -1.5],
    ].every(([a, b]) => top(x + a, z + b) - terrain(x + a, z + b) < 1) &&
    rand(x, z) > 5;
  for (let r = 0; r <= 400; r += 3)
    for (let a = 0; a < 6.28; a += 3 / Math.max(r, 3)) {
      const px = x + Math.cos(a) * r,
        pz = z + Math.sin(a) * r;
      if (vrij(px, pz)) return [px, pz];
      if (!r) break;
    }
  return STAD.startWeg || [x, z];
}
/** van: de helikopter hangt boven dit punt; naar: waar de plek zelf is; doelen: open plekken op de grond */
/* de plekken met de hand zijn van Nieuwegein; een andere stad geeft "vleugelpak" in stad.json of krijgt er vijf rond haar beginpunt */
const VAST = [
  {
    id: 'plein',
    get naam() {
      return tekst('vlucht.plek.stadsplein');
    },
    hoog: 560,
    naar: [60, 20],
    uit: [-0.35, 1],
    doelen: [
      [-30, 20],
      [114, -82],
      [210, -178],
    ],
  },
  {
    id: 'park',
    get naam() {
      return tekst('vlucht.plek.park');
    },
    hoog: 580,
    naar: [-1, 900],
    uit: [-0.2, -1],
    doelen: [
      [-43, 942],
      [-67, 666],
      [-193, 996],
    ],
  },
  {
    id: 'sluis',
    get naam() {
      return tekst('vlucht.plek.sluis');
    },
    hoog: 600,
    naar: [-407, 523],
    uit: [1, -0.5],
    doelen: [
      [-413, 541],
      [-611, 679],
      [-77, 493],
    ],
  },
  {
    id: 'fort',
    get naam() {
      return tekst('vlucht.plek.fort');
    },
    hoog: 650,
    naar: [1034, -1087],
    uit: [-1, 0.2],
    doelen: [
      [1052, -1189],
      [896, -1177],
      [890, -1291],
    ],
  },
  {
    id: 'rivier',
    get naam() {
      return tekst('vlucht.plek.rivier');
    },
    hoog: 700,
    naar: [547, 2239],
    uit: [-0.2, -1],
    doelen: [
      [673, 2305],
      [829, 2203],
      [733, 2113],
    ],
  },
  {
    id: 'ziekenhuis',
    get naam() {
      return tekst('vlucht.plek.ziekenhuis');
    },
    hoog: 620,
    naar: [-190, 235],
    uit: [-1, -0.4],
    doelen: [
      [-28, 265],
      [-52, 499],
    ],
  },
];
const [BX, BZ] = STAD.start || STAD.startWeg || [0, 0];
export const PLEKKEN = STAD.vleugelpak?.length
  ? STAD.vleugelpak
  : STAD_ID === 'nieuwegein'
    ? VAST
    : [
        ['midden', 0, 0],
        ['noord', 0, -700],
        ['oost', 700, 0],
        ['zuid', 0, 700],
        ['west', -700, 0],
      ]
        .map(([id, dx, dz]) => ({
          id,
          get naam() {
            return tekst('kant.' + id);
          },
          hoog: 600,
          naar: [BX + dx, BZ + dz],
          uit: [-(dx || 1), -dz || 0],
        }))
        .filter(p => {
          const [x, z] = p.naar;
          return x > GEB.x + 100 && x < GEB.x + GEB.w - 100 && z > GEB.z + 100 && z < GEB.z + GEB.h - 100;
        });
/** drie open plekken om op te landen: vlak bij het doel, niets erboven en geen water, ruim uit elkaar */
function openPlekken([nx, nz]) {
  const uit = [],
    vrij = (x, z) =>
      cls(x, z) !== CLS.water &&
      [
        [0, 0],
        [6, 0],
        [-6, 0],
        [0, 6],
        [0, -6],
      ].every(([a, b]) => top(x + a, z + b) - terrain(x + a, z + b) < 1);
  for (let r = 0; r <= 600 && uit.length < 3; r += 20)
    for (let a = 0; a < 6.28 && uit.length < 3; a += 20 / Math.max(r, 20)) {
      const x = Math.round(nx + Math.cos(a) * r),
        z = Math.round(nz + Math.sin(a) * r);
      if (vrij(x, z) && uit.every(o => Math.hypot(o[0] - x, o[1] - z) > 110)) uit.push([x, z]);
    }
  return uit.length ? uit : [[nx, nz]];
}
const st = {
  aan: false,
  fase: 'uit',
  t: 0,
  ft: 0,
  plek: PLEKKEN[0],
  x: 0,
  y: 0,
  z: 0,
  psi: 0,
  gam: 0,
  V: 0,
  rol: 0,
  stuw: 0,
  af: 99,
  stuws: 3,
  punten: 0,
  reeks: 0,
  weg: 0,
  reeksPunten: 0,
  trap: 0,
  vh: 0,
  vy: 0,
  opent: 0,
  beeld: 0,
  fp: false,
  landing: 0,
  reden: '',
  soort: '',
  stuwVast: false,
  nr: 0,
  ster: 0,
  grond: 0,
  poorten: [],
  poort: 0,
  raak: 0,
  bonus: 0,
};
let grp = null,
  heli = null,
  doek = null,
  muts = null,
  scherm = null,
  ringen = [],
  bogen = [],
  rook = null,
  merk = null,
  warm = false,
  snap = true;
const M = new T.Matrix4(),
  Q = new T.Quaternion(),
  Q0 = new T.Quaternion(),
  E = new T.Euler(),
  P = new T.Vector3(),
  X = new T.Vector3(),
  Y = new T.Vector3(),
  Z = new T.Vector3(),
  V1 = new T.Vector3(),
  V2 = new T.Vector3(),
  off = new T.Vector3(),
  kijk = new T.Vector3(),
  H = new T.Vector3();
const aanraak = () => document.body.classList.contains('touch'),
  knop = () => (aanraak() ? tekst('vlucht.actie') : knopOf('E'));
const getal = n => cijfers(Math.round(n), 0, true),
  beste = p => {
    try {
      return +localStorage.getItem(sleutel('vleugelpak-' + p.id)) || 0;
    } catch {
      return 0;
    }
  };

function bouw(scene) {
  grp = new T.Group();
  grp.visible = false;
  heli = helikopter();
  doek = vleugeldoek();
  muts = helm();
  scherm = parachute();
  ringen = [doel(), doel(), doel()];
  grp.add(heli, doek, muts, scherm, ...ringen);
  scene.add(grp);
  const oranje = new T.MeshStandardMaterial({
      color: 0xff7a1a,
      emissive: 0xff5a00,
      emissiveIntensity: 0.7,
      roughness: 0.4,
    }),
    wit = new T.MeshStandardMaterial({ color: 0xe8ebee, roughness: 0.5 }),
    vorm = new T.TorusGeometry(POORT, 0.5, 8, 40);
  bogen = [0, 1, 2, 3].map(() => {
    const m = new T.Mesh(vorm, wit);
    m.userData = { oranje, wit };
    m.visible = false;
    grp.add(m);
    return m;
  });
  rook = new Linten(
    scene,
    [
      [1, 0.35, 0.04],
      [0.95, 0.95, 0.95],
    ],
    { n: 90, stap: 0.05, breedte: t => 0.1 + Math.sqrt(t) * 0.9, dekking: 0.5 }
  );
  // de speler tekent met de andere mensen mee, maar hier in een eigen houding
  haak('figuren', (human, zetMens) => {
    if (st.aan) tekenSpeler(zetMens);
  });
  haak('handen', handen, true);
}

function start(plek) {
  zetLive(false);
  setView('3d', true);
  G.hour = 13.2;
  setWeather('helder', true);
  setSeason('zomer', true);
  st.aan = true;
  grp.visible = true;
  let id;
  try {
    id = localStorage.getItem(sleutel('vleugelpak'));
  } catch {}
  sprong(plek || PLEKKEN.find(p => p.id === id) || PLEKKEN[0]);
  if (!warm && G.tekenNu) {
    warm = true;
    for (const o of [heli, doek, muts, scherm, ...ringen, ...bogen]) o.visible = true;
    try {
      warmOp(grp, G.tekenNu);
    } catch {}
    zichtbaar();
    toonBogen();
  }
}
function stop() {
  if (!st.aan) return;
  st.aan = false;
  st.fase = 'uit';
  st.nr++;
  grp.visible = false;
  rook?.wis();
  if (merk) merk.hidden = true;
  sluitUitslag();
  document.getElementById('fade')?.classList.remove('on');
  G.vlucht = null;
  pl.air = 0;
  if (pl.mode === 'plane') {
    const [x, z] = vrijePlek(pl.x, pl.z);
    Object.assign(pl, {
      mode: 'walk',
      show: true,
      fp: false,
      nitroOn: false,
      x,
      z,
      y: ground(x, z, terrain(x, z) + 2.5).h,
      vy: 0,
      v: 0,
      vx: 0,
      vz: 0,
    });
  }
}
/** een nieuwe sprong: de helikopter hangt klaar en de stad eronder wordt geladen */
function sprong(plek) {
  const nr = ++st.nr,
    [nx, nz] = plek.naar,
    l = Math.hypot(...plek.uit),
    x = nx + (plek.uit[0] / l) * 950,
    z = nz + (plek.uit[1] / l) * 950;
  sluitUitslag();
  try {
    localStorage.setItem(sleutel('vleugelpak'), plek.id);
  } catch {}
  Object.assign(st, {
    plek,
    fase: 'laden',
    t: 0,
    ft: 0,
    x,
    y: plek.hoog,
    z,
    psi: Math.atan2(-(nz - z), nx - x),
    gam: 0,
    V: 0,
    rol: 0,
    stuw: 0,
    stuws: 3,
    punten: 0,
    reeks: 0,
    weg: 0,
    reeksPunten: 0,
    trap: 0,
    opent: 0,
    landing: 0,
    reden: '',
    soort: '',
    af: 99,
  });
  st.poorten = [];
  st.poort = st.raak = st.bonus = 0;
  rook?.wis();
  toonBogen();
  H.set(x, plek.hoog, z);
  heli.position.copy(H);
  heli.rotation.set(0, st.psi, 0);
  heli.updateMatrixWorld(true);
  deurstand();
  snap = true;
  st.fp = false;
  st.beeld = 0;
  Object.assign(pl, {
    mode: 'plane',
    x: st.x,
    y: st.y,
    z: st.z,
    h: st.psi,
    v: 0,
    show: false,
    fp: false,
    nitro: 1,
    nitroOn: false,
    air: 1,
  });
  zichtbaar();
  ringen.forEach(r => {
    r.visible = false;
  });
  document.getElementById('fade')?.classList.add('on');
  G.eye.set(x, plek.hoog, z);
  vakKlaar(x, z)
    .then(() => Promise.race([Promise.all([laadKaart(), stroomKlaar(x, z)]), new Promise(r => setTimeout(r, 15000))]))
    .then(() => {
      if (!st.aan || nr !== st.nr) return;
      plek.doelen ||= openPlekken(plek.naar);
      st.fase = 'deur';
      st.ft = 0;
      snap = true;
      document.getElementById('fade')?.classList.remove('on');
      deurstand();
      legPoorten();
      toonBogen();
      plek.doelen.forEach(([x, z], i) => {
        const r = ringen[i];
        if (r) {
          r.position.set(x, terrain(x, z) + 0.14, z);
          r.visible = true;
        }
      });
      ui.toast(
        tekst(aanraak() ? 'vlucht.tikSpring' : 'vlucht.drukSpring', { plek: plek.naam, toets: knop() }),
        'vleugel'
      );
    });
}
/** vier poortjes op de weg van de helikopter naar de plek: steeds lager, een beetje zigzag en altijd ruim boven de daken */
const POORT = 9;
function legPoorten() {
  const [nx, nz] = st.plek.naar,
    dx = nx - st.x,
    dz = nz - st.z,
    l = Math.hypot(dx, dz) || 1,
    fx = dx / l,
    fz = dz / l,
    kant = Math.random() < 0.5 ? -1 : 1;
  st.poorten = [
    [230, 125, 0],
    [400, 205, 30],
    [570, 270, -30],
    [730, 325, 0],
  ].map(([ver, zak, zij]) => {
    const x = st.x + fx * ver - fz * zij * kant,
      z = st.z + fz * ver + fx * zij * kant;
    let dak = top(x, z);
    for (let a = 0; a < 6.28; a += 0.785) dak = Math.max(dak, top(x + Math.cos(a) * 11, z + Math.sin(a) * 11));
    return { x, y: Math.max(dak + POORT + 6, st.y - zak), z, ry: Math.atan2(fx, fz) };
  });
  st.poort = 0;
  st.raak = 0;
  st.bonus = 0;
}
/** de volgende oranje, die erna wit */
function toonBogen() {
  bogen.forEach((m, i) => {
    const p = st.poorten[i];
    m.visible = !!p && i >= st.poort && i < st.poort + 2 && (st.fase === 'deur' || st.fase === 'vlucht');
    if (!p) return;
    m.position.set(p.x, p.y, p.z);
    m.rotation.y = p.ry;
    m.material = i === st.poort ? m.userData.oranje : m.userData.wit;
  });
}
/** door het vlak van het poortje: erdoor levert punten op, hoe dichter bij het midden hoe meer */
function poorten(x0, y0, z0) {
  const p = st.poorten[st.poort];
  if (!p) return;
  const nx = Math.sin(p.ry),
    nz = Math.cos(p.ry),
    voor = (x0 - p.x) * nx + (z0 - p.z) * nz,
    na = (st.x - p.x) * nx + (st.z - p.z) * nz;
  if (voor >= 0 || na < 0) return;
  const q = voor / (voor - na),
    af = Math.hypot(x0 + (st.x - x0) * q - p.x, y0 + (st.y - y0) * q - p.y, z0 + (st.z - z0) * q - p.z);
  st.poort++;
  if (af < POORT) {
    const erbij = af < 3 ? 250 : 150;
    st.raak++;
    st.bonus += erbij;
    sfx.ring?.();
    ui.toast(
      af < 3
        ? tekst('vlucht.middenErdoorPunten', { n: erbij })
        : tekst('vlucht.poortjePunten', { nr: st.raak, n: erbij }),
      'poort' + st.poort
    );
  } else {
    speel('fout', 0.5);
    ui.toast(tekst('vlucht.naastHetPoortje'), 'poort' + st.poort);
  }
  toonBogen();
}
/** waar je heen moet: het volgende poortje, of onder het scherm het dichtstbijzijnde doel */
function mik() {
  if (st.fase === 'vlucht') {
    const p = st.poorten[st.poort];
    return p && st.ft > 0.8 ? { x: p.x, y: p.y, z: p.z, op: 12 } : null;
  }
  if (st.fase !== 'scherm') return null;
  let b = null,
    bd = 1e9;
  for (const [x, z] of st.plek.doelen || []) {
    const d = Math.hypot(x - st.x, z - st.z);
    if (d < bd) {
      bd = d;
      b = { x, y: terrain(x, z) + 0.5, z, op: 3 };
    }
  }
  return bd > 9 ? b : null;
}
/** een bordje bij het doel, of een pijl aan de rand als je het niet ziet */
function wijsIn(cam) {
  if (!merk) {
    merk = document.createElement('div');
    merk.id = 'vp-doel';
    merk.innerHTML = '<i></i><b></b>';
    document.getElementById('hud')?.append(merk);
  }
  const p = mik();
  merk.hidden = !p;
  if (!p) return;
  const d = Math.hypot(p.x - st.x, p.y - st.y, p.z - st.z);
  cam.updateMatrixWorld();
  V1.set(p.x, p.y + p.op, p.z).applyMatrix4(cam.matrixWorldInverse);
  const voor = V1.z < 0;
  let sx = V1.x,
    sy = V1.y;
  const w = innerWidth,
    h = innerHeight,
    f = h / 2 / Math.tan((cam.fov * Math.PI) / 360) / Math.max(0.1, -V1.z);
  let x = w / 2 + sx * f,
    y = h / 2 - sy * f;
  const buiten = !voor || x < w * 0.12 || x > w * 0.76 || y < h * 0.14 || y > h * 0.72;
  if (buiten) {
    const n = Math.hypot(sx, sy) || 1;
    sx /= n;
    sy /= n;
    if (!voor && Math.abs(sx) < 0.35) {
      sx = sx < 0 ? -1 : 1;
      sy = 0;
    }
    const k = Math.min(Math.abs((w * 0.3) / (sx || 1e-6)), Math.abs((h * 0.25) / (sy || 1e-6)));
    x = w / 2 + sx * k;
    y = h * 0.42 - sy * k;
  }
  merk.classList.toggle('rand', buiten);
  merk.style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px)`;
  if (buiten) merk.firstChild.style.transform = `rotate(${Math.atan2(-sy, sx).toFixed(2)}rad)`;
  const t = `${Math.round(d / 5) * 5} m`;
  if (merk.lastChild.textContent !== t) merk.lastChild.textContent = t;
}
/** waar je staat in de open deur */
function deurstand() {
  V1.set(...DEURPLEK).applyMatrix4(heli.matrixWorld);
  st.x = V1.x;
  st.y = V1.y + 1;
  st.z = V1.z;
}
/** nog in vlieghouding: onderweg, of stil blijven hangen waar je iets raakte */
const inPak = () =>
  st.fase === 'vlucht' ||
  ((st.fase === 'einde' || st.fase === 'uitslag') && st.soort !== 'geland' && st.soort !== 'scherm');
function zichtbaar() {
  heli.visible = st.fase === 'laden' || st.fase === 'deur' || (st.fase === 'vlucht' && st.ft < 7);
  doek.visible = inPak();
  scherm.visible =
    st.fase === 'scherm' ||
    ((st.fase === 'einde' || st.fase === 'uitslag') && (st.soort === 'scherm' || st.soort === 'geland'));
  muts.visible = !(st.fp && st.fase !== 'deur') && st.fase !== 'laden';
}

/** E, spatie of de knop Actie: springen, daarna de parachute */
function actie() {
  if (!st.aan || document.body.classList.contains('uitslag-open')) return false;
  if (st.fase === 'uitslag')
    sprong(st.plek); // het bord is dicht zonder een andere plek te kiezen
  else if (st.fase === 'deur') {
    st.fase = 'vlucht';
    st.ft = 0;
    Object.assign(st, { psi: st.psi + 0.2, gam: (-50 * Math.PI) / 180, V: 16, rol: 0 });
    sfx.swoosh?.();
    ui.toast(tekst('vlucht.vliegDoorDe'), 'duik');
  } else if (st.fase === 'vlucht' && st.ft > 0.8) {
    if (st.y - top(st.x, st.z) < 25) return (einde('laag', tekst('vlucht.teLaagVoor')), true);
    st.fase = 'scherm';
    st.ft = 0;
    st.vh = st.V * Math.cos(st.gam);
    st.vy = st.V * Math.sin(st.gam);
    st.opent = 0;
    st.reeks = st.reeksPunten = 0;
    speel('zwaai', 1, { p: 0.55 });
    speel('klap', 0.9, { p: 0.6, dl: 0.12 });
    speel('zacht', 0.8, { p: 0.5, dl: 0.25 });
    G.shake?.(0.45);
    G.rumble?.(0.6, 0.4, 260);
  }
  return true;
}
function stuw() {
  if (st.fase !== 'vlucht' || st.ft < 1 || st.stuw > 0 || !st.stuws) return;
  st.stuws--;
  st.stuw = 0.7;
  sfx.swoosh?.();
  speel('turbo', 0.5);
  ui.toast(st.stuws ? tekst('vlucht.stuwNog', { n: st.stuws }) : tekst('vlucht.datWasJe'), 'stuw' + st.stuws);
}

/** de sprong is klaar: kort laten zien waar je bent en dan de uitslag */
function einde(soort, reden) {
  st.soort = soort === 'geland' ? 'geland' : st.fase === 'scherm' ? 'scherm' : soort;
  st.reden = reden;
  st.fase = 'einde';
  st.ft = 0;
  st.V = 0;
  pl.nitroOn = false;
  G.shake?.(soort === 'geland' ? 0.15 : 0.3);
}
/** neerkomen onder het scherm: op de grond telt de afstand tot het dichtstbijzijnde doel */
function land(boven) {
  const gr = terrain(st.x, st.z),
    q = ground(st.x, st.z, gr + 2.5),
    dak = boven - gr > 2.2,
    water = !q.deck && cls(st.x, st.z) === 17;
  st.y = (dak || water ? boven : q.h) + 0.98;
  if (st.opent < 0.6) return einde('geland', tekst('vlucht.teLaatOpengetrokken'));
  if (dak) return einde('geland', tekst('vlucht.nietOpDe'));
  if (water) return einde('geland', tekst('vlucht.inHetWater'));
  let d = 1e9;
  for (const [x, z] of st.plek.doelen || []) d = Math.min(d, Math.hypot(st.x - x, st.z - z));
  st.landing = d <= 2 ? 1000 : d <= 40 ? Math.round(950 - ((d - 2) / 38) * 850) : 50;
  sfx.landing?.(0.35);
  if (st.landing > 300) sfx.win?.();
  einde(
    'geland',
    d <= 2
      ? tekst('vlucht.preciesInHet')
      : d <= 9
        ? tekst('vlucht.opHetDoel')
        : d <= 40
          ? tekst('vlucht.mNaastHet', { m: Math.round(d) })
          : tekst('vlucht.veiligGelandVer')
  );
}
function uitslag() {
  st.fase = 'uitslag';
  const vlieg = Math.round(st.punten),
    tot = vlieg + st.bonus + st.landing,
    oudB = beste(st.plek);
  if (tot > oudB)
    try {
      localStorage.setItem(sleutel('vleugelpak-' + st.plek.id), tot);
    } catch {}
  toonUitslag({
    kop: tot > oudB && oudB ? tekst('vlucht.nieuwRecord') : st.reden,
    meta: { landing: st.landing, totaal: tot },
    baan: `${st.plek.naam}${tot > oudB && oudB ? ` · ${st.reden}` : ''}`,
    rijen: [
      { naam: tekst('vlucht.rakelingsVliegen'), tijd: getal(vlieg) },
      { naam: tekst('vlucht.poortjesVan', { n: st.raak, tot: st.poorten.length }), tijd: getal(st.bonus) },
      { naam: tekst('vlucht.landing'), tijd: getal(st.landing) },
      { naam: tekst('vlucht.totaal'), tijd: getal(tot), ik: true },
      { naam: tekst('vlucht.besteHier'), tijd: getal(Math.max(tot, oudB)) },
    ],
    tekst: st.landing ? tekst('vlucht.hoeDichterBij') : tekst('vlucht.trekDeParachute'),
    knoppen: [
      [tekst('vlucht.nogEenSprong'), () => sprong(st.plek)],
      [tekst('vlucht.anderePlek'), () => keuzes(true)],
    ],
  });
}

function stap(dt) {
  if (!st.aan) return;
  st.t += dt;
  st.ft += dt;
  const inv = G.set.inv ? -1 : 1,
    I = input.vlieg,
    x = I.x,
    neus = I.neus * inv;
  if (pl.fp !== st.fp) {
    st.beeld = (st.beeld + 1) % 3;
    st.fp = pl.fp = st.beeld === 2;
    snap = true;
  } // de beeldtoets: achter, dichtbij, ogen
  const nu = !!(input.tnit || (input.run && !input.trun));
  if (nu && !st.stuwVast) stuw();
  st.stuwVast = nu;
  if (st.fase === 'deur') {
    heli.position.y = st.plek.hoog + Math.sin(st.t * 1.3) * 0.12;
    heli.updateMatrixWorld(true);
    deurstand();
  } else if (st.fase === 'vlucht') {
    if (st.ft < 7) {
      heli.position.x += Math.cos(heli.rotation.y) * 14 * dt;
      heli.position.z -= Math.sin(heli.rotation.y) * 14 * dt;
      heli.position.y += 3 * dt;
      heli.updateMatrixWorld(true);
    }
    const x0 = st.x,
      y0 = st.y,
      z0 = st.z,
      raak = zweef(st, dt, x, neus);
    poorten(x0, y0, z0);
    if (raak)
      einde(
        'raak',
        raak === 'boom'
          ? tekst('vlucht.tegenEenBoom')
          : raak === 'dak'
            ? tekst('vlucht.tegenEenGebouw')
            : tekst('vlucht.teLaatOpengetrokken')
      );
    else rakelings(dt);
  } else if (st.fase === 'scherm') {
    hang(st, dt, x, neus);
    st.opent = Math.min(1, st.opent + dt / 1.1);
    const boven = top(st.x, st.z),
      q = dichtbij(st.x, st.y, st.z);
    st.af = q.d;
    if (st.y - 0.98 <= boven) {
      if (boven - st.y > 1.5) {
        st.x -= Math.cos(st.psi) * st.vh * dt;
        st.z += Math.sin(st.psi) * st.vh * dt;
        einde('scherm', q.wat === 'boom' ? tekst('vlucht.inEenBoom') : tekst('vlucht.tegenEenGebouw'));
      } else land(boven);
    } else if (q.raak === 'boom' && st.y - terrain(st.x, st.z) < 14) einde('scherm', tekst('vlucht.inEenBoom'));
  } else if (st.fase === 'einde') {
    if (st.ft > 1.8) uitslag();
  }
  if (bogen[0]?.visible && st.fase !== 'deur' && st.fase !== 'vlucht') toonBogen();
  // twee rookslierten vanaf je voeten
  const fx = Math.cos(st.psi),
    fz = -Math.sin(st.psi),
    cg = Math.cos(st.gam);
  rook.stapVoort(
    dt,
    G.eye,
    (i, o) =>
      o.set(
        st.x - fx * cg * 1.1 - fz * (i ? 0.3 : -0.3),
        st.y - Math.sin(st.gam) * 1.1,
        st.z - fz * cg * 1.1 + fx * (i ? 0.3 : -0.3)
      ),
    st.fase === 'vlucht' && st.ft > 1 ? 1 : 0
  );
  if (st.fase !== 'deur' && st.fase !== 'laden' && heli.visible) heli.userData.rotor.rotation.y += dt * 24;
  if (st.fase === 'deur' || st.fase === 'laden') heli.userData.rotor.rotation.y += dt * 24;
  heli.userData.staart.rotation.z += dt * 40;
  zichtbaar();
  zetScherm();
  ringen.forEach(r => {
    if (r.visible) r.position.y = terrain(r.position.x, r.position.z) + 0.14;
  });
  const grond = Math.max(0, st.y - terrain(st.x, st.z) - (st.fase === 'vlucht' ? 0 : 1));
  st.grond = grond;
  const v = st.fase === 'vlucht' || st.fase === 'scherm' ? st.V : 0;
  Object.assign(pl, {
    x: st.x,
    y: st.y,
    z: st.z,
    h: st.psi,
    v,
    vx: Math.cos(st.psi) * v,
    vz: -Math.sin(st.psi) * v,
    nitroOn: st.stuw > 0,
    show: false,
    air: 1,
  });
  // de rotor hoor je tot je een eind weg bent; de wind gaat met de vaart mee
  G.vlucht = {
    v: v * 3.6,
    top: 300,
    koers: (((90 - (st.psi * 180) / Math.PI) % 360) + 360) % 360,
    hoogte: Math.round(grond),
    soort: 'heli',
    gas:
      st.fase === 'deur' || st.fase === 'laden'
        ? -0.2
        : st.fase === 'vlucht'
          ? lerp(-0.4, -1.556, clamp(st.ft / 4, 0, 1))
          : -1.556,
    vy: 0,
  };
}
/** punten voor dicht en hard langs alles heen scheren; zolang je dichtbij blijft loopt de reeks op */
const TRAPPEN = [1.5, 3.5, 6, 10];
function rakelings(dt) {
  if (st.ft < 1.2) return;
  const q = dichtbij(st.x, st.y, st.z);
  st.af = q.d;
  if (q.d < 15 && st.V > 22) {
    const k = 1 - q.d / 15;
    st.weg = 0;
    st.reeks += dt;
    const erbij = (20 + 260 * Math.pow(k, 1.6)) * (0.4 + st.V / 60) * maal() * dt;
    st.punten += erbij;
    st.reeksPunten += erbij;
    const t = TRAPPEN[st.trap];
    if (t && st.reeks >= t) {
      const wat = tekst.lijst('vlucht.trappen')[st.trap];
      st.trap++;
      ui.toast(tekst('vlucht.puntenMaal', { wat, x: String(maal()).replace('.', komma()) }), 'reeks');
      sfx.ring?.();
    }
    if (q.d < 4 && st.t - st.ster > 0.7) {
      st.ster = st.t;
      sfx.swoosh?.();
      G.rumble?.(0.15, 0.2, 80);
    }
  } else if (st.reeks && (st.weg += dt) > 0.8) {
    st.reeks = st.reeksPunten = st.trap = st.weg = 0;
  }
}
const maal = () => 1 + Math.min(4, st.trap) * 0.5;

function zetScherm() {
  if (!scherm.visible) return;
  const neer = st.fase !== 'scherm' && st.soort === 'geland';
  if (neer) {
    // het doek zakt achter je op de grond
    const k = clamp(st.ft / 1.2, 0, 1),
      i = st.fase === 'uitslag' ? 1 : k;
    scherm.position.set(st.x - Math.cos(st.psi) * 4.5 * i, st.y - 1.8 * i, st.z + Math.sin(st.psi) * 4.5 * i);
    scherm.scale.set(1, lerp(1, 0.2, i), 1);
    scherm.userData.lijnen.visible = i < 0.4;
    scherm.rotation.set(0, st.psi, 0);
  } else {
    const o = st.opent;
    scherm.position.set(st.x, st.y, st.z);
    scherm.rotation.set(st.rol, st.psi, 0, 'YXZ');
    scherm.scale.set(lerp(0.4, 1, o), lerp(0.55, 1, o), lerp(0.15, 1, o * o * (3 - 2 * o)));
    scherm.userData.lijnen.visible = true;
  }
}
/** de stand van het lijf: kop vooruit langs de vlucht en buik omlaag (in de figuur is x voor, y omhoog) */
function ligStand(q) {
  const c = Math.cos(st.gam);
  Y.set(Math.cos(st.psi) * c, Math.sin(st.gam), -Math.sin(st.psi) * c);
  Z.set(Math.sin(st.psi), 0, Math.cos(st.psi));
  X.crossVectors(Y, Z).normalize();
  M.makeBasis(X, Y, Z);
  q.setFromRotationMatrix(M);
  return q.premultiply(Q0.setFromAxisAngle(Y, st.rol));
}
function staStand(q, koers) {
  return q.setFromAxisAngle(V2.set(0, 1, 0), koers);
}
function handen() {
  if (!st.aan) return null;
  if (inPak()) {
    const f = Math.sin(st.t * 19) * 0.012 * (st.V / 60);
    return {
      mik: 0,
      pitch: 0,
      R: { p: [0.02, 1.1 + f, 0.66], f: [0, -0.5, 1], d: [1, 0, 0], g: 0.2 },
      L: { p: [0.02, 1.1 - f, -0.66], f: [0, -0.5, -1], d: [1, 0, 0], g: 0.2 },
    };
  }
  if (st.fase === 'scherm')
    return {
      mik: 0,
      pitch: 0,
      R: { p: [0.14, 1.62, 0.34], f: [0, 1, 0], d: [1, 0, 0], g: 0.95 },
      L: { p: [0.14, 1.62, -0.34], f: [0, 1, 0], d: [1, 0, 0], g: 0.95 },
    };
  if (st.fase === 'deur') return { mik: 0, pitch: 0, R: { p: [0.3, 1.55, 0.3], f: [1, 0.6, 0], d: [0, 1, 0], g: 0.9 } };
  return null;
}
function tekenSpeler(zetMens) {
  if (st.fase === 'laden' || (st.fp && st.fase !== 'deur')) return;
  const lig = inPak();
  let pose = 0,
    midden = 1;
  if (st.fase === 'deur') {
    staStand(Q, st.psi + Math.PI / 2);
  } else if (lig) {
    ligStand(Q);
    if (st.fase === 'vlucht' && st.ft < 0.8) {
      const k = st.ft / 0.8;
      staStand(Q0, st.psi + Math.PI / 2);
      const doel_ = Q.clone();
      Q.copy(Q0).slerp(doel_, k * k * (3 - 2 * k));
    }
  } else if (st.soort === 'geland') staStand(Q, st.psi);
  else {
    staStand(Q, st.psi);
    pose = 3;
    midden = 0.5;
  }
  E.setFromQuaternion(Q, 'YZX');
  P.set(0, midden, 0).applyQuaternion(Q);
  zetMens(pl, st.x - P.x, st.y - P.y, st.z - P.z, E.y, pose, 0, 1, { pitch: E.z, helling: E.x });
  if (botM(pl, 5, muts.matrix, 0.01, 0.1, 0)) muts.matrixWorldNeedsUpdate = true;
  if (doek.visible) hangDoek();
}
const BOT_ = Array.from({ length: 28 }, () => new T.Vector3()),
  W = new T.Matrix4();
/** het doek aan de botten: schouder, elleboog, pols, knie en voet, links en rechts */
function hangDoek() {
  for (const b of [7, 8, 9, 14, 15, 16, 20, 21, 22, 24, 25, 26]) {
    if (!botM(pl, b, W)) return;
    BOT_[b].setFromMatrixPosition(W);
  }
  const p = doek.geometry.attributes.position,
    n = doek.geometry.attributes.normal;
  let i = 0;
  const hoek = (a, b, c) => {
    V1.subVectors(b, a);
    V2.subVectors(c, a);
    V1.cross(V2).normalize();
    for (const q of [a, b, c]) {
      p.setXYZ(i, q.x, q.y, q.z);
      n.setXYZ(i, V1.x, V1.y, V1.z);
      i++;
    }
  };
  const KL = X.lerpVectors(BOT_[20], BOT_[21], 0.75),
    KR = Z.lerpVectors(BOT_[24], BOT_[25], 0.75);
  hoek(BOT_[7], BOT_[8], KL);
  hoek(BOT_[8], BOT_[9], KL);
  hoek(BOT_[14], KR, BOT_[15]);
  hoek(BOT_[15], KR, BOT_[16]);
  hoek(BOT_[20], BOT_[22], BOT_[26]);
  hoek(BOT_[20], BOT_[26], BOT_[24]);
  p.needsUpdate = n.needsUpdate = true;
}

const setFov = (cam, f, dt) => {
  const n = lerp(cam.fov, f, 1 - Math.exp(-dt * 1.6));
  if (Math.abs(n - cam.fov) > 0.02) {
    cam.fov = n;
    cam.updateProjectionMatrix();
    G.fovDirty = true;
  }
};
/** schuin achter je, rustig meebewegend */
function camera(dt, cam) {
  pl.show = false;
  const k = snap ? 1 : 1 - Math.exp(-dt * 4);
  let fov = 62,
    up = V2.set(0, 1, 0);
  const co = Math.cos(st.psi),
    si = -Math.sin(st.psi),
    ik = P.set(st.x, st.y, st.z),
    wil = V1,
    naar = X;
  if (st.fase === 'deur' || st.fase === 'laden') {
    wil.set(-4.6, 2.3, -5.6).applyQuaternion(heli.quaternion).add(heli.position).sub(ik);
    naar.set(1.6, -1.7, -1.2).applyQuaternion(heli.quaternion);
    fov = 66;
  } else if (inPak()) {
    const g = st.gam * 0.75,
      c = Math.cos(g),
      fx = co * c,
      fy = Math.sin(g),
      fz = si * c;
    if (st.beeld === 2) {
      const h = Math.cos(st.gam),
        s = Math.sin(st.gam);
      wil.set(co * h * 0.95, s * 0.95 + 0.12, si * h * 0.95);
      naar.set(wil.x + co * c * 20, wil.y + fy * 20, wil.z + si * c * 20);
    } else {
      const a = st.beeld ? 3 : 5.4,
        b = st.beeld ? 0.9 : 1.75;
      wil.set(-fx * a - fy * co * b, -fy * a + c * b, -fz * a - fy * si * b);
      naar.set(fx * 7, fy * 7 - 0.5, fz * 7);
    }
    fov = 62 + clamp((st.V - 42) / 32, 0, 1) * 11 + (st.stuw > 0 ? 3 : 0);
  } else {
    const a = st.beeld === 2 ? -0.25 : st.beeld ? 6 : 11.5,
      b = st.beeld === 2 ? 0.75 : st.beeld ? 1.6 : 3.4;
    wil.set(-co * a, b, -si * a);
    naar.set(
      co * (st.beeld === 2 ? 20 : 4),
      st.beeld === 2 ? -5 : st.soort === 'geland' && st.fase !== 'scherm' ? -0.2 : 1.4,
      si * (st.beeld === 2 ? 20 : 4)
    );
    fov = 64;
  }
  // bij de uitslag staat links het bord: kijk links langs de springer, dan blijft hij rechts in beeld
  if (st.fase === 'uitslag') {
    const q = wil.length() * 0.42;
    naar.x += si * q;
    naar.z -= co * q;
  }
  if (snap) {
    off.copy(wil);
    kijk.copy(naar);
    cam.fov = fov;
    cam.updateProjectionMatrix();
    G.fovDirty = true;
    snap = false;
  } else {
    const q = st.beeld === 2 && st.fase !== 'deur' ? 1 : k;
    off.lerp(wil, q);
    kijk.lerp(naar, q);
  }
  cam.position.copy(ik).add(off);
  if (st.beeld !== 2 && st.fase !== 'deur')
    cam.position.y = Math.max(cam.position.y, top(cam.position.x, cam.position.z) + 0.8);
  if (st.fase === 'vlucht')
    up.set(
      -si * Math.sin(st.rol) * (st.beeld === 2 ? 0.7 : 0.28),
      1,
      co * Math.sin(st.rol) * (st.beeld === 2 ? 0.7 : 0.28)
    ).normalize();
  cam.up.copy(up);
  cam.lookAt(W_.copy(ik).add(kijk));
  cam.up.set(0, 1, 0);
  setFov(cam, fov, dt);
  wijsIn(cam);
}
const W_ = new T.Vector3();

/** het dichtstbijzijnde doel gezien vanuit je vliegrichting */
function wijs() {
  let b = null,
    bd = 1e9;
  for (const [x, z] of st.plek.doelen || []) {
    const d = Math.hypot(x - st.x, z - st.z);
    if (d < bd) {
      bd = d;
      b = [x, z];
    }
  }
  if (!b) return '';
  const a = Math.atan2(-(b[1] - st.z), b[0] - st.x),
    h = Math.atan2(Math.sin(a - st.psi), Math.cos(a - st.psi));
  return bd < 8
    ? tekst('vlucht.hetDoelIs')
    : tekst(
        Math.abs(h) < 0.3 ? 'doel.recht' : Math.abs(h) > 2.4 ? 'doel.achter' : h > 0 ? 'doel.links' : 'doel.rechts',
        {
          m: Math.round(bd / 5) * 5,
        }
      );
}
function stand() {
  const f = st.fase,
    kmu = Math.round((f === 'vlucht' || f === 'scherm' ? st.V : 0) * 3.6),
    hoogte = Math.round(st.grond || 0);
  const t =
    f === 'laden'
      ? tekst('vlucht.deHelikopterStijgt')
      : f === 'deur'
        ? tekst('vlucht.springMet', { toets: knop() })
        : f === 'vlucht'
          ? st.y - top(st.x, st.z) < 25 && st.ft > 3
            ? tekst('vlucht.trekEerstOp')
            : hoogte < 130
              ? tekst('vlucht.parachuteOpen', { toets: knop() })
              : st.poort < st.poorten.length
                ? tekst('vlucht.doorHetOranje', { nr: st.poort + 1, n: st.poorten.length })
                : tekst('vlucht.scheerLaagOver')
          : f === 'scherm'
            ? wijs()
            : f === 'uitslag'
              ? tekst('vlucht.nogEenSprong2', { toets: knop() })
              : st.reden;
  const erbij = f === 'vlucht' && st.reeks ? ` ×${String(maal()).replace('.', komma())}` : '',
    rest =
      f === 'vlucht'
        ? tekst('vlucht.stuwOver', { n: st.stuws })
        : f === 'deur' && beste(st.plek)
          ? tekst('vlucht.recordHier', { n: getal(beste(st.plek)) })
          : st.plek.naam;
  return {
    icoon: 'vliegen',
    groot: hoogte,
    eenheid: tekst('vlucht.mHoog'),
    t,
    s: tekst('vlucht.stand', {
      v: snelheid(kmu),
      p: getal(st.punten + st.bonus + st.landing),
      x: erbij,
      rest,
    }),
  };
}

export default {
  get reizen() {
    return tekst('vlucht.tijdensHetSpringen');
  }, // op de kaart niet meteen ergens heen
  regels: { toestel: { stap, camera, actie }, deuren: false, spul: false },
  tekening: 'M12 6a1.5 1.5 0 1 0 .1 0M12 9v7M12 10L2 15l10-1 10 1zM12 16l-3 5M12 16l3 5',
  id: 'vleugelpak',
  css: true,
  get naam() {
    return tekst('vlucht.naam');
  },
  get desc() {
    return tekst('vlucht.springUitEen');
  },
  instellingen: [
    {
      sleutel: 'plek',
      get naam() {
        return tekst('vlucht.waarSpringJe');
      },
      std: () => {
        try {
          return localStorage.getItem(sleutel('vleugelpak'));
        } catch {
          return '';
        }
      },
      opties: () => PLEKKEN.map(p => ({ w: p.id, t: p.naam, kaart: { punten: p.doelen || [p.naar] } })),
    },
  ],
  record: w => {
    const p = PLEKKEN.find(q => q.id === w.plek),
      n = p ? beste(p) : 0;
    return n ? tekst('vlucht.recordHierPunten', { n: getal(n) }) : '';
  },
  bouw,
  start: w => start(PLEKKEN.find(p => p.id === w?.plek)),
  stop,
  actieE: () => st.aan && (actie(), true),
  stand,
  markers: () =>
    st.aan ? (st.plek.doelen || []).map(([x, z]) => ({ x, z, r: 7, c: '#ff7a1a', s: '#7a3a00', tx: '' })) : [],
  keuzes: () => [
    {
      kop: tekst('vlucht.sprongplek'),
      opties: PLEKKEN.map(p => ({ t: p.naam, aan: p === st.plek, f: () => sprong(p) })),
    },
  ],
  hulp: m =>
    m !== 'plane'
      ? null
      : [
          [tekst('vlucht.sturen'), '← →'],
          [tekst('vlucht.duikenOfOptrekken'), '↓ ↑'],
          [tekst('vlucht.springenParachute'), 'E'],
          [tekst('vlucht.stuw'), 'Shift'],
          [tekst('vlucht.beeld'), 'V'],
        ],
  muziek: () => ({
    naam: 'vlucht',
    lagen:
      st.fase === 'vlucht'
        ? LAAG(1, st.reeks > 1 ? 1 : 0.35, st.reeks > 5 ? 1 : 0)
        : LAAG(0.7, st.fase === 'scherm' ? 0.25 : 0),
  }),
  fase: () => st.fase,
  /* voor de proef */ st,
  PLEKKEN,
  sprong,
  vrijePlek,
};
