// Taxiritten: een klant ophalen en op tijd wegbrengen.
import { STAD } from '../../engine/kern/stad.js';
import * as T from 'three';
import { ground, G } from '../../engine/kern/core.js';
import { nearest, CARS } from '../../engine/wereld/net.js';
import { pl } from '../../engine/speler/player.js';
import { S, save, addMoney } from '../../engine/kern/voortgang.js';
import { PLACES } from '../game.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { pick } from '../stadextra.js';
import { postNieuws } from './nieuws.js';

// ---- 4. TAXI-DIENST
let taxi = null;
let taxiGoalM = null,
  taxiFareM = null;
export const activeTaxi = () => taxi;
const TAXI_ZINNEN = [
  '"Naar het centrum graag, en trap maar door."',
  '"Ik heb een afspraak die eigenlijk gisteren was."',
  '"Geen radiozender over rotondes, alsjeblieft."',
  '"Snel! Mijn frikandelbroodje wordt koud!"',
  '"Volg die blauwe bus!"',
];

function maakTaxiPlek() {
  const cand = PLACES.filter(p => {
    const d = Math.hypot(p[2] - pl.x, p[3] - pl.z);
    return d > 180 && d < 950;
  });
  const p = pick(cand.length ? cand : PLACES);
  const q = nearest(p[2], p[3], CARS, 120) || { x: p[2], z: p[3], y: ground(p[2], p[3]).h };
  return { naam: p[1], x: q.x, z: q.z, y: ground(q.x, q.z, q.y + 1).h };
}

export function startTaxi() {
  if (pl.mode !== 'car') {
    ui.toast('Stap eerst in een auto voor de taxi-dienst');
    return false;
  }
  if (taxi) {
    stopTaxi('Taxi-dienst gestopt');
    return true;
  }
  const a = Math.random() * Math.PI * 2,
    r = 55 + Math.random() * 65;
  const q = nearest(pl.x + Math.cos(a) * r, pl.z + Math.sin(a) * r, CARS, 80);
  if (!q) return false;
  const drop = maakTaxiPlek();
  taxi = {
    aboard: false,
    fx: q.x,
    fz: q.z,
    fy: ground(q.x, q.z, q.y + 1).h,
    dx: drop.x,
    dz: drop.z,
    dy: drop.y,
    naam: drop.naam,
    t: 75,
    ritten: S.taxi || 0,
  };
  ui.toast('Taxi-dienst gestart! Haal de klant op (gele T op de kaart)');
  postNieuws(`Ongewone taxiservice waargenomen in de straten van ${STAD.naam}.`);
  return true;
}

export function stopTaxi(msg) {
  taxi = null;
  if (taxiFareM) taxiFareM.visible = false;
  if (taxiGoalM) taxiGoalM.visible = false;
  if (msg) ui.toast(msg);
}

/** de lichtbundels bij de klant en de bestemming van een taxirit */
export function bouwTaxi(sc) {
  const beamGeo = new T.CylinderGeometry(1.1, 1.1, 16, 16, 1, true).translate(0, 8, 0);
  taxiFareM = new T.Mesh(
    beamGeo,
    new T.MeshBasicMaterial({
      color: 0xffd24a,
      transparent: true,
      opacity: 0.35,
      side: T.DoubleSide,
      depthWrite: false,
    })
  );
  taxiGoalM = new T.Mesh(
    beamGeo,
    new T.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.35,
      side: T.DoubleSide,
      depthWrite: false,
    })
  );
  taxiFareM.visible = taxiGoalM.visible = false;
  sc.add(taxiFareM, taxiGoalM);
}

/** elk beeld: de klant laten instappen, de klok laten lopen en afrekenen */
export function stapTaxi(dt) {
  if (taxi) {
    if (pl.mode !== 'car') {
      stopTaxi('Taxi-dienst beëindigd (uitgestapt)');
    } else {
      taxi.t -= dt;
      if (!taxi.aboard) {
        taxiFareM.visible = true;
        taxiGoalM.visible = false;
        taxiFareM.position.set(taxi.fx, taxi.fy, taxi.fz);
        if (Math.hypot(pl.x - taxi.fx, pl.z - taxi.fz) < 8) {
          taxi.aboard = true;
          taxi.t = 70;
          sfx.ok();
          ui.toast(`Klant ingestapt: ${pick(TAXI_ZINNEN)} Naar ${taxi.naam}`);
        }
      } else {
        taxiFareM.visible = false;
        taxiGoalM.visible = true;
        taxiGoalM.position.set(taxi.dx, taxi.dy, taxi.dz);
        if (Math.hypot(pl.x - taxi.dx, pl.z - taxi.dz) < 11) {
          const fooi = Math.max(15, Math.round(25 + taxi.t * 0.5));
          addMoney(fooi);
          S.taxi = (S.taxi || 0) + 1;
          save();
          sfx.win();
          G.egg?.('taxi');
          ui.toast(`Afgezet bij ${taxi.naam}! +€ ${fooi}`);
          stopTaxi();
        }
      }
      if (taxi && taxi.t <= 0) {
        sfx.bad();
        stopTaxi(`Te laat! De klant ${STAD.tram ? 'neemt de sneltram wel' : 'gaat wel lopen'}.`);
      }
    }
  }
}
