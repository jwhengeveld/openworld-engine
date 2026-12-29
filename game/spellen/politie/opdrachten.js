// De andere meldingen van de dienst: verkeerscontrole, winkeldiefstal, een vermiste en een aanrijding. De achtervolging zelf staat in politiedienst.js.
import * as T from 'three';
import { G, ground, collide, clamp, angDiff } from '../../engine/kern/core.js';
import { ZIJ } from '../../engine/kern/stad.js';
import { cars, makeCar, say, outfit, carOff } from '../../engine/leven/actors.js';
import { Route, CARS, streetAt } from '../../engine/wereld/net.js';
import { pl } from '../../engine/speler/player.js';
import { ui } from '../../engine/kern/melding.js';
import { speel } from '../../engine/geluid/klank.js';
import { sfx } from '../../engine/geluid/audio.js';
import { puff } from '../../engine/effect/fx.js';
import { toonUitslag } from '../uitslag.js';
import { wegBij, staPlek } from './meldkamer.js';
import { deuren } from '../../engine/wereld/deuren.js';
import { zetInHuis, kanIn, inHuis } from '../../engine/wereld/woning/woning.js';

const kies = a => a[(Math.random() * a.length) | 0],
  door = a => [...a].sort(() => Math.random() - 0.5);
const afstand = o => Math.hypot(o.x - pl.x, o.z - pl.z);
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
let O = null,
  ctx = null,
  ringen = [],
  pionnen = [];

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
function vrijmaken(x, z, r) {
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

// ---------- verkeerscontrole
const ZAKEN = [
  {
    waarom: 'rijdt te hard',
    feiten: [
      ['Gemeten', '55 waar 50 mag'],
      ['Rijbewijs', 'in orde'],
      ['Eerder bekeurd', 'nee'],
    ],
    goed: 0,
    uitleg: 'Een paar kilometer te hard: een waarschuwing is genoeg.',
  },
  {
    waarom: 'rijdt veel te hard',
    feiten: [
      ['Gemeten', '74 waar 50 mag'],
      ['Rijbewijs', 'in orde'],
      ['Eerder bekeurd', 'een keer'],
    ],
    goed: 1,
    uitleg: 'Zo hard is gevaarlijk: dat is een bekeuring.',
  },
  {
    waarom: 'heeft een kapot achterlicht',
    feiten: [
      ['Achterlicht', 'links stuk'],
      ['Lamp bij zich', 'ja'],
      ['Verder', 'alles in orde'],
    ],
    goed: 0,
    uitleg: 'Snel te maken en niet expres: een waarschuwing.',
  },
  {
    waarom: 'zat met de telefoon in de hand',
    feiten: [
      ['Telefoon', 'in de hand tijdens het rijden'],
      ['Rijbewijs', 'in orde'],
      ['Gordel', 'om'],
    ],
    goed: 1,
    uitleg: 'Een telefoon vasthouden achter het stuur mag nooit: een bekeuring.',
  },
  {
    waarom: 'rijdt zonder gordel',
    feiten: [
      ['Gordel', 'niet om'],
      ['Rijbewijs', 'in orde'],
      ['Snelheid', '42 waar 50 mag'],
    ],
    goed: 1,
    uitleg: 'Zonder gordel rijden is een bekeuring.',
  },
  {
    waarom: 'reed volgens een beller door rood',
    feiten: [
      ['Camerabeeld', 'het licht stond op groen'],
      ['Rijbewijs', 'in orde'],
      ['Auto', 'alles in orde'],
    ],
    goed: 2,
    uitleg: 'Er is niets mis: je wenst een goede reis.',
  },
  {
    waarom: 'staat op de lijst voor een controle',
    feiten: [
      ['Rijbewijs', 'geldig'],
      ['Verzekering', 'betaald'],
      ['Banden en lichten', 'goed'],
    ],
    goed: 2,
    uitleg: 'Alles klopt: je laat de bestuurder verder rijden.',
  },
];
const BESLUIT = ['Waarschuwing', 'Bekeuring', 'Doorrijden'];
let zaken = [];
function startControle(plek) {
  const e = wegBij(plek.x, plek.z);
  if (!e) return false;
  const a = e.p[0],
    b = e.p[e.p.length - 1],
    R = new Route(CARS, carOff, 7);
  R.start(e, e.o || Math.hypot(b[0] - pl.x, b[2] - pl.z) > Math.hypot(a[0] - pl.x, a[2] - pl.z) ? 1 : -1, 0.4);
  R.s = R.s0;
  const q = R.at(R.s);
  vrijmaken(q.x, q.z, 14);
  const c = makeCar({
    type: kies(['mini21', 'tesla', 'merc', 'tt', 'etron']),
    col: kies([
      [0.02, 0.3, 0.16],
      [0.55, 0.56, 0.58],
      [0.7, 0.04, 0.03],
      [0.04, 0.1, 0.34],
      [0.85, 0.55, 0.02],
    ]),
    bel: -1,
    x: q.x,
    y: q.y,
    z: q.z,
    h: Math.atan2(-q.dz, q.dx),
    state: 'racer',
    R,
    v: 0,
  });
  cars.add(c);
  if (!zaken.length) zaken = door(ZAKEN);
  O = {
    soort: 'controle',
    fase: 'wacht',
    c,
    autos: [c],
    zaak: zaken.pop(),
    uit: 0,
    tik: 0,
    zien: 0,
    ver: 0,
    vlucht: Math.random() < 0.2,
  };
  return true;
}
/** rustig rijden: afremmen voor bochten en voor wat ervoor staat; bij een stopteken naar de kant */
function rij(dt, wil) {
  const c = O.c,
    R = c.R;
  R.extend();
  R.trim(R.s);
  wil = Math.min(wil, R.at(R.s + 4 + c.v).v * 1.3);
  if (wil > 0) {
    const co = Math.cos(c.h),
      si = -Math.sin(c.h);
    cars.near(c.x + co * 6, c.z + si * 6, 6, o => {
      if (o === c || o.driven || o.hide) return;
      const dx = o.x - c.x,
        dz = o.z - c.z,
        voor = dx * co + dz * si;
      if (voor > 2 && voor < 9 && Math.abs(dz * co - dx * si) < 1.6 && Math.abs(o.y - c.y) < 2) wil = 0;
    });
  }
  c.v = Math.max(0, c.v + clamp(wil - c.v, -5 * dt, 2.5 * dt));
  R.s = Math.min(R.s + c.v * dt, R.p[R.p.length - 1].s - 1.5);
  O.uit +=
    ((O.fase === 'rijdt' || O.fase === 'weg' ? 0 : 1.6 * ZIJ) - O.uit) * Math.min(1, dt * 0.9 * Math.min(1, c.v / 3));
  const f = R.at(R.s + 1.3),
    r = R.at(R.s - 1.3),
    h = Math.atan2(-(f.z - r.z), f.x - r.x);
  c.h += angDiff(c.h, h) * Math.min(1, dt * 8);
  const mx = (f.x + r.x) / 2,
    mz = (f.z + r.z) / 2,
    p = { x: mx + Math.sin(h) * O.uit, z: mz + Math.cos(h) * O.uit };
  if (Math.abs(O.uit) > 0.2) collide(p, 0.9, c.y, 1.3);
  c.x = p.x;
  c.z = p.z;
  c.y = ground(p.x, p.z, c.y + 2).h;
  c.dist += c.v * dt;
  c.brake = O.fase !== 'rijdt';
  c.bvx = c.bvz = c.bspin = 0;
  c.stun = 0;
  c.vx = Math.cos(c.h) * c.v;
  c.vz = -Math.sin(c.h) * c.v;
  cars.move(c);
}
/** het raam van de bestuurder, aan de straatkant */
const raam = c => ({ x: c.x - Math.sin(c.h) * 1.6 * ZIJ, z: c.z - Math.cos(c.h) * 1.6 * ZIJ });
function stapControle(dt, sirene) {
  const c = O.c,
    d = afstand(c);
  O.ver = d > 260 && O.fase !== 'wacht' ? O.ver + dt : 0;
  if (O.ver > 12) return ctx.klaar(false, 'kwijtgeraakt');
  if (O.fase === 'wacht') {
    if (d < 70) {
      O.fase = 'rijdt';
      ui.toast(`Daar rijdt hij. Kom er vlak achter en zet je zwaailicht aan`, 'controle');
      speel('knop', 0.8);
    }
    return;
  }
  if (O.fase === 'rijdt') {
    const achter = (c.x - pl.x) * Math.cos(c.h) - (c.z - pl.z) * Math.sin(c.h);
    O.zien = sirene && d < 30 && achter > 2 ? O.zien + dt : Math.max(0, O.zien - dt);
    rij(dt, d > 120 ? 3 : 8);
    if (O.zien > 1.2) {
      if (O.vlucht) {
        const auto = c;
        O.autos = [];
        ui.toast('Hij stopt niet en geeft gas. Erachteraan', '112');
        speel('turbo', 0.9);
        ctx.naarVlucht(auto);
        return;
      }
      O.fase = 'stopt';
      speel('blij', 0.6);
      ui.toast('Hij zet zijn knipperlicht aan en gaat aan de kant', 'controle');
    }
    return;
  }
  rij(dt, 0);
  if (O.fase === 'stopt' && c.v < 0.2) {
    O.fase = 'staat';
    ui.toast('Hij staat stil. Stop erachter, stap uit en loop naar het raam', 'controle');
  }
}
function doeControle() {
  const z = O.zaak;
  O.fase = 'gesprek';
  sfx.piep?.();
  const besluit = i => {
    if (!O || O.fase !== 'gesprek') return;
    say(
      { x: O.c.x, y: O.c.y, z: O.c.z },
      i === 2 ? 'Fijne dienst nog' : i === 1 ? 'Jammer, maar u heeft gelijk' : 'Ik zal erop letten',
      3
    );
    const c = O.c;
    O.autos = [c];
    O.fase = 'weg';
    if (i === z.goed) ctx.klaar(true, `${BESLUIT[i].toLowerCase()}, goed besluit`, 60, z.uitleg);
    else ctx.klaar(false, `${BESLUIT[i].toLowerCase()}, niet goed`, 0, z.uitleg);
  };
  toonUitslag({
    kop: 'Controle',
    baan: `De bestuurder ${z.waarom}. Wat doe je?`,
    rijen: z.feiten.map(([naam, tijd]) => ({ naam, tijd })),
    tekst: 'Gevaarlijk is een bekeuring, iets kleins een waarschuwing, niets mis is doorrijden.',
    knoppen: BESLUIT.map((t, i) => [t, () => besluit(i)]),
  });
}

// ---------- winkeldiefstal: de dief staat nog bij de winkel. Met sirene hoort hij je van ver
function startDiefstal(plek) {
  const p = staPlek(plek.x, plek.z, 2, 10);
  O = { soort: 'diefstal', dief: ctx.maakDief(p), zei: 0 };
  return true;
}
function stapDiefstal(dt, sirene) {
  const c = O.dief,
    d = afstand(c);
  c.h += Math.sin(G.time * 0.7) * dt * 0.8;
  if (!O.zei && d < 70) {
    O.zei = 1;
    ui.toast(
      sirene
        ? 'Tip: zet de sirene uit, dan merkt hij je pas laat'
        : 'Zonder sirene merkt hij je pas laat. Sluip dichterbij',
      'dief'
    );
  }
  if (d < (sirene ? 45 : pl.mode === 'car' ? 16 : 8) && Math.abs(pl.y - c.y) < 4) ctx.naarVoet(c);
}

// ---------- vermist
const VERMIST = [
  { wie: 'een jongen van zeven', s: 0.64, roep: 'Ik kan mijn moeder niet vinden', dank: 'Mag ik in de politieauto?' },
  { wie: 'een meisje van zes', s: 10.62, roep: 'Ik weet de weg niet meer', dank: 'Dank je wel' },
  { wie: 'een opa die verdwaald is', s: 0.95, roep: 'Waar was mijn huis ook alweer?', dank: 'Wat fijn dat u er bent' },
  { wie: 'een oma die niet thuiskwam', s: 10.9, roep: 'Ik ben een beetje moe', dank: 'U bent een schat' },
];
function startZoek(plek) {
  const v = kies(VERMIST),
    p = staPlek(plek.x, plek.z, 20, 80);
  O = { soort: 'zoek', wie: v, mens: persoon(p, { s: v.s }), midden: { x: plek.x, z: plek.z }, t: 0, roep: 0 };
  return true;
}
function stapZoek(dt) {
  const m = O.mens,
    d = afstand(m);
  O.t += dt;
  O.roep -= dt;
  m.h += Math.sin(G.time * 0.5) * dt;
  if (d < 22 && O.roep <= 0) {
    O.roep = 6;
    say(m, O.wie.roep, 3);
    speel('knop', 0.5);
  }
  if (O.t > 240) ctx.klaar(false, 'door collega’s gevonden');
}

// ---------- aanrijding: twee auto's op de weg, jij zet de plek af
function startOngeval(plek) {
  const e = wegBij(plek.x, plek.z);
  if (!e) return false;
  const n = e.p.length >> 1,
    a = e.p[n - 1],
    m = e.p[n],
    h = Math.atan2(-(m[2] - a[2]), m[0] - a[0]),
    mx = (a[0] + m[0]) / 2,
    mz = (a[2] + m[2]) / 2,
    fx = Math.cos(h),
    fz = -Math.sin(h);
  const auto = (u, hh, type, col) => {
    const x = mx + fx * u,
      z = mz + fz * u,
      c = makeCar({ type, col, x, z, y: ground(x, z, m[1] + 2).h, h: hh, state: 'park', gestolen: true });
    cars.add(c);
    return c;
  };
  vrijmaken(mx, mz, 16);
  const autos = [auto(1.6, h + 0.55, 'tt', [0.7, 0.04, 0.03]), auto(-1.6, h + 2.3, 'mini21', [0.04, 0.1, 0.34])];
  // drie pionnen op een rij, aan de kant waar jij niet vandaan komt maakt niet uit: kies de kant het dichtst bij jou
  const k = (pl.x - mx) * fx + (pl.z - mz) * fz > 0 ? 1 : -1;
  const spots = [-2.2, 0, 2.2].map((z, i) => {
    const x = mx + fx * k * (10 + Math.abs(z) * -0.8) - fz * z,
      zz = mz + fz * k * (10 + Math.abs(z) * -0.8) + fx * z,
      y = ground(x, zz, m[1] + 2).h;
    ringen[i].position.set(x, y + 0.06, zz);
    pionnen[i].position.set(x, y, zz);
    return { x, z: zz, y, vol: false };
  });
  const p = staPlek(mx, mz, 5, 9);
  O = { soort: 'ongeval', autos, spots, x: mx, z: mz, y: m[1], getuige: persoon(p), t: 0, zei: 0 };
  return true;
}
function stapOngeval(dt) {
  const c = O.autos[0];
  O.t += dt;
  if (Math.random() < dt * 5 && !c.hide)
    puff(
      0,
      c.x + Math.cos(c.h) * 1.4,
      c.y + 1,
      c.z - Math.sin(c.h) * 1.4,
      0.1,
      1.1,
      0.1,
      0.3,
      2,
      [0.5, 0.5, 0.52],
      0.45
    );
  const d = afstand(O);
  if (!O.zei && d < 35) {
    O.zei = 1;
    say(O.getuige, 'Niemand is gewond, maar ze staan midden op de weg', 4);
    ui.toast('Stap uit en zet drie pionnen neer voor de botsing', 'ongeval');
    O.spots.forEach((s, i) => (ringen[i].visible = !s.vol));
  }
}
const spot = () => O.spots.findIndex(s => !s.vol && Math.hypot(s.x - pl.x, s.z - pl.z) < 2.6);

// ---------- verdachte in een woning: aanbellen, naar binnen en hem vinden. Hij gaat rustig mee
const SMOES = [
  'Goed dan. Ik zat hier toch niet lekker.',
  'Hoe wist je dat ik achter de plant stond?',
  'Ik ga mee. Mag ik eerst mijn thee op?',
  'Ik woon hier. Nou ja, sinds vanmiddag.',
  'Oké, oké. Dit was geen goede schuilplek.',
];
function startHuis(plek) {
  const mag = d => d.kant === 'voor' && d.open && kanIn(d),
    ver = d => Math.hypot(d.x - pl.x, d.z - pl.z) > 60;
  // liefst bij de plek van de melding; is de stad daar nog niet geladen, dan een huis dichterbij
  const L = deuren(plek.x, plek.z, 120, mag).filter(ver),
    d = kies(L.length ? L.slice(0, 25) : deuren(pl.x, pl.z, 350, mag).filter(ver));
  if (!d) return false;
  const dief = persoon(d),
    straat = streetAt(d.x, d.z);
  O = {
    soort: 'huis',
    deur: d,
    x: d.x + d.nx,
    y: d.y,
    z: d.z + d.nz,
    dief,
    t: 0,
    zei: 0,
    binnen: false,
    naam: straat && `aan ${straat}`,
  };
  O.gast = zetInHuis(d, dief, {
    tekst: 'Aanhouden',
    binnen() {
      if (!O || O.dief !== dief) return;
      if (!O.binnen) ui.toast('Hij is hier ergens. Kijk in alle kamers', 'huis');
      O.binnen = true;
    },
    aangesproken() {
      if (!O || O.dief !== dief || O.mee) return;
      O.mee = 1.8;
      say(dief, kies(SMOES), 4);
      sfx.piep?.();
    },
  });
  return true;
}
function stapHuis(dt) {
  O.t += dt;
  if (O.mee) {
    // even laten uitpraten, dan is de zaak rond
    if ((O.mee -= dt) <= 0)
      ctx.klaar(true, 'rustig aangehouden in de woning', Math.round(clamp((200 - O.t) * 0.6, 0, 90)));
    return;
  }
  if (!O.zei && afstand(O) < 30) {
    O.zei = 1;
    ui.toast('Hij zit in dit huis. Bel aan bij de voordeur', 'huis');
  }
  if (O.t > 360) ctx.klaar(false, 'door collega’s aangehouden');
}

// ---------- wat de dienst van buiten aanroept
const START = {
  controle: startControle,
  diefstal: startDiefstal,
  zoek: startZoek,
  ongeval: startOngeval,
  huis: startHuis,
};
export function startOpdracht(soort, plek, dienst) {
  ruimOpdracht();
  ctx = dienst;
  return START[soort](plek);
}
export function stapOpdracht(dt, sirene) {
  if (!O) return;
  ({ controle: stapControle, diefstal: stapDiefstal, zoek: stapZoek, ongeval: stapOngeval, huis: stapHuis })[O.soort](
    dt,
    sirene
  );
}

/** na het besluit rijdt de gecontroleerde auto weer weg */
export function naloopOpdracht(dt) {
  if (O?.soort === 'controle' && O.fase === 'weg') rij(dt, 8);
}

/** waar de routelijn heen wijst; bij zoeken is dat de plek van de melding, niet de vermiste zelf */
export function doelOpdracht() {
  if (!O) return null;
  return O.soort === 'controle' ? O.c : O.soort === 'diefstal' ? O.dief : O.soort === 'zoek' ? O.midden : O;
}
/** ben je ter plaatse (voor de aanrijtijd) */
export function terPlaatse() {
  const q = doelOpdracht();
  return !!q && afstand(q) < (O.soort === 'zoek' ? 60 : 45);
}

function actie() {
  if (!O || pl.mode !== 'walk') return null;
  if (O.soort === 'controle' && O.fase === 'staat') {
    const r = raam(O.c);
    if (Math.hypot(r.x - pl.x, r.z - pl.z) < 3 || afstand(O.c) < 3.6) return { txt: 'Controle doen', f: doeControle };
  }
  if (O.soort === 'zoek' && afstand(O.mens) < 4)
    return {
      txt: 'Breng naar huis',
      f: () => {
        say(O.mens, O.wie.dank, 3);
        ctx.klaar(true, 'gevonden en thuisgebracht', Math.round(clamp((150 - O.t) * 0.8, 0, 90)));
      },
    };
  if (O.soort === 'ongeval') {
    const i = spot();
    if (i >= 0)
      return {
        txt: 'Zet een pion neer',
        f: () => {
          O.spots[i].vol = true;
          ringen[i].visible = false;
          pionnen[i].visible = true;
          speel('klik', 0.9);
          if (O.spots.every(s => s.vol)) {
            say(O.getuige, 'Mooi, nu rijdt niemand er meer bovenop', 3);
            ctx.klaar(true, 'weg veilig afgezet', Math.round(clamp((60 - O.t) * 1.2, 0, 60)), null, 3);
          }
        },
      };
  }
  return null;
}
export const actieOpdracht = () => {
  const a = actie();
  if (!a) return false;
  a.f();
  return true;
};
export const promptOpdracht = () => {
  const a = actie();
  return a ? { t: 'dienst', txt: a.txt } : null;
};

/** wat er linksboven bij de melding staat */
export function standOpdracht() {
  if (!O) return {};
  const uit = pl.mode === 'car';
  if (O.soort === 'controle') {
    if (O.fase === 'rijdt')
      return {
        balk: { naam: 'Stopteken geven', p: clamp(O.zien / 1.2, 0, 1), kl: '#4d8dff' },
        toets: ['H', 'Zwaailicht, vlak erachter'],
      };
    if (O.fase === 'staat') return { toets: uit ? ['E', 'Stap uit'] : ['E', 'Controle bij het raam'] };
    return {};
  }
  if (O.soort === 'zoek') {
    const d = afstand(O.mens),
      near = d < 70;
    return {
      s: `${O.wie.wie[0].toUpperCase()}${O.wie.wie.slice(1)}`,
      balk: {
        naam: d < 8 ? 'Heet' : d < 25 ? 'Warm' : near ? 'Lauw' : 'Koud',
        p: clamp(1 - d / 110, 0.03, 1),
        kl: d < 25 ? '#f97316' : '#4d8dff',
      },
      toets: !uit && d < 4 ? ['E', 'Breng naar huis'] : uit && d < 30 ? ['E', 'Stap uit en zoek te voet'] : null,
    };
  }
  if (O.soort === 'ongeval') {
    const n = O.spots.filter(s => s.vol).length;
    return { s: `Pionnen ${n} van 3`, toets: afstand(O) < 35 ? ['E', uit ? 'Stap uit' : 'Pion neerzetten'] : null };
  }
  if (O.soort === 'huis') {
    const in_ = inHuis() === O.deur.gebouw;
    return {
      s: in_ ? 'Zoek in alle kamers' : 'Hij zit binnen',
      toets: in_ ? ['E', 'Aanhouden'] : afstand(O) < 35 ? ['E', uit ? 'Stap uit' : 'Aanbellen'] : null,
    };
  }
  return { toets: afstand(O.dief) < 90 ? ['H', 'Sirene uit is stiller'] : null };
}
export const personenOpdracht = () =>
  !O
    ? []
    : O.soort === 'diefstal'
      ? [O.dief]
      : O.soort === 'zoek'
        ? [O.mens]
        : O.soort === 'ongeval'
          ? [O.getuige]
          : [];
export function markersOpdracht() {
  if (!O) return [];
  if (O.soort === 'zoek') {
    const m = O.mens;
    return [
      { x: O.midden.x, z: O.midden.z, r: 13, c: '#2563eb', s: '#fff', tx: '?' },
      ...(afstand(m) < 30 ? [{ x: m.x, z: m.z, r: 7, c: '#f97316', s: '#fff', tx: '!' }] : []),
    ];
  }
  if (O.soort === 'ongeval')
    return [
      { x: O.x, z: O.z, r: 9.5, c: '#dc2626', s: '#fff', tx: '!' },
      ...(O.zei
        ? O.spots.filter(s => !s.vol).map(s => ({ x: s.x, z: s.z, r: 4, c: '#2563eb', s: '#fff', tx: '' }))
        : []),
    ];
  const q = doelOpdracht();
  return [{ x: q.x, z: q.z, r: 9.5, c: '#2563eb', s: '#fff', tx: '!' }];
}
