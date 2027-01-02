// De verdeler: start en stopt een spel en geeft toetsen, kaartpunten en muziek door aan het spel dat loopt (zie docs/SPELLEN.md).
import { dienstKleding } from './game.js';
import { sleutel, leesOud, STAD } from '../engine/kern/stad.js';
import { G } from '../engine/kern/core.js';
import { zetRegels, regels } from '../engine/kern/spelregels.js';
import { laadGeinstalleerdeModi, zetModiVervers, vindExtraModus } from '../engine/kern/modi.js';
import { pl, leave, place } from '../engine/speler/player.js';
import { setWeather, setSeason, season, W } from '../engine/beeld/sky.js';
import { zetLive, live } from '../engine/kern/live.js';
import { streetAt, nearest, zetBegin, FEET } from '../engine/wereld/net.js';
import { setPolitieEnabled, resetPolitie } from './actie/politie.js';
import { poortOpen, sluitPoort, vraagPoort } from '../engine/scherm/poort.js';
import { buildCombat, resetCombat, combat, updateCombat, stapBranden } from './actie/combat.js';
import { sfx } from '../engine/geluid/audio.js';
import { ui } from '../engine/kern/melding.js';
import { help } from './ui.js';
import { zetStijl, keuzes } from '../engine/scherm/hud.js';
import { schikSpellen, spelTegel, toonSpel } from '../engine/scherm/start.js';
import { toonStart, sluitStart } from './start/start.js';
import { plekVan } from './start/keuzes.js';
import { opDeStoep } from './kaart/reizen.js';
import { view } from '../engine/beeld/view.js';
import { maakFoto } from './drone/drone.js';
import { LAAG } from './deel.js';
import { GAME_MODES, herbouwModiLijst, SPELLEN, SPEL } from './lijst.js';
import { renderModeHud, syncHudStatic, wapenStand, eersteStand } from './scherm/spelstand.js';
import { roep } from '../engine/kern/haken.js';
import { weerKeuze } from './scherm/weerkeuze.js';
import { jsonRunner } from './jsonspel.js';
import { t as tekst } from './taal/index.js';
export { GAME_MODES } from './lijst.js';

export let modeScene = null;

function tekenModiKnoppen() {
  const wrap = $('modes');
  if (!wrap) return;
  wrap.replaceChildren(
    ...GAME_MODES.map(m =>
      spelTegel(m, m.id === chosen, () => {
        sfx.ok?.();
        if (chosen === m.id) $('play').click();
        else selectMode(m.id);
      })
    )
  );
  schikSpellen();
  selectMode(chosen);
}

export function verversModi() {
  herbouwModiLijst();
  if (!poortOpen())
    /* kinderslot erop: spellen voor 18+ staan nergens in beeld */
    for (let i = GAME_MODES.length - 1; i >= 0; i--) if (achterPoort(GAME_MODES[i].id)) GAME_MODES.splice(i, 1);
  if (GEHEIM && poortOpen() && !GAME_MODES.includes(GEHEIM))
    GAME_MODES.push(GEHEIM); /* kinderslot eraf: de geheime modus staat gewoon in het menu */
  tekenModiKnoppen();
}

export const $ = id => document.getElementById(id);
let chosen = 'vrij',
  active = 'vrij',
  lastHudT = 0;
/** tijd, weer en seizoen van het rondlopen: een spel met eigen nacht of mist laat dat niet achter voor het volgende */
let thuis = null;
// staat alleen in GAME_MODES als het kinderslot eraf is (de poort open); anders gaat hij alleen open met de code.
// Na afsluiten van het spel zit alles weer dicht (engine/kern/slot.js).
// Een uitgave hoeft de geheime modus en het zombiespel niet mee te leveren: GEHEIM en SPEL[VOLWASSEN] kunnen ontbreken
const GEHEIM = SPELLEN.find(s => s.geheim),
  HASH = 2900048465;
let open = false;
const bestaat = id =>
  GAME_MODES.some(m => m.id === id) ||
  (achterPoort(id) && !!SPEL[id]) /* niet in beeld, wel achter de poort */ ||
  ((open || poortOpen()) && !!GEHEIM && id === GEHEIM.id);
const VOLWASSEN = 'zombie',
  /** spellen achter de leeftijdspoort: het zombiespel, en elk spel uit een stadspakket dat zegt dat het voor volwassenen is */
  achterPoort = id => id === VOLWASSEN || !!SPEL[id]?.volwassen,
  onthoud = id => {
    if (id === GEHEIM?.id || achterPoort(id)) return;
    try {
      localStorage.setItem(sleutel('mode'), id);
    } catch {}
  };
/** controleert een ingetikte code; geeft true als de geheime modus daarmee opent */
export function geheimeCode(t) {
  let h = 2166136261;
  for (const c of String(t)
    .toLowerCase()
    .replace(/[^a-z]/g, ''))
    h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  if (h !== HASH || !GEHEIM) return false;
  open = true;
  if (!G.speelt?.())
    selectMode(
      GEHEIM.id
    ); /* via het invulveld eerst het startscherm; wie de code uit een script aanroept start meteen */
  else if (globalThis.event?.type === 'submit') kiesSpel(GEHEIM.id);
  else applyMode(GEHEIM.id);
  return true;
}

/** het spel uit het adres, of dat van de vorige keer. Nog eens bij het bouwen: dan zijn de spellen uit het stadspakket er ook */
function leesKeuze() {
  try {
    const pick = new URLSearchParams(location.search).get('mode') || leesOud('mode', 'nieuwegein-mode');
    if (pick && (poortOpen() || !achterPoort(pick)) && bestaat(pick)) chosen = pick;
  } catch {}
}
leesKeuze();

/** het zombiespel zit achter de leeftijdspoort, de geheime modus achter zijn code: elke weg naar die twee loopt hierlangs */
const mag = id => (achterPoort(id) ? poortOpen() : id !== GEHEIM?.id || open || poortOpen()),
  bewaakStart = s => {
    const f = s.start;
    s.start = function (...a) {
      if (mag(s.id)) return f.apply(this, a);
    };
  }; /* ook wie het spel zelf in handen heeft, zoals NG.modes */
[SPEL[VOLWASSEN], GEHEIM].filter(Boolean).forEach(bewaakStart);

/** wat op het startscherm in het lijnbord gekozen is, tot de vlucht naar de stad klaar is */
let wacht = null,
  door = false;
/** een spel kiezen zoals een speler dat doet: eerst het startscherm. applyMode start zonder scherm */
export function kiesSpel(id = chosen, annuleer) {
  if (!bestaat(id)) return;
  if (achterPoort(id) && !mag(id)) return void vraagPoort(() => kiesSpel(id));
  const s = SPEL[id],
    speelt = !!G.speelt?.();
  if (s?.kanNiet?.()) return void ui.toast(s.kanNiet(), 'mode'); // niet op dit toestel
  if (!s || s.eigenScherm) {
    if (speelt) return void applyMode(id);
    selectMode(id);
    door = true;
    return void $('play').click();
  } // voor een spel dat zelf zijn keuzescherm tekent
  toonStart(s, {
    annuleer,
    spelen: w => {
      if (speelt) return void applyMode(id, w);
      wacht = { id, w };
      door = true;
      $('play').click();
    },
  });
}
export const selectedModeId = () => chosen;
export const activeModeId = () => active;

export function selectMode(id) {
  if (!bestaat(id)) return chosen;
  if (achterPoort(id) && !mag(id)) {
    vraagPoort(() => selectMode(id));
    return chosen;
  }
  chosen = id;
  onthoud(id);
  const wrap = $('modes');
  if (wrap) for (const b of wrap.children) b.setAttribute('aria-checked', b.dataset.id === id ? 'true' : 'false');
  toonSpel(GAME_MODES.find(q => q.id === id) || GEHEIM);
  roep('spelgekozen', id);
  return chosen;
}

/** het spel dat nu loopt (niets bij een los spelpakket) */
export const nu = () => SPEL[active];
/** de beschrijving van een spel, of niets */
export const spelVan = id => SPEL[id];

export function buildModes(scene) {
  SPELLEN.filter(s => s.volwassen).forEach(bewaakStart);
  leesKeuze();
  buildCombat(scene);
  {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = new URL('./meldingen.css', import.meta.url).href;
    document.head.append(l);
  }
  for (const s of SPELLEN) {
    s.bouw?.(scene);
    if (s.css) {
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      // `css: true` is spel.css in de map van het spel; een spel uit een stadspakket geeft zelf een adres
      l.href = typeof s.css === 'string' ? s.css : new URL(`./${s.id}/spel.css`, import.meta.url).href;
      document.head.append(l);
    }
  }

  G.onPlayerDown = reden => nu()?.neer?.(reden);
  G.geheimeCode = geheimeCode;
  G.ovPrompt = () => {
    for (const s of SPELLEN) {
      const t = s.prompt?.();
      if (t) return t;
    }
    return null;
  };
  G.modeMarkers = modeMarkers;
  G.switchMode = id => applyMode(id);
  G.spelHulp = m => nu()?.hulp?.(m) || null;
  /** eigen knoppen voor een controller, van een spel dat niet in knoppen.js staat (een spel uit een pakket) */ G.spelKnoppen =
    () => nu()?.knoppen;
  /** het spel mag de claxontoets zelf afhandelen (sirene van de brandweer) */ G.spelToetsH = () => !!nu()?.toetsH?.();
  /** heeft de wagen waar de speler in zit een sirene van het spel zelf? */ G.spelSirene = () => !!nu()?.sirene?.();
  G.dienstFase = () => nu()?.fase?.() || '';
  /** van het ene spel door naar het andere zonder de wereld opnieuw klaar te zetten (samen rijden wordt samen karten) */
  G.naarSpel = (id, opt) => {
    const s = SPEL[id];
    if (!s) return;
    if (!mag(id)) return void (achterPoort(id) && vraagPoort(() => G.naarSpel(id, opt)));
    if (active !== id && active !== 'split') SPEL[active]?.stop?.();
    /* samen op één scherm loopt door in kart en race; elk ander spel ruimt eerst op */ active = id;
    G.gameMode = id;
    zetRegels(s.regels);
    document.body.dataset.mode = id;
    setPolitieEnabled(false, false);
    s.start(opt);
    renderModeHud();
  };
  G.verversModi = verversModi;
  zetModiVervers(verversModi);
  kinderslot();
  modeScene = scene;
  G.kiesSpel = kiesSpel;
  /** hoe de knop voor de hoofdactie op dit moment heet */ G.spelKnop = () => nu()?.knop?.();
  // "Spelen" in het lijnbord opent eerst het startscherm (ook met Enter, een tik op de gekozen tegel en de controller: die klikken allemaal op die knop)
  document.addEventListener(
    'click',
    e => {
      if (
        door ||
        !document.body.classList.contains('start') ||
        !e.target.closest?.('#play') ||
        !SPEL[chosen] ||
        SPEL[chosen].eigenScherm
      )
        return;
      e.stopImmediatePropagation();
      kiesSpel(chosen);
    },
    true
  );

  tekenModiKnoppen();
  laadGeinstalleerdeModi()
    .then(() => verversModi())
    .catch(() => {});
}

/** opruimen gaat in een vaste volgorde: eerst wat de speler zelf uit zijn toestel haalt, dan uitstappen, dan de rest. Elk spel ruimt zijn eigen spullen op, ook als het niet liep */
const EERST = ['zombie', 'vliegen', 'drone', 'vleugelpak', 'daklijn'],
  DAN = ['buiten', 'politie', 'sloop', 'ov', 'race', 'brandweer', 'ambulance', 'vrij', 'kart', 'split', 'rijles'];
function stopAlles() {
  for (const k of EERST) SPEL[k]?.stop?.();
  if (pl.mode !== 'walk') leave(true);
  for (const k of DAN) SPEL[k]?.stop?.();
  for (const s of SPELLEN) if (!EERST.includes(s.id) && !DAN.includes(s.id)) s.stop?.();
}

/** het vinkje in de instellingen: eraf halen vraagt geboortedatum en som, erop zetten sluit de spellen met wapens meteen */
function kinderslot() {
  const v = $('s-kind');
  if (v) v.checked = !poortOpen();
  if (v)
    v.onchange = () => {
      if (v.checked) sluitPoort();
      else {
        v.checked = true; /* pas eraf als de poort echt open is */
        vraagPoort(() => {});
      }
    };
  addEventListener('ng-poort', () => {
    if (v) v.checked = !poortOpen();
    if (!poortOpen()) {
      open = false; /* ook wie met de code binnen was */
      if (achterPoort(active) || active === GEHEIM?.id) applyMode('vrij');
      else if (achterPoort(chosen) || chosen === GEHEIM?.id) chosen = 'vrij';
    }
    verversModi();
    G.verversMenu?.();
  });
}
/** de beginplek van het startscherm (beginBij in start/keuzes.js). Zonder keuzes begint hetzelfde spel opnieuw waar het begon */
let begin = null;
function naarBegin(id, w) {
  if (w || begin?.id !== id) {
    const q = SPEL[id]?.instellingen?.find(q => q.zoek),
      plek = q && (!q.toon || q.toon(w || {})) && plekVan(w?.vanaf);
    begin = plek ? { id, plek, hoe: q.hoe } : null;
  }
  zetBegin(begin?.plek);
  if (!begin) return;
  view.intro = 0; /* niet eerst over de hele stad ernaartoe vliegen */
  if (begin.hoe !== 'voet') return;
  const { x, z } = begin.plek,
    q = opDeStoep(x, z, pl.h) || nearest(x, z, FEET, 200) || nearest(x, z, () => true, 400);
  if (q) place(q.x, q.z, q.h);
}
/** tijd, weer en figuur van het startscherm: gelden ook als je datzelfde spel opnieuw begint */
let sfeer = null;
export function applyMode(id = chosen, w) {
  if (!bestaat(id)) id = 'vrij';
  if (SPEL[id]?.kanNiet?.()) {
    ui.toast(SPEL[id].kanNiet(), 'mode');
    id = 'vrij';
    w = undefined;
  }
  if (achterPoort(id) && !mag(id)) return void vraagPoort(() => applyMode(id, w));
  sluitStart();
  if (!w && wacht?.id === id) w = wacht.w;
  wacht = null;
  const was = active;
  chosen = active = id;
  onthoud(id);
  G.gameMode = id;
  zetRegels(SPEL[id]?.regels);
  if (id !== 'vrij') {
    const c = $('card');
    if (c) c.hidden = true;
  }
  document.body.dataset.mode = id;
  zetStijl(regels.hud);
  keuzes(false);
  G.kijkBij?.(id);
  if (id !== 'vrij') view.intro = 0;

  stopAlles();
  ui.stil();
  G.busUit?.(); // de cabine en de snelheidsmeter van de bus horen niet mee te gaan naar het volgende spel
  if (was === 'vrij') {
    if (id !== 'vrij') thuis = { uur: G.hour, weer: W.name, sz: season.name, live: live.aan };
  } else if (thuis) {
    if (id === 'vrij' && thuis.live) zetLive(true);
    else {
      zetLive(false);
      G.hour = thuis.uur;
      setWeather(thuis.weer, true);
      setSeason(thuis.sz, true);
    }
    if (id === 'vrij') thuis = null;
  }
  jsonRunner.stop();
  const prevExt = G._actieveExtModus;
  if (prevExt?.stop) {
    try {
      prevExt.stop();
    } catch {}
  }
  G._actieveExtModus = null;
  resetCombat(false);
  resetPolitie();
  const s = SPEL[id];
  setPolitieEnabled(!!s?.politie && G.set?.politie !== false, false);
  G.crowd = G.set.crowd ?? 1;
  G.geenBurgers = false;
  G.ovDoorsLocked = false;
  pl.fp = false;
  pl.pose = 0;
  pl.vis = 0;
  pl.lean = 0;
  pl.show = true;
  dienstKleding(id);

  naarBegin(id, w);
  if (s) s.start(w);
  else {
    const ext = vindExtraModus(id);
    if (ext) {
      G._actieveExtModus = ext;
      if (typeof ext.start === 'function') ext.start({ scene: modeScene, pl, G, STAD });
      else jsonRunner.start(ext);
    }
  }

  if (w) sfeer = { id, uur: w.uur, weer: w.weer, wie: w.wie };
  else if (sfeer && (sfeer.id !== id || was !== id)) sfeer = null;
  if (sfeer) {
    if (sfeer.uur != null) {
      zetLive(false);
      G.hour = sfeer.uur;
    }
    if (sfeer.weer) setWeather(sfeer.weer, true);
    if (sfeer.wie) G.speelAls?.(sfeer.wie);
  }
  if (w?.beeld) {
    G.set.view = w.beeld;
    G.kijkBij?.(id);
  }

  if (begin) G.eye.set(pl.x, pl.y + 2, pl.z);
  G.laadPlek = null;
  const sg = $('sign');
  if (sg && !s?.eigenBord) sg.textContent = streetAt(pl.x, pl.z);

  syncHudStatic();
  renderModeHud();
  if (G.speelt?.()) help();
  return id;
}

/** welke muziek er nu hoort, en hoe spannend: elk spel vertaalt zijn eigen stand naar drie lagen */
G.muziekStand = () => {
  const ster = G.wantedLevel || 0,
    m = nu()?.muziek?.(ster);
  if (m) return m;
  if (G._actieveExtModus)
    return { naam: G._actieveExtModus.type === 'verken' ? 'vlucht' : 'race', lagen: LAAG(0.85, 0.6) };
  if (ster) return { naam: 'jacht', lagen: LAAG(1, ster > 1 ? 1 : 0.2, ster > 3 ? 1 : 0) };
  return null;
};
export function modeActionE() {
  if (G._actieveExtModus?.actionE?.()) return true;
  return !!nu()?.actieE?.();
}
/** luistert dit spel ook naar Actie zonder dat er een tekst bij staat? Dan blijft de aanraakknop in beeld */
G.actieAltijd = () => {
  const s = nu();
  return !!(G._actieveExtModus?.actionE || (s?.actieE && (s.actieAltijd ?? !s.prompt)));
};
/** hoe de actieknop heet als er niets in de buurt is om iets mee te doen */
G.actieNaam = () => nu()?.actieNaam?.();
/** de drone kan in elk spel opstijgen, dus de fotoknop werkt overal */
export function modeActionF() {
  if (G._actieveExtModus?.actionF?.()) return true;
  if (pl.mode === 'drone') return maakFoto();
  return !!nu()?.actieF?.();
}
export function modeMarkers() {
  if (G._actieveExtModus) return G._actieveExtModus.markers?.() || jsonRunner.markers();
  return nu()?.markers?.() || [];
}
export function updateModes(dt, cam, wantFire = false) {
  const s = nu();
  if (!s?.geenBranden) stapBranden(dt);
  if (combat.enabled) {
    updateCombat(dt, cam, wantFire);
    wapenStand();
  } else if (document.body.classList.contains('vizier')) document.body.classList.remove('vizier');
  if (s) s.stap?.(dt, cam, wantFire);
  else if (G._actieveExtModus) {
    if (typeof G._actieveExtModus.update === 'function') G._actieveExtModus.update(dt, cam, wantFire);
    else jsonRunner.update(dt);
  }

  eersteStand();
  const hb = $('hp-bar');
  if (hb && !hb.hidden) {
    const f = hb.querySelector('s');
    if (f) f.style.transform = `scaleX(${(combat.hp / combat.maxHp).toFixed(2)})`;
    const lbl = hb.querySelector('em');
    if (lbl) lbl.textContent = tekst('spel.gezond', { n: Math.round(combat.hp) });
  }

  lastHudT -= dt;
  if (lastHudT <= 0) {
    lastHudT = 0.16;
    renderModeHud();
  }
}
/** de keuzes bij dit spel: voor de la (toets I) en het menu */
/** in elke auto kun je jezelf terug op de weg zetten, ook zonder toetsenbord */
const metAuto = L =>
  G.pl?.mode === 'car' && G.rechtzetten && !L.some(g => g.opties?.some(o => o.t === tekst('spel.recht')))
    ? [...L, { kop: tekst('spel.auto'), opties: [{ t: tekst('spel.recht'), f: () => G.rechtzetten() }] }]
    : L;
G.keuzes = () => {
  const s = nu();
  if (s) {
    const eigen = s.keuzes?.() || [];
    return [
      ...metAuto(eigen),
      ...(eigen.some(g => g.weer) || s.eigenScherm ? [] : [weerKeuze()]),
      ...(s.eigenScherm
        ? []
        : [
            { kop: tekst('spel.startscherm'), opties: [{ t: tekst('spel.opnieuwInstel'), f: () => kiesSpel(active) }] },
          ]),
    ];
  }
  if (G._actieveExtModus)
    return [{ kop: G._actieveExtModus.naam, opties: [{ t: tekst('spel.opnieuw'), f: () => applyMode(active) }] }];
  return [];
};
/** toets X: alleen als het spel er iets mee doet (bij de politie een spijkermat) */
export function modeToetsX() {
  return !!nu()?.toetsX?.();
}

export { combat };
export { zombieState } from './zombie/zombies.js';
export { planeState } from './vliegen/vliegtuig.js';
export { ovState } from './ov/ovsim.js';
export { dienstState } from './politie/politiedienst.js';
export { sloopDerby } from './sloop/derby.js';
export { brandState } from './brandweer/brandweer.js';
export { ambuState } from './ambulance/ambulance.js';
export { vrijState } from './vrij/sterren.js';
export { kartState, startKart, kartUseItem, grantKartItem } from './kart/kart.js';
export { splitState, setSplitPlayers } from './split/splitscreen.js';
