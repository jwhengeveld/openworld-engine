// Wat je in het logboek aan hebt gezet ook echt laten zien en horen. Alleen kleur en geluid: in de engine verandert niets.
// De lak en de kleren gelden bij het rondlopen; in een spel houdt iedereen de kleuren die bij dat spel horen.
import { G } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { kleed } from '../../engine/leven/mensen.js';
import { sfx } from '../../engine/geluid/audio.js';
import { S, bewaar } from './opslag.js';
import { BELONINGEN } from './beloningen.js';
import { heeft } from './groei.js';

/** wat nu gekozen is, als je het nog hebt */
export function gekozen(soort) {
  const b = BELONINGEN[soort].find(q => q.id === S.keuze[soort]);
  return b && heeft(b) ? b : BELONINGEN[soort][0];
}
export function kies(soort, id) {
  const b = BELONINGEN[soort].find(q => q.id === id);
  if (!b || !heeft(b)) return false;
  const was = gekozen(soort).id;
  S.keuze[soort] = id;
  bewaar(true);
  if (soort === 'lak') {
    auto = null;
  }
  if (soort === 'fiets') {
    fiets = null;
  }
  if (soort === 'kleding') {
    aan = null;
    if (id === 'standaard' && was !== 'standaard' && G.gameMode === 'vrij') kleed(pl, pl.fig);
  }
  if (soort === 'bel' || soort === 'toeter') {
    if (b.geluid) sfx[b.geluid]();
    else (soort === 'bel' ? oudeBel : oudeToeter)();
  }
  return true;
}

const DIENST = /bus|hgv|brand|ambu|politie/;
let auto = null,
  fiets = null,
  aan = null,
  eigen = -1e9,
  oudeBel = () => {},
  oudeToeter = () => {};
export function beloonStap() {
  if (G.gameMode !== 'vrij') {
    auto = fiets = aan = null;
    return;
  }
  if (pl.mode === 'car' && pl.car) {
    if (auto !== pl.car) {
      auto = pl.car;
      const b = gekozen('lak');
      if (b.kleur && pl.car.bel !== 9 && pl.car.kit !== 'balk' && !DIENST.test(pl.car.type)) pl.car.col = [...b.kleur];
    }
  } else auto = null;
  if (pl.mode === 'bike') {
    if (fiets !== 1) {
      fiets = 1;
      const b = gekozen('fiets');
      if (b.kleur) pl.bc = [...b.kleur];
    }
  } else fiets = null;
  // van figuur wisselen (Y of de kapper) zet de gewone kleren terug: dan opnieuw aantrekken
  const k = gekozen('kleding');
  if (k.t1 && aan !== pl.fig + k.id) {
    aan = pl.fig + k.id;
    kleed(pl, pl.fig, [...k.t1, 0.93], [...k.t2, 0.92]);
  }
}

export function startBeloon() {
  // alleen je eigen bel en toeter veranderen; die van een ander roept met andere of geen recente toetsdruk
  const mijn = () => performance.now() - eigen < 150;
  addEventListener(
    'keydown',
    e => {
      if ((G.set.eigen?.[e.code] ?? e.code) === 'KeyH') eigen = performance.now();
    },
    true
  );
  addEventListener(
    'pointerdown',
    e => {
      if (e.target.closest?.('#t-horn')) eigen = performance.now();
    },
    true
  );
  const wissel = (naam, soort) => {
    const oud = sfx[naam].bind(sfx);
    sfx[naam] = (...a) => {
      const b = !a.length && mijn() && gekozen(soort);
      return b && b.geluid ? sfx[b.geluid]() : oud(...a);
    };
    return oud;
  };
  oudeBel = wissel('bell', 'bel');
  oudeToeter = wissel('horn', 'toeter');
}
