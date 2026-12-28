// Gegevens van de gekozen stad: steden/<id>/stad.json. main.js zet ze klaar vóór het spel geladen wordt, want het venster
// van de kaart wordt in de shaders gebakken. De hulpdraad (tegelwerk.js) krijgt wat hij nodig heeft mee in zijn naam.
export const STAD = globalThis.STAD || JSON.parse(globalThis.name || '{}');
/** kaartbestanden van deze stad (grond, gebouwen, wegennet). Modellen, mensen en texturen zijn van alle steden en staan in game/data en game/tex */ export const stadsbestand = n => (STAD.data || `steden/${STAD.id}/data/`) + n;
/** in welk vak [x0, x1, z0, z1, …] van lijst L ligt deze plek? */
export const inGat = (L, x, z) => { for (const g of L) if (x > g[0] && x < g[1] && z > g[2] && z < g[3]) return g; return null; };
const g = STAD.gaten || {};
/** gaten in de grond (inritten, onderdoorgangen) en in gevels en daken */ export const GRONDGAT = g.grond || [], PANDGAT = g.pand || [];
/** hekken en muurtjes uit de bron die vervallen, en panden waar een nagebouwd gebouw voor in de plaats komt */ export const HEKWEG = g.hek || [], EIGENPAND = g.eigen || [];
/** stroken langs het spoor waar een perron ligt: [x0, z0, x1, z1, vloerhoogte, begin, eind], breedte gemeten vanaf het spoor. Bronmuurtjes die daar boven de vloer uitsteken vervallen */ export const PERRONS = g.perron || [];
/** plekken die met de hand zijn ingericht: geen losse spullen uit detail.js */ export const INGERICHT = g.ingericht || [];
/** gevels die onder een dak liggen, dus geen buitengevel krijgen: { vak: [[x0, x1, z0, z1]], rond: [[x, z, straal, z-max]], kelder } */ export const BINNENGEVEL = g.binnengevel || {};
/** ruimten onder de grond of onder een plein: [x0, x1, z0, z1, vloer, plafond] */ export const HOLTE = g.holte || [];
/** lijst vakken [x0, z0, x1, z1, waarde] uit stad.json: de waarde van het eerste vak waar (x, z) in ligt */ export const wijkvak = (L, x, z) => { if (L) for (const v of L) if (x > v[0] && z > v[1] && x < v[2] && z < v[3]) return v[4]; return ''; };
