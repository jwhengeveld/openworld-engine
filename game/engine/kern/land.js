// Het land waar de stad ligt: borden, kentekens, verkeerslichten, naamborden, politie, ambulance, gevels, snelwegen, treinen, OV en herbruikbare .glb-modellen
// (docs/LANDEN.md). main.js haalt het landpakket op vóór het spel geladen wordt, want een deel ervan wordt in de shaders gebakken. Zonder pakket gelden neutrale defaults.
const BASIS = {
  id: '',
  kenteken: { vlak: '#e6e7e4', letter: '#0c0c0e', patronen: ['LL DDD LL'] },
  lichten: { paal: '#94979a', kast: '#222325' },
  naambord: { vlak: '#0b3a8c', letter: '#ffffff', rand: '#ffffff' },
  politie: { woord: 'POLICE', baan: '#0a2a8c' },
  ambulance: { lak: '#f4f5f6', woord: 'AMBULANCE', letter: '#c8102e', band: '#c8102e' },
  gevels: {
    stenen: [
      [0.205, 0.105, 0.07],
      [0.265, 0.125, 0.08],
      [0.15, 0.09, 0.068],
      [0.33, 0.245, 0.155],
      [0.115, 0.085, 0.075],
      [0.4, 0.34, 0.26],
    ],
    dak: {
      antraciet: [0.046, 0.045, 0.047],
      bruin: [0.098, 0.062, 0.048],
      rood: [0.255, 0.088, 0.044],
    },
  },
  snelwegen: {
    streep: '#d9dad6',
    middenstreep: '#d9dad6',
    vangrail: '#8b9094',
    barrier: '#9c9a93',
    hectoVlak: '#006b43',
    hectoLetter: '#ffffff',
    hectoPrefix: '',
    schildVlak: '#c8102e',
    schildLetter: '#ffffff',
    bordVlak: '#0b3a8c',
  },
  treinen: {
    kleuren: {
      geel: [0.8, 0.47, 0.01],
      blauw: [0.01, 0.04, 0.15],
      wit: [0.66, 0.67, 0.66],
      zwart: [0.012, 0.013, 0.015],
      dak: [0.2, 0.205, 0.21],
      grijs: [0.3, 0.31, 0.32],
      licht: [0.52, 0.54, 0.54],
      groen: [0.03, 0.13, 0.12],
    },
  },
  ov: {
    busKleur: '#efc427',
    busAccent: '#191919',
  },
  modellen: {
    treinen: {},
    bussen: {},
    voertuigen: {},
    infra: {},
  },
  borden: null,
};
export const LAND = { ...BASIS, ...(globalThis.LAND || {}) };
