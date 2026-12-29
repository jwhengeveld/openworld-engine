// Groei: wat alle spellen verbindt. Ervaring en niveaus, prestaties, dagdoelen en een weekopdracht, en wat je daarmee vrijspeelt.
// ui.js start dit als het spel klaarstaat. volg.js kijkt wat de speler doet en roept tel()/zet() aan; meld.js en logboek.js laten het zien.
import { STAD, STAD_ID } from '../../engine/kern/stad.js';
import { haak } from '../../engine/kern/haken.js';
import { GAME_MODES } from '../modes.js';
import { S, stad, bewaar, wis } from './opslag.js';
import { PRESTATIES } from './prestaties.js';
import { BELONINGEN } from './beloningen.js';
import { dagdoelen, weekopdracht, vandaag, weekNr } from './dagen.js';

/** ervaring per keer dat een teller omhoog gaat (afstand: per meter) */
const XP = {
  plek: 30,
  ster: 20,
  kunst: 10,
  geheim: 40,
  pakket: 60,
  fietsrit: 40,
  klus: 50,
  missie: 50,
  taxi: 35,
  bezoek: 5,
  race_klaar: 40,
  race_win: 40,
  race_podium: 15,
  race_record: 20,
  split_klaar: 30,
  les_klaar: 40,
  les_foutloos: 25,
  rijbewijs: 150,
  examen_top: 50,
  buiten_potje: 30,
  buiten_win: 20,
  buiten_middag: 60,
  kart_klaar: 40,
  kart_win: 40,
  kart_podium: 15,
  kart_beker: 100,
  ov_rit: 60,
  ov_optijd: 50,
  halte: 4,
  pol_zaak: 30,
  pol_dienst: 50,
  brand_melding: 35,
  brand_dienst: 50,
  brand_perfect: 40,
  ambu_patient: 35,
  ambu_dienst: 50,
  ring: 4,
  ring_ronde: 60,
  landing: 30,
  landing_top: 30,
  foto_gemaakt: 8,
  drone_race: 40,
  sprong: 30,
  sprong_midden: 50,
  sloop_ronde: 40,
  zombie_golf_klaar: 15,
  gta_klus: 30,
  loop_m: 0.01,
  fiets_m: 0.005,
  auto_m: 0.002,
  zwem_m: 0.05,
  boot_m: 0.005,
  eend: 2,
  gans: 10,
  sterronde: 100,
};
const RANG = [0, 25, 50, 100],
  DAG_XP = 80,
  WEEK_XP = 300;

export const groei = { beurt: { xp: 0, prest: [], dag: [], niveau: 0 }, luister: [] };
const meld = (wat, x) => groei.luister.forEach(f => f(wat, x));
/** stil: tijdens het inhalen van eerdere voortgang geen kaartjes */ let stil = false;

export const spellen = () => GAME_MODES.filter(m => !m.geheim).map(m => m.id);
/** kan deze prestatie in deze stad? */
export const haalbaar = p =>
  (!p.stad || p.stad === STAD_ID) && (!p.spel || spellen().includes(p.spel) || p.spel === 'zombie');

export const xpTotaal = () => Object.values(S.steden).reduce((a, s) => a + (+s?.xp || 0), 0);
const stapXp = n => Math.min(500, 100 + 40 * (n - 1));
/** niveau, hoeveel je daarbinnen hebt, hoeveel de stap is en welk deel daarvan af is */
export function niveau(xp = xpTotaal()) {
  let n = 1,
    r = Math.floor(xp);
  while (r >= stapXp(n)) r -= stapXp(n++);
  return { n, in: r, nodig: stapXp(n), deel: r / stapXp(n), xp: Math.floor(xp) };
}

export function geefXP(n) {
  if (!(n > 0)) return;
  const was = niveau().n;
  stad().xp += n;
  groei.beurt.xp += n;
  const nu = niveau();
  if (!stil) meld('xp', n);
  if (nu.n > was) {
    groei.beurt.niveau = nu.n;
    if (!stil)
      meld('niveau', {
        n: nu.n,
        nieuw: Object.values(BELONINGEN)
          .flat()
          .filter(b => b.bij > was && b.bij <= nu.n),
      });
    zet('niveau', nu.n);
  }
  bewaar();
}
export const heeft = b => (b.prest ? !!S.prest[b.prest] : niveau().n >= b.bij);

function behaald(p) {
  if (S.prest[p.id]) return;
  S.prest[p.id] = vandaag();
  groei.beurt.prest.push(p);
  if (!stil)
    meld('prestatie', {
      p,
      nieuw: Object.values(BELONINGEN)
        .flat()
        .filter(b => b.prest === p.id),
    });
  geefXP(RANG[p.rang]);
  bewaar(true);
}
function toets(teller) {
  const v = S.tel[teller] || 0;
  for (const p of PRESTATIES) if (p.teller === teller && v >= p.doel && haalbaar(p)) behaald(p);
}

// ---- dag en week
/** de doelen van vandaag met hun stand; een nieuwe dag begint leeg, zonder gevolgen voor gisteren */
export function dag() {
  const s = stad(),
    d = vandaag(),
    L = dagdoelen(STAD_ID, d, spellen());
  if (s.dag?.d !== d) s.dag = { d, v: [0, 0, 0], k: [], bezocht: [], gemeld: s.dag?.gemeld };
  return {
    stand: s.dag,
    doelen: L.map((q, i) => ({ ...q, nu: Math.min(q.doel, s.dag.v[i] || 0), klaar: !!s.dag.k[i] })),
  };
}
export function week() {
  const s = stad(),
    w = weekNr();
  if (s.week?.w !== w) s.week = { w, v: 0, klaar: false, spellen: [] };
  const q = weekopdracht(STAD_ID, w, spellen());
  return { stand: s.week, ...q, nu: Math.min(q.doel, s.week.v), klaar: s.week.klaar };
}
function doelen(teller, n) {
  const D = dag();
  D.doelen.forEach((q, i) => {
    if (q.teller !== teller || q.klaar) return;
    D.stand.v[i] = (D.stand.v[i] || 0) + n;
    if (D.stand.v[i] >= q.doel) {
      D.stand.k[i] = true;
      groei.beurt.dag.push(q.teller);
      if (!stil) meld('dag', q);
      geefXP(DAG_XP);
      tel('dag_klaar');
    }
  });
  const W = week(),
    meters = teller.endsWith('_m') && ['loop_m', 'fiets_m', 'auto_m', 'zwem_m', 'boot_m'].includes(teller);
  if (!W.klaar && (W.teller === teller || (W.teller === 'meters' && meters))) {
    W.stand.v += n;
    if (W.stand.v >= W.doel) {
      W.stand.klaar = true;
      if (!stil) meld('week', W);
      geefXP(WEEK_XP);
      tel('week_klaar');
    }
  }
}

/** iets is n keer gebeurd (of n meter) */
export function tel(teller, n = 1) {
  if (!(n > 0)) return;
  S.tel[teller] = (S.tel[teller] || 0) + n;
  if (XP[teller]) {
    const x = XP[teller] * n + (S.rest ||= {})[teller] || XP[teller] * n,
      heel = Math.floor(x);
    S.rest[teller] = x - heel;
    geefXP(heel);
  }
  if (!stil) doelen(teller, n);
  toets(teller);
  bewaar();
}
/** een uiterste: alleen hoger telt */
export function zet(teller, v) {
  if (!(v > (S.tel[teller] || 0))) return;
  S.tel[teller] = v;
  toets(teller);
  bewaar();
}

/** een spel gespeeld: telt voor de verzamel-prestaties en de weekopdracht */
export function gespeeld(id) {
  zet('gespeeld_' + id, 1);
  if (id === 'zombie' || id === 'gta') return;
  const eigen = spellen().filter(s => s !== 'zombie');
  zet('spellen', Object.keys(S.tel).filter(k => k.startsWith('gespeeld_') && !/_(zombie|gta)$/.test(k)).length);
  if (eigen.every(s => S.tel['gespeeld_' + s])) zet('alle_spellen', 1);
  const W = week();
  if (W.teller === 'verschillend' && !W.klaar && !W.stand.spellen.includes(id)) {
    W.stand.spellen.push(id);
    doelen('verschillend', 1);
  }
}

/** wat een beurt opleverde; daarna begint de telling opnieuw */
export function neemBeurt() {
  const b = groei.beurt;
  groei.beurt = { xp: 0, prest: [], dag: [], niveau: 0 };
  return b;
}
export const stil_ = v => {
  stil = v;
};

export async function start() {
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('./groei.css', import.meta.url).href;
  document.head.append(css);
  const [{ startVolg }, { startMeld }, { startLogboek }, { startBeloon }] = await Promise.all([
    import('./volg.js'),
    import('./meld.js'),
    import('./logboek.js'),
    import('./beloon.js'),
  ]);
  startMeld();
  startBeloon();
  startLogboek();
  startVolg();
  haak('voortgangWissen', () => {
    wis();
    neemBeurt();
    meld('wis');
  });
  globalThis.NGgroei = { S, stad, niveau, dag, week, tel, zet, geefXP, STAD }; // voor de test
}
