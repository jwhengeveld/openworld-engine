// De omroep in tram en bus: een knop opent een lijstje met mededelingen, een tik en ze klinken door het rijtuig.
import { pl } from '../../engine/speler/player.js';
import { say } from '../../engine/leven/actors.js';
import { sfx, speak } from '../../engine/geluid/audio.js';
import { ui } from '../../engine/kern/melding.js';
import { t as tekst } from './taal/index.js';

/** alle mededelingen in één lijst; in de teksten staat 'Kort op de knop|De hele zin'. Bij de luchtige zinnen (lach) zegt een reiziger iets terug */
const lijst = v =>
  ['gewoon', 'lach'].flatMap(naam =>
    tekst.lijst('omroep.' + naam).map(r => {
      const [kort, zin] = r.split('|');
      return { kort, zin: zin.replace('{stop}', v.stop), lach: naam === 'lach' };
    })
  );
let paneel = null,
  bron = () => null;
/** f() geeft { stop, reizigers } van het voertuig waarin je rijdt, of null */
export const zetBron = f => (bron = f);

/** speelt de gong, zegt de zin en zet hem in beeld: niet elk apparaat heeft een stem in deze taal */
export function roepOm({ zin, lach }) {
  const v = bron();
  if (!v) return false;
  sfx.gong?.();
  speak(zin);
  ui.toast(zin, 'omroep');
  const wie = v.reizigers.filter(h => h && !h.res);
  if (lach && wie.length) {
    const r = tekst.lijst('omroep.reactie');
    say(wie[(Math.random() * wie.length) | 0], r[(Math.random() * r.length) | 0]);
  }
  return true;
}
export const omroepOpen = () => !!paneel && !paneel.hidden;
export function sluitOmroep() {
  if (paneel) paneel.hidden = true;
}
/** open of dicht; geeft false als er niets is om in om te roepen */
export function wisselOmroep() {
  if (omroepOpen()) {
    sluitOmroep();
    return true;
  }
  const v = bron();
  if (!v) return false;
  if (!paneel) {
    paneel = document.createElement('aside');
    paneel.id = 'omroep';
    document.getElementById('hud').append(paneel);
  }
  paneel.setAttribute('aria-label', tekst('omroep.titel'));
  const kop = document.createElement('header'),
    dicht = document.createElement('button');
  kop.append(Object.assign(document.createElement('b'), { textContent: tekst('omroep.titel') }), dicht);
  dicht.type = 'button';
  dicht.textContent = tekst('omroep.dicht');
  dicht.onclick = sluitOmroep;
  const vak = document.createElement('div');
  for (const q of lijst(v)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = q.kort;
    b.onclick = () => {
      roepOm(q);
      sluitOmroep();
    };
    vak.append(b);
  }
  paneel.replaceChildren(kop, vak);
  paneel.hidden = false;
  return true;
}
/** dezelfde zinnen als rij in Keuzes */
export const omroepKeuzes = () => {
  const v = bron();
  return v ? [{ kop: tekst('omroep.titel'), opties: lijst(v).map(q => ({ t: q.kort, f: () => roepOm(q) })) }] : [];
};
export const rijdtTram = () => pl.mode === 'tram' && !!pl.tram?.drv;
