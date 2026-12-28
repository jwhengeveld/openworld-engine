// Extra wereldstad-details & gein geïnspireerd op donmutti/gta, OpenCity, nfsu2-gizmo en osm_3d_model (alleen ideeën):
// spuitende brandkranen, wensfontein, vuurwerkshow, Park Oudegein dino's, Nieuwegein Nieuws ticker,
// taxi-dienst, drift/near-miss combo + backfire, spuiterij/Pay 'n' Spray + lakkleuren, en gecureerde sfeer-looks.
import { uitlegToets } from '../engine/kern/toetsen.js'; import { STAD, wijkvak } from '../engine/kern/stad.js'; import { puntLamp } from '../engine/beeld/licht.js';
import * as T from 'three';
import { G, ground, cls, collide, clamp, lerp, angDiff } from '../engine/kern/core.js';
import { GB, propMat, Scatter } from '../engine/bouw/geo.js';
import { poles } from '../engine/wereld/props.js';
import { cars } from '../engine/leven/actors.js';
import { nearest, CARS, streetAt } from '../engine/wereld/net.js'; import { saveDriftRecord } from '../engine/samen/records.js';
import { pl } from '../engine/speler/player.js';
import { things } from '../engine/leven/life.js';
import { S, save, addMoney, fmt } from '../engine/kern/voortgang.js'; import { PLACES } from './game.js';
import { ui } from '../engine/kern/melding.js';
import { sfx } from '../engine/geluid/audio.js';
import { puff, sparks, splash } from '../engine/effect/fx.js';
import { resetPolitie } from './actie/politie.js';
import { fractureBurst } from '../engine/effect/sloop.js'; import { repareer } from '../engine/speler/botsen.js';
import { setWeather, setSeason } from '../engine/beeld/sky.js';
import { zetLive } from '../engine/kern/live.js';
import { bouwPraat, stapPraat } from './praat/praat.js'; // bewoners met wie je kunt praten

const $ = i => document.getElementById(i);
const pick = a => a[Math.random() * a.length | 0];

let scene = null;
export const brandkranen = [];
export const dinos = [];
export const vaten = [];
const derbyVaten = [];
let _vatGeo = null, _bandGeo = null, _vatMat = null, _bandMat = null;
export let spuitPlek = null;
let fonteinPos = null, vuurwerkPos = null;

// ---- 1. LIVE "NIEUWEGEIN NIEUWS" TICKER
let nieuwsT = 0, nieuwsCd = 0;
export function postNieuws(txt) {
  if (!txt || nieuwsCd > 0 || !['vrij', 'gta', undefined, ''].includes(G.gameMode)) return false;
  const el = $('news');
  if (!el) return false;
  el.lastElementChild.textContent = txt;
  el.hidden = false;
  nieuwsT = 6.2;
  nieuwsCd = 5.5;
  return true;
}

// ---- 2. GECUREERDE SFEER-LOOKS (geïnspireerd op osm_3d_model looks.js [MIT])
export const LOOKS = [
  { id: 'nu', naam: `Echt ${STAD.naam} (Nu)`, live: true },
  { id: 'avond', naam: 'Gouden Avondzon', hour: 19.3, wx: 'helder', sz: 'zomer' },
  { id: 'neon', naam: 'Neon Nacht-Race', hour: 23.2, wx: 'helder', sz: 'zomer' },
  { id: 'winter', naam: 'Noordse Winterochtend', hour: 9.2, wx: 'regen', sz: 'winter' },
  { id: 'mist', naam: 'Mysterieuze Mist', hour: 7.4, wx: 'mist', sz: 'herfst' },
  { id: 'zondag', naam: 'Zomerse Zondag', hour: 13.5, wx: 'wolken', sz: 'lente' }
];
let lookIdx = 0;
export function volgendeLook() {
  lookIdx = (lookIdx + 1) % LOOKS.length;
  const L = LOOKS[lookIdx];
  if (L.live) {
    zetLive(true);
    ui.toast(`Sfeer: ${L.naam}`, 'look');
  } else {
    zetLive(false);
    setSeason(L.sz, true);
    setWeather(L.wx, true);
    G.hour = L.hour;
    ui.toast(`Sfeer: ${L.naam}`, 'look');
    postNieuws(`Weerbericht: ${STAD.naam} schakelt over naar "${L.naam}".`);
  }
  return L.naam;
}

// ---- 3. LAKKLEUREN & AUTO-HERSTEL (nfsu2-gizmo / donmutti/gta)
const LAK = [
  [.85, .04, .04], // Race-rood
  [.04, .28, .88], // Kobaltblauw
  [.98, .72, .05], // Goudgeel
  [.08, .78, .28], // Neon-groen
  [.96, .34, .04], // Oranje
  [.92, .92, .94], // Parelmoer wit
  [.04, .04, .05], // Matzwart
  [.58, .08, .78], // Paars metallic
  [.02, .72, .78], // Cyaan
  [.88, .12, .48], // Magenta
  [.42, .44, .48], // Titanium grijs
  [.12, .38, .22]  // British Racing Green
];
let lakIdx = 0;
export function lakKleur(gratis = false) {
  if (pl.mode !== 'car' || !pl.car) { ui.toast('Stap eerst in een auto om de lak te spuiten'); return false; }
  lakIdx = (lakIdx + 1) % LAK.length;
  pl.car.col = LAK[lakIdx];
  sfx.spray?.();
  for (let i = 0; i < 16; i++) puff(0, pl.x + (Math.random() - .5) * 2.5, pl.y + .7 + Math.random(), pl.z + (Math.random() - .5) * 2.5, 0, .8, 0, .55, .9, LAK[lakIdx], .55);
  if (gratis) ui.toast('Lak vernieuwd!');
  return true;
}

/** wie met gas erop niet meer vooruitkomt, wordt in een race na drie tellen teruggezet; daarbuiten krijg je een tip */
let vastT = -99;
function vastTik() { if (pl.mode !== 'car' || !(pl.muur > 3)) return; if (document.getElementById('race-uit')) { pl.muur = 0; return; } // uitslag in beeld: laat de auto staan
  if (G.terugOpLijn?.()) { pl.muur = 0; autoHerstel(); } else if (pl.muur > 4) { pl.muur = 0; if (G.time - vastT < 25) return; vastT = G.time; ui.toast(G.mobile ? 'Zit je vast? Kies Auto rechtzetten bij Keuzes' : `Zit je vast? Druk op ${uitlegToets('K')} om terug op de weg te komen`, 'vast'); } }
G.rechtzetten = () => autoHerstel();
export function autoHerstel() {
  if (pl.mode !== 'car' || !pl.car || document.getElementById('race-uit')) return false;
  const q = G.terugOpLijn?.() || nearest(pl.x, pl.z, CARS, 80);
  if (!q) return false;
  pl.x = q.x; pl.z = q.z; pl.h = q.h;
  pl.y = ground(q.x, q.z, q.y + 1).h + .15;
  pl.vx = pl.vz = pl.v = 0;
  pl.car.x = pl.x; pl.car.y = pl.y; pl.car.z = pl.z; pl.car.h = pl.h;
  pl.car.pitch = pl.car.roll = 0; repareer(pl.car);
  cars.move(pl.car);
  ui.toast('Auto gemaakt en rechtgezet op de rijbaan');
  return true;
}

// ---- 4. TAXI-DIENST
let taxi = null;
let taxiGoalM = null, taxiFareM = null;
export const activeTaxi = () => taxi;
const TAXI_ZINNEN = ['"Naar het centrum graag, en trap maar door."', '"Ik heb een afspraak die eigenlijk gisteren was."', '"Geen radiozender over rotondes, alsjeblieft."', '"Snel! Mijn frikandelbroodje wordt koud!"', '"Volg die blauwe bus!"'];

function maakTaxiPlek() {
  const cand = PLACES.filter(p => {
    const d = Math.hypot(p[2] - pl.x, p[3] - pl.z);
    return d > 180 && d < 950;
  });
  const p = pick(cand.length ? cand : PLACES);
  const q = nearest(p[2], p[3], CARS, 120) || { x: p[2], z: p[3], y: ground(p[2], p[3]).h };
  return { naam: p[1], x: q.x, z: q.z, y: ground(q.x, q.z, q.y + 1).h };
}

export function startTaxi() {
  if (pl.mode !== 'car') { ui.toast('Stap eerst in een auto voor de taxi-dienst'); return false; }
  if (taxi) { stopTaxi('Taxi-dienst gestopt'); return true; }
  const a = Math.random() * Math.PI * 2, r = 55 + Math.random() * 65;
  const q = nearest(pl.x + Math.cos(a) * r, pl.z + Math.sin(a) * r, CARS, 80);
  if (!q) return false;
  const drop = maakTaxiPlek();
  taxi = {
    aboard: false,
    fx: q.x, fz: q.z, fy: ground(q.x, q.z, q.y + 1).h,
    dx: drop.x, dz: drop.z, dy: drop.y,
    naam: drop.naam,
    t: 75,
    ritten: S.taxi || 0
  };
  ui.toast('Taxi-dienst gestart! Haal de klant op (gele T op de kaart)');
  postNieuws(`Ongewone taxiservice waargenomen in de straten van ${STAD.naam}.`);
  return true;
}

export function stopTaxi(msg) {
  taxi = null;
  if (taxiFareM) taxiFareM.visible = false;
  if (taxiGoalM) taxiGoalM.visible = false;
  if (msg) ui.toast(msg);
}

// ---- 5. VUURWERKSHOW BOVEN DE DOORSLAG
const shells = [];
let showLeft = 0, showT = 0, fwLight = null;
const FW_COLS = [0xff4060, 0x40ff90, 0x4da3ff, 0xffd24a, 0xd070ff, 0xff8c2a];

export function startVuurwerk(x, z) {
  if (showLeft > 0) return false;
  const bx = x ?? STAD.vuurwerk?.[0] ?? pl.x;
  const bz = z ?? STAD.vuurwerk?.[1] ?? pl.z;
  vuurwerkPos = [bx, bz];
  showLeft = 10;
  showT = .1;
  G.egg?.('vuurwerk');
  ui.toast('Vuurwerkshow gestart! Kijk omhoog!');
  postNieuws(`Spontane vuurwerkshow boven het water in ${STAD.naam}!`);
  return true;
}

function lanceerPijl(x, z) {
  const y0 = ground(x, z).h + .6;
  const col = pick(FW_COLS);
  const c = new T.Color(col);
  shells.push({
    x: x + (Math.random() - .5) * 8,
    y: y0,
    z: z + (Math.random() - .5) * 8,
    vy: 28 + Math.random() * 14,
    tMax: .95 + Math.random() * .45,
    t: 0,
    rgb: [c.r * 5, c.g * 5, c.b * 5],
    hex: col
  });
}

// ---- 6. BOUWEN VAN ALLE EXTRA 3D-OBJECTEN
export function buildStadExtra(sc) {
  scene = sc;
  G.nieuws = postNieuws;
  bouwPraat();

  // -- 6a. Rode brandkranen op straathoeken
  const hGeo = new GB().mat(.42, .35)
    .col([.82, .06, .04]).at(0, .38, 0).cyl(.14, .18, .76, 10)
    .at(0, .79, 0).sph(.15, 10, 8)
    .col([.90, .90, .90]).at(.16, .52, 0, 0, 0, Math.PI / 2).cyl(.06, .06, .12, 8)
    .at(-.16, .52, 0, 0, 0, Math.PI / 2).cyl(.06, .06, .12, 8)
    .build();
  const hItems = [];
  const hSpots = STAD.brandkranen || [];
  for (const [hx, hz] of hSpots) {
    const q = nearest(hx, hz, CARS, 60);
    if (!q) continue;
    const nx = -Math.sin(q.h), nz = -Math.cos(q.h);
    const x = q.x + nx * 4.4, z = q.z + nz * 4.4;
    if (collide({ x, z }, .6, ground(x, z).h)) continue;
    const y = ground(x, z).h;
    const item = [x, y, z, q.h, 1];
    hItems.push(item);
    const bk = { x, y, z, item, jet: null, burstT: 0 };
    brandkranen.push(bk);
  }
  const hSc = new Scatter(sc, hGeo, hItems, { R: 180, cap: 60 });
  const jetGeo = new T.CylinderGeometry(.38, .12, 9, 10, 1, true).translate(0, 4.5, 0);
  const jetMat = new T.MeshBasicMaterial({ color: 0x9fe0ff, transparent: true, opacity: .52, side: T.DoubleSide, depthWrite: false });
  for (const bk of brandkranen) {
    poles.add({ x: bk.x, z: bk.z, y: bk.y, r: .2, breek: { soort: 'brandkraan', sc: hSc, item: bk.item, h: bk.item[3], geo: hGeo } });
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

  // -- 6b. Wensfontein op het Stadsplein
  const fp = STAD.fontein; // alleen waar de stad er een wil: op een willekeurige plek staat hij zomaar in een huis
  if (fp && !collide({ x: fp[0], z: fp[1] }, 3.2, ground(fp[0], fp[1]).h)) {
    const fy = ground(fp[0], fp[1]).h;
    const fg = new GB().mat(.85)
      .col([.68, .66, .62]).at(0, .32, 0).cyl(2.2, 2.4, .64, 20)
      .col([.14, .42, .62]).mat(.1, .2).at(0, .56, 0).cyl(1.92, 1.92, .18, 20)
      .col([.72, .70, .66]).mat(.8).at(0, 1.25, 0).cyl(.28, .42, 1.4, 14)
      .at(0, 1.95, 0).cyl(.85, .3, .22, 16)
      .col([.92, .72, .18]).mat(.25, .85).at(.5, .66, .4).sph(.06, 8, 6).at(-.7, .66, -.2).sph(.06, 8, 6);
    const fm = new T.Mesh(fg.build(), propMat());
    fm.position.set(fp[0], fy, fp[1]);
    fm.castShadow = fm.receiveShadow = true;
    sc.add(fm);
    fonteinPos = [fp[0], fy, fp[1]];
    things.push({
      x: fp[0], z: fp[1], r: 3.4,
      txt: () => 'Muntje in wensfontein gooien (€ 2)',
      go() {
        if (S.euro < 2) { sfx.bad(); ui.toast('Geen € 2? Dan mag je gratis knipogen naar de duiven.'); return; }
        addMoney(-2);
        splash(fp[0], fy + 1.0, fp[1], 18);
        G.egg?.('fontein');
        if (Math.random() < .18) {
          addMoney(50);
          pl.boost = 120;
          sfx.win();
          ui.toast('De wensfontein geeft € 50 terug, en je hebt weer energie');
          postNieuws('Geluksvogel wint € 50 uit de wensfontein op het Stadsplein.');
        } else {
          sfx.ok();
          ui.toast(pick([`De fontein pruttelt. ${STAD.naam} waardeert uw bijdrage.`, `Een duif pikt je wens op en vliegt naar ${wijkvak(STAD.wijken, 0, 1500) || 'de overkant'}.`, 'Wens ontvangen! Verwachte levertijd: 4 tot 6 werkweken.', 'Je muntje ligt nu gezellig bij de andere twee.']));
        }
      }
    });
  }

  // -- 6c. Vuurwerk-lanceerzuil nabij Stadshuis / Doorslag
  fwLight = puntLamp(0xffd24a, 120, 1.2);
  sc.add(fwLight);
  if (STAD.vuurwerk) {
    vuurwerkPos = STAD.vuurwerk || [0, 0];
    const vy = ground(vuurwerkPos[0], vuurwerkPos[1]).h;
    const fwg = new GB().mat(.45, .3)
      .col([.18, .20, .24]).at(0, .5, 0).box(.9, 1.0, .65)
      .col([.85, .08, .06]).at(0, 1.15, 0).cyl(.08, .08, .35, 10)
      .at(0, 1.35, 0).sph(.10, 10, 8);
    const fwm = new T.Mesh(fwg.build(), propMat());
    fwm.position.set(vuurwerkPos[0], vy, vuurwerkPos[1]);
    fwm.castShadow = true;
    sc.add(fwm);
    things.push({
      x: vuurwerkPos[0], z: vuurwerkPos[1], r: 3.2,
      txt: () => 'Vuurwerkshow starten!',
      go() { startVuurwerk(vuurwerkPos[0], vuurwerkPos[1]); }
    });
  }

  // -- 6d. dino's in het park
  for (const [dx, dz, rot] of STAD.dinos || []) {
    const dy = ground(dx, dz).h;
    const dg = new T.Group();
    const b = new GB().mat(.85, .04);
    b.col([.24, .48, .20]).at(0, 2.6, 0).sph(1.45, 12, 10); // romp
    for (const [lx, lz] of [[-.75, -.8], [.75, -.8], [-.75, .8], [.75, .8]]) {
      b.at(lx, 1.2, lz).cyl(.34, .42, 2.5, 8);
    }
    b.col([.32, .56, .24]).at(0, 2.5, -2.5, .4, 0, 0).cyl(.22, .62, 3.2, 8); // staart
    const bodyM = new T.Mesh(b.build(), propMat());
    bodyM.castShadow = true;
    dg.add(bodyM);
    const neckG = new T.Group();
    neckG.position.set(0, 3.2, 1.0);
    const nb = new GB().mat(.85, .04).col([.28, .52, .22]);
    nb.at(0, 2.1, .9, -.45, 0, 0).cyl(.26, .48, 4.4, 8);
    nb.col([.35, .60, .26]).at(0, 4.0, 2.1).sph(.52, 10, 8);
    const neckM = new T.Mesh(nb.build(), propMat());
    neckM.castShadow = true;
    neckG.add(neckM);
    dg.add(neckG);
    dg.position.set(dx, dy, dz);
    dg.rotation.y = rot;
    sc.add(dg);
    dinos.push({ g: dg, neck: neckG, x: dx, z: dz, ph: Math.random() * 6 });
  }

  // -- 6e. spuiterij: een boog over de weg
  const spQ = STAD.spuiterij && nearest(...STAD.spuiterij, CARS, 80);
  if (spQ) {
    const sy = ground(spQ.x, spQ.z, spQ.y + 1).h;
    const sg = new GB().mat(.35, .4);
    sg.col([.06, .35, .75]).at(0, 2.4, -4.2).box(.6, 4.8, .6).at(0, 2.4, 4.2).box(.6, 4.8, .6);
    sg.col([1, .62, .05]).mat(.25, 0, 1.5).at(0, 4.8, 0).box(.75, .75, 9.2);
    const sm = new T.Mesh(sg.build(), propMat());
    sm.position.set(spQ.x, sy, spQ.z);
    sm.rotation.y = spQ.h;
    sm.castShadow = true;
    sc.add(sm);
    spuitPlek = { x: spQ.x, z: spQ.z, y: sy, cd: 0 };
  }

  // -- 6f. Taxi-markers
  const beamGeo = new T.CylinderGeometry(1.1, 1.1, 16, 16, 1, true).translate(0, 8, 0);
  taxiFareM = new T.Mesh(beamGeo, new T.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: .35, side: T.DoubleSide, depthWrite: false }));
  taxiGoalM = new T.Mesh(beamGeo, new T.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: .35, side: T.DoubleSide, depthWrite: false }));
  taxiFareM.visible = taxiGoalM.visible = false;
  sc.add(taxiFareM, taxiGoalM);

  // -- 6g. Exploderende olievaten met kettingreactie (CodingFreeze/Fable_GTA-stijl)
  const vatGeo = _vatGeo = new T.CylinderGeometry(.32, .32, .94, 12).translate(0, .47, 0);
  const bandGeo = _bandGeo = new T.CylinderGeometry(.332, .332, .16, 12).translate(0, .52, 0);
  const vatMat = _vatMat = new T.MeshStandardMaterial({ color: 0xc81e1e, roughness: .42, metalness: .35 });
  const bandMat = _bandMat = new T.MeshStandardMaterial({ color: 0xfacc15, roughness: .45, metalness: .1 });
  const vatClusters = STAD.vaten || [];
  for (const [cx, cz] of vatClusters) {
    const base = nearest(cx, cz, CARS, 120) || { x: cx, z: cz };
    const bx = base.x + 5.5, bz = base.z + 3.5;
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1, vx = bx + Math.cos(a) * .95, vz = bz + Math.sin(a) * .95;
      const vy = ground(vx, vz).h;
      const g = new T.Group();
      const body = new T.Mesh(vatGeo, vatMat);
      const band = new T.Mesh(bandGeo, bandMat);
      body.castShadow = true; body.receiveShadow = true;
      g.add(body, band);
      g.position.set(vx, vy, vz);
      sc.add(g);
      const pole = { x: vx, z: vz, y: vy, r: .38, vat: null };
      const vRec = { x: vx, y: vy, z: vz, mesh: g, pole, intact: true, timer: 0, respawn: 0 };
      pole.vat = vRec;
      poles.add(pole);
      vaten.push(vRec);
    }
  }
}

export function spawnDerbyVaten() {
  clearDerbyVaten();
  if (!scene || !_vatGeo) return 0;
  const spots = STAD.derbyvaten || [];
  for (const [cx, cz] of spots) {
    const base = nearest(cx, cz, CARS, 80) || { x: cx, z: cz, h: 0 };
    const sx = -Math.sin(base.h || 0), sz = Math.cos(base.h || 0);
    const bx = base.x + sx * 2.8, bz = base.z + sz * 2.8;
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1, vx = bx + Math.cos(a) * .92, vz = bz + Math.sin(a) * .92;
      const vy = ground(vx, vz, 2.5).h;
      const g = new T.Group();
      const body = new T.Mesh(_vatGeo, _vatMat);
      const band = new T.Mesh(_bandGeo, _bandMat);
      body.castShadow = true; body.receiveShadow = true;
      g.add(body, band);
      g.position.set(vx, vy, vz);
      scene.add(g);
      const pole = { x: vx, z: vz, y: vy, r: .38, vat: null };
      const vRec = { x: vx, y: vy, z: vz, mesh: g, pole, intact: true, timer: 0, respawn: 0, derby: true };
      pole.vat = vRec;
      poles.add(pole);
      vaten.push(vRec);
      derbyVaten.push(vRec);
    }
  }
  return derbyVaten.length;
}

export function clearDerbyVaten() {
  for (const v of derbyVaten) {
    v.intact = false; v.timer = 0;
    v.pole.kapot = true;
    scene?.remove(v.mesh);
    const idx = vaten.indexOf(v);
    if (idx !== -1) vaten.splice(idx, 1);
  }
  derbyVaten.length = 0;
}

function ontplofVat(v) {
  if (!v.intact) return;
  v.intact = false; v.timer = 0; v.respawn = 45;
  v.mesh.visible = false;
  v.pole.kapot = true;
  sfx.boom?.();
  for (let i = 0; i < 22; i++) {
    const a = Math.random() * 6.283, sp = 2 + Math.random() * 7;
    puff(2, v.x, v.y + .6, v.z, Math.cos(a) * sp, 2 + Math.random() * 7, Math.sin(a) * sp, .42 + Math.random() * .4, .65 + Math.random() * .35, i % 2 ? [9, 3.6, .6] : [8, 1.4, .2], 1);
  }
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * 6.283, sp = 1 + Math.random() * 4;
    puff(0, v.x, v.y + .9, v.z, Math.cos(a) * sp, 2.5 + Math.random() * 4, Math.sin(a) * sp, .85, 2.1, [.16, .16, .18], .68);
  }
  sparks(v.x, v.y + .6, v.z, 20);
  fractureBurst(v.x, v.y + .5, v.z, 0, 0, 'vat', 12);
  G.slowMo?.(.42, .65);
  // Impuls aan de speler als je dichtbij bent
  const dp = Math.hypot(pl.x - v.x, pl.z - v.z);
  if (dp < 11) {
    const nx = (pl.x - v.x) / (dp || 1), nz = (pl.z - v.z) / (dp || 1), f = (1 - dp / 11) * (pl.mode === 'car' ? 14 : 9);
    pl.vx += nx * f; pl.vz += nz * f;
    if (pl.mode === 'walk') { pl.vy = Math.max(pl.vy, 5.5); pl.air = .25; }
  }
  if (dp < 60) {
    G.shake?.(dp < 15 ? .85 : .45);
    if (dp < 30) G.rumble?.(.9, .7, 260);
    G.heatUp?.(1, 'Explosie!');
    postNieuws(`Knallen gemeld in ${STAD.naam}! Hulpdiensten rukken uit.`);
  }
  if (G.gameMode === 'sloop') G.onSloopBonus?.(2.5);
  // Kettingreactie: naburige vaten binnen 6.5 m ontploffen na 0.18 s
  for (const o of vaten) {
    if (o !== v && o.intact && o.timer <= 0 && Math.hypot(o.x - v.x, o.z - v.z) < 6.5) {
      o.timer = .18 + Math.random() * .12;
    }
  }
}

// ---- 7. DRIFT & NEAR-MISS COMBO + BACKFIRE
let driftPts = 0, driftMult = 1, comboT = 0, comboTxt = '', comboSub = '', backfireCd = 0, wasNitro = false;
const nearMissCd = new WeakMap();

// ---- 8. HOOFDLUS
let fT = 0;
export function updateStadExtra(dt) {
  if (!scene) return;
  fT += dt; vastTik(); stapPraat(dt);

  // Exploderende olievaten + kettingreactie + respawn
  for (const v of vaten) {
    if (!v.intact) {
      v.respawn -= dt;
      if (v.respawn <= 0 && Math.hypot(pl.x - v.x, pl.z - v.z) > 45) {
        v.intact = true; v.pole.kapot = false; v.mesh.visible = true;
      }
      continue;
    }
    if (v.timer > 0) {
      v.timer -= dt;
      if (v.timer <= 0) { ontplofVat(v); continue; }
    }
    if (pl.mode === 'car' && Math.abs(pl.v) > 4 && Math.hypot(pl.x - v.x, pl.z - v.z) < 2.1) {
      ontplofVat(v);
    }
  }

  // Nieuws-ticker timer
  nieuwsCd = Math.max(0, nieuwsCd - dt);
  if (nieuwsT > 0) {
    nieuwsT -= dt;
    if (nieuwsT <= 0) { const e = $('news'); if (e) e.hidden = true; }
  }

  // Brandkranen spuiten
  for (const bk of brandkranen) {
    if (bk.burstT <= 0) continue;
    bk.burstT -= dt;
    bk.jet.scale.y = .85 + Math.sin(G.time * 18) * .18;
    if (Math.random() < dt * 16) puff(3, bk.x, bk.y + 8.6, bk.z, (Math.random() - .5) * 3, 2.5, (Math.random() - .5) * 3, .38, .9, [.68, .86, .98], .6);
    if (Math.hypot(pl.x - bk.x, pl.z - bk.z) < 1.9) {
      if (pl.mode === 'walk') { pl.vy = 10.5; pl.air = .4; }
      else if (pl.mode === 'car' && Math.random() < dt * 8) splash(pl.x, pl.y + .8, pl.z, 6);
    }
    if (bk.burstT <= 0) bk.jet.visible = false;
  }

  // Wensfontein sproei-effect
  if (fonteinPos && Math.hypot(pl.x - fonteinPos[0], pl.z - fonteinPos[2]) < 55 && Math.random() < dt * 9) {
    puff(3, fonteinPos[0], fonteinPos[1] + 2.05, fonteinPos[2], (Math.random() - .5) * 1.6, 2.4 + Math.random(), (Math.random() - .5) * 1.6, .16, .8, [.65, .85, 1], .5);
  }

  // Vuurwerkshow update
  if (showLeft > 0) {
    showT -= dt;
    if (showT <= 0) {
      showT = .85;
      showLeft--;
      lanceerPijl(vuurwerkPos[0], vuurwerkPos[1]);
      sfx.vuurwerk?.();
    }
  }
  if (fwLight && fwLight.intensity > 0) fwLight.intensity = Math.max(0, fwLight.intensity - dt * 180);
  for (let i = shells.length - 1; i >= 0; i--) {
    const s = shells[i];
    s.t += dt;
    s.y += s.vy * dt;
    s.vy -= 6 * dt;
    if (Math.random() < .6) puff(2, s.x, s.y, s.z, (Math.random() - .5) * .6, -1, (Math.random() - .5) * .6, .12, .35, s.rgb, .9);
    if (s.t >= s.tMax) {
      fwLight.position.set(s.x, s.y, s.z);
      fwLight.color.setHex(s.hex);
      fwLight.intensity = 120;
      for (let k = 0; k < 34; k++) {
        const a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI - Math.PI / 2, sp = 7 + Math.random() * 14;
        puff(2, s.x, s.y, s.z, Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp, Math.sin(a) * Math.cos(e) * sp, .24, 1.4 + Math.random() * .5, s.rgb, 1);
      }
      shells.splice(i, 1);
    }
  }

  // Park Oudegein dino's
  for (const d of dinos) {
    d.neck.rotation.x = Math.sin(G.time * .7 + d.ph) * .16;
    d.neck.rotation.y = Math.sin(G.time * .4 + d.ph) * .22;
    if (Math.hypot(pl.x - d.x, pl.z - d.z) < 28 && !d.seen) {
      d.seen = 1;
      G.egg?.('dino');
      ui.toast('Wacht even... staan daar twee dinosaurussen in Park Oudegein?!');
      postNieuws('Wandelaar meldt twee bijzonder grote ganzen aan de bosrand van Park Oudegein.');
    }
  }

  // Spuiterij / Pay 'n' Spray
  if (spuitPlek) {
    spuitPlek.cd = Math.max(0, spuitPlek.cd - dt);
    if (pl.mode === 'car' && spuitPlek.cd <= 0 && Math.hypot(pl.x - spuitPlek.x, pl.z - spuitPlek.z) < 4.8) {
      spuitPlek.cd = 12;
      if (S.euro >= 20) addMoney(-20);
      lakKleur(true);
      pl.nitro = 1;
      resetPolitie();
      G.egg?.('spuit');
      ui.toast('Pay ’n’ Spray: nieuwe lak, volle nitro én geen politie meer!');
      postNieuws('Verdachte verdwijnt door wasstraat en komt in een compleet andere kleur naar buiten.');
    }
  }

  // Taxi-dienst
  if (taxi) {
    if (pl.mode !== 'car') { stopTaxi('Taxi-dienst beëindigd (uitgestapt)'); }
    else {
      taxi.t -= dt;
      if (!taxi.aboard) {
        taxiFareM.visible = true; taxiGoalM.visible = false;
        taxiFareM.position.set(taxi.fx, taxi.fy, taxi.fz);
        if (Math.hypot(pl.x - taxi.fx, pl.z - taxi.fz) < 8) {
          taxi.aboard = true;
          taxi.t = 70;
          sfx.ok();
          ui.toast(`Klant ingestapt: ${pick(TAXI_ZINNEN)} Naar ${taxi.naam}`);
        }
      } else {
        taxiFareM.visible = false; taxiGoalM.visible = true;
        taxiGoalM.position.set(taxi.dx, taxi.dy, taxi.dz);
        if (Math.hypot(pl.x - taxi.dx, pl.z - taxi.dz) < 11) {
          const fooi = Math.max(15, Math.round(25 + taxi.t * .5));
          addMoney(fooi);
          S.taxi = (S.taxi || 0) + 1;
          save();
          sfx.win();
          G.egg?.('taxi');
          ui.toast(`Afgezet bij ${taxi.naam}! +€ ${fooi}`);
          stopTaxi();
        }
      }
      if (taxi && taxi.t <= 0) { sfx.bad(); stopTaxi(`Te laat! De klant ${STAD.tram ? 'neemt de sneltram wel' : 'gaat wel lopen'}.`); }
    }
  }

  // Arcade Drift & Near-Miss Combo + Backfire
  backfireCd = Math.max(0, backfireCd - dt);
  if (pl.mode === 'car') {
    const sp = Math.abs(pl.v);
    if (wasNitro && !pl.nitroOn && sp > 12 && backfireCd <= 0) {
      backfireCd = .45;
      sfx.knal?.();
      const co = Math.cos(pl.h), sn = -Math.sin(pl.h);
      puff(2, pl.x - co * 2.2, pl.y + .35, pl.z - sn * 2.2, -co * 3, .4, -sn * 3, .28, .22, [7, 2.8, .4], 1);
    }
    wasNitro = !!pl.nitroOn;

    if ((pl.skid || 0) > .34 && sp > 8) {
      driftPts += dt * sp * 14 * driftMult;
      driftMult = Math.min(4, 1 + Math.floor(driftPts / 320));
      comboT = 1.6;
      comboTxt = `Drift ${Math.round(driftPts)}`;
      comboSub = `${driftMult > 1 ? driftMult + ' keer zoveel, ' : ''}nitro erbij`;
    } else if (driftPts > 180 && comboT > 0) {
      comboT -= dt;
      if (comboT <= 0) {
        const pts = Math.round(driftPts), euro = clamp(Math.round(pts / 180), 2, 35);
        addMoney(euro);
        const st = streetAt(pl.x, pl.z) || STAD.naam;
        if (saveDriftRecord(pts, st) && ['vrij', 'race', 'gta'].includes(G.gameMode)) ui.toast(`Nieuw driftrecord: ${pts} punten (${st})`, 'drec');
        if (pts > 900) postNieuws(`Spectaculaire drift van ${pts} punten in ${st}!`);
        driftPts = 0; driftMult = 1;
      }
    } else {
      comboT = Math.max(0, comboT - dt);
      if (comboT <= 0) { driftPts = 0; driftMult = 1; }
    }

    // Near-miss check langs rijdend verkeer
    if (sp > 16) {
      cars.near(pl.x, pl.z, 4.2, o => {
        if (o === pl.car || o.state !== 'ai') return;
        const d = Math.hypot(o.x - pl.x, o.z - pl.z);
        if (d < 3.6 && G.time - (nearMissCd.get(o) || -99) > 4) {
          nearMissCd.set(o, G.time);
          pl.nitro = Math.min(1, (pl.nitro || 0) + .18);
          driftPts += 200;
          comboT = 1.8;
          comboTxt = 'Rakelings!';
          comboSub = '200 punten en nitro';
          G.rumble?.(.2, .4, 80);
          sfx.checkpoint?.();
        }
      });
    }
  } else {
    comboT = 0; driftPts = 0; wasNitro = false;
  }

  const cEl = $('combo');
  if (cEl) {
    cEl.hidden = comboT <= 0 || pl.mode !== 'car';
    if (!cEl.hidden) {
      cEl.firstElementChild.textContent = comboTxt;
      cEl.lastElementChild.textContent = comboSub;
    }
  }
}
