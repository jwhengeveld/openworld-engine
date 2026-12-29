// Samen op één scherm: tikkertje met auto's voor twee tot vier spelers (splitscreen.js).
import { knopNaam } from '../../engine/kern/invoer/acties.js';
import { G } from '../../engine/kern/core.js';
import { pl, applyHandlingPreset } from '../../engine/speler/player.js';
import { startWeg } from '../../engine/wereld/net.js';
import { setWeather } from '../../engine/beeld/sky.js';
import { zetLive } from '../../engine/kern/live.js';
import { ui } from '../../engine/kern/melding.js';
import {
  buildSplitScreen,
  setSplitPlayers,
  stopSplitScreen,
  updateSplitScreen,
  splitHudUpdate,
  splitState,
  tik,
  ergensAnders,
} from './splitscreen.js';
import { LAAG } from '../deel.js';
import { beginBij } from '../start/start.js';
import { t } from './taal/index.js';

/* op een telefoon is het beeld te klein voor twee spelers en liggen de aanraakknoppen over speler 2 */
const telefoon = () => matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 600;
const teKlein = () => t('spel.samenOpEen');

export default {
  kanNiet: () => (telefoon() ? teKlein() : ''),
  get reizen() {
    return t('spel.bijTikkertjeRijd');
  }, // op de kaart niet meteen ergens heen
  regels: { autoVast: true, hud: 'race', spul: false },
  tekening: 'M3 5h18v14H3zM12 5v14M7 12h1M16 12h1',
  id: 'split',
  css: true,
  get naam() {
    return t('spel.samenOpEenScherm');
  },
  get desc() {
    return telefoon() ? teKlein() : t('spel.tikkertjeMetAutos');
  },
  bouw: buildSplitScreen,
  instellingen: [
    {
      sleutel: 'spelers',
      get naam() {
        return t('spel.metHoeveel');
      },
      std: 2,
      opties: () => [2, 3, 4].map(n => ({ w: n, t: t('spel.spelers', { n }) })),
    },
    {
      sleutel: 'duur',
      get naam() {
        return t('spel.speeltijd');
      },
      std: () => tik.duur || 120,
      opties: [1, 2, 3].map(m => ({ w: m * 60, t: `${m} min` })),
    },
    beginBij('weg'),
  ],
  start(w = {}) {
    zetLive(false);
    G.hour = 14.5;
    setWeather('helder', true);
    applyHandlingPreset('supercar');
    tik.duur = w.duur || tik.duur || 120;
    const q = startWeg();
    setSplitPlayers(w.spelers || 2, { x: q.x, z: q.z, h: q.h });
    ui.toast(
      document.querySelector('.touch')
        ? t('spel.uitlegTik', { turbo: t('spel.nitro') })
        : t('spel.uitlegToets', {
            turbo: knopNaam('KeyF') || t('spel.fOfEnter'),
            kaart: knopNaam('KeyM') || 'B',
          }),
      'mode'
    );
  },
  stop: stopSplitScreen,
  stap(dt) {
    updateSplitScreen(dt);
    splitHudUpdate();
  },
  keuzes: () => [
    {
      kop: t('spel.spelers2'),
      opties: [2, 3, 4].map(n => ({
        t: String(n),
        aan: splitState.count === n,
        f: () => setSplitPlayers(n, { x: pl.x, z: pl.z, h: pl.h }),
      })),
    },
    {
      kop: t('spel.speeltijd'),
      opties: [1, 2, 3].map(m => ({
        t: `${m} min`,
        aan: tik.duur === m * 60,
        f: () => {
          tik.duur = m * 60;
          setSplitPlayers(splitState.count, { ...tik.veld, h: pl.h });
        },
      })),
    },
    {
      kop: t('spel.speelveld'),
      opties: [
        { t: t('spel.opnieuwBeginnen'), f: () => setSplitPlayers(splitState.count, { ...tik.veld, h: pl.h }) },
        { t: t('spel.ergensAnders'), f: ergensAnders },
      ],
    },
    {
      kop: t('spel.samenKarten'),
      opties: [{ t: t('spel.naarDeKartbaan'), f: () => G.naarSpel('kart', { spelers: splitState.count }) }],
    },
  ],
  muziek: () => ({ naam: 'race', lagen: LAAG(0.9, 0.7) }),
};
