// Landpakket Verenigde Staten: bronnen die OpenStreetMap aanvullen. De vorm staat in landen/fr/bronnen.js. Open data van de steden zelf (Socrata), zonder sleutel.
const omtrek = g => {
    const ring = g.coordinates[0][0].slice(0, -1),
      som = i => ring.reduce((s, q) => s + q[i], 0) / ring.length;
    return { lat: som(1), lon: som(0), ring };
  },
  vraag = (basis, veld, [z, w, n, o], kies, waar = '') =>
    `${basis}?$limit=20000&$select=${kies}&$where=${encodeURIComponent(`within_box(${veld},${n},${w},${z},${o})${waar}`)}`;
const NY = [40.47, -74.27, 40.93, -73.68],
  SF = [37.7, -122.53, 37.84, -122.35],
  VOET = 0.3048;
export const bronnen = [
  {
    id: 'nyc-gebouwen',
    naam: 'NYC Building Footprints',
    licentie: 'Gebouwen in New York: City of New York, NYC Open Data',
    gebied: NY,
    soort: 'gebouwen',
    haal: async (kader, hulp) =>
      (
        await hulp.json(
          vraag('https://data.cityofnewyork.us/resource/5zhs-2jue.json', 'the_geom', kader, 'the_geom,height_roof')
        )
      )
        .filter(q => q.the_geom)
        .map(q => ({ ...omtrek(q.the_geom), hoogte: q.height_roof * VOET || undefined })),
  },
  {
    id: 'nyc-bomen',
    naam: 'NYC Forestry Tree Points',
    licentie: 'Bomen in New York: NYC Parks, NYC Open Data',
    gebied: NY,
    soort: 'bomen',
    haal: async (kader, hulp) =>
      (
        await hulp.json(
          vraag(
            'https://data.cityofnewyork.us/resource/hn5i-inap.json',
            'location',
            kader,
            'location,genusspecies',
            " AND tpstructure != 'Retired'"
          )
        )
      )
        .filter(q => q.location)
        .map(q => ({ lat: q.location.coordinates[1], lon: q.location.coordinates[0], soort: q.genusspecies })),
  },
  {
    id: 'sf-gebouwen',
    naam: 'San Francisco Building Footprints',
    licentie: 'Gebouwen in San Francisco: City and County of San Francisco (PDDL)',
    gebied: SF,
    soort: 'gebouwen',
    haal: async (kader, hulp) =>
      (await hulp.json(vraag('https://data.sf.gov/resource/ynuv-fyni.json', 'shape', kader, 'shape,hgt_median_m')))
        .filter(q => q.shape)
        .map(q => ({ ...omtrek(q.shape), hoogte: +q.hgt_median_m || undefined })),
  },
];
