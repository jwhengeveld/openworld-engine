// Spinnenmodus (id daklijn): een koerier van de daken. Slingeren aan een draad, tegen gevels op en pakjes bezorgen van dak naar dak.
import * as T from 'three';
import { haak } from '../../engine/kern/haken.js';
import { G, ground, terrain, terug } from '../../engine/kern/core.js';
import { STAD, sleutel } from '../../engine/kern/stad.js';
import { pl } from '../../engine/speler/player.js';
import { kleed } from '../../engine/leven/mensen.js';
import { input, ingedrukt } from '../../engine/kern/input.js';
import { sfx } from '../../engine/geluid/audio.js';
import { ui } from '../../engine/kern/melding.js';
import { zetLive } from '../../engine/kern/live.js';
import { setView } from '../../engine/beeld/view.js';
import { stroomKlaar } from '../../engine/wereld/world.js';
import { vakKlaar } from '../../engine/wereld/vakken.js';
import { streetAt } from '../../engine/wereld/net.js';
import { toonUitslag, sluitUitslag } from '../uitslag.js';
import { klok, ver, LAAG } from '../deel.js';
import { laadKaart } from '../vleugelpak/hoogte.js';
import * as B from './beweging.js';
import { zoekAnker } from './ankers.js';
import { wereld, vlakDak, hogePlekken } from './wereld.js';
import { maakRoute, richttijd, sterren } from './route.js';
import * as F from './figuur.js';
import { volg, opnieuw } from './camera.js';
import { tik, toonScherm, zegNiets } from './scherm.js';
import { t } from './taal/index.js';

let zuil,
  pakje,
  st = null, // de stand van de ronde zolang het spel loopt
  plekken = [],
  ronde = 0;
const inv = { mx: 0, mz: 0, ren: false, spring: false, springVast: false },
  m = { x: 0, y: 0, z: 0 }; // waar de koerier getekend wordt: tussen twee rekenstappen in
/* het klimpak: groen, met een oranje helm en rugzak */
const JAS = [0.02, 0.2, 0.05, 0.93],
  BROEK = [0.015, 0.14, 0.035, 0.92];

/** de hoge daken rond het begin van de stad; een stad mag ze zelf noemen in stad.json onder "daklijn" */
async function zoekPlekken() {
  await laadKaart();
  const [cx, cz] = STAD.start || STAD.startWeg || [0, 0];
  plekken = (STAD.daklijn?.length ? STAD.daklijn : hogePlekken(cx, cz)).map((p, i) => {
    const straat = p.naam || streetAt(p.x, p.z);
    return { id: 'dak' + i, x: p.x, z: p.z, straat, n: i + 1 };
  });
}
const plekNaam = p => (p.straat ? t('dakStraat', { straat: p.straat }) : t('dak', { n: p.n }));

function bouw(scene) {
  F.bouw(scene);
  zuil = new T.Mesh(
    new T.CylinderGeometry(1.1, 1.1, 40, 18, 1, true).translate(0, 20, 0),
    new T.MeshBasicMaterial({
      color: 0xff8a1f,
      transparent: true,
      opacity: 0.34,
      side: T.DoubleSide,
      depthWrite: false,
    })
  );
  pakje = new T.Mesh(
    new T.BoxGeometry(0.7, 0.5, 0.55),
    new T.MeshStandardMaterial({ color: 0xb98a52, roughness: 0.8 })
  );
  zuil.visible = pakje.visible = false;
  scene.add(zuil, pakje);
  haak('figuren', (human, zetMens) => {
    if (st && st.klaar) F.teken(zetMens, st.s, m, st.uit);
  });
  haak('handen', () => (st && st.klaar ? F.handen(st.s.fase) : null), true);
  // een lijn of sprong die je net loslaat terwijl het venster wegvalt mag niet blijven hangen
  addEventListener('blur', () => {
    tik.lijn = tik.spring = false;
  });
}

function start({ stand = 'route', plek = '' } = {}) {
  zetLive(false);
  setView('3d', true);
  const nr = ++ronde,
    p = plekken.find(q => q.id === plek),
    x = p ? p.x : pl.x,
    z = p ? p.z : pl.z;
  st = {
    soort: stand,
    plek: p,
    s: B.nieuw(x, ground(x, z).h, z),
    kleren: [pl.t1, pl.t2],
    klaar: false,
    route: [],
    nu: 0,
    tijd: 0,
    richt: 0,
    uit: 0,
    lijnWas: false,
    springWas: false,
    mik: null,
    mikT: 0,
    zoekT: 0,
    nietsT: 0,
    veilig: { x, y: ground(x, z).h, z },
    yaw: pl.yaw,
    pitch: pl.pitch,
  };
  kleed(pl, pl.fig, JAS, BROEK);
  Object.assign(pl, { mode: 'plane', show: false, fp: false, nitroOn: false, air: 0, pitch: -0.18, x, z });
  F.toon(true);
  toonScherm(true);
  opnieuw();
  document.getElementById('fade')?.classList.add('on');
  G.eye.set(x, st.s.y + 20, z);
  vakKlaar(x, z)
    .then(() => Promise.race([Promise.all([laadKaart(), stroomKlaar(x, z)]), new Promise(r => setTimeout(r, 15000))]))
    .then(() => {
      if (!st || nr !== ronde) return;
      zetNeer(x, z, !!p);
      document.getElementById('fade')?.classList.remove('on');
    });
}

function zetNeer(x, z, opDak) {
  const s = st.s;
  s.x = x;
  s.z = z;
  s.y = opDak ? wereld.vloer(x, z, 1e4) : ground(x, z).h;
  s.vorig.x = x;
  s.vorig.y = s.y;
  s.vorig.z = z;
  st.veilig.x = x;
  st.veilig.y = ground(x, z).h;
  st.veilig.z = z;
  Object.assign(m, { x, y: s.y, z });
  Object.assign(pl, { x, y: s.y, z });
  st.klaar = true;
  st.route = st.soort === 'route' ? maakRoute(x, z, vlakDak) : [];
  st.richt = richttijd(x, z, st.route);
  if (st.route.length) {
    wijs();
    pl.yaw = Math.atan2(-(st.route[0].x - x), -(st.route[0].z - z));
    ui.toast(t('start', { n: st.route.length }), 'daklijn');
  } else if (st.soort === 'route') ui.toast(t('geenRoute'), 'daklijn');
}

/** de paal en het pakje op het volgende dak */
function wijs() {
  const q = st.route[st.nu];
  zuil.visible = pakje.visible = !!q;
  if (!q) return;
  zuil.position.set(q.x, q.h, q.z);
  pakje.position.set(q.x, q.h + 0.6, q.z);
}

function stop() {
  if (!st) return;
  ronde++;
  const { kleren, veilig, yaw } = st;
  st = null;
  F.toon(false);
  toonScherm(false);
  zuil.visible = pakje.visible = false;
  sluitUitslag();
  document.getElementById('fade')?.classList.remove('on');
  kleed(pl, pl.fig, ...kleren);
  if (pl.mode === 'plane')
    Object.assign(pl, {
      mode: 'walk',
      show: true,
      fp: false,
      x: veilig.x,
      z: veilig.z,
      y: ground(veilig.x, veilig.z, veilig.y + 1).h,
      yaw,
      pitch: -0.06,
      vx: 0,
      vz: 0,
      vy: 0,
      v: 0,
    });
}

/** de kijkrichting plat, uit de camera */
const kijkX = () => -Math.sin(pl.yaw),
  kijkZ = () => -Math.cos(pl.yaw),
  anker = () => zoekAnker(st.s.x, st.s.y, st.s.z, kijkX(), kijkZ(), Math.max(0, Math.min(1, (pl.pitch + 0.1) * 1.6)));

function niets() {
  st.nietsT = 1.3;
  zegNiets(true);
  sfx.bad?.();
}

function doeTrek() {
  if (!st?.klaar || !input.enabled) return false;
  const a = anker();
  if (!a) niets();
  else {
    B.trek(st.s, a);
    st.uit = 0;
    sfx.ok?.();
  }
  return true;
}

function stap(dt) {
  if (!st?.klaar) return;
  const s = st.s,
    aan = input.enabled;
  const vx = aan ? input.x : 0,
    vz = aan ? input.y : 0,
    l = Math.max(1, Math.hypot(vx, vz)),
    fx = kijkX(),
    fz = kijkZ();
  inv.mx = (fx * vz - fz * vx) / l;
  inv.mz = (fz * vz + fx * vx) / l;
  inv.ren = aan && input.run;
  const spring = aan && (ingedrukt('Space') || tik.spring);
  inv.spring = (spring && !st.springWas) || (aan && tik.springNet);
  inv.springVast = spring;
  st.springWas = spring;
  tik.springNet = false;

  // de lijn: vasthouden schiet hem uit, loslaten geeft vaart
  const lijn = aan && (input.fire || input.mouseHeld || tik.lijn);
  st.zoekT -= dt;
  if (lijn && s.fase !== 'lijn' && s.fase !== 'trek' && s.fase !== 'klim' && (!st.lijnWas || st.zoekT <= 0)) {
    st.zoekT = 0.08; // niet elk beeld zoeken
    const a = anker();
    if (a) {
      const g = ground(a.x, a.z).h,
        laag = a.y - g < 6.5; // te laag om onderdoor te zwaaien (een gewoon huis): dan trekt de draad je erheen
      if (!laag || !st.lijnWas) {
        if (laag) B.trek(s, a);
        else B.vast(s, a, g);
        st.uit = 0;
        sfx.ok?.();
      }
    } else if (!st.lijnWas) niets();
  } else if (!lijn && st.lijnWas) {
    if (s.fase === 'lijn') B.losLaten(s);
  }
  st.lijnWas = lijn;
  if (aan && tik.trekNet) doeTrek();
  tik.trekNet = false;

  B.stap(s, inv, wereld, dt);
  if (s.gebeurd) {
    if (s.gebeurd === 'rol') sfx.bad?.();
    s.gebeurd = '';
  }
  terug(s, 4);
  if (wereld.water(s.x, s.z, s.y)) {
    const v = st.veilig;
    Object.assign(s, { x: v.x, y: v.y, z: v.z, vx: 0, vy: 0, vz: 0, fase: 'grond' });
    Object.assign(s.vorig, v);
    ui.toast(t('nat'), 'daklijn');
  } else if (s.fase === 'grond' && Math.abs(s.y - terrain(s.x, s.z)) < 1.5) {
    st.veilig.x = s.x;
    st.veilig.y = s.y;
    st.veilig.z = s.z;
  }
  st.uit = Math.min(1, st.uit + dt / 0.12);
  if (st.nietsT > 0 && (st.nietsT -= dt) <= 0) zegNiets(false);
  // tussen de twee laatste stappen tekenen, dan hapert het ook op een snel scherm niet
  const k = Math.min(1, s.acc / B.H);
  m.x = s.vorig.x + (s.x - s.vorig.x) * k;
  m.y = s.vorig.y + (s.y - s.vorig.y) * k;
  m.z = s.vorig.z + (s.z - s.vorig.z) * k;
  const v = Math.hypot(s.vx, s.vz);
  pl.x = m.x;
  pl.y = m.y;
  pl.z = m.z;
  pl.v = v;
  pl.ph += v * dt;
  if (s.fase !== 'muur' && s.fase !== 'klim' && v > 1) pl.h = Math.atan2(-s.vz, s.vx);
  else if (s.fase === 'muur') pl.h = Math.atan2(s.nz, -s.nx);

  // het mikpunt een paar keer per seconde
  if ((st.mikT -= dt) <= 0) {
    st.mikT = 0.12;
    st.mik = s.fase === 'lijn' || s.fase === 'trek' ? null : anker();
  }
  F.mikpunt(st.mik, G.R.cam);

  if (st.route.length && st.nu < st.route.length) bezorg(dt);
}

function bezorg(dt) {
  st.tijd += dt;
  pakje.rotation.y += dt;
  const q = st.route[st.nu];
  if (Math.hypot(q.x - st.s.x, q.z - st.s.z) > 3.5 || Math.abs(st.s.y - q.h) > 3) return;
  st.nu++;
  wijs();
  if (st.nu < st.route.length) {
    sfx.ok?.();
    ui.toast(t('bezorgd', { n: st.route.length - st.nu }), 'daklijn');
  } else klaar();
}

const recordSleutel = () => sleutel('daklijn-' + (st.plek?.id || 'hier'));
function klaar() {
  const { tijd, richt, soort, plek } = st,
    n = sterren(tijd, richt);
  try {
    const oud = +localStorage.getItem(recordSleutel()) || 0;
    if (!oud || tijd < oud) localStorage.setItem(recordSleutel(), tijd.toFixed(1));
  } catch {}
  sfx.win?.();
  const w = { stand: soort, plek: plek?.id || '' };
  toonUitslag({
    kop: t('klaar'),
    baan: t('naam'),
    meta: { gewonnen: true },
    rijen: [
      { naam: t('tijd'), tijd: klok(tijd, true), ik: true },
      { naam: t('sterren'), tijd: '★'.repeat(n) + '☆'.repeat(3 - n) },
      { naam: t('richt'), tijd: klok(richt) },
    ],
    knoppen: [
      [t('nieuweRoute'), () => G.naarSpel('daklijn', w)],
      [t('rondlopen'), () => G.switchMode('vrij')],
    ],
  });
}

function stand() {
  if (!st?.klaar) return null;
  const s = st.s,
    q = st.route[st.nu];
  if (q) {
    const d = Math.round(q.h - s.y);
    return {
      groot: st.nu,
      eenheid: t('vanPakjes', { n: st.route.length }),
      t: klok(st.tijd),
      s: t('dakInfo', {
        afstand: ver(Math.hypot(q.x - s.x, q.z - s.z)),
        hoogte: d >= 0 ? t('hoger', { m: d }) : t('lager', { m: -d }),
      }),
    };
  }
  return {
    groot: Math.round(Math.hypot(s.vx, s.vy, s.vz) * 3.6),
    eenheid: t('kmu'),
    s: t('boven', { m: Math.max(0, Math.round(s.y - terrain(s.x, s.z))) }),
  };
}

const KNOPPEN = {};
let knoppen = null;
function maakKnoppen() {
  const k = {
    ja: ['Space', t('spring')],
    nee: ['KeyE', t('trek')],
    R: ['KeyF', t('lijn')],
    ZR: ['KeyF', t('lijn')],
    ZL: ['ShiftLeft', t('hulpRen')],
    L: ['ShiftLeft', t('hulpRen')],
    LS: ['ShiftLeft', t('hulpRen')],
    links: null,
  };
  KNOPPEN.vliegen = { id: 'daklijn', naam: t('naam'), stick: 'loop', k };
  return KNOPPEN;
}

export default {
  id: 'daklijn',
  css: true,
  get naam() {
    return t('naam');
  },
  get desc() {
    return t('desc');
  },
  get knoppen() {
    return (knoppen ||= maakKnoppen());
  },
  regels: {
    toestel: {
      stap: () => {},
      // de speler is al verplaatst in stap() hieronder; hier alleen de camera
      camera: (dt, cam, zetFov) => {
        if (!st?.klaar) return;
        const keek = st.yaw !== pl.yaw || st.pitch !== pl.pitch;
        volg(dt, cam, m, st.s, keek, wereld);
        zetFov(cam, 66, dt);
        st.yaw = pl.yaw;
        st.pitch = pl.pitch;
      },
      actie: () => {},
    },
    deuren: false,
    spul: false,
  },
  tekening: 'M4 3h9M13 3l-4 10M9 13.5a1.8 1.8 0 1 0 .1 0M9 17v3M9 17l-3 4M9 17l4 3',
  instellingen: [
    {
      sleutel: 'stand',
      get naam() {
        return t('stand');
      },
      std: 'route',
      opties: () => [
        { w: 'route', t: t('route') },
        { w: 'vrij', t: t('vrij') },
      ],
    },
    {
      sleutel: 'plek',
      get naam() {
        return t('plek');
      },
      std: 'dak0',
      opties: () => [
        ...plekken.map(p => ({ w: p.id, t: plekNaam(p), kaart: { punten: [[p.x, p.z]] } })),
        { w: '', t: t('hier') },
      ],
    },
  ],
  laad: zoekPlekken,
  record: w => {
    try {
      const v = +localStorage.getItem(sleutel('daklijn-' + (w.plek || 'hier')));
      return w.stand === 'route' && v ? t('record', { tijd: klok(v, true) }) : '';
    } catch {
      return '';
    }
  },
  bouw,
  start,
  stop,
  stap,
  stand,
  actieE: doeTrek,
  markers: () => {
    const q = st?.route[st.nu];
    return q ? [{ x: q.x, z: q.z, r: 8, c: '#ff8a1f', s: '#7a3a00', tx: '' }] : [];
  },
  hulp: mode =>
    mode !== 'plane'
      ? null
      : [
          [t('hulpLijn'), t('muisOfF')],
          [t('hulpSpring'), t('spatie')],
          [t('hulpTrek'), 'E'],
          [t('hulpRen'), 'Shift'],
          [t('hulpLopen'), 'W A S D'],
        ],
  muziek: () => ({ naam: 'vlucht', lagen: LAAG(0.6, st?.s.fase === 'lijn' ? 0.6 : 0) }),
  fase: () => st?.s.fase || '',
  /* voor de proef */ proef: () => ({ st, plekken }),
};
