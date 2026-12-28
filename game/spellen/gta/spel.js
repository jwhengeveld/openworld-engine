// De geheime modus: de hele stad zonder regels, met wapens (../actie/combat.js) en politie die je achternazit (../actie/politie.js). Gaat alleen open met de code.
import { STAD } from '../../engine/kern/stad.js'; import { G, ground } from '../../engine/kern/core.js'; import { START, pl, leave, enterCar } from '../../engine/speler/player.js';
import { cars, makeCar } from '../../engine/leven/actors.js'; import { ui } from '../../engine/kern/melding.js';
import { resetCombat, selectWeapon, combat } from '../actie/combat.js'; import { politieKeus } from '../deel.js';

export default {
  id: 'gta', geheim: true, politie: true, hp: true, naam: `GTA ${STAD.naam}`, desc: 'De hele stad, zonder regels.',
  start() { if (pl.mode === 'tram' || pl.mode === 'plane') leave(true); resetCombat(true); selectWeapon(0); ui.toast('Rechts klikken is richten, links schieten. R herlaadt, 4 tot en met 0 kiest een wapen', 'mode'); },
  stand: () => ({ rij: [['Schoten', combat.shots], ['Explosies', combat.explosions]] }),
  /** gewond: even later sta je weer in het centrum */
  neer(reden) { ui.toast(`Je bent gewond${reden ? ': ' + reden : ''}. Je begint weer in het centrum`, 'gtadown'); setTimeout(() => { if (G.gameMode !== 'gta') return; resetCombat(true); if (pl.mode !== 'walk') leave(true); Object.assign(pl, { x: START[0], z: START[1], y: ground(...START).h, vx: 0, vz: 0, vy: 0 }); }, 2200); },
  keuzes: () => [{ kop: 'Snel regelen', opties: [{ t: 'Sportauto', f: () => { const c = makeCar({ type: 'mustang', col: [.78, .03, .03], x: pl.x + 2, z: pl.z + 2, y: ground(pl.x, pl.z, 2.5).h, h: pl.h, state: 'park', gestolen: true }); cars.add(c); enterCar(c); pl.fp = false; } }, { t: 'Genezen', f: () => { combat.hp = combat.maxHp; } }] }, politieKeus()],
};
