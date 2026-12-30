// De beweging van de koerier: lopen, springen, aan de lijn slingeren, tegen gevels op en de lijntrek. Alleen rekenwerk, in vaste stappen.
// De wereld komt van buiten: { vloer(x,z,y), dak(x,z), massief(x,z), diep(x,z), muur(p,straal,y,hoogte,n) }. p is {x,z}; n krijgt de normaal van de muur.

export const H = 1 / 120; // vaste stap: 30 en 120 beelden per seconde geven dezelfde baan
export const G9 = 15; // iets meer dan echt, dat voelt vlotter
export const HART = 1.1; // hier zit de lijn aan vast, boven de voeten
export const STRAAL = 0.45;
export const HOOG = 1.7;
export const TOP_SNELHEID = 40;
const OPSTAP = 3; // m: zo ver onder de dakrand stap je er nog op

const n = { x: 0, z: 0 },
  p = { x: 0, z: 0, vx: 0, vz: 0 };

export function nieuw(x = 0, y = 0, z = 0) {
  return {
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    fase: 'grond', // grond, lucht, lijn, muur, klim, trek
    t: 0, // tijd in deze fase
    acc: 0,
    vorig: { x, y, z },
    goed: null, // de laatste plek buiten een huis of op een dak
    anker: { x: 0, y: 0, z: 0, soort: '' },
    L: 0, // lengte van de lijn
    wil: 0, // waar de lijn vanzelf naar inkort
    nx: 0,
    nz: 0, // normaal van de muur
    los: 0, // zolang dit loopt plak je niet weer aan een muur
    raak: { x: 0, z: 0, t: 0 }, // de laatste gevel die je aanraakte, voor de camera
    coyote: 0,
    rol: 0,
    sprong: false, // een ingedrukte sprong die nog verwerkt moet worden
    klim: { x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0 },
    gebeurd: '', // 'land', 'rol', 'sprong', 'water', 'klim', 'muur'
  };
}

function zet(s, fase) {
  s.fase = fase;
  s.t = 0;
}

/** de lijn vastmaken aan punt a = {x,y,z,soort}; grond = hoogte van de grond onder het anker */
export function vast(s, a, grond) {
  s.anker.x = a.x;
  s.anker.y = a.y;
  s.anker.z = a.z;
  s.anker.soort = a.soort || '';
  s.L = Math.hypot(a.x - s.x, a.y - s.y - HART, a.z - s.z);
  /* kort genoeg om onderlangs vrij te zwaaien; ook bij een laag huis */
  s.wil = Math.max(3, Math.min(s.L, a.y - grond - 2.2));
  if (s.fase === 'grond') {
    const d = Math.hypot(a.x - s.x, a.z - s.z) || 1;
    s.vy = Math.max(s.vy, 7.5);
    s.vx += ((a.x - s.x) / d) * 3;
    s.vz += ((a.z - s.z) / d) * 3;
    s.y += 0.05;
  }
  zet(s, 'lijn');
}

/** de lijn loslaten; op de weg omhoog met vaart krijg je een zetje */
export function losLaten(s) {
  if (s.fase !== 'lijn' && s.fase !== 'trek') return;
  if (s.fase === 'lijn' && s.vy > 1 && Math.hypot(s.vx, s.vz) > 8) {
    s.vy += 2.5;
    s.vx *= 1.06;
    s.vz *= 1.06;
  }
  zet(s, 'lucht');
}

/** de lijntrek: recht naar het punt toe */
export function trek(s, a) {
  s.anker.x = a.x;
  s.anker.y = a.y;
  s.anker.z = a.z;
  s.anker.soort = a.soort || '';
  s.L = Math.hypot(a.x - s.x, a.y - s.y - HART, a.z - s.z);
  s.nx = a.nx || 0;
  s.nz = a.nz || 0;
  if (s.fase === 'grond') s.y += 0.05;
  zet(s, 'trek');
}

/** een beeld: in = { mx, mz (gewenste richting in de wereld, lengte tot 1), ren, spring (net ingedrukt), springVast } */
export function stap(s, inv, w, dt) {
  if (inv.spring) s.sprong = true;
  s.acc = Math.min(s.acc + dt, 0.25);
  while (s.acc >= H - 1e-9) {
    s.vorig.x = s.x;
    s.vorig.y = s.y;
    s.vorig.z = s.z;
    kern(s, inv, w, H);
    s.acc -= H;
  }
}

/** duwt je uit de muren; haalt de snelheid de muur in weg. Geeft true bij contact */
function botsen(s, w) {
  p.x = s.x;
  p.z = s.z;
  p.vx = s.vx;
  p.vz = s.vz;
  if (!w.muur(p, STRAAL, s.y, HOOG, n)) return false;
  s.x = p.x;
  s.z = p.z;
  s.raak.x = n.x;
  s.raak.z = n.z;
  s.raak.t = 0.8;
  const v = s.vx * n.x + s.vz * n.z;
  if (v < 0) {
    s.vx -= n.x * v;
    s.vz -= n.z * v;
  }
  return true;
}

/** staat er op hoogte y nog een muur vlak voor je (in de richting -n)? */
function muurVoor(s, w, y) {
  p.x = s.x - s.nx * 0.25;
  p.z = s.z - s.nz * 0.25;
  p.vx = -s.nx;
  p.vz = -s.nz;
  return w.muur(p, STRAAL, y, 0.6, n);
}

/** tegen een gevel die hoog genoeg is: blijf eraan hangen */
function plakken(s, inv, w) {
  if (s.los > 0) return false;
  const naar = -(inv.mx * n.x + inv.mz * n.z);
  if (naar < 0.35 && !inv.ren) return false;
  const nx = n.x,
    nz = n.z;
  s.nx = nx;
  s.nz = nz;
  const raak = muurVoor(s, w, s.y + 1.4);
  if (!raak) return false;
  s.nx = nx;
  s.nz = nz;
  if (s.fase === 'grond') s.y += 0.1;
  zet(s, 'muur');
  s.vy = Math.max(Math.min(s.vy, 9), 0);
  s.gebeurd = 'muur';
  return true;
}

function klimNaar(s, x, y, z) {
  const k = s.klim;
  k.x0 = s.x;
  k.y0 = s.y;
  k.z0 = s.z;
  k.x1 = x;
  k.y1 = y;
  k.z1 = z;
  zet(s, 'klim');
  s.gebeurd = 'klim';
}

function beperk(s) {
  const v = Math.hypot(s.vx, s.vy, s.vz);
  if (v > TOP_SNELHEID) {
    const f = TOP_SNELHEID / v;
    s.vx *= f;
    s.vy *= f;
    s.vz *= f;
  }
}

function schuif(s, h) {
  s.x += s.vx * h;
  s.y += s.vy * h;
  s.z += s.vz * h;
}

/** in de lucht bijsturen: nooit harder dan je al ging (of 9 m/s) */
function sturen(s, inv, kracht, h) {
  if (!inv.mx && !inv.mz) return;
  const voor = Math.max(9, Math.hypot(s.vx, s.vz));
  s.vx += inv.mx * kracht * h;
  s.vz += inv.mz * kracht * h;
  const na = Math.hypot(s.vx, s.vz);
  if (na > voor) {
    s.vx *= voor / na;
    s.vz *= voor / na;
  }
}

/** onder de vloer v gezakt? Zit je ver onder een dak, dan is dit geen landing maar een huis: dat lost buitenHuis op */
const eronder = (s, w, v) => s.y <= v && (v - s.y < 1.2 || !w.massief(s.x, s.z));

function onthoud(s) {
  const g = (s.goed ||= { x: 0, y: 0, z: 0 });
  g.x = s.x;
  g.y = s.y;
  g.z = s.z;
}
/** een huis is dicht. Vlak onder het dak (of boven de goot, waar geen gevel meer is) stap je erop, anders blijf je buiten; (ox, oz) is waar je vandaan komt */
function buitenHuis(s, w, ox, oz) {
  if (!w.massief(s.x, s.z)) return onthoud(s);
  const diep = w.diep(s.x, s.z),
    dak = w.dak(s.x, s.z),
    gat = dak - s.y;
  if (gat <= 0.01) return onthoud(s);
  if (gat <= OPSTAP) {
    p.x = s.x;
    p.z = s.z;
    p.vx = s.vx;
    p.vz = s.vz;
    if (diep || !w.muur(p, STRAAL + 0.3, s.y, HOOG, n)) {
      if (gat <= 0.6) {
        s.y = dak;
        s.vy = Math.max(s.vy, 0);
        return;
      }
      const v = Math.hypot(s.vx, s.vz) || 1;
      s.nx = -s.vx / v;
      s.nz = -s.vz / v;
      klimNaar(s, s.x, dak, s.z);
      s.klim.x0 = ox;
      s.klim.z0 = oz;
      return;
    }
  }
  if (!diep) return;
  // langs de gevel (of langs een hoger dak ernaast) schuiven als dat kan
  const vrij = (x, z, op = 0.6) => !w.massief(x, z) || w.dak(x, z) <= s.y + op;
  if (vrij(s.x, oz)) {
    s.z = oz;
    s.vz = 0;
    onthoud(s);
  } else if (vrij(ox, s.z)) {
    s.x = ox;
    s.vx = 0;
    onthoud(s);
  } else {
    s.vx = s.vz = 0;
    const g = s.goed;
    if (g && Math.hypot(g.x - s.x, g.z - s.z) < 4 && (!w.massief(g.x, g.z) || Math.abs(g.y - s.y) < OPSTAP)) {
      s.x = g.x;
      s.z = g.z;
      if (w.massief(g.x, g.z)) s.y = g.y;
      return;
    }
    if (vrij(ox, oz, OPSTAP)) {
      s.x = ox;
      s.z = oz;
      return;
    }
    for (let r = 0.5; r <= 3; r += 0.5)
      for (let i = 0; i < 8; i++) {
        const x = s.x + r * Math.cos((i * Math.PI) / 4),
          z = s.z + r * Math.sin((i * Math.PI) / 4);
        if (!vrij(x, z, OPSTAP) || w.vloer(x, z, s.y) > s.y + OPSTAP) continue;
        s.x = x;
        s.z = z;
        return;
      }
    s.y = dak; // midden in een huis (begonnen in een winkel): dan het dak op
    s.vy = 0;
    zet(s, 'grond');
  }
}

function neer(s, f) {
  const klap = -s.vy;
  s.y = f;
  s.vy = 0;
  zet(s, 'grond');
  if (klap > 13 && Math.hypot(s.vx, s.vz) > 0) {
    s.rol = 0.55;
    s.gebeurd = 'rol';
  } else s.gebeurd = 'land';
}

function kern(s, inv, w, h) {
  s.t += h;
  if (s.los > 0) s.los -= h;
  if (s.coyote > 0) s.coyote -= h;
  if (s.rol > 0) s.rol -= h;
  if (s.raak.t > 0) s.raak.t -= h;
  const spring = s.sprong;
  s.sprong = false;
  const ox = s.x,
    oz = s.z;

  if (s.fase === 'grond') {
    const tempo = inv.ren ? 10 : 5,
      wx = inv.mx * tempo,
      wz = inv.mz * tempo,
      dx = wx - s.vx,
      dz = wz - s.vz,
      d = Math.hypot(dx, dz),
      a = (s.rol > 0 ? 6 : 40) * h,
      f = d > a ? a / d : 1;
    s.vx += dx * f;
    s.vz += dz * f;
    s.vy = 0;
    s.x += s.vx * h;
    s.z += s.vz * h;
    const raak = botsen(s, w);
    if (spring) {
      const snel = Math.hypot(s.vx, s.vz) > 7;
      s.vy = snel ? 9.5 : 8.2;
      if (snel) {
        s.vx *= 1.12;
        s.vz *= 1.12;
      }
      s.y += 0.02;
      zet(s, 'lucht');
      s.gebeurd = 'sprong';
    } else if (!(raak && plakken(s, inv, w))) {
      const v = w.vloer(s.x, s.z, s.y);
      if (v > s.y + 0.6 && w.massief(s.x, s.z)) {
        // een huis of een hoger dak: buitenHuis beslist
      } else if (v > s.y + 0.6) {
        s.x = ox; // een te hoge stap: blijf staan
        s.z = oz;
        s.vx = s.vz = 0;
      } else if (v < s.y - 0.45) {
        zet(s, 'lucht');
        s.coyote = 0.15;
      } else s.y = v;
    }
  } else if (s.fase === 'lucht') {
    if (spring && s.coyote > 0) {
      s.vy = 9;
      s.coyote = 0;
      s.gebeurd = 'sprong';
    }
    s.vy -= G9 * h;
    sturen(s, inv, 10, h);
    beperk(s);
    schuif(s, h);
    if (!(botsen(s, w) && plakken(s, inv, w))) {
      const v = w.vloer(s.x, s.z, s.y);
      if (s.vy <= 0 && eronder(s, w, v)) neer(s, v);
    }
  } else if (s.fase === 'lijn') slinger(s, inv, w, h);
  else if (s.fase === 'muur') muur(s, inv, w, h, spring);
  else if (s.fase === 'klim') {
    const k = s.klim,
      q = Math.min(1, s.t / 0.3),
      op = Math.min(1, q * 1.6), // eerst omhoog, dan naar voren
      voor = Math.max(0, q * 1.6 - 0.6);
    s.x = k.x0 + (k.x1 - k.x0) * voor;
    s.z = k.z0 + (k.z1 - k.z0) * voor;
    s.y = k.y0 + (k.y1 - k.y0) * op + 0.25 * Math.sin(op * Math.PI);
    s.vy = 0;
    if (q >= 1) {
      s.y = k.y1;
      s.vx = -s.nx * 4;
      s.vz = -s.nz * 4;
      zet(s, 'grond');
    }
    return; // over de rand heen: hier niet botsen
  } else if (s.fase === 'trek') lijntrek(s, inv, w, h, spring);

  buitenHuis(s, w, ox, oz);
  if (s.fase === 'lucht' && s.vy <= 0 && !w.massief(s.x, s.z)) {
    // terug op straat gezet: daar kan de grond hoger liggen dan onder het huis
    const v = w.vloer(s.x, s.z, s.y);
    if (s.y < v) neer(s, v);
  }
}

function slinger(s, inv, w, h) {
  const a = s.anker,
    y0 = s.y,
    v0 = s.vx * s.vx + s.vy * s.vy + s.vz * s.vz;
  let werk = false; // voegt de speler zelf vaart toe?
  s.vy -= G9 * h;
  if ((inv.mx || inv.mz) && Math.hypot(s.vx, s.vz) < 22) {
    s.vx += inv.mx * 8 * h;
    s.vz += inv.mz * 8 * h;
    werk = true;
  }
  if (inv.springVast && s.L > 3) {
    s.L = Math.max(3, s.L - 9 * h);
    s.wil = Math.min(s.wil, s.L);
    werk = true;
  }
  if (s.L > s.wil) {
    s.L = Math.max(s.wil, s.L - 12 * h);
    werk = true;
  }
  beperk(s);
  schuif(s, h);
  const raak = botsen(s, w);
  const v = w.vloer(s.x, s.z, s.y);
  if (eronder(s, w, v)) {
    s.y = v;
    if (s.vy < 0) s.vy = 0;
  }
  // de lijn rekt nooit: terug op de bol, en de snelheid van het anker af gaat eruit
  const dx = s.x - a.x,
    dy = s.y + HART - a.y,
    dz = s.z - a.z,
    d = Math.hypot(dx, dy, dz);
  if (d > s.L && d > 1e-6) {
    const ux = dx / d,
      uy = dy / d,
      uz = dz / d;
    s.x = a.x + ux * s.L;
    s.y = a.y + uy * s.L - HART;
    s.z = a.z + uz * s.L;
    const vr = s.vx * ux + s.vy * uy + s.vz * uz;
    if (vr > 0) {
      s.vx -= ux * vr;
      s.vy -= uy * vr;
      s.vz -= uz * vr;
    }
  }
  if (!werk) {
    // uit zichzelf komt er nooit energie bij
    const mag = Math.max(0, v0 + 2 * G9 * (y0 - s.y)),
      nu = s.vx * s.vx + s.vy * s.vy + s.vz * s.vz;
    if (nu > mag && nu > 1e-9) {
      const f = Math.sqrt(mag / nu);
      s.vx *= f;
      s.vy *= f;
      s.vz *= f;
    }
  }
  if (raak && inv.ren) plakken(s, inv, w);
}

function muur(s, inv, w, h, spring) {
  const tx = -s.nz,
    tz = s.nx,
    in_ = -(inv.mx * s.nx + inv.mz * s.nz),
    opzij = inv.mx * tx + inv.mz * tz;
  let lang = s.vx * tx + s.vz * tz;
  if (spring) {
    s.vx = s.nx * 9 + tx * lang;
    s.vz = s.nz * 9 + tz * lang;
    s.vy = 8.5;
    s.los = 0.35;
    zet(s, 'lucht');
    s.gebeurd = 'sprong';
    return;
  }
  const wilOp = in_ > 0.3 ? (inv.ren ? 11 : 6.5) : in_ < -0.6 ? -6 : Math.abs(lang) > 4 ? 0 : -1.5,
    wilLang = Math.abs(opzij) > 0.3 ? opzij * (inv.ren ? 12 : 7) : 0;
  s.vy += Math.max(-30 * h, Math.min(30 * h, wilOp - s.vy));
  lang += Math.max(-25 * h, Math.min(25 * h, wilLang - lang));
  s.vx = tx * lang - s.nx * 1.5;
  s.vz = tz * lang - s.nz * 1.5;
  schuif(s, h);
  if (botsen(s, w) && n.x * s.nx + n.z * s.nz > 0.5) {
    s.nx = n.x;
    s.nz = n.z;
  }
  const nx = s.nx,
    nz = s.nz;
  const nog = muurVoor(s, w, s.y + 0.5);
  s.nx = nx;
  s.nz = nz;
  const vloer = w.vloer(s.x, s.z, s.y);
  if (s.vy < 0 && eronder(s, w, vloer)) return neer(s, vloer);
  if (!nog) {
    // de muur is op: over de dakrand klimmen, of hij hield opzij op
    const x = s.x - nx * 1.1,
      z = s.z - nz * 1.1,
      dak = w.vloer(x, z, s.y + 2);
    if (s.vy > -0.5 && dak > s.y - 0.8 && dak < s.y + 2) klimNaar(s, x, dak, z);
    else {
      s.los = 0.2;
      zet(s, 'lucht');
    }
  }
}

function lijntrek(s, inv, w, h, spring) {
  const a = s.anker,
    dx = a.x + s.nx * 0.7 - s.x,
    dy = a.y - s.y - HART,
    dz = a.z + s.nz * 0.7 - s.z,
    d = Math.hypot(dx, dy, dz);
  if (spring) return zet(s, 'lucht');
  s.L = d;
  if (d < 1.3 || s.t > 2.2) {
    if (a.soort === 'rand') {
      const x = a.x - s.nx * 1.1,
        z = a.z - s.nz * 1.1,
        dak = w.vloer(x, z, a.y + 2);
      if (dak > a.y - 1.2 && dak < a.y + 2) return klimNaar(s, x, dak, z);
    }
    s.vy = 8;
    s.vx *= 0.35;
    s.vz *= 0.35;
    return zet(s, 'lucht');
  }
  const v = Math.min(32, 10 + s.t * 70);
  s.vx = (dx / d) * v;
  s.vy = (dy / d) * v;
  s.vz = (dz / d) * v;
  schuif(s, h);
  if (botsen(s, w)) {
    s.nx = n.x;
    s.nz = n.z;
    if (muurVoor(s, w, s.y + 1)) {
      zet(s, 'muur');
      s.nx = n.x;
      s.nz = n.z;
      s.vy = 7;
      s.gebeurd = 'muur';
    }
  }
  const f = w.vloer(s.x, s.z, s.y);
  if (eronder(s, w, f)) s.y = f;
}
