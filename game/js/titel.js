// Titelscherm: korte filmshots door de stad achter het menu, met een zachte overgang ertussen.
import { G, clamp, lerp } from './staat.js';
const zacht = t => t * t * (3 - 2 * t), rust = matchMedia('(prefers-reduced-motion: reduce)').matches && !new URLSearchParams(location.search).has('film');
/** d duur, u uur van de dag, a-b weg van de camera, k-l weg van het kijkpunt, f beeldhoek */
export const SHOTS = [
  { d: 15, u: 10.4, f: 50 }, // rond het Stadshuis
  { d: 11, u: 13.2, f: 64, a: [-164, 5.2, -102.4], b: [-187, 6.4, -104.8], k: [-197, 7.2, -120], l: [-184.2, 8.4, -127] }, // de koepelhal
  { d: 10, u: 14, f: 58, a: [-222, 4.7, -105.4], b: [-262, 4.3, -104.9], k: [-262, 5.2, -105.2], l: [-302, 4.4, -105.0] }, // de Passage
  { d: 11, u: 18.6, f: 58, a: [-152, 6.2, -44], b: [-166, 4.6, -56], k: [-178, 5.4, -66], l: [-184, 5.6, -78] }, // de Markt
  { d: 12, u: 21.7, f: 50, a: [-20, 74, 40], b: [-96, 58, 10], k: [-170, 6, -100], l: [-190, 6, -110] }, // de stad bij avond
];
let nr = 0, t = 0, tot = 0, klaar = false; const vel = () => document.getElementById('wissel');
const ring = cam => { const a = 2.6 + tot * .016, r = 165; cam.position.set(20 + Math.cos(a) * r, 46 + Math.sin(tot * .05) * 5, 20 + Math.sin(a) * r); cam.lookAt(5, 11, 0); };
const zet = (cam, f) => { if (cam.fov !== f) { cam.fov = f; cam.updateProjectionMatrix(); G.fovDirty = true; } };
/** elk beeld: de camera verder langs het huidige shot */
export function titel(dt, cam) {
  tot += dt; const s = SHOTS[nr]; if (!rust && !G.debug && !klaar) { t += dt; if (t > s.d - .7) vel()?.classList.add('on'); if (t > s.d) { nr = (nr + 1) % SHOTS.length; t = 0; G.hour = SHOTS[nr].u; setTimeout(() => { if (!klaar) vel()?.classList.remove('on'); }, 260); return titel(0, cam); } }
  if (!s.a) { zet(cam, s.f); ring(cam); return; } const q = clamp(t / s.d, 0, 1), k = lerp(q, zacht(q), .6), m = i => lerp(s.a[i], s.b[i], k), n = i => lerp(s.k[i], s.l[i], k); zet(cam, s.f); cam.position.set(m(0), m(1), m(2)); cam.lookAt(n(0), n(1), n(2)); }
/** één vast moment uit een shot, voor tests */
export function shotOp(i, q, cam) { nr = i; t = SHOTS[i].d * q; G.hour = SHOTS[i].u; titel(0, cam); }
/** het spel begint: vanuit een ander shot eerst terug naar het Stadshuis, zodat de camera in één beweging naar de speler vliegt */
export function naarStart(cam, verder) { klaar = true; const terug = () => { nr = 0; t = 0; G.hour = 10.4; titel(0, cam); }; if (nr === 0) { vel()?.classList.remove('on'); terug(); verder(); return; } vel()?.classList.add('on'); setTimeout(() => { terug(); verder(); vel()?.classList.remove('on'); }, 480); }
