// De kleurstelling van de ambulance: één plaat met beide zijkanten, de achterkant, de neus en het dak, op ware grootte getekend.
// wagenlak.js legt hem op de lak naar de plek op de wagen (vlak); wat doorzichtig blijft is de gele lak zelf.
// Geen invoer: three (T) en de stand van het spel (G) krijgt beeld() mee.

const BLAUW = '#0a2a8c',
  ROOD = '#d81e12',
  LETTER = 'Overpass, Arial, sans-serif',
  /** roepnummer; Nederland heeft 25 ambulanceregio's, dus 26 bestaat niet */ NUMMER = '26-104';

/** elk vlak: [x, y, breed, hoog] op de plaat (2048 x 2048) en in meters [u0, v0, breed, hoog], met v naar beneden */
const VLAK = {
  rechts: [0, 0, 2048, 744, -3.55, -2.85, 7, 2.55],
  links: [0, 752, 2048, 744, -3.45, -2.85, 7, 2.55],
  achter: [0, 1504, 600, 544, -1.025, -2.85, 2.05, 2.5],
  kap: [612, 1504, 600, 352, -1.025, 2.35, 2.05, 1.1],
  hoofd: [612, 1864, 600, 184, -1.025, -2.75, 2.05, 0.7],
  dak: [1224, 1504, 480, 544, -0.82, -0.8, 1.64, 3.7],
};
const f = n => (Number.isInteger(n) ? n + '.' : n.toFixed(5));
/** shaderstukje: legt punt p (meters) om naar een plek op de plaat; buiten het vlak blijft het leeg */
const plek = (n, p) => {
  const [x, y, b, h, u, v, w, q] = VLAK[n].map((k, i) => (i < 4 ? k / 2048 : k));
  return `{ vec2 w=(${p}-vec2(${f(u)},${f(v)}))/vec2(${f(w)},${f(q)}); if(w.x>.004&&w.x<.996&&w.y>.004&&w.y<.996)q=vec2(${f(x)},${f(y)})+w*vec2(${f(b)},${f(h)}); }`;
};
/** GLSL: zet q op de plek op de plaat voor dit punt van de lak (zc = afstand tot het midden, vNo = richting van het vlak) */
const vlakken = `if(abs(vNo.z)>.55){ if(zc>0.)${plek('rechts', 'vec2(vO.x,-vO.y)')} else ${plek('links', 'vec2(-vO.x,-vO.y)')} }
  else if(vNo.x<-.45)${plek('achter', 'vec2(zc,-vO.y)')}
  else if(vO.x>2.3&&vO.y<1.6)${plek('kap', 'vec2(-zc,vO.x)')}
  else if(vO.x>1.15&&vNo.x>.12&&vO.y>2.)${plek('hoofd', 'vec2(-zc,-vO.y)')}
  else if(vNo.y>.8&&vO.y>2.6)${plek('dak', 'vec2(zc,-vO.x)')}`;

const tekst = (g, t, x, y, h, k = BLAUW, breed = 0) => {
  g.save();
  g.translate(x, y);
  g.scale(0.01, 0.01);
  g.font = `900 ${h * 138}px ${LETTER}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = k;
  if (breed) g.scale((breed * 100) / g.measureText(t).width, 1);
  g.fillText(t, 0, h * 8);
  g.restore();
};
/** schuine banen, om en om blauw en rood, die `helt` meter naar opzij lopen tussen y0 en y1 */
const banen = (g, x0, x1, y0, y1, helt, b = 0.19, tussen = 0.12) => {
  const n = Math.ceil((x1 - x0) / (b + tussen)) + 4;
  for (let i = -3; i < n; i++) {
    const x = x0 + i * (b + tussen);
    g.fillStyle = i & 1 ? ROOD : BLAUW;
    g.beginPath();
    g.moveTo(x, y1);
    g.lineTo(x + b, y1);
    g.lineTo(x + b + helt, y0);
    g.lineTo(x + helt, y0);
    g.fill();
  }
};
/** zespuntige ster met een staf en een slang, zelf getekend */
const ster = (g, x, y, r) => {
  g.save();
  g.translate(x, y);
  for (const [k, m] of [
    ['#ffffff', 1.13],
    [BLAUW, 1],
  ]) {
    g.fillStyle = k;
    for (let i = 0; i < 3; i++) {
      g.save();
      g.rotate((i * Math.PI) / 3);
      const b = r * 0.36 + (m - 1) * r,
        h = r * 2 * m;
      g.fillRect(-b / 2, -h / 2, b, h);
      g.restore();
    }
  }
  g.strokeStyle = '#ffffff';
  g.lineCap = 'round';
  g.lineWidth = r * 0.085;
  g.beginPath();
  g.moveTo(0, -r * 0.74);
  g.lineTo(0, r * 0.76);
  g.stroke();
  g.lineWidth = r * 0.075;
  g.beginPath();
  for (let i = 0; i <= 40; i++) {
    const t = i / 40,
      sx = Math.sin(t * Math.PI * 3.2 + 0.4) * r * (0.1 + 0.13 * (1 - t));
    g[i ? 'lineTo' : 'moveTo'](sx, r * (-0.55 + 1.12 * t));
  }
  g.stroke();
  g.restore();
};
const zijkant = (g, k) => {
  // k = 1: rechterkant (de neus wijst naar rechts), k = -1: linkerkant (naar links)
  g.save();
  g.beginPath();
  g.rect(k > 0 ? -3.5 : -3.02, -1.22, 6.52, 0.56);
  g.clip();
  banen(g, -3.6, 3.7, -1.22, -0.66, 0.42 * k);
  g.restore();
  g.fillStyle = BLAUW;
  g.fillRect(k > 0 ? -3.5 : -3.02, -1.262, 6.52, 0.02);
  tekst(g, 'AMBULANCE', -1.25 * k, -2.36, 0.24, BLAUW, 2.3);
  ster(g, -2.72 * k, -1.72, 0.25);
  tekst(g, '112', -1.95 * k, -1.72, 0.3, ROOD, 0.62);
};
const nummerplaat = (g, x, y, h, b) => {
  // het nummer op een geel vlak, zodat het tussen de banen leesbaar blijft
  g.fillStyle = '#f2df1e';
  g.fillRect(x - b / 2 - 0.05, y - h * 0.72, b + 0.1, h * 1.44);
  tekst(g, NUMMER, x, y, h, BLAUW, b);
};

/** maakt de plaat (op stand laag de helft kleiner) */
function beeld({ T, G }) {
  const S = G.q?.simpel || G.qn === 'laag' ? 1024 : 2048,
    c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d'),
    vlak = (n, teken) => {
      const [x, y, b, h, u, v, w, q] = VLAK[n],
        s = S / 2048;
      g.save();
      g.beginPath();
      g.rect(x * s, y * s, b * s, h * s);
      g.clip();
      g.setTransform((b / w) * s, 0, 0, (h / q) * s, (x - (u * b) / w) * s, (y - (v * h) / q) * s);
      teken();
      g.restore();
    };
  vlak('rechts', () => {
    zijkant(g, 1);
    nummerplaat(g, 1.45, -0.94, 0.15, 0.52);
  });
  vlak('links', () => {
    zijkant(g, -1);
    nummerplaat(g, -1.45, -0.94, 0.15, 0.52);
  });
  vlak('achter', () => {
    for (const k of [-1, 1]) {
      g.save();
      g.beginPath();
      g.rect(k > 0 ? 0 : -1, -1.24, 1, 0.78);
      g.clip();
      banen(g, -1.8, 1.8, -1.24, -0.46, -0.6 * k, 0.17, 0.09);
      g.restore();
    }
    tekst(g, 'AMBULANCE', 0, -2.36, 0.2, BLAUW, 1.24);
  });
  vlak('kap', () => {
    for (const k of [-1, 1]) {
      g.save();
      g.beginPath();
      g.moveTo(k * 1.02, 2.3);
      g.lineTo(k * 0.74, 2.3);
      g.lineTo(k * 0.56, 3.45);
      g.lineTo(k * 1.02, 3.45);
      g.clip();
      banen(g, -1.6, 1.6, 2.3, 3.45, 0.9 * k, 0.17, 0.1);
      g.restore();
    }
    // spiegelschrift: in de achteruitkijkspiegel van je voorganger staat het goed
    g.save();
    g.scale(-1, 1);
    tekst(g, 'AMBULANCE', 0, 2.92, 0.24, BLAUW, 1.08);
    g.restore();
  });
  vlak('hoofd', () => tekst(g, 'AMBULANCE', 0, -2.4, 0.19, BLAUW, 1.1));
  vlak('dak', () => {
    tekst(g, NUMMER, 0, 1.75, 0.46, BLAUW, 1.2);
    ster(g, 0, 2.45, 0.26);
  });
  const t = new T.CanvasTexture(c);
  t.flipY = false;
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = G.aniso || 8;
  return t;
}

export const ambulance = { vlak: vlakken, beeld };
