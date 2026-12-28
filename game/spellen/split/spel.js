// Samen op één scherm: tikkertje met auto's voor twee tot vier spelers (splitscreen.js).
import { G } from '../../engine/kern/core.js'; import { pl, applyHandlingPreset } from '../../engine/speler/player.js'; import { startWeg } from '../../engine/wereld/net.js';
import { setWeather } from '../../engine/beeld/sky.js'; import { zetLive } from '../../engine/kern/live.js'; import { ui } from '../../engine/kern/melding.js';
import { buildSplitScreen, setSplitPlayers, stopSplitScreen, updateSplitScreen, splitHudUpdate, splitState } from './splitscreen.js'; import { LAAG } from '../deel.js';

export default {
  id: 'split', naam: 'Samen op één scherm', desc: 'Tikkertje met auto’s voor twee, drie of vier spelers, op één toetsenbord of met controllers. Wie het kortst hem is, wint.',
  bouw: buildSplitScreen,
  start() { zetLive(false); G.hour = 14.5; setWeather('helder', true); applyHandlingPreset('supercar'); const q = startWeg(); setSplitPlayers(2, { x: q.x, z: q.z, h: q.h }); ui.toast('Speler 1 rijdt met WASD, 2 met de pijltjes, 3 met IJKL en 4 met de cijfers. Controllers werken ook', 'mode'); },
  stop: stopSplitScreen,
  stap(dt) { updateSplitScreen(dt); splitHudUpdate(null); },
  keuzes: () => [{ kop: 'Spelers', opties: [2, 3, 4].map(n => ({ t: String(n), aan: splitState.count === n, f: () => setSplitPlayers(n, { x: pl.x, z: pl.z, h: pl.h }) })) }, { kop: 'Samen karten', opties: [{ t: 'Naar de kartbaan', f: () => G.naarSpel('kart', { spelers: splitState.count }) }] }],
  muziek: () => ({ naam: 'race', lagen: LAAG(.9, .7) }),
};
