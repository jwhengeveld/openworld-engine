// Iets bouwen: een sneeuwpop op het gras als het winter is, en een zandkasteel waar zand ligt in lente en zomer.
import { ground, cls, collide, CLS } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { season } from '../../engine/beeld/sky.js';
import { puff } from '../../engine/effect/fx.js';
import * as B from './basis.js';
import { t as tekst } from './taal/index.js';
import * as M from './modellen.js';

const SOORT = {
  sneeuwpop: { geo: M.sneeuwpopGeo, stof: [0.9, 0.93, 0.97], L: [] },
  zand: { geo: M.zandkasteelGeo, stof: [0.6, 0.46, 0.24], L: [] },
};
/** hooguit zoveel tegelijk: de oudste verhuist */
const MAX = 5;

function bouw(naam) {
  const s = SOORT[naam],
    x = pl.x + Math.cos(pl.h) * 1.1,
    z = pl.z - Math.sin(pl.h) * 1.1,
    y = ground(x, z, pl.y + 0.8).h;
  const m = s.L.length < MAX ? M.los(s.meet) : s.L.shift();
  s.L.push(m);
  if (!m.parent) scene.add(m);
  m.position.set(x, y, z);
  m.rotation.y = pl.h + Math.PI;
  m.scale.setScalar(0.05);
  let tik = 0;
  B.begin({
    txt: tekst('stoppen'),
    houd: { x: pl.x, z: pl.z, h: pl.h, pose: 2 },
    stap(dt, t) {
      m.scale.setScalar(Math.min(1, 0.05 + t / 3));
      if (t > tik) {
        tik += 0.5;
        B.sfx.graaf(0.5);
        puff(4, x, y + 0.2, z, (Math.random() - 0.5) * 1.5, 1, (Math.random() - 0.5) * 1.5, 0.12, 0.6, s.stof, 0.8);
      }
      if (t > 3) {
        B.klaar();
        B.sfx.ok();
        B.zeg(naam);
        B.daad(naam === 'zand' ? 'zandkasteel' : naam, m.position);
      }
    },
    eind: () => m.scale.setScalar(1),
  });
}

let scene,
  stil = 0;
export function bouwBouwsels(sc) {
  scene = sc;
  for (const s of Object.values(SOORT)) s.meet = s.geo();
  const ruimte = () => {
    const x = pl.x + Math.cos(pl.h) * 1.1,
      z = pl.z - Math.sin(pl.h) * 1.1;
    return cls(x, z) !== 17 && !collide({ x, z }, 0.5, pl.y);
  };
  const staat = (naam, r) => SOORT[naam].L.some(m => Math.hypot(m.position.x - pl.x, m.position.z - pl.z) < r);
  B.elkBeeld(dt => (stil = pl.v < 0.2 ? stil + dt : 0));
  B.soort(() => {
    if (season.name !== 'winter' || stil < 1.2 || cls(pl.x, pl.z) !== CLS.grass || staat('sneeuwpop', 8)) return null;
    return ruimte() ? { d: 5, txt: tekst('sneeuwpop'), go: () => bouw('sneeuwpop') } : null;
  });
  B.soort(() => {
    if (season.name !== 'zomer' && season.name !== 'lente') return null;
    // onder je voeten en rond de plek waar het kasteel komt moet echt zand liggen
    const x = pl.x + Math.cos(pl.h) * 1.1,
      z = pl.z - Math.sin(pl.h) * 1.1;
    for (const [a, b] of [
      [pl.x, pl.z],
      [x, z],
      [x + 0.6, z],
      [x - 0.6, z],
      [x, z + 0.6],
      [x, z - 0.6],
    ])
      // prettier-ignore
      if (cls(a, b) !== CLS.sand) return null;
    if (stil < 0.4 || staat('zand', 6) || !ruimte()) return null;
    return { d: 3, txt: tekst('zandkasteel'), go: () => bouw('zand') };
  });
}
