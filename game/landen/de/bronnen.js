// Landpakket Duitsland: bronnen die OpenStreetMap aanvullen. De vorm staat in landen/fr/bronnen.js.
const WFS =
  'https://gdi.berlin.de/services/wfs/baumbestand?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&OUTPUTFORMAT=application/json&SRSNAME=EPSG:4326&COUNT=20000';
export const bronnen = [
  {
    id: 'berlin-bomen',
    naam: 'Baumbestand Berlin',
    licentie: 'Bomen in Berlijn: Geoportal Berlin, Baumbestand (dl-de/zero-2-0)',
    gebied: [52.33, 13.08, 52.68, 13.77],
    soort: 'bomen',
    async haal([z, w, n, o], hulp) {
      const L = await Promise.all(
        ['strassenbaeume', 'anlagenbaeume'].map(soort =>
          hulp.json(`${WFS}&TYPENAMES=baumbestand:${soort}&BBOX=${z},${w},${n},${o},urn:ogc:def:crs:EPSG::4326`)
        )
      );
      return L.flatMap(q => q.features).map(f => ({
        lat: f.geometry.coordinates[1],
        lon: f.geometry.coordinates[0],
        hoogte: f.properties.baumhoehe || undefined,
        soort: f.properties.gattung_deutsch || undefined,
      }));
    },
  },
];
