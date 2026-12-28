// Zombies: golf na golf overleven in een donkere, verlaten stad (zombies.js; de wapens staan in ../actie/combat.js). Alleen voor volwassenen, achter de poort.
import { G } from '../../engine/kern/core.js'; import { pl, leave } from '../../engine/speler/player.js'; import { ruimVerkeer } from '../../engine/leven/actors.js'; import { setWeather } from '../../engine/beeld/sky.js'; import { zetLive } from '../../engine/kern/live.js'; import { sfx } from '../../engine/geluid/audio.js';
import { resetCombat, selectWeapon } from '../actie/combat.js'; import { buildZombies, startZombies, stopZombies, updateZombies, zombieState, zombieMarkers, spawnZombieCar, zombieDruk } from './zombies.js'; import { LAAG, dicht } from '../deel.js';

export default {
  id: 'zombie', hp: true, merk: '18+', naam: 'Zombies', desc: 'Overleef golf na golf in een donkere, verlaten stad. Alleen voor volwassenen.',
  bouw: buildZombies,
  start() { if (pl.mode === 'tram' || pl.mode === 'plane') leave(true); zetLive(false); G.hour = 23.6; setWeather('mist', true); G.crowd = 0; G.geenBurgers = true; ruimVerkeer(); G.leegOV?.(); resetCombat(true); selectWeapon(1); startZombies(); },
  stop: stopZombies,
  stap: (dt, cam) => updateZombies(dt, cam),
  markers: zombieMarkers,
  stand() { const z = zombieState; return { groot: z.wave, eenheid: 'e golf', t: z.gameOver ? 'Je bent gegrepen' : z.pauze > 0 ? `Volgende golf over ${Math.ceil(z.pauze)} s` : `Nog ${z.remaining} zombies`, rij: [['Verslagen', z.kills], ['Hoofdschoten', z.koppen], ['Beste golf', z.bestWave]], toets: z.gameOver ? ['R', 'Opnieuw proberen'] : null }; },
  neer() { zombieState.gameOver = true; sfx.verloren(); G.big?.('Gegrepen', `Golf ${zombieState.wave}, ${zombieState.kills} zombies verslagen. Druk op R voor een nieuwe poging`, 'zombie'); },
  keuzes: () => [{ kop: 'Hulp', opties: [zombieState.gameOver ? { t: 'Opnieuw proberen', f: () => G.switchMode('zombie') } : { t: 'Pantserwagen laten komen', f: () => spawnZombieCar() }] }],
  muziek() { const z = zombieState; if (z.gameOver) return { naam: 'zombie', lagen: LAAG(1) }; const d = zombieDruk(); return { naam: 'zombie', lagen: LAAG(1, z.pauze > 0 ? .25 : .45 + .55 * d, z.pauze > 0 ? 0 : dicht(d + (z.wave - 1) * .08, .35, .75)), tempo: 1 + Math.min(.10, (z.wave - 1) * .015) }; },
};
