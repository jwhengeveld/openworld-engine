// De speurtocht van het vrije spel: gouden sterren die verspreid door de stad staan. De eerste ronde zijn het de vaste
// plekken van de stad, daarna telkens tien andere. De stand wordt bewaard, ook als je even een ander spel speelt.
import { STAD } from '../../engine/kern/stad.js';
import * as T from 'three';
import { G, ground } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { nearest, streetAt } from '../../engine/wereld/net.js';
import { S, save, addMoney } from '../../engine/kern/voortgang.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { sparks } from '../../engine/effect/fx.js';
import { setWay, goTo, game, PLACES } from '../game.js';
import { toonUitslag, sluitUitslag } from '../uitslag.js';
import { getal } from '../../engine/kern/taal/taal.js';
import { t as tekst } from './taal/index.js';

const VAST = STAD.sterren || [];
const plekken = () => PLACES.filter(p => typeof p[2] === 'number'); // ook wat ontdek.js er later bij zet
const BINNEN = ['garage', 'fietspomp', 'galecopperbrug']; // geen ster binnen of op de snelwegbrug
const RIJWEG = k => k <= 7;

export const vrijState = { active: false, found: 0, total: VAST.length, ronde: 1, klaar: false };
const sterren = [];
let weg = false,
  uitslagOpen = false,
  bewaarT = 0;

/** een ster hoort buiten en bereikbaar te staan: op of vlak naast een pad blijft hij, anders schuift hij erop (nooit in een gebouw of tuin) */
function veiligePlek(x, z) {
  const op = nearest(x, z, () => true, 12);
  if (op && Math.hypot(op.x - x, op.z - z) <= 2) return { x, z, y: ground(x, z, op.y + 1.5).h };
  const q = op || nearest(x, z, RIJWEG, 120);
  return q ? { x: q.x, z: q.z, y: q.y } : { x, z, y: ground(x, z, 2.5).h };
}
function naamVan(x, z) {
  let best = null,
    bd = 220;
  for (const p of plekken()) {
    const d = Math.hypot(p[2] - x, p[3] - z);
    if (d < bd) {
      bd = d;
      best = p[1];
    }
  }
  if (best) return `bij ${best}`;
  const s = streetAt(x, z);
  return s ? tekst('ster.opDe', { straat: s }) : tekst('ster.gevonden');
}
/** tien nieuwe plekken, ruim uit elkaar, verspreid over de hele kaart */
function nieuwePlekken() {
  // bekende plekken van de stad; zijn dat er te weinig voor steeds nieuwe rondes, dan ook huisadressen
  const vast = plekken()
      .filter(p => !BINNEN.includes(p[0]))
      .map(p => [p[2], p[3]]),
    bron = vast.length >= 2 * VAST.length ? vast : [...vast, ...(game.addr || []).map(a => [a.x, a.z])];
  const bak = bron
      .map(p => [p, Math.random()])
      .sort((a, b) => a[1] - b[1])
      .map(a => a[0]),
    uit = [];
  for (const [x, z] of bak) {
    if (uit.length >= VAST.length) break;
    const q = nearest(x + (Math.random() - 0.5) * 90, z + (Math.random() - 0.5) * 90, RIJWEG, 200);
    if (
      q &&
      !uit.some(o => Math.hypot(o[0] - q.x, o[1] - q.z) < 220) &&
      !VAST.some(o => Math.hypot(o[0] - q.x, o[1] - q.z) < 60)
    )
      uit.push([Math.round(q.x), Math.round(q.z)]);
  }
  return uit.length >= 3 ? uit : VAST;
}

/** wat er bewaard wordt: ronde, de plekken van die ronde, wat gepakt is, de tijd en de beste tijd */
function bewaard() {
  let b = S.speurtocht;
  if (!b || !Array.isArray(b.plekken) || !Array.isArray(b.gepakt))
    b = S.speurtocht = { ronde: 1, plekken: VAST, gepakt: [], tijd: 0, beste: b?.beste || 0 };
  if (b.ronde === 1) b.plekken = VAST;
  return b;
}

let scene = null;
export function buildSterren(sc) {
  scene = sc;
  const vorm = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5,
      r = i % 2 ? 0.42 : 0.95;
    vorm[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  const geo = new T.ExtrudeGeometry(vorm, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 1,
  });
  geo.center();
  const mat = new T.MeshStandardMaterial({
    color: 0xffd24a,
    emissive: 0xc88400,
    emissiveIntensity: 0.9,
    roughness: 0.25,
    metalness: 0.7,
  });
  // een dunne lijn boven de ster: zo zie je hem ook van een straat verderop
  const lijnGeo = new T.CylinderGeometry(0.05, 0.05, 22, 5, 1, true);
  lijnGeo.translate(0, 12.5, 0);
  const lijnMat = new T.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.45, depthWrite: false });
  for (let i = 0; i < VAST.length; i++) {
    const g = new T.Group(),
      m = new T.Mesh(geo, mat),
      l = new T.Mesh(lijnGeo, lijnMat);
    g.add(m, l);
    g.visible = false;
    scene.add(g);
    sterren.push({ x: 0, z: 0, y: 0, g, m, taken: true });
  }
}

function zet() {
  const b = bewaard();
  vrijState.total = Math.min(b.plekken.length, sterren.length);
  vrijState.ronde = b.ronde;
  sterren.forEach((s, i) => {
    const p = b.plekken[i];
    s.taken = !p || b.gepakt.includes(i);
    if (p) {
      const q = veiligePlek(p[0], p[1]);
      s.x = q.x;
      s.z = q.z;
      s.y = q.y + 1.3;
      s.g.position.set(s.x, s.y, s.z);
    }
    s.g.visible = !s.taken;
  });
  vrijState.found = b.gepakt.length;
  vrijState.klaar = vrijState.total > 0 && vrijState.found >= vrijState.total;
}

export function startVrijStars() {
  vrijState.active = true;
  const b = bewaard();
  if (b.plekken.length && b.gepakt.length >= b.plekken.length) volgendeRonde();
  else zet();
}

/** na de tiende ster: tien nieuwe plekken */
export function volgendeRonde() {
  const b = bewaard();
  b.ronde++;
  b.plekken = nieuwePlekken();
  b.gepakt = [];
  b.tijd = 0;
  save();
  wijsAf();
  zet();
  ui.toast(tekst('ster.rondeDeSterren', { n: b.ronde }), `ronde${b.ronde}`);
}
/** dezelfde ronde nog eens vanaf nul */
export function opnieuwZoeken() {
  const b = bewaard();
  b.gepakt = [];
  b.tijd = 0;
  save();
  wijsAf();
  zet();
  ui.toast(tekst('ster.deSterrenStaan'), 'opnieuw');
}

export function stopVrijStars() {
  if (vrijState.active) save();
  vrijState.active = false;
  for (const s of sterren) s.g.visible = false;
  if (uitslagOpen) {
    sluitUitslag();
    uitslagOpen = false;
  }
  weg = false;
}

/** de dichtstbijzijnde ster die er nog staat */
export function dichtste() {
  let best = null,
    bd = 1e9;
  for (const s of sterren)
    if (!s.taken) {
      const d = Math.hypot(s.x - pl.x, s.z - pl.z);
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
  return best && { s: best, d: bd };
}
/** hoe ver en welke kant op een plek ligt, gezien vanuit de camera: "120 m, rechts" */
export function waarheen(x, z) {
  const d = Math.hypot(x - pl.x, z - pl.z),
    c = G.camDir || { x: 0, z: -1 },
    L = Math.hypot(c.x, c.z) || 1,
    fx = c.x / L,
    fz = c.z / L,
    dx = x - pl.x,
    dz = z - pl.z;
  const voor = (dx * fx + dz * fz) / (d || 1),
    rechts = (dz * fx - dx * fz) / (d || 1);
  const kant =
    d < 12
      ? tekst('ster.vlakbij')
      : voor > 0.8
        ? tekst('ster.rechtVooruit')
        : voor < -0.8
          ? tekst('ster.achterJe')
          : voor > 0.3
            ? rechts > 0
              ? tekst('ster.rechtsVooruit')
              : tekst('ster.linksVooruit')
            : rechts > 0
              ? tekst('ster.rechts')
              : tekst('ster.links');
  const m = d < 995 ? `${Math.round(d / 10) * 10 || 10} m` : `${getal(d / 1000, 1)} km`;
  return `${m}, ${kant}`;
}
export function richting() {
  const q = dichtste();
  return q ? tekst('ster.volgendeSter', { waar: waarheen(q.s.x, q.s.z) }) : '';
}

export function wijsWeg() {
  const q = dichtste();
  if (!q) return;
  goTo(q.s.x, q.s.z, 1);
  weg = q.s;
  ui.toast(tekst('ster.deWegNaar', { waar: naamVan(q.s.x, q.s.z) }), 'sterweg');
}
export const wijst = () => !!weg && !!game.way;
export function wijsAf() {
  if (weg && game.way && Math.hypot(game.way.x - weg.x, game.way.z - weg.z) < 2) setWay(null);
  weg = false;
}

const tijdTekst = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function einde() {
  const b = bewaard(),
    nieuw = !b.beste || b.tijd < b.beste,
    oud = b.beste,
    bonus = 200 + (b.ronde > 1 ? 100 : 0);
  if (nieuw) b.beste = Math.round(b.tijd);
  vrijState.klaar = true;
  save();
  addMoney(bonus);
  sfx.win?.();
  uitslagOpen = true;
  const rijen = [{ naam: tekst('ster.dezeRonde'), tijd: tijdTekst(b.tijd), ik: true }];
  if (oud) rijen.push({ naam: tekst('ster.besteTotNu'), tijd: tijdTekst(oud) });
  toonUitslag({
    kop: tekst('ster.alle', { n: vrijState.total }),
    meta: { sterren: vrijState.total },
    baan: tekst('ster.ronde', { n: b.ronde }),
    rijen,
    tekst: [tekst('ster.erbij', { e: bonus }), oud && nieuw ? tekst('ster.snelste') : '', tekst('ster.anders')]
      .filter(Boolean)
      .join(' '),
    knoppen: [
      [
        tekst('spel.volgendeRonde'),
        () => {
          uitslagOpen = false;
          volgendeRonde();
        },
      ],
      [
        tekst('ster.eerstRondkijken'),
        () => {
          uitslagOpen = false;
        },
      ],
    ],
  });
}

export function updateVrijStars(dt) {
  if (!vrijState.active) return;
  const b = bewaard();
  if (!vrijState.klaar && G.speelt?.() !== false) {
    b.tijd += dt;
    if ((bewaarT += dt) > 10) {
      bewaarT = 0;
      save();
    }
  }
  const r = pl.mode === 'car' ? 3.8 : 3;
  for (let i = 0; i < sterren.length; i++) {
    const s = sterren[i];
    if (s.taken) continue;
    s.m.rotation.y += dt * 2.2;
    s.m.position.y = Math.sin(G.time * 3.5 + s.x) * 0.2;
    if (Math.hypot(s.x - pl.x, s.z - pl.z) < r && pl.mode !== 'drone') {
      s.taken = true;
      s.g.visible = false;
      b.gepakt.push(i);
      vrijState.found = b.gepakt.length;
      addMoney(20);
      sfx.ring?.();
      sparks(s.x, s.y, s.z, 18);
      if (weg === s) wijsAf();
      save();
      if (vrijState.found >= vrijState.total) einde();
      else {
        const rest = vrijState.total - vrijState.found;
        G.big?.(
          tekst('ster.sterVan', { n: vrijState.found, tot: vrijState.total }),
          tekst('ster.gepakt', { waar: naamVan(s.x, s.z).replace(/^./, c => c.toUpperCase()), e: 20, n: rest }),
          'win'
        );
      }
    }
  }
}

export function vrijMarkers() {
  if (!vrijState.active) return [];
  const q = dichtste();
  return sterren
    .filter(s => !s.taken)
    .map(s => ({ x: s.x, z: s.z, r: q?.s === s ? 9 : 6.5, c: '#ffd24a', s: '#78350f', tx: '★' }));
}
