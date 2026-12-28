// Rondlopen: het vrije spel. Loop, fiets of rijd door de stad, zoek de gouden sterren (sterren.js) en neem opdrachten aan (../missies.js).
import { STAD } from '../../engine/kern/stad.js'; import { telwoord } from '../deel.js'; import { pl, leave, place, applyHandlingPreset } from '../../engine/speler/player.js'; import { ui } from '../../engine/kern/melding.js';
import { nearest } from '../../engine/wereld/net.js'; import { S } from '../../engine/kern/voortgang.js'; import { PLACES, game, goTo, setWay } from '../game.js'; import { zorgPlekken } from './ontdek.js';
import { buildSterren, startVrijStars, stopVrijStars, updateVrijStars, vrijMarkers, vrijState, richting, wijsWeg, wijst, wijsAf, volgendeRonde, opnieuwZoeken, waarheen } from './sterren.js';
import { activeMissie, triggerMissie, stopMissie } from '../missies.js';

const gevonden = () => PLACES.filter(p => S.found.includes(p[0])), onbekend = () => PLACES.filter(p => !S.found.includes(p[0]));
const afstand = p => Math.hypot(p[2] - pl.x, p[3] - pl.z);
let lijst = false; // de la: de ontdekte plekken uitgeklapt
/** erheen springen: op de weg of het pad bij de plek, met de auto of fiets achtergelaten */
function spring(p) {
  if (game.job || activeMissie()) return ui.toast('Rond eerst je opdracht af', 'spring');
  setWay(null); const q = nearest(p[2], p[3], k => k >= 3, 90); place(q?.x ?? p[2], q?.z ?? p[3], q?.h); ui.toast(p[1], 'spring');
}
function plekKeuzes() {
  if (!PLACES.length) return [];
  const o = [], rest = onbekend().sort((a, b) => afstand(a) - afstand(b)), al = gevonden().sort((a, b) => a[1].localeCompare(b[1], 'nl'));
  if (rest.length) o.push({ t: 'Wijs de weg naar iets nieuws', f: () => { goTo(rest[0][2], rest[0][3], 1); ui.toast('De weg naar een onbekende plek staat aan', 'plekweg'); } });
  if (al.length) o.push({ t: lijst ? 'Lijst sluiten' : `Spring naar een plek (${al.length})`, blijf: true, f: () => { lijst = !lijst; } });
  if (lijst) for (const p of al) o.push({ t: p[1], f: () => { lijst = false; spring(p); } });
  return [{ kop: `Plekken: ${al.length} van ${PLACES.length}`, opties: o }];
}
/** staat er niets bij de sterren, dan de dichtstbijzijnde plek die je nog niet kent */
function plekRegel() { const p = onbekend().sort((a, b) => afstand(a) - afstand(b))[0]; return p ? `Nieuwe plek: ${waarheen(p[2], p[3])}` : ''; }

export default {
  id: 'vrij', naam: 'Rondlopen', desc: `Loop, fiets of rijd door heel ${STAD.naam}. ${STAD.sterren?.length ? `Zoek de ${telwoord(STAD.sterren.length)} gouden sterren, ontdek` : 'Ontdek'}${STAD.plekken?.length ? ' bekende plekken' : ' de stad'} of neem onderweg een opdracht aan.`,
  css: true, bouw: buildSterren,
  start() {
    if (pl.mode === 'tram' || pl.mode === 'plane') leave(true); applyHandlingPreset('standaard'); startVrijStars(); lijst = false; zorgPlekken();
    if (vrijState.total) ui.toast(vrijState.found && !vrijState.klaar ? `Je hebt ${vrijState.found} van ${vrijState.total} sterren. Zoek verder` : 'Zoek de gouden sterren en ontdek nieuwe plekken. Linksboven zie je waar ze liggen', 'mode');
  },
  stop() { stopVrijStars(); if (activeMissie()) stopMissie(); },
  stap: dt => updateVrijStars(dt),
  markers: vrijMarkers,
  stand() {
    const n = PLACES.length, rij = n ? [['Plekken', `${gevonden().length} van ${n}`]] : undefined;
    if (!vrijState.total) return n ? { groot: gevonden().length, eenheid: `van ${n} plekken`, s: plekRegel() } : null;
    return { icoon: 'ster', groot: vrijState.found, eenheid: `van ${vrijState.total} sterren`, s: vrijState.klaar ? plekRegel() || 'Ronde klaar. Nieuwe ronde bij Keuzes' : richting(), rij };
  },
  keuzes: () => [
    { kop: 'Sterren', opties: [
      ...(vrijState.klaar ? [{ t: 'Volgende ronde', f: () => volgendeRonde() }] : [wijst() ? { t: 'Wegwijzer uit', f: () => wijsAf() } : { t: 'Wijs de weg naar de volgende ster', f: () => wijsWeg() }]),
      { t: 'Ronde opnieuw beginnen', f: () => opnieuwZoeken() },
    ] },
    ...plekKeuzes(),
    { kop: 'Opdrachten', opties: [activeMissie() ? { t: 'Opdracht stoppen', f: () => stopMissie('Opdracht gestopt') } : { t: 'Neem een opdracht aan', f: () => triggerMissie() }] },
  ],
};
