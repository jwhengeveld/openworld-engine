// Glazen lift tussen lagen, overal neer te zetten: elke laag heeft een hoogte, een naam en een of twee kanten waar je
// uitstapt. Gaat hij aan twee kanten open, dan stap je uit aan de kant waar je naartoe kijkt.
import * as T from 'three';
import { patch, addSeg, clamp, lerp } from '../kern/core.js';
import { GB, propMat } from '../bouw/geo.js';
import { sfx } from '../geluid/audio.js';
import { ui } from '../kern/melding.js';
import { signMesh, bordTex } from '../bouw/bordtekst.js';

const glasliften = [];
let kooiMat, glas; const R = 1.28;
/** glazen lift tussen lagen, met deuren, instappen en de rit */
export class Glaslift {
  /** p: { x, z, rot, titel, sub, huis, lagen: [{ y, naam, kort, kanten, namen }] }; kant 1 = +z voor het draaien, -1 = de andere kant; huis = kleur van een dicht lifthuisje op de bovenste laag */
  constructor(sc, p) {
    Object.assign(this, p, { floor: 0, h: p.lagen[0].y, fase: null, t: 0, open: p.lagen.map(() => 0), txt: '', van: 0, naar: 1 }); this.co = Math.cos(p.rot || 0); this.si = Math.sin(p.rot || 0); this.deuren = p.lagen.map(() => []); this.uit = 1; const heeft = (l, k) => l.kanten.includes(k); glasliften.push(this);
    kooiMat ||= patch(new T.MeshStandardMaterial({ vertexColors: true }), { key: 'garage', snow: '0.', envK: '.06', vHead: 'attribute vec3 aRM; varying vec3 vRM;', vBegin: 'vRM=aRM;', fHead: 'varying vec3 vRM;', fRough: 'roughnessFactor=vRM.x;', fEmis: 'metalnessFactor=vRM.y; totalEmissiveRadiance+=vColor.rgb*(vRM.z>.5?vRM.z:0.)+diffuseColor.rgb*.34;' });
    glas ||= new T.MeshStandardMaterial({ color: 0xaedbf0, transparent: true, opacity: .26, roughness: .05, metalness: .1, depthWrite: false, side: T.DoubleSide });
    const g = this.g = new T.Group(), y0 = p.lagen[0].y, y1 = p.lagen.at(-1).y + 3.15, H = y1 - y0; g.position.set(p.x, 0, p.z); g.rotation.y = p.rot || 0;
    const b = new GB().mat(.35, .75).col([.14, .16, .20]); for (const sx of [-R, R]) for (const sz of [-R, R]) b.at(sx, (y0 + y1) / 2, sz).box(.14, H, .14);
    for (const hy of [...p.lagen.map(l => l.y + .05), y1]) { for (const sz of [-R, R]) b.at(0, hy, sz).box(R * 2 + .14, .12, .14); for (const sx of [-R, R]) b.at(sx, hy, 0).box(.14, .12, R * 2 + .14); }
    b.col(p.huis || [.06, .28, .66]).mat(.38, .2).at(0, y1 + (p.huis ? .1 : .38), 0).box(R * 2 + .32, p.huis ? .2 : .72, R * 2 + .32);
    if (p.huis) { const v = p.lagen.at(-1).y, w = R + .09; for (const sx of [-w, w]) { b.at(sx, v + .5, 0).box(.06, 1, R * 2 + .2); b.at(sx, v + 2.85, 0).box(.06, .7, R * 2 + .2); for (const sz of [-1, 1]) b.at(sx, v + 1.7, sz * (R - .2)).box(.06, 1.7, .56); } for (const k of [1, -1]) { if (heeft(p.lagen.at(-1), k)) { b.at(0, v + 2.9, k * w).box(R * 2 + .2, .6, .06); for (const sx of [-1, 1]) b.at(sx * 1.02, v + 1.3, k * w).box(.62, 2.6, .06); } else { b.at(0, v + 1.6, k * w).box(R * 2 + .2, 3.2, .06); } } } const schacht = new T.Mesh(b.build(), propMat()); schacht.castShadow = schacht.receiveShadow = true; g.add(schacht);
    const ruit = (x, z, ry, a, c) => { if (c - a < .1) return; const m = new T.Mesh(new T.PlaneGeometry(R * 2, c - a), glas); m.position.set(x, (a + c) / 2, z); m.rotation.y = ry; g.add(m); }; ruit(-R, 0, Math.PI / 2, y0, y1); ruit(R, 0, Math.PI / 2, y0, y1);
    for (const k of [1, -1]) { let a = y0; for (const l of p.lagen) if (heeft(l, k)) { ruit(0, R * k, 0, a, l.y); a = l.y + 2.3; } ruit(0, R * k, 0, a, y1); }
    const muur = (ax, az, bx, bz, a, c) => { const A = this.wereld(ax, az), B = this.wereld(bx, bz); addSeg([A[0], A[1], B[0], B[1], a, c], 'glaslift'); }; muur(-R, -R, -R, R, y0 - .2, y1); muur(R, -R, R, R, y0 - .2, y1); muur(-R, -R, R, -R, y0 - .2, y1); muur(-R, R, R, R, y0 - .2, y1);
    if (!p.huis) { const bord = signMesh(bordTex('#0b3f9e', '#ffffff', [[p.titel, 44, 900, 48], [p.sub, 26, 700, 102, '#ffd24a']], 512, 136), 2.75, .64, .65); bord.position.set(0, y1 + .38, R + .17); g.add(bord); const b2 = bord.clone(); b2.position.z = -(R + .17); b2.rotation.y = Math.PI; g.add(b2); }
    this.cv = document.createElement('canvas'); this.cv.width = 128; this.cv.height = 56; this.tex = new T.CanvasTexture(this.cv); this.tex.colorSpace = T.SRGBColorSpace; const im = new T.MeshBasicMaterial({ map: this.tex });
    const c = new GB().mat(.35, .65).col([.56, .58, .60]).at(0, .05, 0).box(2.26, .10, 2.26); c.at(0, 2.24, 0).box(2.26, .10, 2.26); c.col([1, .95, .84]).mat(.25, 0, 2.8).at(0, 2.18, 0).box(1.5, .03, 1.5); c.col([.35, .38, .42]).mat(.3, .8).at(-1.08, 1.15, 0).box(.08, 2.2, 2.22).at(1.08, 1.15, 0).box(.08, 2.2, 2.22); if (!p.lagen.some(l => heeft(l, -1))) c.at(0, 1.15, -1.08).box(2.22, 2.2, .08);
    this.kooi = new T.Group(); this.kooi.position.y = y0; this.kooi.add(new T.Mesh(c.build(), kooiMat)); g.add(this.kooi);
    const dg = new GB().mat(.28, .85).col([.62, .64, .66]).at(0, 1.1, 0).box(.62, 2.2, .05).build(); p.lagen.forEach((l, i) => l.kanten.forEach(kant => { const z = kant * (R + .02), w = new T.Mesh(new T.PlaneGeometry(.42, .18), im); w.position.set(0, l.y + 2.38, kant * (R + .14)); w.rotation.y = kant < 0 ? Math.PI : 0; g.add(w); for (const s of [-1, 1]) { const m = new T.Mesh(dg, propMat()); m.position.set(s * .32, l.y, z); g.add(m); this.deuren[i].push({ m, s }); } }));
    sc.add(g); this.wijzer();
  }
  wereld(x, z) { return [this.x + x * this.co + z * this.si, this.z - x * this.si + z * this.co]; }
  wijzer() { const t = this.lagen[this.floor].kort + (this.fase === 'rijdt' ? this.naar > this.van ? ' ▲' : ' ▼' : ''); if (t === this.txt) return; this.txt = t; const c = this.cv.getContext('2d'); c.fillStyle = '#080b10'; c.fillRect(0, 0, 128, 56); c.fillStyle = '#ff922b'; c.font = '700 40px Overpass, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 64, 30); this.tex.needsUpdate = true; }
  /** wat kan de speler hier? */
  bij(pl) { for (let i = 0; i < this.lagen.length; i++) { const l = this.lagen[i]; if (Math.abs(pl.y - l.y) > 1.2) continue; for (const k of l.kanten) { const [x, z] = this.wereld(0, k * 2.15); if (Math.hypot(pl.x - x, pl.z - z) < 1.7) { const n = i ? i - 1 : i + 1; return { t: 'ding', o: { go: () => this.start(pl, i, n, k) }, txt: `Lift naar ${this.lagen[n].naam}` }; } } } return null; }
  /** aan welke kant stap je uit? die waar je naartoe kijkt, als er twee zijn */
  kant(pl) { const K = this.lagen[this.naar].kanten; return K.length < 2 ? K[0] : -Math.sin(pl.yaw) * this.si - Math.cos(pl.yaw) * this.co > 0 ? 1 : -1; }
  melding(pl) { const l = this.lagen[this.naar]; return l.kanten.length < 2 ? this.fase === 'uit' ? 'Uitstappen' : 'De lift rijdt' : `Uitstappen: ${l.namen[this.fase === 'uit' ? this.uit : this.kant(pl)]}. Draai je om voor de andere deur`; }
  start(pl, van, naar, kant) { Object.assign(this, { van, naar, uit: kant, floor: van, h: this.lagen[van].y, fase: 'in', t: 0 }); pl.lift = 'g'; this.wijzer(); sfx.liftdeur?.(); }
  stap(dt, pl) {
    this.t += dt; pl.vx = pl.vz = pl.vy = 0; pl.air = 0; const A = this.lagen[this.van], B = this.lagen[this.naar], uit = this.fase === 'uit', l = uit ? B : A, k = clamp(this.t / (this.fase === 'rijdt' ? 2.2 : .9), 0, 1);
    if (this.fase === 'rijdt') { this.h = lerp(A.y, B.y, k * k * (3 - 2 * k)); pl.x = this.x; pl.z = this.z; pl.y = this.h + .06; pl.vis = 0; this.kooi.position.y = this.h; if (k >= 1) { this.floor = this.naar; this.uit = this.kant(pl); this.fase = 'uit'; this.t = 0; sfx.lift?.(); sfx.liftdeur?.(); this.wijzer(); } return; }
    const [x, z] = this.wereld(0, this.uit * (uit ? k * 2.4 : (1 - k) * 2.1)); if (uit) { pl.x = x; pl.z = z; } else { pl.x = lerp(pl.x, x, k); pl.z = lerp(pl.z, z, k); } pl.h = Math.atan2(-(uit ? 1 : -1) * this.uit * this.co, (uit ? 1 : -1) * this.uit * this.si); pl.y = l.y + (uit ? .02 : .06); pl.vis = 1.6; pl.ph += dt * 5;
    if (k >= 1) { this.t = 0; if (uit) { this.fase = null; pl.lift = 0; pl.camWeg = 1; ui.toast(B.namen?.[this.uit] || B.naam, 'lift' + this.x); } else { this.fase = 'rijdt'; this.kooi.position.y = A.y; sfx.lift?.(); this.wijzer(); } }
  }
  beeld(dt) { for (let i = 0; i < this.lagen.length; i++) { const w = (this.fase === 'in' && this.van === i || this.fase === 'uit' && this.naar === i) ? 1 : 0; this.open[i] = lerp(this.open[i], w, 1 - Math.exp(-dt * 5)); for (const d of this.deuren[i]) d.m.position.x = d.s * (.32 + this.open[i] * .62); } }
}
/** geeft de actie of melding van een glazen lift voor de speler */
export const glasliftThing = pl => { if (pl.lift === 'g') return { t: 'wacht', txt: glasliften.find(l => l.fase)?.melding(pl) || 'Uitstappen' }; if (pl.lift) return null; for (const l of glasliften) { const q = l.bij(pl); if (q) return q; } return null; };
/** laat de rijdende glazen lift en de speler verder bewegen */
export const glasliftStap = (dt, pl) => { const l = glasliften.find(q => q.fase); if (l) l.stap(dt, pl); else pl.lift = 0; };
/** schuift de deuren van alle glazen liften open of dicht */
export const beeldGlasliften = dt => { for (const l of glasliften) l.beeld(dt); };
