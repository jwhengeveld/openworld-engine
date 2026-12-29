// Driftpunten, rakelings langs auto's rijden en de knal uit de uitlaat.
import { STAD } from '../../engine/kern/stad.js';
import { G, clamp } from '../../engine/kern/core.js';
import { cars } from '../../engine/leven/actors.js';
import { streetAt } from '../../engine/wereld/net.js';
import { saveDriftRecord } from '../../engine/samen/records.js';
import { pl } from '../../engine/speler/player.js';
import { addMoney } from '../../engine/kern/voortgang.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { puff } from '../../engine/effect/fx.js';
import { $ } from '../stadextra.js';
import { postNieuws } from './nieuws.js';
import { t } from './taal/index.js';

// ---- 7. DRIFT & NEAR-MISS COMBO + BACKFIRE
let driftPts = 0,
  driftMult = 1,
  comboT = 0,
  comboTxt = '',
  comboSub = '',
  backfireCd = 0,
  wasNitro = false;
const nearMissCd = new WeakMap();

/** elk beeld: driften en rakelings langs auto's rijden levert punten en nitro op */
export function stapDrift(dt) {
  backfireCd = Math.max(0, backfireCd - dt);
  if (pl.mode === 'car') {
    const sp = Math.abs(pl.v);
    if (wasNitro && !pl.nitroOn && sp > 12 && backfireCd <= 0) {
      backfireCd = 0.45;
      sfx.knal?.();
      const co = Math.cos(pl.h),
        sn = -Math.sin(pl.h);
      puff(2, pl.x - co * 2.2, pl.y + 0.35, pl.z - sn * 2.2, -co * 3, 0.4, -sn * 3, 0.28, 0.22, [7, 2.8, 0.4], 1);
    }
    wasNitro = !!pl.nitroOn;

    if ((pl.skid || 0) > 0.34 && sp > 8) {
      driftPts += dt * sp * 14 * driftMult;
      driftMult = Math.min(4, 1 + Math.floor(driftPts / 320));
      comboT = 1.6;
      comboTxt = t('drift.tel', { punten: Math.round(driftPts) });
      comboSub = driftMult > 1 ? t('drift.keer', { x: driftMult }) : t('drift.nitro');
    } else if (driftPts > 180 && comboT > 0) {
      comboT -= dt;
      if (comboT <= 0) {
        const pts = Math.round(driftPts),
          euro = clamp(Math.round(pts / 180), 2, 35);
        addMoney(euro);
        const st = streetAt(pl.x, pl.z) || STAD.naam;
        if (saveDriftRecord(pts, st) && ['vrij', 'race', 'gta'].includes(G.gameMode))
          ui.toast(t('drift.record', { punten: pts, straat: st }), 'drec');
        if (pts > 900) postNieuws(t('drift.nieuws', { punten: pts, straat: st }));
        driftPts = 0;
        driftMult = 1;
      }
    } else {
      comboT = Math.max(0, comboT - dt);
      if (comboT <= 0) {
        driftPts = 0;
        driftMult = 1;
      }
    }

    // Near-miss check langs rijdend verkeer
    if (sp > 16) {
      cars.near(pl.x, pl.z, 4.2, o => {
        if (o === pl.car || o.state !== 'ai') return;
        const d = Math.hypot(o.x - pl.x, o.z - pl.z);
        if (d < 3.6 && G.time - (nearMissCd.get(o) || -99) > 4) {
          nearMissCd.set(o, G.time);
          pl.nitro = Math.min(1, (pl.nitro || 0) + 0.18);
          driftPts += 200;
          comboT = 1.8;
          comboTxt = t('drift.rakelings');
          comboSub = t('drift.rakelingsBij');
          G.rumble?.(0.2, 0.4, 80);
          sfx.checkpoint?.();
        }
      });
    }
  } else {
    comboT = 0;
    driftPts = 0;
    wasNitro = false;
  }

  const cEl = $('combo');
  if (cEl) {
    cEl.hidden = comboT <= 0 || pl.mode !== 'car';
    if (!cEl.hidden) {
      cEl.firstElementChild.textContent = comboTxt;
      cEl.lastElementChild.textContent = comboSub;
    }
  }
}
