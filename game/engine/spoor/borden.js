// Naamborden en snelheidsborden langs de lijn: alle teksten van één rit staan samen op één plaat, zodat ze één materiaal delen.
import * as T from 'three';
import { patch } from '../kern/core.js';

const W = 1024,
  H = 1280,
  NW = 512,
  NH = 104,
  KOL = 2,
  RIJ = 8 /* daaronder een rij spoornummers met de klok, en het vertrekbord */,
  SN = 80;
export class Borden {
  constructor() {
    this.cv = document.createElement('canvas');
    this.cv.width = W;
    this.cv.height = H;
    this.c = this.cv.getContext('2d');
    this.map = new T.CanvasTexture(this.cv);
    this.map.colorSpace = T.SRGBColorSpace;
    this.map.anisotropy = 4;
    this.mat = patch(
      new T.MeshStandardMaterial({ map: this.map, roughness: 0.55, emissiveMap: this.map, emissive: 0x2a2a2a }),
      { key: 'spoorbord' }
    );
    this.vak = new Map();
  }
  /** de teksten van deze rit; met meer dan zestien stations krijgt een later station het vak van een eerder */
  teken(namen, snel, rit) {
    const { c } = this;
    c.clearRect(0, 0, W, H);
    this.vak.clear();
    namen.slice(0, KOL * RIJ).forEach((n, i) => {
      const x = (i % KOL) * NW,
        y = Math.floor(i / KOL) * NH;
      c.fillStyle = '#12346b';
      c.fillRect(x, y, NW, NH);
      c.strokeStyle = '#ffffff';
      c.lineWidth = 5;
      c.strokeRect(x + 7, y + 7, NW - 14, NH - 14);
      c.fillStyle = '#ffffff';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      let px = 58;
      do c.font = `bold ${px}px Overpass, Arial, sans-serif`;
      while (c.measureText(n).width > NW - 50 && (px -= 3) > 20);
      c.fillText(n, x + NW / 2, y + NH / 2 + 3);
      this.vak.set('naam' + n, [x + 1, y + 1, NW - 2, NH - 2]);
    });
    for (let i = 0; i < 11; i++) {
      const x = i * (SN + 4),
        y = RIJ * NH + 8;
      c.fillStyle = '#12346b';
      c.fillRect(x, y, SN, SN);
      c.fillStyle = '#ffffff';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `bold ${i > 8 ? 48 : 58}px Overpass, Arial, sans-serif`;
      c.fillText(i + 1, x + SN / 2, y + SN / 2 + 4);
      this.vak.set('spoor' + (i + 1), [x + 1, y + 1, SN - 2, SN - 2]);
    }
    this.vak.set('klok', [11 * (SN + 4) + 1, RIJ * NH + 9, SN - 2, SN - 2]);
    // ---- het vertrekbord: waar deze trein heen gaat en waar hij stopt
    const y = RIJ * NH + SN + 24;
    c.fillStyle = '#0b1a33';
    c.fillRect(0, y, 1024, 254);
    c.fillStyle = '#ffffff';
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.font = 'bold 96px Overpass, Arial, sans-serif';
    c.fillText(rit?.eind || '', 36, y + 112, 950);
    c.fillStyle = '#c9d6ea';
    c.font = 'bold 52px Overpass, Arial, sans-serif';
    c.fillText(rit?.soort || '', 36, y + 194, 330);
    c.fillText(rit?.via ? 'via ' + rit.via : '', 380, y + 194, 610);
    this.vak.set('trein', [1, y + 1, 1022, 252]);
    this.klok(this.min ?? 610);
    [...new Set(snel)].slice(0, 12).forEach((v, i) => {
      const x = i * (SN + 4),
        y = H - SN;
      c.fillStyle = '#f4f1e6';
      c.fillRect(x, y, SN, SN);
      c.strokeStyle = '#15181a';
      c.lineWidth = 5;
      c.strokeRect(x + 5, y + 5, SN - 10, SN - 10);
      c.fillStyle = '#15181a';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `bold ${String(v).length > 1 ? 46 : 54}px Overpass, Arial, sans-serif`;
      c.fillText(v, x + SN / 2, y + SN / 2 + 3);
      this.vak.set('snel' + v, [x + 1, y + 1, SN - 2, SN - 2]);
    });
    this.map.needsUpdate = true;
  }
  /** zet de stationsklokken op deze minuut van de dag */
  klok(min) {
    min = Math.floor(min);
    const { c } = this,
      x = 11 * (SN + 4) + SN / 2,
      y = RIJ * NH + 8 + SN / 2,
      wijzer = (a, l, b) => {
        c.lineWidth = b;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + Math.sin(a) * l, y - Math.cos(a) * l);
        c.stroke();
      };
    this.min = min;
    c.fillStyle = '#efeee8';
    c.fillRect(x - SN / 2, y - SN / 2, SN, SN);
    c.strokeStyle = '#15181a';
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      c.lineWidth = i % 3 ? 2 : 4;
      c.beginPath();
      c.moveTo(x + Math.sin(a) * 30, y - Math.cos(a) * 30);
      c.lineTo(x + Math.sin(a) * 36, y - Math.cos(a) * 36);
      c.stroke();
    }
    wijzer((min / 720) * Math.PI * 2, 19, 6);
    wijzer((min / 60) * Math.PI * 2, 30, 4);
    this.map.needsUpdate = true;
  }
  /** één vorm voor de borden van een stuk spoor; b.h is de kant waar je heen kijkt als je het bord leest */
  vorm(L) {
    const n = L.length,
      P = new Float32Array(n * 12),
      N = new Float32Array(n * 12),
      Q = new Float32Array(n * 8),
      I = new Uint16Array(n * 6);
    L.forEach((b, i) => {
      const v = this.vak.get(b.soort + b.tekst) || [0, 0, 1, 1],
        rx = (Math.sin(b.h) * b.b) / 2,
        rz = (Math.cos(b.h) * b.b) / 2,
        [x, y, z] = b.p,
        u0 = v[0] / W,
        u1 = (v[0] + v[2]) / W,
        w1 = 1 - v[1] / H,
        w0 = 1 - (v[1] + v[3]) / H;
      P.set([x - rx, y - b.hg / 2, z - rz, x + rx, y - b.hg / 2, z + rz, x + rx, y + b.hg / 2, z + rz, x - rx, y + b.hg / 2, z - rz], i * 12); // prettier-ignore
      for (let k = 0; k < 4; k++) N.set([-Math.cos(b.h), 0, Math.sin(b.h)], i * 12 + k * 3);
      Q.set([u0, w0, u1, w0, u1, w1, u0, w1], i * 8);
      I.set([0, 1, 2, 0, 2, 3].map(k => k + i * 4), i * 6); // prettier-ignore
    });
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(P, 3));
    g.setAttribute('normal', new T.BufferAttribute(N, 3));
    g.setAttribute('uv', new T.BufferAttribute(Q, 2));
    g.setIndex(new T.BufferAttribute(I, 1));
    g.computeBoundingSphere();
    return g;
  }
}
