// Kijken wat de speler doet, zonder dat de spellen er iets voor hoeven te doen: een paar keer per seconde de stand van de speler,
// de spellen en de voortgang vergelijken met de vorige keer. Het einde van een beurt komt via de haken 'uitslag' en 'uitslagOv'.
import { STAD_ID, eigenSleutel, sleutel } from '../../engine/kern/stad.js';
import { haak } from '../../engine/kern/haken.js';
import { G, ground } from '../../engine/kern/core.js';
import { on } from '../../engine/kern/input.js';
import { pl } from '../../engine/speler/player.js';
import { inside } from '../../engine/wereld/binnen.js';
import { S as sv } from '../../engine/kern/voortgang.js';
import { ui } from '../../engine/kern/melding.js';
import { W, season } from '../../engine/beeld/sky.js';
import { birds, geese } from '../../engine/leven/life.js';
import { sloopStats } from '../../engine/effect/sloop.js';
import { brandState, ambuState, dienstState, planeState, kartState, zombieState } from '../modes.js';
import { droneState } from '../drone/drone.js';
import { gta } from '../gta/spel.js';
import { BANEN } from '../kart/kartbaan.js';
import { lessenKeuze } from '../rijles/rijles.js';
import { game, PLACES } from '../game.js';
import { S, stad, bewaar } from './opslag.js';
import { groei, tel, zet, geefXP, gespeeld, dag, niveau, stil_ } from './groei.js';
import { beloonStap } from './beloon.js';
import { uitslagBlok, nieuweDag, ingehaald } from './meld.js';

const vorige = new Map();
/** hoeveel is deze teller gestegen sinds de vorige keer (de eerste keer en na een nieuwe ronde: niets) */
function meer(k, v = 0) {
  const o = vorige.get(k);
  vorige.set(k, v);
  return o !== undefined && v > o ? v - o : 0;
}

const NG = STAD_ID === 'nieuwegein',
  FORTEN = ['fort', 'batterijen', 'plofsluis'],
  SLUIZEN = ['sluis', 'beatrix', 'oudesluis', 'koninginnensluis', 'plofsluis'];
/** de extra's van Nieuwegein: welke bijzondere plekken je al hebt gezien */
function ngPlek(id) {
  if (!NG) return;
  const L = (S.ng ||= []);
  if (!L.includes(id) && (id === 'molen' || FORTEN.includes(id) || SLUIZEN.includes(id))) L.push(id);
  zet('ng_molen', +L.includes('molen'));
  zet('ng_forten', FORTEN.filter(q => L.includes(q)).length);
  zet('ng_sluizen', SLUIZEN.filter(q => L.includes(q)).length);
  if (PLACES.length && PLACES.every(p => sv.found.includes(p[0]))) zet('ng_alles', 1);
}

// ---- wat er al was voor het logboek bestond: eerlijk meetellen, zonder de oude voortgang aan te raken
const heeftSleutel = begin => {
  try {
    return Object.keys(localStorage).some(k => k.startsWith(begin));
  } catch {
    return false;
  }
};
function haalIn() {
  const s = stad();
  if (s.ingehaald) return;
  s.ingehaald = 1;
  stil_(true);
  const sr = Object.keys(sv.sr || {}).length,
    spt = sv.speurtocht || {},
    rondes = Math.max(0, (spt.ronde || 1) - 1);
  tel('plek', sv.found.length);
  tel('kunst', sv.art.length);
  tel('geheim', sv.eggs.length);
  tel('pakket', sv.jobs);
  tel('taxi', sv.taxi || 0);
  tel('missie', sv.missies || 0);
  tel('opdracht', sv.jobs + (sv.taxi || 0) + (sv.missies || 0));
  tel('fiets_m', sv.fiets * 1000);
  tel('auto_m', sv.km * 1000);
  tel('ster', rondes * 10 + (spt.gepakt?.length || 0));
  tel('sterronde', rondes);
  tel('race_klaar', sr);
  tel('halte', sv.haltes || 0);
  let ov = 0;
  try {
    ov = Object.keys(JSON.parse(localStorage.getItem(eigenSleutel('ng-diensten', 'diensten')) || '{}')).length;
  } catch {}
  tel('ov_rit', ov);
  const gedaan = {
    vrij: sv.found.length || sv.jobs,
    race: sr,
    ov,
    kart: heeftSleutel(eigenSleutel('ng-kart-', 'kart-') + 'rec-'),
    politie: heeftSleutel(sleutel('politie-')),
    brandweer: heeftSleutel(sleutel('brandweer-')),
    sloop: heeftSleutel(sleutel('sloop-')),
    vleugelpak: heeftSleutel(sleutel('vleugelpak')),
    vliegen: heeftSleutel(eigenSleutel('ng-vlucht-', 'vlucht-')),
    drone: heeftSleutel(eigenSleutel('ng-fotos', 'fotos')),
  };
  for (const [id, ja] of Object.entries(gedaan)) if (ja) gespeeld(id);
  if (NG) for (const id of sv.found) ngPlek(id);
  stil_(false);
  const b = groei.beurt;
  groei.beurt = { xp: 0, prest: [], dag: [], niveau: 0 };
  bewaar(true);
  if (b.xp) ingehaald(niveau().n, b.prest.length);
}

// ---- rijles en rijbewijs
/** wat al in de rijles bewaard is: welke lessen af zijn en of het rijbewijs binnen is */
function lesStand() {
  let p = null;
  try {
    p = localStorage.getItem(sleutel('rijbewijs'));
  } catch {}
  const L = lessenKeuze().filter(q => q.w !== 'examen'),
    st = (() => {
      try {
        return JSON.parse(localStorage.getItem(sleutel('rijles'))) || {};
      } catch {
        return {};
      }
    })();
  if (p) zet('rijbewijs', 1);
  if (L.length && L.every(q => st[q.w])) zet('lessen_alle', 1);
}
function rijles(kop, baan) {
  if (['Les gehad', 'Goed gedaan', 'Foutloos'].includes(kop)) {
    tel('les_klaar');
    if (kop === 'Foutloos') {
      tel('les_foutloos');
      if (baan.startsWith('Parkeren')) tel('park_foutloos');
    }
  } else if (kop === 'Geslaagd' && baan.startsWith('100 ')) tel('examen_top');
  lesStand();
}

// ---- einde van een beurt
const getal = t => +String(t ?? '').replace(/\D/g, '') || 0;
/** info en paneel van uitslag.js; maakt de tellingen op en zet onder de uitslag wat het opleverde */
function uitslag(info, paneel, knoppen) {
  const { kop = '', baan = '', rijen = [], tekst = '', meta } = info,
    m = G.gameMode;
  if (kop === 'Controle' || kop === 'Alles wissen?') return; // een vraag, geen einde
  stap();
  if (m === 'race' && !info.kop) {
    const p = rijen.findIndex(r => r.ik) + 1;
    tel('race_klaar');
    if (p === 1) tel('race_win');
    if (p && p <= 3) tel('race_podium');
    if (/sneller dan eerst/.test(tekst)) tel('race_record');
  } else if (m === 'split') tel('split_klaar');
  else if (m === 'rijles') rijles(kop, baan);
  else if (m === 'buiten' && meta) {
    tel('buiten_potje');
    if (meta.gewonnen) {
      tel('buiten_win');
      tel('buiten_win_' + (meta.spel === 'verstop' || meta.spel === 'vlag' ? meta.spel : 'tik'));
    }
    if (meta.middag) tel('buiten_middag');
  } else if (m === 'politie') tel('pol_dienst');
  else if (m === 'brandweer') {
    tel('brand_dienst');
    const q = baan.match(/(\d+) van de (\d+)/);
    if (q && q[1] === q[2]) tel('brand_perfect');
  } else if (m === 'ambulance') {
    tel('ambu_dienst');
    if (kop === 'Topdienst') tel('ambu_top');
  } else if (m === 'vliegen') {
    if (baan.startsWith('Landing')) {
      tel('landing');
      if (+(baan.match(/(\d+) van 100/)?.[1] || 0) >= 85) tel('landing_top');
    } else if (baan.includes('ringen')) tel('ring_ronde');
  } else if (m === 'drone') {
    if (baan.includes('poortjes')) tel('drone_race');
  } else if (m === 'vleugelpak') {
    tel('sprong');
    if (getal(rijen.find(r => r.naam === 'Landing')?.tijd) === 1000) tel('sprong_midden');
    geefXP(Math.min(40, Math.floor(getal(rijen.find(r => r.naam === 'Totaal')?.tijd) / 100)));
  } else if (m === 'sloop') {
    tel('sloop_ronde');
    const p = getal(rijen[0]?.tijd);
    zet('sloop_punten', p);
    geefXP(Math.min(60, Math.floor(p / 200)));
  } else if (m === 'vrij' && /sterren$/.test(kop)) tel('sterronde');
  gespeeld(m);
  uitslagBlok(paneel, knoppen);
}
function uitslagOv(u, paneel) {
  stap();
  tel('ov_rit');
  tel('halte', u.haltes[0]);
  geefXP(Math.floor(u.score / 2));
  if (u.optijd[1] >= 3 && u.optijd[0] === u.optijd[1]) tel('ov_optijd');
  if (u.zacht >= 90 && u.haltes[0] >= 3) zet('ov_zacht', 1);
  gespeeld('ov');
  uitslagBlok(paneel, paneel.lastElementChild);
}
function kart() {
  const fase = kartState.active ? kartState.fase : '',
    was = vorige.get('kartfase');
  vorige.set('kartfase', fase);
  if (fase !== 'klaar' || was === 'klaar' || was === undefined) return;
  const ik = kartState.karts[0],
    B = kartState.beker;
  tel('kart_klaar');
  if (ik.plaats === 1) tel('kart_win');
  if (ik.plaats <= 3) tel('kart_podium');
  if (B && B.race >= BANEN.length && B.volgorde && Math.max(...Object.values(B.punten)) === B.punten[ik.nr])
    tel('kart_beker');
  gespeeld('kart');
  const p = document.querySelector('#kart-kies.uitslag');
  if (p) uitslagBlok(p, p.querySelector('.knop'));
}

// ---- elk moment
let modus = null,
  inModus = 0,
  was = null,
  reeks = 0,
  traag = 0,
  stilT = 0,
  nat = 0,
  job = null,
  ngTijd = -1e9,
  foto = null,
  klus = null,
  groetT = 0,
  omgeving = 0;
const gezien = new Set();
let laatst = performance.now();
export function stap() {
  const nu = performance.now(),
    dt = Math.min(1, (nu - laatst) / 1000);
  laatst = nu;
  const m = G.gameMode;
  if (!m || !G.speelt?.()) return;
  if (m !== modus) {
    if (modus !== null && groei.beurt.xp) groei.beurt = { xp: 0, prest: [], dag: [], niveau: 0 };
    modus = m;
    inModus = 0;
    was = null;
    reeks = 0;
  }
  // het spel zelf en de voortgang: alleen wat erbij kwam
  tel('plek', meer('found', sv.found.length));
  tel('kunst', meer('art', sv.art.length));
  tel('geheim', meer('eggs', sv.eggs.length));
  tel('ster', meer('ster', sv.speurtocht?.gepakt?.length || 0));
  const taxi = meer('taxi', sv.taxi || 0);
  tel('taxi', taxi);
  tel('opdracht', taxi);
  const mis = meer('missies', sv.missies || 0);
  if (mis && nu - ngTijd > 2000) {
    tel('missie', mis);
    tel('opdracht', mis);
  }
  const k = JSON.stringify(sv.klus);
  if (klus !== null && k !== klus) {
    tel('klus');
    tel('opdracht');
  }
  klus = k;
  tel('brand_melding', meer('brand', brandState.gered));
  tel('ambu_patient', meer('ambu', ambuState.saved));
  tel('pol_zaak', meer('pol', dienstState.arrests));
  tel('ring', meer('ring', planeState.ringsHit));
  tel('gta_klus', meer('gta', gta.gedaan));
  tel('omver', meer('omver', sloopStats.totaal));
  const f = droneState.album.at(-1) || 0;
  if (foto !== null && f && f !== foto) tel('foto_gemaakt');
  foto = f;
  if (zombieState.active) zet('zombie_golf', zombieState.wave - 1);
  kart();
  const j = game.job;
  if (job && job !== j && job.L && job.i >= job.L.length) {
    if (job.k === 'pak') {
      tel('pakket');
      tel('opdracht');
    } else if (job.k === 'fiets') {
      tel('fietsrit');
      tel('opdracht');
    }
  }
  job = j;
  if (ui.open || document.hidden) {
    was = null;
    return;
  }
  if ((inModus += dt) > 25 && inModus - dt <= 25) gespeeld(m);
  beweeg(dt, m);
  if ((omgeving -= dt) < 0) {
    omgeving = 0.7;
    rondkijken(m);
  }
  beloonStap();
  const D = dag();
  if (m === 'vrij' && inModus > 12 && D.stand.gemeld !== D.stand.d) {
    D.stand.gemeld = D.stand.d;
    bewaar();
    nieuweDag(D);
  }
}
/** afstanden en wat je onderweg meemaakt */
function beweeg(dt, m) {
  const p = was;
  was = { x: pl.x, z: pl.z, mode: pl.mode };
  if (!p || p.mode !== pl.mode || m === 'kart' || pl.mode === 'drone' || pl.mode === 'tram' || !dt) return;
  let d = Math.hypot(pl.x - p.x, pl.z - p.z);
  if (d > 130 * dt + 6) d = 0; // gesprongen, niet gegaan
  const v = d / dt,
    voet = pl.mode === 'walk' && m !== 'vleugelpak',
    regen = W.name === 'regen';
  if (voet && pl.swim) {
    tel('zwem_m', d);
    nat = regen && !season.wit ? nat + dt : 0;
    zet('regen_zwem', Math.floor(nat));
  } else if (voet) {
    nat = 0;
    tel('loop_m', d);
    if (d) {
      if (G.hour < 5) tel('nacht_m', d);
      if (regen) tel(season.wit ? 'sneeuw_m' : 'regen_m', d);
    }
    // binnenruimtes staan hoog boven de stad: dat telt niet als klimmen
    if (pl.y > 20 && !inside.on) zet('hoog', Math.floor(pl.y));
  } else if (pl.mode === 'bike') tel('fiets_m', d);
  else if (pl.mode === 'car') {
    tel('auto_m', d);
    zet('snelheid', Math.floor(Math.min(Math.abs(pl.v), 130) * 3.6));
  } else if (pl.mode === 'boat') tel('boot_m', d);
  // fietsen zonder stoppen: even inhouden mag, stilstaan niet
  if (pl.mode === 'bike') {
    traag = v < 1 ? traag + dt : 0;
    reeks = traag > 1.5 ? 0 : reeks + d;
    zet('fiets_reeks', Math.floor(reeks));
  } else reeks = 0;
  stilT = voet && !pl.swim && d < 0.05 ? stilT + dt : 0;
  if (stilT >= 60) zet('stil', 60);
}
/** plekken en dieren in de buurt */
function rondkijken(m) {
  if (pl.mode === 'plane' || pl.mode === 'drone' || m === 'vleugelpak' || m === 'kart' || m === 'split') return;
  const D = dag(),
    B = (D.stand.bezocht ||= []);
  for (const p of PLACES)
    if (Math.hypot(p[2] - pl.x, p[3] - pl.z) < p[4]) {
      ngPlek(p[0]);
      if (!B.includes(p[0])) {
        B.push(p[0]);
        tel('bezoek');
      }
    }
  if (pl.mode !== 'walk' && pl.mode !== 'bike') return;
  for (const b of birds)
    if (!gezien.has(b) && Math.abs(b.x - pl.x) < 9 && Math.abs(b.z - pl.z) < 9) {
      gezien.add(b);
      tel('eend');
      break;
    }
  for (const b of geese)
    if (!gezien.has(b) && Math.hypot(b.x - pl.x, b.z - pl.z) < 4) {
      gezien.add(b);
      tel('gans');
      break;
    }
}

export function startVolg() {
  haalIn();
  lesStand();
  haak('uitslag', uitslag);
  haak('uitslagOv', uitslagOv);
  // opdrachten en gesprekjes van anderen: { soort, id, punten, stad }
  // een vriend verslagen op zijn eigen rit (alleen bij een geldige winst, zie race/uitdaging.js)
  addEventListener('ng-uitdaging', () => tel('uitdaging_win'));
  addEventListener('ng-gedaan', e => {
    const { soort = '', punten } = e.detail || {},
      praat = /praat|gesprek|babbel|dialoog/i.test(soort);
    if (praat) tel('gesprek');
    else {
      ngTijd = performance.now();
      tel('opdracht');
    }
    geefXP(Math.max(5, Math.min(100, Math.round(+punten) || 20)));
  });
  on('KeyH', () => {
    const nu = performance.now();
    if (ui.open || !G.speelt?.() || nu - groetT < 2500) return;
    if (pl.mode === 'walk' && G.gameMode === 'vrij') tel('groet');
    else if (pl.mode === 'bike') tel('bel');
    else return;
    groetT = nu;
  });
  setInterval(() => {
    try {
      stap();
    } catch (e) {
      if (!vorige.has('fout')) {
        vorige.set('fout', 1);
        console.error('groei', e);
      }
    }
  }, 250);
}
