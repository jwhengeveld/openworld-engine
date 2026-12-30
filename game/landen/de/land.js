// Duitsland: borden volgens de Straßenverkehrs-Ordnung, witte kentekens met de D, en de Polizei. Wat elk veld doet staat in docs/LANDEN.md.

/** tekent bord k; geeft niets terug als het bord hetzelfde is als in de rest van de wereld. Zelf getekend naar de officiële vorm */
function teken(g, k, { circ, rr, tx, man, bike, vlak, BL }) {
  const kader = (y, h) => {
    rr(6, y, 244, h, 10, '#111');
    rr(10, y + 4, 236, h - 8, 7, '#fff');
  };
  switch (k) {
    case 'c3': // Einbahnstraße
      rr(6, 78, 244, 100, 8, '#fff');
      rr(10, 82, 236, 92, 6, BL);
      vlak('#fff', [238, 128], [204, 92], [204, 106], [22, 106], [22, 150], [204, 150], [204, 164]);
      tx('Einbahnstraße', 131, 25, BL);
      return true;
    case 'g12': // gemeinsamer Geh- und Radweg
      circ(120, '#fff');
      circ(115, BL);
      man(128, 74, 0.72);
      rr(20, 124, 216, 8, 0, '#fff');
      bike(128, 176, 1.12);
      return true;
    case 'ob54':
      kader(74, 108);
      bike(76, 128, 0.9, '#111');
      tx('frei', 132, 58, '#111', 800, 176);
      return true;
  }
}

export default {
  id: 'de',
  rijdt: 'rechts',
  borden: { teken },
  kenteken: { vlak: '#f3f3f0', letter: '#101010', strook: 'D', patronen: ['LoLL DDDD', 'LLoLL DDD', 'LLLoL DDD'] },
  lichten: { paal: '#8d9194', kast: '#1f2b25' },
  naambord: { vlak: '#f5f5f2', letter: '#111111', rand: '#111111' },
  politie: { lak: '#d3d7da', baan: '#0b3f9e', woord: 'POLIZEI', letter: '#0b3f9e' },
  ambulance: { lak: '#f4f5f6', woord: 'RETTUNGSDIENST', letter: '#d3121e', band: '#d3121e', nummer: '112' },
};
