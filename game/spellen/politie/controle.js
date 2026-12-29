// De verkeerscontrole: een auto volgen, hem aan de kant laten gaan en bij het raam een besluit nemen.
import { ground, collide, clamp, angDiff } from '../../engine/kern/core.js';
import { ZIJ } from '../../engine/kern/stad.js';
import { cars, makeCar, say, carOff } from '../../engine/leven/actors.js';
import { Route, CARS } from '../../engine/wereld/net.js';
import { pl } from '../../engine/speler/player.js';
import { ui } from '../../engine/kern/melding.js';
import { speel } from '../../engine/geluid/klank.js';
import { sfx } from '../../engine/geluid/audio.js';
import { toonUitslag } from '../uitslag.js';
import { wegBij } from './meldkamer.js';
import { O, ctx, zetO, kies, door, afstand, vrijmaken } from './opdrachtbasis.js';
import { t as tekst } from './taal/index.js';

// ---------- verkeerscontrole
const ZAKEN = [
  {
    get waarom() {
      return tekst('controle.rijdtTeHard');
    },
    get feiten() {
      return [
        [tekst('controle.gemeten'), tekst('controle.waarMag')],
        [tekst('controle.rijbewijs'), tekst('controle.inOrde')],
        [tekst('controle.eerderBekeurd'), tekst('controle.nee')],
      ];
    },
    goed: 0,
    get uitleg() {
      return tekst('controle.eenPaarKilometer');
    },
  },
  {
    get waarom() {
      return tekst('controle.rijdtVeelTe');
    },
    get feiten() {
      return [
        [tekst('controle.gemeten'), tekst('controle.waarMag2')],
        [tekst('controle.rijbewijs'), tekst('controle.inOrde')],
        [tekst('controle.eerderBekeurd'), tekst('controle.eenKeer')],
      ];
    },
    goed: 1,
    get uitleg() {
      return tekst('controle.zoHardIs');
    },
  },
  {
    get waarom() {
      return tekst('controle.heeftEenKapot');
    },
    get feiten() {
      return [
        [tekst('controle.achterlicht'), tekst('controle.linksStuk')],
        [tekst('controle.lampBijZich'), tekst('controle.ja')],
        [tekst('controle.verder'), tekst('controle.allesInOrde')],
      ];
    },
    goed: 0,
    get uitleg() {
      return tekst('controle.snelTeMaken');
    },
  },
  {
    get waarom() {
      return tekst('controle.zatMetDe');
    },
    get feiten() {
      return [
        [tekst('controle.telefoon'), tekst('controle.inDeHand')],
        [tekst('controle.rijbewijs'), tekst('controle.inOrde')],
        [tekst('controle.gordel'), tekst('controle.om')],
      ];
    },
    goed: 1,
    get uitleg() {
      return tekst('controle.eenTelefoonVasthouden');
    },
  },
  {
    get waarom() {
      return tekst('controle.rijdtZonderGordel');
    },
    get feiten() {
      return [
        [tekst('controle.gordel'), tekst('controle.nietOm')],
        [tekst('controle.rijbewijs'), tekst('controle.inOrde')],
        [tekst('controle.snelheid'), tekst('controle.waarMag3')],
      ];
    },
    goed: 1,
    get uitleg() {
      return tekst('controle.zonderGordelRijden');
    },
  },
  {
    get waarom() {
      return tekst('controle.reedVolgensEen');
    },
    get feiten() {
      return [
        [tekst('controle.camerabeeld'), tekst('controle.hetLichtStond')],
        [tekst('controle.rijbewijs'), tekst('controle.inOrde')],
        [tekst('controle.auto'), tekst('controle.allesInOrde')],
      ];
    },
    goed: 2,
    get uitleg() {
      return tekst('controle.erIsNiets');
    },
  },
  {
    get waarom() {
      return tekst('controle.staatOpDe');
    },
    get feiten() {
      return [
        [tekst('controle.rijbewijs'), tekst('controle.geldig')],
        [tekst('controle.verzekering'), tekst('controle.betaald')],
        [tekst('controle.bandenEnLichten'), tekst('controle.goed')],
      ];
    },
    goed: 2,
    get uitleg() {
      return tekst('controle.allesKloptJe');
    },
  },
];
const BESLUIT = () => [tekst('controle.waarschuwing'), tekst('controle.bekeuring'), tekst('controle.doorrijden')];
let zaken = [];
export function startControle(plek) {
  const e = wegBij(plek.x, plek.z);
  if (!e) return false;
  const a = e.p[0],
    b = e.p[e.p.length - 1],
    R = new Route(CARS, carOff, 7);
  R.start(e, e.o || Math.hypot(b[0] - pl.x, b[2] - pl.z) > Math.hypot(a[0] - pl.x, a[2] - pl.z) ? 1 : -1, 0.4);
  R.s = R.s0;
  const q = R.at(R.s);
  vrijmaken(q.x, q.z, 14);
  const c = makeCar({
    type: kies(['mini21', 'tesla', 'merc', 'tt', 'etron']),
    col: kies([
      [0.02, 0.3, 0.16],
      [0.55, 0.56, 0.58],
      [0.7, 0.04, 0.03],
      [0.04, 0.1, 0.34],
      [0.85, 0.55, 0.02],
    ]),
    bel: -1,
    x: q.x,
    y: q.y,
    z: q.z,
    h: Math.atan2(-q.dz, q.dx),
    state: 'racer',
    R,
    v: 0,
  });
  cars.add(c);
  if (!zaken.length) zaken = door(ZAKEN);
  zetO({
    soort: 'controle',
    fase: 'wacht',
    c,
    autos: [c],
    zaak: zaken.pop(),
    uit: 0,
    tik: 0,
    zien: 0,
    ver: 0,
    vlucht: Math.random() < 0.2,
  });
  return true;
}
/** rustig rijden: afremmen voor bochten en voor wat ervoor staat; bij een stopteken naar de kant */
export function rij(dt, wil) {
  const c = O.c,
    R = c.R;
  R.extend();
  R.trim(R.s);
  wil = Math.min(wil, R.at(R.s + 4 + c.v).v * 1.3);
  if (wil > 0) {
    const co = Math.cos(c.h),
      si = -Math.sin(c.h);
    cars.near(c.x + co * 6, c.z + si * 6, 6, o => {
      if (o === c || o.driven || o.hide) return;
      const dx = o.x - c.x,
        dz = o.z - c.z,
        voor = dx * co + dz * si;
      if (voor > 2 && voor < 9 && Math.abs(dz * co - dx * si) < 1.6 && Math.abs(o.y - c.y) < 2) wil = 0;
    });
  }
  c.v = Math.max(0, c.v + clamp(wil - c.v, -5 * dt, 2.5 * dt));
  R.s = Math.min(R.s + c.v * dt, R.p[R.p.length - 1].s - 1.5);
  O.uit +=
    ((O.fase === 'rijdt' || O.fase === 'weg' ? 0 : 1.6 * ZIJ) - O.uit) * Math.min(1, dt * 0.9 * Math.min(1, c.v / 3));
  const f = R.at(R.s + 1.3),
    r = R.at(R.s - 1.3),
    h = Math.atan2(-(f.z - r.z), f.x - r.x);
  c.h += angDiff(c.h, h) * Math.min(1, dt * 8);
  const mx = (f.x + r.x) / 2,
    mz = (f.z + r.z) / 2,
    p = { x: mx + Math.sin(h) * O.uit, z: mz + Math.cos(h) * O.uit };
  if (Math.abs(O.uit) > 0.2) collide(p, 0.9, c.y, 1.3);
  c.x = p.x;
  c.z = p.z;
  c.y = ground(p.x, p.z, c.y + 2).h;
  c.dist += c.v * dt;
  c.brake = O.fase !== 'rijdt';
  c.bvx = c.bvz = c.bspin = 0;
  c.stun = 0;
  c.vx = Math.cos(c.h) * c.v;
  c.vz = -Math.sin(c.h) * c.v;
  cars.move(c);
}
/** het raam van de bestuurder, aan de straatkant */
export const raam = c => ({ x: c.x - Math.sin(c.h) * 1.6 * ZIJ, z: c.z - Math.cos(c.h) * 1.6 * ZIJ });
export function stapControle(dt, sirene) {
  const c = O.c,
    d = afstand(c);
  O.ver = d > 260 && O.fase !== 'wacht' ? O.ver + dt : 0;
  if (O.ver > 12) return ctx.klaar(false, tekst('controle.kwijt'));
  if (O.fase === 'wacht') {
    if (d < 70) {
      O.fase = 'rijdt';
      ui.toast(tekst('controle.daarRijdtHij'), 'controle');
      speel('knop', 0.8);
    }
    return;
  }
  if (O.fase === 'rijdt') {
    const achter = (c.x - pl.x) * Math.cos(c.h) - (c.z - pl.z) * Math.sin(c.h);
    O.zien = sirene && d < 30 && achter > 2 ? O.zien + dt : Math.max(0, O.zien - dt);
    rij(dt, d > 120 ? 3 : 8);
    if (O.zien > 1.2) {
      if (O.vlucht) {
        const auto = c;
        O.autos = [];
        ui.toast(tekst('controle.hijStoptNiet'), '112');
        speel('turbo', 0.9);
        ctx.naarVlucht(auto);
        return;
      }
      O.fase = 'stopt';
      speel('blij', 0.6);
      ui.toast(tekst('controle.hijZetZijn'), 'controle');
    }
    return;
  }
  rij(dt, 0);
  if (O.fase === 'stopt' && c.v < 0.2) {
    O.fase = 'staat';
    ui.toast(tekst('controle.hijStaatStil'), 'controle');
  }
}
export function doeControle() {
  const z = O.zaak;
  O.fase = 'gesprek';
  sfx.piep?.();
  const besluit = i => {
    if (!O || O.fase !== 'gesprek') return;
    say(
      { x: O.c.x, y: O.c.y, z: O.c.z },
      i === 2
        ? tekst('controle.fijneDienstNog')
        : i === 1
          ? tekst('controle.jammerMaarU')
          : tekst('controle.ikZalErop'),
      3
    );
    const c = O.c;
    O.autos = [c];
    O.fase = 'weg';
    if (i === z.goed)
      ctx.klaar(true, tekst('controle.goedBesluit', { besluit: BESLUIT()[i].toLowerCase() }), 60, z.uitleg);
    else ctx.klaar(false, tekst('controle.nietGoed', { besluit: BESLUIT()[i].toLowerCase() }), 0, z.uitleg);
  };
  toonUitslag({
    kop: tekst('controle.controle'),
    meta: { vraag: 1 },
    baan: tekst('controle.deBestuurderWat', { waarom: z.waarom }),
    rijen: z.feiten.map(([naam, tijd]) => ({ naam, tijd })),
    tekst: tekst('controle.gevaarlijkIsEen'),
    knoppen: BESLUIT().map((t, i) => [t, () => besluit(i)]),
  });
}
