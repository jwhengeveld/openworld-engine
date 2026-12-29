// "Ga hierheen": je op een plek van de kaart neerzetten. Te voet op de stoep, met een voertuig op de rijbaan in de goede richting,
// nooit in een gebouw, in het water of onder de grond. Of het mag zegt het spel zelf in zijn spel.js:
//   reizen: 'waarom niet'            nooit verplaatsen in dit spel
//   reizen: () => bezig ? 'waarom' : ''   alleen soms niet
import { G, ground, cls, deck, collide, rayWalls, inGarage, werk, angDiff } from '../../engine/kern/core.js';
import { ZIJ } from '../../engine/kern/stad.js';
import { nearSegs, CARS } from '../../engine/wereld/net.js';
import { stroomKlaar } from '../../engine/wereld/world.js';
import { vakKlaar } from '../../engine/wereld/vakken.js';
import { cars, carOff } from '../../engine/leven/actors.js';
import { inside } from '../../engine/wereld/shops.js';
import { pl, place } from '../../engine/speler/player.js';
import { ui } from '../../engine/kern/melding.js';
import { game } from '../game.js';
import { activeRace } from '../race/race.js';
import { activeTaxi } from '../stadextra.js';
import { activeMissie } from '../missies.js';
import { zoektNog } from '../actie/politie.js';
import { wisBestemming } from './route.js';
import { t as tekst } from '../taal/index.js';

/** waarom verplaatsen nu niet kan; leeg als het mag */
export function reisReden() {
  const s = G.GAME_MODES?.find(m => m.id === G.gameMode),
    r = typeof s?.reizen === 'function' ? s.reizen() : s?.reizen;
  if (r) return typeof r === 'string' ? r : tekst('reis.zelf');
  if (s?.type || s?.entry) return tekst('reis.zelf'); // een los spelpakket
  if (game.job || activeMissie()) return tekst('reis.opdracht');
  if (activeRace()) return tekst('reis.race');
  if (activeTaxi()) return tekst('reis.klant');
  if (G.wantedLevel > 0 || zoektNog()) return tekst('reis.politie');
  if (pl.mode === 'boat') return tekst('reis.boord');
  if (pl.mode === 'plane' || pl.mode === 'drone') return tekst('reis.lucht');
  return '';
}

const WATER = 17,
  HUIS = 18,
  NIET = new Set([0, 11, 12, 13, 17, 18, 19, 23]) /* niets, struiken, bos, tuin, water, gebouw, spoor, oever */,
  STOEP = new Set([2, 5, 6, 9, 14, 15, 20]),
  BERM = new Set([...NIET, 10, 16, 22]);
/** op een brug of viaduct is de klasse van de grond eronder niet van belang */
const nat = (x, z, y, c = cls(x, z)) => {
  const d = deck(x, z);
  return (c === WATER || c === HUIS) && !(d !== null && Math.abs(d - y) < 0.7);
};
/** kan een mens hier staan? q is het dichtstbijzijnde punt van een weg of pad: daar moet je vandaan kunnen komen */
function staat(x, z, q) {
  const y = ground(x, z, q.y + 1.2).h;
  if (Math.abs(y - q.y) > 2.5) return null;
  const d = deck(x, z),
    brug = d !== null && Math.abs(d - y) < 0.7,
    c = cls(x, z);
  if (!brug && NIET.has(c)) return null;
  for (let a = 0; a < 6.2; a += Math.PI / 4) if (nat(x + Math.cos(a) * 0.8, z + Math.sin(a) * 0.8, y)) return null;
  const p = { x, z };
  collide(p, 0.5, y, 1.7);
  if (Math.hypot(p.x - x, p.z - z) > 0.03 || inGarage(x, z, y)) return null;
  if (rayWalls(x, y + 1, z, q.x, q.y + 1, q.z) < 1) return null; // een muur tussen de weg en hier: een binnenplaats of een huis
  let vrij = true;
  cars.near(x, z, 4, o => {
    if (Math.hypot(o.x - x, o.z - z) < 2.4) vrij = false;
  });
  return vrij ? { x, z, y, stoep: brug || STOEP.has(c) } : null;
}
/** punten van de wegen rond (x, z), elke twee meter */
function wegpunten(x, z, r, ok) {
  const L = [];
  nearSegs(x, z, r, (e, k) => {
    if (!ok(e.k, e)) return;
    const a = e.p[k],
      b = e.p[k + 1],
      dx = b[0] - a[0],
      dz = b[2] - a[2],
      l = Math.hypot(dx, dz),
      n = Math.max(1, Math.ceil(l / 2));
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        px = a[0] + dx * t,
        pz = a[2] + dz * t,
        d = Math.hypot(px - x, pz - z);
      if (d < r)
        L.push({
          x: px,
          z: pz,
          y: a[1] + (b[1] - a[1]) * t,
          d,
          e,
          dx: dx / (l || 1),
          dz: dz / (l || 1),
          ruim: Math.min(a[3], b[3]),
        });
    }
  });
  return L.sort((a, b) => a.d - b.d);
}
/** liever niet op de rijbaan: hoe dichter bij het midden van een straat met auto's, hoe slechter */
const rijbaan = (w, d) => (w.e.k <= 5 ? Math.max(0, 9 - 2.5 * d) : 0);
/** een plek op de stoep bij (x, z), of null; de stad moet daar al geladen zijn */
export function opDeStoep(x, z, kop) {
  for (const r of [60, 160, 400]) {
    const W = wegpunten(x, z, r, () => true);
    let best = null,
      bs = 1e9;
    // de plek zelf telt ook: een plein of een grasveld
    if (W.length) {
      const q = staat(x, z, W[0]);
      if (q) {
        best = q;
        bs = (q.stoep ? 0 : 5) + rijbaan(W[0], W[0].d);
      }
    }
    for (const w of W) {
      if (w.d - 6 > bs) break;
      for (const o of [0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6, -6]) {
        const q = staat(w.x - w.dz * o, w.z + w.dx * o, w);
        if (!q) continue;
        const s = Math.hypot(q.x - x, q.z - z) + (q.stoep ? 0 : 6) + rijbaan(w, Math.abs(o));
        if (s < bs) {
          bs = s;
          best = q;
        }
      }
    }
    if (best)
      return { ...best, h: Math.hypot(x - best.x, z - best.z) > 3 ? Math.atan2(-(z - best.z), x - best.x) : kop };
  }
  return null;
}
/** een vrije plek op de eigen rijstrook bij (x, z), of null */
function opDeWeg(x, z, fiets, kop) {
  const ok = fiets ? k => k >= 3 && k <= 7 : CARS;
  for (const [r, streng] of [
    [80, true],
    [250, true],
    [700, true],
    [700, false],
  ])
    for (const w of wegpunten(x, z, r, ok)) {
      let h = Math.atan2(-w.dz, w.dx);
      if (!w.e.o && Math.abs(angDiff(h, kop)) > Math.PI / 2) h += Math.PI;
      const o = Math.min(fiets ? 0.9 : carOff(w.e), w.ruim) * ZIJ,
        X = w.x + Math.sin(h) * o,
        Z = w.z + Math.cos(h) * o,
        y = ground(X, Z, w.y + 1.2).h;
      if (
        Math.abs(y - w.y) > 2.5 ||
        nat(X, Z, y) ||
        inGarage(X, Z, y) ||
        (streng && !(deck(X, Z) !== null) && BERM.has(cls(X, Z)))
      )
        continue; // liever op de stenen dan in de berm
      const lang = fiets ? 0.8 : 1.6,
        co = Math.cos(h),
        si = -Math.sin(h);
      if (nat(X + co * lang, Z + si * lang, y) || nat(X - co * lang, Z - si * lang, y)) continue;
      const p = { x: X, z: Z };
      collide(p, fiets ? 0.4 : 1, y, 1.5);
      if (Math.hypot(p.x - X, p.z - Z) > 0.15) continue;
      let vrij = true;
      cars.near(X, Z, 8, c => {
        if (c !== pl.car && Math.hypot(c.x - X, c.z - Z) < (fiets ? 3 : 5.5)) vrij = false;
      });
      if (vrij) return { x: X, z: Z, y, h };
    }
  return null;
}

/** een plek op de weg voor een auto die naast de speler klaarstaat, hooguit `ver` meter weg, of null */
export const wegNaast = (ver = 90) => {
  const q = opDeWeg(pl.x, pl.z, false, pl.h);
  return q && Math.hypot(q.x - pl.x, q.z - pl.z) < ver ? q : null;
};

/** de stad rond (x, z) laden en afmaken. Zolang G.laadPlek staat, houdt het beeld die plek vast in plaats van de plek van de camera */
export async function laadPlek(x, z) {
  let klaar = false;
  const hier = (G.laadPlek = { x, z }),
    laden = stroomKlaar(x, z)
      .catch(() => {})
      .then(() => {
        klaar = true;
      });
  await vakKlaar(x, z); // in een live stad kan dat stuk nog in de maak zijn
  for (const tot = performance.now() + 15000; performance.now() < tot && G.laadPlek === hier;) {
    const rest = werk(14);
    if (klaar && !rest) break;
    await wacht(16);
  }
  await laden;
}

let bezig = false;
const wacht = ms => new Promise(r => setTimeout(r, ms));
/** naar (x, z); geeft terug of het gelukt is */
export async function reis(x, z, naam) {
  if (bezig || reisReden()) return false;
  bezig = true;
  const f = document.getElementById('fade');
  f.classList.add('on');
  G.kaartPauze = true; // het spel staat even stil: niets botst of valt tijdens het laden
  try {
    await wacht(380);
    if (inside.on) {
      const x0 = pl.x,
        z0 = pl.z;
      place(x0, z0);
    }
    G.eye.set(x, ground(x, z).h + 2, z);
    await laadPlek(x, z);
    G.eye.set(x, G.eye.y, z);
    const rijdt = pl.mode === 'car' || pl.mode === 'bike',
      q = rijdt ? opDeWeg(x, z, pl.mode === 'bike', pl.h) : opDeStoep(x, z, pl.h);
    if (!q) {
      G.eye.set(pl.x, pl.y + 2, pl.z);
      ui.toast(tekst('reis.geenPlek'), 'reis');
      return false;
    }
    if (rijdt) {
      Object.assign(pl, {
        x: q.x,
        z: q.z,
        y: q.y + (pl.mode === 'car' ? 0.15 : 0),
        h: q.h,
        yaw: q.h - Math.PI / 2,
        v: 0,
        vx: 0,
        vz: 0,
        vy: 0,
        steer: 0,
      });
      if (pl.car) Object.assign(pl.car, { x: pl.x, y: pl.y, z: pl.z, h: pl.h, v: 0, pitch: 0, roll: 0 });
    } else {
      place(q.x, q.z, q.h);
      pl.y = q.y;
    }
    G.eye.set(q.x, q.y + 2, q.z);
    wisBestemming();
    if (naam) ui.toast(tekst('reis.ben', { naam }), 'reis');
    return true;
  } finally {
    G.laadPlek = null;
    G.kaartPauze = false;
    await wacht(250);
    f.classList.remove('on');
    bezig = false;
  }
}
