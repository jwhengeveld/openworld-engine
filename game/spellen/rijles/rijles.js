// De rijles zelf: de route volgen, opletten op de regels, de instructeur laten praten en aan het eind de uitslag.
// Fouten zijn nooit het einde: een opmerking en punten eraf. Alleen bij het examen is een gevaarlijke fout een onvoldoende.
import { knopOf } from '../../engine/kern/invoer/acties.js';
import { G, clamp, angDiff, cls } from '../../engine/kern/core.js';
import { ZIJ, sleutel } from '../../engine/kern/stad.js';
import { haak } from '../../engine/kern/haken.js';
import { input } from '../../engine/kern/input.js';
import { net, nearest, lights, signal } from '../../engine/wereld/net.js';
import { cars, moving, riders, makeCar, spoorBij } from '../../engine/leven/actors.js';
import { ground } from '../../engine/kern/core.js';
import { pl, place, leave, enterCar, applyHandlingPreset, setHandling, handling } from '../../engine/speler/player.js';
import { addMoney } from '../../engine/kern/voortgang.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { toonUitslag, sluitUitslag } from '../uitslag.js';
import { laadBorden, zoekRoute, herRoute, volg, op, stadNaam } from './route.js';
import { LESSEN, FOUT, KOPPEN, PRAAT, zegFout, zegGoed } from './teksten.js';
import {
  bouwBeeld,
  toon,
  zetLbord,
  zetPijlen,
  zetStreep,
  zetVak,
  zetOversteker,
  stapMensen,
  mensen,
  zetKruiser,
  stapAuto,
  zetStil,
  wisAlles,
} from './beeld.js';
import { maakBalk, zetBalk, wisBalk, toonRijbewijs, sluitMenu, menuOpen, wisScherm } from './scherm.js';
import { datum } from '../../engine/kern/taal/taal.js';
import { t as taalT } from './taal/index.js';

export const rijState = { aan: false, fase: 'uit' };
const S = rijState;
let oudRijden = null,
  afmelden = [],
  beurt = 0,
  pijlenAan = true;
const lees = (n, d) => {
    try {
      return JSON.parse(localStorage.getItem(sleutel(n))) || d;
    } catch {
      return d;
    }
  },
  bewaar = (n, v) => {
    try {
      localStorage.setItem(sleutel(n), JSON.stringify(v));
    } catch {}
  };
const rijbewijs = () => lees('rijbewijs', null),
  sterren = () => lees('rijles', {});

// ---- de pedalen: rustig opbouwen, zodat ook een toets of een vinger gevoel heeft. Remmen tot stilstand houdt de auto vast; achteruit is loslaten en opnieuw
let pedaal = 0,
  remt = false;
haak('omgeving', dt => {
  if (!S.aan || pl.mode !== 'car') return;
  input.run = false;
  if (S.fase !== 'rit') {
    pedaal = 0;
    input.y = 0;
    input.x = 0;
    input.hb = true;
    return;
  }
  const wil = input.y;
  if (wil >= 0) remt = false;
  else if (pl.v > 0.6) remt = true;
  /* gas bouwt in een tel op; de rem begint zacht en wordt pas na lang vasthouden echt hard */ if (wil * pedaal <= 0)
    pedaal = wil ? Math.sign(wil) * Math.min(Math.abs(wil), 0.3) : 0;
  else pedaal = Math.sign(wil) * Math.min(Math.abs(wil), Math.abs(pedaal) + dt * (wil < 0 ? 0.15 : 0.8));
  input.y = pedaal;
  if (remt && pl.v < 0.35) {
    input.y = 0;
    input.hb = true;
    pl.vx = pl.vz = 0;
  }
});
// wie zijn rijbewijs heeft, merkt dat ook buiten de rijles
let gemeld = false;
haak('stap', () => {
  if (!gemeld && !S.aan && G.gameMode === 'vrij' && pl.mode === 'car') {
    gemeld = true;
    if (rijbewijs()) ui.toast(taalT('rit.rijbewijsOpZak'), 'rijbewijs');
  }
});

export function bouwRijles(scene) {
  bouwBeeld(scene);
}
export function startRijles(les, verder) {
  S.aan = true;
  S.fase = 'kies';
  S.les = null;
  S.R = null;
  S.c = null;
  oudRijden = { ...handling };
  applyHandlingPreset('realistisch');
  afmelden = [haak('toets', toets, true), haak('botsing', klap, true)];
  toon(true);
  laadBorden();
  if (les) startLes(les);
  else if (!verder) kies();
}
export function stopRijles() {
  if (!S.aan) return;
  S.aan = false;
  S.fase = 'uit';
  beurt++;
  afmelden.forEach(f => f());
  afmelden = [];
  if (oudRijden) setHandling(oudRijden);
  sluitUitslag();
  wisScherm();
  toon(false);
  if (S.c && S.c !== pl.car) cars.del(S.c);
  S.c = null;
  input.enabled = true;
}
function toets(k) {
  if (!S.aan || ui.open) return false;
  if (k === 'KeyQ' || k === 'KeyB') return (knipper(1), true);
  if (k === 'KeyE' || k === 'KeyL') return (knipper(2), true);
  if (k === 'KeyK') return (terug(), true);
  return false;
}
function knipper(n) {
  if (S.fase !== 'rit') return;
  S.knip = S.knip === n ? 0 : n;
  S.knipVrij = 0;
  sfx.ok?.();
}

// ---- kiezen en beginnen
function kies() {
  S.fase = 'kies';
  sluitUitslag();
  sluitMenu();
  wisBalk();
  wisAlles();
  S.R = null;
  input.enabled = true;
  G.kiesSpel('rijles', () => G.switchMode('vrij'));
}
// ---- wat het startscherm van de rijles laat zien
export function lessenKeuze() {
  const st = sterren(),
    pas = rijbewijs();
  return LESSEN.filter(l => !l.lichten || lights.cl.length).map(l => ({
    w: l.id,
    t: l.titel,
    sub:
      l.id === 'examen'
        ? pas
          ? taalT('rit.geslaagdMetPunten', { punten: pas.punten })
          : taalT('rit.allesDoorElkaar')
        : st[l.id]
          ? '\u2605'.repeat(st[l.id]) + '\u2606'.repeat(3 - st[l.id])
          : l.kort,
  }));
}
/** de eerste les die je nog niet deed, en daarna het examen */ export const volgendeLes = () => {
  const st = sterren();
  return lessenKeuze().find(q => q.w !== 'examen' && !st[q.w])?.w || 'examen';
};
/** de datum op het rijbewijs in de taal van de speler; een oud rijbewijs heeft alleen de Nederlandse tekst */
const pasDatum = p => (p.dag ? datum(new Date(p.dag), { day: 'numeric', month: 'long', year: 'numeric' }) : p.datum);
export const pasRegel = () => {
  const p = rijbewijs();
  return p ? taalT('rit.behaaldOp', { datum: pasDatum(p) }) : taalT('rit.nogGeen');
};
/** het rijbewijs laten zien, ook buiten de rijles (logboek) */
export function bekijkRijbewijs(terug) {
  const p = rijbewijs();
  if (p)
    toonRijbewijs({ ...p, datum: pasDatum(p) }, () => {
      sluitMenu();
      terug?.();
    });
  return !!p;
}
/** `her`: een bewaarde les (bewaarRijles), dan op dezelfde route vanaf dezelfde plek. Geeft false als dat niet meer kan */
export async function startLes(id, her) {
  const les = LESSEN.find(l => l.id === id);
  if (!les || !S.aan) return false;
  const mijn = ++beurt;
  sluitMenu();
  sluitUitslag();
  wisAlles();
  wisBalk();
  S.fase = 'laden';
  input.enabled = true;
  await laadBorden();
  if (mijn !== beurt) return;
  const R = her ? herRoute(her.route, les.m) : zoekRoute(les.m, les.wens);
  if (her && !(R && her.s < R.lengte)) return false;
  if (!R) {
    ui.toast(taalT('rit.hierVindIk'));
    return kies();
  }
  if (pl.mode !== 'walk') leave(true);
  if (S.c) cars.del(S.c);
  const p = op(R, her ? Math.max(5, her.s) : 5),
    h = Math.atan2(-p.dz, p.dx);
  place(p.lx, p.lz, h);
  for (let i = moving.length - 1; i >= 0; i--)
    if (Math.hypot(moving[i].x - p.lx, moving[i].z - p.lz) < 22) {
      cars.del(moving[i]);
      moving.splice(i, 1);
    }
  const c = makeCar({
    type: 'leon',
    col: [0.72, 0.72, 0.7],
    x: p.lx,
    z: p.lz,
    y: pl.y,
    h,
    state: 'park',
    gestolen: true,
  });
  cars.add(c);
  enterCar(c);
  pl.yaw = h - Math.PI / 2;
  G.crowd = (G.set.crowd ?? 1) * (id === 'park' ? 0 : id === 'start' ? 0.25 : 0.7);
  Object.assign(S, {
    les,
    R,
    c,
    s: 5,
    p,
    fase: 'rit',
    punten: 100,
    fouten: [],
    goed: {},
    erg: 0,
    zeg: les.begin,
    zegT: 7 + les.begin.length * 0.04,
    zegP: 2,
    knip: 0,
    knipVrij: 0,
    t: 0,
    v0: 0,
    a: 0,
    wacht: {},
    tik: 0,
    stil: 0,
    af: 0,
    lim: p.max,
    gratie: 3,
    vak: null,
    vakken: [],
    strepen: [],
    praatT: 40,
    klaar: 0,
    park: 0,
  });
  if (id === 'start') S.strepen = [70, 150, 230].filter(s => s < R.lengte - 8).map(s => ({ s }));
  if (id === 'park')
    S.vakken = [maakVak(R, Math.min(65, R.lengte * 0.35), false), maakVak(R, Math.min(140, R.lengte * 0.75), true)];
  if (id === 'examen') S.vakken = [maakVak(R, R.lengte - 14, false)];
  if (her) haalTerug(her);
  S.vak = S.vakken[0] || null;
  if (S.vak) zetVak(S.vak);
  maakBalk(knipper);
}
/** wat er al gebeurd was in een bewaarde les; wat achter je ligt telt niet nog eens */
function haalTerug(o) {
  const heel = (v, max) => Math.max(0, Math.min(max, Math.round(+v) || 0)),
    fouten = Array.isArray(o.fouten) ? o.fouten.filter(k => Object.hasOwn(FOUT, k)).slice(0, 200) : [];
  Object.assign(S, {
    s: S.p.s,
    punten: Math.max(0, 100 - fouten.reduce((a, k) => a + FOUT[k].min, 0)),
    fouten,
    erg: fouten.filter(k => FOUT[k].erg).length,
    goed: Object.fromEntries(Object.keys(KOPPEN).flatMap(k => (o.goed?.[k] > 0 ? [[k, heel(o.goed[k], 999)]] : []))),
    zeg: taalT('rit.waarWarenWe'),
    zegT: 7,
  });
  const af = S.s + 2.5;
  for (const k of S.R.kruis) if (Math.min(k.lijn ?? k.s, k.s) < af) k.klaar = 1;
  for (const k of [...S.R.lichten, ...S.R.zebras]) if (k.s < af) k.klaar = 1;
  S.strepen = S.strepen.filter(q => q.s > af);
  S.vakken = S.vakken.slice(S.vakken.length - Math.max(0, Math.min(S.vakken.length, o.vakken | 0)));
}
/** de les van dit moment, om later verder te gaan; null tussen twee lessen, undefined als het even niet kan */
export function bewaarRijles() {
  if (!S.aan) return null;
  if (S.fase !== 'rit') return S.fase === 'laden' ? undefined : null;
  if (S.klaar) return undefined;
  return {
    les: S.les.id,
    route: S.R.L.map(([e, d]) => [e.i, d]),
    s: Math.round(S.s * 10) / 10,
    fouten: S.fouten,
    goed: S.goed,
    vakken: S.vakken.length,
  };
}
export const hervatRijles = o => (Number.isFinite(o.s) && o.s >= 0 ? startLes(o.les, o) : false);
/** een parkeervak rechts langs de weg */
/** hoe ver uit het midden een vak kan liggen: de echte stoeprand telt, niet alleen de wegbreedte */
function vakOpzij(p) {
  let o = clamp(p.half - 1.05, 1.4, 3.2);
  const weg = ground(p.x, p.z, p.y + 2.5).h;
  while (o > 0.6 && ground(p.x - p.dz * (o + 0.9) * ZIJ, p.z + p.dx * (o + 0.9) * ZIJ, p.y + 2.5).h > weg + 0.05)
    o -= 0.2;
  return o * ZIJ;
}
function maakVak(R, s, tussen) {
  /* nooit een vak op of vlak naast de rails: dan schuift het terug */ for (let n = 0; n < 14 && s > 24; n++, s -= 8) {
    const q = op(R, s),
      k = vakOpzij(q);
    if (!spoorBij(q.x - q.dz * k, q.y, q.z + q.dx * k, 3.5)) break;
  }
  const p = op(R, s),
    o = vakOpzij(p),
    h = Math.atan2(-p.dz, p.dx),
    v = { s, x: p.x - p.dz * o, z: p.z + p.dx * o, y: p.y, h, dx: p.dx, dz: p.dz, tussen };
  if (tussen)
    for (const k of [-9.5, 9.5]) {
      const x = v.x + p.dx * k,
        z = v.z + p.dz * k;
      let vrij = true;
      cars.near(x, z, 3.5, () => {
        vrij = false;
      });
      if (vrij) zetStil(x, z, h, p.y);
    }
  return v;
}

// ---- de instructeur
function zeg(t, prio = 1, duur) {
  if (prio < S.zegP && S.zegT > 0) return;
  S.zeg = t;
  S.zegP = prio;
  S.zegT = duur || 3 + t.length * 0.055;
}
function fout(k, koel = 8) {
  if (S.wacht[k] > S.t) return false;
  S.wacht[k] = S.t + koel;
  const F = FOUT[k];
  S.punten = Math.max(0, S.punten - F.min);
  S.fouten.push(k);
  if (F.erg) S.erg++;
  zeg(zegFout(k), 3);
  F.erg ? sfx.bad?.() : sfx.hit?.(0.15);
  return true;
}
function goed(k, praat = true) {
  S.goed[k] = (S.goed[k] || 0) + 1;
  if (praat) {
    zeg(zegGoed(k), 2, 3);
    sfx.checkpoint?.();
  }
}
function klap(v) {
  if (S.aan && S.fase === 'rit' && v > 2.5) {
    S.klapT = S.t;
    fout('botsing', 8);
  }
}
/** een toestand die even moet aanhouden voor hij telt */ const lang = (k, waar, dt, sec) => {
  S[k] = waar ? (S[k] || 0) + dt : 0;
  return S[k] > sec;
};

function terug() {
  if (S.fase !== 'rit') return;
  const R = S.R,
    s = S.vak && S.s > S.vak.s - 20 ? Math.max(4, S.vak.s - 16) : Math.max(4, S.s - 4),
    p = op(R, s),
    c = S.c;
  S.s = p.s;
  S.af = 0;
  pedaal = 0;
  Object.assign(pl, { x: p.lx, z: p.lz, h: Math.atan2(-p.dz, p.dx), v: 0, vx: 0, vz: 0, yr: 0, fly: null });
  pl.y = p.y;
  pl.yaw = pl.h - Math.PI / 2;
  c.x = pl.x;
  c.z = pl.z;
  c.h = pl.h;
  c.y = pl.y;
  cars.move(c);
  S.v0 = S.a = 0;
  zeg(taalT('rit.zoWeerOp'), 2);
}

// ---- elk beeld
export function stapRijles(dt) {
  if (!S.aan) return;
  stapMensen(dt);
  stapAuto(dt);
  if (S.fase !== 'rit') {
    if (menuOpen() && pl.mode === 'car') pl.v = pl.vx = pl.vz = 0;
    return;
  }
  if (pl.mode !== 'car' || pl.reis) return;
  const R = S.R,
    c = pl.car,
    fx = Math.cos(pl.h),
    fz = -Math.sin(pl.h),
    v = Math.abs(pl.v),
    kmu = v * 3.6,
    voor = S.s + 2.1;
  S.t += dt;
  S.zegT -= dt;
  if (S.zegT <= 0) S.zegP = 0;
  pl.nitro = 0;
  c.lt = S.knip;
  zetLbord(c);
  const w = volg(R, S.s, pl.x, pl.z);
  S.p = w.p;
  if (w.d < 14) S.s = w.s;
  // van de route af: eerst zeggen, dan terugzetten
  if (lang('afT', w.d > 17, dt, 0.5)) {
    zeg(taalT('rit.ditIsNiet', { toets: knopOf('K') }), 2, 2);
    if (w.d > 45 || S.afT > 9) {
      S.afT = 0;
      terug();
    }
  }
  regelSnelheid(dt, kmu, w);
  regelPlek(dt, v, fx, fz, w);
  regelGevoel(dt, v);
  regelAfstand(dt, v, fx, fz);
  regelBochten(dt, voor);
  regelVoorrang(v, voor, fx, fz);
  regelLichten(dt, v, voor, fx, fz);
  regelZebra(dt, v, voor);
  if (S.strepen.length) regelStrepen(dt, v, voor);
  else zetStreep(S.streepKijk);
  if (S.vak) regelVak(dt, v, fx, fz);
  zetPijlen(R, S.s, pijlenAan && w.d < 17, op);
  if (S.zegT <= -S.praatT) {
    S.praatT = 30 + Math.random() * 30;
    zeg(PRAAT()[(Math.random() * PRAAT().length) | 0], 0, 4);
  }
  // einde van de les
  if (
    !S.vak &&
    !S.klaar &&
    (S.s > R.lengte - 8 || (S.les.id === 'start' && S.strepen.length && S.strepen.every(q => q.af)))
  ) {
    S.klaar = 1;
    zeg(taalT('rit.datWasHem'), 3);
  }
  if (S.klaar && (S.klaar += dt) > 2 && (v < 1 || S.klaar > 9)) einde();
  zetBalk({
    max: S.p.max,
    zeg: S.zegT > -6 ? S.zeg : '',
    weg: richting(),
    knipper: S.knip,
    tik: !S.knip || S.t % 0.7 < 0.42,
    hard: kmu > S.p.max + 5,
  });
}
const meters = d => (d > 100 ? Math.round(d / 50) * 50 : Math.max(10, Math.round(d / 10) * 10));
function richting() {
  if (S.vak && S.s > S.vak.s - 60) return S.vak.tussen ? taalT('rit.parkeerTussenDe') : taalT('rit.parkeerInHet');
  if (S.strepen.length) {
    const q = S.strepen.find(q => !q.af);
    return q ? taalT('rit.stopBijDe', { m: meters(q.s - S.s) }) : taalT('rit.laatsteStreepGehad');
  }
  const k = S.R.kruis.find(k => k.bocht && k.s > S.s - 3);
  if (k && k.s - S.s < 220)
    return k.s - S.s < 25
      ? taalT(k.bocht > 0 ? 'rit.hierRechts' : 'rit.hierLinks')
      : taalT(k.bocht > 0 ? 'rit.overRechts' : 'rit.overLinks', { m: meters(k.s - S.s) });
  return taalT('rit.rechtdoorVolgDe');
}

function regelSnelheid(dt, kmu, w) {
  const max = S.p.max;
  if (max < S.lim) {
    S.gratie = 4;
    if (S.les.id !== 'examen') zeg(taalT('rit.hierMagJe', { max }), 1);
  } else if (max > S.lim && S.les.id === 'snel') zeg(taalT('rit.nuMagJe', { max }), 1);
  S.lim = max;
  S.gratie -= dt;
  if (S.gratie > 0 || w.d > 17) return;
  const over = kmu - max;
  if (lang('veelT', over > 20, dt, 1.2)) fout('veelteHard', 12);
  if (lang('hardT', over > 6 && over <= 20, dt, 2)) {
    fout('hard', 14);
    S.hardT = 0;
  }
  if (S.les.id === 'snel' || S.les.id === 'examen') {
    S.netT = kmu > max * 0.6 && over < 4 ? (S.netT || 0) + dt : over > 6 ? 0 : S.netT || 0;
    if (S.netT > 14) {
      S.netT = 0;
      goed('snelheid', false);
    }
  }
}
function regelPlek(dt, v, fx, fz, w) {
  const q = nearest(pl.x, pl.z, k => k <= 6, 14),
    half = q ? Math.max(q.e.p[q.k][3], 2.6) : 0;
  let tegen = false;
  if (q && q.e.o && q.d < half && v > 2) {
    const A = q.e.p[q.k],
      B = q.e.p[q.k + 1],
      dx = B[0] - A[0],
      dz = B[2] - A[2];
    tegen =
      ((dx * fx + dz * fz) / (Math.hypot(dx, dz) || 1)) * Math.sign(pl.v) < -0.7 &&
      !(Math.abs(w.p.e.i - q.e.i) === 0 && w.p.dx * fx + w.p.dz * fz > 0.5);
  }
  if (lang('spookT', tegen, dt, 1.3)) fout('spook', 12);
  const kruis = S.R.kruis.some(k => Math.abs(k.s - S.s) < 16);
  if (
    lang(
      'linksT',
      !kruis && !w.p.e.o && w.d < 9 && w.rechts < -0.9 && w.p.dx * fx + w.p.dz * fz > 0.85 && v > 2.5,
      dt,
      2.5
    )
  ) {
    fout('links', 12);
    S.linksT = 0;
  }
  const g = cls(pl.x, pl.z),
    fout_ = ((g >= 3 && g <= 6) || (g >= 10 && g <= 12) || g === 16) && (!q || q.d > half + 0.7);
  if (lang('stoepT', fout_ && v > 0.8, dt, 0.7)) fout('stoep', 10);
}
function regelGevoel(dt, v) {
  if (dt < 0.001) return;
  S.a += ((v - S.v0) / dt - S.a) * Math.min(1, dt * 5);
  S.v0 = v;
  if (S.klapT > S.t - 1.5) return;
  if (S.a < -8.5 && v > 2) fout('remmen', 9);
  if (S.a > 4.6 && v > 2) fout('gas', 12);
}
function regelAfstand(dt, v, fx, fz) {
  let dicht = false;
  if (v > 6)
    cars.near(pl.x + fx * 10, pl.z + fz * 10, 12, o => {
      if (o === pl.car || !(o.v > 1) || (o.state !== 'ai' && o.state !== 'racer')) return;
      const dx = o.x - pl.x,
        dz = o.z - pl.z,
        f = dx * fx + dz * fz,
        z = Math.abs(dz * fx - dx * fz);
      if (f > 0 && z < 1.6 && Math.cos(o.h - pl.h) > 0.8 && f - 4.2 < v * 0.8) dicht = true;
    });
  if (lang('bumperT', dicht, dt, 2.2)) {
    fout('bumper', 10);
    S.bumperT = 0;
  }
}
function regelBochten(dt, voor) {
  const R = S.R,
    ex = S.les.id === 'examen';
  for (const k of R.kruis) {
    if (!k.bocht) continue;
    const d = k.s - S.s;
    if (!k.gezegd && d < 75 && d > 25) {
      k.gezegd = 1;
      zeg(
        ex
          ? taalT(k.bocht > 0 ? 'rit.examenRechts' : 'rit.examenLinks')
          : taalT(k.bocht > 0 ? 'rit.straksRechts' : 'rit.straksLinks'),
        1,
        4
      );
    }
    const wil = k.bocht > 0 ? 2 : 1;
    if (!k.gekeken && voor > k.s - 9 && voor < k.s + 6) {
      k.gekeken = 1;
      if (S.knip === wil) goed('richting', !ex);
      else fout(S.knip ? 'verkeerd' : 'knipper', 3);
    }
    if (k.gekeken && !k.uit && S.s > k.s + 14) {
      k.uit = 1;
      const n = R.kruis.find(q => q.bocht && q.s > k.s);
      if (S.knip === wil && !(n && n.s - S.s < 45)) S.knip = 0;
    }
  }
  const nodig =
    R.kruis.some(k => k.bocht && k.s - S.s > -20 && k.s - S.s < 90) || (S.vak && Math.abs(S.vak.s - S.s) < 50);
  if (lang('vergetenT', S.knip && !nodig, dt, 11)) {
    S.vergetenT = 0;
    zeg(taalT('rit.uwKnipperlichtStaat'), 1);
  }
}
/** komt er iemand aan die voor mag? */
function komtEr(k, fx, fz, tijd) {
  let wie = null;
  const rx = -fz * ZIJ,
    rz = fx * ZIJ;
  const kijk = (o, ov) => {
    if (wie || o === pl.car || ov < 1.2) return;
    const dx = k.x - o.x,
      dz = k.z - o.z,
      d = Math.hypot(dx, dz) || 1,
      ox = Math.cos(o.h),
      oz = -Math.sin(o.h);
    if (d > 26 || d / ov > tijd || (dx * ox + dz * oz) / d < 0.6 || Math.abs(ox * fz - oz * fx) < 0.6) return;
    if (k.soort === 'rechts' && (o.x - k.x) * rx + (o.z - k.z) * rz < 2) return;
    wie = o;
  };
  cars.near(k.x, k.z, 28, o => {
    if (o.state === 'ai' || o.state === 'racer') kijk(o, o.v || 0);
  });
  for (const r of riders) kijk(r, r.v || 0);
  return wie;
}
function regelVoorrang(v, voor, fx, fz) {
  const R = S.R,
    les = S.les.id,
    ex = les === 'examen';
  for (const k of R.kruis) {
    if (!k.soort || k.soort === 'voorrang' || k.klaar) continue;
    const d = k.lijn - voor;
    if (d > 60) continue;
    if (k.kans === undefined) k.kans = Math.random() < (les === 'voorrang' ? 1 : ex ? 0.6 : 0.3);
    if (k.kans && d < 34 && d > 8 && les !== 'start' && les !== 'park') {
      k.kans = false;
      kruiser(k, d / Math.max(v, 4));
    }
    if (!k.gezegd && !ex && d < 45) {
      k.gezegd = 1;
      zeg(
        k.soort === 'stop'
          ? taalT('rit.stopbordHelemaalStilstaan')
          : k.soort === 'verleen'
            ? taalT('rit.haaientandenDeAnderen')
            : taalT('rit.gelijkKruispuntVan'),
        1
      );
    }
    if (k.soort === 'stop' && d < 9 && d > -1.5 && v < 0.5) k.stond = 1;
    if (!k.lijnAf && d <= 0) {
      k.lijnAf = 1;
      if (k.soort === 'stop' && !k.stond) {
        fout('stopbord');
        k.mis = 1;
      } else if (v > 2 && komtEr(k, fx, fz, 3.2)) {
        fout('voorrang', 5);
        k.mis = 1;
      } else if (v > 8.8) {
        fout('kruisSnel', 10);
        k.mis = 1;
      }
    }
    if (voor > k.s - 3) {
      k.klaar = 1;
      if (!k.mis) {
        if (v > 2 && komtEr(k, fx, fz, 1.6)) fout('voorrang', 5);
        else goed('voorrang', !ex && (les === 'voorrang' || k.soort === 'stop'));
      }
    }
  }
}
/** een auto die vanaf de zijweg het kruispunt op komt, ongeveer tegelijk met jou */
function kruiser(k, tijd) {
  const rechts = k.takken.filter(t => t.h * ZIJ > 0.6 && !(t.e.o && t.d > 0)),
    L = k.soort === 'rechts' ? rechts : k.takken.filter(t => Math.abs(t.h) > 0.6 && !(t.e.o && t.d > 0)),
    t = L[0];
  if (!t) return;
  const stuk = (e, d, ver) => {
    const P = d > 0 ? e.p : [...e.p].reverse(),
      uit = [[P[0][0], P[0][2], P[0][1]]];
    let m = 0;
    for (let i = 1; i < P.length && m < ver; i++) {
      const a = P[i - 1],
        b = P[i],
        l = Math.hypot(b[0] - a[0], b[2] - a[2]),
        f = Math.min(1, (ver - m) / (l || 1));
      uit.push([a[0] + (b[0] - a[0]) * f, a[2] + (b[2] - a[2]) * f, a[1] + (b[1] - a[1]) * f]);
      m += l;
    }
    return uit;
  };
  const rechtsOp = P =>
    P.map((p, i) => {
      const a = P[Math.max(0, i - 1)],
        b = P[Math.min(P.length - 1, i + 1)],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        l = Math.hypot(dx, dz) || 1;
      return [p[0] - (dz / l) * 1.45 * ZIJ, p[1] + (dx / l) * 1.45 * ZIJ, p[2]];
    });
  const inn = stuk(t.e, t.d, clamp(tijd * 5.5, 12, 34)).reverse(),
    ux = inn[inn.length - 1][0] - inn[0][0],
    uz = inn[inn.length - 1][1] - inn[0][1];
  let beste = null,
    bs = -2;
  for (const [e, d] of net.out[t.d > 0 ? t.e.a : t.e.b]) {
    if (e === t.e || e.k > 6 || (e.o && d < 0)) continue;
    const q = stuk(e, d, 30),
      z = q[q.length - 1],
      x = z[0] - q[0][0],
      y = z[1] - q[0][1],
      s = (x * ux + y * uz) / ((Math.hypot(x, y) || 1) * (Math.hypot(ux, uz) || 1));
    if (s > bs) {
      bs = s;
      beste = q;
    }
  }
  if (beste) zetKruiser(rechtsOp([...inn, ...beste.slice(1)]), 5.5);
}
function regelLichten(dt, v, voor, fx, fz) {
  const ex = S.les.id === 'examen';
  for (const l of S.R.lichten) {
    if (l.klaar) continue;
    const d = l.s - voor;
    if (d > 80) continue;
    const c = l.c,
      ph = d > -2 && d < 65 ? signal(c, l.dx, l.dz) : null;
    if (ph === null) continue;
    if (!l.gezien) {
      l.gezien = 1;
      /* in de les staat hij in het begin een keer op rood, anders valt er niets te oefenen */ if (
        S.les.id === 'licht' ||
        (ex && Math.random() < 0.6)
      ) {
        const a = Math.atan2(l.dz, l.dx),
          q = Math.abs(angDiff(a, c.ax)) % Math.PI,
          g = q < Math.PI / 4 || q > Math.PI * 0.75 ? 0 : 1;
        if (d > 40) {
          c.g = 1 - g;
          c.f = 2;
          c.t = 0;
        }
      }
      if (!ex) zeg(taalT('rit.verkeerslichtKijkVast'), 1);
    }
    if (ph === 0 && v < 0.5 && d < 14) l.stond = 1;
    if (d <= -1) {
      l.klaar = 1;
      if (ph === 0 && v > 1) fout('rood', 4);
      else goed('licht', !ex && !!l.stond);
    }
  }
}
function regelZebra(dt, v, voor) {
  const les = S.les.id,
    ex = les === 'examen';
  for (const z of S.R.zebras) {
    if (z.klaar) continue;
    const d = z.s - voor;
    if (d > 75) continue;
    if (!z.m) {
      if (d < 30 || les === 'start' || les === 'park' || Math.random() > (les === 'voorrang' ? 1 : ex ? 0.8 : 0.45)) {
        z.klaar = 1;
        continue;
      }
      z.m = zetOversteker(z, op(S.R, z.s));
      if (!ex) zeg(taalT('rit.zebrapadEnDaar'), 1);
    }
    const m = z.m;
    if (!m.gaat && d < 26 && d > 0.5 && v < 2.2 && (m.t = (m.t || 0) + dt) > 0.5) {
      m.gaat = true;
      z.gestopt = 1;
    }
    if (d < -2.5) {
      z.klaar = 1;
      if (m.u < m.breed / 2 + 0.4) {
        fout('zebra', 4);
        m.gaat = true;
      } else if (z.gestopt) goed('zebra', !ex);
    }
  }
}
function regelStrepen(dt, v, voor) {
  const q = S.strepen.find(q => !q.af);
  zetStreep(q ? op(S.R, q.s) : null);
  if (!q) return;
  const d = q.s - voor;
  if (lang('streepT', v < 0.25 && d > -0.7 && d < 3, dt, 0.8)) {
    q.af = 1;
    S.streepT = 0;
    goed('gevoel');
  } else if (d < -2.5) {
    q.af = 1;
    fout('streep', 2);
  } else if (v < 0.25 && d >= 3 && d < 15 && S.zegP < 2) zeg(taalT('rit.nogEenStukje'), 1, 1.5);
}
function regelVak(dt, v, fx, fz) {
  const k = S.vak;
  if (!k.vrij && k.s - S.s < 70) {
    k.vrij = 1;
    /* staat er al een auto, dan schuift het vak een stukje terug */ if (!k.tussen)
      for (let n = 0; n < 6; n++) {
        let bezet = false;
        cars.near(k.x, k.z, 4.6, o => {
          if (o !== pl.car && o.state === 'park' && Math.hypot(o.x - k.x, o.z - k.z) < 4.6) bezet = true;
        });
        if (!bezet) break;
        const p = op(S.R, k.s - 7),
          o = vakOpzij(p);
        Object.assign(k, {
          s: p.s,
          x: p.x - p.dz * o,
          z: p.z + p.dx * o,
          y: p.y,
          h: Math.atan2(-p.dz, p.dx),
          dx: p.dx,
          dz: p.dz,
        });
      }
    zetVak(k);
    zeg(S.les.id === 'examen' ? taalT('rit.parkeertUHem') : taalT('rit.daarIsHet'), 2);
  }
  const dx = pl.x - k.x,
    dz = pl.z - k.z,
    u = dx * k.dx + dz * k.dz,
    w = Math.abs(dz * k.dx - dx * k.dz),
    a = Math.abs(angDiff(k.h, pl.h)),
    erin = Math.abs(u) < 1.6 && w < 0.9 && a < 0.24;
  if (lang('parkT', v < 0.2 && erin, dt, 1.2)) {
    S.parkT = 0;
    S.park++;
    goed('park');
    S.knip = 0;
    S.vakken.shift();
    S.vak = S.vakken[0] || null;
    zetVak(S.vak);
    if (!S.vak) S.klaar = 1;
    return;
  }
  if (lang('scheefT', v < 0.2 && !erin && Math.abs(u) < 4 && w < 2.4, dt, 2.5)) {
    S.scheefT = 0;
    zeg(
      a >= 0.24
        ? taalT('rit.bijnaHijStaat')
        : w >= 0.9
          ? taalT('rit.ietsDichterNaar')
          : u < 0
            ? taalT('rit.nogEenStukje')
            : taalT('rit.eenStukjeTerug'),
      2,
      3
    );
  }
  if (S.s > k.s + 14) zeg(taalT('rit.hetVakLigt', { toets: knopOf('K') }), 2, 2);
}

// ---- de uitslag
function einde() {
  S.fase = 'uit';
  wisBalk();
  zetPijlen(S.R, 0, false, op);
  zetStreep(null);
  zetVak(null);
  const les = S.les,
    ex = les.id === 'examen',
    per = {};
  for (const k of S.fouten) per[FOUT[k].kop] = (per[FOUT[k].kop] || 0) + 1;
  const rijen = Object.entries(KOPPEN)
    .filter(([k]) => per[k] || S.goed[k])
    .map(([k, t]) => ({ naam: t, tijd: per[k] ? taalT('rit.fouten', { n: per[k] }) : taalT('rit.goed') }));
  const oefen = [...new Set([...S.fouten].sort((a, b) => FOUT[b].min - FOUT[a].min).map(k => FOUT[k].tip))].slice(0, 3),
    netjes = Object.keys(S.goed)
      .filter(k => !per[k])
      .map(k => KOPPEN[k].toLowerCase());
  const tekst = [
    netjes.length ? taalT('rit.goedGing', { wat: netjes.join(', ') }) : '',
    oefen.length ? taalT('rit.omTeOefenen', { wat: oefen.join(' ') }) : taalT('rit.geenEnkeleFout'),
  ]
    .filter(Boolean)
    .join(' ');
  const volgende = LESSEN.filter(l => !l.lichten || lights.cl.length),
    na = volgende[volgende.findIndex(l => l.id === les.id) + 1],
    knoppen = [];
  let kop, onder, meta;
  if (ex) {
    const geslaagd = !S.erg && S.punten >= 70;
    meta = { examen: 1, geslaagd, punten: S.punten };
    kop = geslaagd ? taalT('rit.geslaagd') : taalT('rit.nietGeslaagd');
    onder = [taalT('rit.van100', { punten: S.punten }), S.erg ? taalT('rit.gevaarlijk', { n: S.erg }) : '']
      .filter(Boolean)
      .join(', ');
    if (geslaagd) {
      const oud = rijbewijs(),
        pas = {
          stad: stadNaam(),
          dag: new Date().toISOString(),
          datum: new Date().toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' }),
          punten: Math.max(S.punten, oud?.punten || 0),
        };
      bewaar('rijbewijs', pas);
      if (!oud) addMoney(250);
      knoppen.push([
        taalT('rit.rijbewijsBekijken'),
        () => {
          input.enabled = false;
          toonRijbewijs({ ...pas, datum: pasDatum(pas) }, kies);
        },
      ]);
      sfx.win?.();
    } else knoppen.push([taalT('rit.opnieuwExamenDoen'), () => startLes('examen')]);
  } else {
    const n = S.fouten.length,
      ster = !n ? 3 : n <= 2 ? 2 : 1,
      st = sterren();
    if (!st[les.id]) addMoney(25);
    st[les.id] = Math.max(ster, st[les.id] || 0);
    bewaar('rijles', st);
    meta = { les: les.id, ster };
    kop = ['', taalT('rit.lesGehad'), taalT('rit.goedGedaan'), taalT('rit.foutloos')][ster];
    onder = `${les.titel}: ${'\u2605'.repeat(ster)}${'\u2606'.repeat(3 - ster)}`;
    sfx.win?.();
    if (na)
      knoppen.push([
        na.id === 'examen' ? taalT('rit.naarHetExamen') : taalT('rit.volgendeLes', { titel: na.titel }),
        () => startLes(na.id),
      ]);
    knoppen.push([taalT('rit.nogEenKeer'), () => startLes(les.id)]);
  }
  knoppen.push([taalT('rit.alleLessen'), kies]);
  toonUitslag({ kop, baan: onder, rijen, tekst, knoppen, meta });
}

export function standRijles() {
  if (!S.aan) return null;
  if (S.fase !== 'rit')
    return {
      t: taalT('rit.rijles'),
      s: S.fase === 'laden' ? taalT('rit.deRouteWordt') : taalT('rit.kiesEenLes'),
      toets: ['I', taalT('rit.lessen')],
    };
  const ex = S.les.id === 'examen',
    f = S.fouten.length;
  return {
    groot: ex ? S.punten : f,
    eenheid: ex ? taalT('rit.eenheidPunten') : taalT('rit.eenheidFouten', { n: f }),
    t: S.les.titel,
    s: net.names[S.p.e.n] || '',
    balk: { naam: taalT('rit.route'), p: clamp(S.s / S.R.lengte, 0, 1), kl: '#2b7de0' },
    ...(rijbewijs() ? { rij: [[taalT('rit.rijbewijs'), taalT('rit.opZak')]] } : {}),
  };
}
export function keuzesRijles() {
  const pas = rijbewijs();
  return [
    {
      kop: taalT('rit.rijles'),
      opties: [
        { t: taalT('rit.alleLessen'), f: kies },
        ...(S.les ? [{ t: taalT('rit.dezeLesOpnieuw'), f: () => startLes(S.les.id) }] : []),
        { t: taalT('rit.terugOpDe'), f: terug },
        ...(pas
          ? [
              {
                t: taalT('rit.rijbewijsBekijken'),
                f: () => {
                  wisBalk();
                  S.fase = 'kies';
                  input.enabled = false;
                  toonRijbewijs({ ...pas, datum: pasDatum(pas) }, kies);
                },
              },
            ]
          : []),
      ],
    },
    {
      kop: taalT('rit.pijlenOpDe'),
      opties: [
        {
          t: taalT('rit.aan'),
          aan: pijlenAan,
          blijf: 1,
          f: () => {
            pijlenAan = true;
          },
        },
        {
          t: taalT('rit.uit'),
          aan: !pijlenAan,
          blijf: 1,
          f: () => {
            pijlenAan = false;
          },
        },
      ],
    },
  ];
}
export function markersRijles() {
  if (!S.aan || S.fase !== 'rit') return [];
  const p = S.vak || op(S.R, S.R.lengte);
  return [{ x: p.x, z: p.z, r: 6, c: '#2b7de0', s: '#0b2233', tx: S.vak ? 'P' : '' }];
}
