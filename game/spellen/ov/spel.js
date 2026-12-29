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
import { t as tekst } from './taal/index.js';

/** uit de cabine kan alleen als de tram stilstaat met de deuren dicht */
const verlaatCabine = () => {
  const t = pl.tram;
  if (!t?.drv) return;
  if (t.v > 0.4 || t.at) return ui.toast(tekst('spel.eerstStilstaanMet'), 'cabuit');
  pl.show = false;
  tramAct({ t: 'cabuit' });
};

const dienst = id => OV_SHIFTS.find(q => q.id === id);
/** eerst kiezen, dan rijden: welke lijn, welke kant op en bij welke halte je begint */
const vraag = () => G.kiesSpel('ov', () => ui.toast(tekst('spel.kiesJeLijn'), 'ov'));

export default {
  laad: zetShifts,
  get terug() {
    return tekst('spel.later');
  },
  instellingen: [
    {
      sleutel: 'lijn',
      get naam() {
        return tekst('spel.lijn');
      },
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
      get naam() {
        return tekst('spel.richting');
      },
      toon: w => !!dienst(w.lijn),
      opties: w => richtingen(dienst(w.lijn)).map((n, i) => ({ w: i, t: tekst('spel.naar', { n }) })),
    },
    {
      sleutel: 'halte',
      get naam() {
        return tekst('spel.beginnenBij');
      },
      toon: w => !!dienst(w.lijn),
      opties: w =>
        beginHaltes(dienst(w.lijn), !!w.richting).map((n, i) => ({
          w: i,
          t: i ? n : tekst('spel.eersteHalte', { halte: n }),
        })),
    },
  ],
  get reizen() {
    return tekst('spel.inEenDienst');
  }, // op de kaart niet meteen ergens heen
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
  get naam() {
    return tekst('spel.naam');
  },
  get desc() {
    const tijden = { geschat: 'spel.uitlegGeschat', deels: 'spel.uitlegDeels' }[STAD.ovTijden] || 'spel.uitleg';
    return tekst(tijden, { wat: tekst(STAD_ID === 'nieuwegein' ? 'spel.watNieuwegein' : 'spel.wat') });
  },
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
        ? { t: tekst('spel.deDienstregelingWordt') }
        : { t: tekst('spel.kiesJeLijn2'), toets: ['I', tekst('spel.lijnen')] }
      : null,
  keuzes() {
    const sh = ovState.shift,
      bus = sh.kind === 'bus',
      tram = !bus && pl.mode === 'tram' && pl.tram?.drv,
      rijdt = !!G.busDienst && bus && !ovState.klaar;
    const R = richtingen(),
      H = beginHaltes();
    const richting = {
      kop: tekst('spel.richting'),
      opties: R.map((n, i) => ({
        t: tekst('spel.richting2', { n }),
        aan: i === (ovState.terug ? R.length - 1 : 0),
        f: () => {
          Object.assign(ovState, { terug: i > 0, halte: null });
          startOvSim();
        },
      })),
    };
    const rit = {
      kop: tekst('spel.dezeRit'),
      opties: [
        { t: tekst('spel.opnieuwBeginnen'), f: () => startOvSim() },
        { t: tekst('spel.anderStandpunt'), blijf: 1, f: () => G.toetsVoor('KeyV') },
        ...(tram
          ? [
              { t: tekst('spel.bel'), blijf: 1, f: () => G.toetsVoor('KeyH') },
              {
                t: pl.tram.terug ? tekst('spel.weerVooruit') : tekst('spel.achteruitRijden'),
                f: () => G.toetsVoor('KeyR'),
              },
              { t: tekst('spel.zandStrooien'), blijf: 1, f: () => G.toetsVoor('KeyZ') },
              { t: tekst('spel.cabineVerlaten'), f: () => verlaatCabine() },
            ]
          : []),
        ...(rijdt
          ? [
              { t: tekst('spel.halteOverslaan'), f: () => skipOvStop() },
              { t: tekst('spel.dienstAfronden'), f: () => stopDienst() },
            ]
          : []),
      ],
    };
    const uren = {
        kop: tekst('spel.tijd'),
        opties: [
          [tekst('spel.ochtend'), 9.5],
          [tekst('spel.middag'), 14],
          [tekst('spel.avond'), 21.3],
          [tekst('spel.nacht'), 1],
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
        kop: tekst('spel.weer'),
        opties: [
          [tekst('spel.droog'), 'wolken'],
          [tekst('spel.zon'), 'helder'],
          [tekst('spel.regen'), 'regen'],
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
    const kies = { kop: tekst('spel.nieuweDienst'), opties: [{ t: tekst('spel.lijnEnRichting'), f: () => vraag() }] };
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
              kop: tekst('spel.beginnenBij'),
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
