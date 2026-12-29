// Dagdoelen en de weekopdracht. Ze volgen uit de datum en de stad: zonder server, en iedereen in dezelfde stad krijgt dezelfde.
// [spel, teller, doel]; de tekst staat in taal/ bij dag.<teller> of week.<teller>. Een spel dat de stad niet heeft, valt weg. Zombies en de geheime modus doen niet mee.
import { t } from './taal/index.js';

const DAG = [
  ['vrij', 'loop_m', 1500],
  ['vrij', 'fiets_m', 3000],
  ['vrij', 'bezoek', 3],
  ['vrij', 'ster', 2],
  ['vrij', 'pakket', 1],
  ['vrij', 'opdracht', 2],
  ['vrij', 'eend', 3],
  ['vrij', 'zwem_m', 40],
  ['vrij', 'auto_m', 5000],
  ['vrij', 'taxi', 2],
  ['vrij', 'grap_gelezen', 5],
  ['vrij', 'grap_kabouters', 1],
  ['vrij', 'gesprek', 3],
  ['race', 'race_klaar', 1],
  ['race', 'race_podium', 1],
  ['kart', 'kart_klaar', 1],
  ['kart', 'kart_podium', 1],
  ['ov', 'halte', 5],
  ['ov', 'ov_rit', 1],
  ['rijles', 'les_klaar', 1],
  ['rijles', 'les_foutloos', 1],
  ['buiten', 'buiten_potje', 2],
  ['buiten', 'buiten_win', 1],
  ['politie', 'pol_zaak', 2],
  ['brandweer', 'brand_melding', 2],
  ['ambulance', 'ambu_patient', 2],
  ['vliegen', 'ring', 6],
  ['vliegen', 'landing', 1],
  ['drone', 'foto_gemaakt', 3],
  ['vleugelpak', 'sprong', 1],
  ['sloop', 'sloop_ronde', 1],
  ['bezorgen', 'bez_klaar', 1],
];
const WEEK = [
  ['verschillend', 5],
  ['meters', 25000],
  ['bezoek', 15],
  ['opdracht', 10],
  ['loop_m', 6000],
];
/** getallen uit een tekst: dezelfde tekst, dezelfde rij */
function toeval(t) {
  let h = 2166136261;
  for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}
const twee = n => String(n).padStart(2, '0');
export const vandaag = (d = new Date()) => `${d.getFullYear()}-${twee(d.getMonth() + 1)}-${twee(d.getDate())}`;
/** jaar en weeknummer volgens ISO (maandag eerste dag) */
export function weekNr(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return `${t.getUTCFullYear()}-W${twee(Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7))}`;
}
/** drie doelen uit verschillende spellen, de eerste altijd gewoon op straat */
export function dagdoelen(stad, datum, spellen) {
  const r = toeval(`${stad}|${datum}`),
    kies = L => L[(r() * L.length) | 0],
    uit = [];
  uit.push(kies(DAG.filter(d => d[0] === 'vrij')));
  let rest = DAG.filter(d => d[0] !== 'vrij' && spellen.includes(d[0]));
  while (uit.length < 3) {
    const d = kies(rest.length ? rest : DAG.filter(q => q[0] === 'vrij' && !uit.includes(q)));
    uit.push(d);
    rest = rest.filter(q => q[0] !== d[0]);
  }
  return uit.map(([spel, teller, doel]) => ({ spel, teller, doel }));
}
export function weekopdracht(stad, week, spellen) {
  const L = WEEK.filter(w => w[0] !== 'verschillend' || spellen.length >= 5),
    [teller, doel] = L[(toeval(`${stad}|${week}`)() * L.length) | 0];
  return { teller, doel };
}
/** wat er te doen is, voor een dagdoel en voor de weekopdracht */
export const dagTekst = q => t(`dag.${q.teller}`);
export const weekTekst = q => t(`week.${q.teller}`);
