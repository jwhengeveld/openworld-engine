// Titelscherm: korte filmshots door de stad achter het menu, met een zachte overgang ertussen.
import { STAD } from '../kern/stad.js';
import { G, clamp, lerp } from '../kern/staat.js';
import { live, sec } from '../kern/live.js';
const zacht = t => t * t * (3 - 2 * t),
  rust = matchMedia('(prefers-reduced-motion: reduce)').matches && !new URLSearchParams(location.search).has('film');
/** d duur, u uur van de dag, a-b weg van de camera, k-l weg van het kijkpunt, f beeldhoek */
const SHOTS = STAD.titelbeelden?.length ? STAD.titelbeelden : [{ d: 60, u: 10.4, f: 50 }];
/** in de stand Nu is het ook achter het menu zo laat als buiten */
const uur = u => (live.aan ? sec() / 3600 : u);
let nr = 0,
  t = 0,
  tot = 0,
  klaar = false;
const vel = () => document.getElementById('wissel');
const ring = cam => {
  const a = 2.6 + tot * 0.016,
    r = 165;
  cam.position.set(20 + Math.cos(a) * r, 46 + Math.sin(tot * 0.05) * 5, 20 + Math.sin(a) * r);
  cam.lookAt(5, 11, 0);
};
const zet = (cam, f) => {
  if (cam.fov !== f) {
    cam.fov = f;
    cam.updateProjectionMatrix();
    G.fovDirty = true;
  }
};
/** elk beeld: de camera verder langs het huidige shot */
export function titel(dt, cam) {
  tot += dt;
  const s = SHOTS[nr];
  if (!rust && !G.debug && !klaar) {
    t += dt;
    if (t > s.d - 0.7) vel()?.classList.add('on');
    if (t > s.d) {
      nr = (nr + 1) % SHOTS.length;
      t = 0;
      G.hour = uur(SHOTS[nr].u);
      setTimeout(() => {
        if (!klaar) vel()?.classList.remove('on');
      }, 260);
      return titel(0, cam);
    }
  }
  if (!s.a) {
    zet(cam, s.f);
    ring(cam);
    return;
  }
  const q = clamp(t / s.d, 0, 1),
    k = lerp(q, zacht(q), 0.6),
    m = i => lerp(s.a[i], s.b[i], k),
    n = i => lerp(s.k[i], s.l[i], k);
  zet(cam, s.f);
  cam.position.set(m(0), m(1), m(2));
  cam.lookAt(n(0), n(1), n(2));
}
/** één vast moment uit een shot, voor tests */
export function shotOp(i, q, cam) {
  nr = i;
  t = SHOTS[i].d * q;
  G.hour = SHOTS[i].u;
  titel(0, cam);
}
/** het spel begint: vanuit een ander shot eerst terug naar het Stadshuis, zodat de camera in één beweging naar de speler vliegt */
export function naarStart(cam, verder) {
  klaar = true;
  const terug = () => {
    nr = 0;
    t = 0;
    G.hour = uur(10.4);
    titel(0, cam);
  };
  if (nr === 0) {
    vel()?.classList.remove('on');
    terug();
    verder();
    return;
  }
  vel()?.classList.add('on');
  setTimeout(() => {
    terug();
    verder();
    vel()?.classList.remove('on');
  }, 480);
}
