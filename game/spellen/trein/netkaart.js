// Het kaartje van het spoor op het startscherm: het hele net van Nederland, waar je zonder overstap heen kunt en de route die je koos. Tik op een station om erheen te gaan.
import { bestemmingen } from './reizen.js';

let punten = [];
const X = [10000, 281000],
  Y = [305000, 622000];
/** tekent in het beeldvak van het startscherm; w: { van, naar }, weg: de gekozen route */
export function tekenNet(kaart, w, weg) {
  const vak = document.querySelector('#startkeuze .sk-beeld');
  if (!vak || !kaart) return;
  let c = vak.querySelector('.trein-net');
  if (!c) {
    c = document.createElement('canvas');
    c.className = 'trein-net';
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', 'Spoorkaart van Nederland. De bestemmingen staan ook als knoppen hiernaast.');
    c.addEventListener('click', e => tik(e, c));
    vak.append(c);
  }
  vak.hidden = false;
  vak.style.position = 'relative';
  const r = Math.min(2, devicePixelRatio || 1),
    W = vak.clientWidth || 640,
    H = vak.clientHeight || 400;
  c.width = W * r;
  c.height = H * r;
  c.style.cssText = 'position:absolute;inset:0;display:block;width:100%;height:100%;cursor:pointer';
  const g = c.getContext('2d');
  g.scale(r, r);
  g.fillStyle = '#10222b';
  g.fillRect(0, 0, W, H);
  // ---- inzoomen op de route, met ruimte eromheen; zonder route het hele land
  let [x0, x1] = X,
    [y0, y1] = Y;
  if (weg) {
    const S = weg.via.map(i => kaart.stations[i]),
      m = 9000 + weg.m * 0.12;
    x0 = Math.min(...S.map(s => s.x)) - m;
    x1 = Math.max(...S.map(s => s.x)) + m;
    y0 = Math.min(...S.map(s => s.y)) - m;
    y1 = Math.max(...S.map(s => s.y)) + m;
  }
  const k = Math.min((W - 24) / (x1 - x0), (H - 24) / (y1 - y0)),
    mx = (x0 + x1) / 2,
    my = (y0 + y1) / 2,
    P = (x, y) => [W / 2 + (x - mx) * k, H / 2 - (y - my) * k];
  const lijn = (n, om, kl, b) => {
    const p = kaart.lijn(n, om);
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](...P(p[i], p[i + 1]));
    g.strokeStyle = kl;
    g.lineWidth = b;
    g.stroke();
  };
  g.lineJoin = g.lineCap = 'round';
  for (let i = 0; i < kaart.lijnen.length; i++) lijn(i, false, '#4a6673', 1.6);
  if (weg) for (const e of weg.stukken) lijn(e.k, e.om, '#ffd13b', 5);
  // ---- stations
  punten = [];
  const kan = new Set(bestemmingen(w.van).map(b => b.i)),
    vol = [],
    naam = (s, kl, vet) => {
      const [x, y] = P(s.x, s.y);
      g.font = `${vet ? 800 : 600} ${vet ? 17 : 13}px Overpass,Arial,sans-serif`;
      const b = g.measureText(s.n).width;
      for (const [dx, dy, uit] of [
        [9, 5, 'left'],
        [-9, 5, 'right'],
        [0, -11, 'center'],
        [0, 21, 'center'],
      ]) {
        // prettier-ignore
        const l = uit === 'left' ? x + dx : uit === 'right' ? x + dx - b : x - b / 2,
          v = [l - 2, y + dy - 14, l + b + 2, y + dy + 4];
        if (v[0] < 4 || v[2] > W - 4 || v[1] < 2 || v[3] > H - 4) continue;
        if (vol.some(q => q[0] < v[2] && q[2] > v[0] && q[1] < v[3] && q[3] > v[1])) continue;
        vol.push(v);
        g.textAlign = uit;
        g.lineWidth = 4;
        g.strokeStyle = '#10222b';
        g.strokeText(s.n, x + dx, y + dy);
        g.fillStyle = kl;
        g.fillText(s.n, x + dx, y + dy);
        return;
      }
    },
    stip = (s, d, kl) => {
      const [x, y] = P(s.x, s.y);
      g.beginPath();
      g.arc(x, y, d, 0, 7);
      g.fillStyle = kl;
      g.fill();
    };
  const zicht = kaart.stations.filter(s => s.x > x0 && s.x < x1 && s.y > y0 && s.y < y1);
  for (const s of zicht) {
    const mag = kan.has(s.i);
    stip(s, mag ? 4.5 : 2.2, mag ? '#f3f8fa' : '#6d8794');
    if (mag) punten.push([...P(s.x, s.y), s.i]);
  }
  const A = kaart.stations[w.van],
    B = kaart.stations[w.naar];
  if (A) {
    stip(A, 9, '#fff');
    stip(A, 5.5, '#0b3f9e');
  }
  if (B) {
    stip(B, 9, '#fff');
    stip(B, 5.5, '#c8321f');
  }
  if (A) naam(A, '#fff', true);
  if (B) naam(B, '#fff', true);
  for (const s of zicht
    .filter(q => kan.has(q.i) && q !== B)
    .sort((a, b) => b.t - a.t)
    .slice(0, 26))
    naam(s, '#c3d3db');
}
function tik(e, c) {
  const r = c.getBoundingClientRect(),
    x = e.clientX - r.left,
    y = e.clientY - r.top;
  let b = null,
    d = 34;
  for (const [px, py, i] of punten) {
    const q = Math.hypot(px - x, py - y);
    if (q < d) {
      d = q;
      b = i;
    }
  }
  if (b != null) document.querySelector(`#startkeuze [data-k=naar] [data-w="${b}"]`)?.click();
}
