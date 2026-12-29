// Vijf tuinkabouters op een rij in het gras, niet ver van het begin. Elke dag staan ze ergens anders; de plek volgt uit de datum. En het limonadetafeltje van Saar.
import { G, hash2, kaartKlas, ground, cls, collide, terrain, CLS } from '../../engine/kern/core.js';
import { GB, Scatter } from '../../engine/bouw/geo.js';
import { START, pl } from '../../engine/speler/player.js';
import { things } from '../../engine/leven/life.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { vandaag } from '../groei/dagen.js';
import { tel } from '../groei/groei.js';
import { actief, bezig } from '../praat/praat.js';
import { figuren } from '../praat/figuren.js';
import { stand, bewaar } from './staat.js';
import { teken } from './toetsen.js';
import { t as tekst } from './taal/index.js';

const JAS = [
  [0.06, 0.16, 0.42],
  [0.42, 0.05, 0.04],
  [0.05, 0.26, 0.09],
  [0.5, 0.3, 0.03],
  [0.24, 0.08, 0.3],
];
/** de hele rij is één model: vijf ventjes naast elkaar, die allemaal dezelfde kant op kijken */
function rijModel() {
  const b = new GB();
  JAS.forEach((jas, i) => {
    const z = (i - 2) * 0.42,
      s = 0.92 + ((i * 7) % 5) * 0.045;
    b.col([0.03, 0.025, 0.02]).mat(0.7);
    for (const e of [-0.05, 0.05]) b.at(0.03, 0.035, z + e * s).box(0.13, 0.07, 0.07);
    b.col(jas).mat(0.6);
    b.at(0, 0.17 * s, z).cyl(0.075 * s, 0.115 * s, 0.24 * s, 10);
    b.col([0.62, 0.38, 0.27]).mat(0.6);
    b.at(0.01, 0.34 * s, z).sph(0.068 * s, 0.068 * s, 0.068 * s);
    b.at(0.078 * s, 0.335 * s, z).sph(0.019, 0.019, 0.019);
    b.col([0.82, 0.8, 0.74]).mat(0.85);
    b.at(0.05 * s, 0.275 * s, z).sph(0.05 * s, 0.075 * s, 0.056 * s);
    b.col([0.55, 0.03, 0.025]).mat(0.65);
    b.at(-0.01, 0.48 * s, z).cyl(0.004, 0.078 * s, 0.2 * s, 10);
  });
  return b.build();
}
function tafelModel() {
  const b = new GB().col([0.42, 0.27, 0.13]).mat(0.75);
  b.at(0, 0.62, 0).box(0.55, 0.04, 1.15);
  for (const x of [-0.22, 0.22]) for (const z of [-0.5, 0.5]) b.at(x, 0.3, z).box(0.045, 0.6, 0.045);
  b.col([0.74, 0.55, 0.05]).mat(0.35);
  b.at(-0.05, 0.75, -0.25).cyl(0.075, 0.085, 0.22, 12);
  b.col([0.75, 0.77, 0.78]).mat(0.2);
  for (const z of [0.08, 0.22, 0.36]) b.at(0.08, 0.685, z).cyl(0.032, 0.026, 0.09, 10);
  b.col([0.8, 0.79, 0.74]).mat(0.8);
  b.at(0.285, 0.47, 0).box(0.01, 0.24, 0.8);
  b.col([0.72, 0.5, 0.02]);
  b.at(0.292, 0.47, 0).box(0.006, 0.1, 0.62);
  return b.build();
}

let rij = null,
  tafel = null,
  tafelQ = null,
  plek = null,
  dag = '';
/** gras in de buurt van het begin, met vrij gras eromheen */
function zoekPlek(d) {
  let h = 7;
  for (const c of d) h = (h * 31 + c.charCodeAt(0)) % 9973;
  for (let i = 0; i < 400; i++) {
    const a = hash2(h, i) * 6.283,
      r = 45 + hash2(i, h) * 190,
      x = START[0] + Math.cos(a) * r,
      z = START[1] + Math.sin(a) * r;
    if ([0, 1.4, -1.4].every(o => kaartKlas(x + o, z) === CLS.grass && kaartKlas(x, z + o) === CLS.grass))
      return { x, z, h: Math.atan2(z - START[1], START[0] - x), klaar: false };
  }
  return null;
}
export function bouwKabouters(scene) {
  rij = new Scatter(scene, rijModel(), [], { R: 70, cap: 1 });
  tafel = new Scatter(scene, tafelModel(), [], { R: 60, cap: 1 });
  things.push({
    get x() {
      return plek?.klaar ? plek.x : 1e9;
    },
    get z() {
      return plek?.klaar ? plek.z : 1e9;
    },
    r: 2.2,
    on: () => actief() && !bezig() && !(plek.rust > G.time),
    txt: () => tekst('knop.tellen'),
    go: telze,
  });
}
function telze() {
  plek.rust = G.time + 12;
  const L = tekst.lijst('kabouters');
  ui.toast(L[(Math.random() * L.length) | 0], 'kabouters');
  sfx.klots?.(0.5);
  // het kaartje van het geheim komt pas als je dit gelezen hebt
  geteld = G.time + 4;
  const s = stand();
  if (s.kabouterDag !== dag) {
    s.kabouterDag = dag;
    bewaar();
    nieuw = true;
  }
}
let t = 0,
  geteld = 0,
  nieuw = false;
/** elk beeld, maar er gebeurt hooguit eens per anderhalve tel iets */
export function stapKabouters(dt) {
  if (geteld && G.time > geteld) {
    geteld = 0;
    teken['g-kabouters'] = true;
    if (nieuw) tel('grap_kabouters');
    nieuw = false;
  }
  if ((t -= dt) > 0) return;
  t = 1.5;
  const d = vandaag();
  if (d !== dag) {
    dag = d;
    if (plek?.q) plek.q.uit = 1;
    plek = zoekPlek(d);
  }
  if (plek && !plek.klaar && Math.hypot(plek.x - pl.x, plek.z - pl.z) < 90) {
    const g = ground(plek.x, plek.z);
    if (
      cls(plek.x, plek.z) === CLS.grass &&
      Math.abs(g.h - terrain(plek.x, plek.z)) < 0.5 &&
      !collide({ x: plek.x, z: plek.z }, 1, g.h)
    ) {
      plek.klaar = true;
      plek.q = rij.add([plek.x, g.h, plek.z, plek.h, 1]);
    } else plek = zoekPlek(dag + plek.x); // hier staat iets: een andere plek
  }
  // het tafeltje staat voor Saar, zolang ze er is
  const f = figuren.find(q => q.id === 'limonade'),
    aan = !!f && f.gezet && !f.weg && actief();
  if (tafelQ && (!aan || Math.hypot(tafelQ.fx - f.h.x, tafelQ.fz - f.h.z) > 0.3)) {
    tafelQ.uit = 1;
    tafelQ = null;
    tafel.x = 1e9;
  }
  if (aan && !tafelQ) {
    const x = f.h.x + Math.cos(f.q.h) * 0.75,
      z = f.h.z - Math.sin(f.q.h) * 0.75;
    tafelQ = tafel.add([x, ground(x, z, f.h.y + 0.5).h, z, f.q.h, 1]);
    tafelQ.fx = f.h.x;
    tafelQ.fz = f.h.z;
  }
}
/** waar ze vandaag staan, voor de test */
export const kabouterPlek = () => plek;
