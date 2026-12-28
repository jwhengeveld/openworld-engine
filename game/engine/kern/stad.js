// Gegevens van de gekozen stad: steden/<id>/stad.json. main.js zet ze klaar vóór het spel geladen wordt, want het venster
// van de kaart wordt in de shaders gebakken. De hulpdraad (tegelwerk.js) krijgt wat hij nodig heeft mee in zijn naam.
export const STAD = globalThis.STAD || JSON.parse(globalThis.name || '{}');
/** kaartbestanden van deze stad (grond, gebouwen, wegennet). Modellen, mensen en texturen zijn van alle steden en staan in game/data en game/tex */ export const stadsbestand = n => (STAD.data || `steden/${STAD.id}/data/`) + n;
/** in welk vak [x0, x1, z0, z1, …] van lijst L ligt deze plek? */
export const inGat = (L, x, z) => { for (const g of L) if (x > g[0] && x < g[1] && z > g[2] && z < g[3]) return g; return null; };
const g = STAD.gaten || {};
/** gaten in de grond (inritten, onderdoorgangen) en in gevels en daken */ export const GRONDGAT = g.grond || [], PANDGAT = g.pand || [];
/** hekken en muurtjes uit de bron die vervallen, en panden waar een nagebouwd gebouw voor in de plaats komt */ export const HEKWEG = g.hek || [], EIGENPAND = g.eigen || [];
/** plekken die met de hand zijn ingericht: geen losse spullen uit detail.js */ export const INGERICHT = g.ingericht || [];
/** ruimten onder de grond of onder een plein: [x0, x1, z0, z1, vloer, plafond] */ export const HOLTE = g.holte || [];
