// De ingebouwde spellen in het kort, voor schermen die er al zijn voordat er een stad geladen is (scherm/stappen.js). lijst.js kan dat niet: de
// spellen zelf vragen een stad. `naam` is de sleutel in taal/ van het spel, `heeft` wat er in stad.json moet staan. tools/test/los/stappen.test.mjs
// houdt deze lijst gelijk aan lijst.js; wat achter de leeftijdspoort zit staat er niet in.
export const OVERZICHT = [
  { id: 'vrij', naam: 'spel.naam' },
  { id: 'buiten', naam: 'spel.naam' },
  { id: 'race', naam: 'naam', heeft: 'races' },
  { id: 'kart', naam: 'kart.karten', heeft: 'kartbanen' },
  { id: 'split', naam: 'spel.samenOpEenScherm' },
  { id: 'ov', naam: 'spel.naam', heeft: 'ov' },
  { id: 'trein', naam: 'spel.trein' },
  { id: 'rijles', naam: 'spel.naam' },
  { id: 'bezorgen', naam: 'spel.naam' },
  { id: 'politie', naam: 'spel.naam', heeft: 'boeven' },
  { id: 'brandweer', naam: 'spel.naam' },
  { id: 'ambulance', naam: 'spel.naam', heeft: 'ziekenhuis' },
  { id: 'vliegen', naam: 'spel.naam', heeft: 'ringen' },
  { id: 'drone', naam: 'spel.naam' },
  { id: 'vleugelpak', naam: 'vlucht.naam' },
  { id: 'daklijn', naam: 'naam' },
  { id: 'sloop', naam: 'spel.slopen' },
];
/** past dit spel bij deze stad? Zonder stad.json (een plaats die nog gebouwd moet worden) weten we het niet: dan ja */
export const pastBij = (s, stad) => {
  const v = stad && s.heeft ? stad[s.heeft] : true;
  return Array.isArray(v) ? v.length > 0 : !!v;
};
/** haalt de namen op in de taal van de speler: [{ id, naam, heeft }] */
export const metNamen = () =>
  Promise.all(
    OVERZICHT.map(async s => {
      const { t } = await import(`./${s.id}/taal/index.js`);
      return { ...s, tekst: () => t(s.naam) };
    })
  );
