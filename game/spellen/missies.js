// Vertakkende GTA-stijl telefoonmissies met een expliciete finite state machine
// (geïnspireerd op statelyai/xstate & inkle/inkjs, zonder zware runtime-dependencies).
import { STAD } from '../engine/kern/stad.js'; import { ground, G } from '../engine/kern/core.js';
import { shops } from '../engine/wereld/shops.js'; import { nearest, CARS } from '../engine/wereld/net.js';
import { pl } from '../engine/speler/player.js';
import { S, save, addMoney, fmt } from '../engine/kern/voortgang.js'; import { goTo, setWay } from './game.js';
import { ui } from '../engine/kern/melding.js';
import { sfx } from '../engine/geluid/audio.js';
import { heatUp, wanted } from './politie/politie.js';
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
    pts.push([s[0], s[1], STAD.naam || 'Startpunt'], [s[0] + 180, s[1] - 140, 'Oostplein'], [s[0] - 160, s[1] + 120, 'Weststraat'], [s[0] + 40, s[1] + 220, 'Zuidkade']);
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
  const lijst = zorgMissies();
  const m = (id ? lijst.find(x => x.id === id) : null) || lijst[Math.floor(Math.random() * lijst.length)];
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
