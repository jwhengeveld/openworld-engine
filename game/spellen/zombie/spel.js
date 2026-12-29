// Zombies: golf na golf overleven in een donkere, verlaten stad (zombies.js; de wapens staan in ../actie/combat.js). Alleen voor volwassenen, achter de poort.
import { G } from '../../engine/kern/core.js';
import { pl, leave } from '../../engine/speler/player.js';
import { ruimVerkeer } from '../../engine/leven/actors.js';
import { setWeather } from '../../engine/beeld/sky.js';
import { zetLive } from '../../engine/kern/live.js';
import { resetCombat, selectWeapon } from '../actie/combat.js';
import {
  buildZombies,
  startZombies,
  stopZombies,
  updateZombies,
  zombieState,
  zombieMarkers,
  spawnZombieCar,
  zombieDruk,
  gegrepen,
  kistWaar,
  kies,
} from './zombies.js';
import { LAAG, dicht } from '../deel.js';
import { WEAPONS } from '../actie/wapens.js';
import { WIE, beginBij } from '../start/start.js';

export default {
  reizen: 'Tussen de zombies ga je er zelf heen.', // op de kaart niet meteen ergens heen
  tekening: 'M15 4a8 8 0 1 0 5 12A7 7 0 0 1 15 4z',
  id: 'zombie',
  hp: true,
  merk: '18+',
  css: true,
  naam: 'Zombies',
  desc: 'Overleef golf na golf in een donkere, verlaten stad. Alleen voor volwassenen.',
  bouw: buildZombies,
  vasteSfeer: true /* het is hier altijd nacht */,
  instellingen: [
    { sleutel: 'wapen', naam: 'Waarmee begin je?', std: 1, opties: () => WEAPONS.map((q, i) => ({ w: i, t: q.naam })) },
    beginBij('voet'),
    WIE,
  ],
  record: () => (zombieState.bestWave ? `Beste golf: ${zombieState.bestWave}` : ''),
  start(w = {}) {
    if (pl.mode === 'tram' || pl.mode === 'plane') leave(true);
    zetLive(false);
    G.hour = 23.6;
    setWeather('mist', true);
    G.crowd = 0;
    G.geenBurgers = true;
    ruimVerkeer();
    resetCombat(true);
    selectWeapon(w.wapen ?? 1);
    startZombies();
  },
  stop: stopZombies,
  stap: (dt, cam) => updateZombies(dt, cam),
  markers: zombieMarkers,
  stand() {
    const z = zombieState,
      B = z.baas;
    return {
      groot: z.wave,
      eenheid: 'e golf',
      t: z.gameOver
        ? 'Je bent gegrepen'
        : z.pauze > 0
          ? `Volgende golf over ${Math.ceil(z.pauze)} s`
          : `Nog ${z.remaining} zombies`,
      s: z.pauze > 0 && !z.gameOver && kistWaar() ? `Voorraadkist ${kistWaar()}` : undefined,
      balk: B && !B.dead && !z.gameOver ? { naam: 'De grote', p: B.hp / B.maxHp, kl: '#ffb020' } : undefined,
      rij: [
        ['Verslagen', z.kills],
        ['Hoofdschoten', z.koppen],
        ['Beste golf', z.bestWave],
        ...(z.reeks >= 4 ? [['Reeks', `geld × ${Math.min(4, 1 + ((z.reeks / 4) | 0))}`]] : []),
      ],
      toets: z.gameOver ? ['R', 'Opnieuw proberen'] : null,
    };
  },
  neer: gegrepen,
  keuzes: () => {
    const z = zombieState,
      o = [];
    if (z.gameOver) o.push({ t: 'Opnieuw proberen', f: () => G.switchMode('zombie') });
    else {
      if (z.wagen) o.push({ t: 'Pantserwagen laten komen', f: () => spawnZombieCar() });
      if (z.pauze > 0)
        o.push({
          t: 'Volgende golf nu',
          f: () => {
            z.pauze = 0.01;
          },
        });
      if (!o.length) o.push({ t: 'Pantserwagen komt weer na deze golf', f() {} });
    }
    return [
      ...(z.keus ? [{ kop: 'Kies een voordeel', opties: z.keus.map((k, i) => ({ t: k[0], f: () => kies(i) })) }] : []),
      { kop: 'Hulp', opties: o },
    ];
  },
  muziek() {
    const z = zombieState;
    if (z.gameOver) return { naam: 'zombie', lagen: LAAG(1) };
    const d = zombieDruk();
    return {
      naam: 'zombie',
      lagen: LAAG(
        1,
        z.pauze > 0 ? 0.25 : 0.45 + 0.55 * d,
        z.pauze > 0 ? 0 : dicht(d + (z.wave - 1) * 0.08, 0.35, 0.75)
      ),
      tempo: 1 + Math.min(0.1, (z.wave - 1) * 0.015),
    };
  },
};
