// Een scherm of ronde meter tekenen.
// Tafel, hendel en schermen zijn overgenomen en aangepast uit Ratikka van Emilia (github.com/emiliarepo/ratikka: vehicles/artic/cab.ts, dashboard.ts en vehicles/desk).
import { KMU } from '../kern/taal/taal.js';
import * as T from 'three';

export const WIT = '#f3f8fa',
  GROEN = '#6ae6c1',
  GRIJS = '#abbdc8',
  AMBER = '#ffc05c',
  INKT = '#101a22';
/** maakt een tekenvlak van w bij h met materiaal en hulpjes voor meters */
export function tekenvel(w, h) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d'),
    map = new T.CanvasTexture(cv);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const mat = new T.MeshBasicMaterial({ map, toneMapped: false });
  return {
    c,
    map,
    mat,
    vlak(x, y, b, l, kl) {
      c.fillStyle = kl;
      c.fillRect(x, y, b, l);
    },
    tekst(t, x, y, px, kl = WIT, max = 380, uit = 'left', mono = false) {
      c.font = `bold ${px}px ${mono ? 'Menlo, Consolas, monospace' : 'Overpass, Arial, sans-serif'}`;
      c.fillStyle = kl;
      c.textAlign = uit;
      c.fillText(String(t), x, y, max);
    },
    boog(x, y, r, a, b, dik, kl) {
      c.beginPath();
      c.arc(x, y, r, a, b);
      c.strokeStyle = kl;
      c.lineWidth = dik;
      c.stroke();
    },
  };
}
/** snelheidsmeter met de toegestane snelheid ernaast */
export function meter(v, x, y, kmu, lim, max = 80, r = 126) {
  const { boog, tekst, c } = v,
    s = Math.PI * 0.93,
    w = Math.PI * 1.14,
    h = n => s + w * Math.min(n / max, 1),
    te = lim > 0 && kmu > lim + 3,
    st = max > 90 ? 10 : 5;
  boog(x, y, r, s, s + w, 12, '#526776');
  if (kmu) boog(x, y, r, s, h(kmu), 12, te ? AMBER : GROEN);
  for (let n = 0; n <= max; n += st) boog(x, y, r - 10, h(n) - 0.009, h(n) + 0.009, n % 20 ? 7 : 15, WIT);
  for (let n = 0; n <= max; n += 20)
    tekst(n, x + (r - 30) * Math.cos(h(n)), y + 7 + (r - 30) * Math.sin(h(n)), 20, GRIJS, 32, 'center');
  tekst(kmu, x, y + 8, (101 * r) / 126, te ? AMBER : WIT, 172, 'center', true);
  tekst(KMU(), x, y + 50, (32 * r) / 126, GRIJS, 110, 'center');
  if (lim > 0) {
    const X = x + r + 66,
      Y_ = y - r + 30;
    boog(X, Y_, 39, 0, 7, 9, '#fe6252');
    c.fillStyle = WIT;
    c.fill();
    tekst(Math.round(lim), X, Y_ + 16, 43, INKT, 65, 'center');
  }
}
