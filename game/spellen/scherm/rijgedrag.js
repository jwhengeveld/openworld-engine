// Het paneel om het rijgedrag bij te stellen.
import { ui } from '../../engine/kern/melding.js';
import { G } from '../../engine/kern/core.js';
import { HANDLING_PRESETS, handling, setHandling, applyHandlingPreset } from '../../engine/speler/player.js';
import { heatUp, resetPolitie } from '../actie/politie.js';
import { triggerMissie } from '../missies.js';
import { $, el } from './basis.js';
import { menu, saveSet } from './menu.js';
import { t } from '../taal/index.js';

/** het paneel om het rijgedrag bij te stellen */
export function initRijgedrag() {
  const s = G.set;
  // Live Voertuig-Tuner (F4, geïnspireerd op CodingFreeze/Fable_GTA)
  const tun = $('tuner'),
    tKeys = ['power', 'topSpeed', 'grip', 'drift', 'suspension'];
  const syncTuner = () => {
    for (const k of tKeys) {
      const inp = $('ti-' + k),
        out = $('to-' + k);
      if (inp) inp.value = handling[k];
      if (out) out.textContent = Math.round(handling[k] * 100) + '%';
    }
    const gIn = $('ti-grav'),
      gOut = $('to-grav');
    if (gIn) gIn.value = G.grav || 1;
    if (gOut) gOut.textContent = (G.grav || 1).toFixed(1) + 'g';
    for (const b of $('tun-drive').children) b.classList.toggle('on', b.dataset.d === handling.drive);
  };
  if (tun) {
    $('tun-presets').replaceChildren(
      ...Object.keys(HANDLING_PRESETS).map(id =>
        el('button', {
          type: 'button',
          textContent: t('tuner.soort.' + id),
          onclick() {
            applyHandlingPreset(id);
            syncTuner();
            ui.toast(t('tuner.gekozen', { naam: t('tuner.soort.' + id) }));
          },
        })
      )
    );
    $('tun-drive').replaceChildren(
      ...['awd', 'rwd', 'fwd'].map(d => {
        const b = el('button', {
          type: 'button',
          textContent: d.toUpperCase(),
          onclick() {
            setHandling({ drive: d });
            syncTuner();
          },
        });
        b.dataset.d = d;
        return b;
      })
    );
    for (const k of tKeys) {
      const inp = $('ti-' + k);
      if (inp)
        inp.oninput = () => {
          setHandling({ [k]: +inp.value });
          syncTuner();
        };
    }
    const gIn = $('ti-grav');
    if (gIn)
      gIn.oninput = () => {
        G.grav = +gIn.value;
        syncTuner();
      };
    const sPol = $('s-politie');
    if (sPol) {
      sPol.checked = s.politie !== false;
      sPol.oninput = () => {
        s.politie = sPol.checked;
        saveSet();
        G.setPolitieEnabled?.(s.politie, true);
      };
    }
    for (const b of $('tun-heat')?.querySelectorAll('button[data-h]') || [])
      b.onclick = () => {
        const h = +b.dataset.h;
        if (h === 0) resetPolitie();
        else {
          G.setPolitieEnabled?.(true, false);
          heatUp(h, `${h} sterren`);
        }
      };
    const tpOff = $('tun-pol-off');
    if (tpOff) tpOff.onclick = () => G.setPolitieEnabled?.(false, true);
    const tsBtn = $('tun-slow');
    if (tsBtn) tsBtn.onclick = () => G.slowMo?.(0.38, 1.4);
    const tmBtn = $('tun-missie');
    if (tmBtn)
      tmBtn.onclick = () => {
        tun.hidden = true;
        triggerMissie();
      };
    $('tun-close').onclick = () => {
      tun.hidden = true;
    };
    $('tun-reset').onclick = () => {
      applyHandlingPreset('standaard');
      syncTuner();
      ui.toast(t('tuner.reset'));
    };
    $('tun-json').onclick = () => {
      navigator.clipboard
        ?.writeText(JSON.stringify(handling, null, 2))
        .then(() => ui.toast(t('tuner.kopie')))
        .catch(() => ui.toast(t('tuner.fout')));
    };
    syncTuner();
  }
  const stBtn = $('s-tuner');
  if (stBtn)
    stBtn.onclick = () => {
      menu(false);
      if (tun) {
        tun.hidden = false;
        syncTuner();
      }
    };
  G.toggleTuner = () => {
    if (!tun) return;
    tun.hidden = !tun.hidden;
    if (!tun.hidden) syncTuner();
  };
}
