// De strepen en woorden op politiewagens en ambulances, uit de gegevens van het land (docs/LANDEN.md). Een land geeft kleuren en een woord, of tekent
// zelf: politie.vlak (GLSL) met politie.woord, en ambulance.teken.
import * as T from 'three';
import { G, eenmalig } from '../kern/core.js';
import { LAND } from '../kern/land.js';
import { kleurGlsl as kl } from './kenteken.js';

const P = LAND.politie,
  A = LAND.ambulance;

// ---- politie. vO is de plek op de wagen in meters, vNo de richting van het vlak, uL de maat, bus is 1 voor een busje, zc de afstand tot het midden,
// re 1 aan de rechterkant. Zet pc (kleur), pk (1 = beplakt) en q (plek in het woordmerk, 0 tot 1).
const y = (auto, bus) => `mix(${auto.toFixed(3)},${bus.toFixed(3)},bus)`;
/** onder: kleur onder de lijn; deur: kleur van de deuren; baan: kleur van een band; blok: twee kleuren als dambord */
const strepen = p => `pk=1.; pc=${kl(p.lak || '#f4f5f6')};
  if(abs(vNo.z)>.42&&vO.y<${y(1.02, 1.42)}){
    ${p.onder ? `pc=mix(pc,${kl(p.onder)},step(vO.y,${y(0.62, 0.86)}));` : ''}
    ${p.deur ? `pc=mix(pc,${kl(p.deur)},step(${y(-1.18, -0.2)},vO.x)*step(vO.x,${y(0.86, 1.5)}));` : ''}
    ${p.baan ? `pc=mix(pc,${kl(p.baan)},step(${y(0.44, 0.62)},vO.y)*step(vO.y,${y(0.6, 0.8)}));` : ''}
    ${p.blok ? `{ float h=(vO.y-${y(0.4, 0.56)})/${y(0.24, 0.32)}; if(h>0.&&h<2.)pc=mix(${kl(p.blok[0])},${kl(p.blok[1])},mod(floor(h)+floor(vO.x/.52),2.)); }` : ''}
    vec4 B=mix(vec4(-1.17,.64,-.17,.92),vec4(-1.75,.88,.18,1.38),bus); q=(vO.xy-B.xy)/(B.zw-B.xy); if(re<.5)q.x=1.-q.x; q.y=(1.-q.y)*.5; if(q.y>.5)q.x=-1.;
  }${p.onder ? ` else if(vO.y<${y(0.62, 0.86)})pc=${kl(p.onder)};` : ''}`;
export const POLITIE = P.vlak || strepen(P);
/** het woordmerk op een vlak van 1024 bij 512: boven voor de zijkant, onder voor motorkap en achterklep */
export function politieWoord(g, TX) {
  if (P.teken) return P.teken(g, TX);
  if (P.woordVlak) {
    g.fillStyle = P.woordVlak;
    g.fillRect(0, 0, 1024, 256);
  }
  for (const [y, h] of [[178, 178], [394, 230]]) TX(g, P.woord, 512, y, h, P.letter || '#0a2a8c', 800, 'center', 900); // prettier-ignore
}

// ---- ambulance: één plaat met beide zijkanten, de achterkant, de neus en het dak, op ware grootte getekend. wagenlak.js legt hem op de lak naar de
// plek op de wagen (AMBULANCE); wat doorzichtig blijft is de lak zelf.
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
export const AMBULANCE = `if(abs(vNo.z)>.55){ if(zc>0.)${plek('rechts', 'vec2(vO.x,-vO.y)')} else ${plek('links', 'vec2(-vO.x,-vO.y)')} }
  else if(vNo.x<-.45)${plek('achter', 'vec2(zc,-vO.y)')}
  else if(vO.x>2.3&&vO.y<1.6)${plek('kap', 'vec2(-zc,vO.x)')}
  else if(vO.x>1.15&&vNo.x>.12&&vO.y>2.)${plek('hoofd', 'vec2(-zc,-vO.y)')}
  else if(vNo.y>.8&&vO.y>2.6)${plek('dak', 'vec2(zc,-vO.x)')}`;

const tekst = (g, t, x, y, h, k = '#0a2a8c', breed = 0) => {
  g.save();
  g.translate(x, y);
  g.scale(0.01, 0.01);
  g.font = `900 ${h * 138}px Overpass, Arial, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = k;
  if (breed) g.scale((breed * 100) / g.measureText(t).width, 1);
  g.fillText(t, 0, h * 8);
  g.restore();
};
/** schuine banen, om en om in twee kleuren, die `helt` meter naar opzij lopen tussen y0 en y1 */
const banen = (g, kl, x0, x1, y0, y1, helt, b = 0.19, tussen = 0.12) => {
  const n = Math.ceil((x1 - x0) / (b + tussen)) + 4;
  for (let i = -3; i < n; i++) {
    const x = x0 + i * (b + tussen);
    g.fillStyle = kl[i & 1];
    g.beginPath();
    g.moveTo(x, y1);
    g.lineTo(x + b, y1);
    g.lineTo(x + b + helt, y0);
    g.lineTo(x + helt, y0);
    g.fill();
  }
};
/** de gewone kleurstelling: een band of een dambord over de zijkant, het woord erboven, en het woord op de achterkant, de neus en het dak */
function gewoon({ g, vlak, tekst, banen }) {
  const k = A.letter || '#c8102e',
    kant = z => {
      if (A.blok)
        for (let i = 0; i < 14; i++)
          for (const r of [0, 1]) {
            g.fillStyle = A.blok[(i + r) & 1];
            g.fillRect(-3.6 + i * 0.52, -1.42 + r * 0.38, 0.53, 0.385);
          }
      if (A.band) {
        g.fillStyle = A.band;
        g.fillRect(-3.6, -1.22, 7.2, 0.3);
      }
      tekst(A.woord, -1.25 * z, -2.36, 0.24, k, Math.min(2.3, A.woord.length * 0.27));
      if (A.nummer) tekst(A.nummer, -1.95 * z, -1.72, 0.3, k, A.nummer.length * 0.2);
    };
  vlak('rechts', () => kant(1));
  vlak('links', () => kant(-1));
  vlak('achter', () => {
    if (A.blok) banen(A.blok, -1.8, 1.8, -1.24, -0.46, 0.6, 0.17, 0);
    else if (A.band) {
      g.fillStyle = A.band;
      g.fillRect(-1, -1.22, 2, 0.3);
    }
    tekst(A.woord, 0, -2.36, 0.2, k, Math.min(1.24, A.woord.length * 0.2));
  });
  vlak('kap', () => {
    // spiegelschrift: in de achteruitkijkspiegel van je voorganger staat het goed
    g.scale(-1, 1);
    tekst(A.woord, 0, 2.92, 0.24, k, Math.min(1.08, A.woord.length * 0.24));
  });
  vlak('hoofd', () => tekst(A.woord, 0, -2.4, 0.19, k, Math.min(1.1, A.woord.length * 0.2)));
}
/** maakt de plaat (op stand laag de helft kleiner) */
export function ambulanceBeeld() {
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
  (A.teken || gewoon)({ g, vlak, tekst: (...a) => tekst(g, ...a), banen: (...a) => banen(g, ...a) });
  const t = eenmalig(new T.CanvasTexture(c));
  t.flipY = false;
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = G.aniso || 8;
  return t;
}
