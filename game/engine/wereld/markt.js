// De weekmarkt: kramen op hun plek zetten, hun lampjes en de stoepborden.
import { STAD } from '../kern/stad.js';
import * as T from 'three';
import { rng, G, taak } from '../kern/core.js';
import { spulMat, Spul } from '../bouw/waren.js';
import { g, bord, B0, uit, vel, past, naambord, frame } from './markt/borden.js';
import { uitstal } from './markt/uitstal.js';
import { KRAAM } from './markt/kramen.js';
export { uitstal } from './markt/uitstal.js';
export { KRAAM } from './markt/kramen.js';

export const PI = Math.PI;
// ---- bordenvel: naamdoeken, menuborden en prijskaartjes
export const BN = 2048;
/** prijskaartje, met de hand geschreven */
export const KKK = new Map();
// ---- hulpstukken voor de uitstalling

/** draaiing per schoen (neus naar de klant) en voor knuffels */
export const OM = {},
  KN = PI / 2;
// ---- plaatsen: twee rijen tegenover elkaar op het Stadsplein
const PLEK = STAD.markt,
  VOLGORDE = [
    [8, 3, 2, 9, 6, 10, 4],
    [0, 12, 1, 7, 11, 13, 5],
  ];
/** plekken van de kramen: [soort, x, z, richting] */
export const plekken = () =>
  !PLEK
    ? []
    : VOLGORDE.flatMap((R, r) =>
        R.map((i, k) => [i, PLEK.x + (3 - k) * PLEK.stap, PLEK.z + (r ? 1 : -1) * PLEK.half, r ? PI / 2 : -PI / 2])
      );
/** lichtplekken op straat voor de avond: [oost, noord, sterkte] */
export const lampjes = () =>
  plekken().flatMap(([, x, z, h]) =>
    [-1.2, 0, 1.2].map(k => {
      const c = Math.cos(h),
        q = -Math.sin(h);
      return [x + c * 1.0 - q * k, -(z + q * 1.0 + c * k), 0.9];
    })
  );
/** de uitstalling van een kraam op een houten toonbank, voor in een winkel */

/** stoepborden met een vrolijke boodschap; vier vakken van 256x288 onderaan de kaartjes */
const STOEP = [
  ['Koffie', 'met taart', '(taart is op)'],
  ['Kom binnen!', 'buiten is het', 'ook maar niks'],
  ['OPEN', 'tenzij de deur', 'dicht is'],
  ['50% korting', 'op de verkeerde', 'maat'],
  ['WC alleen voor', 'klanten', '(en voor Henk)'],
  ['Broodje', 'van de dag', 'is van gisteren'],
  ['Gratis advies', 'niet goed?', 'was gratis'],
  ['Vandaag', 'net als gisteren', 'maar dan nu'],
];
const stp = [];
/** tekent eenmalig stoepbord i en geeft de uitsnede ervan terug */
export function stoepBord(i) {
  i %= STOEP.length;
  if (stp[i]) return stp[i];
  vel();
  const x = i * 256,
    y = B0 - 288,
    w = 256,
    h = 288,
    L = STOEP[i],
    kl = [
      ['#23272a', '#ffe08a', '#f4f1ea'],
      ['#1f3b30', '#ffffff', '#ffd9a0'],
      ['#23272a', '#9fe0ff', '#ffffff'],
      ['#5a1f1a', '#fff2c8', '#ffffff'],
    ][i % 4];
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = kl[0];
  g.fillRect(x, y, w, h);
  for (let k = 0; k < 14; k++) {
    g.strokeStyle = `rgba(255,255,255,${0.01 + Math.random() * 0.035})`;
    g.lineWidth = 8 + Math.random() * 30;
    g.beginPath();
    g.moveTo(x + Math.random() * w, y + Math.random() * h);
    g.lineTo(x + Math.random() * w, y + Math.random() * h);
    g.stroke();
  }
  g.strokeStyle = kl[1];
  g.lineWidth = 3;
  g.strokeRect(x + 12, y + 12, w - 24, h - 24);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  L.forEach((t, k) => {
    g.fillStyle = k === 0 ? kl[1] : kl[2];
    past(t, [w - 46, k ? 44 : 66], q => `${q}px "Caveat Brush",cursive`);
    g.fillText(t, x + w / 2, y + 74 + k * 66);
  });
  g.strokeStyle = kl[1];
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(x + 80, y + 250);
  g.quadraticCurveTo(x + 128, y + 262 - (i % 3) * 8, x + 176, y + 248);
  g.stroke();
  g.restore();
  bord.needsUpdate = true;
  return (stp[i] = uit(x, y, w, h));
}

/** geeft het tekenvel met de borden van de markt */
export const bordVel = () => bord;

/** menubord voor in een eetzaak: [u0, v0, u1, v1] op het bordenvel */

/** het gedeelde materiaal voor waren, met het bordenvel erin */
export const waarM = uni => spulMat(uni, vel());
/** alle kramen bouwen, stukje voor stukje; klaar(i, groep) zodra er een staat. Elke groep heeft het frame, de waren van dichtbij en een lichte versie voor op afstand (die ook de schaduw geeft) */
export function bouwMarkt(uni, klaar) {
  if (!PLEK) return;
  const m = spulMat(uni, vel());
  taak(
    (function* () {
      for (const i of VOLGORDE.flat()) {
        const D = KRAAM[i],
          g0 = new T.Group(),
          z = D.k.map(c => 0.35 + c * 0.9),
          s = new Spul(20000);
        frame(s, D, rng(311 + i * 17), naambord(i, D));
        g0.add(s.mesh(z));
        yield;
        g0.userData.tri = [s.m / 3];
        for (const ver of G.mobile ? [1] : [0, 1]) {
          const w = new Spul(ver ? 20000 : 60000, !!ver);
          w.dek = 1;
          D.f(w, uitstal(w, rng(911 + i * 17)));
          const b = w.mesh(z);
          if (!ver) {
            b.castShadow = false;
            b.visible = false;
          }
          b.name = ver ? 'ver' : 'dichtbij';
          g0.add(b);
          g0.userData.tri.push(w.m / 3);
          yield;
        }
        klaar(i, g0);
        yield;
      }
      bord.needsUpdate = true;
    })(),
    null,
    { x: PLEK.x, z: PLEK.z }
  );
  /* met zijn plek: dichtbij gaat de markt voor, en op de telefoon wacht een verre markt */ return m;
}
/** van dichtbij de volle modellen, verderop de lichte */
export function kraamBeeld(g, d) {
  const [, a, b] = g.children,
    n = b && d < 15;
  if (!b) {
    a.visible = d < 60;
    return;
  }
  a.visible = !!n;
  b.visible = d < 90;
  b.castShadow = d < 45;
  b.layers.set(n ? 2 : 0);
}
