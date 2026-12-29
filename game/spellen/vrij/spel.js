// Rondlopen: het vrije spel. Loop, fiets of rijd door de stad, zoek de gouden sterren (sterren.js) en neem opdrachten aan (../missies.js).
import { STAD } from '../../engine/kern/stad.js';
import { telwoord } from '../deel.js';
import { pl, leave, place, applyHandlingPreset } from '../../engine/speler/player.js';
import { ui } from '../../engine/kern/melding.js';
import { nearest, CARS } from '../../engine/wereld/net.js';
import { S } from '../../engine/kern/voortgang.js';
import { PLACES, game, goTo, setWay } from '../game.js';
import { zorgPlekken } from './ontdek.js';
import {
  buildSterren,
  startVrijStars,
  stopVrijStars,
  updateVrijStars,
  vrijMarkers,
  vrijState,
  richting,
  wijsWeg,
  wijst,
  wijsAf,
  volgendeRonde,
  opnieuwZoeken,
  waarheen,
} from './sterren.js';
import { activeMissie, triggerMissie, stopMissie } from '../missies.js';
import {
  bouwOpdrachten,
  startOpdrachten,
  stopOpdrachten,
  stapOpdrachten,
  wijsOpdracht,
  opdrachtMarkers,
  toonLogboek,
} from '../opdrachten/opdrachten.js';
import { stopJob } from '../game.js';
import { kleed } from '../../engine/leven/mensen.js';

const gevonden = () => PLACES.filter(p => S.found.includes(p[0])),
  onbekend = () => PLACES.filter(p => !S.found.includes(p[0]));
const afstand = p => Math.hypot(p[2] - pl.x, p[3] - pl.z);
let lijst = false; // de la: de ontdekte plekken uitgeklapt
/** erheen springen: op de weg of het pad bij de plek, met de auto of fiets achtergelaten */
function spring(p) {
  if (game.job || activeMissie()) return ui.toast('Rond eerst je opdracht af', 'spring');
  setWay(null);
  const q = nearest(p[2], p[3], k => k >= 3, 90);
  place(q?.x ?? p[2], q?.z ?? p[3], q?.h);
  ui.toast(p[1], 'spring');
}
function plekKeuzes() {
  if (!PLACES.length) return [];
  const o = [],
    rest = onbekend().sort((a, b) => afstand(a) - afstand(b)),
    al = gevonden().sort((a, b) => a[1].localeCompare(b[1], 'nl'));
  if (rest.length)
    o.push({
      t: 'Wijs de weg naar iets nieuws',
      f: () => {
        goTo(rest[0][2], rest[0][3], 1);
        ui.toast('De weg naar een onbekende plek staat aan', 'plekweg');
      },
    });
  if (al.length)
    o.push({
      t: lijst ? 'Lijst sluiten' : `Spring naar een plek (${al.length})`,
      blijf: true,
      f: () => {
        lijst = !lijst;
      },
    });
  if (lijst)
    for (const p of al)
      o.push({
        t: p[1],
        f: () => {
          lijst = false;
          spring(p);
        },
      });
  return [{ kop: `Plekken: ${al.length} van ${PLACES.length}`, opties: o }];
}
/** staat er niets bij de sterren, dan de dichtstbijzijnde plek die je nog niet kent */
function plekRegel() {
  const p = onbekend().sort((a, b) => afstand(a) - afstand(b))[0];
  return p ? `Nieuwe plek: ${waarheen(p[2], p[3])}` : '';
}
import { WIE, beginBij } from '../start/start.js';
import { wegNaast } from '../kaart/reizen.js';
import { cars, makeCar } from '../../engine/leven/actors.js';
import { G, ground as grond } from '../../engine/kern/core.js';
import { enterCar as instappen } from '../../engine/speler/player.js';
import { BELONINGEN } from '../groei/beloningen.js';
import { gekozen, kies as trekAan } from '../groei/beloon.js';
import { heeft as vrijgespeeld } from '../groei/groei.js';
const hex = c =>
    c
      ? '#' +
        c
          .map(v =>
            Math.round(Math.pow(v, 1 / 2.2) * 255)
              .toString(16)
              .padStart(2, '0')
          )
          .join('')
      : undefined,
  lakken = () => BELONINGEN.lak.filter(b => (!b.prest && !b.bij) || vrijgespeeld(b));
/** op het startscherm voor de auto gekozen: een gewone auto op de weg naast je */
function eigenAuto() {
  const q = wegNaast() || nearest(pl.x, pl.z, CARS, 60),
    x = q?.x ?? pl.x,
    z = q?.z ?? pl.z,
    b = gekozen('lak'),
    c = makeCar({
      type: 'mini21',
      col: b.kleur ? [...b.kleur] : [0.04, 0.18, 0.55],
      x,
      z,
      y: grond(x, z, pl.y + 2).h,
      h: q?.h ?? pl.h,
      state: 'park',
      gestolen: true,
    });
  cars.add(c);
  instappen(c);
  pl.fp = false;
}

export default {
  tekening: 'M12 4.5a1.6 1.6 0 1 0 .1 0M13 9l-2 5 3 2 1 5M11 14l-3 7M12 9l-4 2v3M13 9l2 3 3 1',
  id: 'vrij',
  naam: 'Rondlopen',
  desc: `Loop, fiets of rijd door heel ${STAD.naam}. ${STAD.sterren?.length ? `Zoek de ${telwoord(STAD.sterren.length)} gouden sterren, ontdek` : 'Ontdek'}${STAD.plekken?.length ? ' bekende plekken' : ' de stad'} of help wie een uitroepteken boven zijn hoofd heeft.`,
  css: true,
  bouw(scene) {
    buildSterren(scene);
    bouwOpdrachten(scene);
  },
  instellingen: [
    {
      sleutel: 'begin',
      naam: 'Hoe begin je?',
      std: 'voet',
      onthoud: false,
      opties: [
        { w: 'voet', t: 'Te voet' },
        { w: 'auto', t: 'Met een auto' },
      ],
    },
    {
      sleutel: 'beeld',
      naam: 'Kijken',
      std: () => G.set.view || 'top',
      onthoud: false,
      opties: [
        { w: 'top', t: 'Bovenaf' },
        { w: '3d', t: 'Op straat' },
        { w: 'iso', t: 'Miniatuur' },
      ],
    },
    {
      sleutel: 'lak',
      naam: 'Lak voor je auto',
      std: () => gekozen('lak').id,
      onthoud: false,
      toon: () => lakken().length > 1,
      opties: () => lakken().map(b => ({ w: b.id, t: b.naam, kleur: hex(b.kleur) })),
    },
    beginBij('voet', { gewoon: () => (G.speelt?.() ? 'Waar je nu bent' : 'Gewone plek') }),
    WIE,
  ],
  start(w = {}) {
    if (pl.mode === 'tram' || pl.mode === 'plane') leave(true);
    applyHandlingPreset('standaard');
    if (w.lak) trekAan('lak', w.lak);
    if (w.begin === 'auto' && pl.mode === 'walk') eigenAuto();
    startVrijStars();
    lijst = false;
    zorgPlekken();
    startOpdrachten();
    if (vrijState.total && !w.verder)
      ui.toast(
        vrijState.found && !vrijState.klaar
          ? `Je hebt ${vrijState.found} van ${vrijState.total} sterren. Zoek verder`
          : 'Zoek de gouden sterren en ontdek nieuwe plekken. Linksboven zie je waar ze liggen',
        'mode'
      );
  },
  /** `hier` is null in een val, in het water of in een winkel: dan blijft de vorige stand staan */
  bewaar: hier =>
    hier
      ? {
          weg: game.way && !game.job ? [Math.round(game.way.x), Math.round(game.way.z)] : null,
          kleren: pl.t1 && pl.t2 ? [pl.t1, pl.t2] : null,
        }
      : undefined,
  async hervat(o, zetNeer) {
    const kleur = k => Array.isArray(k) && k.length >= 3 && k.length <= 4 && k.every(Number.isFinite);
    if (Array.isArray(o.kleren) && o.kleren.every(kleur)) kleed(pl, pl.fig, ...o.kleren.slice(0, 2));
    if (!(await zetNeer())) return false;
    if (Array.isArray(o.weg) && o.weg.length === 2 && o.weg.every(Number.isFinite)) goTo(...o.weg, 1);
  },
  stop() {
    stopVrijStars();
    if (activeMissie()) stopMissie();
    stopOpdrachten();
  },
  stap: dt => {
    updateVrijStars(dt);
    stapOpdrachten(dt);
  },
  markers: () => [...vrijMarkers(), ...opdrachtMarkers()],
  stand() {
    const n = PLACES.length,
      rij = n ? [['Plekken', `${gevonden().length} van ${n}`]] : undefined;
    if (!vrijState.total) return n ? { groot: gevonden().length, eenheid: `van ${n} plekken`, s: plekRegel() } : null;
    return {
      icoon: 'ster',
      groot: vrijState.found,
      eenheid: `van ${vrijState.total} sterren`,
      s: vrijState.klaar ? plekRegel() || 'Ronde klaar. Nieuwe ronde bij Keuzes' : richting(),
      rij,
    };
  },
  keuzes: () => [
    {
      kop: 'Sterren',
      opties: [
        ...(vrijState.klaar
          ? [{ t: 'Volgende ronde', f: () => volgendeRonde() }]
          : [
              wijst()
                ? { t: 'Wegwijzer uit', f: () => wijsAf() }
                : { t: 'Wijs de weg naar de volgende ster', f: () => wijsWeg() },
            ]),
        { t: 'Ronde opnieuw beginnen', f: () => opnieuwZoeken() },
      ],
    },
    ...plekKeuzes(),
    {
      kop: 'Opdrachten',
      opties: [
        ...(activeMissie()
          ? [{ t: 'Opdracht stoppen', f: () => stopMissie('Opdracht gestopt') }]
          : game.job
            ? [{ t: 'Opdracht stoppen', f: () => stopJob('Opdracht gestopt') }]
            : [
                { t: 'Wijs de weg naar een opdracht', f: () => wijsOpdracht() },
                { t: 'Laat de telefoon rinkelen', f: () => triggerMissie() },
              ]),
        { t: 'Logboek', f: () => toonLogboek() },
      ],
    },
  ],
};
