// Tram en bus: een dienst rijden op een echte lijn, met haltes en rijtijden (ovsim.js; de voertuigen zelf staan in engine/ov).
import { G } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { tramAct } from '../../engine/ov/tram.js';
import { ui } from '../../engine/kern/melding.js';
import { W, setWeather, setSeason } from '../../engine/beeld/sky.js';
import { zetLive } from '../../engine/kern/live.js';
import {
  buildOvSim,
  startOvSim,
  stopOvSim,
  updateOvSim,
  ovDoorAction,
  ovNearPrompt,
  ovMarkers,
  ovState,
  skipOvStop,
  stopDienst,
  ovPlek,
  richtingen,
  beginHaltes,
  OV_SHIFTS,
  zetShifts,
} from './ovsim.js';
import { aankomst, aangekomen } from '../../engine/ov/grens.js';
import { STAD, STAD_ID } from '../../engine/kern/stad.js';

/** uit de cabine kan alleen als de tram stilstaat met de deuren dicht */
const verlaatCabine = () => {
  const t = pl.tram;
  if (!t?.drv) return;
  if (t.v > 0.4 || t.at) return ui.toast('Eerst stilstaan met de deuren dicht', 'cabuit');
  pl.show = false;
  tramAct({ t: 'cabuit' });
};

const dienst = id => OV_SHIFTS.find(q => q.id === id);
/** eerst kiezen, dan rijden: welke lijn, welke kant op en bij welke halte je begint */
const vraag = () => G.kiesSpel('ov', () => ui.toast('Kies je lijn bij Keuzes als je wilt rijden', 'ov'));

export default {
  laad: zetShifts,
  terug: 'Later',
  instellingen: [
    {
      sleutel: 'lijn',
      naam: 'Lijn',
      rooster: true,
      opties: () =>
        OV_SHIFTS.map(q => ({
          w: q.id,
          t: `${q.kind === 'tram' ? 'Tram' : 'Bus'} ${q.lijn}`,
          sub: richtingen(q).join(' – '),
        })),
    },
    {
      sleutel: 'richting',
      naam: 'Richting',
      toon: w => !!dienst(w.lijn),
      opties: w => richtingen(dienst(w.lijn)).map((n, i) => ({ w: i, t: `naar ${n}` })),
    },
    {
      sleutel: 'halte',
      naam: 'Beginnen bij',
      toon: w => !!dienst(w.lijn),
      opties: w =>
        beginHaltes(dienst(w.lijn), !!w.richting).map((n, i) => ({ w: i, t: i ? n : `${n} (eerste halte)` })),
    },
  ],
  reizen: 'In een dienst volg je de lijn.', // op de kaart niet meteen ergens heen
  regels: {
    cabineKnop: false /* uitstappen staat in de la: een knop midden in beeld zat over de tafel, en op een tablet stapte je met Actie per ongeluk uit */,
    ritOpnieuw: () => startOvSim(),
  },
  tekening:
    'M7 4h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM5 11h14M9 1.5h6M12 1.5V4M8.5 14.5h.1M15.5 14.5h.1M8 18l-2 4M16 18l2 4',
  id: 'ov',
  heeft: 'ov',
  eigenBord: true,
  css: true,
  naam: 'Tram en bus',
  desc: `Rijd ${STAD_ID === 'nieuwegein' ? 'tramlijn 20 of 21 of een van de vijf buslijnen' : 'een tram of bus'}, met echte haltes${STAD.ovTijden === 'geschat' ? ' en geschatte rijtijden' : STAD.ovTijden === 'deels' ? '. Sommige rijtijden zijn geschat' : ' en rijtijden'}. Kom op tijd en rem zacht, want je reizigers staan.`,
  bouw: buildOvSim,
  start(w) {
    zetLive(false);
    if (w?.verder) return void stopOvSim(); // hervat volgt meteen
    if (w?.lijn)
      Object.assign(ovState, {
        terug: !!w.richting,
        halte: w.halte || 0,
        gekozen: w.lijn,
        uur: w.uur ?? ovState.uur,
        weer: w.weer || ovState.weer,
      });
    const a = aankomst();
    if (a) {
      aangekomen();
      Object.assign(ovState, { aankomst: a, gekozen: a.soort + a.lijn, uur: a.uur, weer: a.weer, halte: null });
    }
    G.hour = ovState.uur ?? 9.5;
    setWeather(ovState.weer || 'wolken', true);
    setSeason('zomer', true);
    /* binnen dezelfde sessie blijven lijn, richting en starthalte staan */ /* nooit zomaar een rit: eerst kiezen. Alleen wie uit een andere stad komt rijdt meteen door */ if (
      a ||
      w?.lijn
    )
      startOvSim(ovState.gekozen);
    else {
      stopOvSim();
      vraag();
    }
  },
  stop() {
    stopOvSim();
  },
  /** je begint weer bij de halte waar je naartoe reed of stond; wat je verdiende had je al */
  bewaar: () => (ovState.laadt ? undefined : ovPlek()),
  async hervat(o) {
    await zetShifts();
    if (!dienst(o.lijn) || G.gameMode !== 'ov') return false;
    const terug = !!o.terug,
      n = beginHaltes(dienst(o.lijn), terug).length;
    if (!n) return false;
    Object.assign(ovState, {
      gekozen: o.lijn,
      terug,
      halte: Math.max(0, Math.min(n - 1, o.halte | 0)),
      uur: G.hour,
      weer: W.name,
    });
    startOvSim(o.lijn);
  },
  stap: dt => updateOvSim(dt),
  actieE: () => ovDoorAction(),
  markers: ovMarkers,
  /** de tekst onderin als er iets te doen is */ prompt: () => ovNearPrompt(),
  stand: () =>
    !pl.tram?.drv && !G.busDienst
      ? ovState.laadt
        ? { t: 'De dienstregeling wordt geladen' }
        : { t: 'Kies je lijn', toets: ['I', 'Lijnen'] }
      : null,
  keuzes() {
    const sh = ovState.shift,
      bus = sh.kind === 'bus',
      tram = !bus && pl.mode === 'tram' && pl.tram?.drv,
      rijdt = !!G.busDienst && bus && !ovState.klaar;
    const R = richtingen(),
      H = beginHaltes();
    const richting = {
      kop: 'Richting',
      opties: R.map((n, i) => ({
        t: `Richting ${n}`,
        aan: i === (ovState.terug ? R.length - 1 : 0),
        f: () => {
          Object.assign(ovState, { terug: i > 0, halte: null });
          startOvSim();
        },
      })),
    };
    const rit = {
      kop: 'Deze rit',
      opties: [
        { t: 'Opnieuw beginnen', f: () => startOvSim() },
        { t: 'Ander standpunt', blijf: 1, f: () => G.toetsVoor('KeyV') },
        ...(tram
          ? [
              { t: 'Bel', blijf: 1, f: () => G.toetsVoor('KeyH') },
              { t: pl.tram.terug ? 'Weer vooruit' : 'Achteruit rijden', f: () => G.toetsVoor('KeyR') },
              { t: 'Zand strooien', blijf: 1, f: () => G.toetsVoor('KeyZ') },
              { t: 'Cabine verlaten', f: () => verlaatCabine() },
            ]
          : []),
        ...(rijdt
          ? [
              { t: 'Halte overslaan', f: () => skipOvStop() },
              { t: 'Dienst afronden', f: () => stopDienst() },
            ]
          : []),
      ],
    };
    const uren = {
        kop: 'Tijd',
        opties: [
          ['Ochtend', 9.5],
          ['Middag', 14],
          ['Avond', 21.3],
          ['Nacht', 1],
        ].map(([t, u]) => ({
          t,
          aan: Math.abs(G.hour - u) < 1.5,
          blijf: 1,
          f: () => {
            G.hour = ovState.uur = u;
          },
        })),
      },
      weer = {
        kop: 'Weer',
        opties: [
          ['Droog', 'wolken'],
          ['Zon', 'helder'],
          ['Regen', 'regen'],
        ].map(([t, w]) => ({
          t,
          aan: (ovState.weer || 'wolken') === w,
          blijf: 1,
          f: () => {
            ovState.weer = w;
            setWeather(w, true);
          },
        })),
      };
    const kies = { kop: 'Nieuwe dienst', opties: [{ t: 'Lijn en richting kiezen', f: () => vraag() }] };
    /* zolang je niet rijdt kies je eerst lijn en richting in het keuzescherm */ if (!pl.tram?.drv && !G.busDienst)
      return [kies, uren, weer];
    return [
      kies,
      ...(R.length ? [richting] : []),
      rit,
      uren,
      weer,
      ...(H.length
        ? [
            {
              kop: 'Beginnen bij',
              opties: H.map((n, i) => ({
                t: n,
                aan: ovState.halte === i,
                f: () => {
                  ovState.halte = i;
                  startOvSim();
                },
              })),
            },
          ]
        : []),
    ];
  },
};
