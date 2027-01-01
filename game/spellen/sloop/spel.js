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
import { t } from './taal/index.js';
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
  get reizen() {
    return t('spel.tijdensHetSlopen');
  }, // op de kaart niet meteen ergens heen
  regels: { autoVast: true, nitroTempo: 1, nitroVol: true, hud: 'race', breekt: true },
  tekening: 'M3 21h18M5 21V9h8v12M8 12h2M8 16h2M13 4l6 5M19 9a2.5 2.5 0 1 0 .1 0',
  id: 'sloop',
  get naam() {
    return t('spel.slopen');
  },
  get desc() {
    return t('spel.ramInTwee');
  },
  css: true,
  bouw: buildSloop,
  instellingen: [
    {
      sleutel: 'wagen',
      get naam() {
        return t('spel.wagen');
      },
      std: () => sloopDerby.type,
      opties: () =>
        Object.entries(WAGENS).map(([w, q]) => ({
          w,
          t: q.naam,
          kleur: Array.isArray(q.col) ? hex(q.col) : undefined,
        })),
    },
    {
      ...beginBij('weg', { gewoon: () => t('spel.gewoon') }),
      get naam() {
        return t('spel.buurt');
      },
    },
    politie(() => (G.set.politie === false ? 'uit' : 'aan')),
  ],
  record: () => (sloopDerby.best ? t('spel.recordPunten', { n: sloopDerby.best }) : ''),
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
      eenheid: t('spel.punten'),
      t: uit
        ? t('spel.tijdIsOm')
        : d.aftel > 0
          ? t('spel.klaarVoorDe')
          : d.combo > 1
            ? t('spel.keerZoveel', { n: d.combo })
            : sloopRank(d.score),
      s: sloopTip(),
      balk: d.active && d.combo > 1 ? { naam: t('spel.reeks'), p: d.comboT / 4.5 } : null,
      toets: uit ? ['I', t('derby.nogEenKeer')] : vast ? ['K', t('spel.zetDeAuto')] : null,
      rechts: { groot: klok(Math.ceil(d.timeLeft)), s: d.best ? t('spel.record', { n: d.best }) : '' },
    };
  },
  markers: sloopPunten,
  keuzes: () => [
    {
      kop: t('spel.ronde'),
      opties: [
        { t: t('spel.opnieuwBeginnen'), f: () => G.switchMode('sloop') },
        { t: t('spel.autoRechtzetten'), f: () => autoHerstel() },
      ],
    },
    {
      kop: t('spel.wagen'),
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
          [t('spel.nitro'), 'Shift'],
          [t('spel.driften'), 'Spatie'],
          [t('spel.autoRechtzetten'), 'K'],
          [t('spel.andereWagen'), 'I'],
        ]
      : null,
};
