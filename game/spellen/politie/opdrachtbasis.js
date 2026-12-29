// Wat de meldingen delen: de lopende opdracht, de pionnen en ringen, en opruimen.
import * as T from 'three';
import { pl } from '../../engine/speler/player.js';
import { cars, outfit } from '../../engine/leven/actors.js';
import { G } from '../../engine/kern/core.js';

export const kies = a => a[(Math.random() * a.length) | 0],
  door = a => [...a].sort(() => Math.random() - 0.5);
export const afstand = o => Math.hypot(o.x - pl.x, o.z - pl.z);
export const persoon = (p, extra) => ({
  ...outfit(),
  x: p.x,
  y: p.y,
  z: p.z,
  h: Math.random() * 6.28,
  ph: 0,
  v: 0,
  ...extra,
});

/** O = de lopende opdracht; ctx = wat de dienst ervoor doet (klaar, naarVlucht, naarVoet) */
export let O = null,
  ctx = null;
export const ringen = [],
  pionnen = [];
export const zetO = v => (O = v),
  zetCtx = v => (ctx = v);

export function bouwOpdrachten(scene) {
  const pm = new T.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 }),
    wm = new T.MeshStandardMaterial({ color: 0xf4f4f5, roughness: 0.6 }),
    rm = new T.MeshBasicMaterial({ color: 0x3b82f6, side: T.DoubleSide, transparent: true, opacity: 0.8 });
  const kegel = new T.ConeGeometry(0.26, 0.75, 10),
    band = new T.CylinderGeometry(0.13, 0.165, 0.14, 10),
    voet = new T.BoxGeometry(0.56, 0.05, 0.56),
    ring = new T.RingGeometry(0.75, 1, 24).rotateX(-Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const g = new T.Group(),
      k = new T.Mesh(kegel, pm),
      b = new T.Mesh(band, wm),
      v = new T.Mesh(voet, pm);
    k.position.y = 0.42;
    b.position.y = 0.42;
    v.position.y = 0.03;
    g.add(k, b, v);
    const r = new T.Mesh(ring, rm);
    g.visible = r.visible = false;
    scene.add(g, r);
    pionnen.push(g);
    ringen.push(r);
  }
}
/** een auto van de opdracht gaat weg, tenzij je er zelf in zit */
function wegAuto(c) {
  if (!c || pl.car === c) return;
  Object.assign(c, { hide: true, los: 1e12, vx: 0, vz: 0, spin: 0 });
  cars.del(c);
}
export function vrijmaken(x, z, r) {
  const weg = [];
  cars.near(x, z, r, c => {
    if (c.state === 'ai' && Math.hypot(c.x - x, c.z - z) < r) weg.push(c);
  });
  for (const c of weg) {
    cars.del(c);
    const i = G.rijdend.indexOf(c);
    if (i >= 0) G.rijdend.splice(i, 1);
  }
}

export function ruimOpdracht() {
  if (O) for (const c of O.autos || []) wegAuto(c);
  O?.gast?.klaar();
  for (const m of [...pionnen, ...ringen]) m.visible = false;
  O = null;
}
