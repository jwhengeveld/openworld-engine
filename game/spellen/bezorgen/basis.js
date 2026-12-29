// Wat de drie diensten van Bezorgen delen: de stand van de ronde, fiets of bus, records en de afrekening.
import { G, ground } from '../../engine/kern/core.js';
import { STAD, sleutel } from '../../engine/kern/stad.js';
import { pl, place, enterCar } from '../../engine/speler/player.js';
import { camOpnieuw } from '../../engine/speler/camera.js';
import { cars, moving, makeCar } from '../../engine/leven/actors.js';
import { nearest, CARS } from '../../engine/wereld/net.js';
import { addMoney } from '../../engine/kern/voortgang.js';
import { speel } from '../../engine/geluid/klank.js';
import { sfx } from '../../engine/geluid/audio.js';
import { toonUitslag } from '../uitslag.js';
import { klok } from '../deel.js';
import { DIENSTNAAM } from './teksten.js';
import { geld } from '../../engine/kern/taal/taal.js';
import { t } from './taal/index.js';

/** fase: 'uit', 'laden', 'plan' (volgorde kiezen), 'rit', 'klaar'; beurt telt op zodat een afgebroken lading niets meer doet */
export const B = {
  aan: false,
  fase: 'uit',
  beurt: 0,
  dienst: 'krant',
  lengte: 'gewoon',
  voer: 'fiets',
  t: 0,
  T: 0,
  verdiend: 0,
  reeks: 0,
  besteReeks: 0,
  uur: null,
  fiets: null,
  bus: null,
  oudSoort: undefined,
  keus: null,
};
export const LENGTES = ['kort', 'gewoon', 'lang'],
  VOLGORDE = ['krant', 'pakket', 'maaltijd'];

// ---- wat bewaard blijft: welke diensten je af hebt, sterren en je beste ronde
export const boek = () => {
  try {
    const b = JSON.parse(localStorage.getItem(sleutel('bezorgen')));
    if (b?.ster) return b;
  } catch {}
  return { ster: {}, best: {} };
};
const bewaarBoek = b => {
  try {
    localStorage.setItem(sleutel('bezorgen'), JSON.stringify(b));
  } catch {}
};
export const open = d => d === 'krant' || !!boek().ster[VOLGORDE[VOLGORDE.indexOf(d) - 1]];
export const volgende = () => VOLGORDE.find(d => open(d) && !boek().ster[d]) || 'krant';
export const sterren = n => '\u2605'.repeat(n) + '\u2606'.repeat(3 - n);

export const goed = (v = 0.7) => speel('goed', v),
  fout = (v = 0.6) => speel('fout', v);
/** een aflevering die lukt telt de reeks op; geeft de bonus die daarbij hoort */
export function reeksErbij() {
  B.reeks++;
  B.besteReeks = Math.max(B.besteReeks, B.reeks);
  if (B.reeks % 5) return 0;
  speel('blij', 0.7);
  return 2;
}

// ---- halverwege bewaren: kleine gewone gegevens, en nakijken wat er terugkomt
export const kort = v => Math.round(v * 100) / 100;
/** een rij die met minstens n getallen begint */
export const getallen = (a, n) => Array.isArray(a) && a.length >= n && a.slice(0, n).every(Number.isFinite);

// ---- voertuigen
/** op de fiets of scooter op (x, z); de scooter gebruikt dezelfde besturing, maar haalt een hogere snelheid (zie duw) */
export function opFiets(x, z, h) {
  place(x, z, h);
  const q = (B.fiets ||= [0, 0, 0, 0, 1, null]);
  q[0] = x;
  q[1] = ground(x, z).h;
  q[2] = z;
  q[3] = h;
  q.uit = 1;
  if (B.oudSoort === undefined) B.oudSoort = pl.soort ?? null;
  const scooter = B.voer === 'scooter';
  pl.soort = scooter ? 'vespa' : 'oma';
  Object.assign(pl, {
    mode: 'bike',
    bi: q,
    bc: scooter ? [0.45, 0.06, 0.04] : [0.04, 0.12, 0.28],
    h,
    yaw: h - Math.PI / 2,
    v: 0,
    vx: 0,
    vz: 0,
    steer: 0,
    lean: 0,
    show: false,
  });
  camOpnieuw();
}
/** elk beeld: de scooter trekt verder door dan een fiets, maar niet door het gras */
export function duw(dt, gas) {
  if (B.voer === 'scooter' && pl.mode === 'bike' && gas > 0 && pl.v > 1 && ![10, 11, 12, 16, 23].includes(pl.gc))
    pl.v = Math.min(12.5, pl.v + 5.5 * gas * dt);
}
/** in een eigen bestelbus zonder opschrift */
export function inBus(x, z, h) {
  place(x, z, h);
  for (let i = moving.length - 1; i >= 0; i--)
    if (Math.hypot(moving[i].x - x, moving[i].z - z) < 18) {
      cars.del(moving[i]);
      moving.splice(i, 1);
    }
  if (B.bus) cars.del(B.bus);
  const c = (B.bus = makeCar({
    type: 'sprinter',
    col: [0.06, 0.2, 0.3],
    x,
    z,
    y: pl.y,
    h,
    state: 'park',
    gestolen: true,
    bel: -1,
  }));
  cars.add(c);
  enterCar(c);
  pl.yaw = h - Math.PI / 2;
}
/** een beginpunt op de rijweg bij (x, z), met de richting van de weg */
export function opWeg(x, z, ok = CARS) {
  const q = nearest(x, z, ok, 120) || nearest(x, z, () => true, 200);
  return q ? { x: q.x, z: q.z, h: q.h } : { x, z, h: 0 };
}
export function voertuigWeg() {
  if (B.fiets) {
    B.fiets.uit = 1;
    if (G.bikeScatter) G.bikeScatter.x = 1e9;
  }
  if (B.oudSoort !== undefined) {
    pl.soort = B.oudSoort || undefined;
    B.oudSoort = undefined;
  }
  if (B.bus && B.bus !== pl.car) cars.del(B.bus);
  B.bus = null;
}

// ---- afrekenen
/** o: { sterren, rijen: [[naam, waarde]], tekst, klaar (alles bezorgd), tellers: { naam: aantal }, hoogste: { naam: waarde }, opnieuw } */
export async function reken(o) {
  if (B.fase === 'klaar') return;
  B.fase = 'klaar';
  const mijn = B.beurt,
    d = B.dienst,
    k = `${d}-${B.lengte}`,
    b = boek(),
    oud = b.best[k];
  const euro = Math.round(B.verdiend),
    record = o.klaar && (!oud || B.t < oud.t);
  if (record) b.best[k] = { t: Math.round(B.t * 10) / 10, euro };
  if (o.sterren > (b.ster[d] || 0)) b.ster[d] = o.sterren;
  const nieuw = o.sterren && VOLGORDE[VOLGORDE.indexOf(d) + 1],
    vrij = nieuw && !boek().ster[d] ? DIENSTNAAM[nieuw] : null;
  bewaarBoek(b);
  if (euro) addMoney(euro);
  speel(o.sterren ? 'gewonnen' : 'klaar', 0.8);
  try {
    const g = await import('../groei/groei.js');
    if (o.sterren) g.tel('bez_klaar');
    for (const [n, v] of Object.entries(o.tellers || {})) g.tel(n, v);
    for (const [n, v] of Object.entries({
      bez_diensten: Object.keys(b.ster).length,
      bez_reeks: B.besteReeks,
      ...o.hoogste,
    }))
      g.zet(n, v);
  } catch {}
  if (mijn !== B.beurt) return;
  if (o.sterren)
    dispatchEvent(
      new CustomEvent('ng-gedaan', {
        detail: { soort: 'bezorg_' + d, id: d, punten: 20 + o.sterren * 20, stad: STAD.id },
      })
    );
  const rijen = [
    [t('uitslag.sterren'), sterren(o.sterren)],
    ...o.rijen,
    [t('uitslag.verdiend'), geld(euro)],
    [t('uitslag.tijd'), klok(B.t)],
  ];
  if (oud) rijen.push([t('uitslag.besteTijd'), klok(record ? B.t : oud.t)]);
  toonUitslag({
    kop: o.sterren === 3 ? t('uitslag.vakwerk') : o.sterren ? t('uitslag.rondeKlaar') : t('uitslag.nietGehaald'),
    baan: t('uitslag.bezorgen', { dienst: DIENSTNAAM[d].toLowerCase() }),
    meta: { gewonnen: o.sterren > 0 },
    rijen: rijen.map(([naam, tijd], i) => ({ naam, tijd, ik: !i })),
    tekst: [
      o.tekst,
      vrij && t('uitslag.vrijgespeeld', { dienst: vrij.toLowerCase() }),
      record && oud && t('uitslag.snellerDanOoit'),
    ]
      .filter(Boolean)
      .join(' '),
    knoppen: [
      vrij
        ? [t('uitslag.naarDe', { dienst: vrij.toLowerCase() }), () => o.opnieuw(nieuw)]
        : [t('uitslag.nogEenKeer'), () => o.opnieuw(d)],
      [t('uitslag.andereDienst'), () => G.kiesSpel('bezorgen')],
      [t('uitslag.rondlopen'), () => G.switchMode('vrij')],
    ],
  });
}
