// De stad praat terug: vaste figuren met gesprekken, voorbijgangers die iets zeggen, kleine verzoeken en verrassingen.
// Teksten staan in teksten.js (losse opmerkingen) en gesprekken.js (figuren en gesprekken). Geen nieuwe materialen of lichten:
// figuren zijn gewone mensen van de engine en ballonnen zijn die van say().
import { G, ground, kaartKlas, clamp } from '../../engine/kern/core.js';
import { STAD, sleutel } from '../../engine/kern/stad.js';
import { haak } from '../../engine/kern/haken.js';
import { on } from '../../engine/kern/input.js';
import { ui } from '../../engine/kern/melding.js';
import { S, save, addMoney } from '../../engine/kern/voortgang.js';
import { pl } from '../../engine/speler/player.js';
import { say, bubbles, people, riders } from '../../engine/leven/actors.js';
import { things, seated, stalls } from '../../engine/leven/life.js';
import { shops, inside } from '../../engine/wereld/shops.js';
import { streetAt } from '../../engine/wereld/net.js';
import { sfx } from '../../engine/geluid/audio.js';
import { season } from '../../engine/beeld/sky.js';
import { puff } from '../../engine/effect/fx.js';
import { REGELS } from './teksten.js';
import { GESPREKKEN, OVOORDEEL, BORDJES, FLESSEN } from './gesprekken.js';
import { figuren, bouwFiguren, stapFiguur, tekenFiguren, inUren, bankjes, haltes, waterkant, lot } from './figuren.js';
import {
  bouwVerzoek,
  stapVerzoek,
  verzoek,
  verzoekTeken,
  groetVoor,
  groetKlaar,
  voorbijganger,
  taakRegel,
  stopVerzoek,
} from './verzoek.js';

const $ = i => document.getElementById(i),
  pick = a => a[(Math.random() * a.length) | 0];
const SLEUTEL = sleutel('praat');
export const mem = Object.assign(
  { keer: {}, gehad: {}, vlag: {}, bordjes: [], opgelost: 0 },
  (() => {
    try {
      return JSON.parse(localStorage.getItem(SLEUTEL)) || {};
    } catch {
      return {};
    }
  })()
);
export const bewaar = () => {
  try {
    localStorage.setItem(SLEUTEL, JSON.stringify(mem));
  } catch {}
};
/** wie er nu iets kan zeggen: alleen als je rondloopt in de stad */
export const actief = () => (!G.gameMode || G.gameMode === 'vrij' || G.gameMode === 'gta') && !G.geenBurgers;

// ---- een zacht tikje bij elke ballon
let ac = null;
export function tik(v = 1) {
  if ((G.set?.vol ?? 1) < 0.02) return;
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const n = ac.currentTime;
    for (const [f, dl] of [
      [540, 0],
      [720, 0.055],
    ]) {
      const o = ac.createOscillator(),
        g = ac.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f * (0.95 + Math.random() * 0.1), n + dl);
      g.gain.setValueAtTime(0, n + dl);
      g.gain.linearRampToValueAtTime(0.035 * v * (G.set?.vol ?? 1), n + dl + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, n + dl + 0.09);
      o.connect(g).connect(ac.destination);
      o.start(n + dl);
      o.stop(n + dl + 0.11);
    }
  } catch {}
}

// ---- invullen
const straat = (x = pl.x, z = pl.z) => streetAt(x, z) || '';
export const vul = (t, extra = {}) =>
  t.replace(
    /\{(\w+)\}/g,
    (m, k) =>
      extra[k] ??
      (k === 'stad'
        ? STAD.naam
        : k === 'straat'
          ? straat() || 'deze straat'
          : k === 'ovoordeel'
            ? OVOORDEEL(mem.ov?.c ?? 0.8)
            : k === 'hint'
              ? G.aanwijzing?.() || 'Kijk eens omhoog'
              : m)
  );

// ---- het gespreksvenster: de ballon staat boven wie praat, de antwoorden onderin
let paneel = null,
  gesprek = null;
function maakPaneel() {
  const c = document.createElement('link');
  c.rel = 'stylesheet';
  c.href = new URL('./praat.css', import.meta.url).href;
  document.head.append(c);
  paneel = document.createElement('div');
  paneel.id = 'praat';
  paneel.hidden = true;
  paneel.innerHTML = '<small></small><p hidden></p><div></div>';
  ($('hud') || document.body).append(paneel);
}
/** begin een gesprek: wie = { h, naam }, g = { k: { a: […] } }, m = geheugen voor deze figuur */
export function praat(wie, g, m, na) {
  sluit(true);
  gesprek = { wie, g, m, na, knoop: 'a', tekst: '', t: 0 };
  toon();
}
function toon() {
  const q = gesprek,
    kn = q.g.k[q.knoop];
  if (!kn) return sluit();
  const [t, ...keuzes] = kn;
  q.tekst = vul(t, { naam: q.wie.naam, ...q.g.vul });
  q.wie.h.said = G.time + 30;
  say(q.wie.h, q.tekst, 90);
  tik();
  const L = keuzes.length ? keuzes : [['Tot ziens', null]];
  q.keuzes = L;
  paneel.children[0].textContent = q.wie.naam;
  paneel.children[2].replaceChildren(
    ...L.map((k, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      const n = document.createElement('kbd');
      n.textContent = i + 1;
      b.append(n, vul(k[0]));
      b.onclick = e => {
        e.preventDefault();
        e.stopPropagation();
        kies(i);
      };
      return b;
    })
  );
  paneel.children[1].textContent = '';
  paneel.children[1].hidden = true;
  q.t = 0.3;
  paneel.hidden = false;
  document.body.classList.add('praat');
}
export function kies(i) {
  const q = gesprek;
  if (!q || !q.keuzes[i]) return;
  const [, naar, effect] = q.keuzes[i];
  effect?.(q.m);
  if (gesprek !== q) return; // het effect begon iets anders
  if (naar) {
    q.knoop = naar;
    toon();
  } else sluit();
}
export function sluit(stil) {
  const q = gesprek;
  if (!q) return;
  gesprek = null;
  paneel.hidden = true;
  document.body.classList.remove('praat');
  const b = bubbles.find(o => o.h === q.wie.h);
  if (b) b.s = stil ? 0 : 1.2;
  q.wie.h.said = G.time;
  q.na?.();
}
export const bezig = () => !!gesprek;
export const metWie = () => gesprek?.wie;
/** zolang er antwoorden te kiezen zijn, hoort er geen knop 'Verder' onder */
export const kiezend = wie => gesprek?.wie === wie && gesprek.keuzes.length > 1;

/** het geheugen van een figuur, zoals de gesprekken het gebruiken */
function geheugen(id) {
  return {
    get keer() {
      return mem.keer[id] || 0;
    },
    zet: (n, v) => {
      mem.vlag[n] = v;
      bewaar();
    },
    weet: n => (n === 'ov' ? !!mem.ov && Date.now() - mem.ov.t < 3e6 : !!mem.vlag[n]),
    geef: e => {
      addMoney(e);
      sfx.ok();
      ui.toast(`+€ ${e}`, 'praatgeld' + e);
    },
    betaal: e => {
      if (S.euro < e) {
        ui.toast('Je hebt geen geld bij je. Het wordt opgeschreven, zonder rente', 'praatpof');
        return false;
      }
      addMoney(-e);
      return true;
    },
    extra: wat => {
      if (wat !== 'vaart') return;
      pl.boost = Math.max(pl.boost || 0, 60);
      ui.toast('Je benen hebben er zin in. Een minuut extra snel rennen', 'praatvaart');
    },
    verzoek: s =>
      verzoek(
        s,
        figuren.find(f => f.id === id)
      ),
  };
}
/** het eerste gesprek dat je nog niet had; heb je alles gehad, dan om de beurt */
export function volgend(id) {
  const L = GESPREKKEN[id] || [],
    m = geheugen(id),
    gehad = mem.gehad[id] || [],
    kan = L.filter(g => !g.als || g.als(m));
  return kan.find(g => !gehad.includes(g.id)) || kan[m.keer % Math.max(1, kan.length)] || L[0];
}
export function spreekAan(f) {
  if (gesprek && gesprek.wie === f.wie) return gesprek.keuzes.length === 1 ? kies(0) : null;
  if (f.def.vogel) sfx.kwak?.();
  const groet = groetVoor(f);
  if (groet) return praat(f.wie, groet, geheugen(f.id), groetKlaar);
  const g = volgend(f.id);
  if (!g) return;
  praat(f.wie, g, geheugen(f.id), () => {
    if (f.id === 'postbode') f.verzet = G.time + 6;
  });
  mem.keer[f.id] = (mem.keer[f.id] || 0) + 1;
  (mem.gehad[f.id] ||= []).includes(g.id) || mem.gehad[f.id].push(g.id);
  bewaar();
  if (!mem.vlag['ontmoet' + f.id]) {
    mem.vlag['ontmoet' + f.id] = 1;
    S.figuren = (S.figuren || 0) + 1;
    save();
    bewaar();
  }
}

// ---- omstanders: wat er aan de hand is bepaalt waar ze het over hebben
const recent = [],
  OVERAL = ['stad', 'straat'];
export function regel(cat, extra) {
  const L = (REGELS[cat] || []).filter(t => !t.includes('{straat}') || straat());
  if (!L.length) return null;
  const vers = L.filter(t => !recent.includes(t)),
    t = pick(vers.length ? vers : L);
  recent.push(t);
  if (recent.length > 90) recent.shift();
  return vul(t, extra);
}
const uur = () => G.hour % 24;
export const dagdeel = () =>
  uur() < 6 || uur() >= 23 ? 'nacht' : uur() < 11 ? 'ochtend' : uur() < 18 ? 'middag' : 'avond';
/** plek van nu, voor de speler: water, markt, halte, winkel van een soort, park, bank */
const SOORTEN = new Set([
  'bakker',
  'super',
  'drogist',
  'eten',
  'cafe',
  'kapper',
  'boeken',
  'bloemen',
  'kleding',
  'sport',
  'elektro',
  'optiek',
  'balie',
  'gym',
  'wonen',
]);
let halteL = null,
  bankL = null;
export function plek(x = pl.x, z = pl.z) {
  for (const [dx, dz] of [
    [0, 0],
    [7, 0],
    [-7, 0],
    [0, 7],
    [0, -7],
  ])
    if (kaartKlas(x + dx, z + dz) === 17) return 'water';
  if (stalls.some(s => !s.weg && Math.hypot(s.x - x, s.z - z) < 12)) return 'markt';
  if (halteL?.some(q => Math.hypot(q.x - x, q.z - z) < 7)) return 'halte';
  let w = null,
    wd = 9;
  for (const s of shops) {
    const d = Math.hypot(s.x - x, s.z - z);
    if (d < wd) {
      wd = d;
      w = s;
    }
  }
  if (w) return SOORTEN.has(w.kind) ? w.kind : 'winkel';
  if (bankL?.some(q => Math.hypot(q.x - x, q.z - z) < 3.5)) return 'bank';
  if (
    [
      [0, 0],
      [9, 0],
      [-9, 0],
      [0, 9],
      [0, -9],
    ].every(([a, b]) => kaartKlas(x + a, z + b) === 10)
  )
    return 'park';
  return null;
}
/** [situatie, gewicht]: de plek telt het zwaarst, dan het weer, dan het uur */
export function situaties() {
  const L = [
      [dagdeel(), 2],
      ['stad', 1.2],
      ['straat', 1.2],
    ],
    p = plek();
  if (p) L.push([p, 6]);
  if (G.snow > 0.3) L.push(['sneeuw', 5]);
  else if (G.rain > 0.35) {
    L.push(['regen', 4]);
    if (pl.mode === 'walk' || pl.mode === 'bike') L.push(['nat', 2]);
  } else if (dagdeel() !== 'nacht') L.push([G.wi > 0.5 || G.wt > 0.5 ? 'wolken' : 'zon', 1.5]);
  L.push([season.name, 1]);
  if (mem.opgelost > 0) L.push(['gedankt', 1]);
  if (mem.gedaan && Date.now() - mem.gedaan < 24e4) L.push(['gedaan', 3]);
  if (mem.ov && Date.now() - mem.ov.t < 6e5) L.push(['naov', 2.5]);
  return L;
}
function gewogen(L) {
  let t = L.reduce((a, q) => a + q[1], 0),
    r = Math.random() * t;
  for (const [c, g] of L) if ((r -= g) < 0) return c;
  return L[0][0];
}

/** wie in de buurt iets kan zeggen, het liefst in beeld */
export function omstander(r = 12, ver = false) {
  let b = null,
    bd = 1e9;
  const cam = G.eye,
    dir = G.camDir;
  const kijk_ = h => {
    const d = Math.hypot(h.x - pl.x, h.z - pl.z);
    if (
      d > r ||
      d < 1 ||
      (!ver && Math.abs(h.y - pl.y) > 3) ||
      h.paniek > 0 ||
      h.off ||
      h.weg ||
      (h.said && G.time - h.said < 25)
    )
      return;
    let s = d;
    if (dir) {
      const dx = h.x - cam.x,
        dz = h.z - cam.z,
        l = Math.hypot(dx, dz) || 1;
      if ((dx * dir.x + dz * dir.z) / l < 0.45) s += 30;
    }
    if (s < bd) {
      bd = s;
      b = h;
    }
  };
  people.forEach(kijk_);
  riders.forEach(kijk_);
  seated.forEach(kijk_);
  return b;
}
let volgendeZin = 8,
  rust = 0;
/** iemand in de buurt zegt een regel van deze soort; geeft true als het lukte */
export function zeg(cat, { r = 12, ver = false, extra } = {}) {
  if (bezig() || G.time < rust || inside.on || bubbles.length) return false; // nooit door een ander heen
  const h = omstander(r, ver),
    t = h && regel(cat, extra);
  if (!t) return false;
  h.said = G.time;
  say(h, t, 2.6 + t.length * 0.055);
  tik(0.6);
  rust = G.time + 5;
  volgendeZin = G.time + 9 + Math.random() * 7;
  return true;
}
let stil = 0,
  sprong = 0,
  vorigeY = 0,
  vorigePlek = null;
const WACHT = {},
  mag = (n, s) => {
    if (G.time < (WACHT[n] || 0)) return false;
    WACHT[n] = G.time + s;
    return true;
  };
function stapOmstanders(dt) {
  const v = Math.abs(pl.v || 0),
    sp = Math.max(v, Math.hypot(pl.vx || 0, pl.vz || 0)),
    te = pl.mode === 'walk';
  stil = te && sp < 0.15 ? stil + dt : 0;
  if (pl.mode === 'bike' && sp > 6.5 && mag('fiets', 25)) zeg('fietshard', { r: 20 }) || (WACHT.fiets = G.time + 3);
  else if (pl.mode === 'car' && sp > 15 && mag('auto', 25)) zeg('autohard', { r: 30 }) || (WACHT.auto = G.time + 3);
  else if (te && sp > 4.2 && mag('ren', 40)) zeg('rennen') || (WACHT.ren = G.time + 4);
  else if (stil > 8 && mag('stil', 45)) zeg('stilstaan') || (WACHT.stil = G.time + 3);
  else if (pl.mode === 'plane' && pl.y - ground(pl.x, pl.z).h < 70 && mag('vlieg', 18))
    zeg('laagvlieg', { r: 90, ver: true }) || (WACHT.vlieg = G.time + 2);
  else if (pl.mode === 'drone' && mag('drone', 35)) zeg('drone', { r: 25, ver: true }) || (WACHT.drone = G.time + 3);
  else if (pl.mode === 'boat' && mag('boot', 40)) zeg('boot', { r: 30, ver: true }) || (WACHT.boot = G.time + 3);
  else if (pl.mode === 'car' && sp < 0.3 && (sprong += dt) > 12 && mag('autostil', 80)) {
    sprong = 0;
    zeg('autostil');
  }
  if (te && pl.y - vorigeY > 0.08 && pl.air > 0 && mag('spring', 50)) zeg('springen');
  vorigeY = pl.y;
  if (G.time > volgendeZin) {
    volgendeZin = G.time + 4;
    if (te || pl.mode === 'bike' || (pl.mode === 'car' && sp < 1)) {
      const p = plek();
      zeg(p && p !== vorigePlek ? p : gewogen(situaties()));
      vorigePlek = p;
    }
  }
}

// ---- verrassingen: wie goed kijkt, vindt ze
const vinden = [];
function bouwVondsten() {
  const B = bankjes()
      .slice(7)
      .filter(b => b.d > 25 && b.d < 900) /* de eerste bankjes zijn van de vaste figuren */,
    kies6 = [];
  for (let i = 0; i < B.length && kies6.length < BORDJES.length; i++)
    if (lot(i, 9) < 0.25 && kies6.every(q => Math.hypot(q.x - B[i].x, q.z - B[i].z) > 60)) kies6.push(B[i]);
  kies6.forEach((b, i) =>
    vinden.push({ soort: 'bordje', i, x: b.x, y: b.y, z: b.z, txt: 'Bordje lezen', tekst: BORDJES[i] })
  );
  for (let i = 0; i < FLESSEN.length; i++) {
    const w = waterkant(4 + i * 9);
    if (w && vinden.every(v => Math.hypot(v.x - w.x, v.z - w.z) > 40))
      vinden.push({ soort: 'fles', i, x: w.x, z: w.z, y: null, txt: 'Flessenpost openen', tekst: FLESSEN[i] });
  }
  for (const v of vinden)
    things.push({
      x: v.x,
      z: v.z,
      r: v.soort === 'bordje' ? 1.5 : 2.2,
      txt: () => v.txt,
      on: () => actief() && !(v.soort === 'fles' && mem.vlag['fles' + v.i]) && !bezig(),
      go() {
        ui.toast(v.tekst, 'vondst');
        tik();
        const k = v.soort + v.i;
        if (!mem.vlag[k]) {
          mem.vlag[k] = 1;
          bewaar();
          if (v.soort === 'fles') {
            addMoney(3);
            sfx.ok();
          } else {
            const n = vinden.filter(q => q.soort === 'bordje' && mem.vlag['bordje' + q.i]).length;
            if (n === kies6.length && n > 2) {
              addMoney(15);
              sfx.win();
              setTimeout(() => ui.toast('Alle naambordjes gelezen. +€ 15'), 4200);
            }
          }
        }
      },
    });
}
// dezelfde bank voor de derde keer
const langs = new Map();
let bankT = 0;
function stapBank(dt) {
  if ((bankT -= dt) > 0 || pl.mode !== 'walk' || !bankL) return;
  bankT = 0.5;
  for (const b of bankL)
    if (Math.abs(b.x - pl.x) < 3.2 && Math.abs(b.z - pl.z) < 3.2) {
      const q = langs.get(b.i) || { n: 0, t: -99, weg: true };
      if (q.weg && G.time - q.t > 15) {
        q.n++;
        q.t = G.time;
        if (q.n === 3 && mag('derde', 60)) setTimeout(() => zeg('derdekeer', { r: 16 }), 300);
      }
      q.weg = false;
      langs.set(b.i, q);
    }
  for (const [i, q] of langs)
    if (!q.weg) {
      const b = bankL.find(o => o.i === i);
      if (b && Math.hypot(b.x - pl.x, b.z - pl.z) > 9) q.weg = true;
    }
}
// een duif die meeloopt
export const duif = { aan: false, x: 0, y: 0, z: 0, h: 0, t: 0, vlieg: 0, L: [] };
let gelopen = 0,
  lx = 0,
  lz = 0,
  duifNa = 220;
export function stuurDuif() {
  duif.aan = true;
  duif.t = 50;
  duif.vlieg = 0;
  duif.x = pl.x - Math.cos(pl.h || 0) * 3;
  duif.z = pl.z + Math.sin(pl.h || 0) * 3;
  duif.y = ground(duif.x, duif.z, pl.y + 0.5).h;
  duif.said = 0;
}
function stapDuif(dt) {
  const d = Math.hypot(pl.x - lx, pl.z - lz);
  if (d < 5) gelopen += pl.mode === 'walk' ? d : 0;
  lx = pl.x;
  lz = pl.z;
  if (!duif.aan) {
    if (gelopen > duifNa && actief() && !inside.on && pl.mode === 'walk' && G.night < 0.5) {
      gelopen = 0;
      duifNa = 500 + Math.random() * 600;
      stuurDuif();
    }
    return;
  }
  duif.t -= dt;
  const dx = pl.x - duif.x,
    dz = pl.z - duif.z,
    a = Math.hypot(dx, dz);
  if (duif.t < 0 || a > 25 || pl.mode !== 'walk' || inside.on) {
    duif.vlieg += dt;
    duif.y += dt * 4;
    duif.x += Math.cos(duif.h) * dt * 4;
    duif.z -= Math.sin(duif.h) * dt * 4;
    if (duif.vlieg > 3) duif.aan = false;
    return;
  }
  if (a > 1.7) {
    duif.h = Math.atan2(-dz, dx);
    const v = Math.min(a - 1.5, clamp(a, 1, 5) * dt);
    duif.x += (dx / a) * v;
    duif.z += (dz / a) * v;
    duif.y = ground(duif.x, duif.z, duif.y + 0.5).h;
  }
  if (duif.t < 40 && !duif.said) {
    duif.said = 1;
    zeg('duifvolgt');
    setTimeout(() => duif.aan && say(duif, 'Roekoe.', 2.5), 2600);
  }
}

// ---- wat de speler net deed
addEventListener('ng-gedaan', e => {
  if (e.detail?.soort === 'praatje') return;
  mem.gedaan = Date.now();
  bewaar();
  if (actief()) setTimeout(() => zeg('gedaan', { r: 18 }), 2500);
});

// ---- opbouw en lus
export function bouwPraat() {
  maakPaneel();
  bouwFiguren();
  halteL = haltes();
  bankL = bankjes();
  bouwVondsten();
  bouwVerzoek();
  for (const f of figuren.filter(q => !q.los)) {
    f.wie = { h: f.h, naam: f.def.naam[0].toUpperCase() + f.def.naam.slice(1) };
    things.push({
      get x() {
        return f.h.x;
      },
      get z() {
        return f.h.z;
      },
      r: f.def.vogel ? 2.4 : 2.2,
      on: () => actief() && !f.weg && f.gezet && !kiezend(f.wie) && Math.abs(f.h.y - pl.y) < 1.8,
      txt: () => (metWie() === f.wie ? 'Verder' : `Praat met ${f.def.naam}`),
      go: () => spreekAan(f),
    });
  }
  on('KeyH', () => {
    if (actief() && (pl.mode === 'bike' || pl.mode === 'car') && mag('claxon', 20))
      setTimeout(() => zeg('claxon', { r: 22 }), 500);
  });
  // tijdens een gesprek zijn 1, 2 en 3 de antwoorden en doen ze verder niets
  addEventListener(
    'keydown',
    e => {
      if (!gesprek || e.repeat) return;
      const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
      if (i < 0 || !gesprek.keuzes[i]) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      kies(i);
    },
    true
  );
  haak('teken', ({ bird }) => {
    if (!actief()) return;
    tekenFiguren(bird);
    if (duif.aan)
      bird('duif', duif.x, duif.y, duif.z, duif.h, duif.vlieg ? G.time * 14 : G.time * 5, duif.vlieg ? 1 : 0.9);
    verzoekTeken(bird);
  });
}
let fonk = 0;
export function stapPraat(dt) {
  if (!paneel) return;
  if (G.gameMode === 'ov' && (!mem.ov || Date.now() - mem.ov.t > 5000))
    ((mem.ov = { c: pl.tram?.comfort ?? 0.8, t: Date.now() }), bewaar());
  const aan = actief();
  for (const f of figuren) {
    if (f.los) {
      if (!aan) f.weg = true;
      continue;
    }
    stapFiguur(f, dt, aan && inUren(f.def, uur()));
    if (f.weg || !f.gezet) continue;
    const d = Math.hypot(f.h.x - pl.x, f.h.z - pl.z);
    if (f.verzet && G.time > f.verzet && d > 30) {
      f.verzet = 0;
      f.q = null;
      f.gezet = false;
      const q = voorbijganger.zoek(60, 160);
      if (q) {
        f.q = q;
        Object.assign(f.h, { x: q.x, z: q.z, y: ground(q.x, q.z).h, h: q.h });
      }
    }
    if (!f.groet && d < 11 && d > 3.5 && pl.mode === 'walk' && !bezig() && bubbles.length < 2) {
      f.groet = true;
      say(f.h, f.def.zwaai, 3.4);
      tik(0.7);
    }
  }
  if (gesprek) for (const o of bubbles) if (o.h !== gesprek.wie.h && o.h !== pl) o.s = Math.min(o.s, 0); // tijdens een gesprek praat er niemand doorheen
  if (gesprek) {
    const h = gesprek.wie.h,
      b = bubbles.find(o => o.h === h),
      p = paneel.children[1];
    if (!aan || Math.hypot(h.x - pl.x, h.z - pl.z) > 6) sluit();
    else {
      if (!b) say(h, gesprek.tekst, 90);
      /* valt de ballon buiten beeld, dan staat de zin ook onderin */ if ((gesprek.t -= dt) < 0) {
        gesprek.t = 0.25;
        const uit = [...($('bubbles')?.children || [])].find(e => e.textContent === gesprek.tekst);
        p.textContent = gesprek.tekst;
        p.hidden = !!uit && !uit.hidden;
      }
    }
  }
  if (!aan) {
    duif.aan = false;
    stopVerzoek();
    taakRegel('');
    return;
  }
  stapVerzoek(dt);
  stapOmstanders(dt);
  stapBank(dt);
  stapDuif(dt);
  // een zwakke schittering bij flessenpost die je nog niet vond
  if ((fonk -= dt) < 0) {
    fonk = 1.4;
    for (const v of vinden)
      if (v.soort === 'fles' && !mem.vlag['fles' + v.i] && Math.hypot(v.x - pl.x, v.z - pl.z) < 35)
        puff(2, v.x, ground(v.x, v.z).h + 0.15, v.z, 0, 0.25, 0, 0.7, 0.14, [2.2, 3, 3.4], 0.8);
  }
}
