// Slopen: twee minuten lang zo veel mogelijk omverrijden (derby.js; wat er omvalt en breekt regelt engine/effect/sloop.js).
import { G } from '../../engine/kern/core.js'; import { applyHandlingPreset } from '../../engine/speler/player.js'; import { setWeather } from '../../engine/beeld/sky.js'; import { zetLive } from '../../engine/kern/live.js';
import { resetCombat, selectWeapon } from '../actie/combat.js'; import { buildSloop, startSloopDerby, stopSloopDerby, updateSloopDerby, sloopDerby, switchSloopVehicle, sloopRank } from './derby.js'; import { klok, LAAG, politieKeus } from '../deel.js';

export default {
  id: 'sloop', naam: 'Slopen', desc: 'Rijd in twee minuten zo veel mogelijk omver. Hoe sneller achter elkaar, hoe meer punten.',
  bouw: buildSloop,
  start() { zetLive(false); G.hour = 16.5; setWeather('helder', true); applyHandlingPreset('supercar'); resetCombat(true); selectWeapon(3); startSloopDerby(); },
  stop: stopSloopDerby,
  stap: dt => updateSloopDerby(dt),
  stand() { const d = sloopDerby, uit = d.timeLeft <= 0; return { groot: d.score, eenheid: 'punten', t: uit ? 'Tijd is om' : d.combo > 1 ? `${d.combo} keer zoveel` : sloopRank(d.score), toets: uit ? ['I', 'Nog een keer'] : null, rechts: { groot: klok(d.timeLeft), s: d.best ? `Record ${d.best}` : '' } }; },
  keuzes: () => [{ kop: 'Ronde', opties: [{ t: 'Opnieuw beginnen', f: () => G.switchMode('sloop') }] }, { kop: 'Wagen', opties: [['mustang', 'Mustang'], ['hgv', 'Vrachtwagen'], ['brand', 'Brandweerwagen']].map(([id, t]) => ({ t, f: () => switchSloopVehicle(id) })) }, politieKeus()],
  muziek() { const s = sloopDerby; return s.active && s.timeLeft > 0 ? { naam: 'race', lagen: LAAG(1, .9, s.timeLeft < 25 || s.combo > 3 ? .95 : 0), tempo: s.timeLeft < 15 ? 1.06 : 1 } : { naam: 'race', lagen: LAAG(.5) }; },
  hulp: m => m === 'car' ? [['Nitro', 'Shift'], ['Driften', 'Spatie'], ['Auto rechtzetten', 'K'], ['Opnieuw', 'I']] : null,
};
