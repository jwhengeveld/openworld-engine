// Vertakkende GTA-stijl telefoonmissies met een expliciete finite state machine
// (geïnspireerd op statelyai/xstate & inkle/inkjs, zonder zware runtime-dependencies).
import { ground, G } from './core.js';
import { pl } from './player.js';
import { S, save, addMoney, goTo, setWay, fmt } from './game.js';
import { ui } from './ui.js';
import { sfx } from './audio.js';
import { heatUp, wanted } from './politie.js';
import { sloopStats } from './sloop.js';

const $ = i => document.getElementById(i);

export const MISSIES = [
  {
    id: 'cityplaza_vlucht',
    naam: 'De Vlucht uit Cityplaza',
    beller: 'Sjaak van de Markt',
    lijn: '“Ik heb een pakket achter Cityplaza liggen. Wil je ’m stil afhalen, of het risico nemen voor bijna het dubbele?”',
    pickup: [-130, -20, 'Cityplaza'],
    deliver: [758, 2560, 'Oude Sluis Vreeswijk'],
    opties: [
      { label: 'Stille afhaal', sub: '€ 85, rustig leveren', heat: 0, pay: 85, time: 210, sloop: 0 },
      { label: 'Heet transport', sub: '€ 150, met politie achter je aan', heat: 2, pay: 150, time: 180, sloop: 0 },
    ],
  },
  {
    id: 'galecop_koerier',
    naam: 'Nachtkoerier Galecop',
    beller: 'Liesbeth (Koerierslijn)',
    lijn: '“Spoedzending vanaf Winkelcentrum Galecop naar Kasteel Rijnhuizen. Kies zelf je tempo!”',
    pickup: [-200, -2852, 'Winkelcentrum Galecop'],
    mid: [-582, -1544, 'Muntplein Batau-Noord'],
    deliver: [896, -1043, 'Kasteel Rijnhuizen'],
    opties: [
      { label: 'Toeristische route', sub: '180 s · € 95 · veilig', heat: 0, pay: 95, time: 180, sloop: 0 },
      { label: 'Volgas tijdrit', sub: '€ 165, binnen 95 seconden', heat: 1, pay: 165, time: 95, sloop: 0 },
    ],
  },
  {
    id: 'plofsluis_chaos',
    naam: 'Chaos bij de Plofsluis',
    beller: 'Onbekend nummer',
    lijn: '“Tijd voor rumoer bij de Plofsluis. Maak vier palen plat voor de show, of sprint direct terug naar het Stadshuis.”',
    pickup: [1995, -742, 'Plofsluis'],
    deliver: [44, 38, 'Stadshuis'],
    opties: [
      { label: 'Sloop-uitdaging', sub: '4 palen omver · € 140', heat: 1, pay: 140, time: 210, sloop: 4, altDeliver: [-1, 900, 'Park Oudegein'] },
      { label: 'Snelle sprint', sub: '€ 130, met politie achter je aan', heat: 2, pay: 130, time: 135, sloop: 0 },
    ],
  },
];

let state = 'IDLE'; // IDLE | RINGING | PICKUP | ACTION | DELIVER | DONE
let cur = null;
let opt = null;
let timer = 0;
let startSloop = 0;
let autoRingT = 45;
let autoDone = false;
let hudT = 0;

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
  const m = (id ? MISSIES.find(x => x.id === id) : null) || MISSIES[Math.floor(Math.random() * MISSIES.length)];
  cur = m;
  opt = null;
  state = 'RINGING';
  showPhone(m);
  sfx.tring?.();
  ui.toast(`${m.beller} belt. Kies 1, 2 of 3`, 'missie');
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
  ui.toast(`Missie gestart: rij naar ${cur.pickup[2]}`, 'missie');
  return true;
}

export function stopMissie(msg) {
  hidePhone();
  if (state !== 'IDLE' && state !== 'RINGING') setWay(null);
  state = 'IDLE';
  cur = null;
  opt = null;
  timer = 0;
  ui.job(null);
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
    sfx.bad?.();
    ui.toast(why || 'Missie mislukt.', 'missie');
  }
  setWay(null);
  ui.job(null);
  state = 'DONE';
  setTimeout(() => { if (state === 'DONE') { state = 'IDLE'; cur = null; opt = null; } }, 400);
}

export function updateMissies(dt) {
  if (state === 'IDLE') {
    if (!autoDone && (G.gameMode === 'vrij' || G.gameMode === 'gta') && pl.mode === 'car' && Math.abs(pl.v) > 8) {
      autoRingT -= dt;
      if (autoRingT <= 0) {
        autoDone = true;
        triggerMissie();
      }
    }
    return;
  }
  if (state === 'RINGING' || state === 'DONE' || !cur || !opt) return;

  timer -= dt;
  if (timer <= 0) {
    finishMissie(false, 'Tijd is om! De opdrachtgever hangt op.');
    return;
  }

  let target = cur.pickup;
  let desc = '';
  if (state === 'PICKUP') {
    target = cur.pickup;
    desc = `Haal op bij ${target[2]}`;
    if (Math.hypot(pl.x - target[0], pl.z - target[1]) < 22) {
      sfx.checkpoint?.();
      if (opt.heat > 0) heatUp(opt.heat, `${cur.naam}: politie gealarmeerd!`);
      if (opt.sloop > 0) {
        state = 'ACTION';
        startSloop = sloopStats.totaal;
        ui.toast(`Sloop ${opt.sloop} palen of borden!`, 'missie');
      } else if (cur.mid) {
        state = 'ACTION';
        goTo(cur.mid[0], cur.mid[1], 1);
        ui.toast(`Tussenstop: rij naar ${cur.mid[2]}`, 'missie');
      } else {
        state = 'DELIVER';
        const d = opt.altDeliver || cur.deliver;
        goTo(d[0], d[1], 1);
        ui.toast(`Lever af bij ${d[2]}!`, 'missie');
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
        ui.toast(`Genoeg chaos! Vlucht naar ${d[2]}`, 'missie');
      }
    } else if (cur.mid) {
      target = cur.mid;
      desc = `Tussenstop: ${target[2]}`;
      if (Math.hypot(pl.x - target[0], pl.z - target[1]) < 22) {
        state = 'DELIVER';
        goTo(cur.deliver[0], cur.deliver[1], 1);
        sfx.checkpoint?.();
        ui.toast(`Door naar ${cur.deliver[2]}!`, 'missie');
      }
    }
  } else if (state === 'DELIVER') {
    const d = opt.altDeliver || cur.deliver;
    target = d;
    desc = `Afleveren bij ${d[2]}${opt.heat >= 2 && wanted() >= 1 ? ' (politie!)' : ''}`;
    if (Math.hypot(pl.x - d[0], pl.z - d[1]) < 24) {
      finishMissie(true);
      return;
    }
  }

  hudT -= dt;
  if (hudT <= 0) {
    hudT = .15;
    ui.job({
      t: `${cur.naam} (${opt.label})`,
      d: desc,
      time: Math.max(0, timer),
      low: timer < 25,
      dist: Math.hypot(pl.x - target[0], pl.z - target[1]),
    });
  }
}
