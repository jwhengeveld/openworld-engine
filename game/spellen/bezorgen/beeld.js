// Wat je van Bezorgen ziet: brievenbussen met vlag, kranten in de lucht, de ring om je doel, mensen aan de deur en de hond. Alles een keer gebouwd.
import * as T from 'three';
import { G, ground } from '../../engine/kern/core.js'; import { GB, propMat } from '../../engine/bouw/geo.js'; import { haak } from '../../engine/kern/haken.js';
import { pen, persoon } from '../opdrachten/beeld.js';

const BUSSEN = [], VLAGGEN = [], KRANTEN = [], PALEN = []; let ringen = {}, doos = null;
/** wat er dit moment op straat staat: mensen (van persoon) en dieren */
export const straat = { mensen: [], dieren: [] };
const mesh = (scene, f, mat) => { const b = new GB(); f(b); const m = new T.Mesh(b.build(), mat || propMat()); m.visible = false; m.castShadow = true; scene.add(m); return m; };

export function bouw(scene) {
  for (let i = 0; i < 24; i++) {
    BUSSEN.push(mesh(scene, b => { /* licht van kleur, zodat je hem vanaf de fiets al ziet */ b.col([.09, .09, .1]).mat(.6, .4).at(0, .42, 0).box(.1, .84, .1); b.col([.82, .8, .72]).mat(.5, .1).at(0, 1.04, 0).box(.56, .42, .42); b.col([.5, .1, .04]).at(0, 1.3, 0).box(.64, .1, .5); b.col([.01, .01, .01]).at(.285, 1.1, 0).box(.01, .07, .3); b.at(-.285, 1.1, 0).box(.01, .07, .3); }));
    VLAGGEN.push(mesh(scene, b => { b.col([.72, .06, .03]).mat(.6).at(0, .17, 0).box(.025, .34, .025); b.at(.08, .29, 0).box(.15, .1, .02); }));
  }
  const rol = b => { b.col([.82, .81, .76]).mat(.9).at(0, 0, 0, Math.PI / 2).cyl(.07, .07, .34, 10); b.col([.55, .06, .04]).at(0, 0, 0, Math.PI / 2).cyl(.074, .074, .05, 10); };
  for (let i = 0; i < 12; i++) KRANTEN.push(mesh(scene, rol));
  for (let i = 0; i < 6; i++) PALEN.push(mesh(scene, b => { b.col([.95, .55, .05]).mat(.6, 0, .6).at(0, .32, 0).add(new T.ConeGeometry(.26, .5, 4).rotateX(Math.PI)); }));
  const ring = kleur => { const m = new T.Mesh(new T.RingGeometry(.85, 1.15, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: kleur, transparent: true, opacity: .85, depthWrite: false })); m.visible = false; m.renderOrder = 2; scene.add(m); return m; };
  ringen = { wit: ring(0xffffff), groen: ring(0x38d068), geel: ring(0xf0a818) };
  doos = mesh(scene, b => { b.col([.36, .23, .11]).mat(.95).at(0, 0, 0).box(.42, .3, .32); b.col([.62, .5, .3]).at(0, .155, 0).box(.43, .012, .08); });
  haak('teken', () => { if (G.gameMode !== 'bezorgen') return; for (const p of straat.mensen) pen.mens(p); for (const d of straat.dieren) pen.dier(d); });
}
const hoog = (x, z) => ground(x, z).h;
/** brievenbus i op zijn plek; vlag omhoog als de krant erin zit */
export function zetBus(i, h, vol) {
  const b = BUSSEN[i], v = VLAGGEN[i]; if (!b) return; if (!h) { b.visible = v.visible = false; return; }
  if (!b.visible || b.userData.h !== h) { b.userData.h = h; h.y = hoog(h.x, h.z); b.position.set(h.x, h.y, h.z); b.rotation.y = Math.atan2(h.nz, -h.nx); b.visible = true; }
  v.visible = true; v.position.set(h.x + h.nz * .25, h.y + (vol ? 1.3 : .98), h.z - h.nx * .25); v.rotation.set(0, b.rotation.y, vol ? 0 : -1.5);
}
/** krant i in de lucht of op de grond; y boven de grond */
export function zetKrant(i, k) { const m = KRANTEN[i]; if (!m) return; m.visible = !!k; if (k) { m.position.set(k.x, k.y, k.z); m.rotation.set(0, k.draai, k.kantel); } }
/** een oranje punt boven iets waar je heen moet */
export function zetPijl(i, p, op = 2.2) { const m = PALEN[i]; if (!m) return; m.visible = !!p; if (p) { m.position.set(p.x, hoog(p.x, p.z) + op + Math.sin(G.time * 3 + i) * .12, p.z); m.rotation.y = G.time * 1.6; } }
export function zetRing(p, kleur = 'wit', s = 1) { for (const [k, m] of Object.entries(ringen)) m.visible = !!p && k === kleur; if (p) { const m = ringen[kleur]; m.position.set(p.x, hoog(p.x, p.z) + .06, p.z); m.scale.setScalar(s); } }
/** het pakje of de tas in je handen */
export function zetDoos(p) { if (!doos) return; doos.visible = !!p; if (p) { doos.position.set(p.x, p.y, p.z); doos.rotation.y = p.h; } }
/** iemand die de deur opendoet */
export function klant(p) { const m = persoon(p.x, p.z, {}); straat.mensen.push(m); return m; }
export function wis() { straat.mensen.length = straat.dieren.length = 0; for (let i = 0; i < BUSSEN.length; i++) zetBus(i); KRANTEN.forEach(m => m.visible = false); PALEN.forEach(m => m.visible = false); zetRing(); zetDoos(); }
