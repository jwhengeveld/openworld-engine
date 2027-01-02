// Zet de vormen van de motor om in losse driehoeken voor motor.py: node vorm.mjs <map>. Draait de assen naar die van het spel (vooruit +x, rechts +z).
import fs from 'fs';
import * as THREE from 'three';
import { finishes, box, rod, paint } from './vorm/basis.js';
import { bodywork, brakeLight } from './vorm/romp.js';
import { driveUnit, swingarm } from './vorm/blok.js';
import { steering, headlight, helmet } from './vorm/stuur.js';
import { wheel, sliders } from './vorm/wielen.js';
import { motorcycleFit as fit } from './vorm/maten.js';

const uit = process.argv[2],
  ORANJE = new Set([0xff9121, 0xff8b18, 0xff8a22]),
  PLAAT = 0xffc400;
/** hoekpunten van alle delen achter elkaar: plek 3, richting 3, uv 2, kleur 3, ruw, metaal, klasse, functie, deel (klassen en delen: zie wagenlak.js) */
function bouw(lijst) {
  const R = [];
  for (const [deel, maak, licht] of lijst)
    maak((g0, hex, afwerking = 0) => {
      const g = g0.index ? g0.toNonIndexed() : g0,
        p = g.attributes.position,
        n = g.attributes.normal,
        u = g.attributes.uv,
        c = new THREE.Color(hex),
        [ruw, metaal] = finishes[afwerking],
        lak = hex === paint,
        k = licht ? 6 : hex === PLAAT ? 7 : ORANJE.has(hex) ? 6 : lak ? 2 : 0,
        f = licht || (k === 6 ? 3 : 0);
      for (let i = 0; i < p.count; i++) {
        R.push(p.getZ(i), p.getY(i), -p.getX(i), n.getZ(i), n.getY(i), -n.getX(i));
        R.push(k === 7 ? u.getX(i) : 0, k === 7 ? 1 - u.getY(i) : 0, c.r, c.g, c.b, ruw, metaal, k, f, deel);
      }
    });
  return new Float32Array(R);
}
/** kentekenplaat met twee regels: op elke regel de helft van het kenteken */
function plaat(add) {
  const zet = (g, d) => g.translate(0, 0, d).rotateX(0.45).translate(0, 0.6, -0.929);
  add(zet(box(0.212, 0.184, 0.01, 0.004), 0), 0x16191e);
  for (const r of [0, 1]) {
    const g = new THREE.PlaneGeometry(0.202, 0.0855).rotateY(Math.PI).translate(0, r ? -0.0432 : 0.0432, 0),
      u = g.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) / 2 + r / 2);
    add(zet(g, -0.0065), PLAAT);
  }
}
/** de zijstandaard, alleen te zien als hij stilstaat (deel 24) */
function standaard(add) {
  add(rod(0.013, [0.125, 0.32, -0.176], [0.3, 0.035, -0.27]), 0x31363c);
  add(box(0.05, 0.014, 0.07).translate(0.3, 0.042, -0.27), 0x16191e);
}
const alles = fijn => [
  [0, a => (bodywork(a, fijn), driveUnit(a, fijn), swingarm(a, fijn), plaat(a))],
  [24, standaard],
  [0, brakeLight, 1],
  [20, a => (steering(a, fijn), sliders(a, fijn))],
  [20, headlight, 4],
  [1, a => wheel(a, false, fijn, fit.rear, fit.radius)],
  [2, a => wheel(a, true, fijn, fit.front, fit.radius)],
];
for (const [n, l] of [
  ['fijn', alles(true)],
  ['grof', alles(false)],
  ['helm', [[0, helmet]]],
]) {
  const R = bouw(l);
  fs.writeFileSync(`${uit}/${n}.f32`, R);
  console.log(n, R.length / 16 / 3, 'driehoeken');
}
