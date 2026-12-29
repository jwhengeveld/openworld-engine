// De klussen van de geheime modus: een pakket wegbrengen, een rit tegen de klok en een auto naar de garage rijden. Met de punten op straat en op de kaart.
import * as T from 'three';
import { G, ground } from '../../engine/kern/core.js';
import { STAD } from '../../engine/kern/stad.js';
import { pl, leave, enterCar } from '../../engine/speler/player.js';
import { cars, makeCar } from '../../engine/leven/actors.js';
import { nearest, navigate, CARS } from '../../engine/wereld/net.js';
import { sfx } from '../../engine/geluid/audio.js';
import { ui } from '../../engine/kern/melding.js';
import { setWay, game, PLACES } from '../game.js';
import { heatUp } from '../actie/politie.js';
import { waarheen } from '../vrij/sterren.js';
import { t as tekst } from './taal/index.js';

const SOORT = {
  pakket: {
    get naam() {
      return tekst('klus.koerier');
    },
    get doe() {
      return tekst('klus.haalHetPakket');
    },
  },
  rit: {
    get naam() {
      return tekst('klus.ritTegenDe');
    },
    get doe() {
      return tekst('klus.rijdDeRonde');
    },
  },
  wagen: {
    get naam() {
      return tekst('klus.autoWegbrengen');
    },
    get doe() {
      return tekst('klus.neemDeAuto');
    },
  },
  buit: {
    get naam() {
      return tekst('klus.drieVerstopplekken');
    },
    get doe() {
      return tekst('klus.leegZeAlle');
    },
  },
};
/** punten: de klussen die je kunt aannemen; nu: de klus die loopt; klaar: wordt aangeroepen met de beloning */
export const klussen = { punten: [], nu: null, klaar: null };
let ringen = [],
  pijlen = [];

export function bouwKlussen(scene) {
  const ring = new T.RingGeometry(3.5, 4.2, 40).rotateX(-Math.PI / 2),
    pijl = new T.ConeGeometry(0.7, 1.4, 4).rotateX(Math.PI);
  const wit = new T.MeshBasicMaterial({ color: 0xe8edf0, side: T.DoubleSide }),
    geel = new T.MeshBasicMaterial({ color: 0xffc62b, side: T.DoubleSide });
  for (let i = 0; i < 4; i++) {
    const m = i < 3 ? wit : geel,
      r = new T.Mesh(ring, m),
      p = new T.Mesh(pijl, m);
    r.visible = p.visible = false;
    scene.add(r, p);
    ringen.push(r);
    pijlen.push(p);
  }
}

const afst = (a, b = pl) => Math.hypot(a.x - b.x, a.z - b.z);
/** bekende plekken van de stad, op de rijweg gezet */
function opDeWeg() {
  const uit = [],
    voeg = (x, z, naam) => {
      const q = nearest(x, z, CARS, 90);
      if (q) uit.push({ x: q.x, z: q.z, y: ground(q.x, q.z, (q.y || 0) + 1).h, h: q.h, naam });
    };
  for (const p of PLACES) voeg(p[2], p[3], p[1]);
  // weinig bekende plekken (automatisch gebouwde stad): dan ook huisadressen, zodat er altijd klussen zijn
  if (uit.length < 16) {
    const A = game.addr || [],
      stap = Math.max(1, (A.length / 120) | 0);
    for (let i = 0; i < A.length; i += stap) voeg(A[i].x, A[i].z, `${A[i].s} ${A[i].n}`);
  }
  return uit;
}
const hussel = L => {
  for (let i = L.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [L[i], L[j]] = [L[j], L[i]];
  }
  return L;
};
/** een plek tussen min en max meter van a; is er geen, dan de plek die daar het dichtst bij komt */
function ergens(a, min, max, niet = []) {
  const L = hussel(opDeWeg()).filter(q => afst(q, a) > 60 && !niet.some(o => afst(o, q) < 60));
  return (
    L.find(q => {
      const d = afst(q, a);
      return d >= min && d <= max;
    }) || L.sort((p, q) => Math.abs(afst(p, a) - min) - Math.abs(afst(q, a) - min))[0]
  );
}

export function nieuwePunten() {
  klussen.punten = [];
  for (const soort of hussel(['pakket', 'rit', 'wagen', 'buit']).slice(0, 3)) {
    const q = ergens(pl, 90, 600, klussen.punten);
    if (q) klussen.punten.push({ ...q, soort });
  }
}
export function stopKlus(nieuw = true) {
  if (klussen.nu) {
    klussen.nu = null;
    setWay(null);
  }
  if (nieuw) nieuwePunten();
  else klussen.punten = [];
  for (const m of [...ringen, ...pijlen]) m.visible = false;
}

/** het punt waar je nu bij staat (te voet, of rustig rijdend) */
export function bijPunt() {
  if (klussen.nu || (pl.mode !== 'walk' && !(pl.mode === 'car' && Math.abs(pl.v) < 9))) return null;
  return klussen.punten.find(p => afst(p) < 7) || null;
}
export const puntTekst = p => `${SOORT[p.soort].naam}: ${SOORT[p.soort].doe.toLowerCase()}`;

function sportauto(q, col, h) {
  if (pl.mode !== 'walk') leave(true);
  const c = makeCar({
    type: 'mustang',
    col,
    x: q.x,
    z: q.z,
    y: ground(q.x, q.z, pl.y + 2).h,
    h: h ?? q.h,
    state: 'park',
    gestolen: true,
  });
  cars.add(c);
  enterCar(c);
  pl.fp = false;
  return c;
}
function wijs() {
  const k = klussen.nu,
    d = k.doelen[k.i];
  setWay({ x: d.x, z: d.z, n: 1 });
}

export function neemKlus(p) {
  let k;
  if (p.soort === 'rit') {
    const eind = ergens(p, 500, 1100),
      r = eind && navigate(p.x, p.z, eind.x, eind.z, CARS);
    if (!eind) return;
    const doelen = [];
    let weg = 0,
      sinds = 0;
    for (let i = 1; r && i < r.length && doelen.length < 4; i++) {
      const s = Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]);
      weg += s;
      sinds += s;
      if (sinds > 190 && Math.hypot(r[i][0] - eind.x, r[i][1] - eind.z) > 90) {
        sinds = 0;
        doelen.push({ x: r[i][0], z: r[i][1], y: ground(r[i][0], r[i][1], pl.y + 2).h });
      }
    }
    doelen.push(eind);
    const len = Math.max(weg, afst(p, eind));
    if (pl.mode !== 'car') {
      const q = nearest(pl.x, pl.z, CARS, 40) || p;
      sportauto(q, [0.02, 0.2, 0.55], Math.atan2(-(doelen[0].z - q.z), doelen[0].x - q.x));
    }
    k = { doelen, tijd: len / 13 + 22, loon: Math.round((150 + len * 0.4) / 10) * 10, r: 11, auto: true };
    heatUp(0.6, tekst('klus.iemandBeldeOver'));
  } else if (p.soort === 'buit') {
    // drie plekken in de buurt, in elke volgorde
    const doelen = [];
    for (let i = 0; i < 3; i++) {
      const q = ergens(i ? doelen[i - 1] : p, 160, 420, [p, ...doelen]);
      if (q) doelen.push(q);
    }
    if (doelen.length < 3) return;
    let len = 0,
      van = p;
    for (const d of doelen) {
      len += afst(van, d);
      van = d;
    }
    k = { doelen, tijd: len / 8 + 45, loon: Math.round((250 + len * 0.5) / 10) * 10, r: 9, los: true };
    heatUp(1.2, tekst('klus.erWordtIngebroken'));
  } else if (p.soort === 'pakket') {
    const eind = ergens(p, 350, 900);
    if (!eind) return;
    const d = afst(p, eind);
    k = { doelen: [eind], tijd: d / 6 + 30, loon: Math.round((200 + d * 0.6) / 10) * 10, r: 8 };
    heatUp(1.5, tekst('klus.hetPakketIs')); // twee sterren, met nog wat speling voor de derde
  } else {
    const eind = ergens(p, 450, 1200);
    if (!eind) return;
    const d = afst(p, eind);
    const c = sportauto(p, [0.62, 0.4, 0.02]);
    k = { doelen: [eind], tijd: d / 10 + 40, loon: Math.round((300 + d * 0.6) / 10) * 10, r: 10, wagen: c };
    heatUp(1.5, tekst('klus.dieAutoWas'));
  }
  Object.assign(k, { soort: p.soort, naam: SOORT[p.soort].naam, i: 0, n: k.doelen.length, over: k.tijd });
  klussen.nu = k;
  klussen.punten = [];
  wijs();
  sfx.checkpoint?.();
  ui.toast(
    k.los
      ? tekst('klus.leegDeDrie')
      : k.wagen
        ? tekst('klus.brengDeAuto', { plek: k.doelen[0].naam })
        : k.soort === 'pakket'
          ? tekst('klus.brengHetPakket', { plek: k.doelen[0].naam })
          : tekst('klus.rijdLangsDe', { plek: k.doelen.at(-1).naam }),
    'klus'
  );
}

/** wat er onder de titel van de stand staat */
export function klusRegel() {
  const k = klussen.nu,
    d = k.doelen[k.i];
  return k.wagen && pl.car !== k.wagen
    ? tekst('klus.stapWeerIn')
    : k.los
      ? tekst('klus.nogVan', { n: k.doelen.length, tot: k.n, waar: waarheen(d.x, d.z) })
      : k.soort === 'rit'
        ? tekst('klus.puntVan', { nr: k.i + 1, tot: k.doelen.length, waar: waarheen(d.x, d.z) })
        : `${d.naam}: ${waarheen(d.x, d.z)}`;
}
/** waar de dichtstbijzijnde klus ligt */
export function dichtsteKlus() {
  let b = null;
  for (const p of klussen.punten) if (!b || afst(p) < afst(b)) b = p;
  return b ? `${SOORT[b.soort].naam}: ${waarheen(b.x, b.z)}` : '';
}

function mislukt(waarom) {
  stopKlus();
  sfx.bad?.();
  G.big?.(tekst('klus.klusMislukt'), waarom, 'race');
}

export function stapKlussen(dt) {
  const k = klussen.nu;
  if (k) {
    if (k.los) {
      // de dichtstbijzijnde eerst op de kaart en de wegwijzer
      let n = 0;
      for (let i = 1; i < k.doelen.length; i++) if (afst(k.doelen[i]) < afst(k.doelen[n]) - 15) n = i;
      if (n) {
        [k.doelen[0], k.doelen[n]] = [k.doelen[n], k.doelen[0]];
        wijs();
      }
    }
    const d = k.doelen[k.i];
    k.over -= dt;
    if (k.wagen?.uitgebrand) return mislukt(tekst('klus.deAutoIs'));
    if (k.over <= 0) return mislukt(tekst('klus.jeWasTe'));
    if (afst(d) < k.r && (!k.wagen || pl.car === k.wagen) && (!k.auto || pl.mode === 'car')) {
      if (k.los ? (k.doelen.splice(0, 1), k.doelen.length) : ++k.i < k.doelen.length) {
        sfx.checkpoint?.();
        wijs();
      } else {
        const extra = Math.round(k.over * 3);
        stopKlus();
        klussen.klaar?.(k.loon + extra, k.naam);
        return;
      }
    } else if (game.way?.n !== 1 && afst(d) > 16) wijs();
  }
  const t = performance.now() / 1000,
    L = klussen.nu ? [null, null, null, klussen.nu.doelen[klussen.nu.i]] : [0, 1, 2].map(i => klussen.punten[i]);
  for (let i = 0; i < 4; i++) {
    const p = L[i],
      r = ringen[i],
      a = pijlen[i];
    if (!r) continue;
    r.visible = a.visible = !!p && afst(p) < 420;
    if (!r.visible) continue;
    r.position.set(p.x, p.y + 0.12, p.z);
    a.position.set(p.x, p.y + 4.6 + Math.sin(t * 2.4 + i) * 0.3, p.z);
    a.rotation.y = t * 1.6;
  }
}

export function klusPunten() {
  const k = klussen.nu;
  if (k)
    return k.doelen.slice(k.i).map((d, i) => ({
      x: d.x,
      z: d.z,
      r: i && !k.los ? 5 : 9.5,
      c: '#ffc62b',
      s: '#111',
      tx: k.los || k.doelen.length < 2 ? '✓' : String(k.i + i + 1),
    }));
  return klussen.punten.map(p => ({
    x: p.x,
    z: p.z,
    r: 8.5,
    c: '#fff',
    s: '#0b2233',
    tx: p.soort === 'pakket' ? 'P' : p.soort === 'rit' ? 'R' : p.soort === 'buit' ? 'V' : 'A',
  }));
}
