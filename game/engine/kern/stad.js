// Gegevens van de gekozen stad: steden/<id>/stad.json. main.js zet ze klaar vóór het spel geladen wordt, want het venster
// van de kaart wordt in de shaders gebakken. De hulpdraad (tegelwerk.js) krijgt wat hij nodig heeft mee in zijn naam.
import { metBron } from './bron/bronnen.js';
export const STAD = globalThis.STAD || JSON.parse(globalThis.name || '{}');
export const STAD_ID = STAD.id || 'nieuwegein';
// zonder "plek" (zon, weer, rijrichting) volgt ze uit de oorsprong in Rijksdriehoek; zonder die ook: midden van Nederland
if (!Array.isArray(STAD.plek)) {
  const [x, y] = STAD.rd || [137000, 455000],
    a = (x - 155000) * 1e-5,
    b = (y - 463000) * 1e-5;
  STAD.plek = [
    52.1551744 + (3235.65389 * b - 32.58297 * a * a - 0.2475 * b * b) / 3600,
    5.38720621 + (5260.52916 * a + 105.94684 * a * b + 2.45656 * a * b * b - 0.81885 * a ** 3) / 3600,
  ];
}

/** Linksrijdende landen (bewerkt naar perezjoan/opengeoworld, MIT, © 2026 Urban Geo Analytics). */
function leftHand(lat, lon) {
  if (lat == null || lon == null) return false;
  // VK & Ierland
  if (lat > 49.8 && lat < 60.9 && lon > -10.7 && lon < 1.8) return true;
  // Japan
  if (lat > 24.0 && lat < 45.6 && lon > 122.9 && lon < 145.9) return true;
  // Australië & Nieuw-Zeeland
  if (lat < -10.0 && lat > -47.5 && lon > 112.0 && lon < 179.0) return true;
  // Singapore & Maleisië & Indonesië (ruwe regio)
  if (lat > 1.15 && lat < 7.5 && lon > 99.5 && lon < 119.3) return true;
  if (lat > -11.0 && lat < 6.0 && lon > 95.0 && lon < 141.0) return true;
  // India & Sri Lanka
  if (lat > 5.8 && lat < 35.5 && lon > 68.0 && lon < 97.5) return true;
  // Zuidelijk Afrika (ZA, ZW, BW, NA, ZM, MZ)
  if (lat < -15.0 && lat > -35.0 && lon > 11.5 && lon < 36.0) return true;
  return false;
}

/** Rijrichting: 1 = rechts (NL/EU/VS), -1 = links (VK/Japan/Singapore/AU). */
export const ZIJ =
  STAD.rijdt === 'links'
    ? -1
    : STAD.rijdt === 'rechts'
      ? 1
      : STAD.plek && leftHand(STAD.plek[0], STAD.plek[1])
        ? -1
        : 1;

/** Opslagsleutel per stad zodat meerdere steden elkaar nooit overschrijven. */
export const sleutel = naam => `${STAD_ID}-${naam}`;

/** voor wat vroeger één sleutel voor alle steden had: Nieuwegein houdt de oude naam (en dus de voortgang), een andere stad krijgt een eigen */
export const eigenSleutel = (oud, naam) => (STAD_ID === 'nieuwegein' ? oud : sleutel(naam));

/** Lees een opslagsleutel met automatische fallback naar de oude 'nieuwegein-*' sleutel. */
export function leesOud(naam, oudNaam) {
  try {
    const v = localStorage.getItem(sleutel(naam));
    if (v !== null) return v;
    if (STAD_ID === 'nieuwegein' && oudNaam) {
      const o = localStorage.getItem(oudNaam);
      if (o !== null) return o;
    }
  } catch {}
  return null;
}

/** kaartbestanden van deze stad (grond, gebouwen, wegennet). Modellen, mensen en texturen zijn van alle steden en staan in game/data en game/tex */
export const stadsbestand = n => {
  if (STAD.basisUrl) return (STAD.basisUrl.endsWith('/') ? STAD.basisUrl : STAD.basisUrl + '/') + n;
  return metBron((STAD.data || `steden/${STAD_ID}/data/`) + n);
};

/** heeft de stad dit extra bestand (stad.json, lagen: 'borden', 'drukte', 'kleurkaarten')? Het spel haalt alleen op wat daar staat */
export const heeftLaag = n => !!STAD.lagen?.includes(n);

/** in welk vak [x0, x1, z0, z1, …] van lijst L ligt deze plek? */
export const inGat = (L, x, z) => {
  for (const g of L) if (x > g[0] && x < g[1] && z > g[2] && z < g[3]) return g;
  return null;
};
const g = STAD.gaten || {};
/** gaten in de grond (inritten, onderdoorgangen) en in gevels en daken */ export const GRONDGAT = g.grond || [],
  PANDGAT = g.pand || [];
/** hekken en muurtjes uit de bron die vervallen, en panden waar een nagebouwd gebouw voor in de plaats komt */ export const HEKWEG =
    g.hek || [],
  EIGENPAND = g.eigen || [];
/** stroken langs het spoor waar een perron ligt: [x0, z0, x1, z1, vloerhoogte, begin, eind], breedte gemeten vanaf het spoor. Bronmuurtjes die daar boven de vloer uitsteken vervallen */ export const PERRONS =
  g.perron || [];
/** plekken die met de hand zijn ingericht: geen losse spullen uit detail.js */ export const INGERICHT =
  g.ingericht || [];
/** daken waar niets op staat, bijvoorbeeld een viaduct dat in de bron een pand is: [x0, x1, z0, z1] */ export const KAALDAK =
  g.kaaldak || [];
/** gevels die onder een dak liggen, dus geen buitengevel krijgen: { vak: [[x0, x1, z0, z1]], rond: [[x, z, straal, z-max]], kelder } */ export const BINNENGEVEL =
  g.binnengevel || {};
/** ruimten onder de grond of onder een plein: [x0, x1, z0, z1, vloer, plafond] */ export const HOLTE = g.holte || [];
/** lijst vakken [x0, z0, x1, z1, waarde] uit stad.json: de waarde van het eerste vak waar (x, z) in ligt */ export const wijkvak =
  (L, x, z) => {
    if (L) for (const v of L) if (x > v[0] && z > v[1] && x < v[2] && z < v[3]) return v[4];
    return '';
  };
