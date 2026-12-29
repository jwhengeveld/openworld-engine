// Samen op één scherm: tikkertje met auto's voor twee tot vier spelers (splitscreen.js).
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

/* op een telefoon is het beeld te klein voor twee spelers en liggen de aanraakknoppen over speler 2 */
const telefoon = () => matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 600;
const TE_KLEIN =
  'Samen op één scherm kan op een tablet, computer of tv. Op een telefoon is het beeld te klein voor twee spelers.';

export default {
  kanNiet: () => (telefoon() ? TE_KLEIN : ''),
  reizen: 'Bij tikkertje rijd je er zelf heen.', // op de kaart niet meteen ergens heen
  regels: { autoVast: true, hud: 'race', spul: false },
  tekening: 'M3 5h18v14H3zM12 5v14M7 12h1M16 12h1',
  id: 'split',
  css: true,
  naam: 'Samen op één scherm',
  desc: telefoon()
    ? TE_KLEIN
    : 'Tikkertje met auto’s voor twee, drie of vier spelers, op één toetsenbord of met controllers. Tik een ander en die is hem. Wie het kortst hem was, wint.',
  bouw: buildSplitScreen,
  instellingen: [
    { sleutel: 'spelers', naam: 'Met hoeveel?', std: 2, opties: [2, 3, 4].map(n => ({ w: n, t: `${n} spelers` })) },
    {
      sleutel: 'duur',
      naam: 'Speeltijd',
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
      'Tikkertje: rijd tegen een ander aan en die is hem. ' +
        (document.querySelector('.touch') ? 'Nitro' : 'F of Enter') +
        ' geeft turbo' +
        (document.querySelector('.touch') ? '' : '. B opent de kaart'),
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
      kop: 'Spelers',
      opties: [2, 3, 4].map(n => ({
        t: String(n),
        aan: splitState.count === n,
        f: () => setSplitPlayers(n, { x: pl.x, z: pl.z, h: pl.h }),
      })),
    },
    {
      kop: 'Speeltijd',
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
      kop: 'Speelveld',
      opties: [
        { t: 'Opnieuw beginnen', f: () => setSplitPlayers(splitState.count, { ...tik.veld, h: pl.h }) },
        { t: 'Ergens anders', f: ergensAnders },
      ],
    },
    {
      kop: 'Samen karten',
      opties: [{ t: 'Naar de kartbaan', f: () => G.naarSpel('kart', { spelers: splitState.count }) }],
    },
  ],
  muziek: () => ({ naam: 'race', lagen: LAAG(0.9, 0.7) }),
};
