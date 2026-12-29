// Opschriften en plaatjes op vrachtwagens, bussen en busjes.
import { STAD } from '../kern/stad.js';
import * as T from 'three';
import { G } from '../kern/core.js';
import { ambuBeeld } from './ambulak.js';

// ---- belettering: verzonnen bedrijven, plus politie en ambulance
const doek = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return [c, c.getContext('2d')];
  },
  ctex = (c, s = true) => {
    const t = new T.CanvasTexture(c);
    t.flipY = false;
    if (s) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = G.aniso || 8;
    return t;
  };
const TX = (g, t, x, y, px, k, w = 700, al = 'center', mw = 1e4) => {
  g.font = `${w} ${px}px Overpass, Arial, sans-serif`;
  g.fillStyle = k;
  g.textAlign = al;
  g.textBaseline = 'middle';
  const b = g.measureText(t).width;
  g.save();
  g.translate(x, y);
  if (b > mw) g.scale(mw / b, mw / b);
  g.fillText(t, 0, 0);
  g.restore();
};
const tulp = (g, x, y, s, k) => {
  g.fillStyle = '#2f6b34';
  g.fillRect(x - s * 0.04, y, s * 0.08, s * 1.1);
  g.beginPath();
  g.ellipse(x + s * 0.22, y + s * 0.72, s * 0.11, s * 0.42, 0.5, 0, 7);
  g.ellipse(x - s * 0.22, y + s * 0.8, s * 0.1, s * 0.38, -0.5, 0, 7);
  g.fill();
  g.fillStyle = k;
  g.beginPath();
  g.moveTo(x - s * 0.3, y - s * 0.42);
  g.quadraticCurveTo(x - s * 0.15, y - s * 0.2, x, y - s * 0.5);
  g.quadraticCurveTo(x + s * 0.15, y - s * 0.2, x + s * 0.3, y - s * 0.42);
  g.quadraticCurveTo(x + s * 0.42, y + s * 0.12, x, y + s * 0.16);
  g.quadraticCurveTo(x - s * 0.42, y + s * 0.12, x - s * 0.3, y - s * 0.42);
  g.fill();
};
// namen die bij een plek horen komen uit stad.json (firmas); hier staan alleen namen die overal kunnen
function truckBeeld() {
  const F = STAD.firmas || {},
    W = 1024,
    H = 416,
    [c, g] = doek(W * 2, H * 4),
    L = [
      [
        '#f3f1ea',
        () => {
          g.fillStyle = '#0b3a6b';
          g.fillRect(0, 300, W, 116);
          g.beginPath();
          g.moveTo(80, 220);
          g.lineTo(170, 120);
          g.lineTo(260, 220);
          g.fill();
          g.fillRect(105, 215, 130, 85);
          g.fillStyle = '#f3f1ea';
          g.fillRect(150, 240, 40, 60);
          TX(g, F.verhuis || 'VAN TILLEN', 640, 130, 104, '#0b3a6b', 900, 'center', 660);
          TX(g, 'verhuizingen', 640, 222, 60, '#c8281e', 600);
          TX(g, 'Wij tillen er niet zwaar aan', 512, 358, 52, '#ffffff', 600);
        },
      ],
      [
        '#f0c95a',
        () => {
          g.fillStyle = '#7a3c12';
          g.beginPath();
          g.ellipse(230, 215, 170, 98, -0.12, 0, 7);
          g.fill();
          g.strokeStyle = '#f7dca0';
          g.lineWidth = 13;
          for (let i = 0; i < 4; i++) {
            g.beginPath();
            g.moveTo(125 + i * 62, 150 - i * 6);
            g.quadraticCurveTo(150 + i * 62, 205, 128 + i * 62, 262 - i * 6);
            g.stroke();
          }
          TX(g, F.bakker || 'Korstgoud', 700, 165, 132, '#5a2708', 900, 'center', 580);
          TX(g, 'ambachtelijke bakkerij', 700, 262, 48, '#5a2708', 600);
          TX(g, 'Vers van gisternacht', 700, 338, 42, '#a02014', 600);
        },
      ],
      [
        '#0d5a3a',
        () => {
          g.fillStyle = '#f4c21b';
          g.fillRect(0, 330, W, 26);
          for (let i = 0; i < 9; i++)
            tulp(g, 70 + i * 34, 190 + (i % 3) * 22, 88, ['#e8412f', '#f7b21b', '#f28bb0'][i % 3]);
          TX(g, F.bloemen || 'Florada', 700, 130, 118, '#ffffff', 900);
          TX(g, 'bloemen & planten', 700, 236, 58, '#f4c21b', 600);
          TX(g, 'Ook voor als u iets goed te maken heeft', 512, 384, 34, '#ffffff', 500);
        },
      ],
      [
        '#d9d9d6',
        () => {
          g.fillStyle = '#8d8d88';
          g.fillRect(70, 130, 270, 190);
          g.fillStyle = '#6d6d68';
          for (let i = 0; i < 4; i++) g.fillRect(90 + i * 64, 150, 40, 170);
          g.fillStyle = '#4a7ea8';
          g.fillRect(40, 320, 330, 34);
          TX(g, F.opslag?.[0] || 'ZWAARDRAGER', 690, 140, 122, '#34342f', 900, 'center', 600);
          TX(g, 'transport & opslag', 690, 236, 56, '#34342f', 600);
          TX(g, F.opslag?.[1] || 'Staat er al, komt nog wel weg', 690, 330, 36, '#8a1c14', 600);
        },
      ],
      [
        '#ffffff',
        () => {
          const q = g.createLinearGradient(0, 0, W, 0);
          q.addColorStop(0, '#0a7fc2');
          q.addColorStop(1, '#083a78');
          g.fillStyle = q;
          g.fillRect(0, 0, W, H);
          g.fillStyle = '#ffffff';
          for (const [x, y, r] of [
            [150, 150, 52],
            [240, 235, 34],
            [110, 280, 26],
            [290, 130, 22],
          ]) {
            g.beginPath();
            for (let i = 0; i < 6; i++) {
              const a = (i * Math.PI) / 3;
              g.moveTo(x, y);
              g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
            }
            g.lineWidth = 9;
            g.strokeStyle = '#fff';
            g.stroke();
          }
          TX(g, F.koel || 'Noordpool Koelvers', 665, 170, 92, '#ffffff', 800, 'center', 660);
          TX(g, 'vis, ijs en koude handen', 665, 272, 48, '#bfe4ff', 500);
        },
      ],
      [
        '#7c1622',
        () => {
          g.fillStyle = '#f2c14e';
          for (let i = 0; i < 5; i++) {
            const x = 90 + i * 66;
            g.fillRect(x, 170, 40, 160);
            g.beginPath();
            g.moveTo(x, 172);
            g.quadraticCurveTo(x + 4, 140, x + 13, 120);
            g.lineTo(x + 13, 86);
            g.lineTo(x + 27, 86);
            g.lineTo(x + 27, 120);
            g.quadraticCurveTo(x + 36, 140, x + 40, 172);
            g.fill();
          }
          TX(g, F.drank || 'De Volle Krat', 715, 150, 112, '#ffffff', 900, 'center', 560);
          TX(g, 'drankengroothandel', 715, 245, 50, '#f2c14e', 600);
          TX(g, 'De chauffeur drinkt thee', 715, 330, 38, '#ffffff', 500);
        },
      ],
      [
        '#ff7a12',
        () => {
          g.fillStyle = '#ffffff';
          g.beginPath();
          g.moveTo(60, 250);
          g.lineTo(230, 90);
          g.lineTo(215, 185);
          g.lineTo(330, 170);
          g.lineTo(150, 340);
          g.lineTo(168, 238);
          g.fill();
          TX(g, F.pakket || 'Vlotpakket', 690, 160, 122, '#ffffff', 900, 'center', 600);
          TX(g, 'Vandaag besteld, morgen verdwaald', 690, 268, 40, '#3a1602', 600, 'center', 600);
        },
      ],
      [
        '#f6f6f4',
        () => {
          for (let i = 0; i < 4; i++) {
            g.fillStyle = ['#e4002b', '#ffffff', '#003da5', '#e4002b'][i];
            g.fillRect(0, 340 + i * 19, W, 19);
          }
          g.fillStyle = '#e4002b';
          g.beginPath();
          g.arc(190, 180, 120, 0, 7);
          g.fill();
          TX(g, F.teken || 'ZG', 190, 186, 118, '#ffffff', 900);
          TX(g, F.bouw || 'Bouwstoffen Zandman', 660, 140, 74, '#222', 800, 'center', 640);
          TX(g, 'zand, grind en goede raad', 660, 232, 48, '#003da5', 600);
        },
      ],
    ];
  L.forEach(([bg, f], i) => {
    g.save();
    g.translate((i % 2) * W, (i >> 1) * H);
    g.beginPath();
    g.rect(0, 0, W, H);
    g.clip();
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    f();
    g.restore();
  });
  return ctex(c);
}
let film = null;
function busBeeld() {
  const R = (STAD.bussen || [STAD.naam, 'Geen dienst']).slice(0, 10),
    [c, g] = doek(2048, 128 * 16);
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  const [d, k] = doek(168, 21),
    schrijf = (t, i) => {
      k.fillStyle = '#000';
      k.fillRect(0, 0, 168, 21);
      k.fillStyle = '#fff';
      k.font = '700 19px Overpass, Arial, sans-serif';
      k.textBaseline = 'middle';
      const zet = (u, x, mw) => {
          const w = k.measureText(u).width;
          k.save();
          k.translate(x, 12);
          if (w > mw) k.scale(mw / w, 1);
          k.fillText(u, 0, 0);
          k.restore();
        },
        m = /^(\d\S{0,3})\s+(.+)$/.exec(t);
      /* achterop past alleen het begin van de film: daar staat het nummer, de bestemming begint er net buiten */ if (
        m
      ) {
        zet(m[1], 12, 44);
        zet(m[2], 62, 104);
      } else zet(t, 2, 164);
      const D = k.getImageData(0, 0, 168, 21).data;
      const x0 = (i % 2) * 1024,
        y0 = (i >> 1) * 128;
      g.fillStyle = '#000';
      g.fillRect(x0, y0, 1024, 128);
      /* eerst leeg, anders schemeren de randjes van de vorige lijn door */ for (let y = 0; y < 21; y++)
        for (let x = 0; x < 168; x++) {
          const v = D[(y * 168 + x) * 4];
          g.fillStyle = v > 110 ? '#fff' : '#0d0d0d';
          g.beginPath();
          g.arc(x0 + 8 + (x + 0.5) * 6, y0 + 1 + (y + 0.5) * 6, 2.5, 0, 7);
          g.fill();
        }
    };
  for (let i = 0; i < 32; i++) schrijf(R[i % 10], i);
  const tx = ctex(c, false);
  film = { tx, schrijf, L: new Map(), n: 0 };
  return tx;
}
/** tekst op de lijnfilm van een echte lijnbus; geeft het nummer waarmee de bus dat vak kiest. De laatste 22 vakken van de film zijn vrij voor lijnen die nu rijden */
export function busLijn(t) {
  if (!film) return 0.5;
  let i = film.L.get(t);
  if (i === undefined) {
    if (film.L.size < 22) i = 10 + film.L.size;
    else {
      const [k, v] = film.L.entries().next().value;
      film.L.delete(k);
      i = v;
    }
    film.schrijf(t, i);
    film.tx.needsUpdate = true;
  } else film.L.delete(t);
  film.L.set(t, i);
  return ((i + 0.5) / 32 - 0.001) / 0.998;
}
const VAN = [
  ['Lek & Zn.', 'loodgieters', 'Druppelt het? Bel. Stroomt het? Ren.', '#0b4f9e'],
  ['De Kwast', 'schilderwerken', 'Nooit geverfd, altijd geschilderd', '#b3261e'],
  ['Kapitein Klus', 'klusbedrijf', 'Hij komt echt. Dinsdag. Denk ik.', '#e07a10'],
  ['Draadloos & Co', 'glasvezel', 'Snel, ook bij regen', '#6a1b9a'],
  ['De Nok', 'dakdekkers', 'Wij zitten er bovenop', '#2b2b2b'],
  ['Dichtbij', 'thuiszorg', 'Met koffie en aandacht', '#1c8a6a'],
  ['Bezorgd!', 'pakketdienst', 'U was weer niet thuis', '#ee5a00'],
  ['Gras & Zo', 'hoveniers', 'Uw tuin, onze modder', '#3a7d1e'],
];
function vanBeeld() {
  const W = 1024,
    H = 512,
    [c, g] = doek(W * 2, H * 5);
  const net = STAD.firmas?.net;
  VAN.map(q => (net && q[1] === 'glasvezel' ? [net[0], q[1], net[1], q[3]] : q)).forEach(([a, b, d, k], i) => {
    g.save();
    g.translate((i % 2) * W, (i >> 1) * H);
    TX(g, a, 512, 170, 190, k, 900, 'center', 960);
    TX(g, b, 512, 318, 88, '#3a3a3a', 600, 'center', 900);
    g.fillStyle = k;
    g.fillRect(60, 385, 904, 7);
    TX(g, d, 512, 440, 48, k, 600, 'center', 900);
    g.restore();
  });
  const st = (x0, y0, w, h, B) => {
    g.save();
    g.translate(x0, y0);
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    for (let i = -2; i < 12; i++) {
      const x = (i * w) / 9;
      B.forEach((k, j) => {
        g.fillStyle = k;
        g.beginPath();
        const o = x + (j * w) / 24;
        g.moveTo(o, h);
        g.lineTo(o + w / 26, h);
        g.lineTo(o + w / 26 + h * 0.8, 0);
        g.lineTo(o + h * 0.8, 0);
        g.fill();
      });
    }
    g.restore();
  };
  g.save();
  g.translate(0, H * 4);
  st(0, 330, W, 150, ['#0033a0', '#e4002b']);
  TX(g, 'AMBULANCE', 512, 190, 168, '#0033a0', 900, 'center', 940);
  g.restore();
  // politie: bovenste helft het woordmerk met de vlam boven de o voor de zijkant, onderste helft kale letters voor motorkap en achterklep
  g.save();
  g.translate(W, H * 4);
  g.clearRect(0, 0, W, H);
  {
    const k = '#0a2a8c',
      L = [
        ['P', 88],
        ['L', 418],
        ['I', 535],
        ['T', 652],
        ['I', 770],
        ['E', 890],
      ];
    for (const [t, x] of L) TX(g, t, x, 178, 178, k, 800);
    g.strokeStyle = k;
    g.lineWidth = 27;
    g.beginPath();
    g.arc(252, 196, 46, 0, 7);
    g.stroke();
    g.fillStyle = '#c9952b';
    g.beginPath();
    g.moveTo(262, 4);
    g.quadraticCurveTo(316, 66, 292, 118);
    g.quadraticCurveTo(276, 146, 246, 142);
    g.quadraticCurveTo(204, 132, 214, 88);
    g.quadraticCurveTo(224, 98, 234, 96);
    g.quadraticCurveTo(226, 44, 262, 4);
    g.fill();
    [...'POLITIE'].forEach((t, i) => TX(g, t, [96, 250, 400, 512, 624, 736, 868][i], 394, 230, k, 800));
  }
  g.restore();
  return ctex(c);
}
let vb;
export const BEL = {
  ambu: () => ({ L: ambuBeeld() }),
  hgv: () => ({ L: truckBeeld(), ras: [2, 4, 0.5, 0.25] }),
  bus: () => ({ L: busBeeld(), ras: [2, 32, 0.5, 0.0625] }),
  sprinter: () => ({ L: (vb ??= vanBeeld()), ras: [2, 5, 0.5, 0.2], bel: [-2.85, 0.52, 1.7, 1.92] }),
  gran: () => ({ L: (vb ??= vanBeeld()), ras: [2, 5, 0.5, 0.2], bel: [-2.05, 0.34, 1.85, 1.05] }),
  merc: () => ({ L: (vb ??= vanBeeld()), ras: [2, 5, 0.5, 0.2], bel: [-2.05, 0.32, 1.75, 0.94] }),
  tesla: () => ({ L: (vb ??= vanBeeld()), ras: [2, 5, 0.5, 0.2], bel: [-2.08, 0.32, 1.8, 0.96] }),
  etron: () => ({ L: (vb ??= vanBeeld()), ras: [2, 5, 0.5, 0.2], bel: [-2.12, 0.36, 1.85, 1.06] }),
};
