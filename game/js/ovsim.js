// Volwaardige U-OV Bus & Tram Simulator voor Nieuwegein:
// Echte voertuigtypes (CAF Urbos 100 tram, VDL Citea SLF-120 Electric, Ebusco 2.2, Qbuzz streekbus, Solaris Urbino 12),
// realistische routes langs Nieuwegeinse wijken, dienstregeling met punctualiteit, halte-omroep, deuren en comfort.
import * as T from 'three';
import { G, ground, clamp } from './core.js';
import { cars, makeCar } from './actors.js';
import { nearest, CARS } from './net.js';
import { pl, enterCar, leave, applyHandlingPreset } from './player.js';
import { busLijn } from './wagens.js';
import { boardTramDriver } from './tram.js';
import { goTo, addMoney } from './game.js';
import { ui } from './ui.js';
import { sfx, speak } from './audio.js';

export const OV_SHIFTS = [
  {
    id: 'tram20', kind: 'tram', lijn: '20', operator: 'U-OV',
    voertuig: 'CAF Urbos 100 (7-delig)', label: 'Tram 20', trackIdx: 0,
    routeNaam: 'Zuilenstein → Nieuwegein City → Nieuwegein-Zuid',
    col: [.86, .50, .008],
  },
  {
    id: 'tram21', kind: 'tram', lijn: '21', operator: 'U-OV',
    voertuig: 'CAF Urbos 100 (7-delig)', label: 'Tram 21', trackIdx: 2,
    routeNaam: 'Zuilenstein → Nieuwegein City → IJsselstein-Zuid',
    col: [.86, .50, .008],
  },
  {
    id: 'bus74', kind: 'bus', lijn: '74', operator: 'U-OV',
    voertuig: 'VDL Citea SLF-120 Electric', label: 'Bus 74',
    routeNaam: 'Nieuwegein City → Fokkesteeg → Vreeswijk Sluis',
    col: [.86, .52, .006],
    stops: [
      { naam: 'Nieuwegein City (Perron A)', x: -45, z: -176, sec: 0 },
      { naam: 'Merwestein', x: 260, z: 185, sec: 55 },
      { naam: 'Fokkesteeg', x: 350, z: 760, sec: 120 },
      { naam: 'Park Oudegein', x: 180, z: 1320, sec: 185 },
      { naam: 'Vreeswijk Sluis', x: 480, z: 2050, sec: 260 },
    ],
  },
  {
    id: 'bus77', kind: 'bus', lijn: '77', operator: 'U-OV',
    voertuig: 'Ebusco 2.2 Electric', label: 'Bus 77',
    routeNaam: 'Nieuwegein City → Batau-Noord → Galecop',
    col: [.84, .56, .01],
    stops: [
      { naam: 'Nieuwegein City (Perron B)', x: 40, z: -40, sec: 0 },
      { naam: 'Batau-Zuid', x: -340, z: -640, sec: 75 },
      { naam: 'Batau-Noord', x: -480, z: -1460, sec: 155 },
      { naam: 'Galecop West', x: -240, z: -2220, sec: 235 },
      { naam: 'Galecop P+R', x: 520, z: -2320, sec: 310 },
    ],
  },
  {
    id: 'bus48', kind: 'bus', lijn: '48', operator: 'Qbuzz',
    voertuig: 'Qbuzz Streekbus (Mercedes Citaro)', label: 'Bus 48',
    routeNaam: 'Nieuwegein City → Jutphaas → Rijnhuizen → Plettenburg',
    col: [.10, .32, .14],
    stops: [
      { naam: 'Nieuwegein City (Streek)', x: -45, z: -176, sec: 0 },
      { naam: 'Jutphaas-Wijkersloot', x: 360, z: -560, sec: 75 },
      { naam: 'Rijnhuizen', x: 860, z: -620, sec: 140 },
      { naam: 'Plettenburg', x: 1180, z: 220, sec: 220 },
    ],
  },
  {
    id: 'bus66', kind: 'bus', lijn: '66', operator: 'U-OV',
    voertuig: 'Solaris Urbino 12 Electric', label: 'Bus 66',
    routeNaam: 'Nieuwegein City → Het Klooster → De Wiers',
    col: [.82, .48, .005],
    stops: [
      { naam: 'Nieuwegein City', x: -45, z: -176, sec: 0 },
      { naam: 'Merwestein Oost', x: 460, z: 180, sec: 60 },
      { naam: 'Het Klooster', x: 1460, z: 180, sec: 145 },
      { naam: 'De Wiers / Inundatiedok', x: 1320, z: 980, sec: 225 },
    ],
  },
];

export const ovState = {
  active: false,
  shift: OV_SHIFTS[0],
  stopIdx: 0,
  elapsed: 0,
  baseHourSec: 0,
  doorsOpen: false,
  dwellLeft: 0,
  comfort: 1.0,
  passengers: 12,
  announced: false,
  deltaSec: 0,
  dist: 0,
  done: false,
  busCar: null,
};

let scene = null, stopZone = null, stopBeacon = null, stopShelter = null;
const waiters = [];

function fmtClock(sec) {
  const s = ((Math.round(sec) % 86400) + 86400) % 86400;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function snapStopToRoad(st) {
  const q = nearest(st.x, st.z, CARS, 120);
  if (q) return { ...st, x: q.x, z: q.z, h: q.h, y: ground(q.x, q.z, 2.5).h };
  return { ...st, h: 0, y: ground(st.x, st.z, 2.5).h };
}

export function buildOvSim(sc) {
  scene = sc;
  const grp = new T.Group();
  const baseMat = new T.MeshBasicMaterial({ color: 0xffc400, transparent: true, opacity: 0.32, side: T.DoubleSide, depthWrite: false });
  const pad = new T.Mesh(new T.PlaneGeometry(12, 3.6).rotateX(-Math.PI / 2), baseMat);
  pad.position.y = 0.14;
  const edge = new T.LineSegments(
    new T.EdgesGeometry(new T.BoxGeometry(12, 0.25, 3.6)),
    new T.LineBasicMaterial({ color: 0x0b3f9e })
  );
  edge.position.y = 0.24;
  grp.add(pad, edge);
  grp.visible = false;
  stopZone = grp;
  scene.add(stopZone);

  const bGrp = new T.Group();
  const pole = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 4.4, 8), new T.MeshStandardMaterial({ color: 0x1a2638, metalness: 0.6 }));
  pole.position.y = 2.2;
  const sign = new T.Mesh(new T.BoxGeometry(1.1, 1.1, 0.16), new T.MeshBasicMaterial({ color: 0x0b3f9e }));
  sign.position.y = 4.65;
  const stripe = new T.Mesh(new T.BoxGeometry(1.14, 0.30, 0.20), new T.MeshBasicMaterial({ color: 0xffd24a }));
  stripe.position.y = 4.65;
  bGrp.add(pole, sign, stripe);
  bGrp.visible = false;
  stopBeacon = bGrp;
  scene.add(stopBeacon);

  // 3D U-OV Abri (glazen wachthokje) + 4 wachtende passagiers
  stopShelter = new T.Group();
  const metal = new T.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.65 });
  const gls = new T.MeshStandardMaterial({ color: 0x88b4d4, roughness: 0.1, transparent: true, opacity: 0.42 });
  const roof = new T.Mesh(new T.BoxGeometry(4.6, 0.16, 1.8), metal); roof.position.set(0, 2.55, 0);
  const back = new T.Mesh(new T.BoxGeometry(4.4, 2.1, 0.08), gls); back.position.set(0, 1.4, -0.75);
  const bench = new T.Mesh(new T.BoxGeometry(2.6, 0.12, 0.42), new T.MeshStandardMaterial({ color: 0x8a5a2b })); bench.position.set(0, 0.55, -0.45);
  for (const x of [-2.1, 2.1]) {
    const leg = new T.Mesh(new T.BoxGeometry(0.12, 2.55, 0.12), metal); leg.position.set(x, 1.28, -0.75); stopShelter.add(leg);
  }
  stopShelter.add(roof, back, bench);
  stopShelter.visible = false;
  scene.add(stopShelter);

  const pColors = [0xdc2626, 0x2563eb, 0x16a34a, 0x9333ea];
  for (let i = 0; i < 4; i++) {
    const wg = new T.Group();
    const bdy = new T.Mesh(new T.BoxGeometry(0.42, 0.68, 0.24), new T.MeshStandardMaterial({ color: pColors[i] })); bdy.position.y = 1.02;
    const hd = new T.Mesh(new T.SphereGeometry(0.16, 8, 6), new T.MeshStandardMaterial({ color: 0xe6be9e })); hd.position.y = 1.56;
    const lg = new T.Mesh(new T.BoxGeometry(0.36, 0.68, 0.22), new T.MeshStandardMaterial({ color: 0x1e293b })); lg.position.y = 0.34;
    wg.add(bdy, hd, lg);
    wg.visible = false;
    scene.add(wg);
    waiters.push(wg);
  }
}

let snappedStops = [];

export function startOvSim(shiftId = 'bus74') {
  stopOvSim();
  const sh = OV_SHIFTS.find(s => s.id === shiftId) || OV_SHIFTS[0];
  ovState.active = true;
  ovState.shift = sh;
  ovState.stopIdx = 0;
  ovState.elapsed = 0;
  ovState.baseHourSec = Math.floor(G.hour * 3600);
  ovState.doorsOpen = false;
  ovState.dwellLeft = 0;
  ovState.comfort = 1.0;
  ovState.passengers = 10 + Math.floor(Math.random() * 12);
  ovState.announced = false;
  ovState.deltaSec = 0;
  ovState.done = false;
  G.ovDoorsLocked = false;

  if (sh.kind === 'tram') {
    if (pl.mode !== 'walk') leave(true);
    const t = boardTramDriver(sh.trackIdx || 0);
    if (t) ui.toast(`${sh.operator} Lijn ${sh.lijn} (${sh.voertuig}) — W gas, S rem, E deuren, H bel`, 'ov');
    return;
  }

  // Bus-dienst
  snappedStops = sh.stops.map(snapStopToRoad);
  ovState.stopIdx = Math.min(1, snappedStops.length - 1);
  const startPos = snappedStops[0];
  const busCar = makeCar({
    type: 'bus', col: sh.col,
    x: startPos.x, z: startPos.z, y: startPos.y, h: startPos.h,
    state: 'park', gestolen: true,
  });
  const eindNaam = sh.stops[sh.stops.length - 1].naam.split('(')[0].trim();
  busCar.id = busLijn(`${sh.lijn}  ${eindNaam}`);
  cars.add(busCar);
  ovState.busCar = busCar;
  enterCar(busCar);
  pl.fp = false;
  applyHandlingPreset('realistisch');

  const nx = snappedStops[ovState.stopIdx];
  if (nx) {
    try { goTo(nx.x, nx.z, 1); } catch {}
    placeStopMarker(nx);
  }
  ui.toast(`${sh.operator} Lijn ${sh.lijn} · ${sh.voertuig} — rijd naar ${nx?.naam || 'volgende halte'}!`, 'ov');
}

function placeStopMarker(st) {
  if (!stopZone || !stopBeacon || !st) return;
  const sx = Math.sin(st.h || 0), cx = Math.cos(st.h || 0);
  stopZone.visible = true;
  stopZone.position.set(st.x, st.y, st.z);
  stopZone.rotation.y = st.h || 0;
  stopBeacon.visible = true;
  stopBeacon.position.set(st.x - sx * 2.6, st.y, st.z - cx * 2.6);
  if (stopShelter) {
    stopShelter.visible = true;
    stopShelter.position.set(st.x - sx * 4.1, st.y, st.z - cx * 4.1);
    stopShelter.rotation.y = st.h || 0;
  }
  waiters.forEach((w, i) => {
    w.visible = true;
    const off = (i - 1.5) * 1.1;
    w.position.set(st.x - sx * 3.1 + cx * off, st.y, st.z - cx * 3.1 - sx * off);
  });
}

export function skipOvStop() {
  if (!ovState.active || ovState.shift.kind !== 'bus' || ovState.done) return;
  ovState.stopIdx++;
  ovState.announced = false;
  if (ovState.stopIdx >= snappedStops.length) {
    ovState.done = true;
    if (stopZone) stopZone.visible = false;
    if (stopBeacon) stopBeacon.visible = false;
    if (stopShelter) stopShelter.visible = false;
    waiters.forEach(w => { w.visible = false; });
    sfx.win?.();
  } else {
    const nx = snappedStops[ovState.stopIdx];
    ovState.elapsed = nx.sec - 45;
    placeStopMarker(nx);
    try { goTo(nx.x, nx.z, 1); } catch {}
    ui.toast(`Volgende halte: ${nx.naam}`, 'ovnext');
  }
}

export function stopOvSim() {
  ovState.active = false;
  ovState.doorsOpen = false;
  ovState.done = false;
  G.ovDoorsLocked = false;
  if (stopZone) stopZone.visible = false;
  if (stopBeacon) stopBeacon.visible = false;
  if (stopShelter) stopShelter.visible = false;
  waiters.forEach(w => { w.visible = false; });
  if (ovState.busCar && !ovState.busCar.driven) { cars.del(ovState.busCar); }
  else if (ovState.busCar) { const c = ovState.busCar; if (pl.car === c) leave(true); cars.del(c); }
  ovState.busCar = null;
}

export function ovNearPrompt() {
  if (!ovState.active || ovState.shift.kind !== 'bus' || ovState.done) return null;
  const st = snappedStops[ovState.stopIdx];
  if (!st) return null;
  if (ovState.doorsOpen) {
    return { txt: ovState.dwellLeft > 0 ? `Passagiers stappen in (${Math.ceil(ovState.dwellLeft)}s)...` : 'Busdeuren sluiten & vertrekken' };
  }
  const d = Math.hypot(pl.x - st.x, pl.z - st.z);
  if (d < 10.5 && Math.abs(pl.v || 0) < 1.8) return { txt: `Busdeuren openen (${st.naam})` };
  return null;
}

export function ovDoorAction() {
  if (!ovState.active || ovState.shift.kind !== 'bus' || ovState.done) return false;
  const st = snappedStops[ovState.stopIdx];
  if (!st) return false;

  if (ovState.doorsOpen) {
    if (ovState.dwellLeft > 0) {
      ui.toast('Wacht even, reizigers stappen nog in!', 'ovwait');
      return true;
    }
    ovState.doorsOpen = false;
    G.ovDoorsLocked = false;
    sfx.doorT?.(1);
    const pts = Math.round((30 + Math.max(0, 20 - Math.abs(ovState.deltaSec) * 0.5)) * (0.4 + 0.6 * ovState.comfort));
    addMoney(pts);
    ovState.stopIdx++;
    ovState.announced = false;
    if (ovState.stopIdx >= snappedStops.length) {
      ovState.done = true;
      if (stopZone) stopZone.visible = false;
      if (stopBeacon) stopBeacon.visible = false;
      sfx.win?.();
      ui.toast(`Rit voltooid! Lijn ${ovState.shift.lijn} binnen (+€${pts}) · Comfort ${Math.round(ovState.comfort * 100)}%`, 'ovwin');
    } else {
      const nx = snappedStops[ovState.stopIdx];
      placeStopMarker(nx);
      try { goTo(nx.x, nx.z, 1); } catch {}
      ui.toast(`+€${pts} · Volgende halte: ${nx.naam}`, 'ovnext');
    }
    return true;
  }

  const d = Math.hypot(pl.x - st.x, pl.z - st.z);
  if (d < 10.5 && Math.abs(pl.v || 0) < 1.8) {
    ovState.doorsOpen = true;
    ovState.dwellLeft = 4.2;
    G.ovDoorsLocked = true;
    sfx.doorT?.(1);
    speak?.(`Halte ${st.naam}`);
    waiters.forEach(w => { w.visible = false; });
    const board = Math.floor(Math.random() * 8) - 2;
    ovState.passengers = clamp(ovState.passengers + board, 4, 48);
    ui.toast(`Halte ${st.naam} — deuren open! Reizigers: ${ovState.passengers}`, 'ovopen');
    return true;
  }
  return false;
}

export function updateOvSim(dt) {
  if (!ovState.active) return;
  ovState.elapsed += dt;

  if (ovState.shift.kind === 'tram') {
    const t = pl.tram;
    if (t) {
      ovState.passengers = t.pax ? t.pax.filter(Boolean).length : 0;
      ovState.comfort = t.comfort ?? 1;
      ovState.dist = t.nextStop ? Math.max(0, Math.round(t.nextStop.s - t.s)) : 0;
    }
    return;
  }

  if (ovState.done) return;
  const st = snappedStops[ovState.stopIdx];
  if (!st) return;

  if (ovState.doorsOpen && ovState.dwellLeft > 0) {
    ovState.dwellLeft = Math.max(0, ovState.dwellLeft - dt);
  }
  if (stopBeacon && stopBeacon.visible) {
    stopBeacon.rotation.y += dt * 1.4;
  }

  const d = Math.hypot(pl.x - st.x, pl.z - st.z);
  ovState.dist = Math.round(d);
  ovState.deltaSec = Math.round(ovState.elapsed - st.sec + 55);
  ovState.overspeed = Math.abs(pl.v || 0) * 3.6 > 56;

  // Comfort daalt bij te hard remmen, wild sturen of te hard rijden binnen de bebouwde kom
  if ((pl.mode === 'car' && (pl.skid || 0) > 0.35 && Math.abs(pl.v) > 6) || ovState.overspeed) {
    ovState.comfort = clamp(ovState.comfort - dt * (ovState.overspeed ? 0.05 : 0.14), 0, 1);
  } else {
    ovState.comfort = clamp(ovState.comfort + dt * 0.015, 0, 1);
  }

  // Automatische halte-omroep op 115 m
  if (!ovState.announced && d < 115) {
    ovState.announced = true;
    sfx.gong?.();
    speak?.(`Volgende halte: ${st.naam}`);
    ui.toast(`Omroep: Volgende halte ${st.naam}`, 'ovann');
  }
}

export function getOvHudInfo() {
  if (!ovState.active) return null;
  const sh = ovState.shift;
  if (sh.kind === 'tram') {
    const t = pl.tram;
    const stopNaam = t?.at?.n || t?.nextStop?.n || 'Onderweg';
    return {
      title: `${sh.operator} Tram ${sh.lijn}`,
      sub: sh.voertuig,
      stop: stopNaam,
      sched: fmtClock(ovState.baseHourSec + ovState.elapsed),
      delta: 'Op spoor',
      deltaCls: 'ok',
      dist: `${ovState.dist} m`,
      comfort: Math.round(ovState.comfort * 100),
      pax: ovState.passengers,
    };
  }
  const st = snappedStops[ovState.stopIdx];
  const dl = ovState.deltaSec;
  const deltaTxt = dl > 10 ? `+${dl}s laat` : dl < -10 ? `${dl}s vroeg` : 'Op tijd';
  const deltaCls = dl > 10 ? 'late' : dl < -10 ? 'early' : 'ok';
  return {
    title: `${sh.operator} Bus ${sh.lijn}`,
    sub: sh.voertuig,
    stop: ovState.done ? 'Eindpunt bereikt!' : `${ovState.stopIdx + 1}/${snappedStops.length}: ${st?.naam || ''}`,
    sched: fmtClock(ovState.baseHourSec + (st?.sec || 0)),
    now: fmtClock(ovState.baseHourSec + ovState.elapsed),
    delta: deltaTxt,
    deltaCls,
    dist: ovState.done ? '—' : `${ovState.dist} m`,
    comfort: Math.round(ovState.comfort * 100),
    pax: ovState.passengers,
  };
}

export function ovMarkers() {
  if (!ovState.active || ovState.shift.kind !== 'bus' || ovState.done) return [];
  const st = snappedStops[ovState.stopIdx];
  if (!st) return [];
  return [{ x: st.x, z: st.z, r: 9.5, c: '#ffd24a', s: '#0b3f9e', tx: 'H' }];
}
