// De vuurwerkshow.
import { STAD } from '../../engine/kern/stad.js';
import { puntLamp } from '../../engine/beeld/licht.js';
import * as T from 'three';
import { G, ground } from '../../engine/kern/core.js';
import { GB, propMat } from '../../engine/bouw/geo.js';
import { pl } from '../../engine/speler/player.js';
import { things } from '../../engine/leven/life.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { puff } from '../../engine/effect/fx.js';
import { postNieuws } from './nieuws.js';
import { pick } from '../stadextra.js';

let vuurwerkPos = null;

// ---- 5. VUURWERKSHOW BOVEN DE DOORSLAG
const shells = [];
let showLeft = 0,
  showT = 0,
  fwLight = null;
const FW_COLS = [0xff4060, 0x40ff90, 0x4da3ff, 0xffd24a, 0xd070ff, 0xff8c2a];

export function startVuurwerk(x, z) {
  if (showLeft > 0) return false;
  const bx = x ?? STAD.vuurwerk?.[0] ?? pl.x;
  const bz = z ?? STAD.vuurwerk?.[1] ?? pl.z;
  vuurwerkPos = [bx, bz];
  showLeft = 10;
  showT = 0.1;
  G.egg?.('vuurwerk');
  ui.toast('Vuurwerkshow gestart! Kijk omhoog!');
  postNieuws(`Spontane vuurwerkshow boven het water in ${STAD.naam}!`);
  return true;
}

function lanceerPijl(x, z) {
  const y0 = ground(x, z).h + 0.6;
  const col = pick(FW_COLS);
  const c = new T.Color(col);
  shells.push({
    x: x + (Math.random() - 0.5) * 8,
    y: y0,
    z: z + (Math.random() - 0.5) * 8,
    vy: 28 + Math.random() * 14,
    tMax: 0.95 + Math.random() * 0.45,
    t: 0,
    rgb: [c.r * 5, c.g * 5, c.b * 5],
    hex: col,
  });
}

/** de lanceerzuil voor de vuurwerkshow */
export function bouwVuurwerk(sc) {
  fwLight = puntLamp(0xffd24a, 120, 1.2);
  sc.add(fwLight);
  if (STAD.vuurwerk) {
    vuurwerkPos = STAD.vuurwerk || [0, 0];
    const vy = ground(vuurwerkPos[0], vuurwerkPos[1]).h;
    const fwg = new GB()
      .mat(0.45, 0.3)
      .col([0.18, 0.2, 0.24])
      .at(0, 0.5, 0)
      .box(0.9, 1.0, 0.65)
      .col([0.85, 0.08, 0.06])
      .at(0, 1.15, 0)
      .cyl(0.08, 0.08, 0.35, 10)
      .at(0, 1.35, 0)
      .sph(0.1, 10, 8);
    const fwm = new T.Mesh(fwg.build(), propMat());
    fwm.position.set(vuurwerkPos[0], vy, vuurwerkPos[1]);
    fwm.castShadow = true;
    sc.add(fwm);
    things.push({
      x: vuurwerkPos[0],
      z: vuurwerkPos[1],
      r: 3.2,
      txt: () => 'Vuurwerkshow starten!',
      go() {
        startVuurwerk(vuurwerkPos[0], vuurwerkPos[1]);
      },
    });
  }
}

/** elk beeld: pijlen afschieten en laten openspringen */
export function stapVuurwerk(dt) {
  if (showLeft > 0) {
    showT -= dt;
    if (showT <= 0) {
      showT = 0.85;
      showLeft--;
      lanceerPijl(vuurwerkPos[0], vuurwerkPos[1]);
      sfx.vuurwerk?.();
    }
  }
  if (fwLight && fwLight.intensity > 0) fwLight.intensity = Math.max(0, fwLight.intensity - dt * 180);
  for (let i = shells.length - 1; i >= 0; i--) {
    const s = shells[i];
    s.t += dt;
    s.y += s.vy * dt;
    s.vy -= 6 * dt;
    if (Math.random() < 0.6)
      puff(2, s.x, s.y, s.z, (Math.random() - 0.5) * 0.6, -1, (Math.random() - 0.5) * 0.6, 0.12, 0.35, s.rgb, 0.9);
    if (s.t >= s.tMax) {
      fwLight.position.set(s.x, s.y, s.z);
      fwLight.color.setHex(s.hex);
      fwLight.intensity = 120;
      for (let k = 0; k < 34; k++) {
        const a = Math.random() * Math.PI * 2,
          e = Math.random() * Math.PI - Math.PI / 2,
          sp = 7 + Math.random() * 14;
        puff(
          2,
          s.x,
          s.y,
          s.z,
          Math.cos(a) * Math.cos(e) * sp,
          Math.sin(e) * sp,
          Math.sin(a) * Math.cos(e) * sp,
          0.24,
          1.4 + Math.random() * 0.5,
          s.rgb,
          1
        );
      }
      shells.splice(i, 1);
    }
  }
}
