// Slopen: twee minuten lang zo veel mogelijk omverrijden (derby.js; wat er omvalt en breekt regelt engine/effect/sloop.js).
import { G } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { setWeather } from '../../engine/beeld/sky.js';
import { zetLive } from '../../engine/kern/live.js';
import {
  buildSloop,
  startSloopDerby,
  stopSloopDerby,
  updateSloopDerby,
  sloopDerby,
  switchSloopVehicle,
  sloopRank,
  sloopTip,
  sloopPunten,
  WAGENS,
} from './derby.js';
import { klok, LAAG, politieKeus } from '../deel.js';
import { autoHerstel } from '../stadextra.js';
import { setPolitieEnabled } from '../actie/politie.js';
import { politie, beginBij } from '../start/start.js';
const hex = c =>
  '#' +
  c
    .map(v =>
      Math.round(Math.pow(v, 1 / 2.2) * 255)
        .toString(16)
        .padStart(2, '0')
    )
    .join('');

export default {
  reizen: 'Tijdens het slopen rijd je er zelf heen.', // op de kaart niet meteen ergens heen
  regels: { autoVast: true, nitroTempo: 1, nitroVol: true, hud: 'race' },
  tekening: 'M3 21h18M5 21V9h8v12M8 12h2M8 16h2M13 4l6 5M19 9a2.5 2.5 0 1 0 .1 0',
  id: 'sloop',
  naam: 'Slopen',
  desc: 'Ram in twee minuten de tegenstanders in de prak en rijd alles omver. Hoe sneller achter elkaar, hoe meer punten.',
  css: true,
  bouw: buildSloop,
  instellingen: [
    {
      sleutel: 'wagen',
      naam: 'Wagen',
      std: () => sloopDerby.type,
      opties: () =>
        Object.entries(WAGENS).map(([w, q]) => ({
          w,
          t: q.naam,
          kleur: Array.isArray(q.col) ? hex(q.col) : undefined,
        })),
    },
    beginBij('weg', { naam: 'Slopen in de buurt van' }),
    politie(() => (G.set.politie === false ? 'uit' : 'aan')),
  ],
  record: () => (sloopDerby.best ? `Record: ${sloopDerby.best} punten` : ''),
  start(w = {}) {
    zetLive(false);
    G.hour = 16.5;
    setWeather('helder', true);
    if (w.politie) setPolitieEnabled(w.politie === 'aan');
    if (w.wagen) sloopDerby.type = w.wagen;
    startSloopDerby();
  },
  stop: stopSloopDerby,
  stap: dt => updateSloopDerby(dt),
  stand() {
    const d = sloopDerby,
      uit = d.timeLeft <= 0,
      vast = d.active && pl.muur > 1.5;
    return {
      groot: d.score,
      eenheid: 'punten',
      t: uit
        ? 'Tijd is om'
        : d.aftel > 0
          ? 'Klaar voor de start'
          : d.combo > 1
            ? `${d.combo} keer zoveel`
            : sloopRank(d.score),
      s: sloopTip(),
      balk: d.active && d.combo > 1 ? { naam: 'Reeks', p: d.comboT / 4.5 } : null,
      toets: uit ? ['I', 'Nog een keer'] : vast ? ['K', 'Zet de auto recht'] : null,
      rechts: { groot: klok(Math.ceil(d.timeLeft)), s: d.best ? `Record ${d.best}` : '' },
    };
  },
  markers: sloopPunten,
  keuzes: () => [
    {
      kop: 'Ronde',
      opties: [
        { t: 'Opnieuw beginnen', f: () => G.switchMode('sloop') },
        { t: 'Auto rechtzetten', f: () => autoHerstel() },
      ],
    },
    {
      kop: 'Wagen',
      opties: Object.entries(WAGENS).map(([id, w]) => ({
        t: w.naam,
        aan: sloopDerby.type === id,
        f: () => switchSloopVehicle(id),
      })),
    },
    politieKeus(),
  ],
  muziek() {
    const s = sloopDerby;
    return s.active && s.timeLeft > 0
      ? {
          naam: 'race',
          lagen: LAAG(1, 0.9, s.timeLeft < 25 || s.combo > 3 ? 0.95 : 0),
          tempo: s.timeLeft < 15 ? 1.06 : 1,
        }
      : { naam: 'race', lagen: LAAG(0.5) };
  },
  hulp: m =>
    m === 'car'
      ? [
          ['Nitro', 'Shift'],
          ['Driften', 'Spatie'],
          ['Auto rechtzetten', 'K'],
          ['Andere wagen', 'I'],
        ]
      : null,
};
