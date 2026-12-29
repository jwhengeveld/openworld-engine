// De cabine van de machinist: gebogen stuurtafel met drie schermen, rijhendel, ruitenwissers en de wanden eromheen.
// Maten vanaf het midden van de voorste bak: +x is vooruit, +y omhoog, +z naar rechts, de railkop ligt op 0.
import * as T from 'three';
import { context, highpModelViewMatrix, highpModelNormalViewMatrix } from 'three/tsl';
import { G, patch, clamp } from '../kern/core.js';
import { Bak, DOOS } from '../ov/cabinebouw.js';
import { tekenvel, meter, WIT, GROEN, GRIJS, AMBER } from '../ov/meters.js';
import { t as zeg } from '../taal/index.js';

/** plaats van de ogen van de machinist */
export const CABINE = { oog: [8.15, 2.86, -0.1] };
const VLOER = 1.55,
  HALF = 1.34,
  /* het blad van de tafel: het hoogste punt, en hoe steil het naar de machinist afloopt */ O = [9.3, 2.375],
  A = 0.62,
  SN = Math.sin(A),
  CS = Math.cos(A),
  MID = -0.1;
let stof = null;
/** Binnen in de trein: geen regen en geen vuil. De stand ten opzichte van de camera rekent de processor uit. Ver van het nulpunt heeft de videokaart daar te weinig cijfers voor, en vlak voor je ogen zie je dat als trillen. */
export const binnenStof = () => {
  if (stof) return stof;
  stof = patch(new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }), {
    key: 'treinbinnen',
    snow: '0.',
    vHead: 'attribute vec3 aRM; varying vec3 vRM;',
    vBegin: 'vRM=aRM;',
    fHead: 'varying vec3 vRM;',
    fRough: 'roughnessFactor=vRM.x;',
    fEmis: 'metalnessFactor=vRM.y; totalEmissiveRadiance+=diffuseColor.rgb*(mix(.22,.05,uNight)+vRM.z);',
  });
  return stil(stof);
};
/** laat een materiaal dat vlak voor de camera staat rekenen met de stand uit de processor */
function stil(m) {
  m.contextNode = context({
    modelViewMatrix: highpModelViewMatrix,
    modelNormalViewMatrix: highpModelNormalViewMatrix,
  });
  return m;
}
/** scherm van w bij h tekenpunten dat stil in beeld staat */
export function treinscherm(w, h) {
  const v = tekenvel(w, h);
  stil(v.mat);
  return v;
}
/** zo ver komt het blad aan de zijkanten naar de machinist toe, u opzij vanaf het midden */
const krom = u => 0.62 * Math.max(0, Math.abs(u) - 0.62) ** 1.6;
/** punt op het blad: u opzij vanaf het midden, v omlaag naar de machinist toe, n erboven */
const op = (u, v, n = 0) => [O[0] - v * CS - n * SN - krom(u), O[1] - v * SN + n * CS, MID + u];
const blad = (b, kl, u, v, n, bu, bv, bn, licht = 0) => b.box(kl, ...op(u, v, n), bv, bn, bu, { rz: A, licht });
/** balk van p naar q met een breedte (langs z) en een dikte */
function balk(b, kl, p, q, breed, dik) {
  const y = new T.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]),
    L = y.length(),
    z = new T.Vector3(0, 0, 1);
  y.normalize();
  const x = new T.Vector3().crossVectors(y, z).normalize();
  z.crossVectors(x, y);
  b.m
    .makeBasis(x.multiplyScalar(dik), y.multiplyScalar(L), z.multiplyScalar(breed))
    .setPosition((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2);
  return b.vorm(DOOS, kl);
}
const ZIJ = [1, -1],
  WAND = 0xb4bab9,
  WAND2 = 0x6d777b,
  TAFEL = 0x3b454b,
  KAP = 0x23292d,
  RUBBER = 0x0c0f11,
  STAAL = 0x9aa5ab;

function tafel(b) {
  // ---- het blad: over de hele breedte uit één stuk, aan de zijkanten naar de machinist toe gebogen
  const Z = [-1.31, -1.2, -1.08, -0.96, -0.86, -0.76, -0.4, 0.2, 0.56, 0.68, 0.8, 0.94, 1.08, 1.2, 1.31],
    P = [
      /* x en y vanaf het hoogste punt, tint */ [0.62, -0.17, 0.5],
      [0.44, -0.05, 0.62],
      [0.2, 0.0, 0.8],
      [0.06, 0.012, 1.05],
      [0.015, 0.006, 1.35],
      /* de lip ligt op het blad, anders zie je door de kier het gras */ [-0.006, -0.008, 0.7],
    ];
  b.stof(0.88);
  b.net(KAP, Z.length, P.length, (i, j) => {
    const k = krom(Z[i] - MID);
    return [O[0] + P[j][0] - k, O[1] + P[j][1], Z[i], P[j][2]];
  });
  const Q = [
    [0.0, 0.004, 1.2],
    [0.01, 0, 1.05],
    [0.33, 0, 0.92],
    [0.42, 0.004, 1.05],
    [0.445, -0.008, 0.9],
    [0.45, -0.05, 0.6],
  ];
  b.stof(0.66);
  b.net(TAFEL, Z.length, Q.length, (i, j) => {
    const [x, y] = op(0, Q[j][0], Q[j][1]);
    return [x - krom(Z[i] - MID), y, Z[i], Q[j][2]];
  });
  /* polsrand van zwart rubber en de kast eronder */
  b.stof(0.9);
  b.net(RUBBER, Z.length, 4, (i, j) => {
    const [x, y] = op(0, 0.44 + [0, 0.05, 0.06, 0.02][j], [0.012, 0.004, -0.03, -0.05][j]);
    return [x - krom(Z[i] - MID), y, Z[i], [1.6, 2.2, 1.4, 0.8][j]];
  });
  b.stof(0.7);
  b.net(WAND2, Z.length, 2, (i, j) => [O[0] - 0.36 - krom(Z[i] - MID) * 0.8 + j * 0.2, j ? VLOER : O[1] - 0.28, Z[i], j ? 0.5 : 0.8]); // prettier-ignore
  // ---- drie schermen met een lijst eromheen
  for (const u of [-0.4, 0, 0.4]) {
    b.stof(0.5);
    blad(b, RUBBER, u, 0.142, 0.004, 0.384, 0.25, 0.014);
    b.stof(0.42);
    for (const s of ZIJ) {
      blad(b, 0x5b666c, u + s * 0.188, 0.142, 0.012, 0.01, 0.252, 0.014);
      blad(b, 0x5b666c, u, 0.142 + s * 0.121, 0.012, 0.384, 0.01, 0.014);
    }
  }
  // ---- rijen knoppen: links verlichting en ruit, rechts deuren en seinhoorn
  const rij = (u, v, kl, licht) => {
    b.stof(0.6);
    blad(b, RUBBER, u, v, 0.004, 0.04, 0.04, 0.012);
    blad(b, kl, u, v, 0.012, 0.028, 0.028, 0.01, licht);
  };
  const K = [
    [0xb9c0bd, 0x2f7d58, 0xb9c0bd],
    [0x59646a, 0x59646a, 0xb98320],
    [0x59646a, 0x59646a, 0x59646a],
  ];
  for (const s of ZIJ)
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++)
        rij(s * (0.66 + i * 0.052), 0.07 + j * 0.052, K[j][s > 0 ? i : 2 - i], j ? 0.03 : 0.15);
  for (let i = 0; i < 9; i++) {
    b.stof(0.45, 0.4);
    const u = -0.36 + i * 0.09;
    b.staaf(STAAL, op(u, 0.315, 0), op(u, 0.315, 0.006), 0.017, 0, 16);
    b.staaf([0x2f7d58, 0xd9dedb, 0xc68a1f][i % 3], op(u, 0.315, 0.004), op(u, 0.315, 0.016), 0.012, i % 3 ? 0.1 : 0.7, 16); // prettier-ignore
  }
  // ---- noodrem: rode paddenstoel op een gele plaat
  b.stof(0.5);
  blad(b, 0xd9a514, 0.93, 0.13, 0.0, 0.13, 0.13, 0.02);
  b.staaf(RUBBER, op(0.93, 0.13, 0), op(0.93, 0.13, 0.034), 0.026, 0, 18);
  b.staaf(0xb3201b, op(0.93, 0.13, 0.034), op(0.93, 0.13, 0.05), 0.045, 0.15, 22);
  b.staaf(0xc62a22, op(0.93, 0.13, 0.05), op(0.93, 0.13, 0.058), 0.036, 0.15, 22);
  // ---- de sleuf van de rijhendel, met groen voor rijden en geel voor remmen
  const [hx, hy, hz] = HENDEL;
  b.stof(0.7);
  b.box(KAP, hx - 0.02, hy - 0.04, hz, 0.34, 0.09, 0.2, { rz: 0.12 });
  b.box(RUBBER, hx - 0.02, hy + 0.007, hz, 0.29, 0.006, 0.035, { rz: 0.12 });
  for (let i = -5; i <= 5; i++)
    b.box(i > 0 ? 0x3fae74 : i < 0 ? 0xd9a021 : WIT, hx - 0.02 + i * 0.026, hy + 0.007 + i * 0.0031, hz + 0.06, 0.007, 0.005, i ? 0.028 : 0.046, { rz: 0.12, licht: 0.25 }); // prettier-ignore
  // ---- microfoon op een zwanenhals en een beker koffie
  let p = null;
  for (let i = 0; i <= 8; i++) {
    const t = i / 8,
      q = [9.2 - 0.17 * t * t, 2.38 + 0.13 * Math.sin(t * 2.2), 0.98 - 0.12 * t];
    if (p) b.staaf(RUBBER, p, q, 0.006, 0, 8);
    p = q;
  }
  b.staaf(0x1a1f22, p, [p[0] - 0.045, p[1] - 0.015, p[2] - 0.02], 0.014, 0, 12);
}
/** draaipunt van de rijhendel */
const HENDEL = [9.0, 2.27, -0.88];
function hendel() {
  const b = new Bak();
  b.stof(0.3, 0.8);
  b.staaf(STAAL, [0, -0.02, 0], [0, 0.15, 0], 0.011, 0, 12);
  b.stof(0.55);
  b.staaf(KAP, [0, -0.02, 0], [0, 0.03, 0], 0.026, 0, 14);
  b.staaf(0x14181a, [0, 0.165, -0.055], [0, 0.165, 0.055], 0.024, 0, 18);
  for (const s of ZIJ) b.bol(0x14181a, 0, 0.165, s * 0.055, 0.024);
  b.staaf(0xb3201b, [0, 0.185, 0], [0, 0.194, 0], 0.012, 0.2, 14);
  return b.mesh();
}
function omtrek(b) {
  const x0 = 6.35;
  // ---- voorruit: twee stijlen, een bovenlijst met zonnescherm, de rand onderaan
  const ONDER = [9.86, 2.26],
    BOVEN = [9.14, 3.44];
  b.stof(0.8);
  for (const s of ZIJ) {
    balk(b, 0x171c1f, [ONDER[0] + 0.03, ONDER[1] - 0.1, s * 1.27], [BOVEN[0], BOVEN[1] + 0.1, s * 1.235], 0.12, 0.09);
    balk(b, RUBBER, [ONDER[0] + 0.03, ONDER[1] - 0.1, s * 1.202], [BOVEN[0], BOVEN[1] + 0.1, s * 1.168], 0.02, 0.05);
    /* handgreep naast de deur */ b.stof(0.35, 0.3);
    b.staaf(0xe0a915, [8.62, 2.3, s * 1.24], [8.62, 3.0, s * 1.24], 0.014, 0, 10);
    b.stof(0.8);
  }
  b.box(0x171c1f, BOVEN[0] + 0.02, BOVEN[1] + 0.09, 0, 0.12, 0.2, 2.5, { rz: 0.5 });
  b.box(0x171c1f, ONDER[0] + 0.02, ONDER[1] - 0.09, 0, 0.1, 0.12, 2.6);
  // ---- zijwanden met raam: onder de vensterbank, erboven en de stijlen ertussen
  for (const s of ZIJ) {
    const z = s * HALF;
    b.stof(0.82);
    b.box(WAND2, 8.1, (VLOER + 2.12) / 2, z, 3.5, 2.12 - VLOER, 0.05);
    b.box(0x2b3236, 8.1, 2.13, z - s * 0.05, 3.5, 0.03, 0.13);
    b.box(WAND, 7.75, 3.36, z - s * 0.02, 2.8, 0.36, 0.06);
    for (const [x, w] of [
      [8.62, 0.1],
      [7.42, 0.12],
    ])
      b.box(0x2b3236, x, 2.66, z, w, 1.06, 0.06);
    b.box(WAND, 6.85, 2.66, z, 1.05, 1.06, 0.06);
    /* rubber om het zijraam */ for (const y of [2.16, 3.17]) b.box(RUBBER, 8.02, y, z - s * 0.02, 1.12, 0.02, 0.05);
    b.box(0x2b3236, 7.2, VLOER + 0.05, z - s * 0.03, 1.7, 0.1, 0.03);
  }
  // ---- vloer, plafond met lamp, achterwand met deur
  b.stof(0.95);
  b.box(0x23282b, 7.9, VLOER - 0.03, 0, 3.4, 0.06, HALF * 2);
  for (let x = 6.6; x < 8.7; x += 0.12) b.box(0x2e3438, x, VLOER + 0.002, 0, 0.05, 0.006, 1.9);
  b.stof(0.85);
  b.box(0xcfd3d1, 7.75, 3.56, 0, 2.86, 0.05, HALF * 2);
  b.box(0xfff3dc, 7.5, 3.53, 0, 0.9, 0.012, 0.22, { licht: 0.75 });
  for (const s of ZIJ) b.box(WAND, x0, (VLOER + 3.55) / 2, s * 0.9, 0.06, 3.55 - VLOER, 0.92);
  b.box(WAND, x0, 3.42, 0, 0.06, 0.28, 0.9);
  b.stof(0.6);
  b.box(0x44525a, x0, VLOER + 0.52, 0, 0.05, 1.04, 0.86);
  b.box(0x44525a, x0, 3.16, 0, 0.05, 0.26, 0.86);
  for (const s of ZIJ) b.box(0x44525a, x0, 2.82, s * 0.36, 0.05, 0.5, 0.14);
  b.stof(0.12);
  b.box(0x10181c, x0 - 0.01, 2.82, 0, 0.02, 0.5, 0.6);
  b.stof(0.3, 0.8);
  b.staaf(STAAL, [x0 + 0.07, 2.4, 0.3], [x0 + 0.07, 2.4, 0.18], 0.012, 0, 10);
  /* brandblusser, jas aan de haak en een dienstkaart */
  b.stof(0.35);
  b.staaf(0xb3201b, [x0 + 0.15, 1.75, 0.85], [x0 + 0.15, 2.2, 0.85], 0.075, 0, 16);
  b.staaf(RUBBER, [x0 + 0.15, 2.2, 0.85], [x0 + 0.15, 2.27, 0.85], 0.03, 0, 10);
  b.stof(0.95);
  b.box(0x1f3554, x0 + 0.1, 2.55, -0.82, 0.1, 0.8, 0.36, { rx: 0.03 });
  b.box(0xf0efe8, x0 + 0.035, 2.75, 0.72, 0.01, 0.3, 0.22, { licht: 0.1 });
  // ---- de stoel
  b.stof(0.95);
  b.box(0x1b2a3c, 7.86, VLOER + 0.52, MID, 0.5, 0.12, 0.5);
  b.box(0x1b2a3c, 7.52, VLOER + 0.86, MID, 0.12, 0.62, 0.46, { rz: 0.12 });
  b.box(0x24364c, 7.46, VLOER + 1.24, MID, 0.09, 0.15, 0.28, { rz: 0.12 });
  for (const s of ZIJ) b.box(0x15191b, 7.9, VLOER + 0.76, MID + s * 0.31, 0.36, 0.05, 0.07);
  b.stof(0.45, 0.5);
  b.staaf(0x4c565b, [7.9, VLOER, MID], [7.9, VLOER + 0.48, MID], 0.055, 0, 14);
}
/** ruitenwisser: draait om zijn as onder de ruit; ligt in rust langs de onderrand */
function wisser() {
  const b = new Bak();
  b.stof(0.75);
  b.staaf(0x14181a, [0, 0, -0.03], [0, 0, 0.03], 0.02, 0, 12);
  b.box(0x14181a, 0.24, 0, 0, 0.48, 0.016, 0.014);
  b.box(0x1b2023, 0.6, 0.02, 0.012, 0.66, 0.014, 0.012);
  b.box(RUBBER, 0.6, 0.02, 0.028, 0.68, 0.007, 0.018);
  return b.mesh();
}
/** de hele cabine; `stand(o)` zet hendel en wissers, `teken(o)` werkt de schermen bij */
export function maakCabine() {
  const groep = new T.Group(),
    b = new Bak(),
    m = binnenStof(),
    zet = o => {
      o.material = m;
      o.castShadow = false;
      o.receiveShadow = true;
      o.frustumCulled = false;
      return o;
    };
  tafel(b);
  omtrek(b);
  groep.add(zet(b.mesh()));
  const h = zet(hendel());
  h.position.set(...HENDEL);
  groep.add(h);
  // ---- wissers op de schuine ruit
  const ruit = new T.Group(),
    W = [];
  ruit.position.set(9.83, 2.3, 0);
  ruit.rotation.set(0, Math.PI / 2, 0);
  const schuin = new T.Group();
  schuin.rotation.x = 0.55;
  ruit.add(schuin);
  for (const z of [0.98, -0.12]) {
    const w = zet(wisser());
    w.position.set(z, 0.02, 0.02);
    schuin.add(w);
    W.push(w);
  }
  groep.add(ruit);
  // ---- schermen
  const v = treinscherm(1200, 720 / 3),
    g = new T.BufferGeometry(),
    P = [],
    U = [],
    I = [];
  [-0.4, 0, 0.4].forEach((u, i) => {
    for (const y of [0, 1])
      for (const x of [0, 1]) {
        P.push(...op(u + (x - 0.5) * 0.364, 0.142 + (0.5 - y) * 0.23, 0.0135));
        U.push((i + x) / 3, y);
      }
    const j = i * 4;
    I.push(j, j + 1, j + 2, j + 2, j + 1, j + 3);
  });
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  v.mat.side = T.DoubleSide;
  const s = new T.Mesh(g, v.mat);
  s.frustumCulled = false;
  groep.add(s);
  let oud = '',
    wt = 0;
  return {
    groep,
    stand(dt, stand, nat) {
      h.rotation.z = -clamp(stand, -1, 1) * 0.62 + 0.05;
      /* wissen zolang het regent, en de slag altijd afmaken */
      wt = nat > 0.3 || wt % 1.7 > 0.04 ? wt + dt : 0;
      const a = 0.04 + 0.72 * (1 - Math.cos((wt / 1.7) * Math.PI * 2));
      for (const w of W) w.rotation.z = Math.PI - a;
    },
    /** o: { klok, naam, afstand, aankomst, haltes, v, mag, straks, trek, deuren, nood, eind } */
    teken(o) {
      v.mat.color.setScalar(1 - 0.5 * (G.night || 0));
      const k = JSON.stringify(o);
      if (k === oud) return;
      oud = k;
      const { vlak, tekst } = v;
      vlak(0, 0, 1200, 240, '#0d171e');
      // ---- links: waar we heen gaan
      vlak(0, 0, 400, 46, '#1d3a4d');
      tekst(o.kop, 14, 32, 23, GRIJS, 250);
      tekst(o.klok, 386, 34, 29, WIT, 120, 'right', true);
      tekst(o.naam, 14, 90, 38, WIT, 372);
      tekst(o.afstand, 14, 132, 33, GROEN, 200, 'left', true);
      tekst(o.aankomst, 386, 131, 24, GRIJS, 190, 'right');
      vlak(14, 150, 372, 2, '#38505e');
      o.haltes.forEach((q, i) => {
        tekst(q[0], 14, 184 + i * 34, 23, GRIJS, 90, 'left', true);
        tekst(q[1], 104, 184 + i * 34, 23, GRIJS, 280);
      });
      // ---- midden: snelheid
      meter(v, 545, 128, o.v, o.mag, 160, 100);
      if (o.straks) {
        tekst(zeg('cabinescherm.straks'), 711, 148, 22, GRIJS, 110, 'center');
        tekst(o.straks[0], 711, 186, 36, AMBER, 110, 'center', true);
        tekst(`${o.straks[1]} m`, 711, 214, 22, GRIJS, 110, 'center', true);
      }
      // ---- rechts: trekken of remmen, deuren
      vlak(800, 0, 400, 46, '#1d3a4d');
      tekst(zeg(o.nood ? 'cabinescherm.noodrem' : o.trek > 0.02 ? 'cabinescherm.rijden' : o.trek < -0.02 ? 'cabinescherm.remmen' : 'cabinescherm.uitrollen'), 814, 32, 25, o.nood ? '#fe6252' : WIT, 200); // prettier-ignore
      tekst(`${Math.round(Math.abs(o.trek) * 100)}%`, 1186, 33, 25, o.trek < 0 ? AMBER : GROEN, 110, 'right', true);
      vlak(822, 70, 356, 20, '#2b3a45');
      const l = 178 * Math.abs(o.trek);
      vlak(o.trek > 0 ? 1000 : 1000 - l, 70, l, 20, o.trek > 0 ? GROEN : AMBER);
      vlak(999, 62, 3, 36, WIT);
      const kl = o.deuren ? AMBER : GROEN;
      for (let i = 0; i < 4; i++) {
        const x = 822 + i * 92;
        vlak(x, 118, 80, 52, '#4b606d');
        vlak(x + 3, 121, 74, 46, '#101a22');
        for (const z of ZIJ) vlak(x + 40 + z * (o.deuren ? 23 : 12) - 10, 126, 20, 36, kl);
      }
      tekst(zeg(o.deuren ? 'cabinescherm.open' : 'cabinescherm.dicht'), 1000, 212, 28, kl, 360, 'center');
      v.map.needsUpdate = true;
    },
  };
}
