// Dienst rijden met tram of bus. De bussen rijden hun echte lijn langs hun echte haltes, met de rijtijden uit de dienstregeling.
import { knopOf } from '../../engine/kern/invoer/acties.js';
import { haak } from '../../engine/kern/haken.js';
import { STAD, STAD_ID } from '../../engine/kern/stad.js';
import * as T from 'three';
import { G, ground, clamp, lerp, angDiff, rand, muren, tegelOp } from '../../engine/kern/core.js';
import { overkant, steekOver, aankomst, dichtstbij } from '../../engine/ov/grens.js';
import { input } from '../../engine/kern/input.js';
import { setWeather } from '../../engine/beeld/sky.js';
import { cars, makeCar, outfit, drawHuman, say } from '../../engine/leven/actors.js';
import { nearest, CARS } from '../../engine/wereld/net.js';
import { pl, enterCar, leave, applyHandlingPreset } from '../../engine/speler/player.js';
import { zetBron, wisselOmroep, rijdtTram } from './omroep.js';
import { toonPaneel } from './bedienpaneel.js';
import { busLijn } from '../../engine/leven/wagens.js';
import {
  boardTramDriver,
  HALTETIJD,
  tramKnop,
  tramZicht,
  spoorHaltes,
  spoorNaar,
  spoorLijnen,
  spoorPlek,
} from '../../engine/ov/tram.js';
import { addMoney } from '../../engine/kern/voortgang.js';
import { goTo, setWay, game } from '../game.js';
import { ui } from '../../engine/kern/melding.js';
import { help } from '../ui.js';
import { sfx, speak } from '../../engine/geluid/audio.js';
import { live, haalRegeling, patronen, lijnen, rijtijden, klok } from '../../engine/kern/live.js';
import { LijnRoute, KL } from '../../engine/ov/bussen.js';
import { busZicht, busStandpunt, inBus, busStaat, opBus, STOEL } from '../../engine/ov/busbak.js';
import { Dienst } from '../../engine/ov/rijmodel.js';
import { cabLicht, indrukken, cabPlan } from '../../engine/ov/cabine.js';
import { GB, propMat } from '../../engine/bouw/geo.js';
import { getal } from '../../engine/kern/taal/taal.js';
import { t as tekst } from './taal/index.js';
/** de diensten in het menu; bij een bus zoeken we het vaakst gereden traject van die lijn op */
export const OV_SHIFTS = [
  { id: 'tram20', kind: 'tram', lijn: '20', label: 'Tram 20', trackIdx: 0 },
  { id: 'tram21', kind: 'tram', lijn: '21', label: 'Tram 21', trackIdx: 2 },
  ...(STAD_ID === 'nieuwegein' ? ['48', '65', '66', '74', '77'] : []).map(l => ({
    id: 'bus' + l,
    kind: 'bus',
    lijn: l,
    label: 'Bus ' + l,
  })),
];
/** de tramlijnen komen uit de sporen van deze stad; de buslijnen elders uit de dienstregeling (Nieuwegein houdt haar vijf) */
let shiftsKlaar = null;
export function zetShifts() {
  const T = spoorLijnen().map(l => ({
      id: 'tram' + l.n,
      kind: 'tram',
      lijn: l.n,
      label: 'Tram ' + l.n,
      trackIdx: l.k,
    })),
    was = OV_SHIFTS.filter(q => q.kind === 'bus');
  OV_SHIFTS.splice(0, OV_SHIFTS.length, ...T, ...was);
  return (shiftsKlaar ||= haalRegeling()
    .then(() => {
      if (STAD_ID !== 'nieuwegein') {
        const B = [
          ...new Set(
            patronen()
              .filter(p => p.L[2] === 'bus' && trajecten(p.L[1]).length)
              .map(p => p.L[1])
          ),
        ]
          .sort((a, b) => a.localeCompare(b, 'nl', { numeric: true }))
          .map(l => ({ id: 'bus' + l, kind: 'bus', lijn: l, label: 'Bus ' + l }));
        OV_SHIFTS.splice(OV_SHIFTS.findIndex(q => q.kind === 'bus') >>> 0, Infinity, ...B);
      }
    })
    .catch(e => {
      shiftsKlaar = null;
      console.warn(e);
    }));
}
export const ovState = { active: false, shift: OV_SHIFTS[0], terug: false, halte: null, klaar: false, laadt: false };
let D = null,
  beurt = 0;
const pick = a => a[(Math.random() * a.length) | 0],
  KMU = [100, 70, 50, 50, 50, 30, 30];
/** toetsen die in een tram of bus iets anders doen dan te voet */
const TRAMTOETS = { KeyH: 'bel', KeyZ: 'zand', KeyX: 'ruit', KeyR: 'richting' },
  BUSTOETS = { KeyX: 'ruit', KeyZ: 'haltrem', KeyR: 'omroep', KeyO: 'omroep', KeyH: 'bel' };
zetBron(() =>
  rijdtTram()
    ? { stop: (pl.tram.at || pl.tram.nextStop)?.n || pl.tram.dest, reizigers: pl.tram.pax }
    : D && !D.klaar && inBus()
      ? { stop: D.st[D.i]?.n || D.p.naar, reizigers: D.pax }
      : null
);
haak('toets', k => {
  if (ui.open) return false;
  if (k === 'KeyO' && rijdtTram()) return wisselOmroep();
  if (rijdtTram()) return k === 'KeyV' ? tramZicht() : TRAMTOETS[k] ? tramKnop(TRAMTOETS[k]) : false;
  if (!inBus()) return false;
  if (k === 'KeyV') return busZicht();
  if (BUSTOETS[k] && (D || k === 'KeyX')) {
    indrukken(BUSTOETS[k]);
    return busKnop(BUSTOETS[k]);
  }
  return false;
});
function busKnop(n) {
  switch (n) {
    case 'deur':
      if (!ovDoorAction()) {
        sfx.bad();
        ui.toast(
          !D
            ? tekst('rit.zonderDienstBlijven')
            : Math.abs(pl.v) > 0.5
              ? tekst('rit.deDeurenGaan')
              : tekst('rit.stopEerstBij'),
          'deur'
        );
      }
      return true;
    case 'bel':
      sfx.horn();
      G.honkPl = G.time;
      return true;
    case 'ruit':
      busStaat.wis = !busStaat.wis;
      return true;
    case 'licht':
      cabLicht.value = cabLicht.value ? 0 : 1;
      return true;
    case 'alarm':
      busStaat.alarm = !busStaat.alarm;
      return true;
    case 'haltrem':
      if (!D || Math.abs(pl.v) > 1) {
        ui.toast(tekst('rit.deHalteremWerkt'), 'rem');
        return true;
      }
      busStaat.vast = !busStaat.vast;
      return true;
    case 'omroep':
      wisselOmroep();
      return true;
  }
  return false;
}
busStaat.knop = busKnop;
const omroep = h => {
  if (!h) return;
  sfx.gong?.();
  speak?.(tekst('rit.volgendeHalte', { halte: h.n }));
};
// ================= haltepaal
let paal = null,
  bord = null;
function maakPaal(scene) {
  const b = new GB();
  b.col([0.32, 0.34, 0.36]).mat(0.4, 0.6);
  b.at(0, 1.45, 0).cyl(0.035, 0.035, 2.9, 12);
  b.at(0, 0.03, 0).cyl(0.16, 0.18, 0.06, 14);
  b.col([0.02, 0.1, 0.34]).mat(0.45);
  b.at(0, 2.62, 0).box(0.62, 0.56, 0.05);
  b.col([0.85, 0.86, 0.86]).at(0, 1.55, 0).box(0.42, 0.62, 0.04);
  paal = new T.Mesh(b.build(), propMat());
  paal.castShadow = true;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 232;
  bord = { c: c.getContext('2d'), t: new T.CanvasTexture(c) };
  bord.t.colorSpace = T.SRGBColorSpace;
  for (const r of [0, Math.PI]) {
    const m = new T.Mesh(new T.PlaneGeometry(0.6, 0.544), new T.MeshStandardMaterial({ map: bord.t, roughness: 0.5 }));
    m.position.set(0, 2.62, r ? -0.027 : 0.027);
    m.rotation.y = r;
    paal.add(m);
  }
  paal.visible = false;
  scene.add(paal);
}
function zetPaal(h) {
  if (!paal) return;
  paal.visible = !!h;
  if (!h) return;
  paal.position.set(h.px, h.py, h.pz);
  paal.rotation.y = h.r + Math.PI / 2;
  const g = bord.c;
  g.fillStyle = '#0b3f9e';
  g.fillRect(0, 0, 256, 232);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.font = 'bold 30px Overpass,Arial';
  g.fillText(h.n.replace(STAD.naam + ' ', ''), 128, 40, 236);
  g.fillRect(14, 54, 228, 3);
  g.fillStyle = '#fcd900';
  const L = h.lijnen.slice(0, 6);
  L.forEach((l, i) => {
    const x = 16 + (i % 3) * 77,
      y = 70 + ((i / 3) | 0) * 76;
    g.fillStyle = l === D?.p.L[1] ? '#fcd900' : '#dfe6ee';
    g.fillRect(x, y, 70, 64);
    g.fillStyle = '#101a22';
    g.font = 'bold 36px Overpass,Arial';
    g.fillText(l, x + 35, y + 46, 62);
  });
  bord.t.needsUpdate = true;
}
export function buildOvSim(sc) {
  maakPaal(sc);
  maakSein(sc);
  zetShifts();
  // de rituitslag van dit scherm heeft geen regels voor netjes stoppen en seinen: zet ze erbij
  const toon = G.uitslag;
  if (toon)
    G.uitslag = (id, titel, u, opnieuw) => {
      toon(id, titel, u, opnieuw);
      const dl = document.querySelector('#uitslag dl');
      for (const [a, b] of u.meer || [])
        if (dl) {
          const t = document.createElement('dt'),
            d = document.createElement('dd');
          t.textContent = a;
          d.textContent = b;
          dl.append(t, d);
        }
    };
  // net uit een andere stad gekomen: meteen verder rijden, zonder titelscherm
  if (aankomst()) {
    const t = setInterval(() => {
      if (!window.ready || !window.NG) return;
      clearInterval(t);
      window.NG.selectMode('ov');
      window.NG.start();
    }, 200);
  }
}
/** tijdens een dienst loopt de klok in echte seconden, anders klopt de dienstregeling niet */
G.echteTijd = () => ovState.active && (!!D || !!pl.tram?.drv);
/** achter het stuur is E voor de deuren, niet voor uitstappen */ G.inDienst = () =>
  !!D && !D.klaar && pl.car === D.c && pl.mode === 'car';
// ================= dienst
export function startOvSim(id = ovState.shift.id) {
  stopOvSim();
  const a = ovState.aankomst;
  let sh = OV_SHIFTS.find(s => s.id === id) || OV_SHIFTS[0];
  if (a && id === a.soort + a.lijn && sh.id !== id)
    sh = { id, kind: a.soort, lijn: a.lijn, label: a.lijn, trackIdx: 0 };
  const n = ++beurt;
  Object.assign(ovState, { active: true, shift: sh, klaar: false });
  if (a && sh.kind === 'tram') {
    ovState.aankomst = null;
    if (pl.mode !== 'walk') leave(true);
    tramAankomst(a, n).catch(e => {
      console.warn(e);
      startOvSim(id);
    });
    return;
  }
  if (sh.kind === 'tram') {
    if (pl.mode !== 'walk') leave(true);
    const t = boardTramDriver(sh.trackIdx + (ovState.terug ? 1 : 0), ovState.halte);
    help();
    if (t)
      ui.toast(
        tekst('rit.lijnNaarPunt', { lijn: sh.lijn, naar: t.dest }) +
          ' ' +
          (aanraak()
            ? tekst('rit.tramKnoppen')
            : tekst('rit.tramToetsen', { w: knopOf('W'), s: knopOf('S'), e: knopOf('E') })),
        'ov' + sh.id + t.dest + ovState.halte
      );
    return;
  }
  ovState.laadt = true;
  Promise.all([haalRegeling(), zetShifts()])
    .then(() => {
      ovState.laadt = false;
      if (n === beurt && ovState.active) busDienst(OV_SHIFTS.find(s => s.id === id) || ovState.shift);
    })
    .catch(e => {
      ovState.laadt = false;
      console.warn(e);
      ui.toast(tekst('rit.deDienstregelingKon'), 'ov');
    });
}
/** beide richtingen van een lijn: per eindbestemming het traject met de meeste ritten en genoeg haltes op de kaart */
function trajecten(l) {
  const vind = (minN, minQ, marge) => {
    const best = new Map();
    for (const p of patronen()) {
      if (p.L[1] !== l) continue;
      const n = p.h.filter(i => i >= 0).length;
      if (n < minN) continue;
      const q = opKaart(p, marge);
      if (q.length < minQ) continue;
      const a = q[0],
        z = q.at(-1),
        H = live.haltes,
        v = [H[p.h[z]].x - H[p.h[a]].x, H[p.h[z]].z - H[p.h[a]].z],
        k = v[Math.abs(v[0]) > Math.abs(v[1]) ? 0 : 1] > 0 ? 'a' : 'b',
        s = q.length * 1000 + rijtijden(p).ritten;
      if (!best.has(k) || best.get(k).s < s) best.set(k, { p, s, q });
    }
    return [best.get('a'), best.get('b')].filter(Boolean);
  };
  if (STAD.live) return vind(2, 2, 45);
  const ruim = vind(8, 6, 120);
  return ruim.length ? ruim : vind(2, 2, 45);
}
/** de eindbestemmingen van een lijn, in de volgorde van ovState.terug (nee, ja); leeg zolang de dienstregeling niet binnen is */
export function richtingen(sh = ovState.shift) {
  return sh.kind === 'tram'
    ? [spoorNaar(sh.trackIdx), spoorNaar(sh.trackIdx + 1)]
    : heenTerug(sh.lijn).map(t => t.p.naar);
}
/** de haltes waar je kunt beginnen: allemaal behalve de laatste, in rijrichting */
export function beginHaltes(sh = ovState.shift, terug = ovState.terug) {
  if (sh.kind === 'tram') return spoorHaltes(sh.trackIdx + (terug ? 1 : 0)).slice(0, -1);
  const L = heenTerug(sh.lijn),
    tr = L[terug ? L.length - 1 : 0];
  return tr ? tr.q.slice(0, -1).map(k => kortNaam(live.haltes[tr.p.h[k]])) : [];
}
/** waar je nu in je dienst bent, om later verder te gaan: lijn, richting en de volgende halte; null als je niet rijdt */
export function ovPlek() {
  const terug = !!ovState.terug,
    lijn = ovState.shift.id,
    t = pl.mode === 'tram' && pl.tram?.drv ? pl.tram : null;
  if (!ovState.active || ovState.klaar) return null;
  if (t) {
    const halte = t.st.indexOf(t.at || t.nextStop);
    return halte < 0 || t.dienst?.klaar ? null : { lijn, terug, halte };
  }
  if (!D || D.klaar) return null;
  const L = heenTerug(ovState.shift.lijn),
    halte = L[terug ? L.length - 1 : 0]?.q.indexOf(D.st[D.i]?.k) ?? -1;
  return halte < 0 ? null : { lijn, terug, halte };
}
const kortNaam = h => h.n.replace(/^[^,]+, /, ''),
  GEKEND = new Map(),
  heenTerug = l => {
    if (!patronen()?.length) return [];
    let t = GEKEND.get(l);
    if (!t) GEKEND.set(l, (t = trajecten(l)));
    return t;
  };
/** op een tablet heten de knoppen anders dan op een toetsenbord */
const aanraak = () => document.body.classList.contains('touch');
/** haltes op de kaart, ruim binnen de rand en langs een weg waar de bus kan komen */
const opKaart = (p, marge = STAD.live ? 45 : 120) =>
  p.h
    .map((i, k) => (i >= 0 && rand(live.haltes[i].x, live.haltes[i].z) > marge ? k : -1))
    .filter(k => k >= 0);
/** uit de andere stad met de tram: op hetzelfde spoor, een stukje de stad in, met dezelfde vaart */
async function tramAankomst(a, n) {
  await 0;
  if (n !== beurt || !ovState.active) return;
  let b = null;
  for (const l of spoorLijnen())
    if (l.n === a.lijn)
      for (const k of [l.k, l.k + 1]) {
        const p = spoorPlek(k, a.x, a.z),
          q = spoorPlek(k, a.x + a.hx * 25, a.z + a.hz * 25);
        if (p && q && q.s > p.s + 5 && p.d < 250 && (!b || p.d < b.d)) b = { ...p, k };
      }
  if (!b) {
    startOvSim();
    return;
  }
  ovState.terug = !!(b.k & 1);
  ovState.halte = null;
  const t = boardTramDriver(b.k, null, b.s + 45);
  if (!t) return;
  t.v = clamp(a.v || 8, 4, 12);
  const st = t.st.filter(q => q.s > t.s + 5);
  if (st.length > 1) {
    let u = 0,
      s = t.s;
    const H = st.map(q => {
      u += 14 + (q.s - s) / 9;
      s = q.s;
      const aan = u;
      u += 26;
      return { n: q.n, aan, af: u };
    });
    t.dienst = Object.assign(new Dienst(H), { st, u: 0, k: t.k, begin: Math.round(G.hour * 3600) });
  } else t.dienst = null;
  help();
  ui.toast(tekst('rit.welkomInLijn', { stad: STAD.naam, lijn: a.lijn, naar: t.dest }), 'grens');
}
function busDienst(sh) {
  const a = ovState.aankomst;
  ovState.aankomst = null;
  let dA = null;
  if (a) {
    /* de richting die dezelfde kant op gaat */ const L = heenTerug(sh.lijn);
    let b = null;
    L.forEach((tr, i) => {
      const p = tr.p,
        P = Array.from(p.x, (x, k) => ({ x, z: p.z[k], s: p.s[k] })),
        d = dichtstbij([{ p: P }], a.x, a.z, a.hx, a.hz);
      if (d && (!b || d.d < b.d)) b = { ...d, i };
    });
    if (b) {
      ovState.terug = b.i > 0;
      ovState.halte = null;
      dA = b.s + 40;
    }
  }
  const L = heenTerug(sh.lijn),
    tr = L[ovState.terug ? L.length - 1 : 0];
  if (!tr) {
    ui.toast(tekst('rit.lijnHeeftGeen', { lijn: sh.lijn }), 'ov');
    return;
  }
  const { p } = tr,
    van =
      dA != null
        ? Math.max(
            0,
            Math.min(
              tr.q.length - 2,
              tr.q.findIndex(k => p.d[k] > dA + 30)
            )
          )
        : ovState.halte == null
          ? 0
          : clamp(ovState.halte, 0, tr.q.length - 2),
    q = tr.q.slice(van),
    T_ = rijtijden(p),
    R = new LijnRoute({ p }, dA != null ? clamp(dA, p.s[0], p.d[q[0]]) : Math.max(p.s[0], p.d[q[0]] - 45));
  while (!R.end && R.p.at(-1).d < p.d[q.at(-1)] + 40) R.stap();
  const P = R.p;
  const st = q.map((k, i) => {
    const h = live.haltes[p.h[k]],
      w = bijD(P, p.d[k]),
      a = P[w],
      zij = (h.x - a.x) * -a.dz + (h.z - a.z) * a.dx,
      off = clamp(zij, 2.6, 7.5),
      s = p.d[k] - a.d,
      px = a.x + a.dx * s - a.dz * off,
      pz = a.z + a.dz * s + a.dx * off;
    return {
      k,
      n: h.n.replace(/^[^,]+, /, ''),
      h,
      d: p.d[k],
      px,
      pz,
      py: ground(px, pz, a.y + 1.5).h,
      r: Math.atan2(-a.dz, a.dx),
      lijnen: h.lijnen.filter(l => /^\d/.test(l)),
      t: T_.V[k] - T_.V[q[0]],
    };
  });
  /* op een gekozen beginhalte sta je klaar, anders rij je er eerst naartoe */ const u0 =
      dA != null ? 15 + Math.max(0, p.d[q[0]] - dA) / 8 : ovState.halte == null ? 20 : 0,
    H = st.map((h, i) => ({
      n: h.n,
      aan: u0 + ((T_.A[h.k] - T_.V[q[0]]) * 1.12 + i * 12) * (i ? 1 : 0),
      af: u0 + h.t * 1.12 + i * 12 + (i || u0 ? 25 : 12),
    }));
  D = Object.assign(new Dienst(H), {
    p,
    P,
    st,
    i: 0,
    u: 0,
    begin: G.hour * 3600,
    w: 0,
    d: P[0].d,
    deur: 0,
    dicht: true,
    fout: null,
    pax: STOEL.map(() => null),
    loop: [],
    wacht: new Map(),
    a: 0,
    v0: 0,
    zacht: 1,
    geld: 0,
    om: -1,
  });
  // al onderweg: een paar reizigers zitten er al in
  for (let i = 0; i < STOEL.length; i++)
    if (Math.random() < 0.3)
      D.pax[i] = { ...outfit(), ph: Math.random() * 6, naar: 1 + ((Math.random() * (st.length - 1)) | 0) };
  let s = P[Math.min(P.length - 1, 2)];
  if (dA != null) D.d = s.d;
  if (ovState.halte != null) {
    /* stil naast de paal, de voordeur ter hoogte ervan */ const h = st[0],
      d = h.d - 5.15,
      a = P[bijD(P, d)],
      u = d - a.d,
      off = (h.px - a.x) * -a.dz + (h.pz - a.z) * a.dx,
      zij = Math.max(0, off - 3.4);
    s = { x: a.x + a.dx * u - a.dz * zij, z: a.z + a.dz * u + a.dx * zij, y: a.y, dx: a.dx, dz: a.dz };
    D.w = bijD(P, d);
    D.d = d;
    D.start = D.kijk = true;
  }
  const c = makeCar({
    type: 'bus',
    col: KL[p.L[3]] || KL['U-OV'],
    x: s.x,
    z: s.z,
    y: ground(s.x, s.z, s.y + 1.5).h,
    h: Math.atan2(-s.dz, s.dx),
    state: 'park',
    gestolen: true,
  });
  cars.near(s.x, s.z, 16, o => {
    if (o !== c && !o.driven) (D.ruim ||= []).push(o);
  });
  for (const o of D.ruim || []) if (o.state === 'park') cars.del(o);
  c.id = busLijn(`${p.L[1]}  ${p.naar}`);
  cars.add(c);
  D.c = c;
  enterCar(c);
  applyHandlingPreset('realistisch');
  G.busDienst = true;
  busStaat.vast = busStaat.alarm = busStaat.wis = false;
  busZicht(0);
  help();
  vulHaltes();
  setWay(null);
  ui.toast(
    [
      tekst('rit.lijnNaarPunt', { lijn: p.L[1], naar: p.naar }),
      tekst(D.start ? 'rit.jeStaatBij' : 'rit.eersteHalte', { halte: st[0].n }),
      aanraak() ? tekst('rit.busKnoppen') : tekst('rit.busToetsen', { e: knopOf('E'), v: knopOf('V') }),
    ].join(' '),
    'ov' + sh.id + p.naar + st[0].n
  );
}
/** staat er op de beginplek een hek of muur dwars door de bus? (bij Nieuwegein City (E) zat je er zo in vast) */
function door(x, z, h) {
  const fx = Math.cos(h),
    fz = -Math.sin(h),
    y = pl.y;
  let raak = false;
  muren(x, z, 9, m => {
    if (raak || m[5] < y + 0.3 || m[4] > y + 2.5) return;
    for (let t = 0; t <= 1; t += 0.02) {
      const dx = m[0] + (m[2] - m[0]) * t - x,
        dz = m[1] + (m[3] - m[1]) * t - z;
      if (Math.abs(dx * fx + dz * fz) < 6.1 && Math.abs(dz * fx - dx * fz) < 1.35) {
        raak = true;
        return;
      }
    }
  });
  return raak;
}
/** eenmaal, zodra de omgeving daar geladen is: schuif de bus (en zo nodig de paal) opzij tot hij vrij staat */
function zetVrij() {
  if (!tegelOp(pl.x, pl.z)) return;
  D.kijk = false;
  const c = D.c,
    h = c.h,
    rx = Math.sin(h),
    rz = Math.cos(h);
  if (!door(pl.x, pl.z, h)) return;
  for (let v = 0.25; v <= 3.5; v += 0.25)
    for (const k of [-v, v]) {
      const x = pl.x + rx * k,
        z = pl.z + rz * k;
      if (door(x, z, h)) continue;
      Object.assign(pl, { x, z, vx: 0, vz: 0, v: 0, camWeg: 1 });
      c.x = x;
      c.z = z;
      cars.move(c);
      const q = D.st[0];
      q.px += rx * k;
      q.pz += rz * k;
      q.py = ground(q.px, q.pz, pl.y + 1.5).h;
      D.wacht.delete(0);
      vulHaltes();
      return;
    }
}
const bijD = (P, d) => {
  let a = 0,
    b = P.length - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    P[m].d <= d ? (a = m) : (b = m);
  }
  return a;
};
/** wachtenden bij de komende twee haltes */
function vulHaltes() {
  for (const k of [...D.wacht.keys()]) if (k < D.i - 1) D.wacht.delete(k);
  for (let k = D.i; k < Math.min(D.i + 2, D.st.length - 1); k++) {
    if (D.wacht.has(k)) continue;
    const h = D.st[k],
      n =
        Math.random() < 0.16
          ? 0
          : 1 + ((Math.random() * ((STAD.drukkeHaltes || []).some(d => h.n.includes(d)) ? 7 : 4)) | 0),
      c = Math.cos(h.r),
      s = -Math.sin(h.r),
      L = [];
    for (let i = 0; i < n; i++) {
      const u = -0.8 - i * 0.75 - Math.random() * 0.4,
        w = 0.5 + Math.random() * 1.1,
        x = h.px + c * u - s * w,
        z = h.pz + s * u + c * w;
      L.push({
        ...outfit(),
        ph: Math.random() * 6,
        x,
        z,
        y: ground(x, z, h.py + 1).h,
        h: h.r + 1.1 + Math.random() * 0.9,
        pose: 0 /* rustig staan: 2 is werken aan een tafel, voorovergebogen */,
        v: 0,
        naar: k + 1 + ((Math.random() * (D.st.length - k - 1)) | 0),
      });
    }
    D.wacht.set(k, L);
  }
  zetPaal(D.st[D.i]);
}
export function stopOvSim() {
  beurt++;
  ovState.active = ovState.klaar = false;
  sluitKaart();
  if (sein) sein.visible = false;
  cabPlan.t = '';
  TS = {};
  GR = {};
  G.busDienst = G.ovDoorsLocked = false;
  busStaat.open = 0;
  busStaat.vast = busStaat.stop = false;
  busStaat.bord = { lijn: '–', naar: tekst('rit.geenDienst'), haltes: [], klok: '', verschil: '' };
  zetPaal(null);
  const e = document.getElementById('uitslag');
  if (e) e.hidden = true;
  if (D) {
    game.route = null;
    const c = D.c;
    D = null;
    if (c) {
      if (pl.car === c) leave(true);
      cars.del(c);
    }
  }
}
/** voorbijrijden mag als er niemand in of uit wil */
const nodig = k =>
  k === D.st.length - 1 ||
  (k === 0 && !D.gedaan) ||
  (D.wacht.get(k)?.length || 0) > 0 ||
  D.pax.some(h => h && h.naar === k);
function volgende() {
  D.i++;
  busStaat.stop = false;
  if (D.i < D.st.length) vulHaltes();
  else zetPaal(null);
}
export function skipOvStop() {
  if (!D || D.klaar || D.i >= D.st.length - 1) return;
  const h = D.st[D.i + 1],
    P = D.P,
    w = Math.max(0, bijD(P, h.d) - 14),
    s = P[w],
    c = D.c;
  for (const q of D.pax.keys()) if (D.pax[q]?.naar === D.i) D.pax[q] = null;
  D.sla(D.i);
  volgende();
  D.w = w;
  D.d = s.d;
  D.u = Math.max(D.u, D.h[D.i].aan - 15);
  Object.assign(pl, {
    x: s.x,
    z: s.z,
    y: ground(s.x, s.z, s.y + 1.5).h,
    h: Math.atan2(-s.dz, s.dx),
    vx: 0,
    vz: 0,
    v: 0,
    camWeg: 1,
  });
  pl.yaw = pl.h - Math.PI / 2;
  c.x = pl.x;
  c.z = pl.z;
  c.h = pl.h;
  cars.move(c);
}
/** staat de bus goed: voordeur bij de paal, dicht langs de stoep */
const F = {};
function stand() {
  const h = D.st[D.i];
  if (!h) return null;
  opBus(D.c, 1.3, 0.9, F);
  const c = Math.cos(h.r),
    s = -Math.sin(h.r),
    dx = F.x - h.px,
    dz = F.z - h.pz;
  return { langs: dx * c + dz * s, zij: -(-dx * s + dz * c) };
}
const goed = q =>
  q &&
  Math.abs(q.langs) < 9 &&
  q.zij > -3 &&
  q.zij < 5.5 &&
  Math.abs(pl.v) < 0.4 &&
  Math.abs(angDiff(D.c.h, D.st[D.i].r)) < 0.7;
export function ovNearPrompt() {
  if (!D || D.klaar || pl.car !== D.c) return null;
  if (D.deur)
    return {
      txt: tekst('rit.deurenSluiten'),
    };
  return goed(stand()) ? { txt: tekst('rit.deurenOpenen') } : null;
}
/** deuren dicht: wie de bus in stapt zit meteen, wie nog buiten loopt wacht op de volgende, en uitstappers staan op de stoep */
function sluitBus() {
  for (let i = D.loop.length - 1; i >= 0; i--) {
    const q = D.loop[i];
    if (q.eind === 'in') {
      D.loop.splice(i, 1);
      if (q.binnen) D.pax[q.stoel] = q.h;
      else {
        D.mens--;
        D.wacht.get(D.i)?.push(q.h);
      }
    } else if (q.uitstap) {
      while (q.pad.length > 1 && q.pad[0][2] !== 1) q.pad.shift();
      [q.h.x, q.h.z] = q.pad[0];
      if (q.pad.length > 1) q.pad.shift();
      q.h.y = ground(q.h.x, q.h.z, q.h.y + 0.8).h;
      q.uitstap = q.wacht = 0;
      q.buiten = 1;
    }
  }
}
export function ovDoorAction() {
  if (!D || D.klaar || pl.car !== D.c) return false;
  if (D.deur) {
    sluitBus();
    D.deur = 0;
    busStaat.open = 0;
    sfx.doorT?.(1);
    const q = D.fout,
      eur = Math.round((5 + 6 * clamp(1 - q / 6, 0, 1) + Math.min(12, D.mens)) * (0.4 + 0.6 * D.zacht));
    D.geld += eur;
    addMoney(eur);
    ui.toast(tekst('rit.verdiendHalte', { n: D.mens, e: eur, m: getal(q, 1) }), 'ovnext');
    volgende();
    return true;
  }
  const s = stand();
  if (!goed(s))
    return Math.abs(pl.v) > 0.5
      ? false
      : (sfx.bad(),
        ui.toast(
          s && s.zij >= 5.5 && Math.abs(s.langs) < 9
            ? tekst('rit.zetDeBus')
            : s && Math.abs(s.langs) < 60
              ? s.langs < 0
                ? tekst('rit.nogMVooruit', { m: Math.round(-s.langs) })
                : tekst('rit.mTeVer', { m: Math.round(s.langs) })
              : tekst('rit.deurenOpenKan'),
          'deur'
        ),
        true);
  D.deur = 1;
  D.deurT = 0;
  busStaat.open = 1;
  sfx.doorT?.(1);
  D.fout = Math.abs(s.langs);
  D.mens = 0;
  const k = D.i,
    eind = k === D.st.length - 1;
  if (D.om !== k) speak?.(D.st[k].n);
  if (D.fout < 1) sfx.win();
  let n = 0;
  D.pax.forEach((h, i) => {
    if (!h || (h.naar !== k && !eind)) return;
    const q = STOEL[i];
    D.pax[i] = null;
    D.mens++;
    const a = opBus(D.c, 0, q[2]),
      b = opBus(D.c, 0.5, 5.9),
      u = opBus(D.c, 2.1 + Math.random() * 0.8, 5.9),
      w = opBus(D.c, 3 + Math.random() * 1.6, Math.random() < 0.5 ? -14 : 26);
    Object.assign(h, opBus(D.c, q[0], q[2]), { h: D.c.h, v: 0 });
    h.y = D.c.y + 0.36;
    D.loop.push({
      h,
      wacht: 0.8 + n++ * 0.45,
      uitstap: 1,
      pad: [
        [a.x, a.z],
        [b.x, b.z],
        [u.x, u.z, 1],
        [w.x, w.z],
      ],
      eind: 'weg',
    });
  });
  n = 0;
  if (!eind)
    for (const h of D.wacht.get(k) || []) {
      const vrij = D.pax.map((p, i) => (p || D.loop.some(q => q.stoel === i) ? -1 : i)).filter(i => i >= 0);
      if (!vrij.length) break;
      const i = pick(vrij),
        q = STOEL[i],
        a = opBus(D.c, 1.9, 0.9),
        b = opBus(D.c, 0.35, 1.0),
        m = opBus(D.c, 0, 2.6),
        e = opBus(D.c, 0, q[2]),
        z = opBus(D.c, q[0], q[2]);
      D.mens++;
      D.loop.push({
        h,
        wacht: 0.9 + n++ * 0.6,
        stoel: i,
        pad: [
          [a.x, a.z],
          [b.x, b.z, 2, 1],
          [m.x, m.z],
          [e.x, e.z],
          [z.x, z.z],
        ],
        eind: 'in',
      });
    }
  if (!eind) D.wacht.set(k, []);
  return true;
}
function loop(dt) {
  for (let i = D.loop.length - 1; i >= 0; i--) {
    const q = D.loop[i],
      h = q.h;
    if ((q.wacht -= dt) > 0) continue;
    const p = q.pad[0],
      dx = p[0] - h.x,
      dz = p[1] - h.z,
      d = Math.hypot(dx, dz),
      v = 2.2;
    h.v = lerp(h.v || 0, v, Math.min(1, dt * 7));
    h.pose = 0;
    if (d < 0.1 + v * dt) {
      if (p[2] === 1) {
        q.uitstap = 0;
        q.buiten = 1;
      }
      if (p[2] === 2) {
        q.binnen = 1;
        if (p[3]) sfx.piep?.();
      }
      q.pad.shift();
      if (!q.pad.length) {
        D.loop.splice(i, 1);
        if (q.eind === 'in') D.pax[q.stoel] = h;
      }
      continue;
    }
    h.x += (dx / d) * v * dt;
    h.z += (dz / d) * v * dt;
    h.h += angDiff(h.h, Math.atan2(-dz, dx)) * Math.min(1, dt * 8);
    h.ph += v * dt * 4.1;
    const y = q.binnen || q.uitstap ? D.c.y + 0.36 : ground(h.x, h.z, h.y + 0.8).h;
    h.y = lerp(h.y, y, Math.min(1, dt * 9));
  }
}
/** waar de bus op zijn lijn is: het dichtstbijzijnde stuk rond de vorige plek */
function plaats() {
  const P = D.P,
    zoek = (a, b) => {
      let bd = 1e9,
        bi = D.w,
        bu = 0;
      for (let i = Math.max(0, a); i < Math.min(P.length - 1, b); i++) {
        const x = P[i],
          y = P[i + 1],
          vx = y.x - x.x,
          vz = y.z - x.z,
          u = clamp(((pl.x - x.x) * vx + (pl.z - x.z) * vz) / (vx * vx + vz * vz || 1), 0, 1),
          d = Math.hypot(x.x + vx * u - pl.x, x.z + vz * u - pl.z);
        if (d < bd) {
          bd = d;
          bi = i;
          bu = u;
        }
      }
      return [bd, bi, bu];
    };
  let q = zoek(D.w - 8, D.w + 30);
  if (q[0] > 25) {
    const doel = bijD(P, D.st[Math.min(D.i, D.st.length - 1)].d),
      r = zoek(D.w - 60, doel + 6);
    if (r[0] < q[0]) q = r;
  }
  D.af = q[0];
  D.w = q[1];
  D.d = P[q[1]].d + (P[q[1] + 1].d - P[q[1]].d) * q[2];
}
/** eerstvolgende bocht op de lijn: [1 = rechts, meters] */
function bocht() {
  const P = D.P;
  let s0 = 0;
  for (let i = D.w + 1; i < P.length - 6 && s0 < 260; i++) {
    s0 = P[i].s - P[D.w].s;
    const a = P[i],
      b = P[i + 5],
      w = angDiff(Math.atan2(a.dz, a.dx), Math.atan2(b.dz, b.dx));
    if (Math.abs(w) > 0.85) return [Math.sign(w), Math.max(0, Math.round((s0 + 10) / 10) * 10)];
  }
  return null;
}
// ================= tramsein bij de halte: liggende streep is stop, staande streep is vertrekken
let sein = null;
function maakSein(scene) {
  const b = new GB();
  b.col([0.3, 0.32, 0.34]).mat(0.4, 0.6);
  b.at(0, 1.35, 0).cyl(0.04, 0.045, 2.7, 10);
  b.col([0.015, 0.015, 0.018]).mat(0.6);
  b.at(0, 2.92, 0).box(0.14, 0.52, 0.52);
  b.at(0.09, 3.21, 0).box(0.2, 0.04, 0.56);
  sein = new T.Mesh(b.build(), propMat());
  sein.castShadow = true;
  const wit = new T.MeshBasicMaterial({ color: 0xfff6e0, toneMapped: false }),
    punt = new T.CircleGeometry(0.045, 12);
  for (const staand of [false, true]) {
    const g = new T.Group();
    for (const k of [-1, 0, 1]) {
      const m = new T.Mesh(punt, wit);
      m.position.set(-0.072, 2.92 + (staand ? k * 0.15 : 0), staand ? 0 : k * 0.15);
      m.rotation.y = -Math.PI / 2;
      g.add(m);
    }
    sein.add(g);
    sein.userData[staand ? 'ga' : 'stop'] = g;
  }
  sein.visible = false;
  scene.add(sein);
}
/** plek op het spoor, s meters vanaf het begin */
const opLijn = (P, s) => {
    const b = bijS(P, s),
      a = P[b],
      c = P[b + 1] || a,
      u = clamp((s - a.s) / (c.s - a.s || 1), 0, 1),
      l = Math.hypot(c.x - a.x, c.z - a.z) || 1;
    return {
      x: lerp(a.x, c.x, u),
      y: lerp(a.y, c.y, u),
      z: lerp(a.z, c.z, u),
      fx: (c.x - a.x) / l,
      fz: (c.z - a.z) / l,
    };
  },
  bijS = (P, s) => {
    let a = 0,
      b = P.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      P[m].s <= s ? (a = m) : (b = m);
    }
    return a;
  };
let TS = {};
const SEINVOOR = 11; /* ver genoeg vooruit om het vanaf de stoel te zien */
/** vertrekprocedure en tijden van de tram die de speler rijdt */
function tramRit(dt) {
  const t = pl.mode === 'tram' && pl.tram?.drv ? pl.tram : null;
  if (!t) {
    if (sein) sein.visible = false;
    cabPlan.t = '';
    TS = {};
    return;
  }
  if (TS.t !== t || TS.k !== t.k) TS = { t, k: t.k };
  const D_ = t.dienst,
    live_ = D_ && !D_.klaar;
  if (D_ && !D_.meet) D_.meet = () => t.stopErr;
  if (t.at) TS.bij = t.at;
  else if (TS.bij) {
    if (t.last === TS.bij) TS.wacht = TS.bij;
    TS.bij = null;
  }
  const w = TS.wacht,
    i = live_ ? D_.st.indexOf(w || t.at || t.nextStop) : -1;
  if (w) {
    /* het sein gaat op veilig zodra de deuren dicht zijn: op de klok wachten hoeft niet */ const ga = t.open < 0.05;
    if (ga && !TS.ga) sfx.piep?.();
    TS.ga = ga;
    if (t.s > w.s + SEINVOOR + 0.6 || t.s < w.s - 4) TS.wacht = TS.ga = null;
  }
  const q = TS.wacht || t.at || (t.nextStop && !t.terug ? t.nextStop : null);
  cabPlan.t =
    i >= 0
      ? tekst(w || t.at ? 'rit.cabVertrek' : 'rit.cabAankomst', {
          tijd: klok(D_.begin + (w || t.at ? D_.h[i].af : D_.h[i].aan)),
        })
      : '';
  if (!sein) return;
  sein.visible = !!q;
  if (!q) return;
  const p = opLijn(t.p, q.s + SEINVOOR),
    K = q.kant || 1;
  sein.position.set(p.x - p.fz * K * 1.9, p.y, p.z + p.fx * K * 1.9);
  sein.rotation.y = Math.atan2(-p.fz, p.fx);
  const ga = !!TS.wacht && TS.ga === true;
  sein.userData.ga.visible = ga;
  sein.userData.stop.visible = !ga;
}
// ================= naar de stad ernaast
let GR = {},
  kaart = null;
/** waar het spoor de stad uit gaat (of ophoudt) */
const uitgang = t => {
  if (GR.p !== t.p) {
    let s = t.L;
    for (const q of t.p)
      if (q.s > t.L / 2 && rand(q.x, q.z) < -6) {
        s = q.s;
        break;
      }
    GR = { p: t.p, uit: s };
  }
  return GR.uit;
};
function grensTram() {
  const t = pl.mode === 'tram' && pl.tram?.drv ? pl.tram : null;
  if (!t || t.terug || t.at || TS.wacht) return;
  const uit = uitgang(t);
  if (t.s < uit - 350 || t.s < t.L / 2 || t.st.some(q => q.s > t.s + 2)) return;
  if (GR.doel === undefined) {
    GR.doel = null;
    const g = GR,
      p = opLijn(t.p, uit - 2),
      lijn = spoorLijnen().find(l => l.k === (t.k & ~1))?.n;
    overkant({ soort: 'tram', lijn, x: p.x, z: p.z, hx: p.fx, hz: p.fz }).then(d => (g.doel = d));
  }
  if (GR.doel && !GR.gevraagd && t.s > uit - 70) {
    GR.gevraagd = true;
    vraagOver(GR.doel, () => ({ v: Math.max(8, t.v) }));
  }
}
let busT = 0;
function grensBus(dt) {
  if (!D || pl.car !== D.c || pl.mode !== 'car' || (busT -= dt) > 0) return;
  busT = 1;
  const d = rand(pl.x, pl.z);
  if (d > 60) {
    if (d > 150) GR.bus = false;
    return;
  }
  const hx = Math.cos(pl.h),
    hz = -Math.sin(pl.h);
  if (GR.bus || Math.abs(pl.v) < 1 || rand(pl.x + hx * 40, pl.z + hz * 40) >= d) return;
  GR.bus = true;
  overkant({ soort: 'bus', lijn: D.p.L[1], x: pl.x, z: pl.z, hx, hz }).then(q => {
    if (q && ovState.active) vraagOver(q, () => ({ v: pl.v }));
  });
}
/** de vraag om door te rijden; zolang die open staat wacht de tram */
function vraagOver(doel, extra) {
  sluitKaart();
  const el = (n, t) => {
      const q = document.createElement(n);
      if (t) q.textContent = t;
      return q;
    },
    e = el('section'),
    ja = el('button', tekst('rit.verderNaar', { stad: doel.naam })),
    nee = el('button', tekst('rit.hierBlijven'));
  e.id = 'ov-grens';
  e.setAttribute('role', 'dialog');
  e.append(el('h3', `${doel.naam}`), el('p', tekst('rit.lijnRijdtHier', { lijn: doel.lijn })), ja, nee);
  ja.type = nee.type = 'button';
  ja.className = 'start';
  document.getElementById('hud').append(e);
  kaart = e;
  input.enabled = false;
  G.losMuis?.();
  ja.onclick = () => {
    const x = extra();
    sluitKaart();
    if (!steekOver(doel, { ...x, uur: G.hour, weer: ovState.weer })) ui.toast(tekst('rit.doorrijdenLuktNiet'), 'grens');
  };
  nee.onclick = sluitKaart;
  ja.focus({ preventScroll: true });
}
function sluitKaart() {
  if (!kaart) return;
  kaart.remove();
  kaart = null;
  input.enabled = true;
}
let tik = 0,
  navT = 0;
G.ovPaneel = () => toonPaneel(!!D && !D.klaar && inBus());
export function updateOvSim(dt) {
  if (!ovState.active) return;
  if (kaart) {
    if (pl.tram?.drv && pl.mode === 'tram') pl.tram.v = 0;
    else if (pl.car) {
      pl.vx = pl.vz = pl.v = 0;
    }
  }
  tramRit(dt);
  grensTram();
  grensBus(dt);
  if (!D) return;
  const mijn = pl.car === D.c && pl.mode === 'car',
    c = D.c;
  if (D.kijk && mijn) zetVrij();
  loop(dt);
  D.u += dt;
  if (!mijn) {
    G.ovDoorsLocked = false;
    if (D.klaar) return;
    if ((tik -= dt) < 0) {
      tik = 6;
      ui.toast(tekst('rit.jeBusStaat'), 'ovbus');
      goTo(c.x, c.z);
    }
    return;
  }
  G.ovDoorsLocked = D.deur > 0 || busStaat.vast;
  plaats();
  const v = Math.abs(pl.v),
    a = clamp((pl.v - D.v0) / Math.max(dt, 0.004), -14, 14);
  D.v0 = pl.v;
  D.a = lerp(D.a, a, 1 - Math.exp(-dt * 6));
  if ((D.nt = (D.nt || 0) - dt) < 0) {
    D.nt = 0.4;
    const n = nearest(pl.x, pl.z, CARS, 14);
    busStaat.lim = D.lim = n ? (KMU[n.e.k] ?? 50) : D.lim || 50;
    D.bocht = bocht();
  }
  const zij = Math.abs((pl.yr || 0) * pl.v),
    ruw = D.a < -3.1 || zij > 3.4 || (pl.skid || 0) > 0.4,
    hard = v * 3.6 > D.lim + 4;
  D.zacht = clamp(D.zacht + (ruw ? -0.16 : hard ? -0.03 : 0.012) * dt, 0, 1);
  if (ruw && v > 2 && !(D.moan > G.time)) {
    D.moan = G.time + 25;
    ui.toast(
      pick(
        D.a < -3.1
          ? [tekst('rit.achterinRoltEen'), tekst('rit.reizigersGrijpenNaar'), tekst('rit.iemandMistNu')]
          : [
              tekst('rit.deStaandeReizigers'),
              tekst('rit.rustigInDe'),
              tekst('rit.eenBoodschappentasSchuift'),
              tekst('rit.iemandBelandtBij'),
            ]
      ),
      'ruw'
    );
  }
  if (D.klaar) return;
  const h = D.st[D.i];
  if (h) {
    const s = stand(),
      rest = h.d - D.d;
    const wil = nodig(D.i) && D.i > 0 && rest < 400 && D.pax.some(q => q && q.naar === D.i);
    if (wil && !busStaat.stop && !D.deur) {
      sfx.piep?.();
      ui.toast(tekst('rit.iemandDruktOp', { halte: h.n }), 'stopknop');
    }
    busStaat.stop = wil;
    D.meet ||= () => D.fout;
    /* de deuren sluiten vanzelf; wie gas geeft of op Actie drukt gaat eerder weg */ if (D.deur) {
      D.deurT += dt;
      if (D.deurT > HALTETIJD || (input.y > 0.3 && D.deurT > 1.6)) return void ovDoorAction();
    }
    if (D.om !== D.i && rest < 260 && rest > 20) {
      D.om = D.i;
      omroep(h);
    }
    const bij = Math.abs(s.langs) < 9 && Math.abs(s.zij) < 7;
    D.zie(dt, D.u, {
      halte: bij ? D.i : 99,
      vast: false,
      ruw: ruw && D.a < -3.1,
      v,
      hard,
      slip: false,
      deuren: D.deur > 0,
    });
    if (!D.deur && D.d > h.d + (D.start && D.i === 0 ? 8 : 32) && D.af < 25) {
      if (D.start && D.i === 0) {
        D.sla(0);
        volgende();
        return;
      }
      const mis = nodig(D.i);
      if (mis) {
        sfx.bad();
        D.zacht = Math.max(0, D.zacht - 0.2);
        for (const i of D.pax.keys()) if (D.pax[i]?.naar === D.i) D.pax[i].naar = Math.min(D.st.length - 1, D.i + 1);
        ui.toast(tekst('rit.voorbijgeredenDeWachtenden', { halte: h.n }), 'mis');
      } else {
        D.sla(D.i);
        ui.toast(tekst('rit.bijHoefdeNiemand', { halte: h.n }), 'mis');
      }
      volgende();
    }
  }
  if ((navT -= dt) < 0) {
    navT = 0.7;
    if (D.af > 45 && D.i < D.st.length) {
      if (!game.way) goTo(D.st[D.i].px, D.st[D.i].pz);
    } else {
      if (game.way) setWay(null);
      const r = [];
      for (let i = D.w; i < D.P.length && D.P[i].d < D.st[Math.min(D.i + 1, D.st.length - 1)].d + 5; i++)
        r.push([D.P[i].x, D.P[i].z]);
      r[0] = [pl.x, pl.z];
      game.route = r.length > 1 ? r : null;
    }
  }
  if (D.klaar && !ovState.klaar) einde();
  const o = tijd(),
    t = G.hour * 3600;
  busStaat.bord = {
    lijn: D.p.L[1],
    naar: D.p.naar,
    haltes: D.st.slice(D.i, D.i + 3).map((q, i) => [q.n, klok(t + D.h[D.i + i].aan - D.u)]),
    klok: klok(t),
    verschil: o.tekst[0].toUpperCase() + o.tekst.slice(1),
    laat: o.laat,
    bocht: D.bocht,
  };
}
function einde() {
  ovState.klaar = true;
  setWay(null);
  game.route = null;
  zetPaal(null);
  const p = D.p;
  G.uitslag?.(
    'bus' + p.L[1] + (ovState.terug ? 'b' : 'a'),
    tekst('rit.lijnNaar', { lijn: p.L[1], naar: p.naar }),
    D.uitslag(),
    () => startOvSim(ovState.shift.id)
  );
}
/** eerder stoppen: uitslag over het gereden stuk */
export function stopDienst() {
  if (!D || D.klaar) return;
  if (!D.gedaan) {
    ui.toast(tekst('rit.bedienEerstEen'), 'ov');
    return;
  }
  D.klaar = true;
  einde();
}
const tijd = () => {
  const e = Math.round(D.achter(D.u)),
    h = D.h[Math.min(D.i, D.h.length - 1)];
  return {
    laat: e > 75,
    tekst: e > 25 ? tekst('rit.laat', { hoe: e < 90 ? e + ' s' : Math.round(e / 60) + ' min' }) : tekst('rit.opTijd'),
  };
};
/** dezelfde regel linksboven als in de tram */
G.busHud = () => {
  if (!D || pl.car !== D.c || pl.mode !== 'car') return null;
  const h = D.st[D.i],
    lijn = D.p.L[1],
    L = (D.namen ||= D.st.map(q => q.n));
  if (!h || D.klaar)
    return {
      lijn,
      L,
      i: L.length - 1,
      f: 1,
      stop: tekst('rit.eindpunt'),
      d: tekst('rit.verdiend', { e: D.geld }),
      echt: '',
      tijd: null,
      lim: D.lim || 50,
      over: false,
      n: D.pax.filter(Boolean).length,
      c: D.zacht,
    };
  const s = stand(),
    r = h.d - D.d,
    dicht = Math.abs(s.langs) < 60 && r < 90,
    va = D.i ? D.st[D.i - 1].d : D.P[0].d;
  let nog = null; // de afstand los: de meter zet die groot neer
  return {
    lijn,
    L,
    i: D.i,
    f: D.i ? clamp((D.d - va) / Math.max(1, h.d - va), 0, 1) : 1,
    stop: h.n,
    d: D.deur
      ? tekst('rit.dichtOver', { s: Math.max(0, Math.ceil(HALTETIJD - D.deurT)) })
      : D.af > 45
        ? tekst('rit.volgDeGele')
        : dicht
          ? goed(s)
            ? tekst('rit.openDeDeuren')
            : Math.abs(s.langs) < 6 && s.zij >= 5.5
              ? tekst('rit.dichterNaarDe')
              : Math.abs(s.langs) < 6 && s.zij <= -3
                ? tekst('rit.jeStaatTe')
                : s.langs > 1.5
                  ? tekst('rit.mTeVer2', { m: Math.round(s.langs) })
                  : pl.v > 4 && (pl.v * pl.v) / 3 + 8 > r
                    ? tekst('rit.remNu')
                    : tekst('rit.nog', { hoeveel: (nog = Math.max(0, Math.round(-s.langs)) + ' m') })
          : r > 0 && r < 200 && pl.v > 4 && (pl.v * pl.v) / 3 + 8 > r && nodig(D.i)
            ? tekst('rit.remNu')
            : tekst('rit.nog', {
                hoeveel: (nog = r > 950 ? getal(r / 1000, 1) + ' km' : Math.max(0, Math.round(r / 10) * 10) + ' m'),
              }),
    nog,
    echt: '',
    tijd: tijd(),
    lim: D.lim || 50,
    over: Math.abs(pl.v) * 3.6 > (D.lim || 50) + 4,
    n: D.pax.filter(Boolean).length,
    c: D.zacht,
  };
};
export function ovMarkers() {
  if (!D || D.klaar) return [];
  const h = D.st[D.i];
  return h ? [{ x: h.px, z: h.pz, r: 9.5, c: '#ffd24a', s: '#0b3f9e', tx: 'H' }] : [];
}
// ================= mensen in en om de bus
const M = {};
haak('figuren', () => {
  if (D) {
    for (const L of D.wacht.values())
      for (const h of L) {
        h.vast = D.deur > 0;
        if (Math.hypot(h.x - pl.x, h.z - pl.z) < 170)
          drawHuman(h, h.x, h.y, h.z, h.h + Math.sin(G.time * 0.4 + h.ph) * 0.22, h.ph, 0, 0);
      }
    for (const q of D.loop)
      ((q.h.vast = true), drawHuman(q.h, q.h.x, q.h.y, q.h.z, q.h.h, q.h.ph, 0, q.wacht > 0 ? 0 : q.h.v || 0));
  }
  if (!G.busBinnen || !D || pl.car !== D.c) return;
  const c = D.c,
    z = busStandpunt();
  if (z === 'cabine' && Math.abs(angDiff(pl.yaw, c.h - Math.PI / 2)) < 1.1) return;
  /* iedereen zit achter je */ D.pax.forEach((h, i) => {
    if (!h) return;
    const q = STOEL[i];
    if (z === 'reiziger' && q[2] === STOEL[13][2] && q[0] < 0) return;
    /* daar zit de camera */ opBus(c, q[0], q[2] + 0.02, M);
    h.vast = true;
    h.x = M.x;
    h.y = M.y + 1;
    h.z = M.z;
    drawHuman(h, M.x, M.y + q[1] - 0.45, M.z, c.h + Math.sin(G.time * 0.3 + h.ph) * 0.06, h.ph, 3, 0);
  });
});
