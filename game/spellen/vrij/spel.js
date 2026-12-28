// Rondlopen: het vrije spel. Loop, fiets of rijd door de stad, zoek de gouden sterren (sterren.js) en neem opdrachten aan (../missies.js).
import { STAD } from '../../engine/kern/stad.js'; import { telwoord } from '../deel.js'; import { pl, leave, applyHandlingPreset } from '../../engine/speler/player.js'; import { ui } from '../../engine/kern/melding.js';
import { buildSterren, startVrijStars, stopVrijStars, updateVrijStars, vrijMarkers, vrijState, richting, wijsWeg, wijst, wijsAf, volgendeRonde, opnieuwZoeken } from './sterren.js';
import { activeMissie, triggerMissie, stopMissie } from '../missies.js';

export default {
  id: 'vrij', naam: 'Rondlopen', desc: `Loop, fiets of rijd door heel ${STAD.naam}. ${STAD.sterren?.length ? `Zoek de ${telwoord(STAD.sterren.length)} gouden sterren, ontdek` : 'Ontdek'}${STAD.plekken?.length ? ' bekende plekken' : ' de stad'} of neem onderweg een opdracht aan.`,
  css: true, bouw: buildSterren,
  start() {
    if (pl.mode === 'tram' || pl.mode === 'plane') leave(true); applyHandlingPreset('standaard'); startVrijStars();
    if (vrijState.total) ui.toast(vrijState.found && !vrijState.klaar ? `Je hebt ${vrijState.found} van ${vrijState.total} sterren. Zoek verder` : 'Zoek de gouden sterren. Linksboven zie je waar de volgende ligt', 'mode');
  },
  stop() { stopVrijStars(); if (activeMissie()) stopMissie(); },
  stap: dt => updateVrijStars(dt),
  markers: vrijMarkers,
  stand: () => vrijState.total ? { icoon: 'ster', groot: vrijState.found, eenheid: `van ${vrijState.total} sterren`, s: vrijState.klaar ? 'Ronde klaar. Nieuwe ronde bij Keuzes' : richting() } : null,
  keuzes: () => [
    { kop: 'Sterren', opties: [
      ...(vrijState.klaar ? [{ t: 'Volgende ronde', f: () => volgendeRonde() }] : [wijst() ? { t: 'Wegwijzer uit', f: () => wijsAf() } : { t: 'Wijs de weg naar de volgende ster', f: () => wijsWeg() }]),
      { t: 'Ronde opnieuw beginnen', f: () => opnieuwZoeken() },
    ] },
    { kop: 'Opdrachten', opties: [activeMissie() ? { t: 'Opdracht stoppen', f: () => stopMissie('Opdracht gestopt') } : { t: 'Neem een opdracht aan', f: () => triggerMissie() }] },
  ],
};
