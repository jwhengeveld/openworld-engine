// Parkeergarage P1 Cityplaza (ondergronds, 2 inritten met slagbomen, 4 kleurzones, betaalautomaten,
// 36 geparkeerde auto's, doorloop naar Dirk/Pets Place/Koepelhal-lift), werkende 2e glazen lift naar Markt,
// en de overdekte fietsenstallingen Cityplaza Zuid & De Fietspomp (Lantaarnstede).
import * as T from 'three';
import { G, patch, addSeg, clamp, lerp, ground } from './core.js';
import { GB, propMat, carColors } from './geo.js';
import { poles } from './props.js';
import { treeHash } from './nature.js';
import { cars, makeCar } from './actors.js';
import { kies } from './wagens.js';
import { things } from './life.js';
import { sfx } from './audio.js';
import { ui } from './ui.js';
import { inSpiegel } from './spiegel.js';

const Y_GAR = -1.55, Y_CEIL = 2.25, Y_MARKT = 2.75, PI = Math.PI;
const GX0 = -266, GX1 = -108, GZ0 = -112, GZ1 = -18;
const L2X = -175, L2Z = -72; // 2e glazen lift: P1 Garage <-> Markt / Cityplaza Zuid

export const garageInfo = {
  parkedCars: 0,
  bikesAdded: 0,
  ramps: [
    { naam: 'P1 Cityplaza (Schakelstede)', x: -125, z: -8, entryZ: 2 },
    { naam: 'P1 Cityplaza West (Weverstede)', x: -258, z: -7.5, entryZ: 3 },
  ],
  lift2: { x: L2X, z: L2Z, floor: -1, y: Y_GAR },
  fietsenstallingen: [
    { naam: 'Fietsenstalling Cityplaza Zuid', x: -111, z: -2.0, y: 0.96 },
    { naam: 'De Fietspomp (Lantaarnstede)', x: 104, z: -56, y: 0.86 },
  ],
};

let garageMat = null, barrierPivots = [];
let l2State = { floor: 0, y: Y_GAR, target: 0, moving: false, door: [0, 0], doorState: 'closed', doorT: 0, ride: null, rideT: 0, lastTxt: '' };
let l2Cab = null, l2Doors = [[], []], l2IndC = null, l2IndT = null;

function bordTex(bg, fg, lijnen, w = 512, h = 160, accent = null) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (accent) { g.fillStyle = accent; g.fillRect(0, 0, w, 12); g.fillRect(0, h - 12, w, 12); }
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  lijnen.forEach(([txt, px, wt, y, kl], i) => {
    g.font = `${wt} ${px}px Overpass, Arial, sans-serif`;
    g.fillStyle = kl || fg;
    const tw = g.measureText(txt).width;
    g.save(); g.translate(w / 2, y);
    if (tw > w - 36) g.scale((w - 36) / tw, 1);
    g.fillText(txt, 0, 0); g.restore();
  });
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function signMesh(tex, w, h, em = .55) {
  const m = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: em, roughness: .35, side: T.FrontSide })
  );
  m.castShadow = false;
  return m;
}

function maakSlagboom(sc, x, y, z, rotY, openDir = 1) {
  const g = new T.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  // behuizing
  const box = new GB().mat(.4, .35).col([.06, .30, .68]).at(0, .52, 0).box(.34, 1.04, .34);
  box.col([.14, .15, .16]).at(0, 1.07, 0).box(.38, .06, .38);
  const base = new T.Mesh(box.build(), propMat()); base.castShadow = true; g.add(base);
  // scharnierende rood-witte arm
  const piv = new T.Group();
  piv.position.set(0, .92, 0);
  const arm = new GB().mat(.35, .1);
  for (let i = 0; i < 8; i++) {
    arm.col(i & 1 ? [.92, .92, .92] : [.86, .06, .04]).at(openDir * (.22 + i * .36), 0, 0).box(.36, .085, .045);
  }
  arm.col([1, .15, .1]).mat(.2, 0, 2.2).at(openDir * 1.6, .05, 0).box(.24, .03, .05);
  piv.add(new T.Mesh(arm.build(), propMat()));
  g.add(piv);
  sc.add(g);
  barrierPivots.push({ piv, x, z, y, open: 0, openDir, ding: false });
}

function bouwKiosk(sc, x, y, z, rotY) {
  const b = new GB().mat(.38, .35).col([.12, .16, .22]).at(0, .65, 0).box(.52, 1.3, .42);
  b.col([.04, .48, .88]).mat(.25, 0, 1.1).at(0, .96, .215).box(.34, .22, .01);
  b.col([.10, .85, .36]).mat(.25, 0, 1.4).at(0, .68, .215).box(.22, .08, .01);
  const m = new T.Mesh(b.build(), propMat());
  m.position.set(x, y, z); m.rotation.y = rotY; m.castShadow = true;
  sc.add(m);
}

function bouwBetaalautomaat(sc, x, y, z, rotY, naam) {
  const b = new GB().mat(.38, .3).col([.05, .28, .66]).at(0, .85, 0).box(.68, 1.7, .46);
  b.col([.92, .94, .96]).at(0, 1.56, .235).box(.62, .22, .02);
  b.col([.06, .18, .36]).mat(.2, 0, 1.4).at(0, 1.16, .235).box(.44, .30, .015);
  b.col([.75, .78, .82]).mat(.4, .8).at(0, .78, .24).box(.48, .12, .03);
  const m = new T.Mesh(b.build(), garageMat);
  m.position.set(x, y, z); m.rotation.y = rotY;
  sc.add(m);
  poles.add({ x, z, y, r: .42 });
  things.push({
    x: x + Math.sin(rotY) * .9, z: z + Math.cos(rotY) * .9, r: 2.0,
    txt: () => `Parkeerticket betalen (${naam})`,
    go() { sfx.ok?.(); ui.toast('Kenteken herkend! Eerste 2 uur gratis parkeren bij Cityplaza.', 'park'); }
  });
}

function bouwParkeergarage(sc) {
  const b = new GB();
  // --- vloer (strak donker gevlinderd beton zodat witte vakken, gele pijlen & kleurzones knallen)
  b.col([.11, .12, .13]).mat(.62, .05).at((GX0 + GX1) / 2, Y_GAR - .08, (GZ0 + GZ1) / 2).box(GX1 - GX0, .16, GZ1 - GZ0);
  // rijbanen (donker asfaltachtig beton op z=-95, -65, -35)
  b.col([.075, .082, .092]).mat(.52, .04);
  for (const az of [-95, -65, -35]) b.at((GX0 + GX1) / 2, Y_GAR + .005, az).box(GX1 - GX0 - 4, .01, 7.6);
  // plafondplaat (gat van 2.8 x 2.8 rond Lift 2 op x=-175, z=-72; onderkant beton, bovenkant sluit aan op Markt 2.75 m)
  const ceilSlab = (x0, x1, z0, z1) => {
    const w = x1 - x0, d = z1 - z0;
    if (w < .1 || d < .1) return;
    b.col([.20, .21, .23]).mat(.88, 0).at((x0 + x1) / 2, Y_CEIL + .12, (z0 + z1) / 2).box(w, .24, d);
    b.col([.32, .32, .31]).mat(.82, 0).at((x0 + x1) / 2, Y_CEIL + .27, (z0 + z1) / 2).box(w, .06, d); // blijft onder het plein en de winkelvloer (2,75 m): op gelijke hoogte schemert het beton door de tegels heen
  };
  const h0 = L2X - 1.4, h1 = L2X + 1.4, k0 = L2Z - 1.4, k1 = L2Z + 1.4;
  ceilSlab(GX0, GX1, GZ0, k0);
  ceilSlab(GX0, GX1, k1, GZ1);
  ceilSlab(GX0, h0, k0, k1);
  ceilSlab(h1, GX1, k0, k1);
  // plafondbalken voor realistisch betonritme
  b.col([.28, .29, .31]).mat(.88, 0);
  for (let x = GX0 + 10; x < GX1; x += 12) {
    if (Math.abs(x - L2X) < 3.0) continue;
    b.at(x, Y_CEIL - .16, (GZ0 + GZ1) / 2).box(.48, .32, GZ1 - GZ0);
  }
  // felle lineaire TL LED-bakken langs de rijbanen
  b.col([1, .98, .92]).mat(.2, 0, 2.5);
  for (const az of [-95, -65, -35]) {
    for (let x = GX0 + 8; x < GX1 - 4; x += 10) {
      if (Math.abs(x - L2X) < 2.2 && Math.abs(az - L2Z) < 2.2) continue;
      b.at(x, Y_CEIL - .03, az).box(3.2, .05, .20);
    }
  }
  // omtrek-muren (openingen: P1 Schakelstede x=-129.5..-120.5, P1 Weverstede West x=-262..-254, kelderpassage x=-188..-180)
  const wall = (x0, z0, x1, z1) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = Math.abs(x1 - x0) || .38, d = Math.abs(z1 - z0) || .38;
    b.col([.38, .39, .41]).mat(.85, 0).at(cx, (Y_GAR + Y_CEIL) / 2, cz).box(w, Y_CEIL - Y_GAR, d);
    // gele/zwarte stootband onderaan muur
    b.col([.78, .62, .06]).mat(.6, 0).at(cx, Y_GAR + .55, cz).box(w + (w < 1 ? .04 : 0), .24, d + (d < 1 ? .04 : 0));
    addSeg([x0, z0, x1, z1, Y_GAR - .2, Y_CEIL + .2], 'garage');
  };
  wall(GX0, GZ0, GX0, GZ1);               // west
  wall(GX1, GZ0, GX1, GZ1);               // oost
  wall(GX0, GZ1, -262, GZ1);              // zuid uiterst links
  wall(-254, GZ1, -129.5, GZ1);           // zuid midden
  wall(-120.5, GZ1, GX1, GZ1);            // zuid rechts van Schakelstede-inrit
  wall(GX0, GZ0, -188, GZ0);              // noord links van kelder
  wall(-180, GZ0, GX1, GZ0);              // noord rechts van kelder (gesloten, geen Ringstede-inrit)

  // 4 kleurgecodeerde zones (A blauw, B groen, C oranje, D rood) met kolommen & stootbanden
  const ZONES = [
    { x0: -262, x1: -222, col: [.04, .34, .82], naam: 'A' },
    { x0: -222, x1: -182, col: [.08, .52, .26], naam: 'B' },
    { x0: -182, x1: -144, col: [.90, .35, .04], naam: 'C' },
    { x0: -144, x1: -108, col: [.76, .12, .12], naam: 'D' },
  ];
  const zoneCol = x => (ZONES.find(z => x >= z.x0 && x < z.x1) || ZONES[3]).col;
  for (let x = -250; x <= -118; x += 13) {
    if (Math.abs(x - L2X) < 4.5 || Math.abs(x + 184) < 4.0) continue;
    for (const pz of [-103, -80, -50, -27]) {
      const zc = zoneCol(x);
      b.col([.46, .47, .49]).mat(.78, 0).at(x, (Y_GAR + Y_CEIL) / 2, pz).box(.56, Y_CEIL - Y_GAR, .56);
      b.col(zc).mat(.45, .05).at(x, Y_GAR + 1.55, pz).box(.58, 1.35, .58);
      b.col([.86, .70, .05]).mat(.5, 0).at(x, Y_GAR + .45, pz).box(.59, .32, .59);
      b.col([.06, .06, .06]).mat(.5, 0).at(x, Y_GAR + .22, pz).box(.595, .14, .595);
      poles.add({ x, z: pz, y: Y_GAR, r: .42 });
    }
  }

  // witte parkeervakbelijning + gele pijlen + zebrapaden naar liften
  b.col([.82, .83, .82]).mat(.72, 0);
  const bayRows = [
    [-109.5, -101.5, -1], [-88.5, -80.5, 1],
    [-79.5, -71.5, -1], [-58.5, -50.5, 1],
    [-49.5, -41.5, -1], [-28.5, -20.5, 1],
  ];
  const freeBays = [];
  for (let rIdx = 0; rIdx < bayRows.length; rIdx++) {
    const [zA, zB] = bayRows[rIdx], zm = (zA + zB) / 2, zLen = Math.abs(zB - zA);
    for (let x = -256; x <= -120; x += 2.75) {
      if (Math.abs(x - L2X) < 5.5 || Math.abs(x + 184) < 5.0 || Math.abs(x + 112) < 6.0) continue;
      b.at(x, Y_GAR + .012, zm).box(.09, .01, 5.2);
      if (x + 2.75 <= -120 && Math.abs(x + 1.375 - L2X) >= 5.5 && Math.abs(x + 1.375 + 184) >= 5.0) {
        freeBays.push({ x: x + 1.375, z: zm, h: zA < -60 ? PI / 2 : -PI / 2, row: rIdx });
      }
    }
  }
  // gele richtingpijlen over de rijbanen
  b.col([.88, .72, .06]).mat(.6, 0);
  for (const az of [-95, -65, -35]) {
    for (let x = -246; x <= -124; x += 22) {
      b.at(x, Y_GAR + .014, az).box(3.0, .01, .26);
      b.at(x + 1.6, Y_GAR + .014, az - .45, 0, .78, 0).box(1.3, .01, .24);
      b.at(x + 1.6, Y_GAR + .014, az + .45, 0, -.78, 0).box(1.3, .01, .24);
    }
  }
  // zebrapad richting Lift 1 (Dirk / Koepelhal) en Lift 2 (Markt)
  b.col([.88, .89, .88]).mat(.65, 0);
  for (let i = -2; i <= 2; i++) {
    b.at(-184 + i * .9, Y_GAR + .015, -108).box(.48, .01, 2.8);
    b.at(L2X + i * .9, Y_GAR + .015, -68).box(.48, .01, 2.8);
  }

  // groene/rode bezettings-LED's boven parkeerrijen + ~36 echte geparkeerde auto's
  let spawned = 0;
  freeBays.forEach((bay, i) => {
    const busy = (i % 3 === 1 || i % 7 === 0) && spawned < 38;
    b.col(busy ? [.95, .08, .06] : [.06, .92, .24]).mat(.2, 0, 2.6).at(bay.x, Y_CEIL - .06, bay.z).box(.16, .06, .16);
    if (busy) {
      const type = kies((i * .37) % 1);
      const col = carColors[(i * 5) % carColors.length];
      cars.add(makeCar({ type, col, x: bay.x, y: Y_GAR, z: bay.z, h: bay.h, state: 'park', home: true, id: ((i * .193) % .95) + .02 }));
      spawned++;
    }
  });
  garageInfo.parkedCars = spawned;

  // --- Inrit 1: P1 Cityplaza aan Schakelstede (x=-125, z=+2 -> -18)
  const yS = ground(-125, 2, 1.8).h || 0.96;
  const r1Len = Math.hypot(20, yS - Y_GAR), r1Ang = Math.atan2(yS - Y_GAR, 20);
  b.col([.18, .19, .21]).mat(.58, .04).at(-125, (yS + Y_GAR) / 2 - .06, -8, -r1Ang, 0, 0).box(9.0, .14, r1Len);
  b.col([.86, .68, .06]).mat(.6, 0).at(-125, (yS + Y_GAR) / 2 + .02, -8, -r1Ang, 0, 0).box(.16, .02, r1Len - 1.5);
  for (const s of [-4.68, 4.68]) {
    b.col([.34, .36, .39]).mat(.68, .15).at(-125 + s, .6, -8).box(.36, 4.4, 20.6);
    b.col([.78, .62, .06]).mat(.5, 0).at(-125 + s * .94, .05, -8, -r1Ang, 0, 0).box(.12, .22, r1Len);
    addSeg([-125 + s, 2.2, -125 + s, -18.2, Y_GAR - .3, 3.2], 'garage');
  }
  // modern donkergrijs portaal zoals op Schakelstede Street View
  b.col([.20, .22, .25]).mat(.34, .58).at(-129.7, yS + 1.65, 1.8).box(.44, 3.7, .48).at(-120.3, yS + 1.65, 1.8).box(.44, 3.7, .48);
  b.col([.22, .24, .27]).mat(.34, .55).at(-125, yS + 3.28, 1.8).box(10.0, 1.18, .56);
  b.col([.92, .72, .05]).mat(.5, 0).at(-125, yS + 2.30, -1.2).box(8.8, .20, .14); // hoogtebalk 2,10m

  // --- Inrit 2: P1 Cityplaza West aan Weverstede (x=-258, z=+3 -> -18)
  const yW = ground(-258, 3, 1.8).h || 1.22;
  const r2Len = Math.hypot(21, yW - Y_GAR), r2Ang = Math.atan2(yW - Y_GAR, 21);
  b.col([.18, .19, .21]).mat(.58, .04).at(-258, (yW + Y_GAR) / 2 - .06, -7.5, -r2Ang, 0, 0).box(8.0, .14, r2Len);
  b.col([.86, .68, .06]).mat(.6, 0).at(-258, (yW + Y_GAR) / 2 + .02, -7.5, -r2Ang, 0, 0).box(.16, .02, r2Len - 1.5);
  for (const s of [-4.18, 4.18]) {
    b.col([.38, .39, .41]).mat(.78, .05).at(-258 + s, .6, -7.5).box(.36, 4.4, 21.6);
    b.col([.78, .62, .06]).mat(.5, 0).at(-258 + s * .94, .05, -7.5, -r2Ang, 0, 0).box(.12, .22, r2Len);
    addSeg([-258 + s, 3.2, -258 + s, -18.2, Y_GAR - .3, 3.2], 'garage');
  }
  b.col([.08, .14, .24]).mat(.4, .5).at(-262.2, yW + 1.65, 2.8).box(.42, 3.6, .42).at(-253.8, yW + 1.65, 2.8).box(.42, 3.6, .42);
  b.col([.06, .28, .66]).mat(.35, .25).at(-258, yW + 3.28, 2.8).box(8.9, 1.12, .52);
  b.col([.92, .72, .05]).mat(.5, 0).at(-258, yW + 2.30, -.2).box(7.8, .20, .14);

  // donkere tunnel-latei boven de inritten zodat het plafond niet direct als losse balkjes zichtbaar is
  b.col([.14, .15, .17]).mat(.55, .15).at(-125, yS + 1.45, -18.0).box(9.1, 1.35, .45);
  b.col([.14, .15, .17]).mat(.55, .15).at(-258, yW + 1.45, -18.0).box(8.1, 1.35, .45);

  const mesh = new T.Mesh(b.build(), garageMat);
  mesh.receiveShadow = false; mesh.castShadow = false;
  sc.add(mesh);

  // Portaalborden (scherp CanvasTexture, FrontSide zodat tekst nooit gespiegeld verschijnt)
  const s1 = signMesh(bordTex('#0b3f9e', '#ffffff', [
    ['P1  CITYPLAZA', 54, 900, 56],
    ['MAX 2,10 m   ·   VRIJ', 30, 700, 114, '#7ef5a2'],
  ], 640, 160, '#ffd24a'), 9.2, 1.10, .65);
  s1.position.set(-125, yS + 3.28, 2.11); sc.add(s1);
  const s1b = signMesh(bordTex('#0b3f9e', '#ffffff', [['UITRIT  →  SCHAKELSTEDE', 38, 800, 82]], 640, 160, '#ffd24a'), 8.8, .95, .5);
  s1b.position.set(-125, yS + 3.28, 1.49); s1b.rotation.y = PI; sc.add(s1b);

  const s2 = signMesh(bordTex('#0b3f9e', '#ffffff', [
    ['P1  CITYPLAZA WEST', 48, 900, 56],
    ['WEVERSTEDE   ·   2,10 m', 28, 700, 114, '#7ef5a2'],
  ], 640, 160, '#ffd24a'), 8.4, 1.04, .65);
  s2.position.set(-258, yW + 3.28, 3.09); sc.add(s2);
  const s2b = signMesh(bordTex('#0b3f9e', '#ffffff', [['UITRIT  →  WEVERSTEDE', 38, 800, 82]], 640, 160, '#ffd24a'), 8.0, .95, .5);
  s2b.position.set(-258, yW + 3.28, 2.51); s2b.rotation.y = PI; sc.add(s2b);

  // Richtingborden binnen de garage
  const dirLift = signMesh(bordTex('#0b5ed7', '#ffffff', [['↑  CITYPLAZA  ·  DIRK  ·  LIFT', 34, 800, 62]], 560, 110), 4.6, .75, .6);
  dirLift.position.set(-184, 2.02, -111.7); sc.add(dirLift);
  const dirExit = signMesh(bordTex('#198754', '#ffffff', [['UITGANG  →  SCHAKELSTEDE', 34, 800, 62]], 560, 110), 4.6, .75, .6);
  dirExit.position.set(-125, 1.85, -18.5); dirExit.rotation.y = PI; sc.add(dirExit);

  // Zone-bordjes A/B/C/D
  for (const z of ZONES) {
    const hex = '#' + new T.Color(...z.col).getHexString();
    const zm = signMesh(bordTex(hex, '#ffffff', [[`ZONE ${z.naam}`, 68, 900, 80]], 256, 160), 1.6, .95, .45);
    zm.position.set((z.x0 + z.x1) / 2, 1.9, -65); sc.add(zm);
  }

  // Slagbomen & kaartlezers bij beide inritten
  maakSlagboom(sc, -128.9, -.95, -14.2, 0, 1);
  maakSlagboom(sc, -121.1, -.95, -14.2, 0, -1);
  bouwKiosk(sc, -129.0, -1.05, -13.3, 0);
  bouwKiosk(sc, -121.0, -1.05, -13.3, PI);

  maakSlagboom(sc, -261.4, -.95, -14.2, 0, 1);
  maakSlagboom(sc, -254.6, -.95, -14.2, 0, -1);
  bouwKiosk(sc, -261.5, -1.05, -13.3, 0);

  // 2 interactieve betaalautomaten nabij de liften
  bouwBetaalautomaat(sc, -181.2, Y_GAR, -109.6, 0, 'Koepelhal-lift');
  bouwBetaalautomaat(sc, -178.1, Y_GAR, -72.0, PI / 2, 'Lift Markt');

  // Rij- en loopvlakken in G.plats (let op: `cl` i.p.v. `c` zodat cosinus c=0 behouden blijft!)
  G.plats.push(
    { x: (GX0 + GX1) / 2, z: (GZ0 + GZ1) / 2, c: 1, s: 0, l: (GX1 - GX0) / 2, w: (GZ1 - GZ0) / 2, h: Y_GAR, max: 1.9, cl: 1 },
    { x: -184, z: -112.5, c: 1, s: 0, l: 4.5, w: 1.5, h: Y_GAR, max: 1.9, cl: 14 },
    { x: -125, z: -8, c: 0, s: -1, l: 10, w: 4.5, h: yS, sl: Y_GAR - yS, max: 2.2, cl: 1 },
    { x: -258, z: -7.5, c: 0, s: -1, l: 10.5, w: 4.0, h: yW, sl: Y_GAR - yW, max: 2.2, cl: 1 },
  );
}

// ---------- Lift 2: glazen lift tussen Parkeergarage P1 (-1.55 m) en Markt/Cityplaza (2.75 m)
function bouwLift2(sc) {
  const g = new T.Group();
  g.position.set(L2X, 0, L2Z);
  const b = new GB().mat(.35, .75).col([.14, .16, .20]);
  const r = 1.28, topY = Y_MARKT + 3.15;
  for (const sx of [-r, r]) for (const sz of [-r, r]) {
    b.at(sx, (Y_GAR + topY) / 2, sz).box(.14, topY - Y_GAR, .14);
  }
  for (const hy of [Y_GAR + .06, Y_MARKT + .04, topY]) {
    for (const sz of [-r, r]) b.at(0, hy, sz).box(r * 2 + .14, .12, .14);
    for (const sx of [-r, r]) b.at(sx, hy, 0).box(.14, .12, r * 2 + .14);
  }
  b.col([.06, .28, .66]).mat(.38, .2).at(0, topY + .38, 0).box(r * 2 + .32, .72, r * 2 + .32);
  const shaft = new T.Mesh(b.build(), propMat()); shaft.castShadow = true; shaft.receiveShadow = true;
  g.add(shaft);

  // glaspanelen rondom de schacht
  const glassMat = new T.MeshStandardMaterial({ color: 0xaedbf0, transparent: true, opacity: .26, roughness: .05, metalness: .1, depthWrite: false, side: T.DoubleSide });
  for (const [px, pz, ry, w] of [[0, -r, 0, r * 2], [-r, 0, PI / 2, r * 2], [r, 0, PI / 2, r * 2]]) {
    const p = new T.Mesh(new T.PlaneGeometry(w, topY - Y_GAR), glassMat);
    p.position.set(px, (Y_GAR + topY) / 2, pz); p.rotation.y = ry;
    g.add(p);
  }
  // botsing op 3 zijden (+ opening op z = +r)
  addSeg([L2X - r, L2Z - r, L2X + r, L2Z - r, Y_GAR - .2, topY], 'lift2');
  addSeg([L2X - r, L2Z - r, L2X - r, L2Z + r, Y_GAR - .2, topY], 'lift2');
  addSeg([L2X + r, L2Z - r, L2X + r, L2Z + r, Y_GAR - .2, topY], 'lift2');

  // borden op dak + vloerindicator
  const sRoof = signMesh(bordTex('#0b3f9e', '#ffffff', [['LIFT  ·  P1 GARAGE', 44, 900, 48], ['CITYPLAZA  /  MARKT', 26, 700, 102, '#ffd24a']], 512, 136), 2.75, .64, .65);
  sRoof.position.set(0, topY + .38, r + .17); g.add(sRoof);
  const sRoofB = sRoof.clone(); sRoofB.position.z = -(r + .17); sRoofB.rotation.y = PI; g.add(sRoofB);

  l2IndC = document.createElement('canvas'); l2IndC.width = 128; l2IndC.height = 56;
  l2IndT = new T.CanvasTexture(l2IndC); l2IndT.colorSpace = T.SRGBColorSpace;
  const indM = new T.MeshBasicMaterial({ map: l2IndT });
  for (const fy of [Y_GAR, Y_MARKT]) {
    const ind = new T.Mesh(new T.PlaneGeometry(.42, .18), indM);
    ind.position.set(0, fy + 2.38, r + .09); g.add(ind);
  }

  // bewegende cabine
  l2Cab = new T.Group();
  l2Cab.position.set(0, Y_GAR, 0);
  const cb = new GB().mat(.35, .65).col([.56, .58, .60]).at(0, .05, 0).box(2.26, .10, 2.26);
  cb.at(0, 2.24, 0).box(2.26, .10, 2.26);
  cb.col([1, .95, .84]).mat(.25, 0, 2.8).at(0, 2.18, 0).box(1.5, .03, 1.5);
  cb.col([.35, .38, .42]).mat(.3, .8).at(-1.08, 1.15, 0).box(.08, 2.2, 2.22).at(1.08, 1.15, 0).box(.08, 2.2, 2.22).at(0, 1.15, -1.08).box(2.22, 2.2, .08);
  l2Cab.add(new T.Mesh(cb.build(), garageMat));
  g.add(l2Cab);

  // schuifdeuren op beide verdiepingen (z = +r)
  const dGeo = new GB().mat(.28, .85).col([.62, .64, .66]).at(0, 1.1, 0).box(.62, 2.2, .05).build();
  [Y_GAR, Y_MARKT].forEach((fy, idx) => {
    for (const s of [-1, 1]) {
      const dm = new T.Mesh(dGeo, propMat());
      dm.position.set(s * .32, fy, r + .02);
      g.add(dm);
      l2Doors[idx].push({ m: dm, s });
    }
  });
  sc.add(g);
  updateL2Ind();
}

function updateL2Ind() {
  if (!l2IndC) return;
  const fTxt = l2State.floor === 0 ? '-1' : '0';
  const arr = l2State.moving ? (l2State.target > l2State.floor ? ' ▲' : ' ▼') : '';
  const txt = fTxt + arr;
  if (txt === l2State.lastTxt) return;
  l2State.lastTxt = txt;
  const ctx = l2IndC.getContext('2d');
  ctx.fillStyle = '#080b10'; ctx.fillRect(0, 0, 128, 56);
  ctx.fillStyle = '#ff922b'; ctx.font = '700 40px Overpass, Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(txt, 64, 30);
  l2IndT.needsUpdate = true;
}

export function garageLiftThing(pl) {
  if (pl.lift === 'g') return { t: 'wacht', txt: l2State.moving ? 'Lift rijdt...' : 'Uitstappen' };
  if (pl.lift) return null;
  for (const [idx, fy] of [[0, Y_GAR], [1, Y_MARKT]]) {
    if (Math.abs(pl.y - fy) > 1.2) continue;
    if (Math.hypot(pl.x - L2X, pl.z - (L2Z + 2.15)) < 1.9) {
      const dest = idx === 0 ? 'Cityplaza / Markt (0)' : 'Parkeergarage P1 (-1)';
      return { t: 'ding', o: { go: () => startL2Ride(idx) }, txt: `Lift naar ${dest}` };
    }
  }
  return null;
}

function startL2Ride(fromIdx) {
  l2State.target = fromIdx === 0 ? 1 : 0;
  l2State.floor = fromIdx;
  l2State.y = fromIdx === 0 ? Y_GAR : Y_MARKT;
  l2State.moving = false;
  l2State.doorState = 'open';
  l2State.doorT = 0;
  l2State.ride = 'enter';
  l2State.rideT = 0;
  const pl = G.pl;
  pl.lift = 'g';
  pl.vx = pl.vz = pl.vy = 0;
  sfx.liftdeur?.();
}

export function garageLiftStep(dt, pl) {
  l2State.rideT += dt;
  pl.vx = pl.vz = pl.vy = 0; pl.air = 0;
  const y0 = l2State.floor === 0 ? Y_GAR : Y_MARKT;
  const y1 = l2State.target === 0 ? Y_GAR : Y_MARKT;
  if (l2State.ride === 'enter') {
    const t = clamp(l2State.rideT / .9, 0, 1);
    pl.z = lerp(L2Z + 2.1, L2Z, t);
    pl.x = lerp(pl.x, L2X, t);
    pl.y = y0 + .06;
    pl.vis = 1.6; pl.ph += dt * 5;
    if (t >= 1) { l2State.ride = 'move'; l2State.rideT = 0; l2State.moving = true; l2State.doorState = 'closed'; sfx.lift?.(); updateL2Ind(); }
  } else if (l2State.ride === 'move') {
    const t = clamp(l2State.rideT / 2.2, 0, 1), k = t * t * (3 - 2 * t);
    l2State.y = lerp(y0, y1, k);
    pl.x = L2X; pl.z = L2Z; pl.y = l2State.y + .06; pl.vis = 0;
    if (l2Cab) l2Cab.position.y = l2State.y;
    if (t >= 1) { l2State.floor = l2State.target; l2State.moving = false; l2State.ride = 'exit'; l2State.rideT = 0; l2State.doorState = 'open'; sfx.lift?.(); sfx.liftdeur?.(); updateL2Ind(); }
  } else if (l2State.ride === 'exit') {
    const t = clamp(l2State.rideT / .9, 0, 1);
    pl.z = lerp(L2Z, L2Z + 2.4, t);
    pl.y = y1 + .02;
    pl.vis = 1.6; pl.ph += dt * 5;
    if (t >= 1) { l2State.ride = null; pl.lift = 0; pl.camWeg = 1; l2State.doorState = 'closed'; ui.toast(l2State.floor === 0 ? 'Parkeergarage P1 (-1)' : 'Cityplaza / Markt (0)', 'lift2'); }
  }
}

// ---------- Overdekte Fietsenstallingen (Cityplaza Zuid & De Fietspomp aan Lantaarnstede)
function bouwFietsenstalling(sc, cfg) {
  const { x, z, y, w, d, rotY, titel, sub, bikes } = cfg;
  const g = new T.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const b = new GB();

  // strakke betonnen vloerplaat + gele fietsgeleiding
  b.col([.26, .27, .28]).mat(.65, .04).at(0, .03, 0).box(w, .06, d);
  // stalen kolommen
  b.col([.14, .16, .20]).mat(.38, .75);
  for (const sx of [-w / 2 + .25, 0, w / 2 - .25]) {
    for (const sz of [-d / 2 + .25, d / 2 - .25]) {
      b.at(sx, 1.55, sz).box(.16, 3.1, .16);
    }
  }
  // houten lattenplafond + overkapping + LED-strips
  b.col([.46, .30, .16]).mat(.68, 0).at(0, 3.04, 0).box(w + .4, .08, d + .4);
  b.col([.18, .20, .24]).mat(.42, .65).at(0, 3.16, 0).box(w + .5, .18, d + .5);
  b.col([1, .97, .88]).mat(.2, 0, 2.4);
  for (const sz of [-d * .22, d * .22]) b.at(0, 2.98, sz).box(w - 1.4, .04, .16);

  // dubbellaags Nederlandse fietsenrekken (stalen wielgoten + rode bovenhendels)
  const rekRows = d >= 9 ? [-d / 2 + 1.5, d / 2 - 2.3] : [-d / 2 + 1.5];
  for (let ri = 0; ri < rekRows.length; ri++) {
    const rz = rekRows[ri], dir = ri === 0 ? 1 : -1;
    const xEnd = ri === 0 ? w / 2 - 3.0 : w / 2 - 1.6;
    const xStart = ri === 0 ? -w / 2 + 1.6 : -w / 2 + 2.6;
    for (let rx = xStart; rx <= xEnd; rx += 1.05) {
      b.col([.52, .54, .56]).mat(.35, .82);
      b.at(rx, .20, rz).box(.08, .34, 1.75);      // ondergoot
      b.at(rx, 1.38, rz).box(.08, .08, 1.75);     // bovengoot
      b.at(rx, .79, rz - .80 * dir).box(.06, 1.24, .06);
      b.at(rx, .79, rz + .62 * dir).box(.06, 1.24, .06);
      b.col([.86, .14, .10]).mat(.35, .15).at(rx, 1.36, rz + .92 * dir).box(.14, .06, .08); // rode hendel
    }
  }

  // kluisjes & e-bike laadpalen
  b.col([.12, .26, .48]).mat(.42, .45).at(w / 2 - .55, .95, -d / 2 + 1.2).box(.65, 1.9, 1.9);
  b.col([.18, .22, .26]).mat(.4, .5).at(-w / 2 + .55, .85, -d / 2 + .7).box(.32, 1.7, .32);
  b.col([.12, .92, .32]).mat(.2, 0, 2.6).at(-w / 2 + .72, 1.35, -d / 2 + .7).box(.04, .12, .12);

  // interactieve Fietspomp-zuil
  b.col([.06, .44, .76]).mat(.35, .3).at(-w / 2 + 1.4, .65, d / 2 - .65).box(.24, 1.3, .22);
  b.col([.92, .72, .05]).mat(.3, 0, 1.2).at(-w / 2 + 1.4, 1.18, d / 2 - .53).box(.18, .12, .02);

  const m = new T.Mesh(b.build(), garageMat);
  m.castShadow = true; m.receiveShadow = true;
  g.add(m);

  // glazen achter- en zijwanden
  const glM = new T.MeshStandardMaterial({ color: 0xb6d8ea, transparent: true, opacity: .24, roughness: .08, depthWrite: false, side: T.DoubleSide });
  const backG = new T.Mesh(new T.PlaneGeometry(w, 2.9), glM);
  backG.position.set(0, 1.5, -d / 2 + .08); g.add(backG);

  // verlicht dakbord op alle vier de zijden zodat de stalling vanuit elke aanrijrichting herkenbaar is
  const sTex = bordTex('#0b5e40', '#ffffff', [[titel, 50, 900, 56], [sub, 26, 700, 114, '#b8ffd6']], 640, 152, '#ffd24a');
  const sZ = signMesh(sTex, Math.min(w - 1, 7.6), .95, .65);
  sZ.position.set(0, 3.22, d / 2 + .27); g.add(sZ);
  const sZb = sZ.clone(); sZb.position.z = -(d / 2 + .27); sZb.rotation.y = PI; g.add(sZb);
  const sX = signMesh(sTex, Math.min(d - 1, 7.6), .95, .65);
  sX.position.set(w / 2 + .27, 3.22, 0); sX.rotation.y = PI / 2; g.add(sX);
  const sXb = sX.clone(); sXb.position.x = -(w / 2 + .27); sXb.rotation.y = -PI / 2; g.add(sXb);

  sc.add(g);

  // echte meeneembare fietsen in G.bikeScatter
  if (G.bikeScatter) {
    const BC = [[.05, .06, .08], [.28, .04, .04], [.04, .16, .34], [.06, .28, .16], [.42, .44, .46], [.68, .48, .06]];
    const co = Math.cos(rotY), si = Math.sin(rotY);
    for (let i = 0; i < bikes; i++) {
      const ri = rekRows.length > 1 ? i % 2 : 0;
      const col = Math.floor(i / rekRows.length);
      const xStart = ri === 0 ? -w / 2 + 1.6 : -w / 2 + 2.6;
      const xSpan = Math.max(4, Math.floor((w - (ri === 0 ? 4.4 : 4.0)) / 1.05));
      const lx = xStart + (col % xSpan) * 1.05;
      const dir = ri === 0 ? 1 : -1;
      const lz = rekRows[ri] + (Math.floor(col / xSpan) ? .82 * dir : .12 * dir);
      const wx = x + lx * co + lz * si, wz = z - lx * si + lz * co;
      G.bikeScatter.add([wx, y + .06, wz, rotY + (dir > 0 ? PI / 2 : -PI / 2), 1, BC[i % BC.length]]);
      garageInfo.bikesAdded++;
    }
    G.bikeScatter.x = 1e9;
  }

  // interactieve Fietspomp
  const co = Math.cos(rotY), si = Math.sin(rotY);
  const plx = -w / 2 + 1.4, plz = d / 2 - .65;
  const px = x + plx * co + plz * si, pz = z - plx * si + plz * co;
  things.push({
    x: px, z: pz, r: 2.0,
    txt: () => 'Banden oppompen (Fietspomp)',
    go() {
      sfx.spray?.();
      G.pl.boost = 90;
      ui.toast('Banden op 4,5 bar! Je fietst en sprint nu extra licht.', 'pomp');
    }
  });
}

function ruimInritObstakels() {
  const zones = [
    { x: -125, z: -8, rx: 5.8, rz: 12.5 },    // P1 Schakelstede inrit
    { x: -258, z: -7.5, rx: 5.2, rz: 13.0 },  // P1 Weverstede West inrit
    { x: -111, z: -2.0, rx: 5.8, rz: 2.9 },   // Fietsenstalling Cityplaza Zuid (blinde gevel oost van P1)
    { x: 104, z: -56, rx: 5.8, rz: 4.4 },     // De Fietspomp (Lantaarnstede)
  ];
  const inZone = (x, z) => zones.some(o => Math.abs(x - o.x) < o.rx && Math.abs(z - o.z) < o.rz);
  for (const s of G.scatters || []) {
    if (s === G.bikeScatter) continue;
    let dirty = false;
    for (const o of zones) {
      s.near(o.x, o.z, Math.hypot(o.rx, o.rz) + 2, q => { if (inZone(q[0], q[2])) { q.uit = 1; dirty = true; } });
    }
    if (dirty) s.x = 1e9;
  }
  if (G.bikeScatter) {
    let bd = false;
    for (const o of zones) {
      G.bikeScatter.near(o.x, o.z, Math.hypot(o.rx, o.rz) + 2, q => { if (inZone(q[0], q[2])) { q.uit = 1; bd = true; } });
    }
    if (bd) G.bikeScatter.x = 1e9;
  }
  const wegP = [];
  for (const o of zones) {
    poles.near(o.x, o.z, Math.hypot(o.rx, o.rz) + 2, p => { if (!p.breek && inZone(p.x, p.z) && p.r > .2) wegP.push(p); });
  }
  for (const p of wegP) poles.del(p);
  const wegT = [];
  for (const o of zones) {
    treeHash?.near?.(o.x, o.z, Math.hypot(o.rx, o.rz) + 1.5, tr => { if (inZone(tr.x, tr.z)) wegT.push(tr); });
  }
  for (const tr of wegT) treeHash.del(tr);
}

export function buildGarage(sc) {
  garageMat = patch(new T.MeshStandardMaterial({ vertexColors: true }), {
    key: 'garage', snow: '0.', envK: '.06',
    vHead: 'attribute vec3 aRM; varying vec3 vRM;',
    vBegin: 'vRM=aRM;',
    fHead: 'varying vec3 vRM;',
    fRough: 'roughnessFactor=vRM.x;',
    fEmis: 'metalnessFactor=vRM.y; totalEmissiveRadiance+=vColor.rgb*(vRM.z>.5?vRM.z:0.)+diffuseColor.rgb*.34;'
  });

  ruimInritObstakels();
  bouwParkeergarage(sc);
  bouwLift2(sc);

  const yFZ = ground(-111, -2.0, 2.0).h || 0.96;
  const yFP = ground(104, -56, 2.0).h || 0.86;
  garageInfo.fietsenstallingen[0].y = yFZ;
  garageInfo.fietsenstallingen[1].y = yFP;

  bouwFietsenstalling(sc, {
    x: -111, z: -2.0, y: yFZ, w: 10.5, d: 4.2, rotY: 0,
    titel: 'FIETSENSTALLING CITYPLAZA',
    sub: 'GRATIS  ·  OVERDEKT  ·  E-BIKE LADEN',
    bikes: 14,
  });
  bouwFietsenstalling(sc, {
    x: 104, z: -56, y: yFP, w: 10.0, d: 7.2, rotY: -0.28,
    titel: 'DE FIETSPOMP',
    sub: 'LANTAARNSTEDE  ·  STADSHUIS',
    bikes: 14,
  });
  inSpiegel(l2Cab);
}

export function updateGarage(dt, pl) {
  // automatische slagbomen gaan soepel open als speler of auto in de buurt is
  for (const b of barrierPivots) {
    let want = 0;
    if (Math.hypot(pl.x - b.x, pl.z - b.z) < 11) want = 1;
    if (!want) {
      cars.near(b.x, b.z, 9, c => { if (c.state === 'ai' || c.state === 'cop' || c.driven) want = 1; });
    }
    if (want && !b.ding && b.open < .2) { b.ding = true; sfx.tick?.(); }
    if (!want) b.ding = false;
    b.open = lerp(b.open, want, 1 - Math.exp(-dt * 4.5));
    b.piv.rotation.z = b.openDir * b.open * 1.36;
  }

  // Lift 2 deuren soepel openen/sluiten
  for (let i = 0; i < 2; i++) {
    const want = l2State.doorState === 'open' && l2State.floor === i ? 1 : 0;
    l2State.door[i] = lerp(l2State.door[i], want, 1 - Math.exp(-dt * 5.0));
    for (const d of l2Doors[i]) d.m.position.x = d.s * (.32 + l2State.door[i] * .62);
  }
}
