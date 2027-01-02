// Buiten spelen: tikkertje, verstoppertje en vlaggenroof met de kinderen uit de buurt, op een plek die het spel zelf uit de kaart
// haalt. Hier staan de keuzes voor het startscherm, het veld, de kringen en vlaggen, en wat alle spelletjes delen.
import * as T from 'three';
import { haak } from '../../engine/kern/haken.js';
import { G, ground, clamp } from '../../engine/kern/core.js';
import { sleutel } from '../../engine/kern/stad.js';
import { setWeather } from '../../engine/beeld/sky.js';
import { zetLive } from '../../engine/kern/live.js';
import { input } from '../../engine/kern/input.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { pl, place, leave } from '../../engine/speler/player.js';
import { say } from '../../engine/leven/actors.js';
import { remVoor } from '../../engine/leven/bijsturen.js';
import { kleed, gebaar } from '../../engine/leven/mensen.js';
import { stroomKlaar } from '../../engine/wereld/world.js';
import { vakKlaar } from '../../engine/wereld/vakken.js';
import { toonUitslag, sluitUitslag } from '../uitslag.js';
import { sluitStart, beginBij } from '../start/start.js';
import { plekVan } from '../start/keuzes.js';
import { LAAG } from '../deel.js';
import { zoekPlekken, Veld, STRAAL } from './veld.js';
import { maakKinderen, stapKind, roep } from './kind.js';
import { tikkertje, SOORTEN } from './tikkertje.js';
import { verstoppertje } from './verstoppertje.js';
import { vlaggenroof } from './vlaggenroof.js';
import { t as taalT } from './taal/index.js';

const SPELEN = () => ({
  ...SOORTEN(),
  verstop: taalT('spel.verstoppertje'),
  vlag: taalT('spel.vlaggenroof'),
  middag: taalT('spel.speelmiddag'),
});
const UITLEG = {
  get tik() {
    return taalT('spel.wieGetiktIs');
  },
  get bevries() {
    return taalT('spel.wieGetiktIsStaat');
  },
  get ketting() {
    return taalT('spel.wieGetiktIsHoort');
  },
  get verstop() {
    return taalT('spel.tellenZoekenEn');
  },
  get vlag() {
    return taalT('spel.tweePloegenHaal');
  },
  get middag() {
    return taalT('spel.tikkertjeVerstoppertjeEn');
  },
};
const ROLLEN = {
  get tik() {
    return [taalT('spel.ikRen'), taalT('spel.ikBenHem')];
  },
  get bevries() {
    return [taalT('spel.ikRen'), taalT('spel.ikBenHem')];
  },
  get ketting() {
    return [taalT('spel.ikRen'), taalT('spel.ikBeginDe')];
  },
  get verstop() {
    return [taalT('spel.ikZoek'), taalT('spel.ikVerstopMe')];
  },
};
const keus = { spel: 'tik', rol: 0, plek: 0 };
let scene,
  plekken = null,
  plekkenBij = '',
  donkerDiv = null,
  aan = false,
  ronde = null,
  gen = 0;

// ---- wat er op het veld staat (een keer gemaakt, daarna alleen verplaatst)
let ringen = [],
  pylonen = [],
  vlaggen = [],
  struiken = [],
  paal = null,
  kegelM = null,
  mat = {},
  nRing = 0;
function bouw(sc) {
  scene = sc;
  const m = (c, o = 1) =>
    new T.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, depthWrite: o >= 1, side: T.DoubleSide });
  mat = { rood: m(0xd8261c, 0.9), blauw: m(0x2f78e0, 0.9), wit: m(0xf2f2ee, 0.75), geel: m(0xf4b91d, 0.95) };
  const rg = new T.RingGeometry(0.78, 1, 32).rotateX(-Math.PI / 2);
  const mesh = (g, mt, L) => {
    const q = new T.Mesh(g, mt);
    q.visible = false;
    q.frustumCulled = false;
    scene.add(q);
    L?.push(q);
    return q;
  };
  for (let i = 0; i < 18; i++) mesh(rg, mat.wit, ringen);
  const kg = new T.ConeGeometry(0.13, 0.34, 10).translate(0, 0.17, 0),
    oranje = new T.MeshLambertMaterial({ color: 0xe8641c });
  for (let i = 0; i < 24; i++) mesh(kg, oranje, pylonen);
  const staak = new T.CylinderGeometry(0.03, 0.03, 1.9, 8).translate(0, 0.95, 0),
    doek = new T.PlaneGeometry(0.5, 0.32).translate(0.27, 1.72, 0),
    hout = new T.MeshLambertMaterial({ color: 0x8a6a42 });
  const vlagDoek = c => new T.MeshBasicMaterial({ color: c, side: T.DoubleSide }); // ook in de schaduw meteen herkenbaar
  for (const c of [0x1f62c8, 0xc8221a]) {
    const g = new T.Group();
    g.add(new T.Mesh(staak, hout), new T.Mesh(doek, vlagDoek(c)));
    g.visible = false;
    scene.add(g);
    vlaggen.push(g);
  }
  paal = new T.Group();
  paal.add(new T.Mesh(staak, hout), new T.Mesh(doek, vlagDoek(0xf4b91d)));
  paal.visible = false;
  scene.add(paal);
  const blad = new T.IcosahedronGeometry(0.55, 1),
    groen = [0x3d6a2a, 0x4c7a30, 0x35602a].map(c => new T.MeshLambertMaterial({ color: c, flatShading: true }));
  for (let i = 0; i < 12; i++) {
    const g = new T.Group();
    [
      [0, 0.55, 0, 1.2],
      [0.4, 0.42, 0.2, 0.9],
      [-0.38, 0.4, 0.15, 0.95],
      [0.05, 0.38, -0.4, 0.85],
      [0, 0.95, 0.05, 0.8],
    ].forEach(([x, y, z, s], j) => {
      const b = new T.Mesh(blad, groen[(i + j) % 3]);
      b.position.set(x, y, z);
      b.scale.setScalar(s);
      b.rotation.set(j, i + j * 2, 0);
      b.castShadow = true;
      g.add(b);
    });
    g.visible = false;
    scene.add(g);
    struiken.push(g);
  }
  const N = 20,
    vorm = new T.BufferGeometry();
  vorm.setAttribute('position', new T.BufferAttribute(new Float32Array((N + 2) * 3), 3));
  const ix = [];
  for (let i = 1; i <= N; i++) ix.push(0, i, i + 1);
  vorm.setIndex(ix);
  kegelM = mesh(vorm, m(0xffe27a, 0.26));
  // de kinderen tekenen mee met de rest van de mensen
  haak('figuren', human => {
    if (aan && ronde?.kinderen)
      for (const k of ronde.kinderen) {
        const h = k.h;
        human(h, h.x, h.y, h.z, h.h, h.ph, 0, h.v);
      }
  });
}
function ring(h, kleur, r) {
  const q = ringen[nRing++];
  if (!q) return;
  q.visible = true;
  q.material = mat[kleur];
  q.position.set(h.x, (h.y ?? ground(h.x, h.z).h) + 0.06, h.z);
  q.scale.setScalar(r);
}
let kegelTik = 0;
/** de kijkrichting van de zoeker op de grond, afgebroken door muren, bomen en auto's */
function kegel(h, bereik, half, zichtbaar) {
  if (!h || !zichtbaar || !ronde?.veld) {
    kegelM.visible = false;
    return;
  }
  kegelM.visible = true;
  if (kegelTik++ % 2) return;
  const P = kegelM.geometry.attributes.position,
    A = P.array,
    N = P.count - 2,
    veld = ronde.veld,
    y = h.y + 0.08;
  A[0] = h.x;
  A[1] = y;
  A[2] = h.z;
  for (let i = 0; i <= N; i++) {
    const a = h.h - half + (2 * half * i) / N,
      c = Math.cos(a),
      s = -Math.sin(a);
    let lo = 0,
      hi = bereik;
    if (veld.zicht(h.x, h.z, h.y + 0.9, h.x + c * bereik, h.z + s * bereik, h.y + 0.5)) lo = bereik;
    else
      for (let j = 0; j < 5; j++) {
        const m = (lo + hi) / 2;
        veld.zicht(h.x, h.z, h.y + 0.9, h.x + c * m, h.z + s * m, h.y + 0.5) ? (lo = m) : (hi = m);
      }
    A[(i + 1) * 3] = h.x + c * lo;
    A[(i + 1) * 3 + 1] = y;
    A[(i + 1) * 3 + 2] = h.z + s * lo;
  }
  P.needsUpdate = true;
}
function donker(zet, tekst, getal) {
  if (!donkerDiv) {
    donkerDiv = document.createElement('div');
    donkerDiv.id = 'buiten-donker';
    donkerDiv.append(document.createElement('b'), document.createElement('span'));
    document.body.append(donkerDiv);
  }
  donkerDiv.hidden = !zet;
  if (!zet) return;
  if (getal !== undefined) donkerDiv.firstChild.textContent = getal;
  else if (donkerDiv.lastChild.textContent !== tekst) donkerDiv.firstChild.textContent = '';
  donkerDiv.lastChild.textContent = tekst;
}
function verberg() {
  for (const q of [...ringen, ...pylonen, ...vlaggen, ...struiken]) q.visible = false;
  if (paal) paal.visible = false;
  if (kegelM) kegelM.visible = false;
  nRing = 0;
  donker(false);
}

// ---- kiezen doe je op het startscherm (start/start.js)
const record = k => {
  try {
    return +localStorage.getItem(sleutel('buiten-' + k)) || 0;
  } catch {
    return 0;
  }
};
function toonMenu() {
  stopRonde();
  G.kiesSpel('buiten', () => G.switchMode('vrij'));
}
/** de speelplekken bij de gekozen straat of wijk (`vanaf` van het startscherm), of rond het begin van de stad */
function zorgPlekken(vanaf = plekkenBij) {
  if (plekken && vanaf === plekkenBij) return plekken;
  plekkenBij = vanaf;
  return (plekken = zoekPlekken(plekVan(vanaf)));
}
function naarPlek() {
  const p = plekken[keus.plek];
  place(p.x, p.z, pl.h);
}

// ---- een ronde
function stopRonde() {
  gen++;
  ronde = null;
  verberg();
  sluitUitslag();
  pl.act = undefined;
}
async function begin(spel = keus.spel, middag = null) {
  stopRonde();
  sluitStart(); // ook als de ronde van buitenaf begint

  if (spel === 'middag') {
    middag = { rij: ['tik', 'verstop', 'vlag'], i: 0, punten: [] };
    spel = 'tik';
  }
  const g = gen,
    plek = plekken[keus.plek],
    mijn = (ronde = { spel, middag, laden: true, kinderen: null });
  if (pl.mode !== 'walk') leave(true);
  place(plek.x, plek.z, pl.h);
  await vakKlaar(plek.x, plek.z);
  await Promise.race([stroomKlaar(plek.x, plek.z), new Promise(r => setTimeout(r, 15000))]);
  await new Promise(r => setTimeout(r, 500));
  if (g !== gen || !aan) return;
  const veld = new Veld(plek.x, plek.z);
  if (veld.cellen.length < 250) {
    ui.toast(taalT('spel.hierIsTe'), 'buiten');
    return toonMenu();
  }
  // de buut: een open vak zo dicht mogelijk bij het midden
  const N = veld.N;
  let buut = null,
    bd = 1e9;
  for (const k of veld.cellen) {
    if (![-1, 1, -N, N, -N - 1, N + 1].every(o => veld.vrij[k + o])) continue;
    const p = veld.punt(k),
      d = Math.hypot(p.x - plek.x, p.z - plek.z);
    if (d < bd) {
      bd = d;
      buut = p;
    }
  }
  buut ||= veld.punt(veld.cellen[0]);
  buut.y = veld.hoogte(buut.x, buut.z);
  const start = veld.punt(veld.bij(buut.x + 1.4, buut.z + 1.4));
  place(start.x, start.z, Math.atan2(start.z - veld.cz, veld.cx - start.x));
  const n = spel === 'vlag' ? 5 : spel === 'tik' ? 5 : 4;
  Object.assign(mijn, {
    veld,
    buut,
    kinderen: maakKinderen(n, veld, [{ x: pl.x, z: pl.z }]),
    laden: false,
    adem: 1,
    moe: 0,
    vorig: { x: pl.x, z: pl.z },
    uit: null,
    wacht: 0,
    weg: 0,
    nStruik: 0,
  });
  // oranje hoedjes rond het veld, alleen waar je kunt staan
  pylonen.forEach((q, i) => {
    const a = (i / pylonen.length) * 6.283;
    for (let r = veld.R; r > veld.R - 7; r -= 0.7) {
      const x = veld.cx + Math.cos(a) * r,
        z = veld.cz + Math.sin(a) * r;
      if (!veld.isVrij(x, z)) continue;
      q.position.set(x, veld.hoogte(x, z), z);
      q.visible = true;
      return;
    }
  });
  const ctx = {
    veld,
    buut,
    kinderen: mijn.kinderen,
    ring,
    kegel,
    donker,
    meld: t => ui.toast(t, 'buiten' + t),
    struik: (x, z) => {
      const q = struiken[mijn.nStruik];
      if (!q || !veld.struik(x, z)) return;
      mijn.nStruik++;
      q.position.set(x, veld.hoogte(x, z), z);
      q.visible = true;
    },
    verf: L =>
      L.forEach(([k, c]) => {
        kleed(k.h, k.h.fig, [...c, 0.92]);
        k.kleur = c;
      }),
    vlag: (i, p, gedragen) => {
      const q = vlaggen[i];
      q.visible = true;
      q.position.set(p.x, (p.y ?? veld.hoogte(p.x, p.z)) + (gedragen ? 0.55 : 0), p.z);
      q.rotation.y = gedragen ? (p.h || 0) + Math.PI : Math.sin(G.time * 1.3 + i) * 0.15;
      q.scale.setScalar(gedragen ? 0.7 : 1);
    },
    einde: u => {
      if (mijn.uit) return;
      mijn.uit = u;
      mijn.wacht = 2.6;
    },
  };
  mijn.game =
    spel === 'verstop'
      ? verstoppertje(ctx, (middag ? 0 : keus.rol) ? 'verstop' : 'zoek')
      : spel === 'vlag'
        ? vlaggenroof(ctx)
        : tikkertje(ctx, spel, !middag && !!keus.rol);
  paal.position.set(buut.x, buut.y, buut.z);
  paal.visible = spel !== 'vlag';
  for (const k of mijn.kinderen)
    if (Math.random() < 0.35) {
      roep(k, 'begin');
      break;
    }
}
function uitslag(r) {
  const u = r.uit,
    m = r.middag,
    k = r.spel + (m ? 0 : keus.rol),
    oud = record(k),
    nieuw = Math.round(u.punten);
  if (nieuw > oud)
    try {
      localStorage.setItem(sleutel('buiten-' + k), nieuw);
    } catch {}
  (u.gewonnen ? sfx.win : sfx.ok)?.();
  const knoppen = [],
    punten = nieuw > oud && oud ? taalT('spel.puntenRecord', { n: nieuw, oud }) : taalT('spel.punten', { n: nieuw });
  let tekst = `${u.tekst}. ${punten}`;
  if (m) {
    m.punten.push(nieuw);
    const volgt = m.rij[++m.i],
      som = m.punten.reduce((a, b) => a + b, 0);
    if (volgt) knoppen.push([taalT('spel.verderMet', { spel: SPELEN()[volgt].toLowerCase() }), () => begin(volgt, m)]);
    else {
      tekst = `${u.tekst}. ${taalT('spel.heleMiddag', { n: som, tot: m.rij.length * 100 })}`;
      if (som > record('middag0'))
        try {
          localStorage.setItem(sleutel('buiten-middag0'), som);
        } catch {}
      knoppen.push([taalT('spel.nogEenMiddag'), () => begin('middag')]);
    }
  } else knoppen.push([taalT('spel.nogEenKeer'), () => begin(r.spel)]);
  if (ROLLEN[r.spel] && !m)
    knoppen.push([
      taalT('spel.nuAls', { rol: ROLLEN[r.spel][1 - keus.rol].toLowerCase() }),
      () => {
        keus.rol = 1 - keus.rol;
        begin(r.spel);
      },
    ]);
  knoppen.push([taalT('spel.anderSpel'), () => toonMenu()]);
  toonUitslag({
    kop: u.kop,
    baan: `${SPELEN()[r.spel]}, ${plekken[keus.plek].naam}`,
    rijen: u.rijen,
    tekst,
    knoppen,
    meta: { spel: r.spel, gewonnen: !!u.gewonnen, middag: !!m && m.i >= m.rij.length },
  });
}

function stap(dt) {
  const r = ronde;
  nRing = 0;
  if (!r || r.laden) {
    for (const q of ringen) q.visible = false;
    return;
  }
  const { veld, buut, kinderen, game } = r;
  if (r.uit) {
    // even nagenieten, dan de uitslag
    const ander = kinderen.map(k => k.h);
    for (const k of kinderen) stapKind(k, dt, 0, veld, ander);
    if (r.wacht > 0 && (r.wacht -= dt) <= 0) uitslag(r);
  } else {
    if (pl.mode !== 'walk' && pl.mode !== 'drone') {
      leave(true);
      ui.toast(taalT('spel.buitenSpelenDoen'), 'voet');
    }
    // jouw adem: lang sprinten en je moet even gas terugnemen, net als de rest
    const dx = pl.x - r.vorig.x,
      dz = pl.z - r.vorig.z,
      v = Math.hypot(dx, dz) / Math.max(dt, 0.001);
    if (r.moe > 0) {
      r.moe -= dt;
      if (v > 3 && v < 20) {
        pl.x = r.vorig.x + dx * 0.5;
        pl.z = r.vorig.z + dz * 0.5;
      }
    }
    r.adem = clamp(r.adem + (v > 4.5 && v < 20 && r.moe <= 0 ? -dt / 9 : dt / (v < 1 ? 3 : 7)), 0, 1);
    if (r.adem <= 0 && r.moe <= 0) {
      r.moe = 2.8;
      say(pl, taalT('spel.evenAdem'), 2);
    }
    if (game.stil()) {
      pl.x = r.vorig.x;
      pl.z = r.vorig.z;
      pl.vx = pl.vz = pl.v = pl.vis = 0;
    }
    game.stap(dt);
    const d = Math.hypot(pl.x - veld.cx, pl.z - veld.cz);
    if (d > veld.R + 8) ui.toast(taalT('spel.terugBinnenDe'), 'hoedjes');
    if (d > veld.R + 30) {
      const p = veld.punt(veld.bij(pl.x, pl.z));
      place(p.x, p.z, pl.h);
    }
  }
  r.vorig.x = pl.x;
  r.vorig.z = pl.z;
  if (paal.visible) ring(buut, 'geel', 1.6);
  for (let i = nRing; i < ringen.length; i++) ringen[i].visible = false;
  remVoor(dt, [pl, ...kinderen.map(k => k.h)], veld); // wie op straat rijdt, stopt voor spelende kinderen
}

export default {
  reizen: () => (ronde ? taalT('spel.middenInEen') : ''), // op de kaart niet meteen ergens heen
  tekening:
    'M12 3a9 9 0 1 0 .1 0M12 7.5l4 3-1.5 5h-5L8 10.5zM12 7.5V3M16 10.5l4.5-2M14.5 15.5l2.5 4M9.5 15.5l-2.5 4M8 10.5l-4.5-2',
  id: 'buiten',
  get naam() {
    return taalT('spel.naam');
  },
  get desc() {
    return taalT('spel.desc');
  },
  css: true,
  bouw,
  get terug() {
    return taalT('spel.terug');
  },
  instellingen: [
    {
      sleutel: 'spel',
      get naam() {
        return taalT('spel.watGaanWe');
      },
      rooster: true,
      std: () => keus.spel,
      opties: () => Object.entries(SPELEN()).map(([w, t]) => ({ w, t, sub: UITLEG[w] })),
    },
    {
      sleutel: 'rol',
      get naam() {
        return taalT('spel.wieBenJij');
      },
      toon: w => !!ROLLEN[w.spel],
      opties: w => (ROLLEN[w.spel] || []).map((t, i) => ({ w: i, t })),
    },
    {
      ...beginBij('zelf', { gewoon: () => taalT('spel.gewoon') }),
      get naam() {
        return taalT('spel.buurt');
      },
    },
    {
      sleutel: 'plek',
      get naam() {
        return taalT('spel.waar');
      },
      opties: w => zorgPlekken(w.vanaf || '').map((p, i) => ({ w: i, t: p.naam, kaart: { punten: [[p.x, p.z]] } })),
    },
  ],
  record: w => {
    const r = record(w.spel + (w.rol || 0));
    return r ? taalT('spel.jeRecordPunten', { n: r }) : '';
  },
  start(w) {
    aan = true;
    zetLive(false);
    G.hour = 15.5;
    setWeather('helder', true);
    G.crowd = 0.35;
    zorgPlekken(w ? w.vanaf || '' : undefined);
    if (w?.spel) Object.assign(keus, { spel: w.spel, rol: w.rol || 0, plek: w.plek || 0 });
    keus.plek = Math.min(keus.plek, plekken.length - 1);
    if (pl.mode !== 'walk') leave(true);
    naarPlek();
    if (w?.spel) begin();
    else toonMenu();
  },
  stop() {
    if (!aan) return;
    aan = false;
    stopRonde();
  },
  stap,
  stand() {
    const r = ronde;
    if (!r) return null;
    if (r.laden) return { t: taalT('spel.buitenSpelen'), s: taalT('spel.evenDeVriendjes') };
    const s = r.game.stand();
    if (!r.game.eigenBalk)
      s.balk = {
        naam: r.moe > 0 ? taalT('spel.buitenAdem') : taalT('spel.adem'),
        p: r.adem,
        kl: r.moe > 0 || r.adem < 0.25 ? '#ffb020' : '#3ddc84',
      };
    return s;
  },
  markers() {
    if (!aan || !plekken) return [];
    const r = ronde;
    if (!r?.game)
      return plekken.map((p, i) => ({
        x: p.x,
        z: p.z,
        r: i === keus.plek ? 7 : 5,
        c: i === keus.plek ? '#ff5722' : '#f4b91d',
        s: '#122',
        tx: String(i + 1),
      }));
    return [
      ...(paal.visible ? [{ x: r.buut.x, z: r.buut.z, r: 6, c: '#f4b91d', s: '#122', tx: 'B' }] : []),
      ...r.game.markers(),
    ];
  },
  actieAltijd: true,
  actieNaam: () => taalT('spel.tikken'),
  actieE() {
    const r = ronde;
    if (r?.laden) return true;
    /* tijdens een ronde blijft E van het spel: instappen kan niet */ if (!r?.game) return false;
    if (r.uit) return true;
    r.game.actie();
    return true;
  },
  prompt() {
    const r = ronde;
    if (!r?.game || r.uit || pl.mode !== 'walk') return null;
    /* leeg: tijdens een ronde ook geen 'Instappen' van de stad */ return { t: 'buiten', txt: r.game.prompt() || '' };
  },
  toetsH() {
    const r = ronde;
    if (!r?.kinderen) return false;
    say(pl, taalT('spel.he'), 1.5);
    const k = r.kinderen.find(k => Math.hypot(k.h.x - pl.x, k.h.z - pl.z) < 9 && k.toestand !== 'verstopt');
    if (k) gebaar(k.h, 'zwaai');
    return true;
  },
  keuzes: () => [
    {
      kop: taalT('spel.buitenSpelen'),
      opties: [
        ...(ronde ? [{ t: taalT('spel.opnieuwBeginnen'), f: () => begin(ronde.spel, ronde.middag) }] : []),
        { t: taalT('spel.anderSpelOf'), f: () => toonMenu() },
      ],
    },
  ],
  muziek: () => (ronde?.game && !ronde.uit ? ronde.game.muziek() : { naam: 'vlucht', lagen: LAAG(0.45) }),
  hulp: m =>
    m === 'walk'
      ? [
          [taalT('spel.lopen'), '← ↑ ↓ →'],
          [taalT('spel.rennen'), 'Shift'],
          [taalT('spel.tikken'), 'E'],
          [taalT('spel.anderSpel'), 'I'],
        ]
      : null,
  fase: () => (!ronde ? 'kies' : ronde.laden ? 'laden' : ronde.uit ? 'uitslag' : ronde.spel),
  /** voor wie wil meekijken (tests) */ kijk: () => ({ ronde, plekken, keus, begin, toonMenu }),
};
