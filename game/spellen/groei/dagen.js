// Dagdoelen en de weekopdracht. Ze volgen uit de datum en de stad: zonder server, en iedereen in dezelfde stad krijgt dezelfde.
// [spel, teller, doel, tekst]; een spel dat de stad niet heeft, valt weg. Zombies en de geheime modus doen niet mee.
const DAG = [
  ['vrij', 'loop_m', 1500, 'Loop 1,5 kilometer'],
  ['vrij', 'fiets_m', 3000, 'Fiets 3 kilometer'],
  ['vrij', 'bezoek', 3, 'Ga langs 3 bekende plekken'],
  ['vrij', 'ster', 2, 'Vind 2 gouden sterren'],
  ['vrij', 'pakket', 1, 'Rond een pakketronde af'],
  ['vrij', 'opdracht', 2, 'Rond 2 opdrachten af'],
  ['vrij', 'eend', 3, 'Bekijk 3 eenden van dichtbij'],
  ['vrij', 'zwem_m', 40, 'Zwem 40 meter'],
  ['vrij', 'auto_m', 5000, 'Rijd 5 kilometer'],
  ['vrij', 'taxi', 2, 'Breng 2 taxiklanten weg'],
  ['vrij', 'grap_gelezen', 5, 'Lees 5 nieuwe briefjes of bordjes'],
  ['vrij', 'grap_kabouters', 1, 'Vind de vijf kabouters van vandaag'],
  ['vrij', 'gesprek', 3, 'Maak 3 gesprekjes'],
  ['race', 'race_klaar', 1, 'Rijd een straatrace uit'],
  ['race', 'race_podium', 1, 'Haal het podium in een straatrace'],
  ['kart', 'kart_klaar', 1, 'Rijd een kartrace uit'],
  ['kart', 'kart_podium', 1, 'Haal het podium bij het karten'],
  ['ov', 'halte', 5, 'Bedien 5 haltes met tram of bus'],
  ['ov', 'ov_rit', 1, 'Rijd een lijn uit'],
  ['rijles', 'les_klaar', 1, 'Rijd een rijles uit'],
  ['rijles', 'les_foutloos', 1, 'Rijd een les zonder fouten'],
  ['buiten', 'buiten_potje', 2, 'Speel 2 spelletjes buiten'],
  ['buiten', 'buiten_win', 1, 'Win een spelletje buiten'],
  ['politie', 'pol_zaak', 2, 'Los 2 zaken op bij de politie'],
  ['brandweer', 'brand_melding', 2, 'Blus 2 branden'],
  ['ambulance', 'ambu_patient', 2, 'Breng 2 patiënten naar het ziekenhuis'],
  ['vliegen', 'ring', 6, 'Vlieg door 6 ringen'],
  ['vliegen', 'landing', 1, 'Doe een landing'],
  ['drone', 'foto_gemaakt', 3, 'Maak 3 drone-foto’s'],
  ['vleugelpak', 'sprong', 1, 'Maak een sprong in het vleugelpak'],
  ['sloop', 'sloop_ronde', 1, 'Speel een rondje slopen'],
  ['bezorgen', 'bez_klaar', 1, 'Rond een bezorgdienst af'],
];
const WEEK = [
  ['verschillend', 5, 'Speel 5 verschillende spellen'],
  ['meters', 25000, 'Leg 25 kilometer af, hoe je maar wilt'],
  ['bezoek', 15, 'Ga langs 15 bekende plekken'],
  ['opdracht', 10, 'Rond 10 opdrachten of klussen af'],
  ['loop_m', 6000, 'Loop 6 kilometer'],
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
  return uit.map(([spel, teller, doel, tekst]) => ({ spel, teller, doel, tekst }));
}
export function weekopdracht(stad, week, spellen) {
  const L = WEEK.filter(w => w[0] !== 'verschillend' || spellen.length >= 5),
    [teller, doel, tekst] = L[(toeval(`${stad}|${week}`)() * L.length) | 0];
  return { teller, doel, tekst };
}
