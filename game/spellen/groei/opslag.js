// De stand van het logboek, op dit apparaat. Eén blok voor alle steden (prestaties en beloningen gaan mee, ervaring telt per stad en in totaal).
// Een reservekopie vangt een beschadigde stand op; onbekende velden blijven staan, zodat een nieuwe versie niets weggooit.
import { STAD_ID } from '../../engine/kern/stad.js';
import { schrijf as zetOpslag } from '../../engine/kern/bewaren.js';

const SLEUTEL = 'openworld-groei',
  RESERVE = SLEUTEL + '-reserve';
const lees = k => {
  try {
    const o = JSON.parse(localStorage.getItem(k));
    return o && typeof o === 'object' && !Array.isArray(o) ? o : null;
  } catch {
    return null;
  }
};
const isObj = o => o && typeof o === 'object' && !Array.isArray(o);
/** tel: opgeteld over alle steden; prest: id → datum; keuze: wat je aan hebt staan; steden: per stad xp, dag, week */
const vorm = o => {
  o.v ||= 1;
  for (const k of ['tel', 'prest', 'keuze', 'steden']) if (!isObj(o[k])) o[k] = {};
  return o;
};
const geladen = lees(SLEUTEL);
if (geladen)
  try {
    localStorage.setItem(RESERVE, JSON.stringify(geladen));
  } catch {}
export const S = vorm(geladen || lees(RESERVE) || {});
/** het deel van deze stad */
export function stad() {
  let s = S.steden[STAD_ID];
  if (!isObj(s)) s = S.steden[STAD_ID] = {};
  s.xp = +s.xp || 0;
  return s;
}
let vuil = false,
  wacht = 0;
export function bewaar(nu) {
  vuil = true;
  if (nu) return schrijf();
  wacht ||= setTimeout(schrijf, 3000);
}
function schrijf() {
  clearTimeout(wacht);
  wacht = 0;
  if (!vuil) return;
  vuil = false;
  zetOpslag(SLEUTEL, JSON.stringify(S));
}
addEventListener('pagehide', schrijf);
/** bij 'Voortgang wissen': deze stad gaat weg; was het de enige, dan alles */
export function wis() {
  delete S.steden[STAD_ID];
  if (!Object.keys(S.steden).length) {
    S.tel = {};
    S.prest = {};
    S.keuze = {};
  }
  vuil = true;
  schrijf();
  try {
    localStorage.removeItem(RESERVE);
  } catch {}
}
