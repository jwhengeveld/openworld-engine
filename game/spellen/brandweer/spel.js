// Brandweer: met sirene naar de melding, blussen met het waterkanon, en hulpverlening (brandweer.js, hulpverlening.js, water.js).
import { rustig } from '../../engine/kern/rustig.js';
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
import { getal } from '../../engine/kern/taal/taal.js';
import { t } from './taal/index.js';

export default {
  get reizen() {
    return t('spel.inDienstRijd');
  }, // op de kaart niet meteen ergens heen
  tekening: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-6 2 1 2 3 2 3 2-2 2-5 2-8z',
  id: 'brandweer',
  vuurknop: true,
  get naam() {
    return t('spel.naam');
  },
  get desc() {
    return t('spel.desc');
  },
  bouw: buildBrandweer,
  instellingen: [beginBij('weg')],
  record: () => {
    let c = 0;
    try {
      c = +localStorage.getItem(sleutel('brandweer-cijfer')) || 0;
    } catch {}
    return c ? t('spel.beste', { c: getal(c, 1) }) : '';
  },
  /** wat de knop voor het werk op dit moment doet (ook de naam van de aanraakknop) */ knop: () =>
    ({ 'Kat in de boom': t('spel.ladder'), 'Boom over de weg': t('spel.zagen'), Wateroverlast: t('spel.pompen') })[
      brandState.title
    ] || t('spel.water'),
  start() {
    zetLive(false);
    G.hour = 15.0;
    setWeather('helder', true);
    startBrandweer();
  },
  stop: stopBrandweer,
  /** vuur = de speler houdt de blusknop vast */ stap: (dt, cam, vuur) => updateBrandweer(dt, vuur || G.wantSpray),
  markers: brandweerMarkers,
  css: true,
  stand() {
    const b = brandState,
      bij = b.dist < 60 && b.firePct > 0 && b.waitT <= 0 && b.title,
      aanraak = document.body.classList.contains('touch');
    const bezig =
      {
        'Kat in de boom': t('spel.deLadderSchuift'),
        'Boom over de weg': t('spel.bezigZagen'),
        Wateroverlast: t('spel.dePompDraait'),
      }[b.title] || t('spel.hetWaterStaat');
    const doe =
      {
        'Kat in de boom': t('spel.ingedruktHoudenVoor'),
        'Boom over de weg': t('spel.ingedruktHoudenOm'),
        Wateroverlast: t('spel.ingedruktHoudenOmTe'),
      }[b.title] || t('spel.ingedruktHoudenOmTeBlussen');
    const vol = t(water.bron === 'brandkraan' ? 'spel.kraan' : water.bron ? 'spel.sloot' : 'spel.tank', {
      p: Math.round(water.tank),
    });
    return {
      soort: 'brandweer',
      streep: true,
      t: b.title ? t('soort.' + b.title) : t('spel.wachten'),
      s: b.title ? plek(b.street, b.dist) : '',
      balk: {
        naam: b.klus ? t('spel.nogTeDoen') : t('spel.brand'),
        p: b.title ? b.firePct / 100 : 0,
        kl: b.klus ? '#d99a06' : '#ff6a2b',
      },
      rij: [
        ...(rustig() ? [] : [[t('spel.melding'), `${Math.max(1, b.nr)}/6`]]),
        ...(b.klus
          ? []
          : [
              [t('spel.water'), vol],
              ...(rustig() && b.schade < 20 ? [] : [[t('spel.schade'), Math.round(b.schade) + '%']]),
            ]),
        ...(b.wind && !b.klus ? [[t('spel.wind'), b.wind > 1 ? t('spel.hard') : t('spel.matig')]] : []),
      ],
      toets: bij
        ? [
            aanraak ? this.knop() : 'F',
            b.spraying
              ? bezig
              : b.hint === 'raak'
                ? doe
                : b.hint || (b.klus ? t('spel.komDichterbij') : t('spel.zoekDeBrand')),
            b.hint === 'raak' && !b.spraying,
          ]
        : null,
    };
  },
  toetsH: sireneToets,
  sirene: inWagen,
  keuzes: () => [
    {
      kop: t('spel.brandweerwagen'),
      opties: [
        { t: brandState.sirene ? t('brand.sireneUit') : t('brand.sireneAan'), f: wisselSirene },
        { t: t('spel.zetDeWagen'), f: wagenTerug },
      ],
    },
    { kop: t('spel.dienst'), opties: [{ t: t('spel.opnieuwBeginnen'), f: nieuweDienst }] },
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
          [t('spel.sirene'), 'H'],
          [t('spel.blussenEnWerken'), 'F'],
          [t('spel.uitstappen'), 'E'],
        ]
      : null,
};
