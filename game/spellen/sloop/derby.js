// Slopen: twee minuten lang zo veel mogelijk omverrijden; hoe sneller achter elkaar, hoe meer punten.
import { STAD, sleutel, leesOud } from '../../engine/kern/stad.js';
import { G, ground } from '../../engine/kern/core.js';
import { cars, makeCar } from '../../engine/leven/actors.js';
import { startWeg } from '../../engine/wereld/net.js';
import { pl, enterCar } from '../../engine/speler/player.js';
import { toonUitslag, sluitUitslag } from '../uitslag.js'; import { sloopStats } from '../../engine/effect/sloop.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { spawnDerbyVaten, clearDerbyVaten } from '../stadextra.js';

export const sloopDerby = {
  active: false,
  timeLeft: 120,
  score: 0,
  combo: 1,
  comboT: 0,
  lastTotal: 0,
  best: +(leesOud('sloop-best', 'nieuwegein-sloop-best') || 0),
};

let sloopCar = null;

export function switchSloopVehicle(type = 'mustang') {
  if (!sloopDerby.active) return;
  const x = pl.x, z = pl.z, h = pl.h;
  if (sloopCar) { if (pl.car === sloopCar) { sloopCar.driven = false; pl.car = null; pl.mode = 'walk'; } cars.del(sloopCar); }
  const col = type === 'brand' ? [.62, .012, .012] : type === 'hgv' ? [.86, .42, .02] : [.82, .22, .02];
  sloopCar = makeCar({ type, col, x, z, y: ground(x, z, 2.5).h, h, state: 'park', gestolen: true });
  cars.add(sloopCar);
  enterCar(sloopCar);
  pl.fp = false;
  pl.nitro = 1;
}

export function sloopRank(score) {
  return score >= 5000 ? 'LEGENDARISCH' : score >= 2500 ? `${STAD.naam} Ramp` : score >= 1000 ? 'Sloopkogel' : 'Sloper';
}

export function startSloopDerby() {
  stopSloopDerby();
  sloopDerby.active = true;
  sloopDerby.timeLeft = 120;
  sloopDerby.score = 0;
  sloopDerby.combo = 1;
  sloopDerby.comboT = 0;
  sloopDerby.lastTotal = sloopStats.totaal; sloopDerby.begin = { ...sloopStats }; sloopDerby.reeks = 1; sloopDerby.autos = new Set(); sloopDerby.oud = sloopDerby.best;

  const q = startWeg();
  sloopCar = makeCar({ type: 'mustang', col: [.82, .22, .02], x: q.x, z: q.z, y: ground(q.x, q.z, 2.5).h, h: q.h, state: 'park', gestolen: true });
  cars.add(sloopCar);
  enterCar(sloopCar);
  pl.fp = false;
  pl.nitro = 1;
  spawnDerbyVaten();
  ui.toast('Je hebt twee minuten. De nitro raakt niet op en je hebt een raketwerper en granaten', 'sderby');
}

export function stopSloopDerby() {
  sluitUitslag();
  sloopDerby.active = false;
  clearDerbyVaten();
  if (sloopCar) { if (pl.car === sloopCar) { sloopCar.driven = false; pl.car = null; pl.mode = 'walk'; pl.show = true; } cars.del(sloopCar); sloopCar = null; }
}

export function addSloopScore(pts) {
  if (!sloopDerby.active) return;
  sloopDerby.comboT = 4.5;
  sloopDerby.score += Math.round(pts * sloopDerby.combo);
  sloopDerby.combo = Math.min(10, sloopDerby.combo + 1); sloopDerby.reeks = Math.max(sloopDerby.reeks, sloopDerby.combo);
  if (sloopDerby.score > sloopDerby.best) {
    sloopDerby.best = sloopDerby.score;
    try { localStorage.setItem(sleutel('sloop-best'), String(sloopDerby.best)); } catch {}
  }
}

export function updateSloopDerby(dt) {
  if (!sloopDerby.active) return;
  pl.nitro = 1;
  sloopDerby.timeLeft = Math.max(0, sloopDerby.timeLeft - dt);
  if (sloopDerby.comboT > 0) {
    sloopDerby.comboT -= dt;
    if (sloopDerby.comboT <= 0) sloopDerby.combo = 1;
  }
  const d = sloopStats.totaal - sloopDerby.lastTotal;
  if (d > 0) {
    sloopDerby.lastTotal = sloopStats.totaal;
    addSloopScore(d * 100);
  }
  if (sloopDerby.timeLeft <= 0) {
    sloopDerby.active = false;
    sfx.win?.();
    const d = sloopDerby, b = d.begin, n = k => sloopStats[k] - b[k], record = d.score > d.oud && d.score > 0;
    toonUitslag({ kop: record ? 'Nieuw record' : sloopRank(d.score), baan: 'Twee minuten slopen', rijen: [{ naam: 'Punten', tijd: d.score, ik: true }, { naam: 'Auto’s geramd', tijd: d.autos.size }, { naam: 'Lantaarnpalen', tijd: n('lamp') }, { naam: 'Verkeersborden', tijd: n('bord') }, { naam: 'Andere dingen omver', tijd: Math.max(0, n('totaal') - n('lamp') - n('bord')) }, { naam: 'Beste reeks', tijd: `${d.reeks} keer` }], tekst: record ? (d.oud ? `Je oude record was ${d.oud} punten.` : 'Dit is je eerste record. Sloop snel achter elkaar door, dan telt alles dubbel, driedubbel en meer.') : `Je record staat op ${d.best} punten. Sloop snel achter elkaar door, dan telt alles dubbel, driedubbel en meer.`, knoppen: [['Nog een keer', startSloopDerby], ['Verder rijden', null]] });
  }
}

/** botsingen en omvergereden spullen tellen mee zolang de ronde loopt */
export function buildSloop() {
  G.onSloopBonus = n => addSloopScore(n * 100);
  G.onDeuk = (c, n) => { if (G.gameMode === 'sloop') { if (c && c !== pl.car) sloopDerby.autos?.add(c); addSloopScore(Math.ceil(n * 20) * 10); } }; // hoe harder de klap, hoe meer punten
}
