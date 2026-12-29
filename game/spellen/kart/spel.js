// Karten: zes banen met voorwerpen, voor een tot vier spelers (kart.js, kartbaan.js, kartrijden.js, kartmodel.js, karthud.js).
import { G } from '../../engine/kern/core.js';
import { applyHandlingPreset } from '../../engine/speler/player.js';
import {
  buildKart,
  startKart,
  stopKart,
  kartMarkers,
  kartState,
  kartRonden,
  kartKeuzes,
  zetKart,
  nieuweBeker,
  record,
} from './kart.js';
import { LAAG, klok } from '../deel.js';
import { BANEN, lijn } from './kartbaan.js';
import { KLASSEN } from './kartrijden.js';
import { padAan } from './karthud.js';
import { opKartStart, daagUitKart, heeftRit } from './uitdagen.js';
import { STAD } from '../../engine/kern/stad.js';
import { telwoord } from '../deel.js';

const kaartje = b => {
  const P = lijn(b).P.map(p => [p.x, p.z]);
  return { lijn: [...P, P[0]] };
};

export default {
  loopt: true, // achter het startscherm vliegt de camera over de baan
  instellingen: [
    {
      sleutel: 'baan',
      naam: 'Baan',
      rooster: true,
      std: () => kartState.baan,
      opties: () =>
        BANEN.map(b => ({
          w: b.id,
          t: b.naam,
          sub: `${(lijn(b).L / 1000).toFixed(1).replace('.', ',')} km, ${b.ronden} ronden`,
          kaart: kaartje(b),
        })),
    },
    {
      sleutel: 'vorm',
      naam: 'Wat rijd je?',
      std: 'race',
      opties: () => [
        { w: 'race', t: 'Losse race' },
        { w: 'beker', t: `Beker: alle ${BANEN.length} banen` },
      ],
    },
    {
      sleutel: 'klas',
      naam: 'Snelheid',
      std: () => kartState.klas,
      opties: KLASSEN.map(k => ({ w: k.id, t: k.naam })),
    },
    /* met z'n allen op een toetsenbord of met controllers, dus niet op een aanraakscherm zonder */
    {
      sleutel: 'spelers',
      naam: 'Spelers',
      onthoud: false,
      toon: () => !document.body.classList.contains('touch') || padAan(),
      std: () => kartState.spelers || 1,
      opties: [1, 2, 3, 4].map(n => ({ w: n, t: String(n) })),
    },
  ],
  extra: () => (heeftRit() ? [['Daag iemand uit', daagUitKart]] : []),
  record: w => {
    opKartStart(w);
    const r = record(w.baan, w.klas);
    return r?.race ? `Jouw beste tijd: ${klok(r.race, true)}` : 'Hier heb je nog geen tijd staan';
  },
  reizen: 'Op de kartbaan rijd je er zelf heen.', // op de kaart niet meteen ergens heen
  regels: { autoVast: true, hud: 'race', deuren: false, spul: false },
  tekening: 'M3 15h2l2-4h7l2 4h5v3h-2M8 18h7M7 16a2 2 0 1 0 .1 0M17 16a2 2 0 1 0 .1 0M11 11V7h3',
  id: 'kart',
  heeft: 'kartbanen',
  geenBranden: true,
  naam: 'Karten',
  desc: `${telwoord(STAD.kartbanen?.length).replace(/^./, c => c.toUpperCase())} ${STAD.kartbanen?.length === 1 ? 'baan' : 'banen'} vol bochten om doorheen te driften, met voorwerpen om naar elkaar te gooien. Voor een tot vier spelers.`,
  bouw: buildKart,
  css: true,
  keuzes: kartKeuzes,
  /** opt van het startscherm begint meteen; zonder baan (vanuit Samen op één scherm, met alleen spelers) eerst kiezen */
  start(opt) {
    applyHandlingPreset('supercar');
    zetKart(opt);
    kartState.beker = null;
    if (!opt?.baan) return void startKart(kartState.baan, opt?.spelers || 1);
    startKart(opt.vorm === 'beker' ? nieuweBeker() : kartState.baan, opt.spelers || 1, true);
  },
  stop: () => stopKart(false),
  markers: kartMarkers,
  actieE: () => true,
  actieF: () => true,
  muziek() {
    const f = kartState.fase,
      k = kartState.karts.filter(q => q.mens),
      ik = k[0],
      R = k.some(q => q.ronde >= kartRonden() && !q.klaar);
    if (f === 'laden' || f === 'kies') return { naam: 'kart', lagen: LAAG(0.75) };
    if (f === 'aftellen') return { naam: 'kart', lagen: LAAG(kartState.tel > 3 ? 0.55 : 0.16) };
    if (f === 'race')
      return {
        naam: 'kart',
        lagen: LAAG(1, 1, R ? 1 : 0),
        tempo: R ? 1.07 : 1,
        over: ik?.ster > 0.4 && k.length === 1 ? 'ster' : null,
      };
    return { naam: 'kart', lagen: LAAG(0.8, f === 'klaar' ? 0.5 : 0.2) };
  },
  hulp: () =>
    G.kartActive
      ? [
          ['Driften', 'Spatie'],
          ['Voorwerp gebruiken', 'F'],
          ['Achteromkijken', 'C'],
          ...(kartState.spelers < 3 ? [['Keuzes', 'I']] : []),
        ]
      : null,
};
