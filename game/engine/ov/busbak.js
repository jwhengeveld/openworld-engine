// Binnenkant van de lijnbus: stuur, tafel met werkende knoppen, schermen, stoelen en deuren. Alleen zichtbaar als je van binnenuit kijkt.
// Maten zoals de tramtafel in cabine.js: de neus op z = 0, vooruit is -z, rechts is +x.
import * as T from 'three';
import { G, clamp, ground } from '../kern/core.js';
import {
  maakBediening,
  tekenvel,
  meter,
  eend,
  gebruik,
  stapCabine,
  initCabine,
  Bak,
  ZIJ,
  WIT,
  GROEN,
  GRIJS,
  AMBER,
  INKT,
} from './cabine.js';
import { pl } from '../speler/player.js';
import { ui } from '../kern/melding.js';
const HW = 1.2,
  VLOER = 0.36,
  DAK = 2.72,
  LEN = 12.1,
  GEEL = 0xf2a81c,
  WAND = 0xc9ccca,
  DONKER = 0x23282d,
  ZWART = 0x0f1316,
  ZET = 0x1c4a78;
/** deuren rechts: van en tot, in meters achter de neus */
const DEUR = [
  [0.32, 1.42],
  [5.25, 6.55],
];
/** zitplaatsen: x, hoogte van de vloer, z */
export const STOEL = [];
for (const [z, h] of [
  [3.75, 0.3],
  [4.55, 0.12],
  [7.35, 0.2],
  [8.2, 0.32],
  [9.05, 0.32],
  [9.9, 0.32],
  [10.75, 0.32],
])
  for (const x of [-0.98, -0.54, 0.54, 0.98]) STOEL.push([x, VLOER + h, z]);
for (const z of [5.4, 6.2]) for (const x of [-0.98]) STOEL.push([x, VLOER, z]);
let B = null,
  bus = null,
  zicht = 0,
  open = 0,
  langs = null;
const ZICHT = [
  ['cabine', 'Achter het stuur'],
  ['voor', 'Vlak voor de bus'],
  ['reiziger', 'Mee op een zitplaats'],
  ['achter', 'Achter de bus'],
  ['langs', 'Langs de weg'],
  ['boven', 'Vanuit de lucht'],
];
function bouw() {
  const Q = maakBediening(),
    b = Q.vast,
    S = Q.deel,
    sx = -0.62;
  // vloer, plafond, wanden
  b.stof(0.85);
  b.box(0x4a4e52, 0, VLOER - 0.03, LEN / 2, 2 * HW, 0.06, LEN - 0.3);
  b.box(0x4a4e52, 0, VLOER + 0.1, 9.3, 2 * HW, 0.2, 4.2);
  b.box(GEEL, 0, VLOER + 0.201, 7.21, 2 * HW, 0.004, 0.04);
  b.box(0x33383d, sx, VLOER + 0.12, 1.35, 1.12, 0.24, 1.9);
  b.stof(0.7);
  b.box(0xe4e5e2, 0, DAK, LEN / 2 + 0.2, 2 * HW, 0.04, LEN - 0.5);
  for (const s of ZIJ) {
    b.box(0xfff6e4, s * 0.62, DAK - 0.025, 6.6, 0.12, 0.012, 9.6, { licht: 0.75 });
    b.box(0xd8dad7, s * 1.12, DAK - 0.13, 6.3, 0.2, 0.24, 11.4, { rz: s * 0.6 });
  }
  const vak = (s, a, z) => {
    const l = z - a,
      m = (a + z) / 2;
    b.box(WAND, s * HW, 0.76, m, 0.05, 0.84, l);
    b.box(0x6f7478, s * (HW - 0.03), 1.18, m, 0.05, 0.05, l);
    b.box(ZWART, s * HW, 2.52, m, 0.05, 0.3, l);
  };
  vak(-1, 0.3, LEN - 0.2);
  vak(1, 1.46, 5.2);
  vak(1, 6.6, LEN - 0.2);
  for (const [a, z] of DEUR) b.box(ZWART, HW, 2.55, (a + z) / 2, 0.08, 0.26, z - a);
  b.stof(0.5);
  for (const z of [1.72, 3.3, 5.0, 6.8, 8.35, 9.95, 11.75])
    for (const s of ZIJ) b.box(DONKER, s * (HW - 0.005), 1.86, z, 0.055, 1.36, 0.085);
  b.box(WAND, 0, 1.55, LEN - 0.15, 2 * HW, 2.4, 0.06);
  b.box(ZWART, 0, 1.95, LEN - 0.19, 1.9, 0.8, 0.03);
  // voorruit: stijlen, lijst, kast van de lijnaanduiding en zonnescherm
  b.stof(0.55);
  for (const s of ZIJ) {
    b.staaf(ZWART, [s * 1.21, 0.9, 0.2], [s * 1.17, 2.74, 0.32], 0.05, 0, 8);
    b.box(DONKER, s * 1.2, 0.66, 0.26, 0.09, 0.62, 0.26);
  }
  b.box(DONKER, 0, 2.62, 0.33, 2.36, 0.3, 0.34);
  b.box(ZWART, 0, 2.47, 0.27, 2.36, 0.03, 0.2);
  b.box(0x2f3b45, sx, 2.4, 0.4, 0.86, 0.22, 0.015, { rx: -0.35 });
  b.box(0x3b4248, 0.55, 0.62, 0.17, 1.24, 0.56, 0.12);
  // dashboard
  const P = [
      [0.86, 0.12, 0.4],
      [1.0, 0.15, 0.8],
      [1.05, 0.24, 1.1],
      [1.07, 0.4, 1.25],
      [1.05, 0.47, 1],
      [1.0, 0.5, 0.7],
      [0.92, 0.5, 0.55],
      [0.8, 0.52, 0.6],
      [0.56, 0.46, 0.5],
      [0.38, 0.44, 0.4],
    ],
    X = [-1.17, -1.1, -0.9, -0.4, 0.02, 0.12, 0.16];
  b.stof(0.8);
  b.net(0x4a5259, X.length, P.length, (i, j) => {
    const [y, z, t] = P[j],
      r = i > 4 ? (i - 4) * 0.02 : 0;
    return [X[i], y - r, z - r * 0.6, t * (i === 0 || i === 6 ? 0.7 : 1)];
  });
  b.box(0x3d454c, 0.75, 0.88, 0.2, 1.12, 0.05, 0.22);
  // kap boven de meters, met de schermen schuin naar de bestuurder
  const schuin = 0.62,
    op = (x, y, d, X0 = sx, Y0 = 1.105, Z0 = 0.5) => [
      X0 + x,
      Y0 + y * Math.cos(schuin) + d * Math.sin(schuin),
      Z0 - y * Math.sin(schuin) + d * Math.cos(schuin),
    ];
  b.box(0x2a3036, ...op(0, 0.012, -0.03), 0.54, 0.27, 0.06, { rx: -schuin });
  for (const s of ZIJ) b.box(0x373f46, ...op(s * 0.262, 0.012, 0.012), 0.03, 0.27, 0.07, { rx: -schuin });
  b.box(0x373f46, ...op(0, 0.142, 0.02), 0.554, 0.022, 0.1, { rx: -schuin });
  b.box(0x2a3036, -0.115, 1.13, 0.47, 0.36, 0.26, 0.05, { rx: -0.45, ry: -0.42 });
  // knoppenrand naast het stuur
  b.box(0x3a4249, -0.1, 0.9, 0.66, 0.42, 0.05, 0.3, { rx: 0.16 });
  b.box(0x2f363c, -0.1, 0.66, 0.62, 0.38, 0.44, 0.26);
  const K = [
    ['deur', 0x2c9a6c, 1.0],
    ['haltrem', 0xb0352c, 0.8],
    ['omroep', 0x3f6f99, 0.3],
    ['licht', 0xc9a437, 0.3],
    ['ruit', 0x5d7382, 0.2],
    ['bel', 0xc07a2a, 0.3],
    ['alarm', 0xd0402f, 0.6],
    ['power', 0x7f8c88, 0.15],
  ];
  K.forEach(([n, kl, l], i) => {
    const x = -0.24 + (i % 4) * 0.094,
      z = 0.59 + (i >> 2) * 0.105,
      y = 0.93 - (z - 0.66) * 0.16;
    b.box(ZWART, x, y, z, 0.08, 0.02, 0.08, { rx: 0.16 });
    if (n === 'power') return;
    const q = S(n);
    q.box(kl, x, y + 0.014, z, 0.066, 0.022, 0.066, { licht: l * 0.35, rx: 0.16 });
    q.box(0xf0f3f2, x, y + 0.026, z - 0.012, n === 'deur' ? 0.036 : 0.024, 0.003, n === 'haltrem' ? 0.024 : 0.006, {
      licht: 0.6,
      rx: 0.16,
    });
  });
  // handrem links van de bestuurder
  b.box(0x3a4249, -1.08, 0.84, 1.05, 0.16, 0.12, 0.62);
  {
    const q = S('emergency');
    q.box(0x15191c, -1.08, 0.94, 0.92, 0.035, 0.1, 0.035);
    q.bol(0xc0301f, -1.08, 1.0, 0.92, 0.032);
  }
  // stuur: draait om zijn eigen as, dus rond het nulpunt gebouwd
  {
    const q = S('stuur');
    q.stof(0.55);
    q.ring(0x14181b, 0, 0, 0, 0.225, 0.017);
    q.ring(0x14181b, 0, 0, -0.03, 0.055, 0.03);
    q.box(0x20262a, 0, 0, -0.015, 0.15, 0.1, 0.035);
    for (const a of [0, Math.PI, Math.PI * 1.5])
      q.box(
        0x20262a,
        Math.cos(a) * 0.13,
        Math.sin(a) * 0.13,
        -0.012,
        Math.abs(Math.cos(a)) > 0.5 ? 0.18 : 0.045,
        Math.abs(Math.cos(a)) > 0.5 ? 0.045 : 0.18,
        0.016
      );
    q.box(0xc8ced2, 0, 0, 0.004, 0.05, 0.014, 0.004);
  }
  b.staaf(0x23292e, [sx, 0.55, 0.56], [sx, 0.96, 0.84], 0.045, 0, 12);
  // stoel en schot achter de bestuurder
  b.stof(0.9);
  b.box(0x20262c, sx, 0.98, 1.72, 0.5, 0.12, 0.48);
  b.box(0x20262c, sx, 1.42, 1.99, 0.48, 0.82, 0.11, { rx: 0.13 });
  b.box(0x20262c, sx, 1.92, 2.05, 0.26, 0.18, 0.09, { rx: 0.13 });
  b.staaf(0x3b4147, [sx, 0.58, 1.74], [sx, 0.94, 1.74], 0.09);
  b.stof(0.6);
  b.box(0x555b60, sx - 0.02, 1.12, 2.32, 1.14, 1.06, 0.045);
  b.box(0x2c3237, sx - 0.02, 1.67, 2.32, 1.14, 0.04, 0.06);
  b.staaf(GEEL, [-0.06, VLOER, 2.32], [-0.06, DAK, 2.32], 0.018);
  // instappaal met kaartlezer, stangen en lussen
  b.stof(0.35);
  for (const [x, z] of [
    [0.42, 1.62],
    [0.62, 5.1],
    [0.62, 6.7],
    [-0.5, 5.1],
    [-0.5, 6.75],
    [0.34, 3.3],
    [-0.34, 8.0],
    [0.34, 9.7],
  ])
    b.staaf(GEEL, [x, VLOER, z], [x, DAK, z], 0.017);
  for (const s of ZIJ) {
    b.staaf(GEEL, [s * 0.42, 2.24, 2.6], [s * 0.42, 2.24, 11.4], 0.015);
    for (let z = 3; z < 11; z += 0.9) {
      b.box(ZWART, s * 0.42, 2.14, z, 0.012, 0.2, 0.03);
      b.ring(ZWART, s * 0.42, 2.0, z, 0.05, 0.009, { ry: Math.PI / 2 });
    }
  }
  b.box(0x18314f, 0.42, 1.42, 1.6, 0.15, 0.25, 0.09);
  b.box(0x3fe08d, 0.42, 1.46, 1.553, 0.09, 0.07, 0.006, { licht: 1 });
  b.box(0x18314f, 0.62, 1.42, 6.68, 0.15, 0.25, 0.09);
  for (const z of [3.3, 5.1, 6.7, 8.0])
    b.box(0xd42a20, z === 3.3 ? 0.34 : z === 8 ? -0.34 : 0.62, 1.15, z + 0.022, 0.035, 0.06, 0.02, { licht: 0.4 });
  // stoelen
  for (const [x, v, z] of STOEL) {
    b.stof(0.92);
    b.box(ZET, x, v + 0.43, z, 0.41, 0.08, 0.42);
    b.box(ZET, x, v + 0.8, z + 0.22, 0.41, 0.66, 0.07, { rx: 0.12 });
    b.stof(0.5);
    b.box(0x5b6166, x, v + 0.79, z + 0.265, 0.43, 0.7, 0.03, { rx: 0.12 });
    b.box(0x5b6166, x, v + 0.19, z + 0.03, 0.1, 0.4, 0.3);
    if (Math.abs(x) < 0.7) b.box(GEEL, x - Math.sign(x) * 0.16, v + 1.14, z + 0.27, 0.1, 0.04, 0.04);
  }
  b.stof(0.7);
  for (const s of ZIJ) {
    b.box(0x8c9194, s * 0.98, VLOER + 0.22, 2.85, 0.46, 0.46, 1.05);
    b.box(0x8c9194, s * 0.98, VLOER + 0.22, 8.65, 0.46, 0.5, 1.05);
  }
  // buitenspiegels
  b.stof(0.4);
  for (const s of ZIJ) {
    b.staaf(ZWART, [s * 1.2, 2.66, 0.25], [s * 1.46, 2.5, 0.02], 0.018);
    b.staaf(ZWART, [s * 1.46, 2.5, 0.02], [s * 1.47, 2.34, 0.02], 0.018);
    b.box(ZWART, s * 1.48, 2.1, -0.01, 0.25, 0.48, 0.09);
    b.stof(0.22, 0.5);
    b.box(0x4d5a60, s * 1.48, 2.0, 0.038, 0.215, 0.24, 0.006);
    b.box(0x93a7b3, s * 1.48, 2.22, 0.038, 0.215, 0.2, 0.006);
    b.stof(0.4);
  }
  eend(b, -0.98, 1.125, 0.33, 0.8);
  Q.klaar();
  Q.druk = new T.Vector3(0, -0.006, 0);
  const st = Q.knop.get('stuur');
  st.position.set(sx, 1.0, 0.87);
  st.rotation.set(-0.92, 0, 0);
  // deurbladen
  Q.blad = [];
  for (const [a, z] of DEUR)
    for (const k of [0, 1]) {
      const m = (z - a) / 2,
        q = new Bak(),
        r = k ? -1 : 1;
      q.stof(0.4);
      for (const [y, h] of [
        [VLOER + 0.06, 0.12],
        [2.36, 0.12],
        [1.2, 0.04],
      ])
        q.box(ZWART, 0, y, (r * m) / 2, 0.045, h, m);
      for (const u of [0.03, m - 0.03]) q.box(ZWART, 0, 1.38, r * u, 0.045, 2.05, 0.06);
      q.staaf(GEEL, [-0.05, 0.75, r * (m - 0.1)], [-0.05, 1.75, r * (m - 0.1)], 0.014);
      const M = q.mesh();
      M.position.set(HW, 0, k ? z : a);
      M.userData.r = r;
      Q.groep.add(M);
      Q.blad.push(M);
    }
  Q.klok = klokken();
  Q.klok.mesh.position.set(...op(0, 0.012, 0.004));
  Q.klok.mesh.rotation.x = -schuin;
  Q.boord = boordcomputer();
  Q.boord.mesh.position.set(-0.128, 1.137, 0.499);
  Q.boord.mesh.rotation.set(-0.45, -0.42, 0);
  Q.groep.add(Q.klok.mesh, Q.boord.mesh);
  const h = (Q.halteBord = Q.boord.kopie());
  h.position.set(0.0, 2.45, 2.45);
  h.rotation.set(-0.2, Math.PI, 0);
  h.scale.setScalar(2.2);
  h.rotation.set(0.15, 0, 0);
  h.position.z = 3.05;
  Q.groep.add(h);
  Q.wis = wissers(Q.groep);
  Q.groep.rotation.y = -Math.PI / 2;
  Q.groep.position.x = LEN / 2;
  Q.kap = new T.Group();
  Q.kap.add(Q.groep);
  return Q;
}
const vlakje = (w, h, mat) => new T.Mesh(new T.PlaneGeometry(w, h), mat);
function klokken() {
  const v = tekenvel(768, 352),
    { vlak, tekst } = v,
    mesh = vlakje(0.48, 0.22, v.mat);
  let oud;
  return {
    mesh,
    teken(s) {
      const kmu = Math.round(Math.abs(s.v) * 3.6),
        k = [kmu, s.lim, s.open, s.vast, s.gang, s.alarm && ((G.time * 2.4) | 0) % 2, s.stop, s.licht].join('|');
      v.mat.color.setScalar(1 - 0.5 * (G.night || 0));
      if (k === oud) return;
      oud = k;
      vlak(0, 0, 768, 352, '#0d141b');
      meter(v, 236, 218, kmu, s.lim, 100, 176);
      const rij = [
        [s.gang, true, WIT],
        ['DEUR OPEN', s.open, AMBER],
        ['HALTEREM', s.vast, '#ff6b5a'],
        ['STOP', s.stop, '#ff6b5a'],
      ];
      rij.forEach(([t, aan, kl], i) => {
        vlak(520, 104 + i * 60, 226, 50, aan ? '#22303c' : '#131c24');
        tekst(t, 633, 141 + i * 60, 34, aan ? kl : '#3a4853', 210, 'center');
      });
      const al = s.alarm && ((G.time * 2.4) | 0) % 2;
      for (const [x, r] of [
        [560, -1],
        [706, 1],
      ]) {
        v.c.beginPath();
        v.c.moveTo(x + r * 26, 52);
        v.c.lineTo(x - r * 12, 26);
        v.c.lineTo(x - r * 12, 78);
        v.c.closePath();
        v.c.fillStyle = al ? '#4dff8f' : '#1d2a34';
        v.c.fill();
      }
      v.map.needsUpdate = true;
    },
  };
}
/** boordcomputer: lijn, volgende haltes, tijd en de volgende afslag */
function boordcomputer() {
  const v = tekenvel(640, 416),
    { vlak, tekst, c } = v,
    mesh = vlakje(0.32, 0.208, v.mat);
  let oud;
  return {
    mesh,
    kopie: () => vlakje(0.32, 0.208, v.mat),
    teken(s) {
      const k = JSON.stringify([s.lijn, s.naar, s.haltes, s.klok, s.verschil, s.m, s.bocht]);
      v.mat.color.setScalar(1 - 0.5 * (G.night || 0));
      if (k === oud) return;
      oud = k;
      vlak(0, 0, 640, 416, '#0f1c29');
      vlak(0, 0, 640, 78, '#24506f');
      vlak(0, 0, 124, 78, '#ffd640');
      tekst(s.lijn, 62, 60, 58, INKT, 112, 'center');
      tekst(s.naar, 142, 54, 42, WIT, 350);
      tekst(s.klok, 626, 54, 40, GROEN, 130, 'right', true);
      if (!s.haltes.length) tekst('Geen dienst', 320, 240, 48, GRIJS, 560, 'center');
      s.haltes.forEach((h, i) => {
        const y = 134 + i * 62;
        c.fillStyle = i ? '#7f93a3' : '#ffd640';
        c.beginPath();
        c.arc(30, y - 13, i ? 9 : 13, 0, 7);
        c.fill();
        if (i < s.haltes.length - 1) vlak(27, y, 6, 36, '#4c6171');
        tekst(h[0], 58, y, i ? 34 : 44, i ? GRIJS : WIT, 440);
        tekst(h[1], 626, y, 34, i ? GRIJS : WIT, 120, 'right', true);
      });
      vlak(0, 336, 640, 80, '#16283a');
      tekst(s.verschil, 16, 390, 40, s.laat ? AMBER : GROEN, 280);
      if (s.bocht) {
        const [r, m] = s.bocht;
        c.save();
        c.translate(400, 378);
        c.scale(r, 1);
        c.strokeStyle = WIT;
        c.lineWidth = 9;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(-14, 24);
        c.lineTo(-14, -6);
        c.lineTo(16, -6);
        c.stroke();
        c.fillStyle = WIT;
        c.beginPath();
        c.moveTo(34, -6);
        c.lineTo(14, -22);
        c.lineTo(14, 10);
        c.fill();
        c.restore();
        tekst(m + ' m', 626, 390, 40, WIT, 180, 'right', true);
      }
      v.map.needsUpdate = true;
    },
  };
}
function wissers(g) {
  const A = [];
  for (const s of ZIJ) {
    const b = new Bak();
    b.stof(0.6);
    b.box(ZWART, 0, 0.34, 0, 0.014, 0.68, 0.012);
    b.box(ZWART, 0, 0.66, 0.012, 0.02, 0.66, 0.016);
    const m = b.mesh();
    m.position.set(s > 0 ? 0.95 : -0.15, 0.93, 0.1);
    m.rotation.x = 0.06;
    g.add(m);
    A.push(m);
  }
  let t = 0;
  return (dt, aan) => {
    if (aan || t % 1.5 > 0.04) t += dt;
    else t = 0;
    const f = (1 - Math.cos(Math.min(1, (t % 1.5) / 1.36) * Math.PI * 2)) / 2;
    for (const m of A) m.rotation.z = 1.42 - f * 1.5;
  };
}
// ================= plek in de wereld
const V = new T.Vector3(),
  O = {};
/** punt in de bus: x naar rechts, z meters achter de neus */
export function opBus(c, x, z, o = {}) {
  const a = LEN / 2 - z,
    cs = Math.cos(c.h),
    s = -Math.sin(c.h);
  o.x = c.x + cs * a - s * x;
  o.z = c.z + s * a + cs * x;
  o.y = c.y + Math.sin(c.pitch || 0) * a;
  o.h = c.h;
  return o;
}
/** waar als de speler in een bus zit */
export const inBus = () => pl.mode === 'car' && pl.car?.type === 'bus';
/** kiest kijkstandpunt n in de bus, of het volgende zonder n */
export function busZicht(n) {
  if (!inBus()) return false;
  zicht = n ?? (zicht + 1) % ZICHT.length;
  langs = null;
  pl.fp = zicht < 3;
  pl.camWeg = 1;
  pl.yaw = pl.h - Math.PI / 2 + (zicht === 2 ? -0.3 : 0);
  pl.pitch = [-0.25, -0.04, -0.06, -0.13][zicht] ?? 0;
  if (n === undefined) ui.toast(ZICHT[zicht][1], 'zicht' + zicht);
  return true;
}
/** waar je nu vandaan kijkt: cabine, voor, reiziger, achter, langs of boven */ export const busStandpunt = () =>
  ZICHT[zicht][0];
/** gegevens voor de schermen; de dienst (ovsim) vult dit elk beeld */
export const busStaat = {
  open: 0,
  vast: false,
  alarm: false,
  wis: false,
  stop: false,
  lim: 50,
  knop: null,
  bord: { lijn: '–', naar: 'Geen dienst', haltes: [], klok: '', verschil: '' },
};
/** de binnenkant om bus c zetten, met deuren en schermen; c mag ook een losse plek zijn: { x, y, z, h, pitch, roll } */
function zetBak(c, dt, s, v, stuur) {
  open = clamp(open + clamp(s.open - open, -dt * 1.1, dt * 1.1), 0, 1);
  B.kap.position.set(c.x, c.y, c.z);
  B.kap.rotation.set(clamp(c.roll || 0, -0.06, 0.06), c.h, clamp(c.pitch || 0, -0.12, 0.12), 'YZX');
  B.knop.get('stuur').rotation.set(-0.92, 0, stuur * 5.5);
  for (const m of B.blad) m.rotation.y = -m.userData.r * open * 1.42;
  B.wis(dt, s.wis || G.rain > 0.08);
  B.klok.teken({
    v,
    lim: s.lim,
    open: open > 0.05,
    vast: s.vast,
    gang: v < -0.4 ? 'ACHTERUIT' : 'VOORUIT',
    alarm: s.alarm,
    stop: s.stop,
  });
  B.boord.teken(s.bord);
}
const zorgBak = () => {
  if (B) return;
  initCabine();
  B = bouw();
  G.R.scene.add(B.kap);
};
let mee = false;
/** de binnenkant voor wie als reiziger meerijdt (busreis.js): zet hem om plek c en geeft de groep waar je in zit; zonder c gaat hij weg */
export function meeBak(c, dt, s, v = 0, stuur = 0) {
  if (!c) {
    if (mee) {
      mee = false;
      gebruik(null);
      B.kap.visible = false;
    }
    return null;
  }
  zorgBak();
  if (!mee) open = s.open;
  mee = true;
  gebruik(B, () => {});
  B.kap.visible = B.groep.visible = true;
  zetBak(c, dt, s, v, stuur);
  B.kap.updateMatrixWorld();
  return B.groep;
}
/** vast bouwen als er een bus aankomt, dan hapert het instappen niet; daarna staat hij uit tot je erin zit */
export function bouwBak() {
  if (B) return;
  zorgBak();
  B.kap.visible = false;
}
G.busBinnen = false;
/** uit de bus: ook aan te roepen bij het wisselen van spel, want een spel met een eigen camera vraagt busCam niet meer op */
G.busUit = () => {
  if (bus) {
    bus = null;
    G.busBinnen = false;
    gebruik(null);
    B.kap.visible = false;
  }
};
/** camera van de bus; geeft true terug als het beeld geregeld is */
G.busCam = (dt, cam, setFov) => {
  if (!inBus()) {
    G.busUit();
    return false;
  }
  const c = pl.car;
  zorgBak();
  if (bus !== c) {
    bus = c;
    zicht = pl.fp ? 0 : 3;
    open = 0;
  }
  if (pl.fp && zicht > 2) zicht = 0;
  else if (!pl.fp && zicht < 3) zicht = 3;
  const k = ZICHT[zicht][0],
    in_ = k === 'cabine' || k === 'reiziger';
  G.busBinnen = in_;
  B.kap.visible = in_;
  gebruik(in_ ? B : null, n => busStaat.knop?.(n));
  if (in_) B.groep.visible = true;
  if (in_) zetBak(c, dt, busStaat, pl.v, pl.steer || 0);
  else open = clamp(open + clamp(busStaat.open - open, -dt * 1.1, dt * 1.1), 0, 1);
  if (k === 'cabine' || k === 'reiziger') {
    B.kap.updateMatrixWorld();
    const q = STOEL[13];
    k === 'cabine' ? V.set(-0.62, 1.95, 1.58) : V.set(q[0] + 0.3, q[1] + 1.36, q[2] - 0.05);
    B.groep.localToWorld(V);
    cam.position.copy(V);
    cam.rotation.set(clamp(pl.pitch - (k === 'cabine' ? 0.33 : 0.05), -1.4, 1.2), pl.yaw, 0, 'YXZ');
    pl.show = false;
    setFov(cam, 70, dt);
    stapCabine(dt, cam, k === 'cabine');
    return true;
  }
  if (k === 'voor') {
    opBus(c, 0, -0.25, O);
    cam.position.set(O.x, O.y + 1.15, O.z);
    cam.rotation.set(clamp(pl.pitch, -0.5, 0.5), pl.yaw, 0, 'YXZ');
    pl.show = false;
    setFov(cam, 74, dt);
    return true;
  }
  if (k === 'achter') return false;
  pl.show = false;
  if (k === 'boven') {
    const u = c.h + 0.4;
    cam.position.set(c.x - Math.cos(u) * 26, c.y + 30, c.z + Math.sin(u) * 26);
    cam.lookAt(c.x + Math.cos(c.h) * 6, c.y, c.z - Math.sin(c.h) * 6);
    setFov(cam, 50, dt);
    return true;
  }
  if (!langs || Math.hypot(langs[0] - c.x, langs[2] - c.z) > 48) {
    const s = Math.random() < 0.5 ? 1 : -1;
    opBus(c, s * 4.5, -28, O);
    langs = [O.x, ground(O.x, O.z, c.y + 3).h + 4.6, O.z]; /* boven de heggen uit */
  }
  cam.position.set(...langs);
  cam.lookAt(c.x, c.y + 1.5, c.z);
  setFov(cam, clamp(64 - Math.hypot(langs[0] - c.x, langs[2] - c.z) * 0.6, 30, 64), dt);
  return true;
};
