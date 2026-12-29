// Wat je van Bezorgen ziet: brievenbussen met vlag, kranten in de lucht, de ring om je doel, mensen aan de deur en de hond. Alles een keer gebouwd.
import * as T from 'three';
import { G, ground } from '../../engine/kern/core.js';
import { GB, propMat } from '../../engine/bouw/geo.js';
import { haak } from '../../engine/kern/haken.js';
import { pen, persoon } from '../opdrachten/beeld.js';

const BUSSEN = [],
  VLAGGEN = [],
  KRANTEN = [],
  PALEN = [];
let ringen = {},
  doos = null;
/** wat er dit moment op straat staat: mensen (van persoon) en dieren */
export const straat = { mensen: [], dieren: [] };
const mesh = (scene, f, mat) => {
  const b = new GB();
  f(b);
  const m = new T.Mesh(b.build(), mat || propMat());
  m.visible = false;
  m.castShadow = true;
  scene.add(m);
  return m;
};

export function bouw(scene) {
  for (let i = 0; i < 24; i++) {
    BUSSEN.push(
      mesh(scene, b => {
        /* licht van kleur, zodat je hem vanaf de fiets al ziet */ b.col([0.09, 0.09, 0.1])
          .mat(0.6, 0.4)
          .at(0, 0.42, 0)
          .box(0.1, 0.84, 0.1);
        b.col([0.82, 0.8, 0.72]).mat(0.5, 0.1).at(0, 1.04, 0).box(0.56, 0.42, 0.42);
        b.col([0.5, 0.1, 0.04]).at(0, 1.3, 0).box(0.64, 0.1, 0.5);
        b.col([0.01, 0.01, 0.01]).at(0.285, 1.1, 0).box(0.01, 0.07, 0.3);
        b.at(-0.285, 1.1, 0).box(0.01, 0.07, 0.3);
      })
    );
    VLAGGEN.push(
      mesh(scene, b => {
        b.col([0.72, 0.06, 0.03]).mat(0.6).at(0, 0.17, 0).box(0.025, 0.34, 0.025);
        b.at(0.08, 0.29, 0).box(0.15, 0.1, 0.02);
      })
    );
  }
  const rol = b => {
    b.col([0.82, 0.81, 0.76])
      .mat(0.9)
      .at(0, 0, 0, Math.PI / 2)
      .cyl(0.07, 0.07, 0.34, 10);
    b.col([0.55, 0.06, 0.04])
      .at(0, 0, 0, Math.PI / 2)
      .cyl(0.074, 0.074, 0.05, 10);
  };
  for (let i = 0; i < 12; i++) KRANTEN.push(mesh(scene, rol));
  for (let i = 0; i < 6; i++)
    PALEN.push(
      mesh(scene, b => {
        b.col([0.95, 0.55, 0.05])
          .mat(0.6, 0, 0.6)
          .at(0, 0.32, 0)
          .add(new T.ConeGeometry(0.26, 0.5, 4).rotateX(Math.PI));
      })
    );
  const ring = kleur => {
    const m = new T.Mesh(
      new T.RingGeometry(0.85, 1.15, 40).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: kleur, transparent: true, opacity: 0.85, depthWrite: false })
    );
    m.visible = false;
    m.renderOrder = 2;
    scene.add(m);
    return m;
  };
  ringen = { wit: ring(0xffffff), groen: ring(0x38d068), geel: ring(0xf0a818) };
  doos = mesh(scene, b => {
    b.col([0.36, 0.23, 0.11]).mat(0.95).at(0, 0, 0).box(0.42, 0.3, 0.32);
    b.col([0.62, 0.5, 0.3]).at(0, 0.155, 0).box(0.43, 0.012, 0.08);
  });
  haak('teken', () => {
    if (G.gameMode !== 'bezorgen') return;
    for (const p of straat.mensen) pen.mens(p);
    for (const d of straat.dieren) pen.dier(d);
  });
}
const hoog = (x, z) => ground(x, z).h;
/** brievenbus i op zijn plek; vlag omhoog als de krant erin zit */
export function zetBus(i, h, vol) {
  const b = BUSSEN[i],
    v = VLAGGEN[i];
  if (!b) return;
  if (!h) {
    b.visible = v.visible = false;
    return;
  }
  if (!b.visible || b.userData.h !== h) {
    b.userData.h = h;
    h.y = hoog(h.x, h.z);
    b.position.set(h.x, h.y, h.z);
    b.rotation.y = Math.atan2(h.nz, -h.nx);
    b.visible = true;
  }
  v.visible = true;
  v.position.set(h.x + h.nz * 0.25, h.y + (vol ? 1.3 : 0.98), h.z - h.nx * 0.25);
  v.rotation.set(0, b.rotation.y, vol ? 0 : -1.5);
}
/** krant i in de lucht of op de grond; y boven de grond */
export function zetKrant(i, k) {
  const m = KRANTEN[i];
  if (!m) return;
  m.visible = !!k;
  if (k) {
    m.position.set(k.x, k.y, k.z);
    m.rotation.set(0, k.draai, k.kantel);
  }
}
/** een oranje punt boven iets waar je heen moet */
export function zetPijl(i, p, op = 2.2) {
  const m = PALEN[i];
  if (!m) return;
  m.visible = !!p;
  if (p) {
    m.position.set(p.x, hoog(p.x, p.z) + op + Math.sin(G.time * 3 + i) * 0.12, p.z);
    m.rotation.y = G.time * 1.6;
  }
}
export function zetRing(p, kleur = 'wit', s = 1) {
  for (const [k, m] of Object.entries(ringen)) m.visible = !!p && k === kleur;
  if (p) {
    const m = ringen[kleur];
    m.position.set(p.x, hoog(p.x, p.z) + 0.06, p.z);
    m.scale.setScalar(s);
  }
}
/** het pakje of de tas in je handen */
export function zetDoos(p) {
  if (!doos) return;
  doos.visible = !!p;
  if (p) {
    doos.position.set(p.x, p.y, p.z);
    doos.rotation.y = p.h;
  }
}
/** iemand die de deur opendoet */
export function klant(p) {
  const m = persoon(p.x, p.z, {});
  straat.mensen.push(m);
  return m;
}
export function wis() {
  straat.mensen.length = straat.dieren.length = 0;
  for (let i = 0; i < BUSSEN.length; i++) zetBus(i);
  KRANTEN.forEach(m => (m.visible = false));
  PALEN.forEach(m => (m.visible = false));
  zetRing();
  zetDoos();
}
