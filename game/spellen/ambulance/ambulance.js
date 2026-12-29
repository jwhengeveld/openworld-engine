// Ambulance: de patiënt ophalen en snel maar voorzichtig naar het ziekenhuis brengen.
// Ambulance: de patiënt ophalen en snel maar voorzichtig naar het ziekenhuis brengen. Een dienst is vijf meldingen: A1 (spoed met sirene), A2 (spoed zonder) en B (besteld vervoer).
import { stapWijken, vergeetWijken } from '../wijken.js';
import { STAD, ZIJ } from '../../engine/kern/stad.js';
import * as T from 'three';
import { haak } from '../../engine/kern/haken.js';
import { G, clamp, ground, tegelOp, collide, cls, plekken, CLS } from '../../engine/kern/core.js';
import { cars, moving, makeCar, outfit, say } from '../../engine/leven/actors.js';
import { nearest, navigate, CARS, streetAt, startWeg } from '../../engine/wereld/net.js';
import { pl, enterCar, applyHandlingPreset } from '../../engine/speler/player.js';
import { addMoney } from '../../engine/kern/voortgang.js';
import { goTo, setWay } from '../game.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { speel } from '../../engine/geluid/klank.js';
import { sparks } from '../../engine/effect/fx.js';
import { toonUitslag, sluitUitslag } from '../uitslag.js';
import { klok } from '../deel.js';
import { ACHTER, maakBrancard, nieuwBed, schuif, toonBed } from './brancard.js';
import { geld as euro } from '../../engine/kern/taal/taal.js';
import { t as tekst } from './taal/index.js';

/** wat er aan de hand kan zijn. u = urgentie, waar = het soort plek in de stad, teer: schokken tellen zwaarder, au = wat de patiënt zegt */
const MELDINGEN = [
  {
    u: 'A1',
    waar: 'thuis',
    get title() {
      return tekst('rit.iemandIsFlauwgevallen');
    },
    get tekst() {
      return tekst('rit.eenMeneerIs');
    },
    fig: 'ma12',
    get au() {
      return tekst('rit.allesDraait');
    },
  },
  {
    u: 'A1',
    waar: 'thuis',
    get title() {
      return tekst('rit.deBabyKomt');
    },
    get tekst() {
      return tekst('rit.eenMevrouwGaat');
    },
    fig: 'fa06',
    teer: 1,
    get au() {
      return tekst('rit.hetGaatEcht');
    },
  },
  {
    u: 'A1',
    waar: 'bankje',
    get title() {
      return tekst('rit.wespensteek');
    },
    get tekst() {
      return tekst('rit.eenMevrouwIs');
    },
    fig: 'fa04',
    get au() {
      return tekst('rit.dieWesp');
    },
  },
  {
    u: 'A1',
    waar: 'water',
    get title() {
      return tekst('rit.inHetWater');
    },
    get tekst() {
      return tekst('rit.eenWandelaarIs');
    },
    fig: 'ma17',
    get au() {
      return tekst('rit.brrKoud');
    },
  },
  {
    u: 'A1',
    waar: 'sport',
    get title() {
      return tekst('rit.hoofdGestoten');
    },
    get tekst() {
      return tekst('rit.eenKeeperIs');
    },
    fig: 'ma13',
    get au() {
      return tekst('rit.welkeDagIs');
    },
  },
  {
    u: 'A1',
    waar: 'straat',
    get title() {
      return tekst('rit.verkeersongeval');
    },
    get tekst() {
      return tekst('rit.eenAutomobilistHeeft');
    },
    fig: 'ma13',
    teer: 1,
    get au() {
      return tekst('rit.auMijnNek');
    },
  },
  {
    u: 'A2',
    waar: 'sport',
    get title() {
      return tekst('rit.sportblessure');
    },
    get tekst() {
      return tekst('rit.eenVoetballerHeeft');
    },
    fig: 'ma13',
    get au() {
      return tekst('rit.auMijnEnkel');
    },
  },
  {
    u: 'A2',
    waar: 'speeltuin',
    get title() {
      return tekst('rit.valVanHet');
    },
    get tekst() {
      return tekst('rit.iemandIsVan');
    },
    fig: 'fa15',
    get au() {
      return tekst('rit.auMijnArm');
    },
  },
  {
    u: 'A2',
    waar: 'straat',
    get title() {
      return tekst('rit.fietsongeval');
    },
    get tekst() {
      return tekst('rit.eenFietserIs');
    },
    fig: 'ma02',
    get au() {
      return tekst('rit.dieStoeprand');
    },
  },
  {
    u: 'A2',
    waar: 'plein',
    get title() {
      return tekst('rit.uitgegleden');
    },
    get tekst() {
      return tekst('rit.iemandIsUitgegleden');
    },
    fig: 'ma02',
    get au() {
      return tekst('rit.eenBananenschilEcht');
    },
  },
  {
    u: 'A2',
    waar: 'halte',
    get title() {
      return tekst('rit.duizelig');
    },
    get tekst() {
      return tekst('rit.eenOudereMevrouw');
    },
    fig: 'fa09',
    get au() {
      return tekst('rit.ikMoetEven');
    },
  },
  {
    u: 'A2',
    waar: 'park',
    get title() {
      return tekst('rit.zerePols');
    },
    get tekst() {
      return tekst('rit.eenSkaterIs');
    },
    fig: 'ma17',
    get au() {
      return tekst('rit.nietAankomen');
    },
  },
  {
    u: 'A2',
    waar: 'water',
    get title() {
      return tekst('rit.vishaakje');
    },
    get tekst() {
      return tekst('rit.eenVisserHeeft');
    },
    fig: 'ma12',
    get au() {
      return tekst('rit.enDeVis');
    },
  },
  {
    u: 'B',
    waar: 'thuis',
    get title() {
      return tekst('rit.controleVanHet');
    },
    get tekst() {
      return tekst('rit.eenMeneerMet');
    },
    fig: 'ma12',
    teer: 1,
    get au() {
      return tekst('rit.fijnDatU');
    },
  },
  {
    u: 'B',
    waar: 'thuis',
    get title() {
      return tekst('rit.afspraakInHet');
    },
    get tekst() {
      return tekst('rit.eenMevrouwMoet');
    },
    fig: 'fa09',
    teer: 1,
    get au() {
      return tekst('rit.rustigAanHoor');
    },
  },
];
export const DIENST = 5;
/** de opbouw van een dienst: rustig beginnen, eindigen met spoed */ const VOLGORDE = ['A2', 'A1', 'B', 'A2', 'A1'];

/** losse voorwerpen uit de kaart van de stad, en soorten ondergrond */ const PUNTEN = {
  speeltuin: 'speel',
  bankje: 'bank',
  halte: 'abri',
};
const groen = (x, z) =>
  [
    [0, 0],
    [9, 0],
    [-9, 0],
    [0, 9],
    [0, -9],
  ].every(([a, b]) => {
    const c = cls(x + a, z + b);
    return c === CLS.grass || c === CLS.forest;
  });
const BODEM = {
  sport: (x, z) => cls(x, z) === CLS.sport,
  water: (x, z) => cls(x, z) === CLS.water,
  plein: (x, z) => cls(x, z) === CLS.plaza,
  park: groen,
  thuis: (x, z) => cls(x, z) === CLS.building,
  straat: () => true,
};
/** meters over de weg, niet hemelsbreed */ const lengte = R => {
  let l = 0;
  for (let j = 1; j < R.length; j++) l += Math.hypot(R[j][0] - R[j - 1][0], R[j][1] - R[j - 1][1]);
  return l;
};
const rijAfstand = (x, z) => {
  const h = Math.hypot(x - pl.x, z - pl.z),
    R = navigate(pl.x, pl.z, x, z, CARS);
  return R ? Math.min(lengte(R), h * 2 + 150) : h * 1.5;
}; // een omweg door eenrichtingswegen telt niet helemaal mee
let straten = [];
/** een punt van het gevraagde soort op ongeveer r0 meter van de wagen, of null */
function bronPunt(soort, r0) {
  if (PUNTEN[soort]) {
    const P = plekken(PUNTEN[soort]),
      n = P.length / 5;
    for (let i = 0; i < 200 && n; i++) {
      const k = ((Math.random() * n) | 0) * 5,
        d = Math.hypot(P[k] - pl.x, P[k + 2] - pl.z);
      if (d > r0 * 0.6 && d < r0 * 1.8) return { x: P[k], z: P[k + 2] };
    }
    return null;
  }
  for (let i = 0; i < 900; i++) {
    const a = Math.random() * 6.283,
      r = r0 * (0.6 + Math.random() * 1.2),
      x = pl.x + Math.cos(a) * r,
      z = pl.z + Math.sin(a) * r;
    if (BODEM[soort](x, z)) return { x, z };
  }
  return null;
}
/** de weg bij zo'n punt (geen steegje, brug of tunnel), niet twee keer dezelfde straat en zonder grote omweg */
function meldPlek(soort, nr) {
  const r0 = 240 + Math.min(6, nr) * 110;
  for (let i = 0, ritten = 0; i < 30 && ritten < 10; i++) {
    const p = bronPunt(soort, r0);
    if (!p) return null;
    const q = nearest(p.x, p.z, k => k > 1 && k < 6, soort === 'sport' ? 70 : soort === 'thuis' ? 28 : 45);
    if (!q) continue;
    const d = Math.hypot(q.x - pl.x, q.z - pl.z),
      st = streetAt(q.x, q.z);
    if (d < 170 || !st || straten.includes(st) || Math.abs(ground(q.x, q.z, 2.5).h - q.y) > 0.8 || q.y > 2.5) continue;
    ritten++;
    const R = navigate(pl.x, pl.z, q.x, q.z, CARS);
    if (R && lengte(R) < d * 1.9 && lengte(R) < r0 * 2.6) {
      straten = [st, ...straten].slice(0, 6);
      return { q, p };
    }
  }
  return null;
}
/** de volgende melding van deze urgentie: de eerste waar de stad een plek voor heeft, anders gewoon op straat */
function kiesMelding(u, nr) {
  if (!rij.length) rij = [...MELDINGEN].sort(() => Math.random() - 0.5);
  const kan = [...rij, ...MELDINGEN].filter(m => m.u === u && m !== ambuState.melding);
  for (const m of kan.slice(0, 3)) {
    const q = meldPlek(m.waar, nr);
    if (q) {
      rij = rij.filter(o => o !== m);
      return [m, q.q, q.p];
    }
  }
  const m = { ...(kan.find(m => m.waar === 'straat' || m.waar === 'thuis') || kan[0]), waar: 'straat' };
  const q = meldPlek('straat', nr)?.q ||
    nearest(pl.x + 200, pl.z, CARS, 400) ||
    nearest(pl.x, pl.z, CARS, 400) || { x: pl.x + 60, z: pl.z, h: 0 };
  return [m, q, null];
}

let scene = null;
const mens = (fig, x, z, h, act, o) => ({
  ...outfit(),
  fig,
  x,
  z,
  y: ground(x, z, 2.5).h,
  h,
  ph: 0,
  v: 0,
  s: 1,
  act,
  ...o,
});
/** de spoedingang uit stad.json: x, z = waar de wagen stopt; dx, dz = de deur (anders een paar meter ernaast). Bij het begin van het spel schuift de stopplek op de rijbaan (opDeWeg) */ const ZH =
    STAD.ziekenhuis || { x: 0, z: 0 },
  SEH = {
    x: ZH.x,
    z: ZH.z,
    dx: ZH.dx ?? ZH.x + 8,
    dz: ZH.dz ?? ZH.z + 8,
    get naam() {
      return ZH.naam || tekst('rit.hetZiekenhuis');
    },
    get adres() {
      return ZH.adres || tekst('rit.ziekenhuis');
    },
  };
export const ambuState = {
  active: false,
  phase: 'ophalen', // 'ophalen' | 'ziekenhuis' | 'wacht' | 'uitslag'
  title: '',
  street: '',
  /** waar de patiënt heen moet, in de taal van dit moment */
  get adres() {
    return SEH.adres;
  },
  saved: 0,
  timeLeft: 90,
  stability: 100,
  dist: 0,
  bezig: 0,
  stap: 0,
  tx: 0,
  ty: 0,
  tz: 0,
  waitT: 0,
  ritten: [],
  melding: MELDINGEN[0],
  au: '',
  auT: 0,
  verdiend: 0,
  sirene: false,
  norm: 90,
  opTijd: false,
  aanrij: 0,
  rit: 0,
  zorg: '',
  zorgP: 0,
  kant: null,
};

let ambuCar = null,
  ambuBeacon = null,
  ambuZone = null,
  brancard = null,
  bord = null,
  ambuIdx = 0,
  rij = [],
  portier = null;

/** de patiënt ligt naast de weg, een omstander zwaait je binnen, twee verpleegkundigen komen met de brancard */ let patient =
    null,
  omstander = null,
  zusters = [],
  bed = null;
/** alle materialen en vormen maak je één keer, bij het laden: een zwevend plusje boven het doel, de ring, de brancard en het bord bij de spoedingang */
function bouwDingen() {
  if (ambuBeacon || !scene) return;
  const mat = (color, o) => new T.MeshStandardMaterial({ color, roughness: 0.7, ...o }),
    blok = (g, m, w, h, d, x, y, z) => {
      const b = new T.Mesh(new T.BoxGeometry(w, h, d), m);
      b.position.set(x, y, z);
      b.castShadow = true;
      g.add(b);
      return b;
    };
  ambuBeacon = new T.Group();
  const groen = new T.MeshBasicMaterial({ color: 0x1fa85a });
  blok(ambuBeacon, groen, 1.5, 0.48, 0.3, 0, 5.4, 0);
  blok(ambuBeacon, groen, 0.48, 1.5, 0.3, 0, 5.4, 0);
  ambuZone = new T.Mesh(
    new T.RingGeometry(4.3, 4.7, 40).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x22ee77, side: T.DoubleSide, transparent: true, opacity: 0.6, depthWrite: false })
  );
  brancard = maakBrancard();
  const staal = mat(0x8d949c, { metalness: 0.6, roughness: 0.4 });
  // het bord bij de spoedingang: blauw met een H, en een vak op de grond
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const g = c.getContext('2d');
  g.fillStyle = '#0b4ea2';
  g.fillRect(0, 0, 512, 320);
  g.strokeStyle = '#fff';
  g.lineWidth = 12;
  g.strokeRect(14, 14, 484, 292);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'bold 150px sans-serif';
  g.fillText('H', 256, 112);
  g.font = 'bold 50px sans-serif';
  g.fillText('Spoedeisende hulp', 256, 244);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  bord = new T.Group();
  const paal = new T.Group(),
    bm = new T.MeshBasicMaterial({ map: tex }),
    plaat = new T.PlaneGeometry(3.2, 2);
  for (const z of [-1.25, 1.25]) blok(paal, staal, 0.12, 3.4, 0.12, 0, 1.7, z);
  for (const k of [-1, 1]) {
    const m = new T.Mesh(plaat, bm);
    m.rotation.y = (k * Math.PI) / 2;
    m.position.set(k * 0.08, 3.9, 0);
    paal.add(m);
  }
  const verf = new T.MeshBasicMaterial({ color: 0xd8dde2, transparent: true, opacity: 0.85, depthWrite: false }),
    vak = new T.Group();
  for (const [w, d, x, z] of [
    [7.4, 0.18, 0, -1.9],
    [7.4, 0.18, 0, 1.9],
    [0.18, 3.98, -3.7, 0],
    [0.18, 3.98, 3.7, 0],
  ]) {
    const m = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), verf);
    m.position.set(x, 0, z);
    vak.add(m);
  }
  bord.add(paal, vak);
  bord.userData = { paal, vak };
  for (const o of [ambuBeacon, ambuZone, brancard, bord]) {
    o.visible = false;
    scene.add(o);
  }
}
/** het vak ligt midden op de rijbaan voor de ingang, in de lengte van de weg: daar kun je met de ambulance komen (op het voorplein stond er een lantaarnpaal in) */
function opDeWeg() {
  const q = nearest(SEH.x, SEH.z, CARS, 20);
  if (!q) return;
  const c = Math.cos(q.h),
    s = -Math.sin(q.h),
    v = SEH.h === undefined ? Math.sign((SEH.dx - q.x) * c + (SEH.dz - q.z) * s) * 2.5 : 0;
  SEH.x = q.x + c * v;
  SEH.z = q.z + s * v;
  SEH.h = q.h;
}
function zetBord() {
  const h = SEH.h ?? Math.atan2(-(SEH.dz - SEH.z), SEH.dx - SEH.x),
    y = ground(SEH.x, SEH.z, 2.5).h,
    { paal, vak } = bord.userData,
    kant = Math.sign((SEH.dx - SEH.x) * Math.sin(h) + (SEH.dz - SEH.z) * Math.cos(h)) || 1,
    px = SEH.x + Math.sin(h) * 3.9 * kant,
    pz = SEH.z + Math.cos(h) * 3.9 * kant;
  /* het bord naast de weg, aan de kant van de deur */ vak.position.set(SEH.x, y + 0.15, SEH.z);
  vak.rotation.y = h;
  paal.position.set(px, ground(px, pz, 2.5).h, pz);
  paal.rotation.y = h;
  bord.visible = true;
}
/** vrije plek naast de weg, het liefst aan de kant waar het sportveld, het water of het huis is: niet in een muur of het water, en het liefst op de stoep */
function naastWeg(q, naar) {
  const h = q.h || 0,
    k = naar && (naar.x - q.x) * Math.sin(h) + (naar.z - q.z) * Math.cos(h) < 0 ? -1 : 1;
  for (const o of [4.2, 3.2, -4.2, -3.2, 2.2]) {
    const off = o * k,
      x = q.x + Math.sin(h) * off,
      z = q.z + Math.cos(h) * off,
      p = { x, z },
      g = ground(x, z, 2.5);
    if (g.c !== CLS.water && !collide(p, 0.9, g.h, 1.2, {}) && Math.abs(g.h - ground(q.x, q.z, 2.5).h) < 0.6)
      return { x, z, h };
  }
  return { x: q.x - Math.cos(h) * 2.6, z: q.z + Math.sin(h) * 2.6, h };
}
function zetPatient() {
  const q = nearest(ambuState.tx, ambuState.tz, CARS, 40) || { x: ambuState.tx, z: ambuState.tz, h: 0 },
    p = naastWeg(q, ambuState.kant),
    h = p.h;
  patient = mens(ambuState.melding.fig, p.x, p.z, h, null, { lig: 1 });
  omstander = mens(
    ['fa10', 'ma12', 'fa15', 'ma17'].filter(f => f !== ambuState.melding.fig)[ambuIdx % 3],
    p.x + Math.cos(h) * 1.9,
    p.z - Math.sin(h) * 1.9,
    h + Math.PI,
    'zwaai'
  );
  zusters = [];
  bed = null;
}
function tekenAmbu(human, zetMens) {
  if (patient) {
    const p = patient,
      op = p.op && bed,
      h = op ? bed.h : p.h,
      x = op ? bed.x : p.x,
      z = op ? bed.z : p.z;
    if (!p.weg)
      zetMens(p, x + Math.cos(h) * 0.82, op ? bed.y + 0.93 : p.y + 0.16, z - Math.sin(h) * 0.82, h, 0, 0, 1, {
        pitch: Math.PI / 2,
      });
  }
  if (omstander) human(omstander, omstander.x, omstander.y, omstander.z, omstander.h, omstander.ph, 0, 0);
  for (const h of zusters) human(h, h.x, h.y, h.z, h.h, h.ph, 0, h.v);
  if (portier) human(portier, portier.x, portier.y, portier.z, portier.h, portier.ph, 0, 0);
}
/** verpleegkundige loopt naar een punt; geeft de afstand */ function loopNaar(h, x, z, dt, v = 2.1) {
  const dx = x - h.x,
    dz = z - h.z,
    d = Math.hypot(dx, dz);
  if (d < 0.12) {
    h.v = 0;
    return 0;
  }
  h.v = v;
  h.h = Math.atan2(-dz, dx);
  const s = Math.min(d, v * dt);
  h.x += (dx / d) * s;
  h.z += (dz / d) * s;
  h.y = ground(h.x, h.z, h.y + 1).h;
  h.ph += s * 2.1;
  return d;
}
/** loopt de rechte lijn van a naar b door de ambulance? */ function door(w, ax, az, bx, bz) {
  const c = Math.cos(w.h),
    s = Math.sin(w.h);
  for (let t = 0.05; t < 1; t += 0.05) {
    const dx = ax + (bx - ax) * t - w.x,
      dz = az + (bz - az) * t - w.z;
    if (Math.abs(dx * c - dz * s) < 3.65 && Math.abs(dx * s + dz * c) < 1.5) return true;
  }
  return false;
}
/** het volgende punt op weg naar het doel: zo nodig om een hoek van de wagen heen */ function omweg(w, van, x, z) {
  if (!door(w, van.x, van.z, x, z)) return { x, z };
  const c = Math.cos(w.h),
    s = Math.sin(w.h);
  let b = null,
    bd = 1e9;
  for (const u of [-4.5, 4.5])
    for (const v of [-2.1, 2.1]) {
      const px = w.x + c * u + s * v,
        pz = w.z - s * u + c * v,
        d0 = Math.hypot(px - van.x, pz - van.z);
      if (d0 < 0.5 || door(w, van.x, van.z, px, pz)) continue;
      const d = d0 + Math.hypot(x - px, z - pz) + (door(w, px, pz, x, z) ? 4 : 0);
      if (d < bd) {
        bd = d;
        b = { x: px, z: pz };
      }
    }
  return b || { x, z };
}
/** duw of trek de brancard naar een punt; de twee lopen aan het hoofd- en voeteneind mee. Geeft de afstand */
function rol(w, x, z, dt) {
  const d = Math.hypot(x - bed.x, z - bed.z);
  if (d > 0.15) {
    const p = omweg(w, bed, x, z),
      h = Math.atan2(-(p.z - bed.z), p.x - bed.x),
      s = Math.min(Math.hypot(p.x - bed.x, p.z - bed.z), 2.5 * dt);
    bed.h += Math.atan2(Math.sin(h - bed.h), Math.cos(h - bed.h)) * Math.min(1, dt * 7);
    bed.x += Math.cos(h) * s;
    bed.z -= Math.sin(h) * s;
    bed.y = ground(bed.x, bed.z, bed.y + 1).h;
    bed.dy = 0;
  }
  zusters.forEach((q, i) => {
    const e = i ? -1.35 : 1.35,
      nx = bed.x + Math.cos(bed.h) * e,
      nz = bed.z - Math.sin(bed.h) * e,
      v = d > 0.15 ? 2.5 : 0;
    q.ph += Math.hypot(nx - q.x, nz - q.z) * 2.1;
    q.x = nx;
    q.z = nz;
    q.y = ground(nx, nz, q.y + 1).h;
    q.h = bed.h;
    q.v = v;
    q.act = null;
  });
  return d;
}

/** zet het doel: ring, plusje, kaartpunt en route */
function zetDoel(x, z) {
  ambuState.tx = x;
  ambuState.tz = z;
  ambuState.ty = ground(x, z, 2.5).h;
  ambuState.dist = Math.round(Math.hypot(x - pl.x, z - pl.z));
  ambuBeacon.visible = ambuZone.visible = true;
  ambuBeacon.position.set(x, ambuState.ty, z);
  ambuZone.position.set(x, ambuState.ty + 0.16, z);
  try {
    goTo(x, z, 1);
  } catch {}
}
const geenDoel = () => {
  if (ambuBeacon) ambuBeacon.visible = ambuZone.visible = false;
  try {
    setWay(null);
  } catch {}
};
/** de tijd die ervoor staat: bij A1 krap, bij A2 ruimer, bij besteld vervoer royaal. Hoe verder in de dienst, hoe krapper */
const tijdVoor = (afstand, u) =>
  Math.round(
    u === 'B'
      ? 60 + afstand / 7
      : u === 'A2'
        ? 32 + afstand / (8 + Math.min(8, ambuIdx) * 0.25)
        : 22 + afstand / (9.5 + Math.min(8, ambuIdx) * 0.3)
  );

function dispatchAmbu(u = VOLGORDE[ambuState.ritten.length % DIENST]) {
  bouwDingen();
  const [m, q, naar] = kiesMelding(u, ambuIdx);
  ambuState.melding = m;
  ambuState.kant = naar;
  ambuIdx++;
  ambuState.rit++;
  ambuState.phase = 'ophalen';
  ambuState.title = m.title;
  ambuState.street = streetAt(q.x, q.z) || STAD.naam;
  ambuState.stability = 100;
  ambuState.bezig = 0;
  ambuState.auT = 0;
  ambuState.zorg = '';
  ambuState.sirene = m.u === 'A1';
  gewaarschuwd = baanGemeld = 0;
  patient = omstander = bed = portier = null;
  zusters = [];
  brancard.visible = false;
  zetDoel(q.x, q.z);
  ambuState.norm = ambuState.timeLeft = tijdVoor(rijAfstand(q.x, q.z), m.u);
  ambuState.opTijd = false;
  ambuState.aanrij = 0;
  if (m.u === 'A1') sfx.alarm?.();
  else speel('klik', 0.9);
  ui.toast(
    tekst(m.u === 'A1' ? 'rit.metSirene' : 'rit.zonderSirene', {
      soort: m.u === 'B' ? tekst('rit.besteld') : tekst('rit.soortMelding', { u: m.u }),
      waar: tekst('waar.' + m.waar, { straat: ambuState.street }),
      tekst: m.tekst,
    }),
    'ambu'
  );
}
/** een nieuwe dienst van vijf meldingen */ export function nieuweDienst() {
  sluitUitslag();
  ambuState.ritten = [];
  ambuState.verdiend = 0;
  straten = [];
  dispatchAmbu();
}
/** deze melding aan een collega geven en een andere krijgen (telt niet mee) */ export function andereMelding() {
  if (ambuState.active && ambuState.phase === 'ophalen' && !ambuState.bezig) dispatchAmbu();
}
/** zit de speler achter het stuur van de ambulance? */ export const inAmbulance = () =>
  ambuState.active && !!ambuCar && pl.car === ambuCar && pl.mode === 'car';
export function wisselSirene() {
  if (!ambuState.active) return;
  ambuState.sirene = !ambuState.sirene;
  ui.toast(
    ambuState.sirene
      ? ambuState.melding.u === 'A1' || ambuState.phase === 'wacht'
        ? tekst('rit.sireneEnZwaailicht')
        : tekst('rit.sireneAanBij')
      : tekst('rit.sireneUit'),
    'sirene' + +ambuState.sirene
  );
}
/** de claxontoets in de ambulance schakelt de sirene */ export const sireneToets = () =>
  inAmbulance() ? (wisselSirene(), true) : false;

/* met sirene en zwaailicht maakt het verkeer een vrije baan (../wijken.js); een keer per dienst zeggen we dat erbij */
let baanGemeld = 0,
  gewaarschuwd = 0;
function vrijeBaan(dt, w) {
  if (stapWijken(dt, w) > 1 && !baanGemeld && Math.abs(w.v || 0) > 6) {
    baanGemeld = 1;
    ui.toast(tekst('rit.hetVerkeerMaakt'), 'baan');
  }
}

export function startAmbulance() {
  stopAmbulance();
  ambuState.active = true;
  ambuState.saved = 0;
  ambuState.rit = 0;
  ambuIdx = 0;
  rij = [];
  straten = [];
  opDeWeg();
  const q = startWeg();
  ambuCar = makeCar({
    type: 'ambu',
    nood: 1,
    x: q.x,
    z: q.z,
    y: ground(q.x, q.z, 2.5).h,
    h: q.h,
    state: 'park',
    gestolen: true,
  });
  cars.add(ambuCar);
  enterCar(ambuCar);
  pl.fp = false;
  applyHandlingPreset('standaard');
  nieuweDienst();
}

export function stopAmbulance() {
  if (ambuState.active) {
    sluitUitslag();
    geenDoel();
    G.sireneVol = 0;
  }
  vergeetWijken();
  ambuState.active = false;
  patient = omstander = bed = portier = null;
  zusters = [];
  ambuState.bezig = 0;
  for (const o of [ambuBeacon, ambuZone, brancard, bord]) if (o) o.visible = false;
  if (ambuCar) {
    if (pl.car === ambuCar) {
      ambuCar.driven = false;
      pl.car = null;
      pl.mode = 'walk';
      pl.show = true;
    }
    cars.del(ambuCar);
    ambuCar = null;
  }
}

const wagen = () => (pl.car === ambuCar || !ambuCar ? pl : ambuCar);
const onderweg = () => ambuState.active && (ambuState.phase === 'ophalen' || ambuState.phase === 'ziekenhuis');
export function ambulancePrompt() {
  if (!onderweg()) return null;
  const op = ambuState.phase === 'ophalen',
    w = wagen();
  if (ambuState.bezig) return { t: 'wacht', txt: tekst('rit.evenBlijvenStaan') };
  if (ambuState.dist < 13 && Math.abs(w.v || 0) < 4)
    return { t: 'ambu', txt: op ? tekst('rit.patientOphalen') : tekst('rit.patientAfgeven') };
  return ambuState.dist < 30 ? { t: 'wacht', txt: op ? tekst('rit.stopNaastDe') : tekst('rit.stopInHet') } : null;
}

/** E vlak bij het doel: meteen stilstaan en helpen (stilstaan alleen is ook genoeg) */
export function ambulanceActionE() {
  if (!onderweg()) return false;
  if (ambuState.bezig) return true;
  const w = wagen();
  if (ambuState.dist >= 13 || Math.abs(w.v || 0) >= 4 || (ambuState.phase === 'ophalen' && !patient)) return false;
  w.v = 0;
  if (w === pl) pl.vx = pl.vz = 0;
  helpen(w);
  return true;
}
function helpen(w) {
  const op = ambuState.phase === 'ophalen',
    c = Math.cos(w.h),
    s = Math.sin(w.h);
  ambuState.bezig = 0.01;
  ambuState.uit = 0;
  ambuState.stap = op ? 0 : 2;
  ambuState.kniel = ZORG().length * 1.6;
  ambuState.zorg = op ? tekst('rit.brancardHalen') : tekst('rit.naarDeSpoedpost');
  ambuState.zorgP = 0.05;
  tik = -1;
  if (op) {
    ambuState.opTijd = ambuState.timeLeft > 0;
    ambuState.aanrij = ambuState.norm - ambuState.timeLeft;
  } else if (portier) say(portier, tekst('rit.wijNemenHet'), 4);
  bed = nieuwBed(w);
  zusters = [0, 1].map(i =>
    mens(i ? 'farts' : 'fa15', bed.x, bed.z, w.h, null, { t1: [0.75, 0.62, 0.02, 0.95], t2: [0.02, 0.05, 0.16, 0.95] })
  );
  if (!op) {
    patient = mens(ambuState.melding.fig, bed.x, bed.z, w.h, null, { lig: 1 });
    patient.op = 1;
  }
  // ze staan klaar naast de achterdeuren
  zusters.forEach((q, i) => {
    const v = i ? 1 : -1;
    q.x = w.x - c * 4.9 + s * v;
    q.z = w.z + s * 4.9 + c * v;
    q.y = ground(q.x, q.z, (w.y || 0) + 1).h;
  });
  if (omstander) {
    omstander.act = 'praat';
    say(omstander, tekst('rit.hierKomMaar'), 3);
  }
  speel('deuropen', 0.8);
}
/** de zorg ter plekke: drie korte stappen, zonder medische details */ const ZORG = () => [
  tekst('rit.evenKijkenHoe'),
  tekst('rit.geruststellen'),
  tekst('rit.opDeBrancard'),
];
let tik = -1;

/** inladen: naar de patiënt, knielen, op de brancard, terug. Uitladen: van de wagen naar de deur */
function verzorg(dt, w) {
  // rijd je weg, dan begint het opnieuw
  if (Math.abs(w.v || 0) > 2.5) {
    ambuState.bezig = 0;
    zusters = [];
    bed = null;
    ambuCar.leeg = brancard.visible = false;
    if (ambuState.phase === 'ziekenhuis') patient = null;
    else if (patient) {
      patient.op = patient.weg = 0;
    }
    return;
  }
  ambuState.bezig += dt;
  const c = Math.cos(w.h),
    s = Math.sin(w.h),
    laat = ambuState.bezig > 21;
  if (!ambuState.uit) {
    // eerst gaan de achterdeuren open, dan rolt de brancard naar buiten
    if (ambuCar.deur >= 0.85) {
      ambuCar.leeg = brancard.visible = true;
      if (schuif(bed, w, -1, dt)) ambuState.uit = 1;
    }
  } else if (ambuState.stap === 0) {
    // naast de patiënt gaan staan, aan de kant van de wagen
    const zij = Math.sin(patient.h) * (w.x - patient.x) + Math.cos(patient.h) * (w.z - patient.z) > 0 ? 1.05 : -1.05;
    if (rol(w, patient.x + Math.sin(patient.h) * zij, patient.z + Math.cos(patient.h) * zij, dt) <= 0.15 || laat) {
      ambuState.stap = 1;
      zusters.forEach((q, i) => {
        const e = i ? -0.6 : 0.6;
        q.x = patient.x + Math.cos(patient.h) * e - Math.sin(patient.h) * zij * 0.55;
        q.z = patient.z - Math.sin(patient.h) * e - Math.cos(patient.h) * zij * 0.55;
        q.y = ground(q.x, q.z, q.y + 1).h;
        q.h = Math.atan2(q.z - patient.z, patient.x - q.x);
        q.v = 0;
        q.act = 'hurk';
      });
    }
  } else if (ambuState.stap === 1) {
    ambuState.kniel -= dt;
    const t = ZORG().length * 1.6 - ambuState.kniel,
      k = Math.min(ZORG().length - 1, (t / 1.6) | 0);
    ambuState.zorg = ZORG()[k];
    ambuState.zorgP = Math.min(1, t / (ZORG().length * 1.6));
    if (k !== tik) {
      tik = k;
      speel(k ? 'kies' : 'tel', 0.6);
      if (k === 0) say(patient, ambuState.melding.au, 2.4);
      else if (k === 1) say(zusters[0], tekst('rit.rustigMaarWe'), 2.2);
    }
    if (ambuState.kniel <= 0) {
      ambuState.stap = 2;
      patient.op = 1;
      ambuState.zorg = tekst('rit.naarDeAmbulance');
      speel('goed', 0.7);
    }
  } else {
    const op = ambuState.phase === 'ophalen',
      d = bed.in > 0 ? 0 : rol(w, op ? w.x - c * ACHTER : SEH.dx, op ? w.z + s * ACHTER : SEH.dz, dt);
    if ((d <= 0.15 || laat) && (!op || schuif(bed, w, 1, dt))) {
      ambuCar.leeg = false;
      ambuState.bezig = 0;
      zusters = [];
      bed = null;
      patient = null;
      brancard.visible = false;
      speel('deurdicht', 0.9);
      if (omstander) omstander.act = 'zwaai';
      volgende();
    }
  }
  if (bed) {
    toonBed(brancard, bed);
  }
}

/** deze melding is voorbij: noteren, en na de vijfde de uitslag */
function noteer(sterren, geld) {
  const m = ambuState.melding;
  ambuState.ritten.push({
    naam: `${m.u} ${ambuState.title}`,
    sterren,
    geld,
    aanrij: ambuState.aanrij,
    pct: Math.round(ambuState.stability),
  });
  ambuState.verdiend += geld;
  ambuState.phase = 'wacht';
  ambuState.waitT = 6;
  ambuState.sirene = false;
  ambuState.zorg = '';
  geenDoel();
}
const ster = n => '★'.repeat(n) + '☆'.repeat(3 - n);
function toonDienst() {
  const R = ambuState.ritten,
    n = R.filter(r => r.sterren).length,
    som = R.reduce((a, r) => a + r.sterren, 0);
  ambuState.phase = 'uitslag';
  if (pl.car === ambuCar) pl.v = pl.vx = pl.vz = 0;
  speel(n ? 'gewonnen' : 'klaar', 0.9);
  toonUitslag({
    kop: som >= 13 ? tekst('rit.topdienst') : som >= 9 ? tekst('rit.goedGereden') : tekst('rit.dienstKlaar'),
    baan: tekst('rit.jeDienstOp'),
    meta: { top: som >= 13 },
    rijen: R.map(r => ({
      naam: r.naam,
      tijd: r.sterren ? `${ster(r.sterren)}  ${klok(r.aanrij)}  ${euro(r.geld)}` : tekst('rit.overgedragen'),
    })),
    tekst: tekst('rit.vanDePatienten', { n, r: R.length, som, s: R.length * 3, e: ambuState.verdiend }),
    knoppen: [
      [tekst('rit.volgendeDienst'), nieuweDienst],
      [tekst('rit.stoppen'), () => G.switchMode('vrij')],
    ],
  });
}

function volgende() {
  if (ambuState.phase === 'ophalen') {
    const m = ambuState.melding;
    ambuState.phase = 'ziekenhuis';
    ambuState.zorg = '';
    zetDoel(SEH.x, SEH.z);
    ambuState.norm = ambuState.timeLeft = tijdVoor(rijAfstand(SEH.x, SEH.z), m.u);
    ambuState.sirene = m.u === 'A1';
    sfx.ok?.();
    ui.toast(tekst(m.teer ? 'rit.heelRustig' : 'rit.rustig', { naar: SEH.naam }), 'ambuhosp');
  } else if (ambuState.phase === 'ziekenhuis') {
    ambuState.saved++;
    const rustig = ambuState.stability >= 75,
      sterren = 1 + +ambuState.opTijd + +rustig,
      geld = Math.round(100 + sterren * 60 + ambuState.stability + (ambuState.melding.u === 'A1' ? 40 : 0));
    addMoney(geld);
    sfx.win?.();
    sparks(ambuState.tx, ambuState.ty + 1.2, ambuState.tz, 22);
    noteer(sterren, geld);
    ui.toast(
      `${ster(sterren)}  ${tekst(`binnen.${ambuState.opTijd ? 'opTijd' : 'teLaat'}${rustig ? 'Rustig' : 'Wild'}`, { e: geld })}`,
      'ambusave'
    );
  }
}
/** het duurt te lang of de patiënt houdt de rit niet vol: een collega neemt het over */
function overdragen(waarom) {
  patient = omstander = bed = portier = null;
  zusters = [];
  ambuState.bezig = 0;
  brancard.visible = ambuCar.leeg = false;
  noteer(0, 0);
  speel('rust', 0.9);
  ui.toast(tekst('rit.eenAndereAmbulance', { waarom }), 'ambufail');
}

/** een schok met de patiënt aan boord: direct zien en horen wat het kost */
function schok(punten, wat) {
  const m = ambuState.melding,
    p = punten * (m.teer ? 1.5 : 1) * (1 + Math.min(8, ambuIdx) * 0.05);
  if (ambuState.auT <= 0) {
    ambuState.som = 0;
    speel('fout', 0.7);
  }
  ambuState.som += p;
  ambuState.stability = Math.max(0, ambuState.stability - p);
  ambuState.au = wat;
  ambuState.auT = 1.8;
}
let vorigV = 0,
  vorigH = 0,
  remT = 0;
/** hard remmen (langer dan een tikje, boven de 40) en scherpe bochten op snelheid */
function voelRit(dt, w) {
  const v = w.v || 0,
    rem = dt > 0 ? (Math.abs(vorigV) - Math.abs(v)) / dt : 0,
    draai = dt > 0 ? Math.abs(Math.atan2(Math.sin(w.h - vorigH), Math.cos(w.h - vorigH))) / dt : 0;
  vorigV = v;
  vorigH = w.h;
  if (ambuState.phase !== 'ziekenhuis' || w !== pl || rem > 60) {
    remT = 0;
    return;
  }
  remT = rem > 6 && Math.abs(v) > 11 ? remT + dt : Math.max(0, remT - dt * 2);
  if (remT > 0.45) schok(dt * 12, tekst('rit.nietZoHard'));
  else if (Math.abs(v) > 13 && draai * Math.abs(v) > 13) schok(dt * 6, tekst('rit.rustigDoorDe'));
  else if (Math.abs(v) > 6 && HOBBEL.has(ground(w.x, w.z, (w.y || 0) + 0.6).c)) schok(dt * 8, tekst('rit.blijfOpDe'));
  else if (ambuState.sirene && ambuState.melding.u === 'B') schok(dt * 2.5, tekst('rit.dePatientSchrikt'));
}
const HOBBEL = new Set([CLS.grass, CLS.shrub, CLS.forest, CLS.yard, CLS.sand, CLS.bank]);
haak('botsing', v => {
  if (ambuState.active && ambuState.phase === 'ziekenhuis' && !ambuState.bezig && pl.car === ambuCar && v > 2)
    schok(Math.min(22, 3 + v * 0.9), tekst('rit.botsing'));
});

export function updateAmbulance(dt) {
  if (!ambuState.active) return;
  zetZichtbaar();
  const rijdt = inAmbulance(),
    aan = ambuState.sirene && ambuState.phase !== 'uitslag';
  if (ambuCar) {
    ambuCar.nood = aan || ambuState.bezig ? 1 : 0;
    ambuCar.deur = clamp((ambuCar.deur || 0) + (ambuState.bezig ? dt : -dt) / 0.7, 0, 1); // de achterdeuren
  }
  G.sireneVol = aan && rijdt ? 0.6 : 0;
  vrijeBaan(dt, aan && rijdt ? pl : null);
  if (ambuState.phase === 'uitslag') return;
  if (ambuState.phase === 'wacht') {
    ambuState.waitT -= dt;
    if (ambuState.waitT <= 0) {
      if (ambuState.ritten.length >= DIENST) toonDienst();
      else dispatchAmbu();
    }
    return;
  }
  // ook als je even uitstapt, telt waar de ambulance staat
  const w = wagen();
  const d = Math.hypot(ambuState.tx - w.x, ambuState.tz - w.z);
  ambuState.dist = Math.round(d);
  ambuBeacon.rotation.y += dt * 1.8;
  ambuState.auT = Math.max(0, ambuState.auT - dt);

  if (!patient && ambuState.phase === 'ophalen' && d < 150 && tegelOp(ambuState.tx, ambuState.tz)) zetPatient();
  if (!portier && ambuState.phase === 'ziekenhuis' && d < 120 && tegelOp(SEH.x, SEH.z))
    portier = mens('farts', SEH.dx, SEH.dz, Math.atan2(-(SEH.z - SEH.dz), SEH.x - SEH.dx), 'zwaai', {
      t1: [0.75, 0.62, 0.02, 0.95],
      t2: [0.02, 0.05, 0.16, 0.95],
    });
  if (ambuState.bezig) {
    vorigV = 0;
    verzorg(dt, w);
    return;
  }
  const voor = ambuState.timeLeft;
  ambuState.timeLeft -= dt; // onder nul loopt de klok door: te laat, maar je mag er nog heen
  if (voor > 0 && ambuState.timeLeft <= 0 && ambuState.phase === 'ophalen') {
    speel('fout', 0.8);
    ui.toast(tekst('rit.deAanrijtijdIs'), 'ambulaat');
  }
  const zak =
    ambuState.phase === 'ziekenhuis' && ambuState.melding.u === 'A1'
      ? 0.3
      : ambuState.phase === 'ziekenhuis' && ambuState.melding.u === 'A2'
        ? 0.12
        : 0;
  ambuState.stability = Math.max(0, ambuState.stability - dt * zak);
  voelRit(dt, w);
  if (ambuState.phase === 'ophalen' && ambuState.timeLeft <= -ambuState.norm)
    return overdragen(tekst('rit.hetDuurtTe'));
  if (ambuState.stability <= 0) return overdragen(tekst('rit.deRitWas'));
  if (d < 9.5 && Math.abs(w.v || 0) < 0.8 && (patient || ambuState.phase === 'ziekenhuis')) helpen(w);
}
/** het bord staat er zolang je ambulance speelt; pas neerzetten als de grond daar geladen is */
function zetZichtbaar() {
  if (bord && !bord.visible && Math.hypot(SEH.x - pl.x, SEH.z - pl.z) < 320 && tegelOp(SEH.x, SEH.z)) zetBord();
}

export function ambulanceMarkers() {
  if (!onderweg()) return [];
  return [
    {
      x: ambuState.tx,
      z: ambuState.tz,
      r: 9.5,
      c: ambuState.phase === 'ziekenhuis' ? '#22c55e' : '#10b981',
      s: '#fff',
      tx: '+',
    },
  ];
}

/* patiënt, omstander en verpleegkundigen tekenen mee met de rest van de mensen */ haak('figuren', (human, zetMens) => {
  if (ambuState.active) tekenAmbu(human, zetMens);
});
export function buildAmbulance(sc) {
  scene = sc;
  bouwDingen();
}
