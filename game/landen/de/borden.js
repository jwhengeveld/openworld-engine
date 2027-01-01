// Duitse verkeersborden volgens de Straßenverkehrs-Ordnung (StVO).
function teken(g, k, { circ, rr, tri, tx, man, bike, vlak, BL, RD }) {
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
    case 'e4': // Parken
      rr(18, 18, 220, 220, 16, '#fff');
      rr(24, 24, 208, 208, 12, BL);
      tx('P', 142, 174, '#fff');
      return true;
    case 'b6': // Vorfahrt gewähren
      tri(116, false, RD);
      tri(76, false, '#fff');
      return true;
    case 'ob54':
      kader(74, 108);
      bike(76, 128, 0.9, '#111');
      tx('frei', 132, 58, '#111', 800, 176);
      return true;
  }
}
export const borden = { teken };
