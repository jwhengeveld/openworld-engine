// Voorbijgangers reageren op wat jij net deed: op de stoep rijden, uit het water komen, een kliko omschoppen, aanbellen. De teksten staan in taal/ onder gedaan (over jou) en erbij (bij plek, weer en uur);
// praat.js bewaakt de rust: nooit door een ander heen, en niet twee keer kort na elkaar dezelfde regel.
import { G, kaartKlas, cls, terrain, CLS } from '../../engine/kern/core.js';
import { haak } from '../../engine/kern/haken.js';
import { pl } from '../../engine/speler/player.js';
import { inside } from '../../engine/wereld/shops.js';
import { REGELS } from '../praat/teksten.js';
import { zeg, actief } from '../praat/praat.js';
import nl from './taal/nl.js';
import { t as tekst } from './taal/index.js';

const rust = {};
let wacht = null;
/** iemand in de buurt zegt hier straks iets over; lukt dat niet binnen een paar tellen (niemand dichtbij), dan niet */
export function reageer(cat, na = 0.8, { r = 16, pauze = 35, voor = false } = {}) {
  if (!nl.gedaan[cat] || (rust[cat] || 0) > G.time) return;
  if (!voor && wacht && wacht.van > G.time - 1) return; // `voor`: wat er van kwam is leuker dan de trap zelf
  wacht = { cat, van: G.time + na, tot: G.time + na + 8, r, pauze };
}

/** losse voorwerpen -> lijstje; bij de meeste telt alleen de eerste schop of worp */
const BAL = new Set(['voetbal', 'basketbal', 'strandbal', 'tennisbal', 'ballon']),
  STUK = {
    kliko: 'kliko',
    blikje: 'blikje',
    pion: 'pion',
    kabouter: 'kabouter',
    winkelwagen: 'wagen',
  },
  DAAD = {
    zit: 'zit',
    bel: 'bel',
    belletje: 'belletje',
    weggooien: 'bak',
    bakkijken: 'bak',
    muntje: 'bak',
    schommel: 'speeltuin',
    wip: 'speeltuin',
    glij: 'speeltuin',
    keil: 'keilen',
    keilmeester: 'keilen',
    vis: 'vissen',
    vangst: 'vangst',
    sneeuwpop: 'bouwen',
    zandkasteel: 'bouwen',
    hond: 'beest',
    eend: 'beest',
    duif: 'beest',
    tuin: 'opbezoek',
  },
  /** wat er met een los voorwerp gebeurt, als het niet van de soort afhangt */
  GEVOLG = {
    doel: 'doel',
    poort: 'doel',
    stuk: 'stuk',
    dak: 'opdak',
    water: 'tewater',
    mens: 'geraakt',
    recht: 'netjes',
    bak: 'bak',
  };

export function bouwStraat() {
  // een functie, dan volgt de regel de taal van de speler
  for (const k in nl.erbij) (REGELS[k] ||= []).push(() => tekst.lijst(`erbij.${k}`));
  for (const k in nl.gedaan) (REGELS[k] ||= []).push(() => tekst.lijst(`gedaan.${k}`));
  haak('spul', (soort, wat) => {
    if (!actief()) return;
    if (wat === 'schop') reageer(BAL.has(soort) ? 'balschop' : STUK[soort], 0.7);
    else if (wat === 'gooi') reageer('gooien', 1);
    else if (wat === 'om' && soort === 'kliko') reageer('kliko', 0.8);
    else if (wat === 'pak')
      reageer(BAL.has(soort) ? 'bal' : soort === 'kabouter' ? 'kabouter' : 'oppakken', 1.6, { pauze: 70 });
    else if (GEVOLG[wat]) reageer(GEVOLG[wat], 0.9, { r: 20, voor: true });
  });
  haak('daad', wat => {
    if (actief() && DAAD[wat]) reageer(DAAD[wat], wat === 'zit' ? 6 : 2.2, { pauze: 60 });
  });
  haak('gesloopt', () => actief() && reageer('omver', 0.9, { r: 28 }));
  haak('botsing', v => actief() && v > 5 && reageer('botsing', 1.1, { r: 26 }));
}

let t = 0,
  nat = false,
  midden = 0,
  stoep = 0,
  hx = 0,
  hz = 0,
  ht = 0;
/** elk beeld: afgaan wat klaarstaat; vijf keer per seconde kijken wat de speler doet */
export function stapStraat(dt) {
  if (!actief()) {
    wacht = null;
    return;
  }
  if (wacht && G.time >= wacht.van) {
    if (zeg(wacht.cat, { r: wacht.r })) {
      rust[wacht.cat] = G.time + wacht.pauze;
      wacht = null;
    } else if (G.time > wacht.tot) wacht = null;
    else wacht.van = G.time + 0.4;
  }
  if ((t += dt) < 0.2) return;
  const d = t;
  t = 0;
  if (inside.on || pl.reis) return;
  const vaart = Math.hypot(pl.vx || 0, pl.vz || 0),
    te = pl.mode === 'walk' && !pl.swim,
    k = cls(pl.x, pl.z);
  if (te && nat) reageer('uitwater', 1, { r: 20 });
  nat = !!pl.swim;
  // met de auto over de stoep of het plein
  stoep = pl.mode === 'car' && Math.abs(pl.v || 0) > 3 && (k === CLS.tiles || k === CLS.footasphalt) ? stoep + d : 0;
  if (stoep > 0.8) reageer('stoeprijden', 0.2, { r: 24, pauze: 30 });
  // stilstaan midden op de rijweg
  midden = te && vaart < 0.2 && kaartKlas(pl.x, pl.z) === CLS.asphalt ? midden + d : 0;
  if (midden > 5) reageer('midden', 0, { pauze: 60 });
  if (te && pl.y - terrain(pl.x, pl.z) > 5) reageer('hoog', 0, { r: 30, pauze: 90 });
  if (te && vaart > 4.2) {
    if (G.hour % 24 < 5 || G.hour % 24 > 23) reageer('nachtren', 0, { pauze: 80 });
    else if (G.rain > 0.35) reageer('regenren', 0, { pauze: 80 });
  }
  // omkeren: een tel geleden liep je nog de andere kant op
  if ((ht += d) > 1) {
    ht = 0;
    if (te && vaart > 1.5 && hx * pl.vx + hz * pl.vz < -0.8 * vaart * Math.hypot(hx, hz))
      reageer('omkering', 0.6, { pauze: 90 });
    hx = te ? pl.vx || 0 : 0;
    hz = te ? pl.vz || 0 : 0;
  }
}
