// Verkeersborden tekenen: de borden die in veel landen gelden (Verdrag van Wenen). Een land tekent zijn eigen borden (LAND.borden.teken, zie docs/LANDEN.md).
import { LAND } from '../../kern/land.js';

export const Q = 256,
  BL = '#0a4fa3',
  RD = '#c8102e',
  KIND = [
    'b1',
    'b6',
    'b7',
    'c2',
    'c3',
    'd1',
    'e1',
    'e4',
    'a30',
    'a50',
    'g7',
    'g11',
    'g12',
    'l2',
    'zone30',
    'ob54',
    'c1',
    'j8',
    'fiets',
    'z30e',
    'leeg',
  ];
/** tekent verkeersbord met code k op tekenvlak g */
export function draw(g, k) {
  const o = 128,
    circ = (r, c) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc(o, o, r, 0, 7);
      g.fill();
    },
    rr = (x, y, w, h, r, c) => {
      g.fillStyle = c;
      g.beginPath();
      g.roundRect(x, y, w, h, r);
      g.fill();
    },
    tri = (s, up, c) => {
      g.fillStyle = c;
      g.beginPath();
      const y0 = up ? o + s * 0.5 : o - s * 0.5,
        y1 = up ? o - s : o + s;
      g.moveTo(o - s * 0.87, y0);
      g.lineTo(o + s * 0.87, y0);
      g.lineTo(o, y1);
      g.closePath();
      g.lineJoin = 'round';
      g.lineWidth = 14;
      g.strokeStyle = c;
      g.stroke();
      g.fill();
    },
    tx = (t, y, s, c, w = 800, x = o) => {
      g.fillStyle = c;
      g.font = `${w} ${s}px Overpass, Arial`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(t, x, y);
    };
  // fiets zoals op de echte borden: twee grote wielen, frame, zadel en stuur
  const pen = (g, w, L) => {
    g.lineWidth = w;
    for (const l of L) {
      g.beginPath();
      l.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    }
  };
  const bike = (cx, cy, s, c = '#fff') => {
    g.save();
    g.translate(cx, cy);
    g.scale(s, s);
    g.strokeStyle = g.fillStyle = c;
    g.lineCap = g.lineJoin = 'round';
    g.lineWidth = 6.5;
    for (const x of [-33, 33]) {
      g.beginPath();
      g.arc(x, 14, 21, 0, 7);
      g.stroke();
    }
    pen(g, 6, [
      [
        [-33, 14],
        [-15, -14],
        [20, -14],
        [-3, 14],
        [-33, 14],
      ],
      [
        [-3, 14],
        [-18, -23],
      ],
      [
        [33, 14],
        [18, -26],
        [30, -28],
      ],
    ]);
    pen(g, 7.5, [
      [
        [-27, -24],
        [-11, -24],
      ],
    ]);
    g.restore();
  };
  const brommer = (cx, cy, s, c = '#fff') => {
    g.save();
    g.translate(cx, cy);
    g.scale(s, s);
    g.strokeStyle = g.fillStyle = c;
    g.lineCap = g.lineJoin = 'round';
    g.lineWidth = 9;
    for (const x of [-33, 33]) {
      g.beginPath();
      g.arc(x, 16, 15.5, 0, 7);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(-46, -12);
    g.lineTo(-8, -14);
    g.lineTo(-2, 4);
    g.lineTo(13, 4);
    g.lineTo(17, -6);
    g.lineTo(24, 0);
    g.lineTo(16, 18);
    g.lineTo(-14, 18);
    g.lineTo(-24, -2);
    g.lineTo(-44, -3);
    g.closePath();
    g.fill();
    pen(g, 6.5, [
      [
        [33, 16],
        [19, -26],
        [31, -30],
      ],
    ]);
    g.beginPath();
    g.arc(27, -17, 5.5, 0, 7);
    g.fill();
    g.restore();
  };
  const man = (cx, cy, s, c = '#fff') => {
    g.save();
    g.translate(cx, cy);
    g.scale(s, s);
    g.fillStyle = g.strokeStyle = c;
    g.beginPath();
    g.arc(4, -58, 13, 0, 7);
    g.fill();
    g.lineWidth = 15;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(0, -34);
    g.lineTo(-2, 6);
    g.lineTo(24, 52);
    g.moveTo(-2, 6);
    g.lineTo(-24, 52);
    g.stroke();
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(0, -30);
    g.lineTo(26, -4);
    g.moveTo(0, -30);
    g.lineTo(-24, 0);
    g.stroke();
    g.restore();
  };
  const vlak = (c, ...P) => {
      g.fillStyle = c;
      g.beginPath();
      P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.fill();
    },
    /** een rechte pijl omhoog met de punt op (x, y), lengte h en breedte w van de schacht */
    pijlop = (c, x, y, h, w) =>
      vlak(c, [x, y], [x + w * 1.6, y + w * 1.8], [x + w / 2, y + w * 1.8], [x + w / 2, y + h], [x - w / 2, y + h], [x - w / 2, y + w * 1.8], [x - w * 1.6, y + w * 1.8]); // prettier-ignore
  if (LAND.borden?.teken?.(g, k, { o, circ, rr, tri, tx, pen, bike, brommer, man, vlak, pijlop, BL, RD })) return;
  switch (k) {
    case 'b1':
      g.save();
      g.translate(o, o);
      g.rotate(Math.PI / 4);
      g.fillStyle = '#fff';
      g.fillRect(-82, -82, 164, 164);
      g.fillStyle = '#f7a800';
      g.fillRect(-58, -58, 116, 116);
      g.restore();
      break;
    case 'b6':
      tri(112, false, RD);
      tri(66, false, '#fff');
      break;
    case 'b7': {
      g.fillStyle = '#fff';
      const p = r => {
        g.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4 + Math.PI / 8;
          g.lineTo(o + Math.cos(a) * r, o + Math.sin(a) * r);
        }
        g.closePath();
        g.fill();
      };
      p(122);
      g.fillStyle = RD;
      p(113);
      tx('STOP', 134, 78, '#fff');
      break;
    }
    case 'c2':
      circ(120, '#fff');
      circ(115, RD);
      rr(42, 106, 172, 44, 4, '#fff');
      break;
    case 'c1':
      circ(120, RD);
      circ(86, '#fff');
      break;
    case 'c3':
      rr(14, 14, 228, 228, 14, '#fff');
      rr(20, 20, 216, 216, 10, BL);
      g.fillStyle = '#fff';
      g.beginPath();
      g.moveTo(128, 40);
      g.lineTo(188, 108);
      g.lineTo(150, 108);
      g.lineTo(150, 214);
      g.lineTo(106, 214);
      g.lineTo(106, 108);
      g.lineTo(68, 108);
      g.fill();
      break;
    case 'd1':
      circ(120, '#fff');
      circ(115, BL);
      g.strokeStyle = g.fillStyle = '#fff';
      g.lineWidth = 19;
      for (let i = 0; i < 3; i++) {
        const a = i * 2.094;
        g.beginPath();
        g.arc(o, o, 58, a + 0.5, a + 1.85);
        g.stroke();
        g.save();
        g.translate(o + Math.cos(a + 0.42) * 58, o + Math.sin(a + 0.42) * 58);
        g.rotate(a + 0.42 - Math.PI / 2 - 0.1);
        g.beginPath();
        g.moveTo(30, 0);
        g.lineTo(-4, -28);
        g.lineTo(-4, 28);
        g.fill();
        g.restore();
      }
      break;
    case 'e1':
      circ(120, RD);
      circ(92, BL);
      g.save();
      g.translate(o, o);
      g.rotate(-Math.PI / 4);
      g.fillStyle = RD;
      g.fillRect(-14, -98, 28, 196);
      g.restore();
      break;
    case 'e4':
      rr(14, 14, 228, 228, 14, '#fff');
      rr(20, 20, 216, 216, 10, BL);
      tx('P', 142, 190, '#fff');
      break;
    case 'a30':
    case 'a50':
    case 'zone30':
    case 'z30e':
      if (k !== 'a30' && k !== 'a50') {
        rr(30, 4, 196, 248, 10, '#fff');
        g.strokeStyle = '#222';
        g.lineWidth = 3;
        g.strokeRect(36, 10, 184, 236);
        tx('ZONE', 218, 46, '#111');
        g.save();
        g.translate(28, -10);
        g.scale(0.78, 0.78);
      }
      circ(120, k === 'z30e' ? '#999' : RD);
      circ(92, '#fff');
      tx(k === 'a50' ? '50' : '30', 140, 122, '#111');
      if (k !== 'a30' && k !== 'a50') g.restore();
      break;
    case 'g7':
      rr(14, 14, 228, 228, 14, '#fff');
      rr(20, 20, 216, 216, 10, BL);
      man(128, 142, 1.35);
      break;
    case 'g11':
      circ(120, '#fff');
      circ(115, BL);
      bike(128, 134, 1.72);
      break;
    case 'g12':
      circ(120, '#fff');
      circ(115, BL);
      bike(128, 88, 1.22);
      brommer(128, 170, 1.22);
      break;
    case 'l2':
      rr(14, 14, 228, 228, 14, '#fff');
      rr(20, 20, 216, 216, 10, BL);
      tri(98, true, '#fff');
      man(128, 126, 0.82, '#111');
      g.fillStyle = '#111';
      for (let i = 0; i < 5; i++) g.fillRect(76 + i * 23, 162, 13, 12);
      break;
    case 'ob54':
      rr(6, 74, 244, 108, 10, '#fff');
      g.strokeStyle = '#111';
      g.lineWidth = 4;
      g.strokeRect(12, 80, 232, 96);
      bike(128, 128, 1.05, '#111');
      break;
    case 'j8':
      tri(118, true, RD);
      tri(74, true, '#fff');
      g.strokeStyle = '#111';
      g.lineWidth = 15;
      g.beginPath();
      g.moveTo(96, 92);
      g.lineTo(160, 162);
      g.moveTo(160, 92);
      g.lineTo(96, 162);
      g.stroke();
      break;
    case 'fiets':
      rr(2, 70, 252, 116, 8, '#fff');
      g.strokeStyle = RD;
      g.lineWidth = 5;
      g.strokeRect(9, 77, 238, 102);
      break;
    default:
      rr(14, 14, 228, 228, 14, '#777');
  }
}
