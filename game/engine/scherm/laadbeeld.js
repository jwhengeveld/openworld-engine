// Het laadscherm past bij de stad: haar eigen beeld erachter, en op de balk een tram of, waar geen tram rijdt, een bus.

/** steden uit het aanbod waarvan het beeld bij het spel zit (tex/laden/<id>.webp): dat staat er dan al voordat de stad zelf binnen is */
const MET_BEELD = new Set(['nieuwegein', 'ijsselstein', 'utrecht', 'ede', 'woudenberg', 'veenendaal']),
  MET_TRAM = new Set(['nieuwegein', 'ijsselstein', 'utrecht']);

/** zet het beeld van stad id achter het laden; kent het spel die stad niet, dan `eigen` (een adres uit haar pakket), anders blijft het effen */
export function laadbeeld(id, eigen) {
  const adres = MET_BEELD.has(id) ? new URL(`../../tex/laden/${id}.webp`, import.meta.url).href : eigen;
  if (adres) document.getElementById('laden')?.style.setProperty('background-image', `url("${adres}")`);
}
/** rijdt er een tram in deze stad? */
export const heeftTram = (id, stad) => MET_TRAM.has(id) || !!stad?.tram;
/** wat er over de balk rijdt; stad is stad.json, als die er al is */
export function laadwagen(id, stad) {
  document.querySelector('.trammetje')?.classList.toggle('bus', !heeftTram(id, stad));
}
