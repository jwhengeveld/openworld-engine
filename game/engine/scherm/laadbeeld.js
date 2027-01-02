// Het laadscherm past bij de stad: haar eigen beeld erachter, en op de balk een tram of, waar geen tram rijdt, een bus.

/** steden uit het aanbod waarvan het beeld bij het spel zit (tex/laden/<id>.webp): dat staat er dan al voordat de stad zelf binnen is */
const MET_BEELD = new Set(['nieuwegein', 'ijsselstein', 'utrecht', 'ede', 'woudenberg', 'veenendaal']),
  MET_TRAM = new Set(['nieuwegein', 'ijsselstein', 'utrecht']);

/** landen met een algemeen beeld (tex/laden/land-<code>.webp), voor een stad die zelf geen beeld heeft; een ander land krijgt buiten.webp, een landschap dat overal kan zijn */
const LAND_BEELD = new Set(['nl']);

const bij = naam => new URL(`../../tex/laden/${naam}.webp`, import.meta.url).href;
const vanLand = land => (LAND_BEELD.has(land) ? 'land-' + land : 'buiten');
/** het kleine beeld (640 breed) van een stad uit het aanbod, of dat van haar land */
export const kleinBeeld = (id, land) => bij((MET_BEELD.has(id) ? id : vanLand(land)) + '-klein');
/** zet het beeld achter het laden: dat van stad id, anders `eigen` (een adres uit haar pakket), anders dat van haar land */
export function laadbeeld(id, eigen, land) {
  const adres = MET_BEELD.has(id) ? bij(id) : eigen || bij(vanLand(land));
  document.getElementById('laden')?.style.setProperty('background-image', `url("${adres}")`);
}
/** rijdt er een tram in deze stad? */
export const heeftTram = (id, stad) => MET_TRAM.has(id) || !!stad?.tram;
/** wat er over de balk rijdt; stad is stad.json, als die er al is */
export function laadwagen(id, stad) {
  document.querySelector('.trammetje')?.classList.toggle('bus', !heeftTram(id, stad));
}
