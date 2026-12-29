// Vanzelf bewaren waar je bent, per stad, en daar later verdergaan. Een spel doet mee met `bewaar` en `hervat` (docs/SPELLEN.md).
import { G } from '../../engine/kern/core.js';
import { STAD, sleutel } from '../../engine/kern/stad.js';
import { haak } from '../../engine/kern/haken.js';
import { ui } from '../../engine/kern/melding.js';
import { ENGINE_INFO } from '../../engine/kern/updates.js';
import { schrijf, leesObject, wis, houdVast } from '../../engine/kern/bewaren.js';
import { live, zetLive } from '../../engine/kern/live.js';
import { W, WEATHERS, SEASONS, season, setWeather, setSeason } from '../../engine/beeld/sky.js';
import { view } from '../../engine/beeld/view.js';
import { streetAt } from '../../engine/wereld/net.js';
import { pl } from '../../engine/speler/player.js';
import { aankomst } from '../../engine/ov/grens.js';
import { wijkAt } from '../ui.js';
import { SPEL, GAME_MODES } from '../lijst.js';
import { applyMode, selectMode, kiesSpel } from '../modes.js';
import { VERSIE, GROOTST, keur, zelfde, zin } from './stand.js';
import { neemPlaats, zetNeer } from './plaats.js';

const SLEUTEL = sleutel('verder'),
  RUST = 30, // wie per ongeluk op Spelen drukt in plaats van op Verder, is zijn oude stand niet meteen kwijt
  OM_DE = 5, // seconden tussen twee keer kijken
  P = new URLSearchParams(location.search),
  /** achter een code of de leeftijdspoort: daar brengt een knop op het beginscherm je niet terug */
  nooit = id => id === 'zombie' || !!SPEL[id]?.geheim,
  bouw = () => `${STAD.versie || 1}/${ENGINE_INFO.versie}`,
  spelVan = id => GAME_MODES.find(m => m.id === id);

let laatst = null, // wat er het laatst bewaard is
  wens = null, // de stand waar de speler op het beginscherm voor koos
  bezig = false, // aan het hervatten: dan niet bewaren
  t = 0,
  stilTot = 0, // tot dan niets bewaren: net gewist
  gespeeld = 0; // seconden sinds het begin

/** de bewaarde stand van deze stad, nagekeken; null als er geen is of als hij niet meer te lezen is */
export const bewaard = () => keur(leesObject(SLEUTEL));

/** alles van dit moment, of null als dit geen goed moment is om te bewaren */
function moment() {
  const id = G.gameMode,
    s = SPEL[id];
  if (!G.speelt?.() || bezig || G.startOpen || nooit(id) || !spelVan(id)) return null;
  const hier = neemPlaats();
  let eigen = null;
  if (s?.hervat) {
    eigen = s.bewaar?.(hier);
    if (eigen === undefined) return null; // het spel zegt: nu even niet
    if (eigen && JSON.stringify(eigen).length > GROOTST) eigen = null;
  }
  return {
    v: VERSIE,
    t: Date.now(),
    stad: STAD.naam || '',
    versie: bouw(),
    spel: id,
    naam: spelVan(id).naam,
    waar: { straat: streetAt(pl.x, pl.z), wijk: wijkAt(pl.x, pl.z) },
    ...(hier || {}),
    sfeer: live.aan ? null : { uur: Math.round(G.hour * 100) / 100, weer: W.name, sz: season.name },
    eigen,
  };
}
function zetWeg(o) {
  if (gespeeld < stilTot || zelfde(o, laatst) || (!laatst && gespeeld < RUST && bewaard())) return;
  if (schrijf(SLEUTEL, JSON.stringify(o))) {
    laatst = o;
    houdVast();
  }
}
/** nu meteen bewaren (bij het sluiten van de pagina); lukt het moment niet, dan blijft de vorige stand staan */
export function bewaarNu() {
  try {
    const o = moment();
    if (o) zetWeg(o);
  } catch (e) {
    console.warn('bewaren', e);
  }
}
const rustig = globalThis.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 2000 }) : f => setTimeout(f, 0);
haak('stap', dt => {
  gespeeld += dt;
  if ((t += dt) < OM_DE) return;
  t = 0;
  rustig(bewaarNu);
});
addEventListener('pagehide', bewaarNu);
document.addEventListener('visibilitychange', () => document.hidden && bewaarNu());
haak('voortgangWissen', () => {
  wis(SLEUTEL);
  laatst = null;
  stilTot = gespeeld + RUST; // wie wist en dan stopt, begint de volgende keer echt opnieuw
});

// ---- verdergaan
/** is er halverwege iets te hervatten, of begint dit spel bij zijn startscherm? */
const halverwege = o => !!(o.eigen && SPEL[o.spel]?.hervat && !SPEL[o.spel].kanNiet?.());

/** kiest de stand en begint; `begin` start het spel vanaf het beginscherm */
function kiesVerder(o, begin) {
  selectMode(o.spel);
  if (!halverwege(o)) return void kiesSpel(o.spel);
  wens = o;
  begin();
}
/** spel.js roept dit aan als het beeld van het beginscherm naar de stad gaat; true als er een stand hervat wordt */
export function hervatNu() {
  const o = wens;
  wens = null;
  if (!o) return false;
  bezig = true;
  view.intro = 0;
  applyMode(o.spel, { verder: true });
  hervat(o).finally(() => {
    bezig = false;
    laatst = null;
    gespeeld = Math.max(gespeeld, RUST);
    bewaarNu(); // de oude stand is gebruikt: meteen een nieuwe ervoor in de plaats
  });
  return true;
}
async function hervat(o) {
  const s = SPEL[o.spel],
    f = o.sfeer;
  let goed = false;
  try {
    if (f) {
      zetLive(false);
      if (Object.hasOwn(SEASONS, f.sz)) setSeason(f.sz, true);
      if (WEATHERS.includes(f.weer)) setWeather(f.weer, true);
      G.hour = f.uur % 24;
    }
    goed = (await s.hervat(o.eigen, () => zetNeer(o, o.versie === bouw()))) !== false;
  } catch (e) {
    console.warn('verdergaan', e);
  }
  if (G.gameMode !== o.spel) return; // intussen iets anders gekozen
  if (goed) return;
  if (o.spel === 'vrij') ui.toast('De plek waar je was is er niet meer. Je begint bij het begin', 'verder');
  else {
    ui.toast('Verdergaan lukt hier niet meer. Kies hoe je opnieuw begint', 'verder');
    kiesSpel(o.spel, () => applyMode('vrij'));
  }
}

/** een adres dat zelf een spel of kamer noemt, en wie net met de tram uit een andere stad komt, gaan voor */
const adresGaatVoor = () => P.has('room') || P.has('mode') || !!aankomst();

/** zet op het beginscherm "Verder waar je was" als eerste keuze; met ?verder in het adres begint het meteen */
export function toonVerder(begin) {
  let o = bewaard();
  const speel = document.getElementById('play');
  if (!o || !speel || adresGaatVoor()) return;
  if (!spelVan(o.spel) || nooit(o.spel)) o = { ...o, spel: 'vrij', eigen: {} }; // dat spel is er niet meer: dan rondlopen op die plek
  if (P.has('verder')) return void kiesVerder(o, begin);
  const css = document.createElement('link'),
    rij = document.createElement('div'),
    b = document.createElement('button');
  css.rel = 'stylesheet';
  css.href = new URL('./bewaar.css', import.meta.url).href;
  document.head.append(css);
  rij.id = 'verder-rij';
  b.id = 'verder';
  b.type = 'button';
  const wat = document.createElement('small'),
    kop = document.createElement('b');
  kop.textContent = 'Verder waar je was';
  wat.textContent = zin(o, spelVan(o.spel).naam, halverwege(o) && SPEL[o.spel].hervatTekst?.(o.eigen));
  b.append(kop, wat);
  b.onclick = () => kiesVerder(o, begin);
  /* het beginscherm laat Enter en de controller altijd op Spelen drukken: staat deze knop aan, dan geldt hij */
  b.addEventListener('keydown', e => {
    if (e.code !== 'Enter' && e.code !== 'NumpadEnter') return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) b.click();
  });
  addEventListener(
    'click',
    e => {
      const pad = [...(navigator.getGamepads?.() || [])].some(g => g?.buttons[0]?.pressed);
      if (e.isTrusted || !pad || e.target.closest?.('#play') !== speel || document.activeElement !== b) return;
      e.stopImmediatePropagation();
      b.click();
    },
    true
  );
  speel.before(rij);
  rij.append(b, speel);
  b.focus({ preventScroll: true });
}
