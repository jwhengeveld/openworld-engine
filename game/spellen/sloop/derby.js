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
import { t as taalT } from './taal/index.js';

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
  mustang: {
    get naam() {
      return taalT('derby.mustang');
    },
    col: [0.82, 0.22, 0.02],
    rijdt: {},
  },
  hgv: {
    get naam() {
      return taalT('derby.vrachtwagen');
    },
    col: [0.86, 0.42, 0.02],
    rijdt: { power: 0.95, topSpeed: 0.85, grip: 1.05 },
    zwaar: true,
    get tekst() {
      return taalT('derby.vrachtwagenTraagOp');
    },
  },
  brand: {
    get naam() {
      return taalT('derby.brandweerwagen');
    },
    col: [0.62, 0.012, 0.012],
    rijdt: { power: 1.2, topSpeed: 1, grip: 1.1 },
    zwaar: true,
    get tekst() {
      return taalT('derby.brandweerwagenZwaarEn');
    },
  },
};
/** wat iets oplevert: punten, wat er in beeld komt, hoe het heet als het dubbel telt, en de regel in de uitslag */
const DING = {
  get paaltje() {
    return [50, taalT('derby.paaltje'), taalT('derby.paaltjes'), 'klein'];
  },
  get bord() {
    return [100, taalT('derby.verkeersbord'), taalT('derby.borden'), 'bord'];
  },
  get naam() {
    return [100, taalT('derby.straatnaambord'), taalT('derby.borden'), 'bord'];
  },
  get prullenbak() {
    return [100, taalT('derby.prullenbak'), taalT('derby.bakken'), 'klein'];
  },
  get lamp() {
    return [150, taalT('derby.lantaarnpaal'), taalT('derby.palen'), 'lamp'];
  },
  get brandkraan() {
    return [200, taalT('derby.brandkraan'), taalT('derby.kranen'), 'klein'];
  },
  get spul() {
    return [100, taalT('derby.spullenOpStraat'), taalT('derby.spullen'), 'klein'];
  },
  get gevel() {
    return [300, taalT('derby.gevel'), taalT('derby.gevels'), 'klein'];
  },
  get boom() {
    return [200, taalT('derby.boom'), taalT('derby.bomen'), 'boom'];
  },
  get vat() {
    return [250, taalT('derby.olievat'), taalT('derby.vaten'), 'vat'];
  },
  get verkeerslicht() {
    return [300, taalT('derby.verkeerslicht'), taalT('derby.lichten'), 'lamp'];
  },
  get auto() {
    return [300, taalT('derby.auto'), taalT('derby.autos'), 'auto'];
  },
  get ram() {
    return [200, taalT('derby.tegenstanderGeramd'), taalT('derby.tegenstanders'), 'ram'];
  },
  get wrak() {
    return [2000, taalT('derby.uitgeschakeld'), taalT('derby.tegenstanders'), 'wrak'];
  },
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
  RANG = () => [
    [0, taalT('derby.brokkenpiloot')],
    [15000, taalT('derby.sloper')],
    [40000, taalT('derby.sloopkogel')],
    [70000, taalT('derby.sloopmeester')],
  ];
export function sloopRank(score) {
  return score >= TOP ? taalT('derby.schrikVan', { stad: STAD.naam }) : RANG().findLast(r => score >= r[0])[1];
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
  ui.toast(taalT('derby.ramDeAndere'), 'sderby');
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
  toonPlus(dubbel ? taalT('derby.dubbel', { wat: q[1] }) : q[1], punten);
  if (d.score > d.best) {
    if (d.oud && d.best === d.oud) {
      sfx.record?.();
      ui.toast(taalT('derby.nieuwRecord'), 'sderby-record');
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
  haak('gevelStuk', g => {
    if (G.gameMode === 'sloop' && Math.hypot(g.x - pl.x, g.z - pl.z) < 12) raak('gevel');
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
  return taalT(
    Math.abs(k) < 0.6 ? 'wijs.vooruit' : Math.abs(k) > 2.4 ? 'wijs.achter' : k > 0 ? 'wijs.links' : 'wijs.rechts',
    {
      wat: taalT(b.sderby ? 'wijs.tegenstander' : b.mesh ? 'wijs.vaten' : 'wijs.veel'),
      d: ver(bd),
    }
  );
}

/** de regel onder de stand: een tip als je even niets raakt, anders wat nu dubbel telt */
export function sloopTip() {
  const d = sloopDerby;
  if (!d.active) return '';
  return (d.loopt && d.stil > 6 && wijs()) || taalT('derby.dubbel2', { wat: dubbelNu()[2] });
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
      toonPlus(n ? String(n) : taalT('derby.start'), 0);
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
      ui.toast(taalT('derby.jeWagenStaat'), 'sderby-weg');
    }
  } else d.weg = 0;
  // vastgereden tegen een gevel of hek: na een paar tellen vanzelf rechtzetten
  d.klem = pl.mode === 'car' && v < 1.5 && (Math.abs(input.y) > 0.2 || pl.muur > 0.5) ? (d.klem || 0) + dt : 0;
  if (d.klem > 2.5) {
    d.klem = 0;
    if (G.rechtzetten?.()) ui.toast(taalT('derby.jeWagenStaatWeer'), 'sderby-weg');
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
    ui.toast(taalT('derby.nogEenHalve'), 'sderby-30');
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
  const volgende =
    RANG().find(r => r[0] > d.score) || (d.score < TOP ? [TOP, taalT('derby.schrikVan', { stad: STAD.naam })] : null);
  const stand = record
    ? d.oud
      ? taalT('derby.jeOudeRecord', { n: d.oud })
      : taalT('derby.ditIsJe')
    : taalT('derby.jeRecordStaat', { n: d.best });
  toonUitslag({
    kop: record ? taalT('derby.nieuwRecord') : sloopRank(d.score),
    baan:
      d.type === 'mustang'
        ? taalT('derby.metMustang')
        : taalT('derby.tweeMinuten', { wagen: WAGENS[d.type].naam.toLowerCase() }),
    meta: { punten: d.score },
    rijen: [
      { naam: taalT('derby.punten'), tijd: d.score, ik: true },
      ...[
        ['wrak', taalT('derby.tegenstandersUitgeschakeld')],
        ['ram', taalT('derby.keerGeramd')],
        ['auto', taalT('derby.autos2')],
        ['vat', taalT('derby.olievaten')],
        ['lamp', taalT('derby.lantaarnpalenEnVerkeerslichten')],
        ['bord', taalT('derby.borden2')],
        ['boom', taalT('derby.bomen2')],
        ['klein', taalT('derby.paaltjesBankjesEn')],
      ]
        .filter(([k]) => n(k))
        .map(([k, t]) => ({ naam: t, tijd: n(k) })),
      { naam: taalT('derby.besteReeks'), tijd: taalT('derby.keer', { n: d.reeks }) },
    ],
    tekst: [
      taalT('derby.rang', { rang: sloopRank(d.score) }),
      volgende && taalT('derby.totVolgende', { n: volgende[0] - d.score, rang: volgende[1] }),
      stand,
    ]
      .filter(Boolean)
      .join(' '),
    knoppen: [
      [taalT('derby.nogEenKeer'), startSloopDerby],
      [taalT('derby.verderRijden'), null],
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
