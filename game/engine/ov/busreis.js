// Als reiziger in de lijnbus: instappen aan de halte, zitten of staan, rondkijken en uitstappen. pl.mode is 'tram' (reiziger in het ov), pl.tram is deze bus.
import { regels } from '../kern/spelregels.js';
import { G, clamp, lerp, angDiff, ground } from '../kern/core.js';
import { live, klok } from '../kern/live.js';
import { haak, roep } from '../kern/haken.js';
import { ZIJ } from '../kern/stad.js';
import { input } from '../kern/input.js';
import { ui } from '../kern/melding.js';
import { cars, moving } from '../leven/actors.js';
import { pl } from '../speler/player.js';
import { sfx, speak } from '../geluid/audio.js';
import { KL } from './bussen.js';
import { opKaart, halteNaam } from './losbus.js';
import { STOEL, meeBak, bouwBak, opBus } from './busbak.js';
import { reis, beginReis, haltReis, wegReis, eindReis, uitPlek } from './reis.js';
import { zetReizigers, stapReizigers, halteReizigers, wachtOp } from './busreizigers.js';
import { t as tekst } from '../taal/index.js';

const /** deuren: meters achter de neus */
  DEUREN = [0.9, 5.9],
  /** zo ver van de deur kun je instappen: soms ligt er een fietspad tussen de stoep en de bus */
  BEREIK = 5.5,
  VLOER = 0.36,
  /** hoe hoog je ogen boven de vloer zitten: staand en zittend boven de zitting */
  OOG = [1.62, 1.32],
  O = {};
/** de vloer loopt achterin op */
const vloer = z => VLOER + 0.2 * clamp((z - 6.9) / 0.4, 0, 1);
export const isBus = t => !!t?.bus;

const deurBij = (c, d) => {
  for (const i of regels.autos ? [1] : [0, 1]) {
    opBus(c, 1.35, DEUREN[i], O);
    if (Math.hypot(O.x - pl.x, O.z - pl.z) < d) return i;
  }
  return -1;
};
let zoekT = 0,
  dichtbij = null,
  /** waar je net uitstapte: die hoeft niet op je te wachten */ uitNet = null;
/** een lijnbus die hier met open deuren aan de halte staat, voor toets E; waar je auto's kunt meenemen blijft de voordeur daarvoor */
export function busThing() {
  if (G.geenBurgers || pl.swim) return null;
  let b = null;
  cars.near(pl.x, pl.z, 12, c => {
    if (b || c.type !== 'bus' || !c.rit || !(c.halt >= 0) || Math.abs(c.v) > 0.3 || Math.abs(c.y - pl.y) > 1.8) return;
    if (c.halt >= laatsteHalte(c.rit.p)) return;
    const k = deurBij(c, BEREIK);
    if (k >= 0) b = { t: 'tram', o: c, k, txt: tekst('ov.busIn', { lijn: c.rit.p.L[1], naar: naarNaam(c.rit.p) }) };
  });
  return b;
}
const naarNaam = p => p.naar.replace(/^[^,]+, (?=.)/, ''),
  laatsteHalte = p => opKaart(p).at(-1) ?? -1;
/** de chauffeur ziet je staan: met jou naast de deur gaat hij nog niet dicht, en kom je aanlopen dan wacht hij even. En de binnenkant vast bouwen als er een bus aankomt */
function busWacht(dt) {
  if (pl.mode !== 'walk') return;
  if ((zoekT -= dt) < 0) {
    zoekT = 0.5;
    dichtbij = null;
    cars.near(pl.x, pl.z, 45, c => {
      if (c.type === 'bus' && c.rit) dichtbij = c;
    });
    if (dichtbij) bouwBak();
  }
  const c = dichtbij;
  if (!(c?.halt >= 0) || c.deur >= 1 || c === uitNet) return;
  /* wie er nog aan komt lopen haalt hem ook */
  if (c.sta < 30 && deurBij(c, BEREIK) >= 0) c.deur = 1;
  else if (c.sta < 18 && Math.hypot(pl.vx || 0, pl.vz || 0) > 0.5 && deurBij(c, 22) >= 0) c.deur = 1;
}

/** instappen: je krijgt een plek bij het raam aan de kant van de stoep */
export function busIn({ o: c, k }) {
  const p = c.rit.p,
    H = opKaart(p),
    B = {
      bus: c,
      p,
      H,
      /* tramdienst.js kijkt hiernaar: deze zoekt geen tramrit */ leeg: 1,
      drv: false,
      open: 1,
      at: c.halt,
      v: 0,
      /* zolang hij nog geen halte verder is sta je weer waar je instapte */ plek: { x: pl.x, y: pl.y, z: pl.z },
      stand: { x: c.x, y: c.y, z: c.z, h: c.h, pitch: c.pitch, roll: c.roll },
      besluit: null,
      omroep: -1,
      staat: {
        open: 1,
        vast: true,
        alarm: false,
        wis: false,
        stop: false,
        lim: 50,
        bord: { lijn: p.L[1], naar: naarNaam(p), haltes: [], klok: '', verschil: '' },
      },
      bordT: 0,
      weg: 0,
    };
  c.mee = { voorbij: (m, s) => voorbij(B, m, s) };
  zetReizigers(B);
  const s = B.pax[15] ? B.pax.findIndex((h, i) => !h && i > 7) : 15;
  Object.assign(pl, {
    mode: 'tram',
    tram: B,
    tu: DEUREN[k],
    tw: 0,
    fp: true,
    sit: null,
    vx: 0,
    vz: 0,
    tr0: 0,
    pitch: -0.04,
  });
  pl.yaw = c.h - Math.PI / 2 - 0.35;
  if (s >= 0) ga(B, s);
  sfx.piep?.();
  beginReis({
    soort: 'bus',
    lijn: p.L[1],
    naar: naarNaam(p),
    st: H.map(j => halteNaam(live.haltes[p.h[j]])),
    i: Math.max(0, H.indexOf(c.halt)),
    wagen: B,
    kleur: KL[p.L[3]] || KL['U-OV'],
  });
  reis.staat = true;
  G.ev?.('bus');
  return true;
}
const ga = (B, i) => {
    pl.sit = STOEL[i];
    pl.slot = i;
    B.pax[i] = { me: true };
  },
  op = B => {
    if (!pl.sit) return;
    B.pax[pl.slot] = null;
    pl.tu = clamp(pl.sit[2], 2.7, 11);
    pl.tw = 0;
    pl.sit = null;
  };

/** moet hij halte m voorbij? s = meters tot daar. Eén keer beslist blijft beslist, en dat gebeurt terwijl hij nog rustig kan remmen */
function voorbij(B, m, s) {
  const c = B.bus;
  let q = B.besluit;
  if (q?.m !== m) q = B.besluit = { m, stop: false, vast: false };
  if (!B.H.includes(m)) return true;
  if (reis.stop || m === B.H.at(-1) || wachtOp(B, m)) q.stop = q.stop || !q.vast;
  if (!q.stop && s < (c.v * c.v) / 2.4 + 6) q.vast = true;
  return !q.stop && q.vast;
}

// ================= elk beeld
/** wat de speler in de bus met E kan doen */
export function busBinnen() {
  const B = pl.tram,
    c = B.bus;
  if (c.halt >= 0 && B.open > 0.6) return { t: 'uit', txt: tekst('ov.uitBij', { stop: reis.st[reis.i] }) };
  if (pl.sit) return { t: 'staan', txt: tekst('ov.opstaan'), soft: true };
  const i = stoelBij(B);
  if (i >= 0) return { t: 'zit', o: i, txt: tekst('ov.zitten'), soft: !pl.fp };
  return { t: 'wacht', txt: tekst('ov.volgende', { stop: reis.st[reis.i] }), soft: true };
}
export function busDoe(n) {
  const B = pl.tram;
  if (n.t === 'uit') busUit();
  else if (n.t === 'staan') op(B);
  else if (n.t === 'zit') {
    ga(B, n.o);
    pl.yaw = B.stand.h - Math.PI / 2 + (pl.sit[0] > 0 ? -0.35 : 0.35);
  } else return false;
  return true;
}
const stoelBij = B => {
  let b = -1,
    bd = 1.1;
  STOEL.forEach((q, i) => {
    if (B.pax[i]) return;
    const d = Math.hypot(q[2] - pl.tu, (q[0] - pl.tw) * 0.7);
    if (d < bd) {
      bd = d;
      b = i;
    }
  });
  return b;
};
/** de bus rijdt zelf (verkeer.js); hier volgt wat je als reiziger merkt */
export function busStap(dt) {
  const B = pl.tram,
    c = B.bus;
  // de bus is weg, gestolen of overgenomen: je staat bij de laatste halte
  if (!moving.includes(c) || !c.rit || c.driven) return busUit(true);
  if (live.aan && !c.rit.los) reis.laat = c.rit.live || c.rit.v ? c.rit.v : 0;
  Object.assign(B.stand, { x: c.x, y: c.y, z: c.z, h: c.h, pitch: c.pitch, roll: 0 });
  B.v = c.v;
  reis.v = c.v;
  reis.m += c.v * dt;
  const staat = c.halt >= 0;
  if (staat && B.at !== c.halt) {
    B.at = c.halt;
    const i = B.H.indexOf(c.halt);
    if (i >= 0) {
      sfx.doorT?.(1);
      haltReis(i);
      onthoud(B);
      halteReizigers(B, c.halt);
      if (c.halt === B.H.at(-1)) {
        B.einde = 3.5;
        speak?.(tekst('ov.eindAllen'));
      }
    }
  } else if (!staat && B.at >= 0) {
    B.at = -1;
    sfx.doorT?.(0.6);
    wegReis(volgende(B));
    B.gong = 0;
  }
  if (staat && c.deur < 1 && reis.stop && c.sta < 25) c.deur = 1;
  /* wie op stop drukte krijgt de tijd */ B.open = clamp(B.open + (staat ? dt : -dt) * 0.9, 0, 1);
  if (!staat) onderweg(B, dt);
  if (B.einde > 0 && (B.einde -= dt) <= 0) return busUit(false, true);
  if (c.R.end && c.R.s > c.R.p.at(-1).s - 6 && !staat) return busUit(true);
  stapReizigers(B, dt);
  plek(B, dt);
}
const volgende = B => {
  const D = B.bus.D ?? 0,
    i = B.H.findIndex(k => k > B.bus.gehad && B.p.d[k] > D - 6);
  return i < 0 ? B.H.length - 1 : i;
};
/** tussen twee haltes: het kaartje schuift mee, en op tijd de naam van de volgende */
function onderweg(B, dt) {
  const c = B.bus,
    i = volgende(B),
    d = B.p.d,
    D = c.D ?? 0;
  if (i !== reis.i) {
    reis.i = i;
    B.gong = 0;
  }
  const a = i ? d[B.H[i - 1]] : D,
    nog = d[B.H[i]] - D;
  reis.f = clamp((D - a) / Math.max(1, d[B.H[i]] - a), 0, 1);
  if (!B.gong && (nog < 260 || reis.f > 0.35)) {
    B.gong = 1;
    const eind = i === B.H.length - 1;
    sfx.gong?.();
    speak?.(tekst(eind ? 'ov.omroepEindBus' : 'ov.omroep', { stop: reis.st[i] }));
    roep('reis', 'nader', reis);
  }
  B.staat.stop = reis.stop;
}
/** de speler zit, staat of loopt door het gangpad */
function plek(B, dt) {
  const q = B.stand;
  pl.v = B.v;
  pl.vx = pl.vz = 0;
  const m = Math.hypot(input.x, input.y);
  if (pl.sit && m > 0.5) op(B);
  if (pl.sit) {
    opBus(q, pl.sit[0], pl.sit[2], O);
    Object.assign(pl, { x: O.x, y: O.y + pl.sit[1] - 0.45, z: O.z, h: q.h, pose: 3, vis: 0 });
    return;
  }
  const vy = G.viewYaw ?? pl.yaw,
    s = Math.sin(vy),
    c = Math.cos(vy),
    k = m > 0.05 ? Math.min(1, m) * (input.run ? 2.4 : 1.4) : 0,
    wx = ((-s * input.y + c * input.x) / (m || 1)) * k,
    wz = ((-c * input.y - s * input.x) / (m || 1)) * k,
    ch = Math.cos(q.h),
    sh = -Math.sin(q.h);
  pl.tu = clamp(pl.tu - (wx * ch + wz * sh) * dt, 2.75, 11.1);
  const W = pl.tu > 5.35 && pl.tu < 6.45 ? 0.85 : 0.16;
  pl.tw = clamp(pl.tw + (-wx * sh + wz * ch) * dt, -0.16, W);
  opBus(q, pl.tw, pl.tu, O);
  pl.vis = lerp(pl.vis, k, 1 - Math.exp(-dt * 9));
  if (k > 0.2) pl.h = Math.atan2(-wz, wx);
  const was = pl.ph;
  pl.ph += pl.vis * dt * 4;
  if (k > 0.3 && Math.floor(was / Math.PI) !== Math.floor(pl.ph / Math.PI)) sfx.step(5, k);
  Object.assign(pl, { x: O.x, y: O.y + vloer(pl.tu), z: O.z, pose: 0 });
}
function schermen(B, dt) {
  if ((B.bordT -= dt) > 0) return;
  B.bordT = 0.5;
  const s = B.staat,
    c = B.bus,
    i = reis.i,
    s0 = G.hour * 3600;
  s.open = c.halt >= 0 ? 1 : 0;
  s.vast = c.halt >= 0;
  s.stop = reis.stop;
  s.bord = {
    lijn: reis.lijn,
    naar: reis.naar,
    haltes: reis.st.slice(i, i + 4).map((n, j) => {
      const m = Math.max(0, B.p.d[B.H[i + j]] - (c.D ?? 0));
      return [n, m < 60 ? 'nu' : `${Math.max(1, Math.round(m / 480))} min`];
    }),
    klok: klok(s0),
    verschil: reis.stop ? 'STOPT' : '',
    laat: reis.stop,
  };
}
/** de camera op je stoel of in het gangpad; geeft de bus alleen van binnen als je ook van binnenuit kijkt */
export function busCam(dt, cam, setFov) {
  const B = pl.tram,
    c = B.bus,
    q = B.stand;
  if (!pl.tr0) pl.tr0 = q.h;
  pl.yaw += angDiff(pl.tr0, q.h);
  pl.tr0 = q.h;
  schermen(B, dt);
  const binnen = pl.fp && G.w3 > 0.5;
  c.hide = binnen;
  G.reisBinnen = binnen;
  meeBak(binnen ? q : null, dt, B.staat, B.v, c.steer || 0);
  if (pl.fp) {
    pl.show = false;
    const x = pl.sit ? pl.sit[0] * 0.93 : pl.tw,
      z = pl.sit ? pl.sit[2] - 0.05 : pl.tu,
      y = pl.sit ? pl.sit[1] + OOG[1] : vloer(pl.tu) + OOG[0] + Math.sin(pl.ph * 2) * 0.014 * Math.min(1, pl.vis);
    opBus(q, x, z, O);
    cam.position.set(O.x, O.y + y, O.z);
    cam.rotation.set(clamp(pl.pitch, -1.3, 1.1), pl.yaw, 0, 'YXZ');
    setFov(cam, 72, dt);
    return;
  }
  pl.show = false;
  const p = clamp(pl.pitch - 0.08, -1.2, -0.08),
    s = Math.sin(pl.yaw),
    k = Math.cos(pl.yaw),
    D = 13;
  cam.position.set(q.x + s * D * Math.cos(p), q.y + 2.6 - Math.sin(p) * D, q.z + k * D * Math.cos(p));
  const g = ground(cam.position.x, cam.position.z, cam.position.y).h + 0.5;
  if (cam.position.y < g) cam.position.y = g;
  cam.rotation.set(p, pl.yaw, 0, 'YXZ');
  setFov(cam, 62, dt);
}

// ================= eruit
/** waar je hier zou uitstappen; blijft staan als de halte waar je terechtkomt als de bus verdwijnt */
function onthoud(B) {
  const c = B.bus;
  for (const z of [DEUREN[1], DEUREN[0]]) {
    opBus(c, 1.75 * ZIJ, z, O);
    const q = uitPlek(O.x, O.z, Math.sin(c.h) * ZIJ, Math.cos(c.h) * ZIJ, c.y);
    if (q && (q.stoep || z === DEUREN[0] || !B.plek)) {
      B.plek = q;
      if (q.stoep) return;
    }
  }
}
/** de bus rijdt weer zonder je, en is van buiten te zien */
function laatLos(B) {
  B.bus.mee = null;
  B.bus.hide = false;
  G.reisBinnen = false;
  meeBak(null);
}
/** uitstappen. terug: de bus is er niet meer, of hij rijdt: dan sta je bij de laatste halte */
export function busUit(terug = false, eind = false) {
  const B = pl.tram,
    c = B.bus,
    halt = c.halt >= 0 && !terug;
  if (halt) onthoud(B);
  if (pl.sit) op(B);
  laatLos(B);
  uitNet = c;
  const q = B.plek,
    y = ground(q.x, q.z, q.y + 1).h;
  Object.assign(pl, {
    mode: 'walk',
    tram: null,
    x: q.x,
    y,
    z: q.z,
    pose: 0,
    fp: false,
    show: true,
    vx: 0,
    vz: 0,
    vy: 0,
    v: 0,
    vis: 0,
    tr0: 0,
    camWeg: 1,
  });
  pl.h = Math.atan2(-(q.z - c.z), q.x - c.x);
  /* met je gezicht naar het voertuig: je ziet het wegrijden, en de camera staat er niet middenin */ pl.h += Math.PI;
  pl.yaw = pl.h - Math.PI / 2;
  sfx.door();
  if (terug && B.bus.rit === null) ui.toast(tekst('ov.busKlaar'));
  eindReis(eind || reis.i === reis.st.length - 1);
}
haak('stap', dt => {
  busWacht(dt);
  // een ander spel zette de speler ergens anders neer, of hij ging zelf rijden: dan is de rit voorbij
  const t = reis.wagen;
  if (!reis.aan || (pl.mode === 'tram' && pl.tram === t && !t.drv)) return;
  if (isBus(t)) laatLos(t);
  eindReis();
});
