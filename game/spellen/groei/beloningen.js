// Wat je vrijspeelt: lak voor je auto, een kleur fiets, kleren, een andere bel en toeter, en een naambordje.
// { id, naam, bij: niveau, of prest: id van een prestatie }. Kleuren zijn licht (lineair), zoals de lak in het spel.
export const SOORTEN = [
  ['lak', 'Lak voor je auto', 'Geldt in Rondlopen. Met B spuit je nog steeds wat anders.'],
  ['fiets', 'Kleur van je fiets', 'Geldt in Rondlopen, zodra je opstapt.'],
  ['kleding', 'Kleding', 'Geldt in Rondlopen.'],
  ['bel', 'Fietsbel', 'Met H, of de knop Bel.'],
  ['toeter', 'Toeter', 'Met H, of de knop Claxon.'],
  ['titel', 'Naambordje', 'Staat bovenaan je logboek.'],
];
const std = naam => ({ id: 'standaard', naam, bij: 1 });
export const BELONINGEN = {
  lak: [
    std('Zoals je hem vindt'),
    { id: 'tompouce', naam: 'Tompouceroze', bij: 2, kleur: [0.82, 0.2, 0.34] },
    { id: 'boter', naam: 'Boterbloem', bij: 4, kleur: [0.95, 0.66, 0.02] },
    { id: 'drop', naam: 'Dropzwart', bij: 6, kleur: [0.015, 0.015, 0.018] },
    { id: 'polder', naam: 'Polderblauw', bij: 9, kleur: [0.03, 0.22, 0.55] },
    { id: 'dijk', naam: 'Dijkgroen', bij: 13, kleur: [0.04, 0.26, 0.1] },
    { id: 'sinaas', naam: 'Sinaasappel', bij: 18, kleur: [0.95, 0.27, 0.01] },
    { id: 'goud', naam: 'Goud', bij: 25, kleur: [0.72, 0.46, 0.08] },
    { id: 'deuk', naam: 'Schadegrijs', prest: 'sloop', kleur: [0.16, 0.17, 0.18] },
    { id: 'brandweerrood', naam: 'Bluswaterrood', prest: 'brand-eerste', kleur: [0.6, 0.01, 0.015] },
  ],
  fiets: [
    std('Zoals hij in het rek staat'),
    { id: 'tomaat', naam: 'Tomatenrood', bij: 3, kleur: [0.62, 0.025, 0.015] },
    { id: 'mint', naam: 'Mintgroen', bij: 5, kleur: [0.22, 0.72, 0.5] },
    { id: 'oranje', naam: 'Oranje', bij: 8, kleur: [0.95, 0.24, 0.01] },
    { id: 'hemel', naam: 'Hemelsblauw', bij: 12, kleur: [0.2, 0.5, 0.85] },
    { id: 'roze', naam: 'Suikerspin', prest: 'eend-een', kleur: [0.85, 0.3, 0.5] },
  ],
  kleding: [
    std('Je eigen kleren'),
    { id: 'regenjas', naam: 'Gele regenjas', bij: 3, t1: [0.82, 0.55, 0.01], t2: [0.02, 0.03, 0.07] },
    { id: 'boswachter', naam: 'Boswachter', bij: 7, t1: [0.05, 0.11, 0.025], t2: [0.1, 0.06, 0.025] },
    { id: 'nacht', naam: 'Nachtblauw', bij: 11, t1: [0.008, 0.02, 0.09], t2: [0.012, 0.012, 0.02] },
    { id: 'feest', naam: 'Feestoranje', bij: 15, t1: [0.95, 0.22, 0.005], t2: [0.75, 0.75, 0.75] },
    { id: 'burgemeester', naam: 'Burgemeesterspak', bij: 20, t1: [0.035, 0.037, 0.042], t2: [0.025, 0.027, 0.032] },
    { id: 'fluor', naam: 'Fluorhesje', prest: 'opdracht-veel', t1: [0.62, 0.85, 0.01], t2: [0.02, 0.025, 0.05] },
  ],
  bel: [
    std('Gewone bel'),
    { id: 'piep', naam: 'Piepje', bij: 5, geluid: 'piep' },
    { id: 'gong', naam: 'Stationsgong', bij: 10, geluid: 'gong' },
    { id: 'kwak', naam: 'Kwakbel', prest: 'eend-veel', geluid: 'kwak' },
  ],
  toeter: [
    std('Gewone toeter'),
    { id: 'piep', naam: 'Bescheiden piep', bij: 4, geluid: 'piep' },
    { id: 'gong', naam: 'Aankondiging', bij: 14, geluid: 'gong' },
    { id: 'gak', naam: 'Ganzentoeter', prest: 'gans', geluid: 'gak' },
    { id: 'kwak', naam: 'Eendentoeter', prest: 'eend-veel', geluid: 'kwak' },
  ],
  titel: [
    { id: 'standaard', naam: 'Nieuwkomer', bij: 1 },
    { id: 'buur', naam: 'Buurtgenoot', bij: 3 },
    { id: 'stoep', naam: 'Stoepkenner', bij: 5 },
    { id: 'rotonde', naam: 'Rotondekenner', bij: 8 },
    { id: 'wijk', naam: 'Wijkwandelaar', bij: 12 },
    { id: 'gids', naam: 'Stadsgids', bij: 16 },
    { id: 'ereburger', naam: 'Ereburger', bij: 25 },
    { id: 'bord', naam: 'Wandelend straatnaambord', bij: 30 },
    { id: 'kwak', naam: 'Eendenfluisteraar', prest: 'eend-veel' },
    { id: 'nacht', naam: 'Nachtbraker', prest: 'nachtbraker' },
    { id: 'tijd', naam: 'Meester van de dienstregeling', prest: 'ov-optijd' },
    { id: 'blus', naam: 'Droogmaker', prest: 'brand-perfect' },
  ],
};
