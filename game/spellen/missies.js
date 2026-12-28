// Vertakkende GTA-stijl telefoonmissies met een expliciete finite state machine
// (geïnspireerd op statelyai/xstate & inkle/inkjs, zonder zware runtime-dependencies).
import { STAD } from '../engine/kern/stad.js'; import { ground, G } from '../engine/kern/core.js';
import { shops } from '../engine/wereld/shops.js'; import { nearest, streetAt, CARS } from '../engine/wereld/net.js';
import { pl } from '../engine/speler/player.js';
import { S, save, addMoney } from '../engine/kern/voortgang.js'; import { goTo, setWay, game } from './game.js';
import { ui } from '../engine/kern/melding.js';
import { sfx } from '../engine/geluid/audio.js';
import { heatUp, wanted, setPolitieEnabled, isPolitieEnabled } from './actie/politie.js';
import { sloopStats } from '../engine/effect/sloop.js';

const $ = i => document.getElementById(i);

export const MISSIES = STAD.missies || [];

function genereerDynamischeMissies() {
  const pts = [];
  for (const p of STAD.plekken || []) {
    if (Array.isArray(p) && typeof p[2] === 'number' && typeof p[3] === 'number') {
      pts.push([p[2], p[3], p[1] || 'Centrum']);
    }
  }
  for (const s of shops || []) {
    if (pts.length >= 10) break;
    if (typeof s.x === 'number' && typeof s.z === 'number' && s.name) {
      pts.push([s.x, s.z, s.name]);
    }
  }
  const veilig = (x, z, naam) => {
    const q = nearest(x, z, CARS, 80);
    return q ? [Math.round(q.x), Math.round(q.z), naam] : [Math.round(x), Math.round(z), naam];
  };
  if (pts.length < 2) {
    const s = STAD.start || [0, 0];
    pts.push([s[0], s[1], STAD.naam || 'Startpunt'], ...[[180, -140], [-160, 120], [40, 220]].map(([dx, dz]) => [s[0] + dx, s[1] + dz, streetAt(s[0] + dx, s[1] + dz) || 'de overkant']));
  }
  const pak = i => veilig(...pts[i % pts.length]);
  return [
    {
      id: 'dyn-pakket',
      beller: 'Koerier',
      naam: `Spoedpakket in ${STAD.naam}`,
      lijn: 'Ik heb een doos die met spoed aan de andere kant moet zijn. Rustig of vol gas?',
      pickup: pak(0),
      deliver: pak(1),
      opties: [
        { label: 'Netjes afleveren', sub: '€ 120 · ruim de tijd', time: 110, pay: 120, heat: 0 },
        { label: 'Vol gas met risico', sub: '€ 260 · krappe tijd', time: 65, pay: 260, heat: 1 },
      ],
    },
    {
      id: 'dyn-route',
      beller: 'Stadsbeheer',
      naam: 'Ronde door de wijk',
      lijn: 'Controleer snel een paar straten voor ons. Kijk zelf maar hoe wild je rijdt.',
      pickup: pak(2),
      deliver: pak(3),
      opties: [
        { label: 'Veilige inspectie', sub: '€ 140 · geen haast', time: 120, pay: 140, heat: 0 },
        { label: 'Stunt & spoedrit', sub: '€ 300 · politie mogelijk', time: 70, pay: 300, heat: 1.5, sloop: 2 },
      ],
    },
    {
      id: 'dyn-taxirit',
      beller: 'Onbekend',
      naam: 'Late rit',
      lijn: 'Kun je me even ophalen? Als je opschiet betaal ik flink extra.',
      pickup: pak(1),
      deliver: pak(2),
      opties: [
        { label: 'Comfortabel rijden', sub: '€ 150 · geen gedoe', time: 105, pay: 150, heat: 0 },
        { label: 'Geen omwegen', sub: '€ 290 · flinke haast', time: 60, pay: 290, heat: 1 },
      ],
    },
  ];
}

function zorgMissies() {
  if (!MISSIES.length) MISSIES.push(...genereerDynamischeMissies());
  return MISSIES;
}

// ---- opdrachten in de buurt: steeds andere plekken van de stad, dicht bij waar je nu bent
const KLUSJES = [
  { beller: 'Bakkerij', naam: 'Warme broodjes', lijn: (a, b) => `De broodjes staan klaar bij ${a}. Breng ze naar ${b} zolang ze warm zijn.`, keus: ['Rustig aan', 'Zo warm mogelijk'] },
  { beller: 'Koerier', naam: 'Pakket met haast', lijn: (a, b) => `Er ligt een pakket bij ${a}. Het moet naar ${b}.`, keus: ['Netjes brengen', 'Vol gas'] },
  { beller: 'Buurvrouw', naam: 'Even ophalen', lijn: (a, b) => `Ik sta bij ${a} en moet naar ${b}. Kom je me halen?`, keus: ['Rustig rijden', 'Ik ben al laat'] },
  { beller: 'Sportclub', naam: 'Vergeten tas', lijn: (a, b, c) => `De tas met shirts ligt nog bij ${a}. Haal onderweg de ballen op bij ${c} en breng alles naar ${b}.`, keus: ['Voor de warming-up', 'Voor de aftrap'], tussen: true },
  { beller: 'Bloemist', naam: 'Twee boeketten', lijn: (a, b, c) => `Haal de bloemen op bij ${a}. Eén boeket moet naar ${c}, het andere naar ${b}.`, keus: ['Voorzichtig', 'Voor sluitingstijd'], tussen: true },
  { beller: 'Fotograaf', naam: 'Camera kwijt', lijn: (a, b) => `Mijn camera ligt nog bij ${a}. Ik sta nu bij ${b} en de zon gaat bijna onder.`, keus: ['Ik kom eraan', 'Nu meteen'] },
];
const NIET = ['garage', 'fietspomp', 'toren', 'windmolens', 'galecopperbrug'];
let klusNr = Math.floor(Math.random() * KLUSJES.length), verhaal = 0, beurt = 0;
const opWeg = p => { const q = nearest(p[0], p[1], CARS, 160); return q ? [Math.round(q.x), Math.round(q.z), p[2]] : p; };
function inDeBuurt() {
  const P = (STAD.plekken || []).filter(p => typeof p[2] === 'number' && !NIET.includes(p[0])).map(p => [p[2], p[3], p[1]]);
  const kies = (x, z, min, max, niet) => {
    const rest = P.filter(p => !niet.includes(p)), ver = p => Math.hypot(p[0] - x, p[1] - z);
    const goed = rest.filter(p => ver(p) >= min && ver(p) <= max);
    return goed.length ? goed[Math.floor(Math.random() * goed.length)] : rest.sort((a, b) => Math.abs(ver(a) - min) - Math.abs(ver(b) - min))[0];
  };
  if (P.length < 3) return null;
  const k = KLUSJES[klusNr++ % KLUSJES.length];
  const a = kies(pl.x, pl.z, 100, 700, []), b = kies(a[0], a[1], 450, 1500, [a]), c = k.tussen ? kies((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0, 700, [a, b]) : null;
  return {
    id: `buurt-${klusNr}`, beller: k.beller, naam: k.naam, lijn: k.lijn(a[2], b[2], c?.[2]),
    pickup: a, deliver: b, ...(c ? { mid: c } : {}),
    opties: [{ label: k.keus[0], heat: 0 }, { label: k.keus[1], heat: 0, snel: true }],
  };
}
/** de volgende opdracht: om en om eentje in de buurt en een van de vaste verhalen van de stad */
function volgende() {
  const L = zorgMissies();
  if (beurt++ % 2 === 0) { const m = inDeBuurt(); if (m) return m; }
  return L[verhaal++ % L.length];
}

/** punten op de weg, en tijd en loon naar de echte afstand: de klok loopt pas na het ophalen */
function reken(m) {
  const pickup = opWeg(m.pickup), deliver = opWeg(m.deliver), mid = m.mid ? opWeg(m.mid) : null;
  const opties = m.opties.map(o => {
    const d = o.altDeliver ? opWeg(o.altDeliver) : deliver, L = [pickup, mid, d].filter(Boolean);
    let len = 0;
    for (let i = 1; i < L.length; i++) len += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]);
    const snel = o.snel ?? (m.opties.length > 1 && (o.heat > 0 || o.pay > Math.min(...m.opties.map(q => q.pay || 0))));
    const time = Math.round((len * 1.3 / (snel ? 15 : 9) + 30 + (o.sloop || 0) * 20) / 5) * 5;
    const pay = Math.max(o.pay || 0, Math.round(len * (snel ? .14 : .08) / 5 + 8) * 5);
    const heat = G.set?.politie === false ? 0 : o.heat || 0;
    const sub = [`€ ${pay}`, `${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`, o.sloop ? `${o.sloop} palen omver` : '', heat ? 'politie achter je aan' : ''].filter(Boolean).join(' · ');
    return { ...o, time, pay, heat, sub, ...(o.altDeliver ? { altDeliver: d } : {}) };
  });
  return { ...m, pickup, deliver, ...(mid ? { mid } : {}), opties };
}

let state = 'IDLE'; // IDLE | RINGING | PICKUP | ACTION | DELIVER | DONE
let cur = null;
let opt = null;
let timer = 0;
let startSloop = 0;
let autoRingT = 50;
let autoDone = false;
let belT = 0;
let ringT = 0;
let politieZelf = false;

/** de politie alleen voor deze opdracht aangezet, daarna weer weg */
function politieUit() { if (politieZelf) { politieZelf = false; setPolitieEnabled(false, false); } }

function hidePhone() {
  const el = $('phone');
  if (el) el.hidden = true;
}

function showPhone(m) {
  const el = $('phone');
  if (!el) return;
  el.hidden = false;
  el.querySelector('#ph-caller').textContent = m.beller;
  el.querySelector('#ph-title').textContent = m.naam;
  el.querySelector('#ph-line').textContent = m.lijn;
  const b0 = el.querySelector('#ph-opt-0'), b1 = el.querySelector('#ph-opt-1');
  if (b0) { b0.querySelector('b').innerHTML = '<kbd>1</kbd> '; b0.querySelector('b').append(m.opties[0].label); b0.querySelector('small').textContent = m.opties[0].sub; }
  if (b1) { b1.querySelector('b').innerHTML = '<kbd>2</kbd> '; b1.querySelector('b').append(m.opties[1].label); b1.querySelector('small').textContent = m.opties[1].sub; }
}

export function buildMissies() {
  const el = $('phone');
  if (!el) return;
  const b0 = el.querySelector('#ph-opt-0');
  const b1 = el.querySelector('#ph-opt-1');
  const bd = el.querySelector('#ph-decline');
  if (b0) b0.onclick = () => chooseMissie(0);
  if (b1) b1.onclick = () => chooseMissie(1);
  if (bd) bd.onclick = () => stopMissie('Oproep geweigerd.');
}

export function activeMissie() {
  return state === 'IDLE' ? null : { state, id: cur?.id, naam: cur?.naam, opt: opt?.label || null, timer, sloopLeft: Math.max(0, (opt?.sloop || 0) - (sloopStats.totaal - startSloop)) };
}

export function triggerMissie(id) {
  if (state !== 'IDLE' && state !== 'DONE') return false;
  if (game.job) { ui.toast('Rond eerst je andere opdracht af', 'missie'); return false; }
  const m = reken((id ? zorgMissies().find(x => x.id === id) : null) || volgende());
  cur = m;
  opt = null;
  state = 'RINGING';
  ringT = 30;
  belT = 0;
  showPhone(m);
  ui.toast(`${m.beller} belt`, 'missie');
  return true;
}

export function chooseMissie(idx) {
  if (state !== 'RINGING' || !cur) return false;
  const chosen = cur.opties[idx] || cur.opties[0];
  opt = chosen;
  timer = chosen.time;
  startSloop = sloopStats.totaal;
  state = 'PICKUP';
  hidePhone();
  sfx.ok?.();
  goTo(cur.pickup[0], cur.pickup[1], 1);
  ui.toast(`Ga eerst naar ${cur.pickup[2]}. De klok start als je daar bent`, 'opdracht');
  return true;
}

export function stopMissie(msg) {
  hidePhone();
  if (state !== 'IDLE' && state !== 'RINGING') { setWay(null); ui.job(null); }
  politieUit();
  state = 'IDLE';
  cur = null;
  opt = null;
  timer = 0;
  if (msg) ui.toast(msg, 'missie');
}

function finishMissie(ok, why) {
  if (ok && cur && opt) {
    addMoney(opt.pay);
    S.missies = (S.missies || 0) + 1;
    save();
    G.big?.('Gelukt', `${cur.naam}. € ${opt.pay} erbij`, 'win');
    G.slowMo?.(.46, .75);
    sfx.win?.();
  } else {
    sfx.verloren?.();
    G.big?.('Te laat', why || `${cur?.naam}. Deze keer geen geld`, 'race');
  }
  politieUit();
  setWay(null);
  ui.job(null);
  state = 'DONE';
  setTimeout(() => { if (state === 'DONE') { state = 'IDLE'; cur = null; opt = null; } }, 400);
}

export function updateMissies(dt) {
  if (state === 'IDLE') {
    // wie een tijdje vrij rondgaat, wordt vanzelf gebeld; daarna pas na een flinke pauze weer (in de geheime modus maar één keer)
    const vrij = G.gameMode === 'vrij', rijdt = pl.mode === 'car' && Math.abs(pl.v) > 8;
    if ((vrij || G.gameMode === 'gta' && !autoDone && rijdt) && !game.job && G.speelt?.() !== false && !document.body.classList.contains('uitslag-open')) {
      autoRingT -= dt * (rijdt ? 1 : .5);
      if (autoRingT <= 0) {
        autoDone = true;
        autoRingT = 240;
        triggerMissie();
      }
    }
    return;
  }
  if (state === 'RINGING') {
    ringT -= dt;
    belT -= dt;
    if (belT <= 0) { belT = 2.4; if (ringT > 22) sfx.ring?.(); }
    if (ringT <= 0) stopMissie('Oproep gemist');
    return;
  }
  if (state === 'DONE' || !cur || !opt) return;

  if (state !== 'PICKUP') timer -= dt;
  if (state !== 'PICKUP' && timer <= 0) {
    finishMissie(false);
    return;
  }

  let target = cur.pickup;
  let desc = '';
  if (state === 'PICKUP') {
    target = cur.pickup;
    desc = `Haal op bij ${target[2]}`;
    if (Math.hypot(pl.x - target[0], pl.z - target[1]) < 22) {
      sfx.checkpoint?.();
      if (opt.heat > 0) {
        if (!isPolitieEnabled()) { politieZelf = true; setPolitieEnabled(true, false); }
        heatUp(opt.heat, 'de politie is gebeld');
      }
      timer = opt.time;
      if (opt.sloop > 0) {
        state = 'ACTION';
        startSloop = sloopStats.totaal;
        ui.toast(`Rijd ${opt.sloop} palen of borden omver`, 'sloopje');
      } else if (cur.mid) {
        state = 'ACTION';
        goTo(cur.mid[0], cur.mid[1], 1);
        ui.toast(`Opgehaald. Nu eerst langs ${cur.mid[2]}`, 'tussen');
      } else {
        state = 'DELIVER';
        const d = opt.altDeliver || cur.deliver;
        goTo(d[0], d[1], 1);
        ui.toast(`Opgehaald. Breng het naar ${d[2]}`, 'breng');
      }
    }
  } else if (state === 'ACTION') {
    if (opt.sloop > 0) {
      const left = Math.max(0, opt.sloop - (sloopStats.totaal - startSloop));
      target = cur.pickup;
      desc = `Sloop nog ${left} ${left === 1 ? 'paal/bord' : 'palen/borden'}`;
      if (left <= 0) {
        state = 'DELIVER';
        const d = opt.altDeliver || cur.deliver;
        goTo(d[0], d[1], 1);
        sfx.checkpoint?.();
        ui.toast(`Genoeg. Snel naar ${d[2]}`, 'breng');
      }
    } else if (cur.mid) {
      target = cur.mid;
      desc = `Tussenstop: ${target[2]}`;
      if (Math.hypot(pl.x - target[0], pl.z - target[1]) < 22) {
        state = 'DELIVER';
        goTo(cur.deliver[0], cur.deliver[1], 1);
        sfx.checkpoint?.();
        ui.toast(`Door naar ${cur.deliver[2]}`, 'breng');
      }
    }
  } else if (state === 'DELIVER') {
    const d = opt.altDeliver || cur.deliver;
    target = d;
    desc = `Afleveren bij ${d[2]}${wanted() >= 1 ? ' (politie)' : ''}`;
    if (Math.hypot(pl.x - d[0], pl.z - d[1]) < 24) {
      finishMissie(true);
      return;
    }
  }

  // elk beeld: het spel zelf wist de kaart steeds als er geen pakketronde loopt
  ui.job({
    t: cur.naam,
    d: desc,
    time: state === 'PICKUP' ? null : Math.max(0, timer),
    low: state !== 'PICKUP' && timer < 25,
    dist: Math.hypot(pl.x - target[0], pl.z - target[1]),
  });
}
