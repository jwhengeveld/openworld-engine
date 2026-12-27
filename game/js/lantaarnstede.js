// Lantaarnstede: de straat duikt onder het Stadsplein door. Rechts de inrit van de parkeergarage onder het Stadhuis, links
// de glazen entree van fietsenstalling De Fietspomp, daarnaast een trap en een lift naar het plein.
import * as T from 'three';
import { G, addSeg } from './core.js';
import { GB, propMat, carColors } from './geo.js';
import { opTegel, straatvlak, straatkleur } from './world.js';
import { cars, makeCar } from './actors.js';
import { kies } from './wagens.js';
import { signMesh, bordTex } from './bordtekst.js';
import { Glaslift } from './glaslift.js';
import { bouwFietsenstalling, bouwBetaalautomaat, maakSlagboom } from './garage.js';

const X0 = 70.6, X1 = 87.7, ZV = -46.6, ZA = -24, Y0 = .93, Y1 = 4.8, PLAF = 4.15, GX = 80.9, TX = 94.2; // voorgevel, achterwand, straat, plein, plafond, scheiding garage en stalling, voet van de trap
const BETON = [.40, .39, .37], DONKER = [.17, .18, .19], STAAL = [.30, .32, .34], GEEL = [.92, .68, .03], WIT = [.80, .80, .78];

// de bestrating hoort bij de tegel en komt en gaat daarmee mee; dit moet dus klaarstaan voor de eerste tegel er is
opTegel.push(t => {
  if (t.ix || t.iy) return; const plein = straatkleur(t, 78, -39, 14), stoep = straatkleur(t, 90, -50, 5), weg = straatkleur(t, 78, -50, 2), gras = straatkleur(t, 85, -31, 10), v = (x0, x1, z0, z1, h, s) => ({ x0, x1, z0, z1, h, ...s });
  straatvlak(t, [v(X0, X1, ZV, -39.5, Y1, plein), v(84.5, X1, -39.5, -33.4, Y1, plein), v(84.5, X1, -33.4, -27.5, Y1 - .03, gras), v(84.5, X1, -27.5, -12, Y1 - .04, plein), v(X0, 72.6, -47.6, ZV, Y0, stoep), v(72.6, 80.4, -47.6, ZV, Y0 - .02, weg), v(80.4, TX, -47.6, ZV, Y0, stoep), v(X1, TX, ZV, -33.4, Y0, stoep)]);
});

export function bouwLantaarnstede(sc, binnenMat) {
  const b = new GB(), blok = (x0, x1, y0, y1, z0, z1) => b.at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).box(x1 - x0, y1 - y0, z1 - z0);
  // keermuur langs de Lantaarnstede, met de opening voor auto's en de glazen entree
  b.col(BETON).mat(.86); blok(X0 - .2, 72.6, .4, 4.75, ZV - .2, ZV + .2); blok(80.4, 81.6, .4, 4.75, ZV - .2, ZV + .2); blok(87.2, X1 + .2, .4, 4.75, ZV - .2, ZV + .2); blok(X0 - .2, X1 + .2, 4.05, 4.75, ZV - .22, ZV + .2);
  blok(X1, X1 + .25, .4, 4.75, ZV, -33.4); b.col([.52, .51, .48]).mat(.7); blok(X0 - .3, X1 + .32, 4.75, 4.9, ZV - .3, ZV + .3); blok(X1 - .08, X1 + .34, 4.75, 4.9, ZV + .3, -45.95); blok(X1 - .08, X1 + .34, 4.75, 4.9, -43.05, -40.75); blok(X1 - .08, X1 + .34, 4.75, 4.9, -37.55, -33.4);
  // hekwerk op de rand
  b.col(STAAL).mat(.4, .7); const hek = (x0, z0, x1, z1, y = 4.9) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 1.5)); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; b.at(x, y + .5, z).box(.05, 1, .05); } b.bar(x0, y + 1, z0, x1, y + 1, z1, .03); for (let k = 1; k < 5; k++) b.bar(x0, y + k * .19, z0, x1, y + k * .19, z1, .009, 4); addSeg([x0, z0, x1, z1, y - .6, y + 1], 'lantaarnstede'); };
  hek(X0, ZV, X1 + .1, ZV); hek(X1 + .1, ZV, X1 + .1, -45.95); hek(X1 + .1, -43.05, X1 + .1, -40.75); hek(X1 + .1, -37.55, X1 + .1, -33.4);
  // gele hoogtebalk aan kettingen, geel kader om de entree
  b.col(GEEL).mat(.5, .1); b.at(76.5, 3.35, ZV - .75).box(7, .22, .12); blok(81.6, 87.2, 3.62, 4.05, ZV - .3, ZV + .1); blok(81.6, 81.78, Y0, 3.62, ZV - .3, ZV + .1); blok(87.02, 87.2, Y0, 3.62, ZV - .3, ZV + .1); b.col([.06, .06, .06]); for (let k = 0; k < 7; k++) b.at(73.5 + k, 3.35, ZV - .815).box(.42, .23, .01); b.col(STAAL).mat(.4, .7); for (const x of [73.6, 79.4]) b.bar(x, 3.45, ZV - .75, x, 4.3, ZV - .25, .02);
  // glaspui: stijlen en een dubbele deur die open staat
  b.col([.10, .11, .12]).mat(.4, .6); for (const x of [81.8, 83.1, 84.4, 86.4, 87]) b.at(x, 2.27, ZV - .1).box(.07, 2.7, .1); b.at(84.4, 3.2, ZV - .1).box(5.2, .08, .1); b.at(82.9, .98, ZV - .1).box(2.4, .1, .1);
  // trap naar het plein, dicht aan de zijkanten, met leuningen
  const n = 22, L = TX - .4 - X1, zt = -39.15; b.col([.44, .45, .46]).mat(.55, .35); for (let i = 0; i < n; i++) { const h = Y1 - (Y1 - Y0) * (i + 1) / n + .175, x = X1 + L * (i + .5) / n; b.at(x, h - .02, zt).box(L / n + .03, .04, 3); b.at(x - L / n / 2 + .01, h - .1, zt).box(.02, .18, 3); } b.col([.93, .75, .1]).mat(.6); for (const i of [0, n - 1]) b.at(X1 + L * (i + .95) / n, Y1 - (Y1 - Y0) * (i + 1) / n + .18, zt).box(.05, .012, 3);
  b.col(STAAL).mat(.4, .7); for (const z of [zt - 1.55, zt + 1.55]) { b.bar(X1, Y1 - .12, z, TX - .4, Y0 + .05, z, .11, 4); b.bar(X1, Y1 + .95, z, TX - .4, Y0 + 1.1, z, .03); for (let i = 0; i <= 8; i++) { const u = i / 8; b.at(X1 + L * u, Y1 + (Y0 - Y1) * u + .5, z).box(.04, 1, .04); } addSeg([X1, z, TX - .4, z, Y0, 5.8], 'lantaarnstede'); } b.at(X1 + 2, 1.9, zt - 1.2).box(.16, 1.9, .16); b.at(X1 + 2, 1.9, zt + 1.2).box(.16, 1.9, .16);
  const buiten = new T.Mesh(b.build(), propMat()); buiten.castShadow = buiten.receiveShadow = true; sc.add(buiten);
  const ruit = new T.MeshStandardMaterial({ color: 0xaedbf0, transparent: true, opacity: .22, roughness: .05, depthWrite: false, side: T.DoubleSide }), glas = (x0, x1, y0, y1, z, dw) => { const m = new T.Mesh(new T.PlaneGeometry(x1 - x0, y1 - y0), ruit); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); if (dw) { m.rotation.y = Math.PI / 2; m.position.set(z, (y0 + y1) / 2, (x0 + x1) / 2); } sc.add(m); };
  glas(81.8, 84.4, 1, 3.6, ZV - .1); glas(84.4, 87, 3.2, 3.6, ZV - .1); glas(86.4, 87, 1, 3.2, ZV - .1); glas(ZV, ZA, Y0, PLAF, GX, 1);

  // binnen: vloer, plafond, wanden, kolommen, vakken en licht
  const d = new GB(), vak = (x0, x1, y0, y1, z0, z1) => d.at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).box(x1 - x0, y1 - y0, z1 - z0);
  d.col([.12, .125, .135]).mat(.6, .05); vak(X0, GX, Y0 - .2, Y0, ZV, ZA); d.col([.30, .31, .31]); vak(GX, X1, Y0 - .2, Y0 + .005, ZV, ZA); d.col([.26, .27, .28]).mat(.9); vak(X0, X1, PLAF, PLAF + .3, ZV + .2, ZA); d.col(WIT).mat(.85); vak(X0 - .1, X0 + .05, Y0, PLAF, ZV, ZA); vak(X0, X1, Y0, PLAF, ZA - .05, ZA + .1); vak(X1 - .05, X1 + .1, Y0, PLAF, ZV, ZA);
  d.col([.05, .24, .58]).mat(.7); vak(X0 + .05, X0 + .07, Y0, Y0 + 1.1, ZV, ZA); vak(X0, GX, Y0, Y0 + 1.1, ZA - .07, ZA - .05); d.col(DONKER).mat(.5, .4); for (let z = ZV; z <= ZA; z += 2.26) d.at(GX, (Y0 + PLAF) / 2, z).box(.07, PLAF - Y0, .07); d.at(GX, Y0 + 1.05, (ZV + ZA) / 2).box(.05, .06, ZA - ZV);
  d.col([1, .97, .9]).mat(.2, 0, 2.6); for (const x of [74, 78.6, 84.2]) for (let z = -44; z < -25; z += 4.4) d.at(x, PLAF - .05, z).box(.18, .06, 2.4);
  d.col([.9, .9, .88]).mat(.6); const vakken = []; for (let i = 0; i <= 6; i++) { const z = -41.5 + i * 2.6; d.at(X0 + 2.6, Y0 + .008, z).box(4.9, .012, .1); if (i < 6) vakken.push([X0 + 2.5, z + 1.3]); } d.col(GEEL); for (const z of [-43, -36, -29]) { d.at(78.3, Y0 + .008, z).box(.16, .012, 1.6); d.at(78.05, Y0 + .008, z + .75, 0, .7).box(.14, .012, .7); d.at(78.55, Y0 + .008, z + .75, 0, -.7).box(.14, .012, .7); }
  const binnen = new T.Mesh(d.build(), binnenMat); sc.add(binnen);
  vakken.forEach(([x, z], i) => { if (i !== 1 && i !== 4) { const type = kies(i * .37 % 1); cars.add(makeCar({ type, col: carColors[i * 5 % carColors.length], x, y: Y0, z, h: i % 3 ? 0 : Math.PI, state: 'park', home: true, id: i * .193 % .95 + .02 })); } });

  // borden
  const zet = (m, x, y, z, r = 0) => { m.position.set(x, y, z); m.rotation.y = r; sc.add(m); }; zet(signMesh(bordTex('#0b3f9e', '#ffffff', [['P  Stadhuis   max. 2,40 m', 78, 900, 70]], 1024, 122), 5.2, .62, .5), 76.5, 4.4, ZV - .24, Math.PI); zet(signMesh(bordTex('#e9ad08', '#14181f', [['De Fietspomp   gratis stallen', 78, 900, 74]], 1024, 128), 5.3, .66, .35), 84.4, 4.28, ZV - .31, Math.PI);
  maakSlagboom(sc, 73.2, Y0, -44.6, 0, 1); bouwBetaalautomaat(sc, 79.9, Y0, -25.2, Math.PI, 'Stadhuis');
  bouwFietsenstalling(sc, { x: 84.2, z: -38.4, y: Y0, w: 13, d: 5.6, rotY: Math.PI / 2, titel: 'De Fietspomp', sub: 'Gratis fietsenstalling', bikes: 16 });
  new Glaslift(sc, { x: X1 + 1.72, z: -44.5, rot: -Math.PI / 2, titel: 'Lift', sub: 'Stadsplein', lagen: [{ y: Y0, naam: 'Lantaarnstede', kort: '0', kant: -1 }, { y: Y1, naam: 'Stadsplein', kort: '1', kant: 1 }] });

  // waar je kunt lopen, en waar niet
  const zij = (x0, z0, x1, z1, y0 = .4, y1 = PLAF + .5) => addSeg([x0, z0, x1, z1, y0, y1], 'lantaarnstede'); zij(X0, ZV, 72.6, ZV); zij(80.4, ZV, 84.4, ZV); zij(86.4, ZV, X1, ZV); zij(X0, ZV, X0, ZA); zij(X0, ZA, X1, ZA); zij(X1, ZV, X1, ZA); zij(GX, ZV, GX, ZA); zij(X1 + .1, ZV, X1 + .1, -45.8, .4, 4.7); zij(X1 + .1, -43.2, X1 + .1, -33.4, .4, 4.2);
  G.plats.push({ x: (X0 + TX) / 2, z: -40.5, c: 1, s: 0, l: (TX - X0) / 2, w: 7.1, h: Y0, max: 2.9, cl: 5 }, { x: (X0 + X1) / 2, z: (ZA - 33.4) / 2, c: 1, s: 0, l: (X1 - X0) / 2, w: (ZA + 33.4) / 2, h: Y0, max: 2.9, cl: 1 },
    { x: (X0 + X1) / 2, z: (ZV - 39.5) / 2, c: 1, s: 0, l: (X1 - X0) / 2 + .2, w: (-39.5 - ZV) / 2, h: Y1, cl: 14 }, { x: 86.1, z: -27, c: 1, s: 0, l: 1.75, w: 15, h: Y1, cl: 14 }, { x: X1 + L / 2, z: zt, c: 1, s: 0, l: L / 2, w: 1.5, h: Y1, sl: Y0 - Y1, cl: 14 });
}
