// Het land waar de stad ligt: borden, kentekens, verkeerslichten, naamborden, politie en ambulance (docs/LANDEN.md). main.js haalt het landpakket op vóór het
// spel geladen wordt, want een deel ervan wordt in de shaders gebakken. Zonder pakket gelden hier onder neutrale waarden: de engine kent zelf geen land.
const BASIS = {
  id: '',
  kenteken: { vlak: '#e6e7e4', letter: '#0c0c0e', patronen: ['LL DDD LL'] },
  lichten: { paal: '#94979a', kast: '#222325' },
  naambord: { vlak: '#0b3a8c', letter: '#ffffff', rand: '#ffffff' },
  politie: { woord: 'POLICE', baan: '#0a2a8c' },
  ambulance: { lak: '#f4f5f6', woord: 'AMBULANCE', letter: '#c8102e', band: '#c8102e' },
  borden: null,
};
export const LAND = { ...BASIS, ...(globalThis.LAND || {}) };
