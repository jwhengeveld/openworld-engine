// Meerijden als reiziger met bus en tram, in elk spel waar je vrij rondloopt: het lijnkaartje, de stopknop, medereizigers en wat er in het logboek komt.
import { haak } from '../../engine/kern/haken.js';
import { G } from '../../engine/kern/core.js';
import { ui } from '../../engine/kern/melding.js';
import { pl } from '../../engine/speler/player.js';
import { view, setView } from '../../engine/beeld/view.js';
import { reis, drukStop } from '../../engine/ov/reis.js';
import { spoorLijnen } from '../../engine/ov/tram.js';
import { STAD_ID } from '../../engine/kern/stad.js';
import { S as LOG, bewaar } from '../groei/opslag.js';
import { tel, zet } from '../groei/groei.js';
import { toonKaartje } from './kaartje.js';
import { stapPraatjes, reisPraat } from './praatjes.js';
import { t as tekst } from './taal/index.js';

let beeld = null,
  t = 0,
  gestapt = 0;
const kies = L => L[(Math.random() * L.length) | 0];

/** het logboek: ritten, meters, en in welke lijnen je al zat */
function schrijfOp() {
  const m = Math.round(reis.m);
  if (m < 150) return;
  tel('mee_rit');
  tel('mee_m', m);
  const L = (LOG.lijnen ||= {}),
    s = (L[STAD_ID] ||= []),
    n = reis.soort + reis.lijn;
  if (!s.includes(n)) s.push(n);
  zet(
    'mee_lijnen',
    Object.values(L).reduce((a, q) => a + q.length, 0)
  );
  const T = [...new Set(spoorLijnen().map(q => 'tram' + q.n))];
  if (T.length && T.every(q => s.includes(q))) zet('mee_alle_trams', 1);
  bewaar();
}
/** een hele lijn: ingestapt bij de eerste halte, gebleven tot de laatste */
function heleLijn() {
  if (gestapt) return;
  gestapt = 1;
  tel('mee_heel');
  G.big?.(tekst('heel'), tekst('vanTot', { van: reis.st[0], tot: reis.st.at(-1) }));
}
function opReis(wat, r, a, b) {
  reisPraat(wat, a, b);
  switch (wat) {
    case 'in':
      gestapt = 0;
      beeld = view.name === '3d' ? null : view.name;
      if (beeld) {
        const y = pl.yaw,
          p = pl.pitch;
        setView('3d');
        Object.assign(pl, { fp: true, yaw: y, pitch: p });
      }
      if (reis.soort === 'bus')
        ui.toast(tekst('ingestapt', { zin: kies(tekst.lijst('welkom')), lijn: reis.lijn, naar: reis.naar }));
      break;
    case 'halte':
      if (reis.heel) heleLijn();
      break;
    case 'uit':
      schrijfOp();
      if (beeld && view.name === '3d' && !pl.reis) setView(beeld);
      beeld = null;
  }
}
/** H drukt op stop; achter het stuur blijft het de bel */
const toets = k => k === 'KeyH' && !ui.open && reis.aan && (drukStop(), true);

/** tijdens het laden */
export function bouwReizen() {
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('./reizen.css', import.meta.url).href;
  document.head.append(css);
  haak('reis', opReis);
  haak('toets', toets);
  haak('stap', stap);
}
function stap(dt) {
  const aan = reis.aan && pl.mode === 'tram';
  if (document.body.classList.contains('reist') !== aan) {
    document.body.classList.toggle('reist', aan);
    if (!aan) toonKaartje(false);
  }
  if (!aan) return;
  stapPraatjes(dt);
  if ((t -= dt) > 0) return;
  t = 0.1;
  toonKaartje(true);
}
