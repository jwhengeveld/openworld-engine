// De lichte website: de stad van het adres zit er niet in, maar komt bij het eerste bezoek als pakket binnen en blijft daarna op dit apparaat staan.
// Het laadscherm laat zien hoe ver het is. Bijwerken gaat later vanzelf, zoals bij elk pakket (vanzelf.js).
import { cityPackGet } from '../../engine/kern/cache.js';
import { installCityPack } from '../../engine/kern/updates.js';
import { haalAanbod } from '../../engine/kern/bron/aanbod.js';
import { haalLandErbij } from '../../engine/kern/bron/landladen.js';
import { landVan } from '../../engine/kern/bron/landkeuze.js';
import { taalKlaar } from '../../engine/kern/taal/taal.js';
import { t } from '../taal/index.js';

const zet = (id, tekst) => {
  const e = document.getElementById(id);
  if (e) e.textContent = tekst;
};
/** haalt de stad en haar land op; geeft stad.json, of null als de stad niet in het aanbod staat */
export async function haalEigenStad(id) {
  const q = (await haalAanbod()).steden.find(s => s.id === id);
  if (!q) return null;
  await taalKlaar();
  document.title = q.naam;
  for (const e of document.querySelectorAll('h1, .plaats'))
    if (e.textContent.trim() === 'Nieuwegein') e.textContent = q.naam;
  zet('l-wat', t('stadkeuze.begint', { naam: q.naam }));
  zet('l-hoe', t('stadkeuze.eenKeer'));
  navigator.storage?.persist?.().catch(() => {});
  haalLandErbij(landVan(q)).catch(() => {}); // klein; lukt het niet, dan probeert main.js het zo nog eens
  await installCityPack(q.pakket, (a, b) => {
    zet('l-wat', t('stadkeuze.bezig', { naam: q.naam, a, b }));
    zet('l-pct', Math.round((a / b) * 100) + '%');
    document.getElementById('laden')?.style.setProperty('--p', (a / b).toFixed(4));
  });
  const raw = await cityPackGet(id, 'stad.json');
  return raw && JSON.parse(new TextDecoder().decode(raw));
}
