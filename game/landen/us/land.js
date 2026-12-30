// De Verenigde Staten: borden met woorden en gele ruiten, gele verkeerslichten aan een arm boven de weg, korte kentekens en groene naamborden. Wat elk veld doet staat in docs/LANDEN.md.

/** tekent bord k; geeft niets terug als het bord hetzelfde is als in de rest van de wereld. Zelf getekend naar de officiële vorm */
function teken(g, k, { circ, rr, tri, tx, man, bike, vlak, RD }) {
  const kader = (y, h) => {
    rr(6, y, 244, h, 10, '#111');
    rr(10, y + 4, 236, h - 8, 7, '#fff');
  };
  const wit = (y, h) => {
      rr(128 - 88, y, 176, h, 12, '#111');
      rr(128 - 84, y + 4, 168, h - 8, 9, '#fff');
    },
    snel = n => {
      wit(6, 244);
      tx('SPEED', 50, 44, '#111');
      tx('LIMIT', 94, 44, '#111');
      tx(n, 178, 118, '#111');
    },
    ruit = () => {
      vlak('#111', [128, 2], [254, 128], [128, 254], [2, 128]);
      vlak('#f7b500', [128, 12], [244, 128], [128, 244], [12, 128]);
    };
  switch (k) {
    case 'a30':
      return (snel('25'), true);
    case 'a50':
      return (snel('35'), true);
    case 'b1':
      return (snel('30'), true);
    case 'zone30':
    case 'z30e':
      return (snel('20'), true);
    case 'b6':
      tri(112, false, RD);
      tri(66, false, '#fff');
      tx('YIELD', 106, 34, RD);
      return true;
    case 'c1':
      wit(48, 160);
      tx('NO', 80, 42, '#111');
      tx('MOTOR', 126, 42, '#111');
      tx('VEHICLES', 170, 32, '#111');
      return true;
    case 'c2':
      rr(8, 8, 240, 240, 12, '#fff');
      circ(114, RD);
      rr(50, 112, 156, 32, 0, '#fff');
      tx('DO NOT', 82, 40, '#fff');
      tx('ENTER', 176, 40, '#fff');
      return true;
    case 'c3':
      rr(4, 80, 248, 96, 8, '#111');
      vlak('#fff', [244, 128], [204, 88], [204, 102], [14, 102], [14, 154], [204, 154], [204, 168]);
      tx('ONE WAY', 131, 40, '#111', 800, 112);
      return true;
    case 'd1':
      ruit();
      g.strokeStyle = '#111';
      g.lineWidth = 14;
      for (let i = 0; i < 3; i++) {
        const a = -i * 2.094;
        g.beginPath();
        g.arc(128, 128, 40, a - 1.9, a - 0.45);
        g.stroke();
        g.save();
        g.translate(128 + Math.cos(a - 1.95) * 40, 128 + Math.sin(a - 1.95) * 40);
        g.rotate(a - 1.95 - Math.PI / 2);
        vlak('#111', [22, 0], [-4, -19], [-4, 19]);
        g.restore();
      }
      return true;
    case 'e1':
      wit(6, 244);
      tx('NO', 58, 56, RD);
      tx('PARKING', 110, 38, RD);
      tx('ANY', 160, 44, RD);
      tx('TIME', 206, 44, RD);
      return true;
    case 'e4':
      rr(28, 28, 200, 200, 12, '#0b7a3e');
      rr(34, 34, 188, 188, 9, '#fff');
      tx('P', 140, 176, '#0b7a3e');
      return true;
    case 'g7':
      wit(6, 244);
      man(128, 128, 1.4, '#111');
      return true;
    case 'g11':
    case 'g12':
      rr(18, 48, 220, 160, 12, '#fff');
      rr(23, 53, 210, 150, 9, '#0b7a3e');
      bike(128, 104, 1.1);
      tx('BIKE ROUTE', 180, 30, '#fff');
      return true;
    case 'l2':
      ruit();
      man(128, 128, 1.15, '#111');
      return true;
    case 'j8':
      ruit();
      vlak('#111', [116, 62], [140, 62], [140, 194], [116, 194]);
      vlak('#111', [62, 116], [194, 116], [194, 140], [62, 140]);
      return true;
    case 'ob54':
      kader(74, 108);
      tx('EXCEPT', 108, 42, '#111');
      tx('BICYCLES', 152, 42, '#111');
      return true;
  }
}

export default {
  id: 'us',
  rijdt: 'rechts',
  borden: { teken },
  kenteken: { maat: 'kort', vlak: '#f1f1ee', letter: '#16306e', band: '#16306e', patronen: ['LLL DDDD'] },
  lichten: { paal: '#8c8f92', kast: '#dba511', arm: 5 },
  naambord: { vlak: '#006b54', letter: '#ffffff', rand: '#ffffff', groot: 1.35 },
  politie: { lak: '#121316', deur: '#f4f5f6', woord: 'POLICE', letter: '#121316' },
  ambulance: { lak: '#f4f5f6', woord: 'AMBULANCE', letter: '#c8102e', band: '#e4572e', nummer: '911' },
};
