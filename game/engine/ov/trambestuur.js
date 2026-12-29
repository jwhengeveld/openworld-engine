// Zelf rijden als bestuurder: knoppen, dienst, rijden, de cabine en wat er op het scherm staat.
import { knopOf } from '../kern/invoer/acties.js';
import { regels } from '../kern/spelregels.js';
import * as T from 'three';
import { G, clamp, lerp, ground } from '../kern/core.js';
import { say } from '../leven/actors.js';
import { pl } from '../speler/player.js';
import { input } from '../kern/input.js';
import { sfx } from '../geluid/audio.js';
import { ui } from '../kern/melding.js';
import { S, addMoney } from '../kern/voortgang.js';
import { klok } from '../kern/live.js';
import { season } from '../beeld/sky.js';
import { indrukken, cabLicht, cab, tramTafel, gebruik, stapCabine, initCabine } from './cabine.js';
import { maakRij, strooi, Dienst, stapRij, railGrip } from './rijmodel.js';
import { railBel, railZand, stapRail } from './railklank.js';
import { tramThing, tramAct, O } from './meerijden.js';
import { lim, DEST, NR, tp, bochtOp, side, tracks } from './rijlijn.js';
import { LEN, MODS, info, SEATS, label } from './tramvorm.js';
import { aanraak, pick, trams } from './tram.js';
import { echt, verschil, keer, fade, los, volgendeRit, put, naarStal } from './tramdienst.js';
import { busy, inTram, movers, guest } from './tramreizigers.js';

// ================= zelf rijden
export const rij = maakRij();
let moan = 0;
const fmtD = d => (d > 60 ? `${Math.round(d / 10) * 10} m` : `${d.toFixed(d < 10 ? 1 : 0).replace('.', ',')} m`);
/** aanwijzingen voor wie rijdt: slippen, zand, wisser en rijrichting */
export function tramKnop(n) {
  const t = pl.tram;
  if (pl.mode !== 'tram' || !t?.drv) return false;
  indrukken(n);
  switch (n) {
    case 'deur': {
      const d = tramThing();
      if (d?.t === 'deur') tramAct(d);
      else {
        sfx.bad();
        ui.toast(
          t.v > 0.3 ? 'De deuren gaan pas open als je stilstaat' : 'Deuren open kan alleen bij een halte',
          'deur'
        );
      }
      return true;
    }
    case 'bel':
      railBel(1);
      return true;
    case 'zand':
      if (strooi(rij, t.v)) {
        railZand();
        ui.toast('Zand op de rails: acht seconden goede grip', 'zand');
      } else
        ui.toast(
          rij.zand > 0
            ? 'Er ligt al zand'
            : t.v < 0.3
              ? 'Zand strooien werkt alleen als je rijdt'
              : 'Het spoor is droog, zand is niet nodig',
          'zand'
        );
      return true;
    case 'ruit':
      t.wis = !t.wis;
      return true;
    case 'licht':
      cabLicht.value = cabLicht.value ? 0 : 1;
      return true;
    case 'richting':
      if (t.v > 0.1 || t.open > 0.02) {
        sfx.bad();
        ui.toast('Eerst stilstaan met de deuren dicht', 'richt');
        return true;
      }
      t.terug = !t.terug;
      ui.toast(t.terug ? 'Achteruit, stapvoets. Handig als je te ver doorschoot' : 'Weer vooruit', 'richt');
      return true;
  }
  return false;
}
/** standpunten voor wie rijdt */
const ZICHT = [
  ['cabine', 'In de cabine'],
  ['voor', 'Vlak boven de rails'],
  ['reiziger', 'Mee op een zitplaats'],
  ['achter', 'Achter de tram'],
  ['spoor', 'Langs het spoor'],
  ['boven', 'Vanuit de lucht'],
];
export let zicht = 0,
  plekS = -1e9,
  plekZ = 1,
  plekK = -1;
/** wisselt als bestuurder naar het volgende camerastandpunt van de tram */
export function tramZicht() {
  if (pl.mode !== 'tram' || !pl.tram?.drv) return false;
  zicht = (zicht + 1) % ZICHT.length;
  plekS = -1e9;
  const m = pl.tram.m[0];
  pl.fp = zicht < 3;
  pl.yaw = m.h - Math.PI / 2 + (zicht === 3 ? 0.42 : zicht === 2 ? -0.55 : 0);
  pl.pitch = [-0.24, -0.05, -0.05, -0.2][zicht] ?? 0;
  ui.toast(ZICHT[zicht][1], 'zicht' + zicht);
  return true;
}
/** weer gewoon vanuit de cabine kijken */
export function zichtTerug() {
  zicht = 0;
}
/** rijtijd tussen twee plekken, zoals een rustige bestuurder rijdt */
const rijtijd = (t, a, b) => {
  let s = 14;
  for (let q = a; q < b; q += 10) s += 10 / ((lim(t, q) / (G.tramTurbo || 1)) * 0.9);
  return s;
};
/** nieuwe dienst vanaf waar de tram nu staat */
export function beginDienst(t) {
  const st = t.st.filter(q => q.s > t.s - 3);
  if (st.length < 2) {
    t.dienst = null;
    return;
  }
  let u = t.start ? 0 : 6,
    s = t.s;
  const H = st.map(q => {
    u += q === t.at || q === t.start ? 0 : rijtijd(t, s, q.s);
    s = q.s;
    const aan = u;
    u += q === t.start ? 12 : 26;
    /* op je beginhalte sta je klaar: meteen instappen en weg */ return { n: q.n, aan, af: u };
  });
  t.dienst = Object.assign(new Dienst(H), { st, u: 0, k: t.k, begin: Math.round(G.hour * 3600) });
}
function stapDienst(t, dt, L, ahead) {
  const D = t.dienst;
  if (!D || D.klaar) return;
  D.u += dt;
  if (t.at && t.at === D.st[0]) D.u = Math.max(D.u, D.h[0].af - 5);
  /* de eerste halte van een dienst: niet op de klok wachten, instappen en weg */ const h = D.st.findIndex(
    q => Math.abs(q.s - t.s) < 7
  );
  D.zie(dt, D.u, {
    halte: h < 0 ? 99 : h,
    vast: ahead < 8 && t.v < 0.3,
    ruw: rij.nood || rij.a < -1.85,
    v: t.v,
    hard: t.v > L + 0.9,
    slip: rij.slip > 0.1,
    deuren: t.open > 0.9,
  });
  if (D.klaar)
    G.uitslag?.(`tram${NR[D.k]}${D.k & 1}`, `Lijn ${NR[D.k]} naar ${DEST[D.k]}`, D.uitslag(), regels.ritOpnieuw);
}
/** laat de zelf bestuurde tram rijden en remmen volgens de knoppen, met deuren en dienst */
export function drive(t, dt, nx, ahead) {
  if (Math.abs(input.y) > 0.1) cab.hendel = 0;
  const h = cab.houdt,
    kracht = clamp(Math.max(input.y, cab.hendel, h === 'power' ? 1 : 0), 0, 1),
    nood = (input.hb && t.v > 0.1) || h === 'emergency',
    dicht = t.open <= 0.02 && !t.opening,
    ri = t.terug ? -1 : 1;
  let rem = clamp(Math.max(-input.y, -cab.hendel, h === 'brake' ? 1 : 0), 0, 1);
  if (!dicht && t.opening && kracht > 0.3 && t.v < 0.1 && G.time - (t.meldT ?? -9) > 5 && (t.meldT = G.time))
    ui.toast('Eerst de deuren sluiten, anders verlies je reizigers', 'deur');
  if (ahead < 1 && !t.terug) {
    rem = 1;
    t.v = Math.min(t.v, 0.5);
    ui.toast('Er staat al een tram. Aansluiten mag, duwen niet', 'aans');
  }
  const a = tp(t, t.s),
    b = tp(t, t.s - LEN),
    L = lim(t, t.s),
    bocht = bochtOp(t, t.s - 4),
    nat = Math.max(G.rain || 0, (G.wet || 0) * 0.7) * (1 - (G.snow || 0));
  rij.grip = railGrip(nat, G.snow || 0, season.name === 'herfst');
  const max = t.terug ? 2.5 : 99;
  t.v = Math.min(
    max,
    stapRij(
      rij,
      t.v,
      dt,
      { kracht: t.v >= max ? 0 : kracht, rem, nood },
      { bocht, helling: clamp((a[1] - b[1]) / LEN, -0.06, 0.06) * ri, dicht, snel: G.tramTurbo || 1 }
    )
  );
  t.s = Math.max(LEN + 1, t.s + t.v * dt * ri);
  t.acc = rij.a;
  t.lim = Math.min(L, lim(t, t.s + 10 + t.v * 3));
  t.bocht = bocht;
  if (rij.slip > 0.3)
    ui.toast(
      `De wielen slippen op het gladde spoor. ${aanraak() ? 'Kies Zand strooien bij Keuzes' : 'Z strooit zand'}`,
      'slip'
    );
  const over = t.v - L;
  let bad = 0;
  if (over > 1.6) bad += over * 0.02;
  if (rij.nood && t.v > 0.4) bad += 0.22;
  if (rij.slip > 0.2) bad += 0.03;
  t.comfort = clamp(t.comfort - bad * dt + (bad ? 0 : 0.012 * dt), 0, 1);
  moan -= dt;
  if (bad > 0.05 && moan < 0) {
    moan = 5;
    const q = t.pax.filter(h => h && !h.res);
    if (q.length)
      say(
        pick(q),
        pick(
          rij.nood
            ? ['Mijn bitterballen!', 'Zeg, wij zitten hier ook!', 'Au. Mijn koffie. Au.', 'Heb jij wel een rijbewijs?']
            : [
                'Rustig aan, dit is geen Efteling!',
                'Ik wil graag heel aankomen',
                'Is dit de sneltram of de achtbaan?',
                'Mam, die tram gaat wel heel hard!',
              ]
        )
      );
  }
  if (t.terug && t.last && t.last === t.gemist && t.s < t.last.s + 6.5) t.last = t.gemist = null;
  if (nx && nx === t.start && t.s - nx.s > 7 && t.at !== nx) {
    /* de halte waar je begon mag je zonder deuren verlaten */ t.last = nx;
    t.start = null;
    t.dienst?.sla(0);
  } else if (nx && t.s - nx.s > 7 && t.at !== nx) {
    t.last = t.gemist = nx;
    t.comfort = Math.max(0, t.comfort - 0.2);
    sfx.bad();
    ui.toast(
      `${nx.n} voorbijgereden. Stop en ${aanraak() ? 'kies bij Keuzes Achteruit rijden' : `rij met ${knopOf('R')} een stukje terug`}`
    );
  }
  if (t.at && t.opening && t.openT !== undefined) {
    t.openT += dt;
  }
  stapDienst(t, dt, L, ahead);
}
/** hoe je op de dienstregeling ligt */
function opTijd(t) {
  const D = t.dienst;
  if (!D || D.klaar) return null;
  const e = Math.round(D.achter(D.u));
  return {
    laat: e > 60,
    tekst:
      e > 15
        ? `${e < 90 ? e + ' s' : Math.round(e / 60) + ' min'} laat`
        : D.bij >= 0 && e < -10
          ? `nog ${-Math.round(D.u - D.h[D.bij].af)} s wachten`
          : 'op tijd',
  };
}
let B = null;
const VOL = new T.Vector3();
/** de cabine van de tram die de speler rijdt */
export function zetCabine(dt, cam) {
  const t = pl.mode === 'tram' && pl.tram?.drv ? pl.tram : null;
  if (!t) {
    if (B) gebruik(null);
    return;
  }
  if (!B) {
    initCabine();
    B = tramTafel();
    B.kap = new T.Group();
    B.groep.rotation.y = -Math.PI / 2;
    B.groep.position.x = MODS[0] / 2;
    B.kap.add(B.groep);
    G.R.scene.add(B.kap);
  }
  gebruik(B, tramKnop);
  const m = t.m[0];
  B.kap.rotation.set(0, m.h, m.pitch, 'YZX');
  B.kap.position.set(m.x, m.y, m.z);
  const k = rij.nood ? -1 : rij.rem > 0 ? -rij.rem : rij.trek;
  B.st = lerp(B.st || 0, k, 1 - Math.exp(-dt * 14));
  B.knop.get('hendel').rotation.x = -B.st * 0.35;
  B.wis(dt, t.wis || G.rain > 0.08, G.snow > 0.5);
  const n = t.at || t.nextStop,
    o = opTijd(t);
  B.scherm.teken({
    v: t.v,
    trek: rij.trek,
    rem: rij.rem,
    deur: t.open,
    kant: t.kant,
    terug: !!t.terug,
    slip: rij.slip > 0.1,
    lijn: NR[t.k],
    naar: t.dest,
    halte: n?.n,
    afstand: n ? n.s - t.s : null,
    klok: klok(G.hour * 3600),
    lim: Math.floor(((t.lim || 15) * 3.6) / 10) * 10,
    nr: 6001 + t.id,
    verschil: echt() ? '' : o?.tekst || '',
    laat: o?.laat,
  });
  stapCabine(dt, cam, zicht === 0 && pl.fp);
}
/** het geluid komt van de tram waar je in zit, anders van de dichtstbijzijnde */
export function klank(dt) {
  const in_ = pl.mode === 'tram' ? pl.tram : null;
  let t = in_,
    d = 0;
  if (!t) {
    d = 140;
    for (const q of trams) {
      if (q.uit) continue;
      const e = Math.min(...q.m.map(m => Math.hypot(m.x - G.eye.x, m.z - G.eye.z)));
      if (e < d) {
        d = e;
        t = q;
      }
    }
  } else if ((t.drv && zicht > 2) || !pl.fp)
    d = Math.min(...t.m.map(m => VOL.set(m.x, m.y + 1.5, m.z).distanceTo(G.eye)));
  if (!t) {
    stapRail(dt, null);
    return;
  }
  const eigen = in_ && t.drv,
    a = eigen ? 0 : clamp((t.v - (t.vv ?? t.v)) / Math.max(dt, 0.004), -2, 2);
  t.vv = t.v;
  t.ak = lerp(t.ak || 0, a, 0.1);
  stapRail(
    dt,
    {
      zicht: !in_ || d > 0 ? 'buiten' : t.drv && zicht < 2 ? 'cabine' : 'binnen',
      v: t.v,
      trek: eigen ? rij.trek : clamp(t.ak / 1.1, 0, 1),
      rem: eigen ? rij.rem : clamp(-t.ak / 1.3, 0, 1),
      bocht: eigen ? t.bocht || 0 : bochtOp(t, t.s - 4),
      deuren: t.open,
      kant: t.kant,
      afstand: d,
      nat: G.wet || 0,
      brug: false,
    },
    G.time
  );
}
/** geeft de gegevens voor het bestuurdersscherm: lijn, haltes, voortgang, tijd en comfort */
export const tramHud = () => {
  const t = pl.tram;
  G.tramBinnen = false;
  if (pl.mode !== 'tram' || !t?.drv) return null;
  G.tramBinnen = zicht === 0;
  const nx = t.at || t.nextStop,
    d = nx ? nx.s - t.s : 0,
    i = nx ? t.st.indexOf(nx) : t.st.length - 1,
    a = i > 0 ? t.st[i - 1].s : 0;
  return {
    lijn: NR[t.k],
    L: t.st.map(q => q.n),
    i,
    f: t.at ? 1 : nx ? clamp((t.s - a) / Math.max(1, nx.s - a), 0, 1) : 1,
    echt: verschil(t),
    stop: nx ? nx.n : `Einde kaart, richting ${t.dest}`,
    d: t.at
      ? busy(t)
        ? 'Reizigers stappen in en uit'
        : 'Iedereen zit. Deuren dicht en gaan!'
      : nx
        ? d < 1.5 && d > -7 && t.v < 0.3
          ? t.start === nx
            ? 'Deuren open of vertrek'
            : 'Open de deuren'
          : d > 1.5 && d < 200 && t.v > 4 && (t.v * t.v) / 1.8 + 8 > d
            ? 'Rem nu'
            : d < 0
              ? `${fmtD(-d)} te ver`
              : `Nog ${fmtD(d)}`
        : 'Rij door tot de tram omkeert',
    tijd: echt() ? null : opTijd(t),
    lim: Math.floor(((t.lim || 15) * 3.6) / 10) * 10,
    over: t.v > (t.lim || 15) + 1.2,
    n: t.pax.filter(Boolean).length,
    c: t.comfort,
    a: clamp((t.acc || 0) / (t.acc > 0 ? 1.35 : 1.9), -1, 1),
  };
};
/** zegt of de tram bijna stilstaat bij de volgende halte met de deuren nog niet geopend */
export const inZone = t => t.nextStop && t.v < 0.3 && Math.abs(t.nextStop.s - t.s) < 7 && !t.at;
/** rondt een haltestop af met beloning op precisie en comfort, en keert aan het eindpunt */
export function settle(t) {
  const e = t.stopErr ?? 3,
    st = t.at;
  t.last = st;
  t.at = null;
  t.dwell = 0;
  const base = 6,
    prec = Math.round(10 * clamp(1 - e / 6, 0, 1)),
    px = Math.min(12, (t.inN || 0) + (t.outN || 0)),
    eur = Math.round((base + prec + px) * (0.4 + 0.6 * t.comfort));
  addMoney(eur);
  S.haltes = (S.haltes || 0) + 1;
  if (e < 0.6) {
    S.perfect = (S.perfect || 0) + 1;
    G.ev?.('perfect');
  }
  info(t, `Lijn ${NR[t.k]} richting ${t.dest}`);
  if (st.eind)
    fade(() => {
      if (pl.tram !== t) return;
      los(t);
      keer(t);
      if (echt()) volgendeRit(t);
      beginDienst(t);
      pl.yaw = t.m[0].h - Math.PI / 2;
      ui.toast('Eindpunt. Je loopt naar de andere cabine en rijdt terug');
    });
  ui.toast(
    `€ ${eur} verdiend: ${px} reizigers, ${e.toFixed(1).replace('.', ',')} m van de streep, comfort ${Math.round(t.comfort * 100)}%`
  );
  G.ev?.('halte');
}
/** geeft de besturing van tram t terug aan de automaat */
export const release = t => {
  t.drv = false;
  t.terug = false;
  t.dienst = null;
  if (t.at) {
    t.dwell = 5;
  } else if (t.nextStop && t.s > t.nextStop.s - 0.5) t.last = t.nextStop;
};
/** tram in de verte horen, en de cabine opruimen als je uitstapt */
export function tramNaloop(dt) {
  if (pl.mode === 'tram') return;
  if (B) gebruik(null);
  klank(dt);
}
/** de zitplaats van "Mee op een zitplaats" */
export const meerij = () => SEATS.find(q => q.i === 2 && q.z > 0.9 && q.d > 0);
/** zet de camera voor een buitenstandpunt tijdens het besturen van de tram */
export function rijCam(t, dt, cam, setFov) {
  const k = ZICHT[zicht][0],
    m = t.m[0];
  if (k === 'achter') {
    /* boven het eigen spoor, dus nooit in een boom */ inTram(t, 37, 0, O);
    const h = pl.yaw + Math.PI / 2;
    cam.position.set(O.x - Math.cos(h) * 5, O.y + 7.4, O.z + Math.sin(h) * 5);
    cam.rotation.set(clamp(pl.pitch - 0.12, -1.2, 0.4), pl.yaw, 0, 'YXZ');
    pl.show = false;
    setFov(cam, 66, dt);
    return true;
  }
  if (k === 'voor') {
    inTram(t, -0.12, 0, O);
    cam.position.set(O.x, O.y + 0.75, O.z);
    cam.rotation.set(clamp(pl.pitch, -0.5, 0.6), pl.yaw, 0, 'YXZ');
    pl.show = false;
    setFov(cam, 74, dt);
    return true;
  }
  if (k === 'reiziger') {
    const q = meerij();
    inTram(t, q.u, q.z - 0.6, O);
    cam.position.set(O.x, O.y + 1.36, O.z);
    cam.rotation.set(pl.pitch, pl.yaw, 0, 'YXZ');
    pl.show = false;
    setFov(cam, 72, dt);
    return true;
  }
  pl.show = true;
  if (k === 'boven') {
    const n = t.m[3],
      u = m.h + Math.sin(G.time * 0.05) * 0.5;
    cam.position.set(n.x - Math.cos(u) * 42, n.y + 40, n.z + Math.sin(u) * 42);
    cam.lookAt(lerp(n.x, m.x, 0.6), m.y, lerp(n.z, m.z, 0.6));
    setFov(cam, 48, dt);
    return true;
  }
  if (plekK !== t.k || t.s - plekS > 62 || plekS - t.s > 90) {
    plekK = t.k;
    plekS = Math.min(t.L - 2, t.s + 58);
    plekZ = -plekZ;
  }
  const q = side(t, plekS, plekZ * 5.4),
    g = ground(q.x, q.z, q.y + 3).h;
  cam.position.set(q.x, Math.max(g, q.y) + 1.9, q.z);
  const n = t.m[clamp(Math.floor((t.s - plekS) / 6), 0, 6)];
  cam.lookAt(n.x, n.y + 1.7, n.z);
  setFov(cam, clamp(66 - Math.hypot(n.x - q.x, n.z - q.z) * 0.55, 26, 66), dt);
  return true;
}
/** Zet de speler direct in de cabine van een echte CAF Urbos 100 tram (trackIdx 0 = Lijn 20, 2 = Lijn 21) */
export function boardTramDriver(trackIdx = 0, halte = null, plek = null) {
  // plek: de kop staat op deze meter van het spoor (doorrijden vanuit een andere stad)
  const c = tracks[trackIdx] || tracks[0];
  if (!c) return null;
  let t = trams.find(q => !q.uit && q.k === c.k) || trams.find(q => q.uit) || trams[0];
  if (!t) return null;
  // zonder gekozen halte begin je een stukje voor de City, met een halte sta je er stil naast
  const startStop =
    halte != null
      ? c.st[clamp(halte, 0, c.st.length - 2)]
      : c.st.find(s => s.n.includes('City')) || c.st[Math.min(1, c.st.length - 1)] || c.st[0];
  const s =
    plek != null
      ? clamp(plek, 2, c.L - 2)
      : halte != null
        ? clamp(startStop.s, LEN + 1, c.L - 2)
        : clamp((startStop?.s ?? 200) - 95, 65, c.L - 80);
  los(t);
  for (let i = movers.length - 1; i >= 0; i--) if (movers[i].tram === t) movers.splice(i, 1);
  // niemand anders op de plek waar je begint
  const [mx, , mz] = tp(c, s - LEN / 2);
  for (const o of trams)
    if (o !== t && !o.uit && (o.k & 1) === (c.k & 1) && Math.hypot(o.m[3].x - mx, o.m[3].z - mz) < LEN * 2 + 30) {
      if (echt()) naarStal(o);
      else put(o, tracks[o.k], (o.s + LEN * 4) % o.L);
    }
  t.uit = false;
  t.leeg = 0;
  t.drv = true;
  t.comfort = 1;
  t.v = 0;
  t.dwell = 0;
  t.open = 0;
  t.opening = false;
  t.at = null;
  t.last = null;
  put(t, c, s);
  t.nextStop = plek == null && halte != null ? startStop : c.st.find(q => q.s > t.s - 2) || null;
  t.start = plek == null && halte != null ? startStop : null;
  t.pax = SEATS.map(() => (Math.random() < 0.45 ? guest() : null));
  Object.assign(pl, {
    mode: 'tram',
    tram: t,
    tu: 2.6,
    tw: 0,
    sit: null,
    fp: true,
    pitch: -0.24,
    tr0: 0,
    h: t.m[0].h,
    v: 0,
    vx: 0,
    vz: 0,
    show: false,
  });
  pl.yaw = t.m[0].h - Math.PI / 2;
  Object.assign(rij, maakRij());
  cab.hendel = 0;
  t.terug = false;
  zicht = 0;
  beginDienst(t);
  info(t, `Lijn ${NR[t.k]} richting ${t.dest}`);
  label();
  return t;
}
