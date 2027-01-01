// Straatrace: vier circuits door de stad tegen drie tegenstanders (race.js, racelijn.js, rakelings.js). Je beste rit rijdt als schim mee.
import { knopOf } from '../../engine/kern/invoer/acties.js';
import { G, ground } from '../../engine/kern/core.js';
import { pl, applyHandlingPreset, enterCar } from '../../engine/speler/player.js';
import { cars, makeCar } from '../../engine/leven/actors.js';
import { startWeg } from '../../engine/wereld/net.js';
import { setWeather, setSeason } from '../../engine/beeld/sky.js';
import { zetLive } from '../../engine/kern/live.js';
import { ui } from '../../engine/kern/melding.js';
import { rustig } from '../../engine/kern/rustig.js';
import { startStreetRace, stopStreetRace, streetRaces, switchRaceCar, activeRace, raceHud, opAanraak } from './race.js';
import { autoHerstel } from '../stadextra.js';
import { klok, LAAG, politieKeus } from '../deel.js';
import { STAD } from '../../engine/kern/stad.js';
import { telwoord } from '../deel.js';
import { S as beurs } from '../../engine/kern/voortgang.js';
import { setPolitieEnabled } from '../actie/politie.js';
import { politie } from '../start/start.js';
import { leesAdres, opStartscherm, daagUitMetBeste } from './uitdaging.js';
import { taal, rang } from '../../engine/kern/taal/taal.js';
import { t as tekst } from './taal/index.js';
const AUTOS = [
  ['mustang', 'Mustang', '#e40'],
  ['tt', 'Audi TT', '#f5ab08'],
  ['merc', 'Mercedes', '#1a4aa0'],
  ['tesla', 'Tesla', '#dfe2e8'],
  ['mini21', 'Mini', '#1a7a45'],
];

export default {
  reizen: () => tekst('reizen'), // op de kaart niet meteen ergens heen
  regels: { autoVast: true, nitroTempo: 0.12, hud: 'race', snelbeeld: true, deuren: false, spul: false },
  tekening: 'M6 21V3M6 4h13l-3 4 3 4H6',
  id: 'race',
  heeft: 'races',
  get naam() {
    return tekst('naam');
  },
  get desc() {
    const n = STAD.races?.length;
    return tekst('desc', { n, aantal: taal() === 'nl' ? telwoord(n) : n });
  },
  instellingen: [
    {
      sleutel: 'baan',
      get naam() {
        return tekst('baan');
      },
      opties: () => streetRaces.map(r => ({ w: r.id, t: r.naam, kaart: { lijn: r.P } })),
    },
    {
      sleutel: 'auto',
      get naam() {
        return tekst('auto');
      },
      std: 'mustang',
      opties: AUTOS.map(([w, t, kleur]) => ({ w, t, kleur })),
    },
    {
      sleutel: 'sfeer',
      naam: 'Sfeer',
      std: 'goud',
      opties: [
        { w: 'goud', t: 'Gouden uur' },
        { w: 'nat', t: 'Nat asfalt' },
        { w: 'neon', t: 'Avondneon' },
      ],
    },
    politie(() => (G.set.politie === false ? 'uit' : 'aan')),
  ],
  bouw() {
    leesAdres(AUTOS.map(a => a[0]));
  },
  extra: () => (Object.keys(beurs.sr || {}).length ? [[tekst('daag'), daagUitMetBeste]] : []),
  record: w => {
    opStartscherm(w);
    const t = beurs.sr?.[w.baan];
    return t ? tekst('besteHier', { tijd: klok(t, true) }) : tekst('geenTijd');
  },
  start(w = {}) {
    zetLive(false);
    if (w.politie) setPolitieEnabled(w.politie === 'aan');
    if (w.sfeer === 'nat') {
      G.hour = 18.8;
      setWeather('regen', true);
    } else if (w.sfeer === 'neon') {
      G.hour = 22.2;
      setWeather('helder', true);
    } else {
      G.hour = 20.1; // de zon staat laag
      setWeather('helder', true);
    }
    setSeason('zomer', true);
    applyHandlingPreset('supercar');
    const q = startWeg(),
      c = makeCar({
        type: 'mustang',
        col: [0.78, 0.03, 0.03],
        x: q.x,
        z: q.z,
        y: ground(q.x, q.z, 99).h,
        h: q.h,
        state: 'park',
        gestolen: true,
      });
    cars.add(c);
    enterCar(c);
    pl.nitro = 1;
    if (w.auto && w.auto !== 'mustang') switchRaceCar(w.auto);
    startStreetRace(w.baan);
    ui.toast(
      opAanraak()
        ? tekst('begin.aanraak')
        : tekst('begin.toetsen', { nitro: knopOf('Shift'), drift: knopOf('Spatie'), keuzes: knopOf('I') }),
      'mode'
    );
  },
  stop: () => stopStreetRace(),
  stand() {
    const a = activeRace();
    if (!a) return { t: tekst('kies'), toets: ['I', tekst('banenEnAutos')] };
    const h = raceHud();
    return {
      groot: h.plek,
      eenheid: tekst('plekVan4', { rang: rang(h.plek) }),
      t: h.verschil,
      rechts: {
        groot: klok(a.t, true),
        s:
          a.cd > 0
            ? tekst('klaar')
            : a.r.rondes > 1
              ? tekst('rondeVan', { nr: a.lap + 1, tot: a.r.rondes })
              : !rustig() &&
                tekst('puntVanMeter', {
                  nr: a.cp + 1,
                  tot: a.r.C.length,
                  m: h.m > 100 ? Math.round(h.m / 50) * 50 : Math.round(h.m / 10) * 10,
                }),
      },
    };
  },
  keuzes: () => [
    {
      kop: tekst('baan'),
      opties: streetRaces.map(r => ({ t: r.naam, aan: activeRace()?.r.id === r.id, f: () => startStreetRace(r.id) })),
    },
    {
      kop: tekst('auto'),
      opties: [
        ['mustang', 'Mustang'],
        ['tt', 'Audi TT'],
        ['merc', 'Mercedes'],
        ['tesla', 'Tesla'],
        ['mini21', 'Mini'],
      ].map(([id, t]) => ({ t, f: () => switchRaceCar(id) })),
    },
    {
      kop: tekst('onderweg'),
      opties: [
        {
          t: tekst('terug'),
          f: () => {
            if (activeRace()) autoHerstel();
          },
        },
      ],
    },
    politieKeus(),
  ],
  /** ster = hoe hard de politie je zoekt */
  muziek(ster) {
    const a = activeRace();
    if (a) {
      const laatste = a.lap + 1 >= a.r.rondes && a.cp > a.r.C.length * 0.55;
      return {
        naam: 'race',
        lagen: a.cd > 0 ? LAAG(0.45) : LAAG(1, 0.95, ster || laatste || pl.nitroOn ? 0.95 : 0),
        tempo: laatste ? 1.03 : 1,
      };
    }
    return ster
      ? { naam: 'jacht', lagen: LAAG(1, ster > 1 ? 1 : 0, ster > 3 ? 1 : 0) }
      : { naam: 'race', lagen: LAAG(0.5) };
  },
  hulp: m =>
    m === 'car'
      ? [
          [tekst('nitro'), 'Shift'],
          [tekst('driften'), 'Spatie'],
          [tekst('terug'), 'K'],
          [tekst('andereBaan'), 'I'],
        ]
      : null,
};
