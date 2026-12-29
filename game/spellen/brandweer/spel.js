// Brandweer: met sirene naar de melding, blussen met het waterkanon, en hulpverlening (brandweer.js, hulpverlening.js, water.js).
import { G } from '../../engine/kern/core.js';
import { sleutel } from '../../engine/kern/stad.js';
import { setWeather } from '../../engine/beeld/sky.js';
import { zetLive } from '../../engine/kern/live.js';
import {
  buildBrandweer,
  startBrandweer,
  stopBrandweer,
  updateBrandweer,
  brandweerMarkers,
  brandState,
  nieuweDienst,
  wagenTerug,
  wisselSirene,
  sireneToets,
  inWagen,
} from './brandweer.js';
import { plek, LAAG } from '../deel.js';
import { water } from './water.js';
import { beginBij } from '../start/start.js';

export default {
  reizen: 'In dienst rijd je er zelf heen.', // op de kaart niet meteen ergens heen
  tekening: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-6 2 1 2 3 2 3 2-2 2-5 2-8z',
  id: 'brandweer',
  vuurknop: true,
  naam: 'Brandweer',
  desc: 'Een dienst van zes meldingen: rijd met sirene uit, blus branden, red een kat uit de boom en maak straten weer vrij.',
  bouw: buildBrandweer,
  instellingen: [beginBij('weg')],
  record: () => {
    let c = 0;
    try {
      c = +localStorage.getItem(sleutel('brandweer-cijfer')) || 0;
    } catch {}
    return c ? `Beste dienst: cijfer ${c.toFixed(1).replace('.', ',')}` : '';
  },
  /** wat de knop voor het werk op dit moment doet (ook de naam van de aanraakknop) */ knop: () =>
    ({ 'Kat in de boom': 'Ladder', 'Boom over de weg': 'Zagen', Wateroverlast: 'Pompen' })[brandState.title] || 'Water',
  start() {
    zetLive(false);
    G.hour = 15.0;
    setWeather('helder', true);
    startBrandweer();
  },
  stop: stopBrandweer,
  /** vuur = de speler houdt de blusknop vast */ stap: (dt, cam, vuur) => updateBrandweer(dt, vuur || G.wantSpray),
  markers: brandweerMarkers,
  stand() {
    const b = brandState,
      bij = b.dist < 60 && b.firePct > 0 && b.waitT <= 0 && b.title,
      aanraak = document.body.classList.contains('touch');
    const bezig =
      { 'Kat in de boom': 'De ladder schuift uit', 'Boom over de weg': 'Zagen', Wateroverlast: 'De pomp draait' }[
        b.title
      ] || 'Het water staat aan';
    const doe =
      {
        'Kat in de boom': 'Ingedrukt houden voor de ladder',
        'Boom over de weg': 'Ingedrukt houden om te zagen',
        Wateroverlast: 'Ingedrukt houden om te pompen',
      }[b.title] || 'Ingedrukt houden om te blussen';
    const vol = `${Math.round(water.tank)}%${water.bron === 'brandkraan' ? ', kraan' : water.bron ? ', sloot' : ''}`;
    return {
      soort: 'brandweer',
      streep: true,
      t: b.title || 'Wachten op een melding',
      s: b.title ? plek(b.street, b.dist) : '',
      balk: {
        naam: b.klus ? 'Nog te doen' : 'Brand',
        p: b.title ? b.firePct / 100 : 0,
        kl: b.klus ? '#d99a06' : '#ff6a2b',
      },
      rij: [
        ['Melding', `${Math.max(1, b.nr)}/6`],
        ...(b.klus
          ? []
          : [
              ['Water', vol],
              ['Schade', Math.round(b.schade) + '%'],
            ]),
        ...(b.wind && !b.klus ? [['Wind', b.wind > 1 ? 'hard' : 'matig']] : []),
      ],
      toets: bij
        ? [
            aanraak ? this.knop() : 'F',
            b.spraying ? bezig : b.hint === 'raak' ? doe : b.hint || (b.klus ? 'Kom dichterbij' : 'Zoek de brand'),
            b.hint === 'raak' && !b.spraying,
          ]
        : null,
    };
  },
  toetsH: sireneToets,
  sirene: inWagen,
  keuzes: () => [
    {
      kop: 'Brandweerwagen',
      opties: [
        { t: brandState.sirene ? 'Sirene uit' : 'Sirene aan', f: wisselSirene },
        { t: 'Zet de wagen op de weg', f: wagenTerug },
      ],
    },
    { kop: 'Dienst', opties: [{ t: 'Opnieuw beginnen', f: nieuweDienst }] },
  ],
  muziek() {
    const b = brandState;
    return {
      naam: 'hulp',
      lagen: b.waitT > 0 ? LAAG(0.55) : LAAG(1, b.dist < 160 ? 1 : 0.35, b.spraying && b.firePct < 45 ? 0.9 : 0),
    };
  },
  hulp: m =>
    m === 'car'
      ? [
          ['Sirene', 'H'],
          ['Blussen en werken, vasthouden', 'F'],
          ['Nitro', 'Shift'],
        ]
      : null,
};
