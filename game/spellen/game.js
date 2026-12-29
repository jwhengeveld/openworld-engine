// Wat er te doen is: plekken ontdekken, pakketten bezorgen, een fietsrit op tijd en de kunstroute. Voortgang blijft in deze browser.
import { haak } from '../engine/kern/haken.js';
import { KLUS, klusBegin, klusStap, klusHud, klusEind } from './klus.js';
import { S as sv, save, addMoney, bewaarTik, fmt } from '../engine/kern/voortgang.js';
import { STAD } from '../engine/kern/stad.js';
import * as T from 'three';
import { G, U, rand, ground, clamp, elk, perDing } from '../engine/kern/core.js';
import { pl, place } from '../engine/speler/player.js';
import { kleed, figuren, figInfo } from '../engine/leven/mensen.js';
import { nearest, navigate, CARS, BIKES, FEET, startWeg } from '../engine/wereld/net.js';
import { ui } from '../engine/kern/melding.js';
import { sfx } from '../engine/geluid/audio.js';
import { outfit } from '../engine/leven/actors.js';
import { inside } from '../engine/wereld/shops.js';

// [id, naam, x (oost), z (zuid), straal, tekst]. Bouwjaar en hoogte komen uit de BAG en de 3D Basisvoorziening.
export const PLACES = STAD.plekken || [];
/** dichtstbijzijnde uit een lijst */ const dichtst = L =>
  L.length
    ? L.reduce((a, b) => (Math.hypot(b.x - pl.x, b.z - pl.z) < Math.hypot(a.x - pl.x, a.z - pl.z) ? b : a))
    : null;
export const game = {
  job: null,
  way: null,
  route: null,
  art: [],
  depots: [],
  races: [],
  get depot() {
    return dichtst(this.depots);
  },
  race: null,
};
const beams = [],
  MAXB = 5;
export function buildGame(sc, W) {
  const g = new T.CylinderGeometry(1, 1, 1, 40, 1, true).translate(0, 0.5, 0),
    bm = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: { c: perDing('kl', new T.Color()), t: U.uTime, a: perDing('st', 1) },
      vertexShader:
        'varying float h;varying vec2 u;void main(){h=position.y;u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying float h;varying vec2 u;uniform vec3 c;uniform float t,a;void main(){float s=.55+.45*sin(u.x*62.8+t*1.2);float k=pow(1.-h,3.)*(.55+.35*s)+smoothstep(.02,.0,h)*1.4;gl_FragColor=vec4(c*k*a*1.6,1.);}',
    });
  for (let i = 0; i < MAXB; i++) {
    const m = new T.Mesh(g, bm);
    m.userData = { kl: new T.Color(1, 0.28, 0.06), st: 1 };
    m.visible = false;
    m.frustumCulled = false;
    m.renderOrder = 5;
    sc.add(m);
    beams.push(m);
  }
  for (const [n, x, z] of STAD.depots || []) {
    const d = nearest(x, z, k => k <= 6 || k === 9, 90) || { x, z };
    game.depots.push({ n, x: d.x, z: d.z });
  }
  if (!game.depots.length) {
    const d = startWeg();
    game.depots.push({ n: 'Centrum', x: d.x, z: d.z });
  }
  elk('kunst', (x, y, z) => {
    if (rand(x, z) > 15) game.art.push({ x, z });
  });
  game.addr = W.addr.map(a => ({ s: a[0], n: a[1], x: a[2], z: -a[3] })).filter(a => rand(a.x, a.z) > 40);
  for (const [id, naam, wp, langs = 'door de stad'] of STAD.fietsrondes || []) {
    const P = [];
    for (let i = 0; i < wp.length - 1; i++) {
      const r = navigate(...wp[i], ...wp[i + 1], k => k >= 2);
      if (r) for (const q of r) P.push(q);
    }
    if (P.length < 8) continue;
    const C = [];
    let L = 0;
    for (let i = 1; i < P.length; i++) {
      L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      if (L > 85) {
        C.push({ x: P[i][0], z: P[i][1] });
        L = 0;
      }
    }
    game.races.push({
      id,
      naam,
      langs,
      C,
      len: P.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - P[i - 1][0], q[1] - P[i - 1][1]) : 0), 0),
      start: { x: P[0][0], z: P[0][1] },
      x: P[0][0],
      z: P[0][1],
    });
  }
}
// ---- iets kopen
/** wie je zelf bent: man of vrouw, met een paar outfits elk; de keuze blijft bewaard */ const WIE = {
  man: ['ma06', 'ma12', 'ma02', 'ma17', 'ma13'],
  vrouw: ['fa09', 'fa14', 'fa04', 'fa06', 'fb02'],
};
const isVrouw = () => !!figInfo(pl.fig)?.h.vrouw,
  wieBen = () => {
    G.set.fig = pl.fig;
    try {
      localStorage.setItem('opencity-set', JSON.stringify(G.set));
    } catch {}
    G.wieUit?.(isVrouw());
  };
/** dienstkleding zolang je dienst duurt: je eigen figuur en kleren komen daarna terug, en alleen die worden bewaard */
const BLAUW = { t1: [0.008, 0.022, 0.068, 0.96], t2: [0.007, 0.016, 0.045, 0.96] },
  DIENST = {
    politie: { man: 'mboa', vrouw: 'fboa', ...BLAUW, pet: true },
    brandweer: { man: 'mbrand', vrouw: 'mbrand' },
    ambulance: { man: 'ma06', vrouw: 'fa15', t1: [0.62, 0.56, 0.03, 0.93], t2: [0.012, 0.03, 0.085, 0.95] },
  };
let eigen = null,
  dienst = null;
export function dienstKleding(id) {
  const D = DIENST[id] || null;
  if (!D && !dienst) return;
  if (!eigen) eigen = { fig: pl.fig, t1: pl.t1, t2: pl.t2 };
  dienst = D;
  if (!D) {
    kleed(pl, eigen.fig, eigen.t1, eigen.t2);
    eigen = null;
    pl.politie = false;
    return;
  }
  const f = figInfo(eigen.fig)?.h.vrouw ? D.vrouw : D.man;
  if (figInfo(f)) kleed(pl, f, D.t1, D.t2);
  pl.politie = !!D.pet;
}
export function speelAls(w, volgende) {
  if (dienst) {
    const v = !!figInfo(eigen.fig)?.h.vrouw,
      nu = w || (v ? 'man' : 'vrouw');
    if ((nu === 'vrouw') === v) return;
    const D = dienst;
    eigen = { fig: WIE[nu].find(n => figInfo(n)) || eigen.fig };
    kleed(pl, D[nu], D.t1, D.t2);
    G.set.fig = eigen.fig;
    try {
      localStorage.setItem('opencity-set', JSON.stringify(G.set));
    } catch {}
    G.wieUit?.(nu === 'vrouw');
    return;
  }
  const v = isVrouw(),
    nu = w || (v ? 'man' : 'vrouw'),
    L = WIE[nu].filter(n => figInfo(n));
  if (!L.length) return;
  if (volgende || (nu === 'vrouw') !== v) {
    kleed(pl, L[volgende ? (L.indexOf(pl.fig) + 1) % L.length : 0]);
    wieBen();
  }
}
export const zetWie = () => {
  if (G.set.fig && figInfo(G.set.fig)) kleed(pl, G.set.fig);
  G.wieUit?.(isVrouw());
};
G.speelAls = speelAls;
const EET = { eten: ['iets te eten', 7], cafe: ['een koffie', 3], bakker: ['een broodje', 4], super: ['een snack', 2] };
const buy = (G.koop = {
  label: S =>
    EET[S.kind]
      ? `Koop ${EET[S.kind][0]} (€ ${EET[S.kind][1]}): sneller rennen`
      : S.kind === 'kleding' || S.kind === 'sport'
        ? 'Nieuwe outfit (€ 10)'
        : S.kind === 'kapper'
          ? 'Nieuw kapsel (€ 8)'
          : 'Vraag naar een tip',
  go(S) {
    const e = EET[S.kind],
      c = e ? e[1] : S.kind === 'kleding' || S.kind === 'sport' ? 10 : S.kind === 'kapper' ? 8 : 0;
    if (sv.euro < c) {
      sfx.bad();
      ui.toast('Niet genoeg geld. Bezorg eerst wat pakketten of ontdek plekken');
      return;
    }
    if (c) {
      addMoney(-c);
    }
    sfx.ok();
    if (e) {
      pl.boost = 90;
      ui.toast('Lekker! Anderhalve minuut extra snel rennen');
    } else if (S.kind === 'kapper') {
      {
        const F = figuren().filter(n => /^(ma|fa|fb|mb0[24])/.test(n) && n !== pl.fig);
        kleed(pl, F[(Math.random() * F.length) | 0]);
        wieBen();
      }
      ui.toast('Zo. Je eigen moeder herkent je niet meer');
    } else if (c) {
      const o = outfit();
      kleed(pl, pl.fig, [...o.c1, 0.93], [...o.c2, 0.92]);
      ui.toast('Staat goed!');
    } else {
      const p = PLACES.filter(p => !sv.found.includes(p[0])).sort(
        (a, b) => Math.hypot(a[2] - pl.x, a[3] - pl.z) - Math.hypot(b[2] - pl.x, b[3] - pl.z)
      )[0];
      if (p && !game.job) {
        goTo(p[2], p[3], 1);
        ui.toast(`Tip van ${S.name}: ga eens kijken bij ${p[1]}. De route staat op je kaart`);
      } else ui.toast('Fijne dag nog!');
    }
  },
});
// ---- bezorgen
export function startJob() {
  const n = 3,
    A = game.addr,
    L = [],
    D = game.depot;
  let x = D.x,
    z = D.z,
    len = 0;
  for (let i = 0; i < n; i++) {
    let b = null;
    for (let t = 0; t < 60 && !b; t++) {
      const a = A[(Math.random() * A.length) | 0],
        d = Math.hypot(a.x - x, a.z - z);
      if (d > 180 && d < 700 && !L.includes(a)) b = a;
    }
    b ||= A[(Math.random() * A.length) | 0];
    const r = navigate(x, z, b.x, b.z, CARS);
    len += r ? r.len : Math.hypot(b.x - x, b.z - z) * 1.5;
    L.push(b);
    x = b.x;
    z = b.z;
  }
  game.job = {
    k: 'pak',
    van: D,
    L,
    i: 0,
    t: Math.round(len / 7.2 + 50),
    max: Math.round(len / 7.2 + 50),
    len,
    pay: Math.round(12 + len / 40),
    dmg: 0,
  };
  sfx.ok();
  goTo(L[0].x, L[0].z);
  hud();
  ui.toast('Drie pakketten in de bus. Neem een auto of fiets!');
}
export function startRace() {
  const r = dichtst(game.races);
  if (!r) return;
  game.job = { k: 'fiets', r, i: 0, t: 0, L: r.C, go: false };
  setWay(null);
  hud();
  ui.toast('De klok loopt vanaf het eerste punt. Pak een fiets!');
  sfx.ok();
}
export function stopJob(msg) {
  const o = game.job;
  game.job = null;
  setWay(null);
  ui.job(null);
  if (o?.k === 'klus') klusEind(o);
  if (msg) ui.toast(msg);
}
export function startKlus(id) {
  game.job = klusBegin(id);
  sfx.ok();
  hud();
}
function hud() {
  const j = game.job;
  if (!j) {
    ui.job(null);
    return;
  }
  if (j.k === 'klus') {
    ui.job(klusHud(j));
    return;
  }
  const cur = j.L[j.i];
  if (j.k === 'pak')
    ui.job({
      t: `Pakket ${j.i + 1} van ${j.L.length}`,
      d: `${cur.s} ${cur.n}`,
      time: j.t,
      low: j.t < 20,
      dist: Math.hypot(cur.x - pl.x, cur.z - pl.z),
    });
  else
    ui.job({
      t: `${j.r.naam}, punt ${j.i + 1} van ${j.L.length}`,
      d: sv[j.r.id] ? `Jouw beste tijd: ${fmt(sv[j.r.id])}` : 'Zet een eerste tijd neer',
      time: j.t,
      up: true,
      dist: Math.hypot(cur.x - pl.x, cur.z - pl.z),
    });
}

haak('botsing', v => {
  const j = game.job;
  if (j?.k === 'pak' && v > 6) {
    j.dmg += v / 60;
  } else if (j?.k === 'klus') j.w?.q.bots?.(j.w, v);
});
// ---- navigatie
export function setWay(p) {
  game.way = p;
  game.route = null;
  rt = 0;
  ui.dest(p);
}
export function goTo(x, z, n) {
  setWay({ x, z, n });
}
let rt = 0;
G.routeNu = () => game.route;
function nav(dt) {
  const w = game.way;
  if (!w) return;
  rt -= dt;
  if (Math.hypot(w.x - pl.x, w.z - pl.z) < (game.job ? 0 : 14)) {
    if (w.n && w.n !== 1) ui.toast('Bestemming bereikt');
    setWay(null);
    return;
  }
  if (rt < 0) {
    rt = 1.4;
    const walk = pl.mode === 'walk' || pl.mode === 'tram';
    game.route =
      navigate(pl.x, pl.z, w.x, w.z, pl.mode === 'car' ? CARS : pl.mode === 'bike' ? k => k >= 2 : k => k >= 3) ||
      navigate(pl.x, pl.z, w.x, w.z, () => true);
  }
}
let tk = 0;
export function updateGame(dt) {
  if (pl.mode === 'drone' || inside.on) {
    game.near = null;
    beams.forEach(b => (b.visible = false));
    return;
  }
  nav(dt);
  const T_ = [],
    j = game.job,
    dist = o => Math.hypot(o.x - pl.x, o.z - pl.z);
  for (const p of PLACES)
    if (!sv.found.includes(p[0]) && Math.hypot(p[2] - pl.x, p[3] - pl.z) < p[4]) {
      sv.found.push(p[0]);
      addMoney(10);
      sfx.win();
      ui.card(p, sv.found.length);
      if (sv.found.length === PLACES.length)
        setTimeout(() => ui.toast(`Alle plekken gevonden. Je kent ${STAD.naam} nu beter dan menig inwoner!`), 6500);
    }
  game.art.forEach((a, i) => {
    if (!sv.art.includes(i) && (!G.gameMode || G.gameMode === 'vrij') && dist(a) < 7) {
      sv.art.push(i);
      addMoney(5);
      sfx.ok();
      ui.toast(`Kunstwerk ${sv.art.length} van ${game.art.length} gevonden`);
    }
  });
  if (j?.k === 'klus') {
    klusStap(j, dt, T_);
    if (game.job && (tk -= dt) < 0) {
      tk = 0.2;
      hud();
    }
  } else if (j) {
    if (j.k === 'pak') {
      j.t -= dt;
      const c = j.L[j.i],
        r = pl.mode === 'car' ? 7 : 4.5;
      T_.push([c.x, c.z, r * 0.55, 1]);
      if (dist(c) < r && Math.abs(pl.v) < 3.5) {
        j.i++;
        sfx.ok();
        if (j.i >= j.L.length) {
          const e = Math.max(5, Math.round(j.pay * (1 - Math.min(0.5, j.dmg)) + j.t * 0.15));
          addMoney(e);
          sv.jobs++;
          sfx.win();
          stopJob(
            `Ronde klaar: € ${e} verdiend${j.dmg > 0.15 ? ', minus deukjes' : ''}. Bij ${j.van.n} ligt de volgende lading.`
          );
        } else {
          goTo(j.L[j.i].x, j.L[j.i].z);
          ui.toast(`Afgeleverd bij ${c.s} ${c.n}`);
        }
      } else if (j.t <= 0) {
        sfx.bad();
        stopJob(`Te laat: de pakketten gaan terug naar ${j.van.n}.`);
      }
    } else {
      if (j.go) j.t += dt;
      const c = j.L[j.i];
      T_.push([c.x, c.z, 2.6, 1]);
      if (j.L[j.i + 1]) T_.push([j.L[j.i + 1].x, j.L[j.i + 1].z, 1.6, 0.35]);
      game.way = { x: c.x, z: c.z };
      if (dist(c) < 6) {
        if (pl.mode === 'car') ui.toast('Dit is een fietsrit: stap uit en pak een fiets');
        else {
          j.go = true;
          j.i++;
          sfx.tick();
          if (j.i >= j.L.length) {
            const id = j.r.id,
              b = !sv[id] || j.t < sv[id];
            if (b) sv[id] = Math.round(j.t * 10) / 10;
            addMoney(b ? 30 : 12);
            sfx.win();
            stopJob(`${j.r.naam} in ${fmt(j.t)}${b ? ', een nieuw record!' : ''}`);
          }
        }
      }
    }
    tk -= dt;
    if (tk < 0) {
      tk = 0.2;
      hud();
    }
  }
  const D = game.depot,
    F = dichtst(game.races),
    vrij = !G.gameMode || G.gameMode === 'vrij';
  /* een ander spel heeft zijn eigen opdracht: daar geen bezorgronde, fietsrit of klus aanbieden */ if (!j && game.way)
    T_.push([game.way.x, game.way.z, 2.2, 0.8]);
  if (!j && vrij) {
    T_.push([D.x, D.z, 2.4, 0.8]);
    if (F) T_.push([F.x, F.z, 1.6, 0.6, 1]);
    for (const k of [...KLUS].sort((a, b) => dist(a) - dist(b)).slice(0, 2)) T_.push([k.x, k.z, 1.7, 0.7, 2]);
  }
  game.near = null;
  if (!j && vrij) {
    if (dist(D) < 6) game.near = { t: 'pak', txt: 'Pakketten ophalen: bezorgronde starten' };
    else if (F && dist(F) < 4.5)
      game.near = {
        t: 'fiets',
        txt: `Fietsrit starten: ${F.naam} (${(F.len / 1000).toFixed(1).replace('.', ',')} km)`,
      };
    else {
      const k = KLUS.find(k => dist(k) < 3.4);
      if (k) game.near = { t: 'klus', txt: k.knop, go: () => startKlus(k.id) };
    }
  } else if (j?.near) game.near = { t: 'klus', txt: j.near[0], go: j.near[1] };
  beams.forEach((b, i) => {
    const t = T_[i];
    b.visible = !!t;
    if (!t) return;
    const d = Math.hypot(t[0] - pl.x, t[1] - pl.z);
    b.position.set(t[0], ground(t[0], t[1]).h - 0.1, t[1]);
    b.scale.set(t[2], 3 + d * 0.16, t[2]);
    b.userData.st = t[3] * clamp(d / 6, 0.35, 1) * (0.35 + 0.65 * (1 - G.night) + G.night * 0.1);
    b.userData.kl.setRGB(...(t[4] === 2 ? [0.1, 0.9, 0.3] : t[4] ? [0.15, 0.55, 1] : [1, 0.28, 0.05]));
  });
  bewaarTik(dt);
}
export function doNear() {
  if (!game.near) return false;
  if (game.near.go) {
    game.near.go();
    return true;
  }
  game.near.t === 'pak' ? startJob() : startRace();
  return true;
}
