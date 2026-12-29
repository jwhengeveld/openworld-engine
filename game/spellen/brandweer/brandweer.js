// Brandweer: een dienst van zes meldingen. Vier branden die steeds lastiger worden en twee keer hulpverlening (hulpverlening.js); het water komt uit de tank en de brandkraan (water.js).
// Alles wat beeld geeft (vuurlicht, container, richtring) wordt één keer in buildBrandweer gemaakt en daarna alleen verplaatst en aan of uit gezet.
import { knopOf } from '../../engine/kern/invoer/acties.js';
import { STAD } from '../../engine/kern/stad.js';
import { puntLamp } from '../../engine/beeld/licht.js';
import * as T from 'three';
import { haak } from '../../engine/kern/haken.js';
import { G, ground, cls, clamp, muren, tegelOp } from '../../engine/kern/core.js';
import { CLS } from '../../engine/kern/staat.js';
import { GB, propMat } from '../../engine/bouw/geo.js';
import { toonUitslag, sluitUitslag } from '../uitslag.js';
import { cars, makeCar, outfit, say } from '../../engine/leven/actors.js';
import { nearest, navigate, CARS, streetAt, startWeg } from '../../engine/wereld/net.js';
import { pl, enterCar, applyHandlingPreset } from '../../engine/speler/player.js';
import { addMoney, fmt } from '../../engine/kern/voortgang.js';
import { goTo, setWay } from '../game.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { speel } from '../../engine/geluid/klank.js';
import { puff } from '../../engine/effect/fx.js';
import { setWeather } from '../../engine/beeld/sky.js';
import { sleutel } from '../../engine/kern/stad.js';
import { water, buildWater, zetKraan, ruimWater, stapWater } from './water.js';
import { stapWijken, vergeetWijken } from '../wijken.js';
import { KLUSSEN, boomBij, buildKlus, zetKlus, stapKlus, ruimKlus, klusBlok } from './hulpverlening.js';
import { laadGeluiden } from './geluid.js';
import { getal, geld } from '../../engine/kern/taal/taal.js';
import { t as tekst } from './taal/index.js';

/** per melding van de dienst: wat er kan branden, hoeveel haarden en of het waait */
const DIENST = [
  { kan: ['Containerbrand', 'Woningbrand'], n: 2, wind: 0 },
  { klus: 1, wind: 0 },
  { kan: ['Autobrand', 'Woningbrand'], n: 3, wind: 0 },
  { kan: ['Bermbrand', 'Dakbrand'], n: 4, wind: 1 },
  { klus: 1, wind: 0 },
  { kan: ['Grote brand'], n: 6, wind: 1.4 },
];
const AANGEKOMEN = {
  get Woningbrand() {
    return tekst('brand.daarHetHuis');
  },
  get Dakbrand() {
    return tekst('brand.kijkHetDak');
  },
  get 'Grote brand'() {
    return tekst('brand.snelDeHele');
  },
  get Autobrand() {
    return tekst('brand.mijnAutoStaat');
  },
  get Containerbrand() {
    return tekst('brand.dieContainerBrandt');
  },
  get Bermbrand() {
    return tekst('brand.deHeleBerm');
  },
  get 'Kat in de boom'() {
    return tekst('brand.daarbovenZitHij');
  },
  get 'Boom over de weg'() {
    return tekst('brand.niemandKanEr');
  },
  get Wateroverlast() {
    return tekst('brand.dePutIs');
  },
};
const BEDANKT = {
  get 'Kat in de boom'() {
    return tekst('brand.poesDankU');
  },
  get 'Boom over de weg'() {
    return tekst('brand.mooiWeKunnen');
  },
  get Wateroverlast() {
    return tekst('brand.drogeVoetenDank');
  },
};
const BEREIK = 32;

/** kruist het stuk a-b een muur? (lage muurtjes tellen niet, daar gaat het water overheen) */
const snijdt = (ax, az, bx, bz, w) => {
  const d = (bx - ax) * (w[3] - w[1]) - (bz - az) * (w[2] - w[0]);
  if (!d) return false;
  const t = ((w[0] - ax) * (w[3] - w[1]) - (w[1] - az) * (w[2] - w[0])) / d,
    u = ((w[0] - ax) * (bz - az) - (w[1] - az) * (bx - ax)) / d;
  return t > 0.001 && t < 0.999 && u > 0 && u < 1;
};
function vrijZicht(ax, az, bx, bz) {
  let ok = true;
  muren((ax + bx) / 2, (az + bz) / 2, Math.hypot(bx - ax, bz - az) / 2 + 2, w => {
    if (ok && w[5] - w[4] > 2.2 && snijdt(ax, az, bx, bz, w)) ok = false;
  });
  return ok;
}
/** droge grond op ongeveer straathoogte, niet in of tegen een gebouw en vanaf de weg te zien */
function goedePlek(x, z, q, qh) {
  const g = ground(x, z, qh + 2);
  if ((g.c === CLS.water && !g.deck) || g.c === CLS.track || g.c === CLS.building || Math.abs(g.h - qh) > 1.3)
    return false;
  let vrij = true;
  muren(x, z, 3, w => {
    if (!vrij || w[5] - w[4] < 1.2) return;
    const dx = w[2] - w[0],
      dz = w[3] - w[1],
      t = clamp(((x - w[0]) * dx + (z - w[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    if (Math.hypot(w[0] + dx * t - x, w[1] + dz * t - z) < 1.7) vrij = false;
  });
  return vrij && vrijZicht(q.x, q.z, x, z);
}

const GRAS = [CLS.grass, CLS.shrub, CLS.forest];
/** de richting van de weg en de halve breedte bij een punt op de weg */
function langs(q) {
  const a = q.e?.p[q.k],
    b = q.e?.p[q.k + 1],
    L = a ? Math.hypot(b[0] - a[0], b[2] - a[2]) || 1 : 1;
  return { q, h: 0, tx: a ? (b[0] - a[0]) / L : 1, tz: a ? (b[2] - a[2]) / L : 0, w: a ? a[3] : 3.5 };
}
/** ligt er langs dit stuk weg echt een groene berm? (op de kaart, ook als de omgeving nog niet geladen is) */
function heeftBerm(q) {
  const { tx, tz, w } = langs(q);
  return [1, -1].some(s =>
    [1.4, 2.6].some(
      off =>
        [-4.6, -2.3, 0, 2.3, 4.6].filter(l =>
          GRAS.includes(cls(q.x + tx * l - tz * s * (w + off), q.z + tz * l + tx * s * (w + off)))
        ).length >= 4
    )
  );
}

/** een plek aan een straat zoeken. Een route berekenen is duur, dus elk beeld proberen we er hooguit één */
let zoek = null;
/** meters over de weg (op één en hetzelfde wegvak geeft navigate geen .len mee, dus tellen we zelf) */ const lengte =
  R => {
    let l = 0;
    for (let j = 1; j < R.length; j++) l += Math.hypot(R[j][0] - R[j - 1][0], R[j][1] - R[j - 1][1]);
    return l;
  };
function zoekStap() {
  const { r0 } = zoek;
  let q = null;
  for (let i = 0; i < 6 && !q; i++) {
    const a = Math.random() * 6.283,
      r = r0 * (0.8 + Math.random() * 0.5);
    q = nearest(pl.x + Math.cos(a) * r, pl.z + Math.sin(a) * r, k => CARS(k) && k > 1, 70);
    if (
      q &&
      (Math.hypot(q.x - pl.x, q.z - pl.z) < 170 ||
        !streetAt(q.x, q.z) ||
        (zoek.soort === 'Bermbrand' && zoek.n < 40 && !heeftBerm(q)) ||
        (zoek.soort === 'Kat in de boom' && !boomBij(q.x, q.z)) ||
        (zoek.soort === 'Boom over de weg' && zoek.n < 8 && (q.e.k < 3 || q.e.k > 5)))
    )
      q = null;
  }
  zoek.n++;
  if (q) {
    const d = Math.hypot(q.x - pl.x, q.z - pl.z),
      R = navigate(pl.x, pl.z, q.x, q.z, CARS),
      l = R ? lengte(R) : 0;
    if (R && l < d * 1.9 && l < r0 * 2.2) return { q, len: l };
    if (R && !zoek.b) zoek.b = { q, len: l };
  }
  if (zoek.n < (zoek.soort === 'Bermbrand' || zoek.soort === 'Kat in de boom' ? 60 : 12)) return null;
  if (zoek.soort === 'Kat in de boom' && !(zoek.b && boomBij(zoek.b.q.x, zoek.b.q.z))) {
    zoek.soort = 'Wateroverlast';
    zoek.n = 0;
    return null;
  } // geen geschikte boom in deze buurt
  if (zoek.b) return zoek.b;
  const n = nearest(pl.x + 200, pl.z, CARS, 400) || nearest(pl.x, pl.z, CARS, 400) || { x: pl.x + 60, z: pl.z };
  return { q: n, len: Math.hypot(n.x - pl.x, n.z - pl.z) * 1.4 };
}

export const brandState = {
  active: false,
  title: '',
  street: '',
  extinguished: 0,
  firePct: 100,
  dist: 0,
  spraying: false,
  waitT: 0,
  nr: 0,
  schade: 0,
  wind: 0,
  aan: 0,
  klus: false,
  aankomst: 0,
  verwacht: 60,
  som: 0,
  record: 0,
  sirene: false,
  hint: '',
  gered: 0,
  verdiend: 0,
  tijd: 0,
  klaar: false,
  x: 0,
  y: 0,
  z: 0,
};

let scene = null,
  fireCar = null,
  fireGrp = null,
  fireLight = null,
  bak = null,
  richt = null,
  richtBalk = null,
  brandAuto = null;
/** elke haard brandt op een eigen plek: { x, y, z, nx, nz, hp } */ let haarden = [],
  kijkers = [];
let klusGezet = 0;
const gehad = new Set();
let weer = '',
  weg = null,
  regel = null,
  pluim = null,
  lijst = [],
  vorige = '',
  wind = { x: 0, z: 0 },
  duurT = 80,
  hintT = 0,
  uitT = 0;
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
  sc: 1,
  act,
  ...o,
});

/** richtring en balkje boven de haard waar het water op komt, en de afvalcontainer */
function maakDingen() {
  fireGrp = new T.Group();
  fireLight = puntLamp(0xff6a00, 32, 1.4);
  fireGrp.add(fireLight);
  fireGrp.visible = false;
  scene.add(fireGrp);
  const vlak = (g, kleur, dek) => {
    const m = new T.Mesh(
      g,
      new T.MeshBasicMaterial({ color: kleur, transparent: true, opacity: dek, depthTest: false, depthWrite: false })
    );
    m.renderOrder = 8;
    m.frustumCulled = false;
    return m;
  };
  richt = new T.Group();
  richt.add(vlak(new T.RingGeometry(0.78, 0.92, 32), 0xffffff, 0.85));
  const onder = vlak(new T.PlaneGeometry(1.7, 0.2), 0x10141c, 0.75);
  onder.position.y = 1.25;
  richtBalk = vlak(new T.PlaneGeometry(1.6, 0.12), 0x7fd0ff, 1);
  richtBalk.position.y = 1.25;
  richtBalk.renderOrder = 9;
  richt.add(onder, richtBalk);
  richt.visible = false;
  scene.add(richt);
  const b = new GB().mat(0.55, 0.2).col([0.028, 0.09, 0.055]);
  b.at(0, 0.72, 0).box(2.3, 1.05, 1.35);
  b.col([0.016, 0.05, 0.03]).at(0, 1.29, 0).box(2.42, 0.12, 1.47);
  for (const x of [-0.75, 0, 0.75]) b.at(x, 0.72, 0).box(0.09, 1.07, 1.4);
  b.col([0.015, 0.015, 0.017]).mat(0.8);
  for (const x of [-0.95, 0.95]) for (const z of [-0.52, 0.52]) b.at(x, 0.13, z, Math.PI / 2).cyl(0.13, 0.13, 0.12, 10);
  bak = new T.Mesh(b.build(), propMat());
  bak.castShadow = bak.receiveShadow = true;
  bak.visible = false;
  scene.add(bak);
}

/** een flinke muur vlak bij de weg die je vanaf de straat kunt raken */
function zoekMuur(soort, minL = soort === 'Grote brand' ? 8 : 4.5) {
  const X = brandState.x,
    Z = brandState.z;
  let L0 = [];
  muren(X, Z, 30, w => {
    const L = Math.hypot(w[2] - w[0], w[3] - w[1]),
      H = w[5] - w[4],
      mx = (w[0] + w[2]) / 2,
      mz = (w[1] + w[3]) / 2,
      d = Math.hypot(mx - X, mz - Z);
    if (L < minL || H < 2.8 || d > 28 || d < 5) return;
    let nx = -(w[3] - w[1]) / L,
      nz = (w[2] - w[0]) / L;
    if ((X - mx) * nx + (Z - mz) * nz < 0) {
      nx = -nx;
      nz = -nz;
    }
    const recht = ((X - mx) * nx + (Z - mz) * nz) / d,
      sc = Math.min(L, soort === 'Grote brand' ? 22 : 12) + Math.min(H, 9) * 0.8 + recht * 9 - d * 0.55;
    if (recht > 0.25)
      L0.push({
        sc,
        mx,
        mz,
        nx,
        nz,
        tx: (w[2] - w[0]) / L,
        tz: (w[3] - w[1]) / L,
        L: Math.min(L, soort === 'Grote brand' ? 20 : 11),
        H,
        y: w[4],
      });
  });
  L0.sort((a, b) => b.sc - a.sc);
  return L0.slice(0, 8).find(
    b =>
      vrijZicht(X, Z, b.mx + b.nx * 0.8, b.mz + b.nz * 0.8) &&
      !(ground(b.mx + b.nx * 1.5, b.mz + b.nz * 1.5, weg.h + 2).c === CLS.water)
  );
}

/** een vrije plek naast de weg; anders op de rand van de rijbaan */
function naastWeg(lang = 0, gras = false) {
  const { q, h, tx, tz, w } = weg;
  for (const off of gras ? [w + 1.4, w + 2.6, w + 3.8, w + 0.7] : [w + 1.7, w + 0.9, w + 2.8, w - 1])
    for (const s of [1, -1]) {
      const x = q.x + tx * lang - tz * s * off,
        z = q.z + tz * lang + tx * s * off;
      if (
        goedePlek(x, z, { x: q.x + tx * lang, z: q.z + tz * lang }, h) &&
        (!gras || GRAS.includes(ground(x, z, h + 2).c))
      )
        return { x, z, s };
    }
  return null;
}

/** zet de brand echt neer, zodra de omgeving geladen is: op een muur, of een auto, container of berm naast de weg */
function zetBrand() {
  const q = weg.q;
  weg.h = ground(q.x, q.z, 2.5).h;
  let soort = brandState.title,
    muur = null;
  haarden = [];
  kijkers = [];
  if (brandState.klus) return zetHulp();
  const n = regel.n,
    haard = (x, y, z, nx = 0, nz = 0) => haarden.push({ x, y, z, nx, nz, hp: 0, warm: 0, nat: 0 });
  /* een gevel en een berm hebben meer brandbare plekken dan er bij aankomst branden: daar kan het vuur heen */ let cellen =
    n;
  if (/Woning|Dak|Grote/.test(soort)) {
    muur = zoekMuur(soort) || zoekMuur(soort, 3.5);
    /* rijtjeshuizen bestaan uit korte stukken muur */ if (!muur) brandState.title = soort = 'Containerbrand';
  }
  let mx, mz, nx, nz;
  if (muur) {
    const b = muur,
      y0 = ground(b.mx + b.nx * 1.5, b.mz + b.nz * 1.5, weg.h + 2).h,
      top = Math.min(b.y + b.H - y0, 7);
    mx = b.mx + b.nx * 0.4;
    mz = b.mz + b.nz * 0.4;
    nx = b.nx;
    nz = b.nz;
    brandState.y = y0;
    pluim = { x: b.mx - b.nx * 1.2, y: b.y + b.H + 0.5, z: b.mz - b.nz * 1.2 };
    cellen = Math.min(n + 4, Math.max(n, Math.round(b.L / 1.5) + 1));
    for (let i = 0; i < cellen; i++) {
      const t = (cellen > 1 ? i / (cellen - 1) - 0.5 : 0) * 0.86,
        hoog =
          soort === 'Dakbrand' ? top - 0.4 - (i % 2) * 0.7 : i % 2 ? Math.min(3.9, top - 0.5) : 1.4 + (i % 3) * 0.15;
      haard(
        b.mx + b.tx * b.L * t + b.nx * 0.35,
        y0 + Math.max(1, hoog),
        b.mz + b.tz * b.L * t + b.nz * 0.35,
        b.nx,
        b.nz
      );
    }
  } else if (soort === 'Bermbrand') {
    for (const gras of [true, false]) {
      let s = 0;
      cellen = n + 3;
      for (let i = 0; i < 17 && haarden.length < cellen; i++) {
        const p = naastWeg((i % 2 ? 1 : -1) * Math.ceil(i / 2) * 2.3, gras);
        if (!p || (s && p.s !== s)) continue;
        s = p.s;
        haard(p.x, ground(p.x, p.z, weg.h + 2).h + 0.25, p.z);
      }
      if (haarden.length >= 3) break;
      haarden = [];
    }
    if (!haarden.length) haard(q.x, weg.h + 0.25, q.z);
    haarden.sort((a, b) => (a.x - b.x) * weg.tx + (a.z - b.z) * weg.tz);
    mx = haarden.reduce((a, h) => a + h.x, 0) / haarden.length;
    mz = haarden.reduce((a, h) => a + h.z, 0) / haarden.length;
    brandState.y = ground(mx, mz, weg.h + 2).h;
  } else {
    const p = naastWeg() || { x: q.x - weg.tz * (weg.w - 1), z: q.z + weg.tx * (weg.w - 1) };
    mx = p.x;
    mz = p.z;
    const y = (brandState.y = ground(mx, mz, weg.h + 2).h),
      h = Math.atan2(-weg.tz, weg.tx),
      c = weg.tx,
      s = weg.tz,
      lengte = soort === 'Autobrand' ? 1.5 : 0.65,
      hoog = soort === 'Autobrand' ? 0.9 : 1.45;
    if (soort === 'Autobrand') {
      brandAuto = makeCar({ col: [0.035, 0.022, 0.018], id: 0.01, x: mx, z: mz, y, h, state: 'park' });
      cars.add(brandAuto);
    } else {
      bak.position.set(mx, y, mz);
      bak.rotation.y = h;
      bak.visible = true;
    }
    for (let i = 0; i < n; i++) {
      const t = (n > 1 ? (i / (n - 1)) * 2 - 1 : 0) * lengte;
      haard(mx + c * t, y + hoog - (i % 2) * 0.25, mz + s * t + (i % 2 ? 0.3 : -0.3));
    }
  }
  if (nx === undefined) {
    const d = Math.hypot(q.x - mx, q.z - mz) || 1;
    nx = (q.x - mx) / d;
    nz = (q.z - mz) / d;
    if (d < 1) {
      nx = -weg.tz;
      nz = weg.tx;
    }
  }
  brandState.x = mx;
  brandState.z = mz;
  // er branden er n naast elkaar, de rest is nog heel
  {
    const m = haarden.length,
      k = Math.min(n, m),
      van = (Math.random() * (m - k + 1)) | 0;
    haarden.forEach((h, i) => {
      if (i >= van && i < van + k) h.hp = 62;
    });
    brandState.n0 = k;
  }
  zetKraan(mx, mz, naastWeg(17) || naastWeg(-17) || naastWeg(11) || naastWeg(-11));
  kijkersBij(mx, mz, nx, nz);
  fireGrp.position.set(mx + nx * 1.6, brandState.y + 2.4, mz + nz * 1.6);
  fireGrp.visible = true;
}

/** hulpverlening: de klus neerzetten, met een paar mensen die staan te kijken */
function zetHulp() {
  const k = zetKlus(brandState.title, weg) || zetKlus((brandState.title = 'Wateroverlast'), weg);
  brandState.x = k.x;
  brandState.z = k.z;
  brandState.y = k.h;
  const q = weg.q,
    d = Math.hypot(q.x - k.x, q.z - k.z),
    nx = d > 1 ? (q.x - k.x) / d : -weg.tz,
    nz = d > 1 ? (q.z - k.z) / d : weg.tx;
  kijkersBij(k.x, k.z, nx, nz);
}

function kijkersBij(mx, mz, nx, nz) {
  // omstanders op veilige afstand, aan de kant van de weg en nooit in het water of in een gebouw
  const FIG = ['fa09', 'ma02', 'fa04', 'ma12'],
    ACT = ['foto', 'schouders', 'praat', 'bel'];
  for (let i = 0; i < 16 && kijkers.length < 4; i++) {
    const o = (i % 2 ? 1 : -1) * (4 + Math.floor(i / 2) * 1.6),
      v = 8 + (i % 3) * 1.4,
      x = mx + nx * v - nz * o,
      z = mz + nz * v + nx * o;
    if (goedePlek(x, z, { x: mx + nx * 1.5, z: mz + nz * 1.5 }, brandState.y))
      kijkers.push(mens(FIG[kijkers.length], x, z, Math.atan2(z - mz, mx - x), ACT[kijkers.length]));
  }
}
/* de omstanders bij de brand tekenen mee met de rest van de mensen */ haak('figuren', human => {
  if (brandState.active) for (const h of kijkers) human(h, h.x, h.y, h.z, h.h, (h.ph += 0.02), 0, 0);
});

function ruimBrand() {
  ruimKlus();
  ruimWater();
  haarden = [];
  kijkers = [];
  if (fireGrp) fireGrp.visible = false;
  if (fireLight) fireLight.intensity = 0;
  if (bak) bak.visible = false;
  if (richt) richt.visible = false;
  if (brandAuto) {
    if (pl.car !== brandAuto) cars.del(brandAuto);
    brandAuto = null;
  }
}

/** de volgende melding: eerst een plek zoeken (een paar beelden), daarna pas omroepen */
function dispatchFire() {
  ruimBrand();
  regel = DIENST[brandState.nr % DIENST.length];
  weg = null;
  klusGezet = 0;
  brandState.title = '';
  brandState.firePct = 100;
  brandState.schade = 0;
  brandState.waitT = 0;
  brandState.tijd = 0;
  brandState.aankomst = 0;
  brandState.aan = regel.n || 0;
  brandState.hint = '';
  brandState.klus = !!regel.klus;
  // twee keer hulpverlening per dienst, nooit twee keer hetzelfde
  const kan = (regel.kan || KLUSSEN.filter(t => !gehad.has(t))).filter(t => t !== vorige);
  zoek = { r0: 260 + brandState.nr * 80, n: 0, b: null, soort: kan[(Math.random() * kan.length) | 0] };
}

function meld({ q, len }) {
  const soort = (vorige = zoek.soort);
  zoek = null;
  weg = langs(q);
  pluim = null;
  brandState.title = soort;
  brandState.x = q.x;
  brandState.z = q.z;
  brandState.y = ground(q.x, q.z, 2.5).h;
  brandState.street = streetAt(q.x, q.z) || STAD.naam;
  brandState.nr++;
  if (brandState.klus) gehad.add(soort);
  brandState.dist = Math.round(Math.hypot(q.x - pl.x, q.z - pl.z));
  const hoek = Math.random() * 6.283;
  brandState.wind = regel.wind;
  wind = { x: Math.cos(hoek) * regel.wind, z: Math.sin(hoek) * regel.wind };
  duurT = len / 11 + 40 + (regel.n || 8) * 11;
  brandState.verwacht = len / 12 + 10;
  brandState.sirene = true;
  const w = soort === 'Wateroverlast' ? 'regen' : soort === 'Boom over de weg' ? 'bewolkt' : 'helder';
  if (w !== weer) setWeather((weer = w));
  try {
    goTo(q.x, q.z, 1);
  } catch {}
  speel('gong', 0.7) || sfx.alarm?.();
  ui.toast(
    tekst(regel.wind > 1 ? 'brand.meldingHard' : regel.wind ? 'brand.meldingWind' : 'brand.melding', {
      nr: brandState.nr,
      tot: DIENST.length,
      wat: tekst('soort.' + soort).toLowerCase(),
      straat: brandState.street,
    }),
    'brand'
  );
}

/** het cijfer van een inzet: hoe snel je er was en hoeveel schade er is */
const cijfer = gered =>
  gered
    ? clamp(
        10 - Math.max(0, (brandState.aankomst || brandState.tijd) - brandState.verwacht) / 8 - brandState.schade / 16,
        5.5,
        10
      )
    : 4;
const komma = c => getal(c, 1);

/** na een melding: in het lijstje zetten en verder, of na de laatste de uitslag */
function sluitMelding(gered) {
  const pay = gered ? Math.round((75 + (100 - brandState.schade) * 1.75) / 5) * 5 : 0,
    c = cijfer(gered);
  brandState.som += c;
  brandState.cijfer = komma(c);
  lijst.push({
    naam: `${tekst('soort.' + brandState.title)}, ${brandState.street}`,
    tijd: gered
      ? `${fmt(brandState.tijd)}  ${tekst('brand.cijfer', { c: komma(c) })}  ${geld(pay)}`
      : `${tekst('brand.nietOpTijd')}  ${tekst('brand.cijfer', { c: komma(c) })}`,
    ik: false,
  });
  if (gered) {
    brandState.gered++;
    brandState.extinguished++;
    brandState.verdiend += pay;
    addMoney(pay);
  }
  brandState.spraying = false;
  brandState.sirene = false;
  if (richt) richt.visible = false;
  if (fireLight) fireLight.intensity = 0;
  setWay(null);
  brandState.waitT = 7;
  return pay;
}

const RECORD = sleutel('brandweer-cijfer');
function uitslag() {
  brandState.klaar = true;
  ruimBrand();
  vergeetWijken();
  const g = brandState.gered,
    n = DIENST.length,
    gem = brandState.som / Math.max(1, lijst.length);
  let oud = 0;
  try {
    oud = +localStorage.getItem(RECORD) || 0;
    if (gem > oud + 0.05) localStorage.setItem(RECORD, gem.toFixed(2));
  } catch {}
  speel(g === n ? (gem > oud + 0.05 && oud ? 'record' : 'gewonnen') : 'klaar', 0.8);
  toonUitslag({
    kop: g === n ? tekst('brand.allesGoedAfgelopen') : tekst('brand.dienstVoorbij'),
    baan: tekst('brand.vanDeMeldingen', { g, n, c: komma(gem) }),
    rijen: lijst,
    meta: { alles: g === n },
    tekst: [
      tekst('brand.verdiend', { e: brandState.verdiend, l: Math.round(water.gebruikt / 10) * 10 }),
      oud ? tekst(gem > oud + 0.05 ? 'brand.nieuwBeste' : 'brand.jeBeste', { c: komma(oud) }) : '',
    ]
      .filter(Boolean)
      .join(' '),
    knoppen: [
      [tekst('brand.nogEenDienst'), nieuweDienst],
      [tekst('brand.stoppen'), () => G.switchMode?.('vrij')],
    ],
  });
}

export function nieuweDienst() {
  sluitUitslag();
  Object.assign(brandState, { nr: 0, gered: 0, extinguished: 0, verdiend: 0, som: 0, klaar: false });
  lijst = [];
  gehad.clear();
  water.tank = 100;
  water.gebruikt = 0;
  dispatchFire();
}

/** de wagen bij de dichtstbijzijnde weg zetten, met de speler erin (vast in de tuin of in het water) */
export function wagenTerug() {
  if (!brandState.active || !fireCar) return;
  const q = nearest(pl.x, pl.z, CARS, 400);
  if (!q) return;
  const a = q.e.p[q.k],
    b = q.e.p[q.k + 1],
    h = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
  Object.assign(fireCar, { x: q.x, z: q.z, y: ground(q.x, q.z, pl.y + 3).h, h, v: 0, vx: 0, vz: 0, state: 'park' });
  cars.move(fireCar);
  pl.x = q.x;
  pl.z = q.z;
  pl.y = fireCar.y;
  enterCar(fireCar);
  pl.h = h;
  pl.v = 0;
  pl.vx = pl.vz = 0;
}

export function wisselSirene() {
  if (!brandState.active) return;
  brandState.sirene = !brandState.sirene;
  ui.toast(brandState.sirene ? tekst('brand.sireneAan') : tekst('brand.sireneUit'), 'sirene');
}
/** de claxontoets in de brandweerwagen schakelt de sirene */ export const sireneToets = () =>
  brandState.active && pl.car === fireCar && pl.mode === 'car' ? (wisselSirene(), true) : false;
export const inWagen = () => brandState.active && pl.car === fireCar;

export function startBrandweer() {
  stopBrandweer();
  brandState.active = true;
  weer = 'helder';
  laadGeluiden();
  const q = startWeg();
  fireCar = makeCar({
    type: 'brand',
    id: 0.01 /* effen lak, geen metallic: anders spiegelt het rood roze */,
    col: [0.62, 0.012, 0.012],
    nood: 1,
    x: q.x,
    z: q.z,
    y: ground(q.x, q.z, 2.5).h,
    h: q.h,
    state: 'park',
    gestolen: true,
  });
  cars.add(fireCar);
  enterCar(fireCar);
  pl.fp = false;
  applyHandlingPreset('standaard');
  nieuweDienst();
}

export function stopBrandweer() {
  if (brandState.active) {
    sluitUitslag();
    setWay(null);
  }
  if (brandState.active && weer && weer !== 'helder') setWeather('helder', true);
  weer = '';
  brandState.active = false;
  zoek = null;
  ruimBrand();
  vergeetWijken();
  brandState.spraying = false;
  brandState.sirene = false;
  if (fireCar) {
    if (pl.car === fireCar) {
      fireCar.driven = false;
      pl.car = null;
      pl.mode = 'walk';
      pl.show = true;
    }
    cars.del(fireCar);
    fireCar = null;
  }
}

let smokeT = 0,
  spraySndT = 0,
  knetterT = 0;
const aanraak = () => document.body.classList.contains('touch');
export function updateBrandweer(dt, wantSpray = false) {
  if (!brandState.active || brandState.klaar) return;
  const opDak = pl.mode === 'car';
  stapWijken(dt, brandState.sirene && opDak && pl.car === fireCar ? fireCar : null, klusBlok());
  stapWater(dt, fireCar, brandState.spraying && !brandState.klus, opDak);
  if (brandState.sirene && opDak && pl.car === fireCar) G.sireneVol = 0.75;
  if (zoek) {
    const p = zoekStap();
    if (p) meld(p);
    return;
  }
  if (brandState.waitT > 0) {
    brandState.waitT -= dt;
    if (brandState.klus) stapKlus(dt, false, fireCar);
    if (brandState.waitT <= 0) {
      if (brandState.nr >= DIENST.length) uitslag();
      else dispatchFire();
    }
    rook(dt, []);
    return;
  }
  const d = Math.hypot(brandState.x - pl.x, brandState.z - pl.z);
  brandState.dist = Math.round(d);
  brandState.tijd += dt;
  const gezet = brandState.klus ? !!klusGezet : haarden.length > 0;
  if (!gezet && d < 170 && tegelOp(brandState.x, brandState.z)) {
    zetBrand();
    if (brandState.klus) klusGezet = brandState.nr;
  }
  if (haarden.length || klusGezet === brandState.nr) aangekomen(d);
  if (brandState.klus) return hulpStap(dt, wantSpray);
  const aan = haarden.filter(h => h.hp > 0),
    k = clamp(brandState.firePct / 100, 0.12, 1);
  brandState.aan = haarden.length ? aan.length : regel.n;
  if (fireLight)
    fireLight.intensity = haarden.length ? (34 + Math.sin(G.time * 17) * 9 + Math.sin(G.time * 41) * 5) * k : 0;
  rook(dt, aan);

  // de schade loopt op zolang het brandt, harder naarmate er meer brandt
  brandState.schade = Math.min(
    100,
    brandState.schade + ((dt * 100) / duurT) * (0.3 + 0.7 * Math.min(1.4, brandState.firePct / 100))
  );

  // de straal komt van het dak (of uit de slang) en valt in een boog op de haard die het dichtst in je kijkrichting ligt
  const kraan = water.bron === 'brandkraan',
    druk = kraan ? 1.25 : water.tank > 25 ? 1 : water.tank > 0 ? 0.6 : 0,
    bereik = druk < 1 ? BEREIK * 0.72 : BEREIK;
  const ox = pl.x + (opDak ? Math.cos(pl.h) * 0.6 : 0),
    oy = pl.y + (opDak ? 3.3 : 1.25),
    oz = pl.z - (opDak ? Math.sin(pl.h) * 0.6 : 0);
  const slang =
    pl.mode === 'car' ? pl.car === fireCar : !!fireCar && Math.hypot(fireCar.x - pl.x, fireCar.z - pl.z) < 40;
  let doel = null,
    bs = 1e9,
    dichtbij = 0,
    achter = 0;
  if (slang)
    for (const h of aan) {
      const afst = Math.hypot(h.x - ox, h.z - oz);
      if (afst > bereik) continue;
      dichtbij++;
      if ((h.nx || h.nz) && (ox - h.x) * h.nx + (oz - h.z) * h.nz < 0.3) {
        achter++;
        continue;
      }
      const a = Math.atan2(-(h.z - oz), h.x - ox) - pl.h,
        sc = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 9 + afst * 0.25 + (h.y - brandState.y) * 0.4;
      if (sc < bs) {
        bs = sc;
        doel = h;
      }
    }
  if (doel && (doel.zt === undefined || (doel.zt -= dt) <= 0)) {
    doel.zt = 0.4;
    doel.zicht = vrijZicht(ox, oz, doel.x + doel.nx * 0.4, doel.z + doel.nz * 0.4);
  }
  if (doel && !doel.zicht) {
    doel = null;
    achter++;
  }
  brandState.hint = !aan.length
    ? ''
    : !slang && d < 60
      ? tekst('brand.haalDeBrandweerwagen')
      : doel && !druk
        ? tekst('brand.deTankIs')
        : doel
          ? 'raak'
          : achter && dichtbij
            ? tekst('brand.erStaatEen')
            : d < 60
              ? tekst('brand.nogIetsDichterbij')
              : '';

  const canSpray = wantSpray && !!doel && druk > 0;
  brandState.spraying = canSpray;
  if (wantSpray && !canSpray && aan.length && d < 90 && (hintT -= dt) <= 0) {
    hintT = 3;
    speel('fout', 0.5);
    ui.toast(brandState.hint && brandState.hint !== 'raak' ? brandState.hint : tekst('brand.teVerWeg'), 'brandmis');
  }
  richt.visible = !!doel;
  if (doel) {
    richt.position.set(doel.x + doel.nx * 0.25, doel.y, doel.z + doel.nz * 0.25);
    richt.quaternion.copy(G.R.cam.quaternion);
    const s =
      clamp(Math.hypot(doel.x - G.eye.x, doel.y - G.eye.y, doel.z - G.eye.z) / 26, 0.8, 2.2) *
      (canSpray ? 1 + Math.sin(G.time * 14) * 0.08 : 1);
    richt.scale.setScalar(s);
    richtBalk.scale.x = Math.max(0.02, doel.hp / 100);
    richtBalk.position.x = -0.8 * (1 - doel.hp / 100);
  }
  if (canSpray) {
    const dd = Math.hypot(doel.x - ox, doel.z - oz),
      tv = 0.55 + dd * 0.014,
      vx = (doel.x - ox) / tv,
      vz = (doel.z - oz) / tv,
      vy = (doel.y - oy) / tv + 5.5 * tv;
    for (let i = 0; i < 7; i++) {
      const t0 = Math.random() * 0.03,
        w = () => (Math.random() - 0.5) * 0.55;
      puff(
        3,
        ox + vx * t0,
        oy + vy * t0,
        oz + vz * t0,
        vx + w(),
        vy + w(),
        vz + w(),
        0.1 + Math.random() * 0.1,
        tv * (0.92 + Math.random() * 0.1),
        [0.72, 0.84, 0.92],
        0.62
      );
    }
    for (let i = 0; i < 2; i++) {
      const a = Math.random() * 6.28;
      puff(
        3,
        doel.x,
        doel.y,
        doel.z,
        doel.nx * 2.5 + Math.cos(a) * 1.8,
        1.4 + Math.random() * 2,
        doel.nz * 2.5 + Math.sin(a) * 1.8,
        0.12,
        0.6,
        [0.75, 0.85, 0.92],
        0.5
      );
    }
    if (Math.random() < 0.5)
      puff(0, doel.x, doel.y + 0.3, doel.z, doel.nx * 1.4, 2.4, doel.nz * 1.4, 0.6, 1.5, [0.85, 0.87, 0.9], 0.42);
    if ((spraySndT -= dt) <= 0) {
      spraySndT = 0.3;
      sfx.geiser?.(0.55);
    }
    const l = dt * (opDak ? 8 : 5);
    water.tank = Math.max(0, water.tank - l);
    water.gebruikt += l * 18;
    if (!water.tank && !kraan) {
      speel('fout', 0.6);
      ui.toast(tekst('brand.deTankIsLeeg'), 'brandmis');
    }
    doel.hp = Math.max(0, doel.hp - dt * 38 * druk);
    doel.nat = 9;
    doel.warm = 0;
    /* opspattend water koelt ook wat er vlak naast zit */ for (const h of haarden)
      if (h !== doel && Math.hypot(h.x - doel.x, h.y - doel.y, h.z - doel.z) < 2.4) {
        h.nat = Math.max(h.nat, 4);
        h.hp = Math.max(0, h.hp - dt * 9 * druk);
        h.warm = 0;
      }
    if (doel.hp <= 0) {
      speel('goed', 0.7) || sfx.ok?.();
      for (let i = 0; i < 8; i++)
        puff(
          0,
          doel.x,
          doel.y,
          doel.z,
          doel.nx + Math.random() - 0.5,
          1.5 + Math.random() * 2,
          doel.nz + Math.random() - 0.5,
          0.7,
          1.8,
          [0.86, 0.88, 0.9],
          0.5
        );
    }
  }
  verspreid(dt, canSpray ? doel : null);
  if (haarden.length) brandState.firePct = Math.min(100, haarden.reduce((a, h) => a + h.hp, 0) / brandState.n0);
  if (haarden.length && brandState.firePct <= 0) {
    const pay = sluitMelding(true);
    speel('gewonnen', 0.6) || sfx.win?.();
    kijkers.forEach((h, i) => {
      h.act = i & 1 ? 'juich' : 'klap';
      if (h.mn) h.mn.anr = undefined;
    });
    if (kijkers[0]) say(kijkers[0], tekst.lijst('brand.dank')[brandState.nr % 3], 4);
    ui.toast(tekst('brand.deBrandIs', { c: brandState.cijfer, s: Math.round(brandState.schade), e: pay }), 'firewin');
  } else if (brandState.schade >= 100) {
    sluitMelding(false);
    speel('verloren', 0.7);
    ui.toast(tekst('brand.teLaatAlles'), 'brandweg');
    for (const h of haarden) h.hp = 0;
    brandState.firePct = 0;
    brandState.aan = 0;
  }
}

/**
 * Het vuur gedraagt zich per plek: wat brandt groeit aan, warmt de buren op (met de wind mee veel sneller) en steekt ze aan.
 * Wat nat is, vat een tijdje niet opnieuw vlam. Het idee (brandstof, warmte naar de buren, wind als vermenigvuldiger) staat in veel bosbrandmodellen.
 */
function verspreid(dt, doel) {
  const w = brandState.wind;
  for (const h of haarden) {
    if (h.nat > 0) h.nat -= dt;
    if (h.hp > 0) {
      if (h !== doel && !(h.nat > 6)) h.hp = Math.min(100, h.hp + dt * (2 + w * 1.6) * (h.nat > 0 ? 0.4 : 1));
      continue;
    }
    if (h.nat > 0) continue;
    let q = 0;
    for (const b of haarden) {
      if (b === h || b.hp < 45) continue;
      const dx = h.x - b.x,
        dz = h.z - b.z,
        a = Math.hypot(dx, h.y - b.y, dz);
      if (a > 4.6) continue;
      q +=
        ((b.hp - 45) / 55) *
        (1.4 - a / 4.6) *
        Math.max(0.25, 1 + (w ? ((dx * wind.x + dz * wind.z) / (Math.hypot(dx, dz) || 1)) * 0.9 : 0));
    }
    h.warm = Math.max(0, h.warm + dt * (q ? q * (0.055 + w * 0.045) : -0.05));
    if (h.warm >= 1) {
      h.warm = 0;
      h.hp = 30;
      speel('suis', 0.6);
      if (G.time > (verspreid.t || 0)) {
        verspreid.t = G.time + 9;
        ui.toast(w ? tekst('brand.deWindJaagt') : tekst('brand.hetVuurSlaat'), 'brandwind');
      }
    }
  }
}

/** ter plaatse: de rijtijd telt, de sirene gaat uit en je hoort wat je moet doen */
function aangekomen(d) {
  if (d >= 45 || uitT === brandState.nr) return;
  uitT = brandState.nr;
  brandState.aankomst = brandState.tijd;
  setWay(null);
  brandState.sirene = false;
  if (kijkers[0]) say(kijkers[0], AANGEKOMEN[brandState.title], 3.5);
  const klus = brandState.title,
    taak = !brandState.klus
      ? 'blus'
      : klus === 'Kat in de boom'
        ? 'kat'
        : klus === 'Boom over de weg'
          ? 'boom'
          : 'pomp',
    wat = tekst(`taak.${taak}${aanraak() ? 'Knop' : 'Toets'}`, { toets: knopOf('F') });
  ui.toast(tekst('brand.terPlaatseIn', { tijd: fmt(brandState.tijd), wat }), 'brandhier');
}

function hulpStap(dt, knop) {
  if (klusGezet !== brandState.nr) return;
  const r = stapKlus(dt, knop, fireCar);
  brandState.spraying = r.bezig;
  brandState.hint = r.hint;
  brandState.firePct = 100 * (1 - r.p);
  richt.visible = false;
  brandState.schade = Math.min(100, brandState.schade + (dt * 45) / duurT);
  if (knop && r.hint !== 'raak' && r.hint && (hintT -= dt) <= 0) {
    hintT = 3;
    speel('fout', 0.5);
    ui.toast(r.hint, 'brandmis');
  }
  if (r.gedaan) {
    const pay = sluitMelding(true);
    speel('goed', 0.8);
    kijkers.forEach((h, i) => {
      h.act = i & 1 ? 'juich' : 'klap';
      if (h.mn) h.mn.anr = undefined;
    });
    if (kijkers[0]) say(kijkers[0], BEDANKT[brandState.title], 4);
    const klaar = {
      'Kat in de boom': tekst('brand.deKatIs'),
      'Boom over de weg': tekst('brand.deWegIs'),
      Wateroverlast: tekst('brand.deStraatIs'),
    }[brandState.title];
    ui.toast(tekst('brand.cijferErbij', { klaar, c: brandState.cijfer, e: pay }), 'firewin');
  } else if (brandState.schade >= 100) {
    const t = brandState.title;
    sluitMelding(false);
    speel('verloren', 0.7);
    ruimKlus();
    brandState.firePct = 0;
    ui.toast(t === 'Kat in de boom' ? tekst('brand.deKatIsZelf') : tekst('brand.hetDuurdeTe'), 'brandweg');
  }
}

/** vlammen likken omhoog, daarboven trekt de rook met de wind mee */
function rook(dt, aan) {
  if ((smokeT -= dt) > 0 || !haarden.length || Math.hypot(brandState.x - pl.x, brandState.z - pl.z) > 260) return;
  const k = brandState.firePct / 100,
    nabij = Math.hypot(brandState.x - pl.x, brandState.z - pl.z) < 90;
  smokeT = nabij ? 0.045 : 0.11;
  const wx = wind.x * 1.3,
    wz = wind.z * 1.3,
    R = () => Math.random() - 0.5;
  for (const h of aan) {
    const q = 0.3 + h.hp / 130;
    for (let i = 0; i < 2; i++)
      puff(
        5,
        h.x + R() * 1.3 * q - h.nz * R(),
        h.y - 0.2 + R() * 0.4,
        h.z + R() * 1.3 * q + h.nx * R(),
        h.nx * 0.4 + R() * 0.4 + wx,
        0.9 + Math.random() * 1.3 * q,
        h.nz * 0.4 + R() * 0.4 + wz,
        (0.36 + Math.random() * 0.34) * q,
        0.5 + Math.random() * 0.4,
        [1, 1, 1],
        0.95
      );
    if (Math.random() < 0.25)
      puff(
        2,
        h.x,
        h.y + 0.4,
        h.z,
        h.nx * 1.5 + R() * 2.4 + wx,
        3 + Math.random() * 3,
        h.nz * 1.5 + R() * 2.4 + wz,
        0.035,
        0.7,
        [9, 3.6, 0.7],
        1
      );
  }
  const h = aan[(Math.random() * aan.length) | 0],
    rest = !h && haarden[(Math.random() * haarden.length) | 0];
  if (h)
    puff(
      0,
      h.x + R(),
      h.y + 1.4,
      h.z + R(),
      0.4 + h.nx * 0.4 + wx * 2,
      3.6 + Math.random() * 1.6,
      h.nz * 0.4 + wz * 2,
      0.7 + h.hp / 120,
      2.8,
      [0.07, 0.07, 0.075],
      0.55
    );
  else if (rest && Math.random() < 0.3)
    puff(0, rest.x + R(), rest.y + 0.3, rest.z + R(), wx, 1.6, wz, 0.5, 2.2, [0.5, 0.5, 0.52], 0.28);
  if (pluim && aan.length && Math.random() < 0.5)
    puff(
      0,
      pluim.x + R() * 2,
      pluim.y,
      pluim.z + R() * 2,
      0.5 + wx * 2,
      3 + Math.random() * 1.5,
      wz * 2,
      1.1 + k,
      4,
      [0.09, 0.09, 0.095],
      0.6
    );
  if (h && nabij && (knetterT -= smokeT) <= 0) {
    knetterT = 0.25 + Math.random() * 0.5;
    sfx.knetter?.();
  }
}

export function brandweerMarkers() {
  if (!brandState.active || brandState.waitT > 0 || brandState.klaar || !brandState.title) return [];
  return [
    {
      x: brandState.x,
      z: brandState.z,
      r: 9.5,
      c: brandState.klus ? '#d99a06' : '#ff5500',
      s: '#fff',
      tx: brandState.klus ? '!' : 'B',
    },
    ...(water.kraan ? [{ x: water.kraan.x, z: water.kraan.z, r: 7, c: '#2269b8', s: '#fff', tx: 'W' }] : []),
  ];
}

export function buildBrandweer(sc) {
  scene = sc;
  maakDingen();
  buildWater(sc);
  buildKlus(sc);
}
