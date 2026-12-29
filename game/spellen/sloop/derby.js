// Slopen: twee minuten lang zo veel mogelijk omverrijden en de tegenstanders (rivalen.js) in de prak rammen; hoe sneller achter elkaar, hoe meer punten.
// Punten komen alleen van wat de speler zelf raakt: elk ding telt één keer. Om de twintig seconden telt één soort dubbel.
import { STAD, sleutel, leesOud } from '../../engine/kern/stad.js';
import { haak } from '../../engine/kern/haken.js';
import { G, ground, CLS } from '../../engine/kern/core.js';
import { cars, makeCar } from '../../engine/leven/actors.js';
import { startWeg, beginPlek, nearest, CARS } from '../../engine/wereld/net.js';
import { poles } from '../../engine/wereld/props.js';
import { pl, enterCar, place, applyHandlingPreset, setHandling, HANDLING_PRESETS } from '../../engine/speler/player.js';
import { toonUitslag, sluitUitslag } from '../uitslag.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { speel } from '../../engine/geluid/klank.js';
import { spawnDerbyVaten, clearDerbyVaten, vaten } from '../stadextra.js';
import { ver } from '../deel.js';
import { input } from '../../engine/kern/input.js';
import { rivalen, zetRivalen, ruimRivalen, stapRivalen, stilRivalen } from './rivalen.js';

const DUUR = 120,
  REEKS = 4.5;
export const sloopDerby = {
  active: false,
  loopt: false, // de klok begint pas als je wegrijdt
  timeLeft: DUUR,
  score: 0,
  combo: 1,
  comboT: 0,
  type: 'mustang',
  ronde: 0,
  best: +(leesOud('sloop-best', 'nieuwegein-sloop-best') || 0),
};

/** de drie wagens: licht en snel, of zwaar, trager en nergens door af te remmen */
export const WAGENS = {
  mustang: { naam: 'Mustang', col: [0.82, 0.22, 0.02], rijdt: {} },
  hgv: {
    naam: 'Vrachtwagen',
    col: [0.86, 0.42, 0.02],
    rijdt: { power: 0.95, topSpeed: 0.85, grip: 1.05 },
    zwaar: true,
    tekst: 'Vrachtwagen: traag op gang, maar niets remt je af',
  },
  brand: {
    naam: 'Brandweerwagen',
    col: [0.62, 0.012, 0.012],
    rijdt: { power: 1.2, topSpeed: 1, grip: 1.1 },
    zwaar: true,
    tekst: 'Brandweerwagen: zwaar en sterk, je dendert overal doorheen',
  },
};
/** wat iets oplevert: punten, wat er in beeld komt, hoe het heet als het dubbel telt, en de regel in de uitslag */
const DING = {
  paaltje: [50, 'Paaltje', 'paaltjes', 'klein'],
  bord: [100, 'Verkeersbord', 'borden', 'bord'],
  naam: [100, 'Straatnaambord', 'borden', 'bord'],
  prullenbak: [100, 'Prullenbak', 'prullenbakken', 'klein'],
  lamp: [150, 'Lantaarnpaal', 'lantaarnpalen', 'lamp'],
  brandkraan: [200, 'Brandkraan', 'brandkranen', 'klein'],
  spul: [100, 'Spullen op straat', 'spullen', 'klein'],
  boom: [200, 'Boom', 'bomen', 'boom'],
  vat: [250, 'Olievat', 'olievaten', 'vat'],
  verkeerslicht: [300, 'Verkeerslicht', 'verkeerslichten', 'lamp'],
  auto: [300, 'Auto', 'auto’s', 'auto'],
  ram: [200, 'Tegenstander geramd', 'tegenstanders', 'ram'],
  wrak: [2000, 'Uitgeschakeld', 'tegenstanders', 'wrak'],
};
const DUBBEL = ['lamp', 'bord', 'ram', 'boom', 'auto', 'vat', 'paaltje'];
export const dubbelNu = () =>
  DING[DUBBEL[(sloopDerby.ronde + Math.floor((DUUR - sloopDerby.timeLeft) / 20)) % DUBBEL.length]];

let sloopCar = null,
  plus = null,
  plusT = 0,
  plusSom = 0,
  rijk = null,
  gemeld = false;

// ---- waar valt veel te slopen? Eén keer uitzoeken aan de hand van de palen en borden die er echt staan, zodat het in elke stad werkt
function zoekRijk() {
  // niet beginnen met water vlak naast je
  const bijWater = (q, fx, fz) =>
    [0, 25, 50].some(a =>
      [-14, -8, 8, 14].some(b => {
        const g = ground(q.x + fx * a - fz * b, q.z + fz * a + fx * b);
        return !g.deck && g.c === CLS.water;
      })
    );
  const s = startWeg(),
    [bx, bz] = beginPlek() ? [240, 240] : [1400, 1600] /* zelf gekozen: ook echt daar */,
    L = [];
  for (let x = s.x - bx; x <= s.x + bx; x += 60)
    for (let z = s.z - bz; z <= s.z + bz; z += 60) {
      const q = nearest(x, z, CARS, 35);
      if (!q) continue;
      for (const h of [q.h, q.h + Math.PI]) {
        const fx = Math.cos(h),
          fz = -Math.sin(h);
        let n = 0,
          recht = 0,
          rond = 0; // recht: wat je raakt als je alleen maar gas geeft
        poles.near(q.x + fx * 45, q.z + fz * 45, 50, o => {
          if (!o.breek) return;
          const dx = o.x - q.x,
            dz = o.z - q.z,
            voor = dx * fx + dz * fz;
          const opzij = Math.abs(dz * fx - dx * fz);
          if (voor > 10 && voor < 90 && opzij < 6) {
            n++;
            if (opzij < 1.6 && voor < 60) recht++;
          }
        });
        if (n < 8 || !nearest(q.x + fx * 40, q.z + fz * 40, CARS, 4) || bijWater(q, fx, fz)) continue;
        poles.near(q.x, q.z, 90, o => {
          if (o.breek) rond++;
        });
        L.push({ x: q.x, z: q.z, h, punt: n * 2 + Math.min(recht, 10) * 14 + rond * 0.3 });
      }
    }
  L.sort((a, b) => b.punt - a.punt);
  const uit = [];
  for (const e of L) {
    if (uit.every(u => Math.hypot(u.x - e.x, u.z - e.z) > 350)) uit.push(e);
    if (uit.length === 6) break;
  }
  // de eerste ronde het dichtst bij huis, daarna de andere plekken om de beurt
  uit.sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z));
  return uit.length ? uit : [s];
}

/** een verse wagen onder de speler */
function zetWagen(x, z, h) {
  const w = WAGENS[sloopDerby.type];
  if (sloopCar) {
    if (pl.car === sloopCar) {
      sloopCar.driven = false;
      pl.car = null;
      pl.mode = 'walk';
    }
    cars.del(sloopCar);
  }
  sloopCar = makeCar({
    type: sloopDerby.type,
    col: w.col,
    x,
    z,
    y: ground(x, z, 2.5).h,
    h,
    state: 'park',
    gestolen: true,
  });
  cars.add(sloopCar);
  enterCar(sloopCar);
  setHandling({ ...HANDLING_PRESETS.supercar, ...w.rijdt });
  pl.fp = false;
  pl.nitro = 1;
}

export function switchSloopVehicle(type = 'mustang') {
  if (!sloopCar || !WAGENS[type]) return;
  sloopDerby.type = type;
  zetWagen(pl.x, pl.z, pl.h);
  if (WAGENS[type].tekst) ui.toast(WAGENS[type].tekst, 'sderby-wagen');
}

const TOP = 110000,
  RANG = [
    [0, 'Brokkenpiloot'],
    [15000, 'Sloper'],
    [40000, 'Sloopkogel'],
    [70000, 'Sloopmeester'],
  ];
export function sloopRank(score) {
  return score >= TOP ? `Schrik van ${STAD.naam}` : RANG.findLast(r => score >= r[0])[1];
}

export function startSloopDerby() {
  stopSloopDerby();
  haakIn();
  const d = sloopDerby;
  if (!rijk || rijk.bij !== beginPlek()) {
    const bij = beginPlek();
    if (bij || rijk?.bij) d.ronde = 0;
    rijk = zoekRijk();
    rijk.bij = bij;
  }
  Object.assign(d, {
    klem: 0,
    active: true,
    loopt: false,
    timeLeft: DUUR,
    score: 0,
    combo: 1,
    comboT: 0,
    reeks: 1,
    autos: new Set(),
    n: {},
    oud: d.best,
    vaart: 0,
    stil: 0,
    weg: 0,
    tel: 11,
    meld: 0,
    aftel: 3.2,
    roep: 4,
  });
  const q = rijk[d.ronde++ % rijk.length];
  place(q.x, q.z, q.h);
  zetWagen(q.x, q.z, q.h);
  spawnDerbyVaten();
  zetRivalen();
  ui.toast('Ram de andere wagens en rij omver wat je kunt. Snel achter elkaar telt meer', 'sderby');
}

export function stopSloopDerby() {
  sluitUitslag();
  sloopDerby.active = false;
  clearDerbyVaten();
  ruimRivalen();
  document.body.classList.remove('sloop-slot');
  if (plus) {
    plus.hidden = true;
    plusT = 0;
  }
  if (sloopCar) {
    if (pl.car === sloopCar) {
      sloopCar.driven = false;
      pl.car = null;
      pl.mode = 'walk';
      pl.show = true;
    }
    cars.del(sloopCar);
    sloopCar = null;
    applyHandlingPreset('supercar');
  }
}

function toonPlus(tekst, punten) {
  if (!plus) return;
  plusSom = plusT > 0.7 ? plusSom + punten : punten; // wat vlak na elkaar valt, telt in één regel op
  plus.firstChild.textContent = punten ? `+${plusSom}` : tekst;
  plus.lastChild.textContent = punten ? tekst : '';
  plusT = 1.3;
  plus.hidden = false;
  plus.classList.remove('nu', 'aftel');
  void plus.offsetWidth;
  plus.classList.add('nu');
}

/** iets van een soort uit DING is stuk door de speler */
function raak(soort, extra = 0) {
  const d = sloopDerby,
    q = DING[soort];
  if (!d.active || !q) return;
  d.loopt = true;
  d.n[q[3]] = (d.n[q[3]] || 0) + 1;
  const dubbel = dubbelNu()[2] === q[2];
  const punten = (q[0] + extra) * d.combo * (dubbel ? 2 : 1);
  d.score += punten;
  d.comboT = REEKS;
  d.stil = 0;
  // de toon klimt mee met de reeks
  speel('munt', 0.3, { p: 0.85 + d.combo * 0.07, wis: 0 });
  d.combo = Math.min(10, d.combo + 1);
  d.reeks = Math.max(d.reeks, d.combo);
  toonPlus(dubbel ? `${q[1]}, dubbel` : q[1], punten);
  if (d.score > d.best) {
    if (d.oud && d.best === d.oud) {
      sfx.record?.();
      ui.toast('Nieuw record', 'sderby-record');
    }
    d.best = d.score;
    try {
      localStorage.setItem(sleutel('sloop-best'), String(d.best));
    } catch {}
  }
}

/** meeluisteren met wat de engine meldt. Wat verkeer of politie omrijdt komt hier niet langs */
function haakIn() {
  if (gemeld) return;
  gemeld = true;
  haak('gesloopt', o => {
    if (G.gameMode !== 'sloop') return;
    const soort = o.breek?.soort;
    // een zware wagen verliest geen vaart: hiermee wordt vooraf opgeheven wat de botsing er zo meteen afhaalt
    if (WAGENS[sloopDerby.type].zwaar && pl.car === sloopCar) {
      const k = soort === 'lamp' || soort === 'verkeerslicht' ? 0.91 : 0.96;
      pl.vx /= k;
      pl.vz /= k;
    }
    raak(soort);
  });
  haak('boomOm', t => {
    if (G.gameMode === 'sloop' && Math.hypot(t.x - pl.x, t.z - pl.z) < 12) raak('boom');
  });
}

/** de dichtstbijzijnde plek waar nog wat te halen valt, gezien vanuit de rijrichting */
function wijs() {
  let b = null,
    bd = 1e9;
  for (const r of rivalen)
    if (!r.uit) {
      const d = Math.hypot(r.c.x - pl.x, r.c.z - pl.z);
      if (d < bd) {
        bd = d;
        b = r.c;
      }
    }
  for (const v of vaten)
    if (v.intact) {
      const d = Math.hypot(v.x - pl.x, v.z - pl.z);
      if (d < bd) {
        bd = d;
        b = v;
      }
    }
  for (const q of rijk || []) {
    const d = Math.hypot(q.x - pl.x, q.z - pl.z);
    if (d > 80 && d < bd) {
      bd = d;
      b = q;
    }
  }
  if (!b || bd < 25) return '';
  const a = Math.atan2(pl.z - b.z, b.x - pl.x) - pl.h,
    k = Math.atan2(Math.sin(a), Math.cos(a));
  return `${b.sderby ? 'Tegenstander' : b.mesh ? 'Vaten' : 'Veel te slopen'}: ${ver(bd)} ${Math.abs(k) < 0.6 ? 'vooruit' : Math.abs(k) > 2.4 ? 'achter je' : k > 0 ? 'naar links' : 'naar rechts'}`;
}

/** de regel onder de stand: een tip als je even niets raakt, anders wat nu dubbel telt */
export function sloopTip() {
  const d = sloopDerby;
  if (!d.active) return '';
  return (d.loopt && d.stil > 6 && wijs()) || `Dubbel: ${dubbelNu()[2]}`;
}

/** punten op de kaart: de olievaten die er nog staan en de straten waar veel staat */
export function sloopPunten() {
  if (!sloopDerby.active) return [];
  const uit = [];
  for (const q of rijk || []) uit.push({ x: q.x, z: q.z, r: 7, c: '#ffd21f', s: '#0b2233', tx: '!' });
  for (const r of rivalen) if (!r.uit) uit.push({ x: r.c.x, z: r.c.z, r: 6, c: '#2f7bff', s: '#fff' });
  for (const v of vaten)
    if (v.intact && !uit.some(u => Math.hypot(u.x - v.x, u.z - v.z) < 6))
      uit.push({ x: v.x, z: v.z, r: 4.5, c: '#e0301e', s: '#fff' });
  return uit;
}

export function updateSloopDerby(dt) {
  const d = sloopDerby;
  if (plusT > 0 && (plusT -= dt) <= 0 && plus) plus.hidden = true;
  if (!d.active || pl.reis) return;
  // eerst aftellen: iedereen staat stil tot "Start!", daarna loopt de klok meteen
  if (d.aftel > 0) {
    d.aftel -= dt;
    pl.vx = pl.vz = 0;
    pl.nitro = 0;
    const n = Math.max(0, Math.ceil(d.aftel));
    if (n < d.roep) {
      d.roep = n;
      toonPlus(n ? String(n) : 'Start!', 0);
      plus?.classList.add('aftel');
      speel('tel', n ? 0.6 : 0.9, { p: n ? 1 : 1.5, wis: 0 });
    }
    if (d.aftel <= 0) d.loopt = true;
    stapRivalen(dt, false, () => {});
    return;
  }
  pl.nitro = 1;
  const v = pl.mode === 'car' ? Math.hypot(pl.vx, pl.vz) : 0;
  d.vaart = Math.max(v, d.vaart - dt * 15); // hoe hard je net nog reed: stilstaand aangereden worden levert niets op
  // in het water of op een andere manier uit de wagen: na een tel sta je weer op de weg
  if (pl.mode !== 'car') {
    if ((d.weg += dt) > 1.5) {
      d.weg = 0;
      const q = nearest(pl.x, pl.z, CARS, 400) || startWeg();
      place(q.x, q.z, q.h);
      zetWagen(q.x, q.z, q.h);
      ui.toast('Je wagen staat weer op de weg', 'sderby-weg');
    }
  } else d.weg = 0;
  // vastgereden tegen een gevel of hek: na een paar tellen vanzelf rechtzetten
  d.klem = pl.mode === 'car' && v < 1.5 && (Math.abs(input.y) > 0.2 || pl.muur > 0.5) ? (d.klem || 0) + dt : 0;
  if (d.klem > 2.5) {
    d.klem = 0;
    if (G.rechtzetten?.()) ui.toast('Je wagen staat weer recht', 'sderby-weg');
  }
  stapRivalen(dt, d.loopt, (soort, n) => {
    if (soort !== 'ram') {
      raak('wrak');
      speel('kist', 0.6, { wis: 0 });
    } else raak('ram', Math.round(Math.min(0.8, n) * 100) * 10);
  });
  if (!d.loopt) return;
  const was = d.timeLeft;
  d.timeLeft = Math.max(0, d.timeLeft - dt);
  d.stil += dt;
  if (d.comboT > 0 && (d.comboT -= dt) <= 0) d.combo = 1;
  if (was > 30 && d.timeLeft <= 30) {
    speel('klaar', 0.4, { wis: 0 });
    ui.toast('Nog een halve minuut', 'sderby-30');
  }
  if (d.timeLeft <= 10 && d.timeLeft > 0) {
    document.body.classList.add('sloop-slot');
    const s = Math.ceil(d.timeLeft);
    if (s < d.tel) {
      d.tel = s;
      speel('tel', s <= 3 ? 0.9 : 0.6, { p: s <= 3 ? 1.25 : 1, wis: 0 });
    }
  }
  if (d.timeLeft <= 0) einde();
}

function einde() {
  const d = sloopDerby,
    n = k => d.n[k] || 0,
    record = d.score > d.oud && d.score > 0;
  d.active = false;
  stilRivalen();
  document.body.classList.remove('sloop-slot');
  if (plus) {
    plus.hidden = true;
    plusT = 0;
  }
  if (record) sfx.record?.();
  else sfx.win?.();
  const volgende = RANG.find(r => r[0] > d.score) || (d.score < TOP ? [TOP, `Schrik van ${STAD.naam}`] : null);
  const stand = record
    ? d.oud
      ? `Je oude record was ${d.oud} punten.`
      : 'Dit is je eerste record.'
    : `Je record staat op ${d.best} punten.`;
  toonUitslag({
    kop: record ? 'Nieuw record' : sloopRank(d.score),
    baan: `Twee minuten slopen met de ${d.type === 'mustang' ? 'Mustang' : WAGENS[d.type].naam.toLowerCase()}`,
    rijen: [
      { naam: 'Punten', tijd: d.score, ik: true },
      ...[
        ['wrak', 'Tegenstanders uitgeschakeld'],
        ['ram', 'Keer geramd'],
        ['auto', 'Auto’s'],
        ['vat', 'Olievaten'],
        ['lamp', 'Lantaarnpalen en verkeerslichten'],
        ['bord', 'Borden'],
        ['boom', 'Bomen'],
        ['klein', 'Paaltjes, bankjes en ander spul'],
      ]
        .filter(([k]) => n(k))
        .map(([k, t]) => ({ naam: t, tijd: n(k) })),
      { naam: 'Beste reeks', tijd: `${d.reeks} keer` },
    ],
    tekst: `Rang: ${sloopRank(d.score)}.${volgende ? ` Nog ${volgende[0] - d.score} punten tot ${volgende[1]}.` : ''} ${stand}`,
    knoppen: [
      ['Nog een keer', startSloopDerby],
      ['Verder rijden', null],
    ],
  });
}

export function buildSloop() {
  plus = document.createElement('div');
  plus.id = 'sloop-plus';
  plus.hidden = true;
  plus.append(document.createElement('b'), document.createElement('span'));
  document.getElementById('hud')?.append(plus);
  G.onSloopBonus = () => raak('vat'); // een olievat dat de lucht in gaat (stadextra.js)
  // een geparkeerde of rijdende auto telt één keer; hoe harder de klap, hoe meer punten
  haak('deuk', (c, n) => {
    const d = sloopDerby;
    if (
      G.gameMode !== 'sloop' ||
      !d.active ||
      !c ||
      c === sloopCar ||
      c.sderby ||
      /* tegenstanders tellen apart */ d.autos.has(c) ||
      d.vaart < 3 ||
      Math.hypot(c.x - pl.x, c.z - pl.z) > 30
    )
      return;
    d.autos.add(c);
    raak('auto', Math.round(Math.min(1, n) * 20) * 10);
  });
}
