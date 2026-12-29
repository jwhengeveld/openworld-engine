// Leuke dingen om te vinden in de stad: brandkranen, een wensfontein, dinosaurussen en een spuiterij. Wat groter is, staat in extra/.
import { STAD, wijkvak } from '../engine/kern/stad.js';
import * as T from 'three';
import { G, ground, collide } from '../engine/kern/core.js';
import { GB, Scatter, propMat } from '../engine/bouw/geo.js';
import { poles } from '../engine/wereld/props.js';
import { nearest, CARS } from '../engine/wereld/net.js';
import { pl } from '../engine/speler/player.js';
import { things } from '../engine/leven/life.js';
import { S, addMoney } from '../engine/kern/voortgang.js';
import { ui } from '../engine/kern/melding.js';
import { sfx } from '../engine/geluid/audio.js';
import { splash, puff } from '../engine/effect/fx.js';
import { resetPolitie } from './actie/politie.js';
import { bouwPraat, stapPraat } from './praat/praat.js';
import { postNieuws, stapNieuws } from './extra/nieuws.js';
import { bouwVuurwerk, stapVuurwerk } from './extra/vuurwerk.js';
import { bouwTaxi, stapTaxi } from './extra/taxi.js';
import { bouwVaten, stapVaten } from './extra/vaten.js';
import { lakKleur, vastTik } from './extra/garage.js';
import { stapDrift } from './extra/drift.js';
import { bouwGrap, stapGrap } from './grap/grap.js';
import { bouwSpul } from './spul/index.js';
import { bouwOmgeving } from './omgeving/index.js';
import { bouwReizen } from './reizen/index.js';
export { postNieuws } from './extra/nieuws.js';
export { LOOKS, volgendeLook, lakKleur, autoHerstel } from './extra/garage.js';
export { activeTaxi, startTaxi, stopTaxi } from './extra/taxi.js';
export { startVuurwerk } from './extra/vuurwerk.js';
export { vaten, spawnDerbyVaten, clearDerbyVaten } from './extra/vaten.js';

export const $ = i => document.getElementById(i);
export const pick = a => a[(Math.random() * a.length) | 0];

export let scene = null;
export const brandkranen = [];
export const dinos = [];
export let spuitPlek = null;
let fonteinPos = null;

// ---- 6. BOUWEN VAN ALLE EXTRA 3D-OBJECTEN
/** rode brandkranen op straathoeken */
function bouwBrandkranen(sc) {
  const hGeo = new GB()
    .mat(0.42, 0.35)
    .col([0.82, 0.06, 0.04])
    .at(0, 0.38, 0)
    .cyl(0.14, 0.18, 0.76, 10)
    .at(0, 0.79, 0)
    .sph(0.15, 10, 8)
    .col([0.9, 0.9, 0.9])
    .at(0.16, 0.52, 0, 0, 0, Math.PI / 2)
    .cyl(0.06, 0.06, 0.12, 8)
    .at(-0.16, 0.52, 0, 0, 0, Math.PI / 2)
    .cyl(0.06, 0.06, 0.12, 8)
    .build();
  const hItems = [];
  const hSpots = STAD.brandkranen || [];
  for (const [hx, hz] of hSpots) {
    const q = nearest(hx, hz, CARS, 60);
    if (!q) continue;
    const nx = -Math.sin(q.h),
      nz = -Math.cos(q.h);
    const x = q.x + nx * 4.4,
      z = q.z + nz * 4.4;
    if (collide({ x, z }, 0.6, ground(x, z).h)) continue;
    const y = ground(x, z).h;
    const item = [x, y, z, q.h, 1];
    hItems.push(item);
    const bk = { x, y, z, item, jet: null, burstT: 0 };
    brandkranen.push(bk);
  }
  const hSc = new Scatter(sc, hGeo, hItems, { R: 180, cap: 60 });
  const jetGeo = new T.CylinderGeometry(0.38, 0.12, 9, 10, 1, true).translate(0, 4.5, 0);
  const jetMat = new T.MeshBasicMaterial({
    color: 0x9fe0ff,
    transparent: true,
    opacity: 0.52,
    side: T.DoubleSide,
    depthWrite: false,
  });
  for (const bk of brandkranen) {
    poles.add({
      x: bk.x,
      z: bk.z,
      y: bk.y,
      r: 0.2,
      breek: { soort: 'brandkraan', sc: hSc, item: bk.item, h: bk.item[3], geo: hGeo },
    });
    bk.jet = new T.Mesh(jetGeo, jetMat);
    bk.jet.position.set(bk.x, bk.y, bk.z);
    bk.jet.visible = false;
    sc.add(bk.jet);
  }
  G.onBrandkraan = o => {
    const bk = brandkranen.find(b => Math.hypot(b.x - o.x, b.z - o.z) < 1);
    if (!bk || bk.burstT > 0) return;
    bk.burstT = 45;
    bk.jet.visible = true;
    sfx.geiser?.(1);
    G.egg?.('brandkraan');
    postNieuws('Brandkraan lek gereden! Gratis autowasstraat van 9 meter hoog.');
  };
}

/** de wensfontein, als de stad er een wil */
function bouwFontein(sc) {
  const fp = STAD.fontein; // alleen waar de stad er een wil: op een willekeurige plek staat hij zomaar in een huis
  if (fp && !collide({ x: fp[0], z: fp[1] }, 3.2, ground(fp[0], fp[1]).h)) {
    const fy = ground(fp[0], fp[1]).h;
    const fg = new GB()
      .mat(0.85)
      .col([0.68, 0.66, 0.62])
      .at(0, 0.32, 0)
      .cyl(2.2, 2.4, 0.64, 20)
      .col([0.14, 0.42, 0.62])
      .mat(0.1, 0.2)
      .at(0, 0.56, 0)
      .cyl(1.92, 1.92, 0.18, 20)
      .col([0.72, 0.7, 0.66])
      .mat(0.8)
      .at(0, 1.25, 0)
      .cyl(0.28, 0.42, 1.4, 14)
      .at(0, 1.95, 0)
      .cyl(0.85, 0.3, 0.22, 16)
      .col([0.92, 0.72, 0.18])
      .mat(0.25, 0.85)
      .at(0.5, 0.66, 0.4)
      .sph(0.06, 8, 6)
      .at(-0.7, 0.66, -0.2)
      .sph(0.06, 8, 6);
    const fm = new T.Mesh(fg.build(), propMat());
    fm.position.set(fp[0], fy, fp[1]);
    fm.castShadow = fm.receiveShadow = true;
    sc.add(fm);
    fonteinPos = [fp[0], fy, fp[1]];
    things.push({
      x: fp[0],
      z: fp[1],
      r: 3.4,
      txt: () => 'Muntje in wensfontein gooien (€ 2)',
      go() {
        if (S.euro < 2) {
          sfx.bad();
          ui.toast('Geen € 2? Dan mag je gratis knipogen naar de duiven.');
          return;
        }
        addMoney(-2);
        splash(fp[0], fy + 1.0, fp[1], 18);
        G.egg?.('fontein');
        if (Math.random() < 0.18) {
          addMoney(50);
          pl.boost = 120;
          sfx.win();
          ui.toast('De wensfontein geeft € 50 terug, en je hebt weer energie');
          postNieuws('Geluksvogel wint € 50 uit de wensfontein op het Stadsplein.');
        } else {
          sfx.ok();
          ui.toast(
            pick([
              `De fontein pruttelt. ${STAD.naam} waardeert uw bijdrage.`,
              `Een duif pikt je wens op en vliegt naar ${wijkvak(STAD.wijken, 0, 1500) || 'de overkant'}.`,
              'Wens ontvangen! Verwachte levertijd: 4 tot 6 werkweken.',
              'Je muntje ligt nu gezellig bij de andere twee.',
            ])
          );
        }
      },
    });
  }
}

/** dinosaurussen in het park */
function bouwDinos(sc) {
  for (const [dx, dz, rot] of STAD.dinos || []) {
    const dy = ground(dx, dz).h;
    const dg = new T.Group();
    const b = new GB().mat(0.85, 0.04);
    b.col([0.24, 0.48, 0.2]).at(0, 2.6, 0).sph(1.45, 12, 10); // romp
    for (const [lx, lz] of [
      [-0.75, -0.8],
      [0.75, -0.8],
      [-0.75, 0.8],
      [0.75, 0.8],
    ]) {
      b.at(lx, 1.2, lz).cyl(0.34, 0.42, 2.5, 8);
    }
    b.col([0.32, 0.56, 0.24]).at(0, 2.5, -2.5, 0.4, 0, 0).cyl(0.22, 0.62, 3.2, 8); // staart
    const bodyM = new T.Mesh(b.build(), propMat());
    bodyM.castShadow = true;
    dg.add(bodyM);
    const neckG = new T.Group();
    neckG.position.set(0, 3.2, 1.0);
    const nb = new GB().mat(0.85, 0.04).col([0.28, 0.52, 0.22]);
    nb.at(0, 2.1, 0.9, -0.45, 0, 0).cyl(0.26, 0.48, 4.4, 8);
    nb.col([0.35, 0.6, 0.26]).at(0, 4.0, 2.1).sph(0.52, 10, 8);
    const neckM = new T.Mesh(nb.build(), propMat());
    neckM.castShadow = true;
    neckG.add(neckM);
    dg.add(neckG);
    dg.position.set(dx, dy, dz);
    dg.rotation.y = rot;
    sc.add(dg);
    dinos.push({ g: dg, neck: neckG, x: dx, z: dz, ph: Math.random() * 6 });
  }
}

/** de spuiterij: een boog over de weg */
function bouwSpuiterij(sc) {
  const spQ = STAD.spuiterij && nearest(...STAD.spuiterij, CARS, 80);
  if (spQ) {
    const sy = ground(spQ.x, spQ.z, spQ.y + 1).h;
    const sg = new GB().mat(0.35, 0.4);
    sg.col([0.06, 0.35, 0.75]).at(0, 2.4, -4.2).box(0.6, 4.8, 0.6).at(0, 2.4, 4.2).box(0.6, 4.8, 0.6);
    sg.col([1, 0.62, 0.05]).mat(0.25, 0, 1.5).at(0, 4.8, 0).box(0.75, 0.75, 9.2);
    const sm = new T.Mesh(sg.build(), propMat());
    sm.position.set(spQ.x, sy, spQ.z);
    sm.rotation.y = spQ.h;
    sm.castShadow = true;
    sc.add(sm);
    spuitPlek = { x: spQ.x, z: spQ.z, y: sy, cd: 0 };
  }
}

export function buildStadExtra(sc) {
  scene = sc;
  G.nieuws = postNieuws;
  bouwPraat();
  bouwBrandkranen(sc);
  bouwFontein(sc);
  bouwVuurwerk(sc);
  bouwDinos(sc);
  bouwSpuiterij(sc);
  bouwTaxi(sc);
  bouwVaten(sc);
  bouwSpul(sc);
  bouwOmgeving(sc);
  bouwReizen();
  bouwGrap(sc);
}

/** elk beeld: lekke brandkranen spuiten, en gooien je omhoog */
function stapBrandkranen(dt) {
  for (const bk of brandkranen) {
    if (bk.burstT <= 0) continue;
    bk.burstT -= dt;
    bk.jet.scale.y = 0.85 + Math.sin(G.time * 18) * 0.18;
    if (Math.random() < dt * 16)
      puff(
        3,
        bk.x,
        bk.y + 8.6,
        bk.z,
        (Math.random() - 0.5) * 3,
        2.5,
        (Math.random() - 0.5) * 3,
        0.38,
        0.9,
        [0.68, 0.86, 0.98],
        0.6
      );
    if (Math.hypot(pl.x - bk.x, pl.z - bk.z) < 1.9) {
      if (pl.mode === 'walk') {
        pl.vy = 10.5;
        pl.air = 0.4;
      } else if (pl.mode === 'car' && Math.random() < dt * 8) splash(pl.x, pl.y + 0.8, pl.z, 6);
    }
    if (bk.burstT <= 0) bk.jet.visible = false;
  }
}

/** elk beeld: water uit de wensfontein */
function stapFontein(dt) {
  if (fonteinPos && Math.hypot(pl.x - fonteinPos[0], pl.z - fonteinPos[2]) < 55 && Math.random() < dt * 9) {
    puff(
      3,
      fonteinPos[0],
      fonteinPos[1] + 2.05,
      fonteinPos[2],
      (Math.random() - 0.5) * 1.6,
      2.4 + Math.random(),
      (Math.random() - 0.5) * 1.6,
      0.16,
      0.8,
      [0.65, 0.85, 1],
      0.5
    );
  }
}

/** elk beeld: de dinosaurussen bewegen hun nek */
function stapDinos(dt) {
  for (const d of dinos) {
    d.neck.rotation.x = Math.sin(G.time * 0.7 + d.ph) * 0.16;
    d.neck.rotation.y = Math.sin(G.time * 0.4 + d.ph) * 0.22;
    if (Math.hypot(pl.x - d.x, pl.z - d.z) < 28 && !d.seen) {
      d.seen = 1;
      G.egg?.('dino');
      ui.toast('Wacht even... staan daar twee dinosaurussen in Park Oudegein?!');
      postNieuws('Wandelaar meldt twee bijzonder grote ganzen aan de bosrand van Park Oudegein.');
    }
  }
}

/** elk beeld: door de spuiterij rijden: nieuwe lak, volle nitro en geen politie meer */
function stapSpuiterij(dt) {
  if (spuitPlek) {
    spuitPlek.cd = Math.max(0, spuitPlek.cd - dt);
    if (pl.mode === 'car' && spuitPlek.cd <= 0 && Math.hypot(pl.x - spuitPlek.x, pl.z - spuitPlek.z) < 4.8) {
      spuitPlek.cd = 12;
      if (S.euro >= 20) addMoney(-20);
      lakKleur(true);
      pl.nitro = 1;
      resetPolitie();
      G.egg?.('spuit');
      ui.toast('Nieuwe lak, volle nitro én geen politie meer!');
      postNieuws('Verdachte verdwijnt door wasstraat en komt in een compleet andere kleur naar buiten.');
    }
  }
}

// ---- 8. HOOFDLUS
export function updateStadExtra(dt) {
  if (!scene) return;
  vastTik();
  stapPraat(dt);
  stapVaten(dt);
  stapNieuws(dt);
  stapBrandkranen(dt);
  stapFontein(dt);
  stapVuurwerk(dt);
  stapDinos(dt);
  stapSpuiterij(dt);
  stapTaxi(dt);
  stapDrift(dt);
  stapGrap(dt);
}
