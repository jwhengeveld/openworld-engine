// De opdrachten van het vrije spel, in elke stad. Er staan altijd een paar mensen met een uitroepteken in de buurt; wie je helpt,
// stuurt je door naar iets anders. Een opdracht loopt als een klus van de engine (klus.js en game.js): knop, wijzer en kaart
// werken dus vanzelf. De spelregels per soort staan in bezorgen.js, dieren.js, rennen.js en mensen.js.
import { G } from '../../engine/kern/core.js';
import { pl } from '../../engine/speler/player.js';
import { ui } from '../../engine/kern/melding.js';
import { sfx } from '../../engine/geluid/audio.js';
import { geld } from '../../engine/kern/taal/taal.js';
import { KLUS } from '../klus.js';
import { game, stopJob, goTo, setWay, startKlus } from '../game.js';
import { adres, winkels, vrij, kanStaan, kies, hussel, meters } from './plaatsen.js';
import { bouwSpul, toon, persoon, kijk, zeg, briefje, briefWeg, vraagWeg, wijs, logboek, schermWeg } from './beeld.js';
import { niveau, stand as bewaard, na } from './basis.js';
import { bezorg, boodschappen, krant, taart, verhuizen } from './bezorgen.js';
import { hond, kat, eenden } from './dieren.js';
import { tijdrit, winkelwagen, kabouter, ijs } from './rennen.js';
import { thuis, wijzen, foto, optocht, markt } from './mensen.js';
import { t as tekst } from './taal/index.js';
import { klein, inZin } from './taal/index.js';

export const SOORTEN = Object.fromEntries(
  [
    bezorg,
    boodschappen,
    krant,
    taart,
    verhuizen,
    hond,
    kat,
    eenden,
    tijdrit,
    winkelwagen,
    kabouter,
    ijs,
    thuis,
    wijzen,
    foto,
    optocht,
    markt,
  ].map(s => [s.id, s])
);

/** om de beurt, in een geschudde volgorde: eerst alles een keer voor iets terugkomt */
let rij = [];
function volgendeSoort(niet) {
  for (let t = 0; t < 2; t++) {
    const i = rij.findIndex(id => !niet.has(id));
    if (i >= 0) return rij.splice(i, 1)[0];
    const n = bewaard().n;
    rij = hussel(Object.keys(SOORTEN)).sort((a, b) => (n[a] || 0) - (n[b] || 0));
  }
  return 'bezorg';
}

/** een opdracht van deze soort klaarzetten, met een opdrachtgever op `min` tot `max` meter van (x, z); niets als de stad het hier niet kan */
export function maakAanbod(id, x, z, min, max) {
  const s = SOORTEN[id];
  if (!s) return null;
  let p = null,
    kind = null;
  if (s.waar === 'winkel') {
    const w = winkels(x, z, min, max, s.zaken)[0] || winkels(x, z, 0, max * 2.5, s.zaken)[0];
    if (w) {
      kind = w.kind;
      p = vrij(w.x + w.S.tx * 2.8, w.z + w.S.tz * 2.8, 0.6, 14);
      if (!kanStaan(p.x, p.z, 0.4)) p = null;
    }
  }
  for (let t = 0; t < 8 && !p; t++) {
    const a = adres(x, z, min, max, aanbod.filter(Boolean)),
      q = vrij(a.x, a.z, 0.7, 16);
    if (kanStaan(q.x, q.z, 0.4) || t === 7) p = q;
  }
  let d = null;
  try {
    d = s.maak({ x: p.x, z: p.z, n: niveau(id), kind });
  } catch (e) {
    console.warn('opdracht ' + id, e);
  }
  if (!d) return null;
  const wieNr = (Math.random() * s.wie.length) | 0;
  Object.assign(d, { soort: s, wie: s.wie[wieNr], wieNr, x: p.x, z: p.z });
  d.k = persoon(p.x, p.z, { fig: s.fig, act: s.act });
  return d;
}

// ---- het aanbod: vier plaatsen; 0 is altijd vlakbij, 3 is voor het vervolg op wat je net deed
const aanbod = [null, null, null, null],
  AFSTAND = [
    [25, 90],
    [90, 260],
    [150, 420],
    [30, 120],
  ];
function zetAanbod(i, id) {
  const [min, max] = AFSTAND[i],
    niet = new Set(aanbod.filter(Boolean).map(d => d.soort.id));
  if (game.job?.d) niet.add(game.job.d.soort.id);
  for (let t = 0; t < 4; t++) {
    const d = maakAanbod(id || volgendeSoort(niet), pl.x, pl.z, min, max);
    id = null;
    if (d && (t === 3 || Math.hypot(d.x - pl.x, d.z - pl.z) < max * 1.4)) return (aanbod[i] = d);
  }
  return (aanbod[i] = null);
}
const VAKKEN = aanbod.map((_, i) => ({
  id: `opd-${i}`,
  get x() {
    return aanbod[i]?.x ?? 1e6;
  },
  get z() {
    return aanbod[i]?.z ?? 1e6;
  },
  get n() {
    return aanbod[i]?.soort.titel || tekst('opdracht');
  },
  get knop() {
    return aanbod[i] ? tekst('aanbod', { wie: aanbod[i].wie, wat: klein(aanbod[i].soort.knop) }) : '';
  },
  get wat() {
    return aanbod[i]?.soort.wat || '';
  },
  stand: () =>
    aanbod[i]
      ? tekst('verderop', { wie: aanbod[i].wie, d: meters(Math.hypot(aanbod[i].x - pl.x, aanbod[i].z - pl.z)) })
      : '',
  begin(j) {
    const d = aanbod[i];
    aanbod[i] = null;
    begin(j, d);
  },
  stap(j, dt, T_) {
    j.d.soort.stap(j, dt, T_);
  },
  hud: j => ({ t: j.d.soort.titel, ...j.d.soort.hud(j) }),
  eind(j) {
    j.d.soort.eind?.(j);
    if (lopend === j) lopend = null;
    setWay(null);
    wijs(null, pl);
    briefWeg();
    vraagWeg();
  },
}));
let lopend = null;
/** alleen de plaatsen met iemand erop staan in de lijst van de stad (menu, kaart en de ringen op straat) */
function lijstBij() {
  VAKKEN.forEach((v, i) => {
    const k = KLUS.indexOf(v),
      er = aan && (aanbod[i] || (lopend && lopend.q === v));
    if (er && k < 0) KLUS.push(v);
    else if (!er && k >= 0) KLUS.splice(k, 1);
  });
}
let aan = false;
function begin(j, d) {
  j.d = d;
  lopend = j;
  setWay(null);
  if (d.soort.bots) j.w = { q: { bots: (w, v) => d.soort.bots(j, v) } };
  d.soort.begin(j);
  briefje(d.wie, d.intro, d.soort.wat);
}

/** na een geslaagde opdracht staat iemand anders in de buurt klaar: een keten */
na.klaar = d => {
  const n = zetAanbod(3, d.soort.keten);
  if (!n) return '';
  n.keten = Math.min(5, (d.keten || 0) + 1);
  n.intro = tekst('helper', { zin: n.intro });
  return tekst('ookIets', { wie: n.wie, titel: inZin(n.soort.titel) });
};

export function bouwOpdrachten(scene) {
  bouwSpul(scene);
  toon((pen, bird) => {
    if (lopend && game.job === lopend) {
      lopend.d.soort.teken?.(lopend, pen, bird);
      return;
    }
    if (game.job) return;
    for (const d of aanbod) {
      if (!d || Math.hypot(d.x - pl.x, d.z - pl.z) > 160) continue;
      kijk(d.k, pl.x, pl.z);
      pen.mens(d.k);
      pen.ding('uitroep', d.x, d.z, G.time * 2, 2.2 + Math.sin(G.time * 3) * 0.07);
    }
  });
}

let beurt = 0,
  gestart = false,
  gezegd = 0;
export function startOpdrachten() {
  aan = true;
  lijstBij();
  gestart = false;
  beurt = 1.5;
}
export function stopOpdrachten() {
  if (game.job?.q && VAKKEN.includes(game.job.q)) stopJob();
  aanbod.fill(null);
  lopend = null;
  aan = false;
  lijstBij();
  schermWeg();
}

export function stapOpdrachten(dt) {
  lijstBij();
  if (lopend && game.job === lopend) {
    wijs(game.way, pl);
    return;
  }
  wijs(game.job ? null : wijst && aanbod.includes(wijst) ? wijst : null, pl);
  if (game.job || (beurt -= dt) > 0) return;
  beurt = 0.5;
  // wat ver achter je ligt ruimt op, en er komt iets nieuws; per keer een, zodat het spel niet hapert
  const ver = d => Math.hypot(d.x - pl.x, d.z - pl.z);
  for (let i = 0; i < 4; i++) if (aanbod[i] && ver(aanbod[i]) > 650) aanbod[i] = null;
  const leeg = [0, 1, 2].find(i => !aanbod[i]);
  if (leeg !== undefined) zetAanbod(leeg);
  else if (Math.min(...aanbod.filter(Boolean).map(ver)) > 170 && (pl.mode === 'walk' || Math.abs(pl.v) < 3))
    zetAanbod(0);
  if (!gestart && aanbod[0]) {
    gestart = true;
    ui.toast(tekst('hulpNodig', { wie: aanbod[0].wie, d: meters(ver(aanbod[0])) }), 'opdracht');
  }
  const d = aanbod.find(d => d && ver(d) < 16);
  if (d && G.time > gezegd) {
    gezegd = G.time + 14;
    zeg(d.k, kies(tekst.lijst('roep')), 3.5);
    sfx.tick();
  }
}

let wijst = null;
export function wijsOpdracht() {
  const L = aanbod
    .filter(Boolean)
    .sort((a, b) => Math.hypot(a.x - pl.x, a.z - pl.z) - Math.hypot(b.x - pl.x, b.z - pl.z));
  const d = L[0] || zetAanbod(0);
  if (!d) return ui.toast(tekst('niemand'), 'opdracht');
  wijst = d;
  goTo(d.x, d.z, 1);
  ui.toast(tekst('wijs', { wie: d.wie, titel: inZin(d.soort.titel) }), 'opdracht');
}

export const opdrachtMarkers = () =>
  game.job ? [] : aanbod.filter(Boolean).map(d => ({ x: d.x, z: d.z, r: 8, c: '#f08a0c', s: '#fff', tx: '!' }));

/** iemand belt met een klus: de opdrachtgever staat ergens in de buurt te wachten */
export function belAanbod() {
  const d = zetAanbod(3);
  if (!d) return null;
  return {
    id: `tel-${d.soort.id}`,
    beller: d.wie,
    naam: d.soort.titel,
    lijn: d.intro,
    opd: d,
    opties: [
      { label: tekst('telefoon.ja'), sub: d.soort.wat },
      { label: tekst('telefoon.nee'), sub: tekst('telefoon.ander') },
    ],
  };
}
export function neemTelefoon(m, keus) {
  if (keus) {
    const i = aanbod.indexOf(m.opd);
    if (i >= 0) aanbod[i] = null;
    return false;
  }
  if (!aanbod.includes(m.opd)) aanbod[3] = m.opd;
  wijst = m.opd;
  goTo(m.opd.x, m.opd.z, 1);
  ui.toast(tekst('gaNaar', { wie: klein(m.opd.wie) }), 'opdracht');
  return true;
}

/** voor het menu */
export function toonLogboek() {
  const s = bewaard(),
    n = Object.values(s.n).reduce((a, b) => a + b, 0),
    soorten = Object.keys(s.n).filter(k => SOORTEN[k]).length;
  logboek(
    s.log.map(([naam, eur]) => [SOORTEN[naam]?.titel || naam, geld(eur)]),
    tekst('logboek.kop', { n, soorten, tot: Object.keys(SOORTEN).length })
  );
}

/** om te proberen: zet deze soort vlak voor je neer en begin meteen */
export function probeer(id) {
  if (game.job) stopJob();
  let d = null;
  for (let t = 0; t < 4 && !d; t++) d = maakAanbod(id, pl.x, pl.z, 3, 40);
  if (!d) return false;
  aanbod[0] = d;
  lijstBij();
  startKlus('opd-0');
  return true;
}
