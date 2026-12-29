// Andere kleren, een andere lakkleur en de auto weer heel of rechtop.
import { uitlegToets } from '../../engine/kern/toetsen.js';
import { STAD } from '../../engine/kern/stad.js';
import { G, ground } from '../../engine/kern/core.js';
import { cars } from '../../engine/leven/actors.js';
import { nearest, CARS } from '../../engine/wereld/net.js';
import { pl } from '../../engine/speler/player.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { puff } from '../../engine/effect/fx.js';
import { repareer } from '../../engine/speler/botsen.js';
import { setWeather, setSeason } from '../../engine/beeld/sky.js';
import { zetLive } from '../../engine/kern/live.js';
import { postNieuws } from './nieuws.js';

// ---- 2. GECUREERDE SFEER-LOOKS (geïnspireerd op osm_3d_model looks.js [MIT])
export const LOOKS = [
  { id: 'nu', naam: `Echt ${STAD.naam} (Nu)`, live: true },
  { id: 'avond', naam: 'Gouden Avondzon', hour: 19.3, wx: 'helder', sz: 'zomer' },
  { id: 'neon', naam: 'Neon Nacht-Race', hour: 23.2, wx: 'helder', sz: 'zomer' },
  { id: 'winter', naam: 'Noordse Winterochtend', hour: 9.2, wx: 'regen', sz: 'winter' },
  { id: 'mist', naam: 'Mysterieuze Mist', hour: 7.4, wx: 'mist', sz: 'herfst' },
  { id: 'zondag', naam: 'Zomerse Zondag', hour: 13.5, wx: 'wolken', sz: 'lente' },
];
let lookIdx = 0;
export function volgendeLook() {
  lookIdx = (lookIdx + 1) % LOOKS.length;
  const L = LOOKS[lookIdx];
  if (L.live) {
    zetLive(true);
    ui.toast(`Sfeer: ${L.naam}`, 'look');
  } else {
    zetLive(false);
    setSeason(L.sz, true);
    setWeather(L.wx, true);
    G.hour = L.hour;
    ui.toast(`Sfeer: ${L.naam}`, 'look');
    postNieuws(`Weerbericht: ${STAD.naam} schakelt over naar "${L.naam}".`);
  }
  return L.naam;
}

// ---- 3. LAKKLEUREN & AUTO-HERSTEL
const LAK = [
  [0.85, 0.04, 0.04], // Race-rood
  [0.04, 0.28, 0.88], // Kobaltblauw
  [0.98, 0.72, 0.05], // Goudgeel
  [0.08, 0.78, 0.28], // Neon-groen
  [0.96, 0.34, 0.04], // Oranje
  [0.92, 0.92, 0.94], // Parelmoer wit
  [0.04, 0.04, 0.05], // Matzwart
  [0.58, 0.08, 0.78], // Paars metallic
  [0.02, 0.72, 0.78], // Cyaan
  [0.88, 0.12, 0.48], // Magenta
  [0.42, 0.44, 0.48], // Titanium grijs
  [0.12, 0.38, 0.22], // British Racing Green
];
let lakIdx = 0;
export function lakKleur(gratis = false) {
  if (pl.mode !== 'car' || !pl.car) {
    ui.toast('Stap eerst in een auto om de lak te spuiten');
    return false;
  }
  lakIdx = (lakIdx + 1) % LAK.length;
  pl.car.col = LAK[lakIdx];
  sfx.spray?.();
  for (let i = 0; i < 16; i++)
    puff(
      0,
      pl.x + (Math.random() - 0.5) * 2.5,
      pl.y + 0.7 + Math.random(),
      pl.z + (Math.random() - 0.5) * 2.5,
      0,
      0.8,
      0,
      0.55,
      0.9,
      LAK[lakIdx],
      0.55
    );
  if (gratis) ui.toast('Lak vernieuwd!');
  return true;
}

/** wie met gas erop niet meer vooruitkomt, wordt in een race na drie tellen teruggezet; daarbuiten krijg je een tip */
let vastT = -99;
export function vastTik() {
  if (pl.mode !== 'car' || !(pl.muur > 3)) return;
  if (document.getElementById('race-uit')) {
    pl.muur = 0;
    return;
  } // uitslag in beeld: laat de auto staan
  if (G.terugOpLijn?.()) {
    pl.muur = 0;
    autoHerstel();
  } else if (pl.muur > 4) {
    pl.muur = 0;
    if (G.time - vastT < 25) return;
    vastT = G.time;
    ui.toast(
      G.mobile
        ? 'Zit je vast? Kies Auto rechtzetten bij Keuzes'
        : `Zit je vast? Druk op ${uitlegToets('K')} om terug op de weg te komen`,
      'vast'
    );
  }
}
G.rechtzetten = () => autoHerstel();
export function autoHerstel() {
  if (pl.mode !== 'car' || !pl.car || document.getElementById('race-uit')) return false;
  const q = G.terugOpLijn?.() || nearest(pl.x, pl.z, CARS, 80);
  if (!q) return false;
  pl.x = q.x;
  pl.z = q.z;
  pl.h = q.h;
  pl.y = ground(q.x, q.z, q.y + 1).h + 0.15;
  pl.vx = pl.vz = pl.v = 0;
  pl.car.x = pl.x;
  pl.car.y = pl.y;
  pl.car.z = pl.z;
  pl.car.h = pl.h;
  pl.car.pitch = pl.car.roll = 0;
  repareer(pl.car);
  cars.move(pl.car);
  ui.toast('Auto gemaakt en rechtgezet op de rijbaan');
  return true;
}
