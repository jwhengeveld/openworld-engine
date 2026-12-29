// De stand van het spel op het scherm: wat stand() teruggeeft, en het wapen met munitie.
import { G } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { WAPENICOON } from '../actie/wapens.js';
import { combat, WEAPONS, selectWeapon, gewapend } from '../actie/combat.js';
import { toonStand } from '../../engine/scherm/hud.js';
import { $, nu } from '../modes.js';
import { jsonRunner } from '../jsonspel.js';

export function syncHudStatic() {
  const showCombat = combat.enabled;
  const ch = $('crosshair'),
    wh = $('weapon-hud'),
    hb = $('hp-bar'),
    tf = $('t-fire');
  if (ch) ch.hidden = !showCombat;
  if (wh) wh.hidden = !showCombat;
  if (hb) hb.hidden = !nu()?.hp;
  if (tf) tf.hidden = !(showCombat || nu()?.vuurknop);
  const ta = $('t-aim');
  if (ta) ta.hidden = !showCombat;

  if (wh && showCombat) {
    const nu = document.createElement('div');
    nu.className = 'wh-nu';
    nu.innerHTML = '<div class="wh-naam"></div><div class="wh-mun"><b></b><span></span></div><u><s></s></u>';
    const rij = document.createElement('div');
    rij.className = 'wh-rij';
    rij.append(
      ...WEAPONS.map((w, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.title = w.naam;
        b.setAttribute('aria-label', w.naam);
        b.innerHTML = `${WAPENICOON[w.id]}<kbd>${w.key}</kbd>`;
        b.onclick = () => selectWeapon(i, true);
        return b;
      })
    );
    wh.replaceChildren(nu, rij);
    munStand = '';
  }
}

let munStand = '';
/** munitie, kruis en vizier: elk beeld, maar alleen schrijven wat verandert */
export function wapenStand() {
  const i = combat.weaponIdx,
    w = WEAPONS[i],
    open = gewapend(),
    kijk = !!G.mikKijker?.(),
    st = `${i}|${combat.uit}|${combat.mag[i]}|${combat.extra[i]}|${WEAPONS.map((q, k) => (combat.mag[k] + combat.extra[k] > 0 ? 1 : 0)).join('')}`,
    wh = $('weapon-hud'),
    ch = $('crosshair');
  if (wh && st !== munStand) {
    munStand = st;
    const nu = wh.querySelector('.wh-nu');
    if (nu) {
      nu.hidden = combat.uit;
      nu.querySelector('.wh-naam').textContent = w.naam;
      nu.querySelector('b').textContent = combat.mag[i];
      nu.querySelector('span').textContent = combat.extra[i];
      nu.classList.toggle('laag', combat.mag[i] <= Math.ceil(w.mag * 0.25) && w.mag > 1);
      wh.querySelectorAll('button').forEach((b, k) => {
        b.className = (k === i && !combat.uit ? 'on' : '') + (combat.mag[k] + combat.extra[k] > 0 ? '' : ' leeg');
      });
    }
  }
  if (wh) {
    const weg = pl.mode !== 'walk';
    if (wh.hidden !== weg) wh.hidden = weg;
    /* schieten kan alleen te voet */ const s = wh.querySelector('.wh-nu s');
    if (s) {
      s.style.transform = `scaleX(${combat.her > 0 ? combat.her.toFixed(2) : 0})`;
    }
  }
  if (ch) {
    ch.classList.toggle('weg', kijk || combat.uit || !open);
    const g = 5 + w.spread * (combat.mik > 0.5 ? 0.38 : 1) * 260 * (1 + combat.spreid * 1.6) + (pl.v > 0.5 ? 5 : 0);
    if (Math.abs(g - (ch._g || 0)) > 0.4) {
      ch._g = g;
      ch.style.setProperty('--g', g.toFixed(1) + 'px');
    }
  }
  document.body.classList.toggle('vizier', kijk);
}
let begonnen = false;
/** één keer, bij het eerste beeld: de vaste onderdelen op het scherm goed zetten */
export function eersteStand() {
  if (!begonnen) {
    begonnen = true;
    syncHudStatic();
  }
}

/** wat er linksboven (en bij races rechtsboven) staat */
function standNu() {
  const s = nu();
  if (s) return s.stand?.() ?? null;
  if (G._actieveExtModus) return G._actieveExtModus.hud?.() || jsonRunner.hud();
  return null;
}
export function renderModeHud() {
  toonStand(standNu());
}
