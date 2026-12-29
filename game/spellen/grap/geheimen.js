// De geheimen van deze map: aanmelden in de lijst van het logboek, vier keer per seconde kijken of er een gevonden is, en luisteren naar wat er in de stad gebeurt.
import { G, Hash, plekken } from '../../engine/kern/core.js';
import { haak } from '../../engine/kern/haken.js';
import { on, input } from '../../engine/kern/input.js';
import { S } from '../../engine/kern/voortgang.js';
import { ui } from '../../engine/kern/melding.js';
import { pl } from '../../engine/speler/player.js';
import { people } from '../../engine/leven/actors.js';
import { birds, geese, seated } from '../../engine/leven/life.js';
import { inside } from '../../engine/wereld/shops.js';
import { EGGS } from '../klus.js';
import { tel, zet } from '../groei/groei.js';
import { actief } from '../praat/praat.js';
import { GEHEIMEN } from './teksten/geheimen.js';
import { EIGEN_GEHEIM } from './eigen.js';
import { TOETSEN, teken } from './toetsen.js';
import { vulTekst } from '../../engine/kern/taal/taal.js';
import { t as tekst } from './taal/index.js';
import { gevonden } from './ei.js';

const rooster = n => {
    const H = new Hash(12),
      B = plekken(n);
    for (let i = 0; i < B.length; i += 5) H.add({ x: B[i], z: B[i + 2] });
    return H;
  },
  bij = (H, r) => {
    let b = null;
    H.near(pl.x, pl.z, r, o => {
      const d = Math.hypot(o.x - pl.x, o.z - pl.z);
      if (d < r && (!b || d < b.d)) b = { x: o.x, z: o.z, d };
    });
    return b;
  };
let L = [],
  lampen,
  banken,
  haltes,
  t = 0,
  sprongen = 0,
  hing = false,
  vorigUur = 0,
  px = 0,
  pz = 0,
  stil = 0;
const klad = new Map(),
  pas = [];

/** zet de geheimen in de lijst; wat deze stad niet kan (geen haltes, geen lampen) doet niet mee */
export function bouwGeheimen() {
  lampen = rooster('lamp');
  banken = rooster('bank');
  haltes = rooster('abri');
  const kan = {
    lamp: plekken('lamp').length > 0,
    bank: plekken('bank').length > 0,
    halte: plekken('abri').length > 0,
    spul: true,
    omgeving: true,
  };
  L = [...EIGEN_GEHEIM, ...GEHEIMEN].filter(g => (!g.nodig || kan[g.nodig]) && !EGGS.some(e => e[0] === g.id));
  // naam en tip volgen de taal, dus ze worden pas gelezen als iemand ze vraagt
  for (const g of L)
    EGGS.push(
      Object.defineProperties([g.id], {
        1: { get: () => g.naam, enumerable: true },
        2: { get: () => g.tip, enumerable: true },
      })
    );
  luister();
}

let groet = 0;
/** elke vogel heeft een vaste naam; de eerste groet is meteen een geheim */
function groetVogel() {
  if (!S.eggs.includes('g-eend')) return void (teken['g-eend'] = true);
  if (G.time < groet) return;
  groet = G.time + 3;
  const L = [...birds, ...geese];
  let i = 0,
    d = 1e9;
  L.forEach((h, k) => {
    const q = h.off || h.weg ? 1e9 : Math.hypot(h.x - pl.x, h.z - pl.z);
    if (q < d) [d, i] = [q, k];
  });
  const groeten = tekst.lijst('groet'),
    namen = tekst.lijst('namen');
  ui.toast(vulTekst(groeten[(Math.random() * groeten.length) | 0], { n: namen[(i * 7) % namen.length] }), 'vogelnaam');
}

function luister() {
  on('KeyH', () => {
    if (!actief() || pl.mode !== 'walk' || inside.on) return;
    const dicht = (A, r) => A.some(h => !h.off && !h.weg && Math.hypot(h.x - pl.x, h.z - pl.z) < r);
    if (dicht(birds, 6) || dicht(geese, 7)) groetVogel();
    const u = G.hour % 24;
    if (u > 11.85 && u < 12.2 && (dicht(people, 9) || dicht(seated, 9))) teken['g-noen'] = true;
    teken.groet = G.time;
  });
  // van de losse voorwerpen: roep('spul', soort, wat, voorwerp, getal)
  const om = new WeakMap();
  haak('spul', (soort, wat, o) => {
    if (!actief()) return;
    if (wat === 'schop') tel('grap_schop');
    if (wat === 'recht') tel('grap_recht');
    if (wat === 'doel' || wat === 'poort') tel('grap_doel');
    if (wat === 'bak') tel('grap_bak');
    if (wat === 'dak' && o?.s?.vorm === 'bol') teken['g-dakbal'] = true;
    if (soort === 'kliko' && wat === 'om' && o) {
      om.set(o, (om.get(o) || 0) + 1);
      if (om.get(o) >= 3) teken['g-kliko'] = true;
    }
    if (
      soort === 'kabouter' &&
      o?.thuis &&
      (wat === 'zet' || wat === 'ligt') &&
      Math.hypot(o.x - o.thuis[0], o.z - o.thuis[2]) > 100
    )
      teken['g-kabouterreis'] = true;
  });
  // van de omgeving: roep('daad', wat, ding)
  const bankjes = new Set(),
    bellen = new Map();
  haak('daad', (wat, q) => {
    if (!q || !actief()) return;
    const k = `${Math.round(q.x)},${Math.round(q.z)}`;
    if (wat === 'zit') {
      bankjes.add(k);
      zet('grap_banken', bankjes.size);
      if (bankjes.size >= 5) teken['g-bankier'] = true;
    }
    if (wat === 'vangst') tel('grap_vangst');
    if (wat === 'binnen') tel('grap_bezoek');
    if (wat === 'bel') {
      bellen.set(k, (bellen.get(k) || 0) + 1);
      if (bellen.get(k) >= 3) teken['g-aanhouder'] = true;
    }
  });
}

/** de stoepdans: vier keer van kant wisselen en dan springen, met toetsen, stick of vinger */
function dans() {
  const k = input.x < -0.5 ? -1 : input.x > 0.5 ? 1 : 0,
    u = pas[pas.length - 1];
  if (k && (!u || u.k !== k)) pas.push({ k, t: G.time });
  if (pas.length > 4) pas.shift();
  if (sprongen && pas.length === 4 && G.time - pas[0].t < 4.5) {
    if (pas[0].k === -1) teken['g-dansje'] = true;
    pas.length = 0;
  }
}

/** elk beeld: sprongen en danspasjes; vier keer per seconde de toetsen van alles wat nog niet gevonden is */
export function stapGeheimen(dt) {
  if (!actief()) {
    stil = t = sprongen = 0;
    return;
  }
  const lucht = pl.mode === 'walk' && pl.air > 0.05 && pl.vy > 0;
  if (lucht && !hing) sprongen++;
  hing = lucht;
  dans();
  if ((t += dt) < 0.25) return;
  const stap = Math.hypot(pl.x - px, pl.z - pz);
  stil = stap < 0.04 && !lucht && !pl.reis ? stil + t : 0;
  const uur = G.hour % 24,
    c = {
      dt: t,
      uur,
      vorigUur,
      stap: stap < 60 ? stap : 0,
      vaart: stap / t,
      stil,
      sprongen,
      lamp: bij(lampen, 6),
      bank: bij(banken, 2.6),
      halte: bij(haltes, 4.5),
    };
  px = pl.x;
  pz = pl.z;
  vorigUur = uur;
  t = sprongen = 0;
  for (const g of L) {
    if (S.eggs.includes(g.id)) continue;
    let m = klad.get(g.id);
    if (!m) klad.set(g.id, (m = {}));
    if (teken[g.id] || (g.toets || TOETSEN[g.id])?.(c, m)) {
      teken[g.id] = false;
      klad.delete(g.id);
      gevonden(g);
      return; // nooit twee kaartjes over elkaar
    }
  }
}
